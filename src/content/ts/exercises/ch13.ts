import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch13-1',
    title: '配列の最後の要素を返す last<T>',
    kind: 'function',
    prompt: `どんな型の配列でも、最後の要素を返す関数 \`last\` を、ジェネリクスを使って書きましょう。
空の配列のときは \`undefined\` を返します。

\`last([1, 2, 3])\` の戻り値の型が \`number | undefined\` に、\`last(["a"])\` の戻り値の型が \`string | undefined\` になるようにします。`,
    initial: `function last(items: any[]): any {
  return items[items.length - 1];
}

const n = last([1, 2, 3]);
const s = last(["a", "b"]);
console.log(n, s);
`,
    solution: `function last<T>(items: T[]): T | undefined {
  return items[items.length - 1];
}

const n = last([1, 2, 3]);
const s = last(["a", "b"]);
console.log(n, s);
`,
    tests: [
      { expr: 'last([1, 2, 3])', expected: '3' },
      { expr: 'last(["a", "b"])', expected: '"b"' },
      { expr: 'last([])', expected: 'undefined' },
    ],
    typeTests: `const __n = last([1, 2, 3]);
__expectType<__Equal<typeof __n, number | undefined>>();
const __s = last(["x"]);
__expectType<__Equal<typeof __s, string | undefined>>();`,
    forbid: { any: true },
    hints: [
      '「何の配列でもよい」ことを、型引数 `T` で表します。',
      '関数名のあとに `<T>` を書くと、引数や戻り値の型で `T` を使えます。空の配列のときのことも、戻り値の型に入れましょう。',
      '`function last<T>(items: ＿＿): ＿＿ { ... }` の形です。最後の要素の添字は `items.length - 1` です。',
    ],
  },
  {
    id: 'ch13-2',
    title: '見つからなければ既定値を返す',
    kind: 'function',
    prompt: `配列と既定値を受け取り、配列の最初の要素を返す関数 \`firstOr\` をジェネリクスで書きましょう。
配列が空のときは、既定値を返します。戻り値の型は \`T\` です（\`undefined\` にはなりません）。

例：
- \`firstOr([5, 6], 0)\` は \`5\`
- \`firstOr([], "なし")\` は \`"なし"\``,
    initial: `// ここに関数 firstOr を書こう

`,
    solution: `function firstOr<T>(items: T[], fallback: T): T {
  if (items.length === 0) {
    return fallback;
  }
  return items[0];
}
`,
    tests: [
      { expr: 'firstOr([5, 6], 0)', expected: '5' },
      { expr: 'firstOr([], "なし")', expected: '"なし"' },
      { expr: 'firstOr(["a", "b"], "z")', expected: '"a"' },
    ],
    typeTests: `const __x = firstOr([1, 2], 0);
__expectType<__Equal<typeof __x, number>>();`,
    forbid: { any: true },
    hints: [
      '配列の要素も、既定値も、戻り値も、同じ型 `T` です。',
      '空かどうかは `items.length` で調べられます。',
      '`function firstOr<T>(items: ＿＿, fallback: ＿＿): ＿＿ { ... }` の形です。中では、先に空の場合を処理します。',
    ],
  },
  {
    id: 'ch13-3',
    title: 'ジェネリックな型を定義する',
    kind: 'type',
    prompt: `API の結果を表す型 \`ApiResponse\` を、**型引数 \`T\` を受け取る**型に直しましょう。
\`data\` の型が \`T\` になるようにします。

- \`ApiResponse<number>\` は \`{ ok: boolean; data: number }\`
- \`ApiResponse<string[]>\` は \`{ ok: boolean; data: string[] }\`

正しく直すと、次のように出力されます。

\`\`\`
42
3件
\`\`\``,
    initial: `type ApiResponse = { ok: boolean; data: any };

const a: ApiResponse<number> = { ok: true, data: 42 };
const b: ApiResponse<string[]> = { ok: true, data: ["x", "y", "z"] };

console.log(a.data);
console.log(\`\${b.data.length}件\`);
`,
    solution: `type ApiResponse<T> = { ok: boolean; data: T };

const a: ApiResponse<number> = { ok: true, data: 42 };
const b: ApiResponse<string[]> = { ok: true, data: ["x", "y", "z"] };

console.log(a.data);
console.log(\`\${b.data.length}件\`);
`,
    typeTests: `__expectType<__Equal<ApiResponse<number>, { ok: boolean; data: number }>>();
__expectType<__Equal<ApiResponse<string[]>, { ok: boolean; data: string[] }>>();`,
    expectedOutput: '42\n3件',
    forbid: { any: true },
    hints: [
      '`data` の型だけが、使うたびに変わります。変わる部分を型引数にします。',
      '型の名前のあとに `<T>` を付けると、型引数を受け取れるようになります。',
      '`type ApiResponse＿＿ = { ok: boolean; data: ＿＿ };` の形です。',
    ],
  },
  {
    id: 'ch13-4',
    title: 'map を自分で作る',
    kind: 'function',
    advanced: true,
    prompt: `配列のメソッド \`map\` を使わずに、同じ働きをする関数 \`mapArray\` を書きましょう。
\`T\` の配列と「\`T\` を受け取って \`U\` を返す関数」を受け取り、\`U\` の配列を返します。

例：\`mapArray([1, 2, 3], (n) => n * 10)\` は \`[10, 20, 30]\``,
    initial: `function mapArray(items, f) {
  // map を使わずに書こう
}

console.log(mapArray([1, 2, 3], (n) => n * 10));
`,
    solution: `function mapArray<T, U>(items: T[], f: (item: T) => U): U[] {
  const result: U[] = [];
  for (const item of items) {
    result.push(f(item));
  }
  return result;
}

console.log(mapArray([1, 2, 3], (n) => n * 10));
`,
    tests: [
      { expr: 'mapArray([1, 2, 3], (n) => n * 10)', expected: '[10, 20, 30]' },
      { expr: 'mapArray(["a", "bb"], (s) => s.length)', expected: '[1, 2]' },
      { expr: 'mapArray([], (n) => n)', expected: '[]' },
    ],
    typeTests: `const __r = mapArray([1, 2], (n) => \`\${n}\`);
__expectType<__Equal<typeof __r, string[]>>();`,
    forbid: { any: true },
    hints: [
      '受け取る配列の要素の型と、返す配列の要素の型は違うことがあります。型引数を2つ使いましょう。',
      '`function mapArray<T, U>(items: ＿＿, f: (item: T) => ＿＿): ＿＿` の形で宣言します。',
      '空の配列 `const result: U[] = [];` を用意し、for...of で1つずつ `f` に渡した結果を追加します。',
    ],
  },
];

export default exercises;
