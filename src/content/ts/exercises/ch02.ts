import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch02-1',
    title: '自己紹介を3行で出力する',
    kind: 'output',
    prompt: `\`console.log\` を3回使って、次のとおりに出力しましょう。

\`\`\`
名前：山田花子
学年：1年生
趣味：プログラミング
\`\`\``,
    initial: `// ここに console.log を3行書こう
`,
    solution: `console.log("名前：山田花子");
console.log("学年：1年生");
console.log("趣味：プログラミング");
`,
    expectedOutput: '名前：山田花子\n学年：1年生\n趣味：プログラミング',
    hints: ['`console.log("名前：山田花子");` のように、1行に1つずつ書きます。', '「：」は全角のコロンです。問題文からコピーすると確実です。'],
  },
  {
    id: 'ch02-2',
    title: 'クォートを含む文字列',
    kind: 'output',
    prompt: `次の1行を出力しましょう。\`'\` と \`"\` の両方が含まれていることに注意します。

\`\`\`
It's "TypeScript"
\`\`\``,
    initial: `console.log();
`,
    solution: `console.log('It\\'s "TypeScript"');
`,
    expectedOutput: `It's "TypeScript"`,
    hints: [
      '外側を `"` で囲むと、中の `"` で文字列が終わってしまいます。',
      '文字列の中で `\\\'` と書くと、`\'` という文字そのものを表せます（エスケープといいます）。',
      '外側を `\'` で囲み、中の `\'` だけをエスケープします：`console.log(\'It＿＿s "TypeScript"\');`',
    ],
  },
  {
    id: 'ch02-3',
    title: 'コメントアウトで出力を調整する',
    kind: 'output',
    prompt: `コードを**消さずに**、コメントアウトだけを使って、次のように出力されるようにしましょう。

\`\`\`
朝ごはん
夕ごはん
\`\`\``,
    initial: `console.log("朝ごはん");
console.log("昼ごはん");
console.log("夕ごはん");
console.log("夜食");
`,
    solution: `console.log("朝ごはん");
// console.log("昼ごはん");
console.log("夕ごはん");
// console.log("夜食");
`,
    expectedOutput: '朝ごはん\n夕ごはん',
    hints: ['行の先頭に `//` を付けると、その行は実行されなくなります。', '止めるのは2行目と4行目です。'],
  },
];

export default exercises;
