import type { Exercise } from '../../types';

// ch04-1 と ch04-3 は、「変数と型」の章を「変数」と「データ型」に分けたときに移した問題。
// 解いた記録と書きかけのコードは問題の ID で保存しているので、ID は変えない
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
    id: 'ch25-1',
    title: 'リテラルを型に合わせて直す',
    kind: 'fix',
    prompt: `型注釈に合わない**リテラル**があります。型注釈は変えずに、\`=\` の右側だけを直して、次のように出力されるようにしましょう。

\`\`\`
ノート 180円 在庫あり: true 商品番号: 0042
\`\`\``,
    initial: `const itemName: string = "ノート";
const price: number = "180";
const inStock: boolean = "true";
const itemCode: string = 42;

console.log(\`\${itemName} \${price}円 在庫あり: \${inStock} 商品番号: \${itemCode}\`);
`,
    solution: `const itemName: string = "ノート";
const price: number = 180;
const inStock: boolean = true;
const itemCode: string = "0042";

console.log(\`\${itemName} \${price}円 在庫あり: \${inStock} 商品番号: \${itemCode}\`);
`,
    expectedOutput: 'ノート 180円 在庫あり: true 商品番号: 0042',
    hints: [
      'クォートで囲むと文字列リテラル、囲まなければ数値リテラルや真偽値リテラルになります。',
      '商品番号は計算に使わないので `string` 型です。先頭の `0` を残すには、どう書けばよいでしょうか。',
    ],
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
  {
    id: 'ch25-2',
    title: '推論される型を使い分ける',
    kind: 'type',
    prompt: `**型注釈を書かずに**、次の型に推論されるよう、3つの変数を宣言しましょう。

- \`theme\`：リテラル型 \`"dark"\`、値は \`"dark"\`
- \`userName\`：\`string\` 型、値は \`"佐藤"\`
- \`count\`：\`number\` 型、値は \`0\`

正しく書けると、次のように出力されます。

\`\`\`
dark 佐藤 0
\`\`\``,
    initial: `// ここに3つの変数を宣言しよう


console.log(theme, userName, count);
`,
    solution: `const theme = "dark";
let userName = "佐藤";
let count = 0;

console.log(theme, userName, count);
`,
    typeTests: `__expectType<__Equal<typeof theme, "dark">>();
__expectType<__Equal<typeof userName, string>>();
__expectType<__Equal<typeof count, number>>();`,
    expectedOutput: 'dark 佐藤 0',
    hints: [
      '値が変わらない変数と、変わるかもしれない変数では、推論される型が違います。',
      '`const` で宣言するとリテラル型、`let` で宣言すると `string` や `number` と推論されます。',
    ],
  },
];

export default exercises;
