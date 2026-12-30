import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch17-1',
    title: 'any を使わずに型を付け直す',
    kind: 'type',
    prompt: `\`any\` が使われているコードに、正しい型を付け直しましょう。

- \`User\` 型は \`name\`（文字列）と \`age\`（数値）を持つ
- 関数 \`greet\` は \`User\` を受け取り、文字列を返す

\`any\` を消すと、隠れていたバグ（プロパティ名のつづり間違い）が見つかるはずです。それも直しましょう。

\`\`\`
こんにちは、佐藤さん（20歳）
\`\`\``,
    initial: `type User = any;

function greet(user: any): any {
  return \`こんにちは、\${user.name}さん（\${user.aeg}歳）\`;
}

const user: User = { name: "佐藤", age: 20 };
console.log(greet(user));
`,
    solution: `type User = { name: string; age: number };

function greet(user: User): string {
  return \`こんにちは、\${user.name}さん（\${user.age}歳）\`;
}

const user: User = { name: "佐藤", age: 20 };
console.log(greet(user));
`,
    typeTests: `__expectType<__Equal<User, { name: string; age: number }>>();
__expectType<__Equal<Parameters<typeof greet>[0], User>>();
__expectType<__Equal<ReturnType<typeof greet>, string>>();`,
    expectedOutput: 'こんにちは、佐藤さん（20歳）',
    forbid: { any: true },
    hints: [
      'まず `User` 型の `any` をやめて、プロパティの名前と型を書きます。',
      '次に、`greet` の引数と戻り値の `any` を、正しい型に変えます。',
      'すると、`greet` の中に型エラーが出ます。`User` 型にないプロパティを使っていないか、つづりを見比べましょう。',
    ],
  },
  {
    id: 'ch17-2',
    title: 'unknown を絞り込んで使う',
    kind: 'function',
    prompt: `何が入っているかわからない値を受け取り、表示用の文字列を返す関数 \`toText\` を書きましょう。

- 文字列のとき：そのまま返す
- 数値のとき：小数点以下1桁にした文字列を返す（\`数値.toFixed(1)\` を使う）
- 真偽値のとき：\`"はい"\` か \`"いいえ"\`
- それ以外：\`"不明"\``,
    initial: `function toText(value: unknown): string {
  return value as string;
}

console.log(toText("abc"));
console.log(toText(3.14159));
`,
    solution: `function toText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return value.toFixed(1);
  }
  if (typeof value === "boolean") {
    return value ? "はい" : "いいえ";
  }
  return "不明";
}

console.log(toText("abc"));
console.log(toText(3.14159));
`,
    tests: [
      { expr: 'toText("abc")', expected: '"abc"' },
      { expr: 'toText(3.14159)', expected: '"3.1"' },
      { expr: 'toText(2)', expected: '"2.0"' },
      { expr: 'toText(true)', expected: '"はい"' },
      { expr: 'toText(false)', expected: '"いいえ"' },
      { expr: 'toText(null)', expected: '"不明"' },
      { expr: 'toText({ a: 1 })', expected: '"不明"' },
    ],
    forbid: { any: true, assertion: true },
    hints: ['`typeof value === "string"` などで1つずつ絞り込みます。', '`as` を使うと禁止事項にひっかかります。絞り込みだけで書きましょう。'],
  },
  {
    id: 'ch17-3',
    title: 'Utility Types で型を作る',
    kind: 'type',
    prompt: `\`Todo\` 型をもとに、Utility Types を使って次の2つの型を定義しましょう。

- \`TodoPreview\`：\`Todo\` から \`id\` と \`title\` だけを取り出した型
- \`TodoUpdate\`：\`Todo\` から \`id\` を取り除き、残りのプロパティを**すべてオプショナル**にした型

正しく定義できると型エラーがなくなり、次のように出力されます。

\`\`\`
1: 買い物
{ done: true }
\`\`\``,
    initial: `type Todo = { id: number; title: string; done: boolean };

type TodoPreview = Todo; // ここを書き換えよう
type TodoUpdate = Todo; // ここを書き換えよう

const preview: TodoPreview = { id: 1, title: "買い物" };
const update: TodoUpdate = { done: true };

console.log(\`\${preview.id}: \${preview.title}\`);
console.log(update);
`,
    solution: `type Todo = { id: number; title: string; done: boolean };

type TodoPreview = Pick<Todo, "id" | "title">;
type TodoUpdate = Partial<Omit<Todo, "id">>;

const preview: TodoPreview = { id: 1, title: "買い物" };
const update: TodoUpdate = { done: true };

console.log(\`\${preview.id}: \${preview.title}\`);
console.log(update);
`,
    typeTests: `__expectType<__Equal<TodoPreview, { id: number; title: string }>>();
__expectType<__Equal<TodoUpdate, { title?: string; done?: boolean }>>();`,
    expectedOutput: '1: 買い物\n{ done: true }',
    forbid: { any: true },
    hints: [
      '`Pick` は「選んで残す」、`Omit` は「取り除く」、`Partial` は「すべてオプショナルにする」です。',
      '`Pick<型, "名前" | "名前">`、`Omit<型, "名前">` の形で書きます。',
      '`TodoUpdate` は2つを組み合わせます：`Partial<＿＿>` の中に、`id` を取り除いた型を書きます。',
    ],
  },
  {
    id: 'ch17-4',
    title: '一部だけを更新する関数',
    kind: 'function',
    advanced: true,
    prompt: `\`Todo\` と「更新したいプロパティだけを持つオブジェクト」を受け取り、更新した**新しい** \`Todo\` を返す関数 \`updateTodo\` を書きましょう。
\`id\` は更新できないように、第2引数の型を工夫します。元の \`Todo\` は変えてはいけません。`,
    initial: `type Todo = { id: number; title: string; done: boolean };

function updateTodo(todo: Todo, patch: any): Todo {
  // ここに処理を書こう
  return todo;
}

const todo: Todo = { id: 1, title: "買い物", done: false };
console.log(updateTodo(todo, { done: true }));
`,
    solution: `type Todo = { id: number; title: string; done: boolean };

function updateTodo(todo: Todo, patch: Partial<Omit<Todo, "id">>): Todo {
  return { ...todo, ...patch };
}

const todo: Todo = { id: 1, title: "買い物", done: false };
console.log(updateTodo(todo, { done: true }));
`,
    tests: [
      { expr: 'updateTodo(todo, { done: true })', expected: '({ id: 1, title: "買い物", done: true })' },
      { expr: 'updateTodo(todo, { title: "掃除" })', expected: '({ id: 1, title: "掃除", done: false })' },
      { expr: '(updateTodo(todo, { done: true }), todo.done)', expected: 'false' },
    ],
    typeTests: `type __Patch = Parameters<typeof updateTodo>[1];
__expectType<__Equal<__Patch, Partial<Omit<Todo, "id">>>>();`,
    forbid: { any: true },
    hints: [
      '第2引数は「`id` を除いた、一部だけのプロパティ」です。前の問題の `TodoUpdate` と同じ考え方です。',
      '新しいオブジェクトは、スプレッド構文で作れます。あとに書いたほうの値で上書きされます。',
      '`return { ...＿＿, ...＿＿ };` の形です。どちらを先に書けばよいでしょうか。',
    ],
  },
];

export default exercises;
