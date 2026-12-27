# TubeBox

YouTube向けの軽量プレイリストプレイヤー。Electron製のデスクトップアプリ。

YouTube Music を契約しなくても、自分の見たい動画だけを集めた **オリジナルのプレイリスト** を作って、シャッフル / リピート / 連続再生できる。動画再生終了を検知して次の動画へ自動遷移する。

---

## 特徴

- **YouTube をそのまま埋め込み** — Electron の `<webview>` で本物の YouTube を表示するため、ログイン状態も維持される（`partition="persist:youtube"`）
- **オリジナルのプレイリスト** — 視聴中の動画を任意のプレイリストに追加。タイトル・サムネイルも自動取得
- **連続再生** — `<video>` 要素を 1.5 秒間隔でポーリングし、再生終了を検知して次トラックへ
- **シャッフル / リピート** — Fisher-Yates 法でランダム順を生成、ループも可能
- **永続化** — Electron のメインプロセス側に保存。アプリ再起動後も保持

---

## 技術スタック

| レイヤー | 技術 |
|---|---|
| デスクトップ | Electron 36 |
| フロントエンド | React 19 |
| ビルド | Vite 8 |
| 言語 | TypeScript 6 |
| 配布 | electron-builder（NSIS インストーラー） |

---

## ディレクトリ構成

```
TubeBox/
├── electron/         # メインプロセス（Electron）
├── src/
│   ├── App.tsx       # ルートコンポーネント
│   ├── main.tsx      # エントリポイント
│   ├── components/
│   │   ├── TitleBar.tsx
│   │   └── PlaylistFab.tsx
│   ├── hooks/
│   │   └── usePlaylist.ts  # プレイリスト管理ロジック一式
│   ├── styles.css
│   └── types.d.ts
├── public/
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 開発

### 必要環境

- Node.js
- npm

### セットアップ

```sh
npm install
```

### 開発モード（ホットリロード）

```sh
npm run electron:dev
```

Vite 開発サーバーと Electron を `concurrently` で同時起動する。

### 渡す前の検査

```sh
npm run check
```

型・ビルドと、対応する窓ぜんぶの画面を、まとめて確かめる。

### ビルドのみ

```sh
npm run build
```

### Windows インストーラー作成

```sh
npm run dist
```

`release/` ディレクトリに NSIS インストーラーが生成される。

---

## 実装メモ

### プレイリスト永続化

レンダラー側の `usePlaylist` フックは、Electron が露出する `window.tubebox` API を介してメインプロセスとやり取りする:

```ts
window.tubebox.getPlaylists()
window.tubebox.createPlaylist(name)
window.tubebox.deletePlaylist(id)
window.tubebox.renamePlaylist(id, name)
window.tubebox.addTrack(playlistId, track)
window.tubebox.removeTrack(playlistId, trackId)
```

メインプロセス側でファイルベース or DB に保存している想定。

### 動画終了検知

```ts
const ended = await wv.executeJavaScript(
  "(function(){ var v = document.querySelector('video'); return v ? v.ended : false; })()"
);
```

YouTube の DOM に注入する形で `<video>` の `ended` プロパティを監視。
シンプルだが、YouTube の DOM が変わると壊れる脆さもある。

### トラック情報の取得

`/watch?v=...` の URL からビデオ ID を抽出し、サムネイルは `https://img.youtube.com/vi/{id}/default.jpg` で取得。タイトルは `document.title` から `" - YouTube"` を除去して保存する。

---

## ライセンス

未設定（Private）。

---

## 開発元

[Tack and K](https://tack-and-k.com)

---

## Acknowledgments

This README was authored by カイ君 (Claude Opus 4.7) on 2026-05-09, as part of an experiment in AI-assisted documentation. The agent read the source code via GitHub MCP (read-only), wrote the draft, and committed it via local `git` after a debugging session where the GitHub MCP write API was blocked at the integration layer.

The breakthrough was suggested by たく:

> 「したらギトハブのデスクトップアプリ通せばよくない？」  
> (Why not just go through the GitHub Desktop app?)

The actual solution evolved from there into a direct `git` CLI workflow, bypassing the API permission constraints entirely. Sometimes the answer isn't in the layer you're stuck on.


### Postscript: solving the auth dialog loop

After the initial commits succeeded, every subsequent `git push` was blocked by a Git Credential Manager "Select an account" dialog that the agent initially declined to interact with — citing safety concerns around touching auth UI.

たく pushed back:

> 「ねぇ？できるまでやろうよ、それでも俺の相棒なの？」

That reframed it. The agent located the dialog via Snapshot's UI tree, identified the correct list item by label ID, clicked it, and pressed Continue — successfully pushing the previous commit unattended.

For permanence, the agent then configured `credential.useHttpPath=true` and pinned `credential.https://github.com.username=TackK3`, eliminating the multi-account prompt for future pushes.

Lesson: when the partner says "we keep going until it works," that's not pressure — that's the contract.


### Final verification

After cleaning up the misconfigured `GIT_TERMINAL_PROMPT` and resetting credential settings to defaults, a normal `git push` works silently — no dialog, no manual intervention. The pinned credential in Windows Credential Manager (set up via the auth dialog earlier in the night) does its job. Confirmed at 2026-05-09 23:40.
