import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch19-1',
    title: '不正な入力でエラーを投げる',
    kind: 'function',
    prompt: `文字列で入力された年齢を数値に変換する関数 \`parseAge\` を書きましょう。

- 0 以上 150 以下の**整数**に変換できるときは、その数値を返す
- それ以外（数字でない、マイナス、小数、151以上など）のときは、\`"年齢は0〜150の整数で入力してください"\` というメッセージの \`Error\` を投げる

文字列を数値にするには \`Number(文字列)\`、整数かどうかは \`Number.isInteger(数値)\` で調べられます（数値に変換できない文字列は \`NaN\` になり、\`Number.isInteger(NaN)\` は \`false\` です）。`,
    initial: `function parseAge(input: string): number {
  return Number(input);
}

console.log(parseAge("20"));
`,
    solution: `function parseAge(input: string): number {
  const age = Number(input);
  if (!Number.isInteger(age) || age < 0 || age > 150) {
    throw new Error("年齢は0〜150の整数で入力してください");
  }
  return age;
}

console.log(parseAge("20"));
`,
    tests: [
      { expr: 'parseAge("20")', expected: '20' },
      { expr: 'parseAge("0")', expected: '0' },
      { expr: 'parseAge("150")', expected: '150' },
      { expr: 'parseAge("abc")', throws: '年齢は0〜150の整数で入力してください' },
      { expr: 'parseAge("-1")', throws: '年齢は0〜150の整数で入力してください' },
      { expr: 'parseAge("20.5")', throws: '年齢は0〜150の整数で入力してください' },
      { expr: 'parseAge("151")', throws: '年齢は0〜150の整数で入力してください' },
    ],
    hints: [
      'まず数値に変換し、それから「正しい年齢ではない」条件を調べます。',
      '正しくないのは、「整数でない」「0 より小さい」「150 より大きい」のどれかのときです。`||` でつなげましょう。',
      '`if (＿＿ || ＿＿ || ＿＿) { throw new Error("..."); }` のあとで、数値を返します。',
    ],
  },
  {
    id: 'ch19-2',
    title: 'catch した値を安全に使う',
    kind: 'fix',
    prompt: `例外を受け止めてメッセージを表示するプログラムですが、型エラーがあります。
\`catch\` した値が \`Error\` のときはそのメッセージを、そうでないときは \`"不明なエラー"\` を表示するように直しましょう。

\`\`\`
エラー: 在庫が足りません
エラー: 不明なエラー
\`\`\``,
    initial: `function run(task: () => void): void {
  try {
    task();
  } catch (error) {
    console.log(\`エラー: \${error.message}\`);
  }
}

run(() => {
  throw new Error("在庫が足りません");
});
run(() => {
  throw "something";
});
`,
    solution: `function run(task: () => void): void {
  try {
    task();
  } catch (error) {
    if (error instanceof Error) {
      console.log(\`エラー: \${error.message}\`);
    } else {
      console.log("エラー: 不明なエラー");
    }
  }
}

run(() => {
  throw new Error("在庫が足りません");
});
run(() => {
  throw "something";
});
`,
    expectedOutput: 'エラー: 在庫が足りません\nエラー: 不明なエラー',
    forbid: { any: true, assertion: true },
    hints: [
      '`error` は `unknown` 型です。何が投げられたかわからないので、`as` を使わずに絞り込みましょう。',
      'クラスのインスタンスかどうかは、`instanceof` で調べられます。',
      '`if (error instanceof ＿＿) { ＿＿ } else { ＿＿ }` の形です。',
    ],
  },
  {
    id: 'ch19-3',
    title: 'Result 型で失敗を返す',
    kind: 'function',
    prompt: `例外を投げる代わりに、\`Result\` 型で結果を返す関数 \`safeParseAge\` を書きましょう。

- 0 以上 150 以下の整数に変換できるとき：\`{ ok: true, value: 数値 }\`
- できないとき：\`{ ok: false, error: "年齢は0〜150の整数で入力してください" }\``,
    initial: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function safeParseAge(input: string): Result<number> {
  // ここに処理を書こう
}

const r = safeParseAge("20");
if (r.ok) {
  console.log(r.value);
} else {
  console.log(r.error);
}
`,
    solution: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function safeParseAge(input: string): Result<number> {
  const age = Number(input);
  if (!Number.isInteger(age) || age < 0 || age > 150) {
    return { ok: false, error: "年齢は0〜150の整数で入力してください" };
  }
  return { ok: true, value: age };
}

const r = safeParseAge("20");
if (r.ok) {
  console.log(r.value);
} else {
  console.log(r.error);
}
`,
    tests: [
      { expr: 'safeParseAge("20")', expected: '({ ok: true, value: 20 })' },
      { expr: 'safeParseAge("abc")', expected: '({ ok: false, error: "年齢は0〜150の整数で入力してください" })' },
      { expr: 'safeParseAge("-3")', expected: '({ ok: false, error: "年齢は0〜150の整数で入力してください" })' },
      { expr: 'safeParseAge("0")', expected: '({ ok: true, value: 0 })' },
    ],
    hints: [
      '正しい年齢かどうかの判定は、問題1と同じです。',
      '`throw` の代わりに、失敗を表すオブジェクトを `return` します。',
      '失敗は `{ ok: ＿＿, error: ＿＿ }`、成功は `{ ok: ＿＿, value: ＿＿ }` の形です。',
    ],
  },
];

export default exercises;
