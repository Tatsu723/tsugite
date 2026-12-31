import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch12-1',
    title: 'for 文を map と filter で書き直す',
    kind: 'function',
    prompt: `関数 \`doubleEvens\` は、配列から偶数だけを取り出し、それぞれ2倍にした配列を返す関数です。
中身を、\`filter\` と \`map\` を使って書きましょう。

例：\`doubleEvens([1, 2, 3, 4])\` は \`[4, 8]\` を返す`,
    initial: `function doubleEvens(nums: number[]): number[] {
  // filter と map を使って書こう
  return nums;
}

console.log(doubleEvens([1, 2, 3, 4]));
`,
    solution: `function doubleEvens(nums: number[]): number[] {
  return nums.filter((n) => n % 2 === 0).map((n) => n * 2);
}

console.log(doubleEvens([1, 2, 3, 4]));
`,
    tests: [
      { expr: 'doubleEvens([1, 2, 3, 4])', expected: '[4, 8]' },
      { expr: 'doubleEvens([1, 3, 5])', expected: '[]' },
      { expr: 'doubleEvens([10, 11, 12])', expected: '[20, 24]' },
    ],
    hints: [
      '「偶数だけ残す」と「2倍にする」の2つに分けて考えます。',
      '残すのは `filter`、1つずつ変えるのは `map` です。メソッドは続けて書けます。',
      '`return nums.filter((n) => ＿＿).map((n) => ＿＿);` の形です。',
    ],
  },
  {
    id: 'ch12-2',
    title: 'reduce で合計金額を求める',
    kind: 'function',
    prompt: `買い物かごの商品の配列を受け取り、合計金額（\`price × quantity\` の合計）を返す関数 \`totalPrice\` を、\`reduce\` を使って書きましょう。`,
    initial: `type CartItem = { name: string; price: number; quantity: number };

const cart: CartItem[] = [
  { name: "ノート", price: 150, quantity: 3 },
  { name: "ペン", price: 100, quantity: 2 },
];

function totalPrice(items: CartItem[]): number {
  // reduce を使って書こう
  return 0;
}

console.log(totalPrice(cart));
`,
    solution: `type CartItem = { name: string; price: number; quantity: number };

const cart: CartItem[] = [
  { name: "ノート", price: 150, quantity: 3 },
  { name: "ペン", price: 100, quantity: 2 },
];

function totalPrice(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

console.log(totalPrice(cart));
`,
    tests: [
      { expr: 'totalPrice(cart)', expected: '650' },
      { expr: 'totalPrice([])', expected: '0' },
      { expr: 'totalPrice([{ name: "A", price: 1000, quantity: 1 }])', expected: '1000' },
    ],
    hints: [
      '`reduce` は、「ここまでの合計」と「今の要素」から「新しい合計」を作ることを繰り返します。',
      'はじめの合計は `0` です。`items.reduce((sum, item) => ..., 0)` の形で書きます。',
      '`...` には「ここまでの合計 ＋ この商品の小計」を書きます。小計は、`item` のどのプロパティから求められるでしょうか。',
    ],
  },
  {
    id: 'ch12-3',
    title: 'find でユーザーを探す',
    kind: 'fix',
    prompt: `ユーザーの配列と ID を受け取り、その ID のユーザーの名前を返す関数 \`findUserName\` に型エラーがあります。
見つからないときは \`"不明なユーザー"\` を返すように直し、次のように出力されるようにしましょう。

\`\`\`
鈴木
不明なユーザー
\`\`\``,
    initial: `type User = { id: number; name: string };

const users: User[] = [
  { id: 1, name: "佐藤" },
  { id: 2, name: "鈴木" },
  { id: 3, name: "高橋" },
];

function findUserName(list: User[], id: number): string {
  const user = list.find((u) => u.id === id);
  return user.name;
}

console.log(findUserName(users, 2));
console.log(findUserName(users, 99));
`,
    solution: `type User = { id: number; name: string };

const users: User[] = [
  { id: 1, name: "佐藤" },
  { id: 2, name: "鈴木" },
  { id: 3, name: "高橋" },
];

function findUserName(list: User[], id: number): string {
  const user = list.find((u) => u.id === id);
  return user?.name ?? "不明なユーザー";
}

console.log(findUserName(users, 2));
console.log(findUserName(users, 99));
`,
    expectedOutput: '鈴木\n不明なユーザー',
    hints: [
      '`find` は、見つからないと `undefined` を返します。だから、結果の型は `User | undefined` です。',
      '「null と undefined」の章の `?.` と `??` を組み合わせると、短く書けます。',
      '`return user＿＿name ＿＿ "不明なユーザー";` の形です。',
    ],
  },
  {
    id: 'ch12-4',
    title: '成人の名前を並べる',
    kind: 'function',
    advanced: true,
    prompt: `人の配列を受け取り、18歳以上の人の名前だけを、**年齢の若い順**に並べた配列を返す関数 \`adultNames\` を書きましょう。

並べ替えには \`配列.sort((a, b) => a.age - b.age)\` が使えます。
ただし \`sort\` は元の配列を書き換えてしまうので、\`filter\` などで新しい配列を作ってから並べ替えましょう。`,
    initial: `type Person = { name: string; age: number };

const people: Person[] = [
  { name: "佐藤", age: 22 },
  { name: "鈴木", age: 15 },
  { name: "高橋", age: 19 },
  { name: "田中", age: 30 },
];

function adultNames(list: Person[]): string[] {
  // ここに処理を書こう
  return [];
}

console.log(adultNames(people));
`,
    solution: `type Person = { name: string; age: number };

const people: Person[] = [
  { name: "佐藤", age: 22 },
  { name: "鈴木", age: 15 },
  { name: "高橋", age: 19 },
  { name: "田中", age: 30 },
];

function adultNames(list: Person[]): string[] {
  return list
    .filter((p) => p.age >= 18)
    .sort((a, b) => a.age - b.age)
    .map((p) => p.name);
}

console.log(adultNames(people));
`,
    tests: [
      { expr: 'adultNames(people)', expected: '["高橋", "佐藤", "田中"]' },
      { expr: '(adultNames(people), people[0].name)', expected: '"佐藤"' },
      { expr: 'adultNames([{ name: "A", age: 10 }])', expected: '[]' },
    ],
    hints: [
      '「18歳以上を残す」「年齢順に並べる」「名前だけにする」の3つに分けて考えます。',
      '`filter`、`sort`、`map` を使います。名前だけにしてしまうと、年齢で並べられなくなることに注意しましょう。',
      '`list.filter((p) => ＿＿).sort((a, b) => ＿＿).map((p) => ＿＿)` の形です。`filter` が新しい配列を作るので、元の `people` は変わりません。',
    ],
  },
];

export default exercises;
