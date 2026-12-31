import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch05-1',
    title: '1から100までの合計',
    kind: 'output',
    prompt: `for 文を使って 1 から 100 までの整数の合計を求め、次のように出力しましょう。

\`\`\`
1から100までの合計は5050
\`\`\``,
    initial: `let sum: number = 0;

// ここに for 文を書こう

console.log(\`1から100までの合計は\${sum}\`);
`,
    solution: `let sum: number = 0;

for (let i = 1; i <= 100; i++) {
  sum += i;
}

console.log(\`1から100までの合計は\${sum}\`);
`,
    expectedOutput: '1から100までの合計は5050',
    hints: [
      '合計を入れる変数 `sum` に、1、2、3、… と順番に足していきます。',
      '本文の「合計を求める」の例では、1 から 10 まで足していました。どこを変えればよいでしょうか。',
      '`for (let i = ＿＿; i <= ＿＿; i++) { ＿＿ }` の形です。',
    ],
  },
  {
    id: 'ch05-2',
    title: 'FizzBuzz',
    kind: 'output',
    prompt: `1 から 15 までの数を順に出力します。ただし、

- 3 の倍数のときは数の代わりに \`Fizz\`
- 5 の倍数のときは数の代わりに \`Buzz\`
- 3 と 5 両方の倍数のときは \`FizzBuzz\`

と出力しましょう。`,
    initial: `for (let i = 1; i <= 15; i++) {
  // ここに if 文を書こう
  console.log(i);
}
`,
    solution: `for (let i = 1; i <= 15; i++) {
  if (i % 15 === 0) {
    console.log("FizzBuzz");
  } else if (i % 3 === 0) {
    console.log("Fizz");
  } else if (i % 5 === 0) {
    console.log("Buzz");
  } else {
    console.log(i);
  }
}
`,
    expectedOutput: '1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz',
    hints: [
      '「3 の倍数」は `i % 3 === 0`（3で割った余りが0）で調べられます。',
      '条件は上から順に調べられます。3 と 5 両方の倍数である 15 は、どの条件に最初に当てはまるでしょうか。',
      '`if (両方の倍数) { ... } else if (＿＿) { ... } else if (＿＿) { ... } else { ... }` の順に書きます。',
    ],
  },
  {
    id: 'ch05-3',
    title: '点数から評価を決める',
    kind: 'output',
    prompt: `30点から100点まで20点ずつの点数について、評価を出力しましょう。評価は

- 80点以上なら \`A\`
- 60点以上なら \`B\`
- それ以外は \`C\`

です。次のように出力されます。

\`\`\`
30点: C
50点: C
70点: B
90点: A
\`\`\``,
    initial: `for (let score = 30; score <= 100; score += 20) {
  let grade: string = "";
  // ここで grade を決めよう

  console.log(\`\${score}点: \${grade}\`);
}
`,
    solution: `for (let score = 30; score <= 100; score += 20) {
  let grade: string = "";
  if (score >= 80) {
    grade = "A";
  } else if (score >= 60) {
    grade = "B";
  } else {
    grade = "C";
  }
  console.log(\`\${score}点: \${grade}\`);
}
`,
    expectedOutput: '30点: C\n50点: C\n70点: B\n90点: A',
    hints: [
      '点数ごとに、当てはまる評価は1つだけです。`if` / `else if` / `else` を使って `grade` に代入します。',
      '90 点は「80点以上」にも「60点以上」にも当てはまります。どちらの条件を先に調べればよいでしょうか。',
      '`if (score >= ＿＿) { grade = "A"; } else if (＿＿) { ... } else { ... }` の形です。',
    ],
  },
  {
    id: 'ch05-4',
    title: '2を何回かけると1000を超えるか',
    kind: 'output',
    advanced: true,
    prompt: `1 から始めて 2 を何回かけると、初めて 1000 を超えるでしょうか。
while 文（または for 文と break）を使って求め、次のように出力しましょう。

\`\`\`
10回で1024
\`\`\`

\`10\` や \`1024\` を直接書かずに、計算で求めましょう。`,
    initial: `let value: number = 1;
let times: number = 0;

// ここに繰り返しを書こう

console.log(\`\${times}回で\${value}\`);
`,
    solution: `let value: number = 1;
let times: number = 0;

while (value <= 1000) {
  value *= 2;
  times++;
}

console.log(\`\${times}回で\${value}\`);
`,
    expectedOutput: '10回で1024',
    hints: [
      '「1000 を超えるまで繰り返す」は「1000 以下の間は繰り返す」と言いかえられます。',
      '繰り返すたびに、`value` を2倍にすることと、回数を数えることの2つをします。',
      '`while (＿＿) { value = ＿＿; times = ＿＿; }` の形です。',
    ],
  },
];

export default exercises;
