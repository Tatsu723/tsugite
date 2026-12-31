import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch09-1',
    title: '学生データの型を定義する',
    kind: 'type',
    prompt: `学生を表す型 \`Student\` を定義しましょう。\`Student\` は次のプロパティを持ちます。

- \`name\`：名前（文字列）
- \`age\`：年齢（数値）
- \`faculty\`：学部（文字列）

正しく定義できると型エラーがなくなり、次のように出力されます。

\`\`\`
佐藤花子（19歳・工学部）
\`\`\``,
    initial: `type Student = {
  // ここにプロパティの型を書こう
};

const hanako: Student = { name: "佐藤花子", age: 19, faculty: "工学部" };
console.log(\`\${hanako.name}（\${hanako.age}歳・\${hanako.faculty}）\`);
`,
    solution: `type Student = {
  name: string;
  age: number;
  faculty: string;
};

const hanako: Student = { name: "佐藤花子", age: 19, faculty: "工学部" };
console.log(\`\${hanako.name}（\${hanako.age}歳・\${hanako.faculty}）\`);
`,
    typeTests: `__expectType<__Equal<Student, { name: string; age: number; faculty: string }>>();`,
    expectedOutput: '佐藤花子（19歳・工学部）',
    hints: [
      'どんな名前のプロパティがあり、それぞれどんな種類の値が入るかを整理しましょう。',
      '`プロパティ名: 型;` を1行ずつ書きます。',
      '`type 名前 = { name: ＿＿; age: ＿＿; faculty: ＿＿; };` の形です。',
    ],
  },
  {
    id: 'ch09-2',
    title: '平均年齢を求める',
    kind: 'function',
    prompt: `\`Student\` の配列を受け取り、平均年齢を返す関数 \`averageAge\` を完成させましょう。
配列には少なくとも1人が入っているものとします。`,
    initial: `type Student = { name: string; age: number };

const students: Student[] = [
  { name: "佐藤", age: 19 },
  { name: "鈴木", age: 22 },
  { name: "高橋", age: 19 },
];

function averageAge(list: Student[]): number {
  // ここに処理を書こう
  return 0;
}

console.log(averageAge(students));
`,
    solution: `type Student = { name: string; age: number };

const students: Student[] = [
  { name: "佐藤", age: 19 },
  { name: "鈴木", age: 22 },
  { name: "高橋", age: 19 },
];

function averageAge(list: Student[]): number {
  let total: number = 0;
  for (const s of list) {
    total += s.age;
  }
  return total / list.length;
}

console.log(averageAge(students));
`,
    tests: [
      { expr: 'averageAge(students)', expected: '20' },
      { expr: 'averageAge([{ name: "A", age: 18 }])', expected: '18' },
      { expr: 'averageAge([{ name: "A", age: 18 }, { name: "B", age: 21 }])', expected: '19.5' },
    ],
    hints: [
      '平均年齢は「年齢の合計 ÷ 人数」です。',
      'for...of で1人ずつ取り出すと、`s.age` でその人の年齢がわかります。',
      '合計用の `let total: number = 0;` を用意し、`for (const s of list) { total += ＿＿; }` のあとで、`return ＿＿ / ＿＿;` します。',
    ],
  },
  {
    id: 'ch09-3',
    title: 'オプショナルと readonly',
    kind: 'type',
    prompt: `本を表す型 \`Book\` を直しましょう。

- \`id\` は**あとから書き換えられない**ようにする
- \`subtitle\`（副題）は**なくてもよい**ようにする

正しく直すと、次のように出力されます。

\`\`\`
TypeScript入門 ― はじめての型
JavaScript基礎
\`\`\``,
    initial: `type Book = {
  id: number;
  title: string;
  subtitle: string;
};

const books: Book[] = [
  { id: 1, title: "TypeScript入門", subtitle: "はじめての型" },
  { id: 2, title: "JavaScript基礎" },
];

for (const book of books) {
  if (book.subtitle !== undefined) {
    console.log(\`\${book.title} ― \${book.subtitle}\`);
  } else {
    console.log(book.title);
  }
}
`,
    solution: `type Book = {
  readonly id: number;
  title: string;
  subtitle?: string;
};

const books: Book[] = [
  { id: 1, title: "TypeScript入門", subtitle: "はじめての型" },
  { id: 2, title: "JavaScript基礎" },
];

for (const book of books) {
  if (book.subtitle !== undefined) {
    console.log(\`\${book.title} ― \${book.subtitle}\`);
  } else {
    console.log(book.title);
  }
}
`,
    typeTests: `__expectType<__Equal<Book, { readonly id: number; title: string; subtitle?: string }>>();`,
    expectedOutput: 'TypeScript入門 ― はじめての型\nJavaScript基礎',
    hints: ['書き換えられないプロパティは、名前の前に `readonly` を付けます。', 'なくてもよいプロパティは、名前のあとに `?` を付けます（`subtitle?: string;`）。'],
  },
  {
    id: 'ch09-4',
    title: 'アロー関数で書く',
    kind: 'function',
    prompt: `数値を受け取り、その2乗を返す関数 \`square\` を、**アロー関数**で書きましょう。

例：\`square(3)\` は \`9\` を返す`,
    initial: `// アロー関数で書こう
const square =

console.log(square(3));
`,
    solution: `const square = (n: number): number => n * n;

console.log(square(3));
`,
    tests: [
      { expr: 'square(3)', expected: '9' },
      { expr: 'square(0)', expected: '0' },
      { expr: 'square(-4)', expected: '16' },
    ],
    hints: [
      'アロー関数は、`function` と `return` を省いた短い書き方です。',
      '`const 名前 = (引数: 型): 戻り値の型 => 式;` の形で書きます。',
      '`const square = (n: ＿＿): ＿＿ => ＿＿;` の形です。',
    ],
  },
  {
    id: 'ch09-5',
    title: '関数を2回適用する',
    kind: 'function',
    prompt: `「数値を受け取って数値を返す関数」\`f\` と数値 \`x\` を受け取り、\`x\` に \`f\` を**2回**適用した結果を返す関数 \`applyTwice\` を完成させましょう。

例：\`applyTwice((n) => n + 3, 10)\` は \`(10 + 3) + 3\` で \`16\` を返す`,
    initial: `function applyTwice(f, x: number): number {
  return 0; // ここを書き換えよう
}

console.log(applyTwice((n) => n + 3, 10));
`,
    solution: `function applyTwice(f: (n: number) => number, x: number): number {
  return f(f(x));
}

console.log(applyTwice((n) => n + 3, 10));
`,
    tests: [
      { expr: 'applyTwice((n) => n + 3, 10)', expected: '16' },
      { expr: 'applyTwice((n) => n * 2, 5)', expected: '20' },
      { expr: 'applyTwice((n) => n - 1, 0)', expected: '-2' },
    ],
    hints: [
      '引数 `f` に型注釈がないため、型エラー（暗黙の any）になっています。`f` は「数値を受け取って数値を返す関数」です。',
      '関数の型は `(引数名: 型) => 戻り値の型` と書きます。',
      '1回適用した結果は `f(x)` です。その結果に、もう一度 `f` を適用するには `f(＿＿)` と書きます。',
    ],
  },
  {
    id: 'ch09-6',
    title: '方向をリテラル型で表す',
    kind: 'type',
    prompt: `型 \`Direction\` が \`string\` になっているため、\`"forward"\` のような間違った値も受け付けてしまいます。
\`Direction\` を \`"up"\`・\`"down"\`・\`"left"\`・\`"right"\` の4つだけを表す型に直しましょう。

直したあと、間違っている呼び出しを1行消すと、次のように出力されます。

\`\`\`
up に動きます
left に動きます
\`\`\``,
    initial: `type Direction = string;

function move(dir: Direction): void {
  console.log(\`\${dir} に動きます\`);
}

move("up");
move("left");
move("forward");
`,
    solution: `type Direction = "up" | "down" | "left" | "right";

function move(dir: Direction): void {
  console.log(\`\${dir} に動きます\`);
}

move("up");
move("left");
`,
    typeTests: `__expectType<__Equal<Direction, "up" | "down" | "left" | "right">>();`,
    expectedOutput: 'up に動きます\nleft に動きます',
    hints: [
      '`string` だと、どんな文字列でも入ってしまいます。入れてよい文字列だけを並べた型にしましょう。',
      'リテラル型を `|` でつなぎます。',
      '`type Direction = "up" | ＿＿ | ＿＿ | ＿＿;` に直すと、間違った方向を渡している行が型エラーになります。その行を消しましょう。',
    ],
  },
  {
    id: 'ch09-7',
    title: '最年長の学生を探す',
    kind: 'function',
    advanced: true,
    prompt: `\`Student\` の配列を受け取り、一番年齢が高い学生（オブジェクト）を返す関数 \`oldest\` を書きましょう。
同じ年齢の学生がいるときは、先に出てきた学生を返します。配列には少なくとも1人が入っているものとします。`,
    initial: `type Student = { name: string; age: number };

const students: Student[] = [
  { name: "佐藤", age: 19 },
  { name: "鈴木", age: 22 },
  { name: "高橋", age: 22 },
];

// ここに関数 oldest を書こう

`,
    solution: `type Student = { name: string; age: number };

const students: Student[] = [
  { name: "佐藤", age: 19 },
  { name: "鈴木", age: 22 },
  { name: "高橋", age: 22 },
];

function oldest(list: Student[]): Student {
  let result: Student = list[0];
  for (const s of list) {
    if (s.age > result.age) {
      result = s;
    }
  }
  return result;
}
`,
    tests: [
      { expr: 'oldest(students).name', expected: '"鈴木"' },
      { expr: 'oldest([{ name: "A", age: 30 }, { name: "B", age: 20 }])', expected: '({ name: "A", age: 30 })' },
      { expr: 'oldest([{ name: "A", age: 18 }])', expected: '({ name: "A", age: 18 })' },
    ],
    hints: [
      '「配列」の章の「最高点を求める」と同じ考え方です。点数の代わりに、学生のオブジェクトを覚えておきます。',
      '`>=` ではなく `>` で比べると、同じ年齢のときに先の学生が残ります。',
    ],
  },
  {
    id: 'ch09-8',
    title: 'カウンターを作る関数',
    kind: 'function',
    advanced: true,
    prompt: `呼び出すたびに 1, 2, 3, ... と1ずつ大きい数を返す関数を作って返す関数 \`makeCounter\` を書きましょう。
\`makeCounter\` を呼ぶたびに、新しいカウンターが作られます（それぞれ 1 から数え始めます）。

\`\`\`ts
const counter = makeCounter();
counter(); // 1
counter(); // 2
counter(); // 3
\`\`\``,
    initial: `function makeCounter(): () => number {
  // ここに処理を書こう
}

const counter = makeCounter();
console.log(counter());
console.log(counter());
`,
    solution: `function makeCounter(): () => number {
  let count: number = 0;
  return () => {
    count++;
    return count;
  };
}

const counter = makeCounter();
console.log(counter());
console.log(counter());
`,
    tests: [
      { expr: '(() => { const c = makeCounter(); return c(); })()', expected: '1' },
      { expr: '(() => { const c = makeCounter(); c(); c(); return c(); })()', expected: '3' },
      { expr: '(() => { const a = makeCounter(); const b = makeCounter(); a(); a(); return b(); })()', expected: '1' },
    ],
    hints: [
      '戻り値の型 `() => number` は「引数なしで数値を返す関数」です。',
      '内側の関数は、外側の変数を覚え続けます（スコープの性質です）。数を覚える変数は、どこに用意すればよいでしょうか。',
      '`let count: number = 0;` のあとに、`return () => { ＿＿ };` と書きます。中では、`count` を1増やしてから返します。',
    ],
  },
];

export default exercises;
