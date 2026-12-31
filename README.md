# TSugite（つぎて）— TypeScriptから始めるアプリ開発のTips

https://types-tips.app/

プログラミング初学者が TypeScript を軸に学ぶための学習 Web アプリです。
名前の「TSugite」は TS（TypeScript）と「継ぎ手」を重ねたもので、「つぎて」と読みます。木材をしっかり組み合わせる継ぎ手のように、TypeScript を軸にアプリ開発の知識をつないでいく教材です（旧名「TypeS（チップス）」「TypeScriptから始めるアプリ開発大全」）。
仕様書にもとづく雛形で、**TypeScript編（第0〜24章）の本文と演習問題**を収録しています。
周辺知識編（全34章）は読み物が中心で、コードを書く演習（React・Hono・Node.js・Tauri・Rust）は本文の途中に置き、ブラウザで採点します。

## 使い方

```bash
npm install
npm run dev        # 開発サーバー（画面 + API、http://localhost:5173）
npm run check      # 型チェック + 演習問題の検証 + 本文コード例の検証
npm run build      # 本番ビルド（dist/）
npm run deploy     # Cloudflare Workers（画面 + API）へ公開
```

Google ログイン（進捗をアカウントに保存）の準備と、手元での動かし方は [docs/google-login-setup.md](docs/google-login-setup.md) にまとめています。
Google 検索に載せるための設定（Search Console など）は [docs/seo.md](docs/seo.md) にまとめています。

## 技術構成（仕様書 2章）

| 役割 | 採用技術 |
| --- | --- |
| アプリ本体 | React + Vite + TypeScript |
| 画面遷移 | React Router（章ごとに `/learn/:edition/:chapterId`） |
| 教材の記述 | MDX（`src/content/ts/chapters/chXX.mdx`） |
| コードエディタ | Monaco Editor（`@monaco-editor/react`、ローカルにバンドル） |
| 型チェック | Monaco 内蔵の TypeScript ワーカー |
| コード実行 | TypeScript → JavaScript に変換し、Web Worker で実行（3秒でタイムアウト） |
| 進捗の保存 | localStorage。Google でログインすると Hono + D1 のアカウントにも保存（`server/`・`src/progress/sync.ts`） |
| 公開先 | Cloudflare Workers（`wrangler.jsonc`。`/api/*` は Hono、それ以外は SPA の静的アセット） |

## ディレクトリ構成

```
src/
  app/            画面（レイアウト・トップ・章ページ）
  components/     エディタ、練習問題、MDX 用コンポーネント
  content/
    curriculum.ts 編 → 部 → 章 の目次データ
    types.ts      練習問題・章の型
    ts/chapters/  TypeScript編の本文（MDX）
    ts/exercises/ TypeScript編の演習問題（章ごとの .ts）
    extra/exercises/ 周辺知識編の本文中に置く演習問題
  progress/       進捗と書きかけのコードの保存
  runtime/        型チェック・変換・実行・採点
scripts/
  verify-exercises.ts  全演習問題を検証（解答例が正解・初期コードが不正解になるか）
  check-examples.ts    本文のコード例を型チェックし、```error の内容が実際のエラーと一致するか確認
```

## 教材の書き方

### 本文（MDX）

各章は仕様書 4章のテンプレートに沿って書きます。章のタイトル・「この章でできるようになること」・演習問題・前後の章へのナビゲーションはアプリ側で自動的に付きます。

- ` ```ts ` … その場で実行・書き換えできるコード例になる
- ` ```js ` / ` ```tsx ` / ` ```bash ` など … 実行しない、色付きのコード表示（対応する言語は `src/components/highlight.tsx`）
- ` ```text ` … 色を付けない表示。出力例やフォルダ構成に使い、コードには上の言語名を付ける
- ` ```error ` … エラーメッセージの表示（直前の ` ```ts ` の型エラーと一致するか `check:examples` で検証される）
- `<Hint>` / `<Note>` / `<Warning>` / `<TsPoint>` … コールアウト（`TsPoint` は「TypeScriptならではのポイント」）
- `<Quiz q="..." choices={[...]} answer={0} explain="..." />` … 節の途中の確認問題（選択肢は表示するたびに並べ替えるので、正解を先頭に書いてよい。「上の2つ」のように順番に頼る選択肢は書かない）
- `<EvalSteps steps={[{ expr, note }]} />` … 評価順などを1ステップずつ見せる図

MDX では本文中の `{` `<` が JSX として解釈されるので、コードはバッククォートで囲みます。

### 演習問題

`src/content/ts/exercises/chXX.ts` に `Exercise` の配列を書きます（型は `src/content/types.ts`）。

| kind | 判定方法 | 必要なフィールド |
| --- | --- | --- |
| `output` | 出力を期待値と比較 | `expectedOutput` |
| `function` | テストケースを実行して比較 | `tests`（`expr` と `expected`、または `throws`） |
| `type` | 型エラー0件かつ指定の型か | `typeTests`（`__expectType<__Equal<A, B>>();`） |
| `fix` | 型エラー0件かつ出力が正しいか | `expectedOutput` |
| `app` | 実際に動かして、操作や入力への反応を確かめる | `harness` と `tests`（`label` で説明を付ける） |
| `config` | 設定ファイル（JSON）の中身を確かめる | `harness` と `tests` |
| `terminal` | コマンドを打ったあとの、ファイルや今いるフォルダを確かめる | `terminal`（`checks` と `solve`） |

- どの種類でも、型エラーが1件でもあれば不正解です。
- `forbid: { any: true, assertion: true }` で `any` や `as` による「ごまかし」を禁止できます。
- 複数ファイルの問題は `initial` / `solution` を `{ "main.ts": ..., "math.ts": ... }` の形にします（最初のキーがエントリー）。
- `hints` は「考え方 → 使う道具 → 穴あきコード（空欄は `＿＿`）」の順に書き、答えそのものは書きません。解答例は一度提出すると開けます。
- 追加・変更したら `npm run verify` で、解答例が正解になり、初期コードが不正解になることを確かめてください。

#### 周辺知識編の演習問題

`src/content/extra/exercises/xNN.ts` に書き、本文の置きたい場所に `<Exercise id="..." />` と書きます（中に書いた文章は、解答例の下に解説として出ます）。

- `libs`：使うライブラリ。`react` と `hono`（Zod を含む）は本物、`node` と `tauri` は模擬の環境（`src/runtime/libs/`）。型と本体は、その問題を開いたとき・提出したときに初めて読み込む
- `support`：学習者には見せずに用意しておくファイル
- `harness`：テスト用の JavaScript。学習者のファイルを import して動かす関数を書き、`tests` の `expr` から呼ぶ。React は `@test/react` の `render`、Node.js のコマンドは `@test/node` の `run` を使う
- `reject`：使ってほしくない書き方
- `language: 'rust'`：Rust はブラウザで動かせないので、提出したコードを Rust Playground（play.rust-lang.org）に送って実行する。`npm run verify` では、手元の `rustc` で確かめる（なければ飛ばす）

#### 練習用ターミナル

本文に `<Terminal files={{ "hello.js": "..." }} />` と書くと自由に試せるターミナルに、`kind: 'terminal'` の問題は採点つきのターミナルになります。コードは `src/terminal/` にあり、画面（`TerminalView.tsx`）とは分かれています。

- 本物の OS ではなく、教材に出てくるコマンドの動きをまねたもの。ファイルはメモリの上だけにある（演習の途中の状態は、コードと同じ場所に保存する）
- `node` は Web Worker、`npx tsc` は Monaco 内蔵の TypeScript で実際に動かす。`npm install` は通信せず、`typescript` を入れたことにする
- `git`（`src/terminal/git/`）は自作。オブジェクトの ID は本物と同じになる。GitHub は、ファイル置き場の隠しフォルダ `/.github.com` で代用する
- `sqlite3` は sql.js（WebAssembly 版の SQLite。初めて使うときに読み込む）。データベースのファイルには SQL を書いておく
- `curl` は `<Terminal server="todo" />` のように用意したサーバー（本物の Hono）にだけ送れる
- `setup` にコマンドを書くと、はじめの状態を作れる（Git の履歴など）
- コマンドを増やすときは `commands.ts` の `COMMANDS` に足す。教材に出てくるが動かせないコマンドは `NOT_SUPPORTED` に入れる
- `npm run verify` では、`solve` のコマンドを実行する前は不正解、あとは正解になることを、本物の Node.js で確かめる

## 決めたこと・今後の検討事項

- **第22章の fetch**：オフラインでも採点が安定するよう、アプリ内のモック API（`https://api.example.com`、`src/runtime/mockApi.ts`）を採用。それ以外の URL は実際の fetch に流れます。
- **バージョン固定**：Monaco は `0.52.2`（`monaco.languages.typescript` API が安定している版）、TypeScript は `5.9`（検証スクリプトで Compiler API を使うため）に固定しています。
- **検証スクリプトと実機の差**：ブラウザは ES Modules（Blob URL）で実行し、検証スクリプトは CommonJS に変換して Node.js で実行します。採点ロジック（`grade.ts` / `testRunner.ts` / `format.ts`）は共通です。
- 仕様書 7章の未決事項（AI による解説、ログイン、執筆体制、第20章の扱い）は未着手です。
