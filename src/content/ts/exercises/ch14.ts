import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch14-1',
    title: '元のオブジェクトを変えずに更新する',
    kind: 'function',
    prompt: `人のデータと新しい年齢を受け取り、**年齢だけを変えた新しいオブジェクト**を返す関数 \`withAge\` を書きましょう。
元のオブジェクトは変えてはいけません。`,
    initial: `type Person = { name: string; age: number };

function withAge(person: Person, age: number): Person {
  person.age = age;
  return person;
}

const p: Person = { name: "佐藤", age: 20 };
const q: Person = withAge(p, 21);
console.log(p, q);
`,
    solution: `type Person = { name: string; age: number };

function withAge(person: Person, age: number): Person {
  return { ...person, age };
}

const p: Person = { name: "佐藤", age: 20 };
const q: Person = withAge(p, 21);
console.log(p, q);
`,
    tests: [
      { expr: 'withAge({ name: "A", age: 1 }, 2)', expected: '({ name: "A", age: 2 })' },
      {
        expr: '(() => { const p = { name: "A", age: 1 }; const q = withAge(p, 2); return [p.age, q.age, p === q]; })()',
        expected: '[1, 2, false]',
      },
    ],
    hints: [
      '元のオブジェクトを書き換えず、「コピーして一部だけ変えたもの」を作ります。',
      'スプレッド構文 `...` で、プロパティをまとめてコピーできます。あとに書いたプロパティが優先されます。',
      '`return { ...＿＿, ＿＿ };` の形です。',
    ],
  },
  {
    id: 'ch14-2',
    title: '配列に追加した新しい配列を返す',
    kind: 'function',
    prompt: `文字列の配列と追加する要素を受け取り、**末尾に要素を追加した新しい配列**を返す関数 \`addItem\` を完成させましょう。
引数の型が \`readonly string[]\` になっているため、\`push\` は使えません。`,
    initial: `function addItem(list: readonly string[], item: string): string[] {
  list.push(item);
  return list;
}

const fruits: readonly string[] = ["りんご", "みかん"];
console.log(addItem(fruits, "ぶどう"));
console.log(fruits);
`,
    solution: `function addItem(list: readonly string[], item: string): string[] {
  return [...list, item];
}

const fruits: readonly string[] = ["りんご", "みかん"];
console.log(addItem(fruits, "ぶどう"));
console.log(fruits);
`,
    tests: [
      { expr: 'addItem(["a"], "b")', expected: '["a", "b"]' },
      { expr: 'addItem([], "x")', expected: '["x"]' },
      { expr: '(() => { const a = ["a"]; addItem(a, "b"); return a; })()', expected: '["a"]' },
    ],
    hints: [
      '`push` は元の配列を書き換えてしまうので、使えません。',
      'スプレッド構文 `...` を使うと、元の要素を並べた新しい配列を作れます。',
      '`return [＿＿, ＿＿];` の形です。',
    ],
  },
  {
    id: 'ch14-3',
    title: 'ToDo の完了状態を切り替える',
    kind: 'function',
    advanced: true,
    prompt: `ToDo の配列と ID を受け取り、その ID の ToDo の \`done\` を反転させた（\`true\` なら \`false\`、\`false\` なら \`true\`）**新しい配列**を返す関数 \`toggleDone\` を書きましょう。
元の配列も、元の ToDo オブジェクトも変えてはいけません。`,
    initial: `type Todo = { id: number; title: string; done: boolean };

const todos: Todo[] = [
  { id: 1, title: "買い物", done: false },
  { id: 2, title: "掃除", done: true },
];

function toggleDone(list: readonly Todo[], id: number): Todo[] {
  // ここに処理を書こう
  return [];
}

console.log(toggleDone(todos, 1));
`,
    solution: `type Todo = { id: number; title: string; done: boolean };

const todos: Todo[] = [
  { id: 1, title: "買い物", done: false },
  { id: 2, title: "掃除", done: true },
];

function toggleDone(list: readonly Todo[], id: number): Todo[] {
  return list.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
}

console.log(toggleDone(todos, 1));
`,
    tests: [
      {
        expr: 'toggleDone(todos, 1)',
        expected: '[{ id: 1, title: "買い物", done: true }, { id: 2, title: "掃除", done: true }]',
      },
      {
        expr: 'toggleDone(todos, 2)',
        expected: '[{ id: 1, title: "買い物", done: false }, { id: 2, title: "掃除", done: false }]',
      },
      { expr: '(toggleDone(todos, 1), todos[0].done)', expected: 'false' },
      { expr: 'toggleDone(todos, 2)[0] === todos[0]', expected: 'true' },
    ],
    hints: [
      '`map` で新しい配列を作ります。ID が一致する要素だけ、新しいオブジェクトに置きかえます。',
      '新しいオブジェクトは、スプレッド構文でコピーして `done` だけを変えます。反転には `!` を使います。',
      '`list.map((t) => (t.id === id ? { ＿＿ } : ＿＿))` の形です。変えない要素は、そのまま返してかまいません。',
    ],
  },
];

export default exercises;
