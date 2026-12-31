import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch22-1',
    title: '指定した時間だけ待つ Promise',
    kind: 'function',
    prompt: `指定したミリ秒だけ待ってから完了する Promise を返す関数 \`wait\` を書きましょう。

\`\`\`ts
await wait(100); // 0.1秒待つ
\`\`\``,
    initial: `function wait(ms: number): Promise<void> {
  // new Promise と setTimeout を使って書こう
}

async function main(): Promise<void> {
  console.log("スタート");
  await wait(300);
  console.log("0.3秒たちました");
}

main();
`,
    solution: `function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(), ms);
  });
}

async function main(): Promise<void> {
  console.log("スタート");
  await wait(300);
  console.log("0.3秒たちました");
}

main();
`,
    tests: [
      { expr: 'wait(10).then(() => "完了")', expected: '"完了"' },
      {
        expr: '(async () => { const start = Date.now(); await wait(100); return Date.now() - start >= 90; })()',
        expected: 'true',
      },
    ],
    hints: [
      '「時間がたったら完了する Promise」を、自分で作って返します。',
      'Promise は `new Promise((resolve) => { ... })` で作り、`resolve()` を呼ぶと完了します。待つには `setTimeout` を使います。',
      '`return new Promise((resolve) => { setTimeout(＿＿, ＿＿); });` の形です。',
    ],
  },
  {
    id: 'ch22-2',
    title: 'await の書き忘れを直す',
    kind: 'fix',
    prompt: `API からユーザーを取得して名前を表示するプログラムですが、型エラーがあります。
エラーメッセージを読んで直し、次のように出力されるようにしましょう。

\`\`\`
佐藤 花子
\`\`\``,
    initial: `type User = { id: number; name: string; email: string; age: number };

async function main(): Promise<void> {
  const res = fetch("https://api.example.com/users/1");
  const user: User = res.json();
  console.log(user.name);
}

main();
`,
    solution: `type User = { id: number; name: string; email: string; age: number };

async function main(): Promise<void> {
  const res = await fetch("https://api.example.com/users/1");
  const user: User = await res.json();
  console.log(user.name);
}

main();
`,
    expectedOutput: '佐藤 花子',
    hints: ['`fetch` も `res.json()` も Promise を返します。', '2か所に `await` を付けます。'],
  },
  {
    id: 'ch22-3',
    title: '取得したデータに型を付けて表示する',
    kind: 'output',
    prompt: `API から、ユーザー 1 の ToDo の一覧を取得して表示しましょう。

- URL は \`https://api.example.com/todos?userId=1\`
- 返ってくるデータは \`Todo\` の配列（\`Todo\` 型は用意済み）
- 完了していれば \`[x]\`、していなければ \`[ ]\` を先頭に付ける

\`\`\`
[x] レポートを書く
[ ] 教材の「非同期処理」の章を読む
\`\`\``,
    initial: `type Todo = { id: number; userId: number; title: string; completed: boolean };

async function main(): Promise<void> {
  // ここに処理を書こう
}

main();
`,
    solution: `type Todo = { id: number; userId: number; title: string; completed: boolean };

async function main(): Promise<void> {
  const res = await fetch("https://api.example.com/todos?userId=1");
  const todos: Todo[] = await res.json();
  for (const todo of todos) {
    console.log(\`\${todo.completed ? "[x]" : "[ ]"} \${todo.title}\`);
  }
}

main();
`,
    expectedOutput: '[x] レポートを書く\n[ ] 教材の「非同期処理」の章を読む',
    hints: [
      '「リクエストを送って返事を待つ」「JSON を読む」「1件ずつ表示する」の3つに分けて考えます。',
      '`fetch(URL)` も `res.json()` も Promise を返すので、どちらにも `await` が必要です。受け取る変数には型を付けます。',
      '`const todos: ＿＿ = await res.json();` のあと、for...of で表示します。印は `todo.completed ? ＿＿ : ＿＿` で選べます。',
    ],
  },
  {
    id: 'ch22-4',
    title: '見つからない場合に備える',
    kind: 'function',
    advanced: true,
    prompt: `ユーザーの ID を受け取り、そのユーザーの名前を返す \`async\` 関数 \`fetchUserName\` を書きましょう。

- URL は \`https://api.example.com/users/ID\`
- ユーザーが見つからない（\`res.ok\` が \`false\`）ときは \`"見つかりません"\` を返す

戻り値の型は \`Promise<string>\` です。`,
    initial: `type User = { id: number; name: string; email: string; age: number };

async function fetchUserName(id: number): Promise<string> {
  // ここに処理を書こう
  return "";
}

async function main(): Promise<void> {
  console.log(await fetchUserName(2));
  console.log(await fetchUserName(99));
}

main();
`,
    solution: `type User = { id: number; name: string; email: string; age: number };

async function fetchUserName(id: number): Promise<string> {
  const res = await fetch(\`https://api.example.com/users/\${id}\`);
  if (!res.ok) {
    return "見つかりません";
  }
  const user: User = await res.json();
  return user.name;
}

async function main(): Promise<void> {
  console.log(await fetchUserName(2));
  console.log(await fetchUserName(99));
}

main();
`,
    tests: [
      { expr: 'fetchUserName(1)', expected: '"佐藤 花子"' },
      { expr: 'fetchUserName(2)', expected: '"鈴木 太郎"' },
      { expr: 'fetchUserName(99)', expected: '"見つかりません"' },
    ],
    hints: [
      'URL の最後の `ID` は、引数によって変わります。テンプレートリテラルで組み立てましょう。',
      '見つからなかったかどうかは、`res.json()` を読む**前に** `res.ok` で確かめます。',
      '`if (＿＿) { return "見つかりません"; }` のあと、`const user: User = await ＿＿;` で読み、名前を返します。',
    ],
  },
];

export default exercises;
