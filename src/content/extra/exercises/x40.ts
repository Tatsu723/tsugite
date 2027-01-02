import type { Exercise } from '../../types';

const server = `// server/index.ts
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { auth, loadUser, type AppEnv } from "./auth";
import { addMemo, deleteMemo, findMemo, listMemos } from "./store";

const app = new Hono<AppEnv>()
  .use("/api/*", csrf(), loadUser)
  .route("/api/auth", auth)
  .get("/api/me", (c) => c.json({ user: c.get("user") }))
  .get("/api/memos", async (c) => c.json(await listMemos(c.env.DB)))
  .post("/api/memos", zValidator("json", z.object({ text: z.string().trim().min(1).max(140) })), async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "ログインしてください" }, 401);
    const { text } = c.req.valid("json");
    return c.json(await addMemo(c.env.DB, user, text), 201);
  })
  .delete("/api/memos/:id", zValidator("param", z.object({ id: z.coerce.number() })), async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "ログインしてください" }, 401);
    const { id } = c.req.valid("param");
    const memo = await findMemo(c.env.DB, id);
    if (!memo) return c.json({ error: "メモが見つかりません" }, 404);
    if (memo.userId !== user.id) return c.json({ error: "自分のメモだけ削除できます" }, 403);
    await deleteMemo(c.env.DB, id);
    return c.json({ ok: true }, 200);
  });

export type AppType = typeof app;
export default app;`;

/** 採点用の、データベースとログインの代わり。関数の名前と型は本文の server/store.ts・server/auth.ts とそろえる */
const store = `// 採点用：データベースの代わりに、メモリに置く
export type Db = { name: string };
export type User = { id: number; name: string };
export type Memo = { id: number; userId: number; author: string; text: string; createdAt: string };
let rows: Memo[] = [];
let nextId = 1;
export const reset = () => { rows = []; nextId = 1; };
export const listMemos = async (_db: Db): Promise<Memo[]> => [...rows].reverse();
export const findMemo = async (_db: Db, id: number): Promise<{ id: number; userId: number } | undefined> => rows.find((m) => m.id === id);
export const addMemo = async (_db: Db, user: User, text: string): Promise<Memo> => {
  const memo = { id: nextId++, userId: user.id, author: user.name, text, createdAt: new Date().toISOString() };
  rows = [...rows, memo];
  return memo;
};
export const deleteMemo = async (_db: Db, id: number): Promise<void> => { rows = rows.filter((m) => m.id !== id); };`;
const auth = `// 採点用：Cookie の代わりに、X-User ヘッダーの番号でログインしたことにする
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import type { Db, User } from "./store";
export type AppEnv = { Bindings: { DB: Db }; Variables: { user: User | null } };
const users: User[] = [{ id: 1, name: "sato" }, { id: 2, name: "suzuki" }];
export const loadUser = createMiddleware<AppEnv>(async (c, next) => {
  c.set("user", users.find((u) => String(u.id) === c.req.header("X-User")) ?? null);
  await next();
});
export const auth = new Hono<AppEnv>().post("/logout", (c) => c.json({ ok: true }));`;

const exercises: Exercise[] = [
  {
    id: 'x40-api-owner',
    title: '自分のメモだけを消せるようにする',
    kind: 'app',
    libs: ['hono'],
    prompt: `
今の削除の API は、ログインしていない人でも、ほかの人のメモを消せてしまいます。**消してよいかを確かめてから**削除するようにしましょう。

- ログインしていない：\`401\` を返す
- その \`id\` のメモがない：\`404\` を返す
- ほかの人のメモ：\`403\` を返す
- 自分のメモ：削除して \`{ ok: true }\` を返す

ログインしている人は \`c.get("user")\`、メモの持ち主は \`findMemo\` で調べられます。エラーの本文は、投稿の API と同じ \`{ error: "..." }\` の形にします（文章は自由です）。
`,
    initial: { 'server.ts': `// server/index.ts
import { Hono } from "hono";
import { csrf } from "hono/csrf";
import { z } from "zod";
import { zValidator } from "@hono/zod-validator";
import { auth, loadUser, type AppEnv } from "./auth";
import { addMemo, deleteMemo, findMemo, listMemos } from "./store";

const app = new Hono<AppEnv>()
  .use("/api/*", csrf(), loadUser)
  .route("/api/auth", auth)
  .get("/api/me", (c) => c.json({ user: c.get("user") }))
  .get("/api/memos", async (c) => c.json(await listMemos(c.env.DB)))
  .post("/api/memos", zValidator("json", z.object({ text: z.string().trim().min(1).max(140) })), async (c) => {
    const user = c.get("user");
    if (!user) return c.json({ error: "ログインしてください" }, 401);
    const { text } = c.req.valid("json");
    return c.json(await addMemo(c.env.DB, user, text), 201);
  })
  .delete("/api/memos/:id", zValidator("param", z.object({ id: z.coerce.number() })), async (c) => {
    const { id } = c.req.valid("param");
    // TODO：消してよいかを確かめてから削除する
    await deleteMemo(c.env.DB, id);
    return c.json({ ok: true }, 200);
  });

export type AppType = typeof app;
export default app;` },
    solution: { 'server.ts': server },
    support: { 'store.ts': store, 'auth.ts': auth },
    harness: `
import app from "./server";
import { addMemo, reset } from "./store";

const env = { DB: { name: "test" } };
const call = (method, path, user, body) =>
  app.request(path, {
    method,
    headers: { "Content-Type": "application/json", ...(user ? { "X-User": user } : {}) },
    body: body && JSON.stringify(body),
  }, env);
const texts = async () => (await (await call("GET", "/api/memos")).json()).map((m) => m.text);

/** sato（1）のメモ 1 と、suzuki（2）のメモ 2 を用意してから削除する */
async function remove(user, id) {
  reset();
  await addMemo(env.DB, { id: 1, name: "sato" }, "牛乳を買う");
  await addMemo(env.DB, { id: 2, name: "suzuki" }, "本を返す");
  const res = await call("DELETE", "/api/memos/" + id, user);
  return [res.status, await texts()];
}
async function okBody() {
  reset();
  await addMemo(env.DB, { id: 1, name: "sato" }, "牛乳を買う");
  return (await call("DELETE", "/api/memos/1", "1")).json();
}
`,
    tests: [
      { label: 'ログインせずに削除（ステータスコードと、残ったメモ）', expr: 'remove(null, 1)', expected: '[401, ["本を返す", "牛乳を買う"]]' },
      { label: 'sato が、suzuki のメモを削除', expr: 'remove("1", 2)', expected: '[403, ["本を返す", "牛乳を買う"]]' },
      { label: 'sato が、ないメモ（999）を削除', expr: 'remove("1", 999)', expected: '[404, ["本を返す", "牛乳を買う"]]' },
      { label: 'sato が、自分のメモを削除', expr: 'remove("1", 1)', expected: '[200, ["本を返す"]]' },
      { label: '削除できたときの本文', expr: 'okBody()', expected: '{ ok: true }' },
    ],
    hints: [
      '確かめる順番は「ログインしているか」→「メモがあるか」→「自分のものか」です。だめだったら、その場で `return` します。',
      'ログインの確認は、すぐ上の投稿の API と同じ書き方です。',
      '`findMemo` は、なければ `undefined` を返します。先に `404` を返すと、そのあとは `memo.userId` を安心して使えます。',
      '持ち主の確認は `if (memo.userId !== ＿＿) return c.json({ error: "..." }, 403);` です。',
    ],
  },
  {
    id: 'x40-home',
    title: 'ログインしている人に合わせて画面を変える',
    kind: 'app',
    libs: ['react', 'router', 'hono'],
    prompt: `
\`TODO\` の3か所を埋めて、だれが見ているかに合わせて画面を変えましょう。

- **投稿のフォーム**：ログインしている人にだけ表示する
- **削除ボタン**：自分のメモにだけ表示する
- **投稿したら \`401\` が返ってきたとき**：\`onExpired()\` を呼んで、「**もう一度ログインしてください**」と表示する

\`user\` は、ログインしていなければ \`null\` です。
`,
    initial: { 'HomePage.tsx': `// src/HomePage.tsx
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { client, type Memo, type User } from "./api";
import styles from "./App.module.css";

type Props = {
  user: User | null;
  memos: Memo[];
  setMemos: (memos: Memo[]) => void;
  onExpired: () => void; // ログインの期限が切れていたときに呼ぶ
};

export function HomePage({ user, memos, setMemos, onExpired }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await client.api.memos.$post({ json: { text } });
    // TODO：ログインの期限が切れていたとき（401）の処理
    if (!res.ok) {
      setError("メモは 1〜140 文字で入力してください");
      return;
    }
    setMemos([await res.json(), ...memos]);
    setText("");
  }

  async function handleDelete(id: number) {
    setError("");
    const res = await client.api.memos[":id"].$delete({ param: { id: String(id) } });
    if (!res.ok) {
      setError("削除できませんでした");
      return;
    }
    setMemos(memos.filter((m) => m.id !== id));
  }

  return (
    <>
      {/* TODO：ログインしている人にだけ表示する */}
      <form onSubmit={handleSubmit} className={styles.form}>
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={140} aria-label="メモ" />
        <button type="submit" disabled={text.trim() === ""}>投稿</button>
      </form>
      {error && <p className={styles.error}>{error}</p>}
      <ul className={styles.list}>
        {memos.map((memo) => (
          <li key={memo.id} className={styles.item}>
            <span>{memo.text}</span>
            <Link to={\`/users/\${memo.userId}\`}>{memo.author}</Link>
            {/* TODO：自分のメモにだけ表示する */}
            <button onClick={() => handleDelete(memo.id)} aria-label={\`「\${memo.text}」を削除\`}>削除</button>
          </li>
        ))}
      </ul>
      {memos.length === 0 && <p className={styles.empty}>まだメモはありません</p>}
    </>
  );
}` },
    solution: { 'HomePage.tsx': `// src/HomePage.tsx
import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { client, type Memo, type User } from "./api";
import styles from "./App.module.css";

type Props = {
  user: User | null;
  memos: Memo[];
  setMemos: (memos: Memo[]) => void;
  onExpired: () => void; // ログインの期限が切れていたときに呼ぶ
};

export function HomePage({ user, memos, setMemos, onExpired }: Props) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const res = await client.api.memos.$post({ json: { text } });
    if (res.status === 401) {
      onExpired();
      setError("もう一度ログインしてください");
      return;
    }
    if (!res.ok) {
      setError("メモは 1〜140 文字で入力してください");
      return;
    }
    setMemos([await res.json(), ...memos]);
    setText("");
  }

  async function handleDelete(id: number) {
    setError("");
    const res = await client.api.memos[":id"].$delete({ param: { id: String(id) } });
    if (!res.ok) {
      setError("削除できませんでした");
      return;
    }
    setMemos(memos.filter((m) => m.id !== id));
  }

  return (
    <>
      {user && (
        <form onSubmit={handleSubmit} className={styles.form}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={140} aria-label="メモ" />
          <button type="submit" disabled={text.trim() === ""}>投稿</button>
        </form>
      )}
      {error && <p className={styles.error}>{error}</p>}
      <ul className={styles.list}>
        {memos.map((memo) => (
          <li key={memo.id} className={styles.item}>
            <span>{memo.text}</span>
            <Link to={\`/users/\${memo.userId}\`}>{memo.author}</Link>
            {memo.userId === user?.id && (
              <button onClick={() => handleDelete(memo.id)} aria-label={\`「\${memo.text}」を削除\`}>削除</button>
            )}
          </li>
        ))}
      </ul>
      {memos.length === 0 && <p className={styles.empty}>まだメモはありません</p>}
    </>
  );
}` },
    support: {
      'store.ts': store,
      'auth.ts': auth,
      'server.ts': server,
      'network.ts': `export const network: { user: string | null } = { user: null };`,
      'api.ts': `import { hc, type InferResponseType } from "hono/client";
import server, { type AppType } from "./server";
import { network } from "./network";

// 通信の代わりに、同じ場所で動く API を直接呼ぶ
export const client = hc<AppType>("http://localhost", {
  fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    // ブラウザでは Origin を自分で付けられないので、csrf() が確かめない JSON として送る
    headers.set("Content-Type", "application/json");
    if (network.user) headers.set("X-User", network.user);
    return server.request(input, { ...init, headers }, { DB: { name: "test" } });
  },
});

export type Memo = InferResponseType<typeof client.api.memos.$get>[number];
export type User = { id: number; name: string };`,
    },
    harness: `
import { createElement, useState } from "react";
import { MemoryRouter } from "react-router";
import { render } from "@test/react";
import { HomePage } from "./HomePage";
import { client } from "./api";
import { network } from "./network";
import { addMemo, reset } from "./store";

const sato = { id: 1, name: "sato" };
const db = { name: "test" };

/** App.tsx の代わりに、利用者と一覧の状態を持つ */
function Page({ user: first, memos: initial }) {
  const [user, setUser] = useState(first);
  const [memos, setMemos] = useState(initial);
  return createElement(HomePage, { user, memos, setMemos, onExpired: () => setUser(null) });
}
async function open(user) {
  reset();
  await addMemo(db, sato, "牛乳を買う");
  await addMemo(db, { id: 2, name: "suzuki" }, "本を返す");
  network.user = user && String(user.id);
  const memos = await (await client.api.memos.$get()).json();
  return render(createElement(MemoryRouter, null, createElement(Page, { user, memos })));
}
async function buttons(user) {
  return (await open(user)).texts("button");
}
async function inputs(user) {
  return (await open(user)).texts("input").length;
}
async function posted() {
  const screen = await open(sato);
  await screen.type("部屋の掃除");
  await screen.click("投稿");
  return screen.texts("span");
}
async function removed() {
  const screen = await open(sato);
  await screen.click("「牛乳を買う」を削除");
  return screen.texts("span");
}
/** 画面を開いたあとで、ログインの期限が切れる */
async function expired() {
  const screen = await open(sato);
  network.user = null;
  await screen.type("部屋の掃除");
  await screen.click("投稿");
  return [screen.text().includes("もう一度ログインしてください"), screen.texts("form").length, screen.texts("span").length];
}
`,
    tests: [
      { label: 'ログインしていないとき、入力欄の数', expr: 'inputs(null)', expected: '0' },
      { label: 'ログインしていないとき、ボタン', expr: 'buttons(null)', expected: '[]' },
      { label: 'sato で見たとき、ボタン', expr: 'buttons(sato)', expected: '["投稿", "削除"]' },
      { label: 'sato が投稿したあとの一覧', expr: 'posted()', expected: '["部屋の掃除", "本を返す", "牛乳を買う"]' },
      { label: 'sato が自分のメモを消したあとの一覧', expr: 'removed()', expected: '["本を返す"]' },
      { label: '期限切れで投稿（メッセージが出るか、フォームの数、メモの数）', expr: 'expired()', expected: '[true, 0, 2]' },
    ],
    hints: [
      '条件によって表示するかどうかを変えるには、`{条件 && (<form>...</form>)}` と書きます（「フロントエンド」の章）。',
      '自分のメモかどうかは、`memo.userId` と、ログインしている人の `id` を比べます。`user` は `null` のこともあるので、`user?.id` と書きます。',
      '`401` かどうかは `res.status === 401` でわかります。`res.ok` の確認より**前**に書かないと、先に「1〜140 文字で」のメッセージが出てしまいます。',
    ],
  },
];

export default exercises;
