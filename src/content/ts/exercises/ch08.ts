import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch08-1',
    title: 'プロパティを取り出して表示する',
    kind: 'output',
    prompt: `本を表すオブジェクト \`book\` のプロパティを使って、次のように出力しましょう。

\`\`\`
『こころ』夏目漱石（600円）
\`\`\`

文字を直接書くのではなく、\`book.title\` のようにプロパティから値を取り出して使うこと。`,
    initial: `const book = {
  title: "こころ",
  author: "夏目漱石",
  price: 600,
};

// ここに console.log を書こう
`,
    solution: `const book = {
  title: "こころ",
  author: "夏目漱石",
  price: 600,
};

console.log(\`『\${book.title}』\${book.author}（\${book.price}円）\`);
`,
    expectedOutput: '『こころ』夏目漱石（600円）',
    hints: ['`book.title` で「book の title」を取り出せます。', 'テンプレートリテラル `` `『${book.title}』...` `` を使うと、1行で書けます。'],
  },
  {
    id: 'ch08-2',
    title: '合計金額を返すメソッド',
    kind: 'function',
    prompt: `買い物かごの1行を表すオブジェクト \`item\` に、合計金額（\`price × count\`）を返すメソッド \`total\` を完成させましょう。

\`this\` を使って、同じオブジェクトの \`price\` と \`count\` を使うこと。正しく書けると、次のように出力されます。

\`\`\`
ノート：450円
\`\`\``,
    initial: `const item = {
  name: "ノート",
  price: 150,
  count: 3,
  total(): number {
    // ここに処理を書こう
    return 0;
  },
};

console.log(\`\${item.name}：\${item.total()}円\`);
`,
    solution: `const item = {
  name: "ノート",
  price: 150,
  count: 3,
  total(): number {
    return this.price * this.count;
  },
};

console.log(\`\${item.name}：\${item.total()}円\`);
`,
    tests: [
      { expr: 'item.total()', expected: '450' },
      { expr: '({ name: "ペン", price: 120, count: 2, total: item.total }).total()', expected: '240' },
      { expr: '({ name: "消しゴム", price: 80, count: 0, total: item.total }).total()', expected: '0' },
    ],
    hints: [
      '合計金額は「単価 × 個数」です。どちらも、このオブジェクトのプロパティに入っています。',
      'メソッドの中では、`this.プロパティ名` で「このオブジェクトのプロパティ」を取り出せます。',
      '`return this.＿＿ * this.＿＿;` の形です。',
    ],
  },
  {
    id: 'ch08-3',
    title: 'プロパティを書き換えるメソッド',
    kind: 'output',
    prompt: `カウンターを表すオブジェクト \`counter\` に、\`count\` を1増やすメソッド \`increment\` を完成させましょう。

\`increment\` を3回呼び出したあとに \`count\` を出力すると、次のようになります。

\`\`\`
3
\`\`\``,
    initial: `const counter = {
  count: 0,
  increment(): void {
    // ここに処理を書こう
  },
};

counter.increment();
counter.increment();
counter.increment();
console.log(counter.count);
`,
    solution: `const counter = {
  count: 0,
  increment(): void {
    this.count = this.count + 1;
  },
};

counter.increment();
counter.increment();
counter.increment();
console.log(counter.count);
`,
    expectedOutput: '3',
    hints: [
      '今の `count` より1大きい数を、もう一度 `count` に入れます。',
      'メソッドの中では `this.count` で「このオブジェクトの count」を使えます。',
      '`this.count = ＿＿;` の形です。',
    ],
  },
];

export default exercises;
