import { mkdir, rm } from "node:fs/promises";
import { inspect, shapeOf } from "./inspect.mjs";

/** 並びが、これだけ続けて変わらなければ、止まったとみなす（ミリ秒） */
const STILL_MS = 250;
/** これだけ待っても先へ進めなければ、こわれているとみなす（ミリ秒） */
const PATIENCE_MS = 20_000;

/** 動きが止まるまで待つ @param {import("playwright-core").Page} page */
export async function settle(page) {
  const start = Date.now();
  let [shape, since] = ["", start];
  for (;;) {
    const now = await page.evaluate(shapeOf);
    if (now === "" || now !== shape) [shape, since] = [now, Date.now()];
    else if (Date.now() - since >= STILL_MS) return;
    if (Date.now() - start > PATIENCE_MS) throw new Error("画面が、いつまでも落ち着かない");
    await page.waitForTimeout(50);
  }
}

/** 下まで送って、送ると出てくる作りの物をぜんぶ出してから、上に戻る @param {import("playwright-core").Page} page */
export const unroll = (page) => page.evaluate(async () => {
  const wait = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
    scrollTo({ top: y, behavior: "instant" });
    await wait();
  }
  scrollTo({ top: 0, behavior: "instant" });
  await wait();
});

/** 見つけた物を集める帳面。通った画面の数と、見つけた物と、その絵 */
export class Findings {
  /** @param {string} folder 絵を残す所 @param {boolean} keepAll 通った画面の絵も残すか */
  constructor(folder, keepAll = false) {
    Object.assign(this, { folder, keepAll, screens: 0, /** @type {string[]} */ list: [] });
  }

  async open() {
    await rm(this.folder, { recursive: true, force: true });
    await mkdir(this.folder, { recursive: true });
    return this;
  }

  /** @param {string} where @param {string} what */
  add(where, what) {
    this.list.push(`${where}｜${what}`);
  }

  /** いまの画面を調べる @param {import("playwright-core").Page} page @param {string} where @param {Parameters<typeof inspect>[0]} [rules] */
  async look(page, where, rules) {
    await settle(page);
    const found = await page.evaluate(inspect, rules);
    this.screens += 1;
    for (const what of found) this.add(where, what);
    if (found.length > 0 || this.keepAll) await page.screenshot({ path: `${this.folder}/${where.replace(/[^\p{L}\p{N}]+/gu, "_")}.png` });
  }
}
