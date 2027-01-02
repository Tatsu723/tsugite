import type { Exercise } from '../../types';

const memos = `export type Memo = { id: number; title: string; body: string };

export const memos: Memo[] = [
  { id: 1, title: "買い物", body: "牛乳と卵を買う" },
  { id: 2, title: "図書館", body: "本を返して、次の巻を借りる" },
  { id: 3, title: "部屋の掃除", body: "窓をふく" },
];`;

const exercises: Exercise[] = [
  {
    id: 'x39-detail',
    title: '一覧と詳細の画面を作る',
    kind: 'app',
    libs: ['react', 'router'],
    prompt: `
メモの一覧から、1件ずつの詳細の画面へ移動できるようにしましょう。

- \`/\`：一覧（\`ListPage\`）。題名を押すと、そのメモの詳細へ移動する
- \`/memos/:id\`：詳細（\`DetailPage\`）。URL の \`id\` のメモの本文を表示する。なければ「**メモが見つかりません**」と表示する
- それ以外の URL：「**ページが見つかりません**」と表示する

メモのデータは \`memos.ts\` に用意してあります。採点では、リンクを押したときと、URL を直接開いたときの画面を確かめます。
`,
    initial: {
      'App.tsx': `import { Link, Route, Routes, useParams } from "react-router";
import { memos } from "./memos";

function ListPage() {
  return (
    <ul>
      {memos.map((memo) => (
        // TODO：題名を、詳細の画面へのリンクにする
        <li key={memo.id}>{memo.title}</li>
      ))}
    </ul>
  );
}

function DetailPage() {
  // TODO：URL の id から、表示するメモを探す
  return <p>ここに本文を表示する</p>;
}

export default function App() {
  return (
    <main>
      <h1>メモ</h1>
      <Routes>
        <Route path="/" element={<ListPage />} />
        {/* TODO：詳細の画面と、見つからないときの画面 */}
      </Routes>
    </main>
  );
}`,
      'memos.ts': memos,
    },
    solution: {
      'App.tsx': `import { Link, Route, Routes, useParams } from "react-router";
import { memos } from "./memos";

function ListPage() {
  return (
    <ul>
      {memos.map((memo) => (
        <li key={memo.id}>
          <Link to={\`/memos/\${memo.id}\`}>{memo.title}</Link>
        </li>
      ))}
    </ul>
  );
}

function DetailPage() {
  const { id } = useParams(); // string | undefined
  const memo = memos.find((m) => m.id === Number(id));
  if (!memo) return <p>メモが見つかりません</p>;

  return (
    <article>
      <h2>{memo.title}</h2>
      <p>{memo.body}</p>
      <Link to="/">一覧に戻る</Link>
    </article>
  );
}

export default function App() {
  return (
    <main>
      <h1>メモ</h1>
      <Routes>
        <Route path="/" element={<ListPage />} />
        <Route path="/memos/:id" element={<DetailPage />} />
        <Route path="*" element={<p>ページが見つかりません</p>} />
      </Routes>
    </main>
  );
}`,
      'memos.ts': memos,
    },
    reject: [{ pattern: /<a[\s>]/, message: '`<a>` で移動すると、ページ全体が読み込み直されます。`Link` を使いましょう。' }],
    harness: `
import { createElement } from "react";
import { MemoryRouter } from "react-router";
import { render } from "@test/react";
import App from "./App";

const open = (url) => render(createElement(MemoryRouter, { initialEntries: [url] }, createElement(App)));

/** リンクを押して移動したあと、本文が出ているか */
async function follow(title, body) {
  const screen = await open("/");
  await screen.follow(title);
  return screen.text().includes(body);
}
/** URL を直接開いたとき、その文字が出ているか */
async function shows(url, text) {
  return (await open(url)).text().includes(text);
}
async function listCount() {
  return (await open("/")).texts("li").length;
}
`,
    tests: [
      { label: '/ を開いたときの、一覧の件数', expr: 'listCount()', expected: '3' },
      { label: '「図書館」を押すと、本文が表示される', expr: 'follow("図書館", "本を返して、次の巻を借りる")', expected: 'true' },
      { label: '/memos/3 を直接開くと、本文が表示される', expr: 'shows("/memos/3", "窓をふく")', expected: 'true' },
      { label: '/memos/999 で「メモが見つかりません」と出る', expr: 'shows("/memos/999", "メモが見つかりません")', expected: 'true' },
      { label: '/nazo で「ページが見つかりません」と出る', expr: 'shows("/nazo", "ページが見つかりません")', expected: 'true' },
    ],
    hints: [
      'リンクの行き先は、メモごとに変わります。`to={...}` の中で、テンプレートリテラルを使って URL を組み立てます。',
      '`useParams()` で取り出した `id` は**文字列**です。`memo.id` は数なので、`Number(id)` でそろえてから比べます。',
      '`find` は、見つからないと `undefined` を返します。先に「ない場合」を `return` で片付けると、そのあとは安心して使えます。',
      'どの URL にも合わなかったときの画面は、`<Route path="＿＿" element={...} />` です。',
    ],
  },
];

export default exercises;
