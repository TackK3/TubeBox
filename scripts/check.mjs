/**
 * 渡す前の検査を、ぜんぶまとめて動かす。1 つでも落ちれば、落ちた所の出力を見せて、終わりの合図を 1 にする。
 *   npm run check
 * YouTube にはつながない。
 */
import { spawn } from "node:child_process";
import { delimiter, dirname } from "node:path";

const pathName = Object.keys(process.env).find((name) => name.toUpperCase() === "PATH") ?? "PATH";
const env = { ...process.env, CI: "1", [pathName]: [dirname(process.execPath), process.env[pathName]].join(delimiter) };
const node = `"${process.execPath}"`;

/** @param {string} name @param {string} command @returns {Promise<boolean>} */
const run = (name, command) => new Promise((resolve) => {
  const since = Date.now();
  let words = "";
  const child = spawn(command, { shell: true, env, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (data) => { words += data; });
  child.stderr.on("data", (data) => { words += data; });
  child.on("close", (code) => {
    const good = code === 0;
    console.log(`${good ? "✓" : "✗"} ${name}（${Math.round((Date.now() - since) / 1000)} 秒）`);
    if (!good) console.log(words.trimEnd().split("\n").slice(-60).join("\n"));
    resolve(good);
  });
});
/** 互いに待たなくてよい物を、同時に動かす。途中で 1 つ落ちても、ほかも最後まで見る @param {[string, string][]} jobs */
const together = async (...jobs) => (await Promise.all(jobs.map((job) => run(...job)))).every(Boolean);

const good = await together(["型とビルド", "npm run build"])
  && await together(["対応する窓ぜんぶの画面", `${node} scripts/screens/run.mjs`]);
console.log(good ? "ぜんぶ合格" : "まだ渡せない");
if (!good) process.exitCode = 1;
