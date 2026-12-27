/**
 * 対応する窓の、ただ一つの一覧。画面を作る前に、ここにあるぜんぶでどう並ぶかを決める（AGENTS.md「書く前に決める」）。
 * npm run screens は、ここにある窓のぜんぶで、本物の Chrome をひらいて見る。増やすときは、ここに 1 行足す。
 * 窓に枠は無いので、electron/main.cjs の数字が、そのまま中の広さになる。
 */
export const WINDOWS = [
  { name: "いちばん小さい窓", width: 400, height: 300 },
  { name: "ミニプレイヤー", width: 480, height: 320 },
  { name: "画面の半分に寄せた窓", width: 960, height: 1040 },
  { name: "はじめの窓", width: 1200, height: 800 },
  { name: "大きなパソコン", width: 1920, height: 1040 },
];
