import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch04-2',
    title: '再代入できるようにする',
    kind: 'fix',
    prompt: `回数を数えるプログラムですが、型エラーで正しく動きません。直して次のように出力されるようにしましょう。

\`\`\`
0
1
2
\`\`\``,
    initial: `const count = 0;
console.log(count);
count = count + 1;
console.log(count);
count = count + 1;
console.log(count);
`,
    solution: `let count = 0;
console.log(count);
count = count + 1;
console.log(count);
count = count + 1;
console.log(count);
`,
    expectedOutput: '0\n1\n2',
    hints: ['エラーメッセージは `Cannot assign to \'count\' because it is a constant.` です。', '再代入する変数は `const` ではなく `let` で宣言します。'],
  },
  {
    id: 'ch04-4',
    title: '2つの変数の値を入れかえる',
    kind: 'output',
    prompt: `\`left\` と \`right\` の**値を入れかえて**、次のように出力されるようにしましょう。\`"赤"\` と \`"青"\` は書き直さず、変数を使って入れかえます。

\`\`\`
左: 青
右: 赤
\`\`\``,
    initial: `let left = "赤";
let right = "青";

// ここで left と right の値を入れかえよう


console.log("左:", left);
console.log("右:", right);
`,
    solution: `let left = "赤";
let right = "青";

const temp = left;
left = right;
right = temp;

console.log("左:", left);
console.log("右:", right);
`,
    expectedOutput: '左: 青\n右: 赤',
    hints: [
      '`left = right;` を先に実行すると、`left` に入っていた `"赤"` はどうなるでしょうか。',
      '上書きされる前に、`left` の値を別の変数に取っておきます。',
      '`const temp = left;` で取っておき、`left = right;` のあとで `right` に戻します。',
    ],
  },
];

export default exercises;
