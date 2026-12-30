import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch04-1',
    title: '型エラーのあるコードを直す',
    kind: 'fix',
    prompt: `このコードには型エラーがあります。エラーメッセージを読んで直し、次のように出力されるようにしましょう。

\`\`\`
佐藤さんは21歳です
\`\`\``,
    initial: `const userName: string = "佐藤";
let age: number = "20";
age = age + 1;
console.log(\`\${userName}さんは\${age}歳です\`);
`,
    solution: `const userName: string = "佐藤";
let age: number = 20;
age = age + 1;
console.log(\`\${userName}さんは\${age}歳です\`);
`,
    expectedOutput: '佐藤さんは21歳です',
    hints: [
      '`age` は `number` 型なのに、`"20"` という文字列を入れようとしています。',
      '`"20"` のクォートを外して、数値の `20` にしましょう。',
    ],
  },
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
    initial: `const count: number = 0;
console.log(count);
count = count + 1;
console.log(count);
count = count + 1;
console.log(count);
`,
    solution: `let count: number = 0;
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
    id: 'ch04-3',
    title: '型注釈を付けて変数を宣言する',
    kind: 'type',
    prompt: `下の \`console.log\` で使われている3つの変数を、**型注釈を付けて** \`const\` で宣言しましょう。

- \`title\`：\`string\` 型、値は \`"TypeScript入門"\`
- \`pages\`：\`number\` 型、値は \`240\`
- \`isPublished\`：\`boolean\` 型、値は \`true\`

正しく書けると、次のように出力されます。

\`\`\`
『TypeScript入門』は240ページ
公開中: true
\`\`\``,
    initial: `// ここに3つの変数を宣言しよう


console.log(\`『\${title}』は\${pages}ページ\`);
console.log(\`公開中: \${isPublished}\`);
`,
    solution: `const title: string = "TypeScript入門";
const pages: number = 240;
const isPublished: boolean = true;

console.log(\`『\${title}』は\${pages}ページ\`);
console.log(\`公開中: \${isPublished}\`);
`,
    // boolean は true | false のユニオンなので、typeof で調べると制御フロー解析で true に絞り込まれてしまう。
    // そのため型テストは string と number の2つだけにしている
    typeTests: `__expectType<__Equal<typeof title, string>>();
__expectType<__Equal<typeof pages, number>>();`,
    expectedOutput: '『TypeScript入門』は240ページ\n公開中: true',
    hints: [
      '変数を1つ作るたびに、「名前」「型」「値」の3つを決めます。',
      '`const 変数名: 型 = 値;` の形で書きます。',
      '型注釈を付けずに `const title = "TypeScript入門";` と書くと、型は `string` ではなくリテラル型 `"TypeScript入門"` になってしまいます。変数名のあとの `: 型` を忘れていないか確かめましょう。',
    ],
  },
];

export default exercises;
