import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch21-1',
    title: '関数を export する',
    kind: 'fix',
    prompt: `\`main.ts\` から \`math.ts\` の関数を使おうとしていますが、型エラーになっています。
エディタ上のタブで \`math.ts\` に切り替え、必要な関数を \`export\` しましょう。

\`\`\`
5
12
\`\`\``,
    initial: {
      'main.ts': `import { add, multiply } from "./math";

console.log(add(2, 3));
console.log(multiply(3, 4));
`,
      'math.ts': `function add(a: number, b: number): number {
  return a + b;
}

function multiply(a: number, b: number): number {
  return a * b;
}
`,
    },
    solution: {
      'main.ts': `import { add, multiply } from "./math";

console.log(add(2, 3));
console.log(multiply(3, 4));
`,
      'math.ts': `export function add(a: number, b: number): number {
  return a + b;
}

export function multiply(a: number, b: number): number {
  return a * b;
}
`,
    },
    expectedOutput: '5\n12',
    hints: [
      'エラーメッセージは「`math.ts` で宣言されているが export されていない」と言っています。',
      '`math.ts` の2つの関数の先頭に `export` を付けます。',
    ],
  },
  {
    id: 'ch21-2',
    title: '型と関数を別のファイルから読み込む',
    kind: 'fix',
    prompt: `\`types.ts\` には型が、\`users.ts\` にはユーザーを作る関数が書かれています。
\`main.ts\` の先頭に \`import\` を書いて、型エラーをなくしましょう。型は \`import type\` で読み込みます。

\`\`\`
1: 佐藤
2: 鈴木
\`\`\``,
    initial: {
      'main.ts': `// ここに import を書こう

const users: User[] = [createUser(1, "佐藤"), createUser(2, "鈴木")];

for (const user of users) {
  console.log(\`\${user.id}: \${user.name}\`);
}
`,
      'types.ts': `export type User = {
  id: number;
  name: string;
};
`,
      'users.ts': `import type { User } from "./types";

export function createUser(id: number, name: string): User {
  return { id, name };
}
`,
    },
    solution: {
      'main.ts': `import type { User } from "./types";
import { createUser } from "./users";

const users: User[] = [createUser(1, "佐藤"), createUser(2, "鈴木")];

for (const user of users) {
  console.log(\`\${user.id}: \${user.name}\`);
}
`,
      'types.ts': `export type User = {
  id: number;
  name: string;
};
`,
      'users.ts': `import type { User } from "./types";

export function createUser(id: number, name: string): User {
  return { id, name };
}
`,
    },
    expectedOutput: '1: 佐藤\n2: 鈴木',
    hints: [
      '`main.ts` で使っているのに、`main.ts` に書かれていない名前を探しましょう。',
      '`User` は `types.ts` に、`createUser` は `users.ts` にあります。`users.ts` の1行目が参考になります。',
      '`import type { ＿＿ } from "./＿＿";` と `import { ＿＿ } from "./＿＿";` の2行を書きます。',
    ],
  },
  {
    id: 'ch21-3',
    title: '複数ファイルに分けたコードを完成させる',
    kind: 'output',
    advanced: true,
    prompt: `買い物かごのプログラムを3つのファイルに分けました。足りない部分を書いて完成させましょう。

- \`cart.ts\`：\`CartItem\` 型と、合計金額を返す関数 \`total\` を **export** する（\`total\` の中身も書く）
- \`format.ts\`：金額を \`"1,500円"\` のような文字列にする関数 \`yen\` は完成済み
- \`main.ts\`：\`cart.ts\` と \`format.ts\` から必要なものを import する

数値を3桁ごとにカンマで区切るには \`数値.toLocaleString("ja-JP")\` を使います（\`format.ts\` で使っています）。

\`\`\`
ノート × 3
ペン × 2
合計: 1,250円
\`\`\``,
    initial: {
      'main.ts': `// ここに import を書こう

const items: CartItem[] = [
  { name: "ノート", price: 250, quantity: 3 },
  { name: "ペン", price: 250, quantity: 2 },
];

for (const item of items) {
  console.log(\`\${item.name} × \${item.quantity}\`);
}
console.log(\`合計: \${yen(total(items))}\`);
`,
      'cart.ts': `type CartItem = { name: string; price: number; quantity: number };

function total(items: CartItem[]): number {
  // ここに処理を書こう
  return 0;
}
`,
      'format.ts': `export function yen(amount: number): string {
  return \`\${amount.toLocaleString("ja-JP")}円\`;
}
`,
    },
    solution: {
      'main.ts': `import { total, type CartItem } from "./cart";
import { yen } from "./format";

const items: CartItem[] = [
  { name: "ノート", price: 250, quantity: 3 },
  { name: "ペン", price: 250, quantity: 2 },
];

for (const item of items) {
  console.log(\`\${item.name} × \${item.quantity}\`);
}
console.log(\`合計: \${yen(total(items))}\`);
`,
      'cart.ts': `export type CartItem = { name: string; price: number; quantity: number };

export function total(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
`,
      'format.ts': `export function yen(amount: number): string {
  return \`\${amount.toLocaleString("ja-JP")}円\`;
}
`,
    },
    expectedOutput: 'ノート × 3\nペン × 2\n合計: 1,250円',
    hints: [
      'ほかのファイルから使うものには `export` が必要です。`cart.ts` の `type` と `function` を見てみましょう。',
      '`total` の中身は、「配列メソッドとコールバック」の章の `reduce` で書けます。',
      '`main.ts` では `import { total, type CartItem } from "./＿＿";` と `import { ＿＿ } from "./＿＿";` を書きます。',
    ],
  },
];

export default exercises;
