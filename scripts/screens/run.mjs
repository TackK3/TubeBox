/**
 * 本物の Chrome で、対応する窓のぜんぶの画面を見る。先に npm run build。
 *   npm run screens                 ぜんぶ
 *   npm run screens -- 400 1200     幅を選んで見る
 *   npm run screens -- --pictures   通った画面の絵も .screens/ に残す
 * 画面や、ひらく所を足したら、下の道に足す。足していない画面は、検査されない。
 * YouTube の中身（webview）は、Electron でしか動かないので、ここでは空のまま。
 */
import { chosen, goAround, openChrome } from "./chrome.mjs";
import { fakeDevice } from "./device.mjs";
import { WINDOWS } from "./windows.mjs";
import { preview } from "vite";

const server = await preview({ logLevel: "silent", preview: { port: 0, host: "127.0.0.1" } });
const { port } = server.httpServer.address();
const HOME = `http://127.0.0.1:${port}/`;
const browser = await openChrome();

const tracks = (count) => Array.from({ length: count }, (_, i) => ({ id: `t${i}`, url: `https://www.youtube.com/watch?v=sample${i}`, title: i === 0 ? "【作業用】とても長い題名の動画がここに入る・2026年ベストまとめ・フルサイズ【高音質・途中広告なし】" : `曲 ${i + 1}`, thumbnail: "" }));
const MANY = [
  { id: "long", name: "とても長い名前のプレイリスト（作業用・夜・ゆっくりめ・2026年の冬に集めた分）", tracks: tracks(40) },
  ...Array.from({ length: 12 }, (_, i) => ({ id: `p${i}`, name: `プレイリスト ${i + 1}`, tracks: [] })),
];

/** はじめて開いた人 */
const first = async (page, look) => {
  await page.addInitScript(fakeDevice, []);
  await page.goto(HOME);
  await look("はじめて開いたところ");
  await page.locator(".fab").click();
  await look("一覧（空）");
  await page.locator(".new-playlist").click();
  await look("新しい一覧の名前");
  await page.locator(".tb-input").fill("はじめての一覧");
  await page.keyboard.press("Enter");
  await look("1 つ作ったところ");
};
/** たくさん集めた人 */
const usual = async (page, look) => {
  await page.addInitScript(fakeDevice, MANY);
  await page.goto(HOME);
  await page.locator(".fab").click();
  await look("一覧（たくさん）");
  await page.locator(".playlist-header").first().click();
  await look("曲を広げたところ");
  await page.locator(".track").first().click();
  await look("流しているところ");
  await page.locator("[title=Rename]").first().click();
  await look("名前を変えるところ");
};
/** 1 つだけの人が、広げたとき。広げる前は低く、広げると高くなる */
const single = async (page, look) => {
  await page.addInitScript(fakeDevice, MANY.slice(0, 1));
  await page.goto(HOME);
  await page.locator(".fab").click();
  await page.locator(".playlist-header").first().click();
  await look("1 つを広げたところ");
};
/** ボタンを左上へ動かして、窓を小さくした人 */
const moved = (from) => async (page, look) => {
  await page.setViewportSize({ width: 1920, height: 1040 });
  await page.addInitScript(fakeDevice, MANY);
  await page.goto(HOME);
  const { x, y, width, height } = await page.locator(".fab").boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(1500, 60, { steps: 5 });
  await page.mouse.up();
  await page.setViewportSize(from);
  await look("ボタンを動かして、窓を小さくしたところ");
  await page.locator(".fab").click();
  await look("動かしたボタンの一覧");
};

await goAround(browser, chosen(WINDOWS).flatMap(({ name, width, height }) => [["はじめて", first], ["たくさん", usual], ["1 つ", single], ["動かした", moved({ width, height })]].map(([who, go]) => ({
  where: `${width}x${height} ${name}｜${who}`, context: { viewport: { width, height } }, go,
}))));
await browser.close();
await server.close();
