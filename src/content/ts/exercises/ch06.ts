import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch06-1',
    title: '最高点を求める',
    kind: 'output',
    prompt: `点数の配列 \`scores\` から最高点を求めて、次のように出力しましょう。
繰り返しを使って求めてみましょう。

\`\`\`
最高点: 95
\`\`\``,
    initial: `const scores: number[] = [72, 95, 88, 64, 91];
let max: number = scores[0];

// ここに繰り返しを書こう

console.log(\`最高点: \${max}\`);
`,
    solution: `const scores: number[] = [72, 95, 88, 64, 91];
let max: number = scores[0];

for (const score of scores) {
  if (score > max) {
    max = score;
  }
}

console.log(\`最高点: \${max}\`);
`,
    expectedOutput: '最高点: 95',
    hints: [
      '`max` には「今までで一番大きい点数」を入れておきます。',
      'for...of で1つずつ見ていきます。`max` を書き換えるのは、どんなときでしょうか。',
      '`for (const score of scores) { if (＿＿) { max = ＿＿; } }` の形です。',
    ],
  },
  {
    id: 'ch06-2',
    title: '合計と平均',
    kind: 'output',
    prompt: `\`scores\` の合計と平均を求めて、次のように出力しましょう。平均は「合計 ÷ 要素の数」です。

\`\`\`
合計: 410 / 平均: 82
\`\`\``,
    initial: `const scores: number[] = [72, 95, 88, 64, 91];
let total: number = 0;

// ここで total を求めよう

const average: number = 0; // ここを書き換えよう
console.log(\`合計: \${total} / 平均: \${average}\`);
`,
    solution: `const scores: number[] = [72, 95, 88, 64, 91];
let total: number = 0;

for (const score of scores) {
  total += score;
}

const average: number = total / scores.length;
console.log(\`合計: \${total} / 平均: \${average}\`);
`,
    expectedOutput: '合計: 410 / 平均: 82',
    hints: [
      '平均は「合計 ÷ 要素の数」です。',
      '要素の数は、数を直接書かずに配列の `length` で求めます。',
      '`const average: number = ＿＿ / ＿＿;` の形です。',
    ],
  },
  {
    id: 'ch06-3',
    title: '配列の型エラーを直す',
    kind: 'fix',
    prompt: `値段の配列に、型の違う値が混ざっています。型エラーを直して、次のように出力されるようにしましょう。

\`\`\`
合計: 730円
\`\`\``,
    initial: `const prices: number[] = [100, "250", 380];

let total: number = 0;
for (const price of prices) {
  total += price;
}
console.log(\`合計: \${total}円\`);
`,
    solution: `const prices: number[] = [100, 250, 380];

let total: number = 0;
for (const price of prices) {
  total += price;
}
console.log(\`合計: \${total}円\`);
`,
    expectedOutput: '合計: 730円',
    hints: ['`number[]` の配列には数値しか入れられません。', '`"250"` を `250` にしましょう。'],
  },
  {
    id: 'ch06-4',
    title: '偶数だけを集める',
    kind: 'output',
    advanced: true,
    prompt: `\`numbers\` の中から偶数だけを取り出して新しい配列 \`evens\` に入れ、配列ごと出力しましょう。

\`\`\`
[ 2, 4, 6 ]
\`\`\``,
    initial: `const numbers: number[] = [1, 2, 3, 4, 5, 6, 7];
const evens: number[] = [];

// ここに繰り返しを書こう

console.log(evens);
`,
    solution: `const numbers: number[] = [1, 2, 3, 4, 5, 6, 7];
const evens: number[] = [];

for (const n of numbers) {
  if (n % 2 === 0) {
    evens.push(n);
  }
}

console.log(evens);
`,
    expectedOutput: '[ 2, 4, 6 ]',
    hints: [
      '偶数は「2で割った余りが0」の数です。',
      '1つずつ見て、条件に合う要素だけを `push` で `evens` に追加します。',
      '`for (const n of 配列) { if (＿＿) { evens.push(＿＿); } }` の形です。',
    ],
  },
];

export default exercises;
