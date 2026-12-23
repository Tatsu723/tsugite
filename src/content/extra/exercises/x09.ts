import type { Exercise } from '../../types';

const parts = `import { useState } from "react";

export type Todo = { id: number; title: string; done: boolean };

// 絞り込みを試せるように、はじめから入れておく ToDo
export const initialTodos: Todo[] = [
  { id: 1, title: "牛乳を買う", done: true },
  { id: 2, title: "レポートを出す", done: false },
  { id: 3, title: "本を返す", done: true },
];

export function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <ul>
      {todos.map((todo) => (
        <li key={todo.id}>{todo.title}</li>
      ))}
    </ul>
  );
}

export function AddTodo({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (title.trim() === "") return;
        onAdd(title.trim());
        setTitle(""); // 送ったら入力欄を空にする
      }}
    >
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="やること" />
      <button disabled={title.trim() === ""}>追加</button>
      <span>{title.length} / 50</span>
    </form>
  );
}`;

const exercises: Exercise[] = [
  {
    id: 'x09-filter',
    title: '表示を絞り込む',
    kind: 'app',
    libs: ['react'],
    prompt: `
「状態をどこに置くか」の \`TodoApp\` に、「すべて」「未完了」「完了」の3つのボタンで、表示する ToDo を絞り込む機能を足しましょう。

- 今どれが選ばれているかを、状態として持つ（はじめは「すべて」）
- 絞り込んだあとの一覧は、**状態にしない**（何から計算できるでしょうか）
- 選ばれているボタンは押せないようにする（\`disabled\`）

\`AddTodo\` と \`TodoList\` は、\`parts.tsx\` に用意してあります。採点では、実際にボタンを押したときの画面を確かめます。
`,
    initial: { 'TodoApp.tsx': `import { useState } from "react";
import { AddTodo, TodoList, initialTodos, type Todo } from "./parts";

export function TodoApp() {
  const [todos, setTodos] = useState<Todo[]>(initialTodos);
  // TODO：今どれが選ばれているかの状態と、絞り込んだ一覧を用意する

  return (
    <main>
      <AddTodo onAdd={(title) => setTodos([...todos, { id: Date.now(), title, done: false }])} />
      {/* TODO：「すべて」「未完了」「完了」のボタンを並べる */}
      <TodoList todos={todos} />
    </main>
  );
}`, 'parts.tsx': parts },
    solution: { 'TodoApp.tsx': `import { useState } from "react";
import { AddTodo, TodoList, initialTodos, type Todo } from "./parts";

type Filter = "all" | "active" | "done";
const labels: Record<Filter, string> = { all: "すべて", active: "未完了", done: "完了" };

export function TodoApp() {
  const [todos, setTodos] = useState<Todo[]>(initialTodos);
  const [filter, setFilter] = useState<Filter>("all");

  // 状態にせず、毎回計算する
  const visible = todos.filter((t) => (filter === "all" ? true : filter === "done" ? t.done : !t.done));

  return (
    <main>
      <AddTodo onAdd={(title) => setTodos([...todos, { id: Date.now(), title, done: false }])} />
      <div>
        {(["all", "active", "done"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} disabled={filter === f}>
            {labels[f]}
          </button>
        ))}
      </div>
      <TodoList todos={visible} />
    </main>
  );
}`, 'parts.tsx': parts },
    harness: `
import { createElement } from "react";
import { render } from "@test/react";
import { TodoApp } from "./TodoApp";

/** ボタンを順番に押したあとの一覧 */
async function after(...labels) {
  const screen = await render(createElement(TodoApp));
  for (const label of labels) await screen.click(label);
  return screen.texts("li");
}
/** ボタンを順番に押したあとに、押せなくなっているボタン */
async function selected(...labels) {
  const screen = await render(createElement(TodoApp));
  for (const label of labels) await screen.click(label);
  return ["すべて", "未完了", "完了"].filter((name) => screen.disabled(name));
}
async function addWhile(label) {
  const screen = await render(createElement(TodoApp));
  await screen.click(label);
  await screen.type("部屋の掃除");
  await screen.click("追加");
  return screen.texts("li");
}
`,
    tests: [
      { label: 'はじめの一覧', expr: 'after()', expected: '["牛乳を買う", "レポートを出す", "本を返す"]' },
      { label: 'はじめに押せないボタン', expr: 'selected()', expected: '["すべて"]' },
      { label: '「未完了」を押したときの一覧', expr: 'after("未完了")', expected: '["レポートを出す"]' },
      { label: '「完了」を押したときの一覧', expr: 'after("完了")', expected: '["牛乳を買う", "本を返す"]' },
      { label: '「完了」を押したあと、押せないボタン', expr: 'selected("完了")', expected: '["完了"]' },
      { label: '「完了」→「すべて」と押したときの一覧', expr: 'after("完了", "すべて")', expected: '["牛乳を買う", "レポートを出す", "本を返す"]' },
      { label: '「未完了」を選んだまま ToDo を足したときの一覧', expr: 'addWhile("未完了")', expected: '["レポートを出す", "部屋の掃除"]' },
    ],
    hints: [
      '選ばれているものは `"all" | "active" | "done"` の3通りなので、TypeScript編の「型エイリアス」の章のユニオン型とリテラル型で型を作れます。',
      '絞り込んだ一覧は、`todos` と「選ばれているもの」から `filter` で計算できます。',
      '3つのボタンは、`["all", "active", "done"]` の配列を `map` して作ると短く書けます。',
    ],
  },
];

export default exercises;
