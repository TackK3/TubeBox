import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { chromium } from "playwright-core";
import { Findings } from "./stage.mjs";

/** クラウドの作業場所に入っている Chromium。そこには Google Chrome が無い */
const CLOUD_CHROME = "/opt/pw-browsers/chromium";

const args = process.argv.slice(2);
const wanted = args.filter((arg) => /^\d+$/.test(arg)).map(Number);
/** 幅の数字を付けて動かしたら、その幅の窓だけ。何も付けなければ、ぜんぶ */
export const chosen = (windows) => (wanted.length > 0 ? windows.filter(({ width }) => wanted.includes(width)) : windows);

/** 本物の Chrome をひらく */
export const openChrome = () => (existsSync(CLOUD_CHROME) ? chromium.launch({ executablePath: CLOUD_CHROME }) : chromium.launch({ channel: "chrome" }));

/**
 * 道をぜんぶ通って、見つけた物を並べる。1 つでも見つかれば、終わりの合図を 1 にする。
 * @param {import("playwright-core").Browser} browser
 * @param {{ where: string, context: import("playwright-core").BrowserContextOptions, go: (page: import("playwright-core").Page, look: (name: string) => Promise<void>) => Promise<void>, rules?: Parameters<typeof import("./inspect.mjs").inspect>[0], expected?: RegExp }[]} trips expected は、わざと失敗させる道で、出るはずのエラーの知らせ
 */
export async function goAround(browser, trips, folder = ".screens") {
  const findings = await new Findings(folder, args.includes("--pictures")).open();
  const since = Date.now();
  const left = [...trips];
  const worker = async () => {
    for (let trip = left.shift(); trip; trip = left.shift()) {
      const { where, context: options, go, rules, expected } = trip;
      const context = await browser.newContext({ serviceWorkers: "block", locale: "ja-JP", timezoneId: "Asia/Tokyo", ...options });
      // 外のサイト（地図・動画など）には、つながない
      await context.route((url) => url.protocol !== "file:" && !/^(localhost|.+\.localhost|127\.0\.0\.1)$/.test(url.hostname), (route) => route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(8_000);
      let at = "はじめ";
      const troubles = new Set();
      page.on("pageerror", (error) => troubles.add(`エラー: ${error.message.split("\n")[0]}`));
      page.on("console", (message) => { if (message.type() === "error" && !message.text().startsWith("Failed to load resource") && !expected?.test(message.text())) troubles.add(`エラーの知らせ: ${message.text().split("\n")[0].slice(0, 200)}`); });
      page.on("response", (response) => { if (response.status() >= 500) troubles.add(`サーバーのエラー ${response.status()}: ${new URL(response.url()).pathname}`); });
      const tell = () => { for (const what of troubles) findings.add(`${where}｜${at}`, what); troubles.clear(); };
      try {
        await go(page, async (name) => { at = name; await findings.look(page, `${where}｜${name}`, rules); tell(); });
      } catch (error) {
        findings.add(`${where}｜${at} のあと`, `先へ進めない: ${error.message.split("\n").slice(0, 3).join(" ").replace(/\x1b\[\d+m/g, "")}`);
        await page.screenshot({ path: `${folder}/${where.replace(/[^\p{L}\p{N}]+/gu, "_")}_進めない.png` }).catch(() => {});
      }
      tell();
      await context.close();
    }
  };
  await Promise.all(Array.from({ length: Math.min(trips.length, Math.max(2, Math.min(8, availableParallelism() + 1))) }, worker));
  for (const what of findings.list.sort()) console.log(`✗ ${what}`);
  console.log(`${trips.length} 通りの道、のべ ${findings.screens} 画面を見た（${Math.round((Date.now() - since) / 1000)} 秒）。見つけた物 ${findings.list.length} 件${findings.list.length > 0 ? `。絵は ${folder}/` : ""}`);
  if (findings.list.length > 0) process.exitCode = 1;
}
