import type { Exercise } from '../../types';

/** 各問題で共通の型定義 */
const TYPES = `type Todo =
  | { id: number; title: string; status: "active" }
  | { id: number; title: string; status: "done"; completedAt: string };

type State = { readonly todos: readonly Todo[]; readonly nextId: number };
`;

const ADD_TODO = `function addTodo(state: State, title: string): State {
  if (title.trim() === "") {
    return state;
  }
  const todo: Todo = { id: state.nextId, title, status: "active" };
  return { todos: [...state.todos, todo], nextId: state.nextId + 1 };
}
`;

const COMPLETE_REMOVE = `function completeTodo(state: State, id: number, at: string): State {
  return {
    ...state,
    todos: state.todos.map((t): Todo =>
      t.id === id && t.status === "active" ? { id: t.id, title: t.title, status: "done", completedAt: at } : t,
    ),
  };
}

function removeTodo(state: State, id: number): State {
  return { ...state, todos: state.todos.filter((t) => t.id !== id) };
}
`;

const FORMAT = `function formatTodo(todo: Todo): string {
  switch (todo.status) {
    case "active":
      return \`[ ] \${todo.id}. \${todo.title}\`;
    case "done":
      return \`[x] \${todo.id}. \${todo.title}（\${todo.completedAt} 完了）\`;
  }
}

function formatList(state: State): string {
  if (state.todos.length === 0) {
    return "ToDoはありません";
  }
  return state.todos.map(formatTodo).join("\\n");
}
`;

/** テストで使うサンプルの状態 */
const SAMPLE = `const sample: State = {
  todos: [
    { id: 1, title: "牛乳を買う", status: "active" },
    { id: 2, title: "レポートを書く", status: "done", completedAt: "2026-11-27" },
  ],
  nextId: 3,
};
`;

const exercises: Exercise[] = [
  {
    id: 'ch18-1',
    title: 'ステップ1：ToDo を追加する',
    kind: 'function',
    prompt: `状態とタイトルを受け取り、ToDo を追加した**新しい状態**を返す関数 \`addTodo\` を書きましょう。

- 追加する ToDo の \`id\` は \`state.nextId\`、\`status\` は \`"active"\`
- 新しい状態の \`nextId\` は1増やす
- タイトルが空（前後の空白を除くと \`""\`）のときは、何も追加せず元の状態をそのまま返す
- 元の状態は書き換えない`,
    initial: `${TYPES}
${SAMPLE}
function addTodo(state: State, title: string): State {
  // ここに処理を書こう
  return state;
}

console.log(addTodo(sample, "部屋の掃除"));
`,
    solution: `${TYPES}
${SAMPLE}
${ADD_TODO}
console.log(addTodo(sample, "部屋の掃除"));
`,
    tests: [
      {
        expr: 'addTodo({ todos: [], nextId: 1 }, "牛乳を買う")',
        expected: '({ todos: [{ id: 1, title: "牛乳を買う", status: "active" }], nextId: 2 })',
      },
      { expr: 'addTodo(sample, "部屋の掃除").todos[2]', expected: '({ id: 3, title: "部屋の掃除", status: "active" })' },
      { expr: 'addTodo(sample, "部屋の掃除").nextId', expected: '4' },
      { expr: 'addTodo(sample, "   ") === sample', expected: 'true' },
      { expr: '(addTodo(sample, "部屋の掃除"), sample.todos.length)', expected: '2' },
    ],
    hints: [
      '手順は3つです。空のタイトルなら元の状態を返す、新しい ToDo を作る、新しい状態を作って返す。',
      '空かどうかは `title.trim()` で調べます。新しい配列は `push` ではなくスプレッド構文で作ります。',
      '`const todo: Todo = { id: ＿＿, title, status: ＿＿ };` を作り、`return { todos: [＿＿], nextId: ＿＿ };` で返します。',
    ],
  },
  {
    id: 'ch18-2',
    title: 'ステップ2：完了と削除',
    kind: 'function',
    prompt: `次の2つの関数を書きましょう。どちらも元の状態は書き換えず、新しい状態を返します。

- \`completeTodo(state, id, at)\`：指定した ID の ToDo が**未完了なら**、\`status: "done"\`・\`completedAt: at\` に変える。すでに完了しているものは変えない
- \`removeTodo(state, id)\`：指定した ID の ToDo を取り除く

\`nextId\` はどちらの関数でも変わりません。`,
    initial: `${TYPES}
${SAMPLE}
function completeTodo(state: State, id: number, at: string): State {
  // ここに処理を書こう
  return state;
}

function removeTodo(state: State, id: number): State {
  // ここに処理を書こう
  return state;
}

console.log(completeTodo(sample, 1, "2026-11-28"));
console.log(removeTodo(sample, 2));
`,
    solution: `${TYPES}
${SAMPLE}
${COMPLETE_REMOVE}
console.log(completeTodo(sample, 1, "2026-11-28"));
console.log(removeTodo(sample, 2));
`,
    tests: [
      {
        expr: 'completeTodo(sample, 1, "2026-11-28").todos[0]',
        expected: '({ id: 1, title: "牛乳を買う", status: "done", completedAt: "2026-11-28" })',
      },
      {
        expr: 'completeTodo(sample, 2, "2030-01-01").todos[1]',
        expected: '({ id: 2, title: "レポートを書く", status: "done", completedAt: "2026-11-27" })',
      },
      { expr: '(completeTodo(sample, 1, "2026-11-28"), sample.todos[0].status)', expected: '"active"' },
      { expr: 'removeTodo(sample, 1)', expected: '({ todos: [{ id: 2, title: "レポートを書く", status: "done", completedAt: "2026-11-27" }], nextId: 3 })' },
      { expr: 'removeTodo(sample, 99).todos.length', expected: '2' },
      { expr: '(removeTodo(sample, 1), sample.todos.length)', expected: '2' },
    ],
    hints: [
      '`completeTodo` は「1つだけ変えた配列」、`removeTodo` は「1つ除いた配列」を作ります。それぞれ、どの配列メソッドが合うでしょうか。',
      '変えるのは「ID が同じ」**かつ**「未完了」のものだけです。`map` のコールバックの戻り値の型を `(t): Todo => ...` と書いておくと、TypeScriptが正しい形かを確かめてくれます。',
      '完了した ToDo は `{ id: ＿＿, title: ＿＿, status: "done", completedAt: ＿＿ }` の形です。`nextId` は、そのまま引き継ぎます。',
    ],
  },
  {
    id: 'ch18-3',
    title: 'ステップ3：一覧を表示する',
    kind: 'output',
    prompt: `一覧を表示する関数を2つ書きましょう。

- \`formatTodo(todo)\`：ToDo 1件を文字列にする
  - 未完了：\`[ ] 1. 牛乳を買う\`
  - 完了：\`[x] 2. レポートを書く（2026-11-27 完了）\`
- \`formatList(state)\`：すべての ToDo を \`formatTodo\` で文字列にして、改行（\`"\\n"\`）でつなげる。ToDo が1件もなければ \`ToDoはありません\`

正しく書けると、次のように出力されます。

\`\`\`
[ ] 1. 牛乳を買う
[x] 2. レポートを書く（2026-11-27 完了）
ToDoはありません
\`\`\``,
    initial: `${TYPES}
${SAMPLE}
function formatTodo(todo: Todo): string {
  // ここに処理を書こう
  return "";
}

function formatList(state: State): string {
  // ここに処理を書こう
  return "";
}

console.log(formatList(sample));
console.log(formatList({ todos: [], nextId: 1 }));
`,
    solution: `${TYPES}
${SAMPLE}
${FORMAT}
console.log(formatList(sample));
console.log(formatList({ todos: [], nextId: 1 }));
`,
    expectedOutput: '[ ] 1. 牛乳を買う\n[x] 2. レポートを書く（2026-11-27 完了）\nToDoはありません',
    hints: [
      '`formatTodo` は、`status` によって形が変わります。`completedAt` は、完了しているときだけ使えます。',
      '配列の要素を区切り文字でつなげるには `配列.join("\\n")` を使います。`formatList` では、先に0件の場合を処理しましょう。',
      '`state.todos.map(＿＿).join(＿＿)` の形です。用意した関数は、名前だけでコールバックとして渡せます。',
    ],
  },
  {
    id: 'ch18-4',
    title: 'ステップ4：コマンドで操作する',
    kind: 'function',
    advanced: true,
    prompt: `操作を表す型 \`Command\` と、状態にコマンドを適用する関数 \`apply\` を完成させましょう。

- \`{ type: "add"; title: string }\` → \`addTodo\`
- \`{ type: "complete"; id: number; at: string }\` → \`completeTodo\`
- \`{ type: "remove"; id: number }\` → \`removeTodo\`

\`apply\` は switch 文で書き、\`default\` で \`never\` を使った網羅性チェックをしましょう（「判別可能なユニオン」の章）。
これまでに作った関数は、すでに用意してあります。`,
    initial: `${TYPES}
${ADD_TODO}
${COMPLETE_REMOVE}
${FORMAT}
type Command = { type: "add"; title: string }; // complete と remove を追加しよう

function apply(state: State, command: Command): State {
  // ここに処理を書こう
  return state;
}

const commands: Command[] = [
  { type: "add", title: "牛乳を買う" },
  { type: "add", title: "レポートを書く" },
  { type: "complete", id: 2, at: "2026-11-27" },
  { type: "remove", id: 1 },
];

const finalState = commands.reduce(apply, { todos: [], nextId: 1 });
console.log(formatList(finalState));
`,
    solution: `${TYPES}
${ADD_TODO}
${COMPLETE_REMOVE}
${FORMAT}
type Command =
  | { type: "add"; title: string }
  | { type: "complete"; id: number; at: string }
  | { type: "remove"; id: number };

function apply(state: State, command: Command): State {
  switch (command.type) {
    case "add":
      return addTodo(state, command.title);
    case "complete":
      return completeTodo(state, command.id, command.at);
    case "remove":
      return removeTodo(state, command.id);
    default: {
      const unreachable: never = command;
      throw new Error(\`未対応のコマンド: \${unreachable}\`);
    }
  }
}

const commands: Command[] = [
  { type: "add", title: "牛乳を買う" },
  { type: "add", title: "レポートを書く" },
  { type: "complete", id: 2, at: "2026-11-27" },
  { type: "remove", id: 1 },
];

const finalState = commands.reduce(apply, { todos: [], nextId: 1 });
console.log(formatList(finalState));
`,
    tests: [
      { expr: 'formatList(finalState)', expected: '"[x] 2. レポートを書く（2026-11-27 完了）"' },
      { expr: 'apply({ todos: [], nextId: 1 }, { type: "add", title: "A" }).nextId', expected: '2' },
      {
        expr: '[{ type: "add", title: "A" }, { type: "add", title: "B" }, { type: "remove", id: 1 }].reduce(apply, { todos: [], nextId: 1 })',
        expected: '({ todos: [{ id: 2, title: "B", status: "active" }], nextId: 3 })',
      },
    ],
    typeTests: `__expectType<__Equal<Command["type"], "add" | "complete" | "remove">>();`,
    hints: [
      '`Command` は、3つのオブジェクト型を `|` でつないだ判別可能なユニオンです。タグは `type` です。',
      '`apply` では `switch (command.type)` で場合分けし、それぞれ用意済みの関数を呼び出して返します。',
      '網羅性チェックは、`default` の中で `const unreachable: ＿＿ = command;` と書きます。書き方は「判別可能なユニオン」の章で確かめましょう。',
    ],
  },
];

export default exercises;
