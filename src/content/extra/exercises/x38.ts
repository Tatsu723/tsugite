import type { Exercise } from '../../types';

const line = `// line.ts
export type Item = { name: string; price: number };

export function formatLine(item: Item): string {
  return \`\${item.name}：\${item.price}円\`;
}`;

const exercises: Exercise[] = [
  {
    id: 'x38-stack',
    title: 'スタックトレースから原因を探す',
    kind: 'output',
    prompt: `
レシートを作るプログラムを動かすと、本文と同じ \`Cannot read properties of undefined (reading 'name')\` というエラーで止まります。

スタックトレースは、上から \`formatLine\`（line.ts）、\`formatReceipt\`（receipt.ts）、\`main.ts\` の順でした。**原因のある場所**を見つけて直しましょう。

- \`?.\` でエラーを隠さず、\`undefined\` が渡される原因のほうを直す
- \`console.log\` を足して、途中の値を見ながら探しても構わない（提出する前に消す）
`,
    initial: {
      'main.ts': `import { formatReceipt } from "./receipt";

const items = [
  { name: "りんご", price: 150 },
  { name: "みかん", price: 80 },
];
console.log(formatReceipt(items));`,
      'receipt.ts': `// receipt.ts
import { formatLine, type Item } from "./line";

export function formatReceipt(items: Item[]): string {
  const lines: string[] = [];
  for (let i = 0; i <= items.length; i++) {
    lines.push(formatLine(items[i]));
  }
  return lines.join("\\n");
}`,
      'line.ts': line,
    },
    solution: {
      'main.ts': `import { formatReceipt } from "./receipt";

const items = [
  { name: "りんご", price: 150 },
  { name: "みかん", price: 80 },
];
console.log(formatReceipt(items));`,
      'receipt.ts': `// receipt.ts
import { formatLine, type Item } from "./line";

export function formatReceipt(items: Item[]): string {
  const lines: string[] = [];
  for (const item of items) {
    lines.push(formatLine(item));
  }
  return lines.join("\\n");
}`,
      'line.ts': line,
    },
    expectedOutput: 'りんご：150円\nみかん：80円',
    hints: [
      '`formatLine` は、受け取った商品を文字にしているだけです。では、`undefined` を**渡した**のはだれでしょうか。スタックトレースの1つ下を見ます。',
      '`formatReceipt` のループの中に `console.log(i, items[i])` を足して実行し、最後の行を見てみましょう。',
      '要素が2つの配列の添字は 0 と 1 です。`for (const item of items)` を使うと、添字の間違いそのものが起きなくなります。',
    ],
  },
  {
    id: 'x38-reports',
    title: 'バグ報告を読んで直す',
    kind: 'function',
    prompt: `
注文の計算をするプログラムに、3件のバグ報告が届きました。型エラーもエラーメッセージも出ていません。**再現してから**直しましょう。

- **報告1**：「3,000円以上で送料無料」のはずなのに、ちょうど 3,000円の注文で送料がかかる
- **報告2**：「一番高い商品」を表示すると、カートの商品の**並び順が変わって**しまう
- **報告3**：割引を \`0\` と指定したのに、10% 引きになる（割引を**省略した**ときだけ 10% 引きにする決まり）
`,
    initial: {
      'main.ts': `type Item = { name: string; price: number };

/** 送料。3,000円以上なら無料 */
function shippingFee(subtotal: number): number {
  return subtotal > 3000 ? 0 : 500;
}

/** 一番高い商品 */
function mostExpensive(items: Item[]): Item | undefined {
  return items.sort((a, b) => b.price - a.price)[0];
}

/** 割引したあとの金額。percent を省略したら 10% 引き */
function discounted(price: number, percent?: number): number {
  const rate = percent || 10;
  return price - Math.floor((price * rate) / 100);
}

// ここで、報告された操作を再現してみよう
console.log(shippingFee(3000));`,
    },
    solution: {
      'main.ts': `type Item = { name: string; price: number };

/** 送料。3,000円以上なら無料 */
function shippingFee(subtotal: number): number {
  return subtotal >= 3000 ? 0 : 500;
}

/** 一番高い商品 */
function mostExpensive(items: Item[]): Item | undefined {
  return [...items].sort((a, b) => b.price - a.price)[0];
}

/** 割引したあとの金額。percent を省略したら 10% 引き */
function discounted(price: number, percent?: number): number {
  const rate = percent ?? 10;
  return price - Math.floor((price * rate) / 100);
}

console.log(shippingFee(3000)); // 0

const cart = [{ name: "りんご", price: 150 }, { name: "ぶどう", price: 500 }];
console.log(mostExpensive(cart)?.name, cart.map((item) => item.name)); // 並び順は変わらない

console.log(discounted(1000, 0), discounted(1000)); // 1000 900`,
    },
    tests: [
      { label: '報告1：3,000円ちょうどの送料', expr: 'shippingFee(3000)', expected: '0' },
      { label: '2,999円の送料', expr: 'shippingFee(2999)', expected: '500' },
      {
        label: '報告2：一番高い商品を調べたあとの、カートの並び順',
        expr: '(() => { const cart = [{ name: "りんご", price: 150 }, { name: "ぶどう", price: 500 }]; mostExpensive(cart); return cart.map((i) => i.name); })()',
        expected: '["りんご", "ぶどう"]',
      },
      { label: '一番高い商品の名前', expr: 'mostExpensive([{ name: "りんご", price: 150 }, { name: "ぶどう", price: 500 }])?.name', expected: '"ぶどう"' },
      { label: '報告3：1,000円で割引 0', expr: 'discounted(1000, 0)', expected: '1000' },
      { label: '1,000円で割引を省略', expr: 'discounted(1000)', expected: '900' },
      { label: '1,000円で割引 20', expr: 'discounted(1000, 20)', expected: '800' },
    ],
    hints: [
      '報告1は境目の値の問題です。「以上」と「より大きい」は、どの記号で書き分けるでしょうか。',
      '報告2は、TypeScript編の「値と参照」の章の話です。`sort` は元の配列を並べ替えます。コピーしてから並べ替えましょう。',
      '報告3は、TypeScript編の「null と undefined」の章の `||` と `??` の違いです。`0` は `||` でどう扱われるでしょうか。',
    ],
  },
];

export default exercises;
