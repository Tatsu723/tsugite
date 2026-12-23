import type { Exercise } from '../../types';

const server = `// server/index.ts
import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";

type Memo = { id: number; text: string; createdAt: string };

// 簡単にするため、データはメモリに置く（再起動すると消える）
let memos: Memo[] = [];
let nextId = 1;

const app = new Hono()
  .get("/api/memos", (c) => c.json(memos))
  .post(
    "/api/memos",
    zValidator("json", z.object({ text: z.string().trim().min(1).max(140) })),
    (c) => {
      const { text } = c.req.valid("json");
      const memo: Memo = { id: nextId++, text, createdAt: new Date().toISOString() };
      memos = [memo, ...memos]; // 新しいものを先頭に（「値と参照」の章のイミュータブルな更新）
      return c.json(memo, 201);
    },
  )
  .delete("/api/memos/:id", zValidator("param", z.object({ id: z.coerce.number() })), (c) => {
    const { id } = c.req.valid("param");
    memos = memos.filter((m) => m.id !== id);
    return c.json({ ok: true });
  });

export type AppType = typeof app;
export default app;`;

const exercises: Exercise[] = [
  {
    id: 'x33-api-delete',
    title: 'メモを削除する API',
    kind: 'app',
    libs: ['hono'],
    prompt: `
\`DELETE /api/memos/:id\` で、指定した \`id\` のメモを削除する API を作りましょう。満たしてほしい条件は次のとおりです。

- URL の \`:id\` の部分を、**数として** Zod でチェックする（\`/api/memos/abc\` のような URL は \`400\` にする）
- \`memos\` を直接書き換えず、指定した \`id\` **以外**のメモだけを残した新しい配列にする
- 削除できたら \`{ ok: true }\` を返す
- \`.post(...)\` のうしろの \`;\` を消して、メソッドチェーンでつなげる（\`AppType\` に削除の API の型も入るように）
`,
    initial: { 'server.ts': `// server/index.ts
import { Hono } from "hono";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";

type Memo = { id: number; text: string; createdAt: string };

// 簡単にするため、データはメモリに置く（再起動すると消える）
let memos: Memo[] = [];
let nextId = 1;

const app = new Hono()
  .get("/api/memos", (c) => c.json(memos))
  .post(
    "/api/memos",
    zValidator("json", z.object({ text: z.string().trim().min(1).max(140) })),
    (c) => {
      const { text } = c.req.valid("json");
      const memo: Memo = { id: nextId++, text, createdAt: new Date().toISOString() };
      memos = [memo, ...memos]; // 新しいものを先頭に（「値と参照」の章のイミュータブルな更新）
      return c.json(memo, 201);
    },
  );
  // TODO：ここに .delete(...) をつなげて、削除の API を作る

export type AppType = typeof app;
export default app;` },
    solution: { 'server.ts': server },
    reject: [
      { pattern: /\bmemos\s*\.\s*(splice|pop|shift)\s*\(/, message: 'memos を直接書き換えずに、新しい配列を作って入れ直しましょう。' },
      { pattern: /\bdelete\s+memos\b/, message: 'memos を直接書き換えずに、新しい配列を作って入れ直しましょう。' },
    ],
    // AppType に DELETE /api/memos/:id が入っているか
    typeTests: `
type __Client = ReturnType<typeof import("hono/client").hc<AppType>>;
__expectType<__Client["api"]["memos"][":id"]["$delete"] extends (...args: any[]) => Promise<unknown> ? true : false>();
`,
    harness: `
import app from "./server";

const post = async (text) =>
  (await (await app.request("/api/memos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  })).json()).id;
const texts = async () => (await (await app.request("/api/memos")).json()).map((m) => m.text);
const del = (id) => app.request("/api/memos/" + id, { method: "DELETE" });

let ids;
async function setup() {
  ids ??= [await post("牛乳を買う"), await post("本を返す"), await post("部屋の掃除")];
}
async function remove() {
  await setup();
  const res = await del(ids[1]);
  return [res.status, res.ok ? await res.json() : await res.text()];
}
`,
    tests: [
      { label: '存在するメモの削除（ステータスコードと本文）', expr: 'remove()', expected: '[200, { ok: true }]' },
      { label: '削除したあとの一覧', expr: 'texts()', expected: '["部屋の掃除", "牛乳を買う"]' },
      { label: 'DELETE /api/memos/abc のステータスコード', expr: 'del("abc").then((r) => r.status)', expected: '400' },
      { label: 'abc を送ったあとの一覧（変わらない）', expr: 'texts()', expected: '["部屋の掃除", "牛乳を買う"]' },
    ],
    hints: [
      'URL の一部をチェックするには、`zValidator("json", ...)` の代わりに `zValidator("param", ...)` を使います。',
      'URL の一部は、いつも**文字列**で届きます。`z.coerce.number()` は、文字列を数に変換してからチェックします。',
      '「指定した `id` 以外を残す」は、TypeScript編の「配列メソッドとコールバック」の章の `filter` です。',
    ],
  },
  {
    id: 'x33-app-delete',
    title: '削除と、空のメモの防止',
    kind: 'app',
    libs: ['react', 'hono'],
    prompt: `
\`TODO\` の2か所を埋めましょう。

- \`handleDelete\`：ステップ2で作った削除の API を \`client\` から呼び、**成功したら**、画面の一覧（\`memos\`）からもそのメモを取り除く
- **投稿ボタン**：入力欄が空のとき、または**空白だけ**のときは押せないようにする

ステップ3の \`api.ts\` と、削除の API まで完成したサーバーは、採点用に用意してあります。採点では、実際にメモを投稿して、ボタンを押したときの動きを確かめます。
`,
    initial: { 'App.tsx': `// src/App.tsx
import { useEffect, useState, type FormEvent } from "react";
import { client, type Memo } from "./api";
import styles from "./App.module.css";

export default function App() {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  // 最初に1回だけ、一覧を読み込む
  useEffect(() => {
    (async () => {
      const res = await client.api.memos.$get();
      setMemos(await res.json());
    })();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // フォームの送信でページが再読み込みされるのを止める
    setError("");
    const res = await client.api.memos.$post({ json: { text } });
    if (!res.ok) {
      setError("メモは 1〜140 文字で入力してください");
      return;
    }
    const memo = await res.json();
    setMemos([memo, ...memos]);
    setText("");
  }

  async function handleDelete(id: number) {
    // TODO：API でメモを削除し、画面の一覧からも取り除く
  }

  return (
    <main className={styles.page}>
      <h1>ひとことメモ</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="いま思ったことを一言で"
          maxLength={140}
          aria-label="メモ"
        />
        <button type="submit" disabled={false /* TODO：空のときは押せないようにする */}>投稿</button>
      </form>
      {error && <p className={styles.error}>{error}</p>}
      <p className={styles.count}>{text.length} / 140</p>

      <ul className={styles.list}>
        {memos.map((memo) => (
          <li key={memo.id} className={styles.item}>
            <span>{memo.text}</span>
            <time>{new Date(memo.createdAt).toLocaleString("ja-JP")}</time>
            <button onClick={() => handleDelete(memo.id)} aria-label={\`「\${memo.text}」を削除\`}>削除</button>
          </li>
        ))}
      </ul>
      {memos.length === 0 && <p className={styles.empty}>まだメモはありません</p>}
    </main>
  );
}` },
    solution: { 'App.tsx': `// src/App.tsx
import { useEffect, useState, type FormEvent } from "react";
import { client, type Memo } from "./api";
import styles from "./App.module.css";

export default function App() {
  const [memos, setMemos] = useState<Memo[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  // 最初に1回だけ、一覧を読み込む
  useEffect(() => {
    (async () => {
      const res = await client.api.memos.$get();
      setMemos(await res.json());
    })();
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); // フォームの送信でページが再読み込みされるのを止める
    setError("");
    const res = await client.api.memos.$post({ json: { text } });
    if (!res.ok) {
      setError("メモは 1〜140 文字で入力してください");
      return;
    }
    const memo = await res.json();
    setMemos([memo, ...memos]);
    setText("");
  }

  async function handleDelete(id: number) {
    const res = await client.api.memos[":id"].$delete({ param: { id: String(id) } });
    if (!res.ok) {
      setError("削除できませんでした");
      return;
    }
    setMemos(memos.filter((m) => m.id !== id));
  }

  return (
    <main className={styles.page}>
      <h1>ひとことメモ</h1>
      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="いま思ったことを一言で"
          maxLength={140}
          aria-label="メモ"
        />
        <button type="submit" disabled={text.trim() === ""}>投稿</button>
      </form>
      {error && <p className={styles.error}>{error}</p>}
      <p className={styles.count}>{text.length} / 140</p>

      <ul className={styles.list}>
        {memos.map((memo) => (
          <li key={memo.id} className={styles.item}>
            <span>{memo.text}</span>
            <time>{new Date(memo.createdAt).toLocaleString("ja-JP")}</time>
            <button onClick={() => handleDelete(memo.id)} aria-label={\`「\${memo.text}」を削除\`}>削除</button>
          </li>
        ))}
      </ul>
      {memos.length === 0 && <p className={styles.empty}>まだメモはありません</p>}
    </main>
  );
}` },
    support: {
      'server.ts': server,
      'network.ts': `export const network = { failDelete: false };`,
      'api.ts': `import { hc, type InferResponseType } from "hono/client";
import server, { type AppType } from "./server";
import { network } from "./network";

// 通信の代わりに、同じ場所で動く API を直接呼ぶ
export const client = hc<AppType>("http://localhost", {
  fetch: async (input: RequestInfo | URL, init?: RequestInit) =>
    network.failDelete && init?.method === "DELETE"
      ? new Response("Internal Server Error", { status: 500 })
      : server.request(input, init),
});

export type Memo = InferResponseType<typeof client.api.memos.$get>[number];`,
    },
    harness: `
import { createElement } from "react";
import { render } from "@test/react";
import App from "./App";
import server from "./server";
import { network } from "./network";

const list = async () => (await server.request("/api/memos")).json();

/** サーバーを空にしてから2つ投稿し、画面を開く */
async function open() {
  network.failDelete = false;
  for (const m of await list()) await server.request("/api/memos/" + m.id, { method: "DELETE" });
  for (const text of ["牛乳を買う", "本を返す"]) {
    await server.request("/api/memos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
  }
  return render(createElement(App));
}
async function submitDisabled(text) {
  const screen = await open();
  if (text) await screen.type(text);
  return screen.disabled("投稿");
}
async function posted() {
  const screen = await open();
  await screen.type("部屋の掃除");
  await screen.click("投稿");
  return screen.texts("span");
}
async function deleted(fail) {
  const screen = await open();
  network.failDelete = fail;
  await screen.click("「牛乳を買う」を削除");
  return { screen: screen.texts("span"), server: (await list()).map((m) => m.text) };
}
`,
    tests: [
      { label: '入力欄が空のとき、投稿ボタンの disabled', expr: 'submitDisabled("")', expected: 'true' },
      { label: '空白だけのとき、投稿ボタンの disabled', expr: 'submitDisabled("   ")', expected: 'true' },
      { label: '文字を入力したとき、投稿ボタンの disabled', expr: 'submitDisabled("こんにちは")', expected: 'false' },
      { label: '投稿したあとの画面の一覧', expr: 'posted()', expected: '["部屋の掃除", "本を返す", "牛乳を買う"]' },
      { label: '「牛乳を買う」を削除したあとの画面の一覧', expr: 'deleted(false).then((r) => r.screen)', expected: '["本を返す"]' },
      { label: '「牛乳を買う」を削除したあとの API の一覧', expr: 'deleted(false).then((r) => r.server)', expected: '["本を返す"]' },
      { label: 'API が失敗したときの画面の一覧（消さない）', expr: 'deleted(true).then((r) => r.screen)', expected: '["本を返す", "牛乳を買う"]' },
    ],
    hints: [
      'API の呼び方は、`$get` や `$post` と同じ形です。URL に `:id` がある API は、`client.api.memos[":id"]` のように書き、引数の `param` で値を渡します。URL の一部なので、値は**文字列**にします。',
      '`client.api.memos[":id"].$` まで打つと、エディタが使えるメソッドの候補を出してくれます。これが Hono RPC で型を共有しているうれしさです。',
      '一覧から取り除くのは、API と同じく `filter` です。API が成功したかどうかは `res.ok` でわかります。',
      '空白だけかどうかは、文字列の `trim()`（前後の空白を取り除く）を使うと調べられます。',
    ],
  },
];

export default exercises;
