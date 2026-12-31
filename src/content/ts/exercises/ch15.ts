import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch15-1',
    title: '図形の種類ごとに面積を求める',
    kind: 'function',
    prompt: `図形 \`Shape\` を受け取り、面積を返す関数 \`area\` を完成させましょう。

- 円（\`circle\`）：\`Math.PI * 半径 * 半径\`
- 長方形（\`rect\`）：\`幅 * 高さ\`
- 三角形（\`triangle\`）：\`底辺 * 高さ / 2\``,
    initial: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number }
  | { kind: "triangle"; base: number; height: number };

function area(shape: Shape): number {
  // switch 文で書こう
  return 0;
}

console.log(area({ kind: "rect", width: 3, height: 4 }));
`,
    solution: `type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number }
  | { kind: "triangle"; base: number; height: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.PI * shape.radius * shape.radius;
    case "rect":
      return shape.width * shape.height;
    case "triangle":
      return (shape.base * shape.height) / 2;
  }
}

console.log(area({ kind: "rect", width: 3, height: 4 }));
`,
    tests: [
      { expr: 'area({ kind: "rect", width: 3, height: 4 })', expected: '12' },
      { expr: 'area({ kind: "circle", radius: 1 })', expected: 'Math.PI' },
      { expr: 'area({ kind: "circle", radius: 2 })', expected: 'Math.PI * 4' },
      { expr: 'area({ kind: "triangle", base: 6, height: 5 })', expected: '15' },
    ],
    hints: ['`switch (shape.kind) { case "circle": ... }` の形で書きます。', '各 case の中では、`shape` がその種類の型に絞り込まれます。'],
  },
  {
    id: 'ch15-2',
    title: '網羅性チェックのエラーを直す',
    kind: 'fix',
    prompt: `\`Shape\` に正方形（\`square\`）が追加されましたが、\`area\` 関数の処理が追いついていないため、\`never\` のところで型エラーになっています。
正方形の case を追加して直し、次のように出力されるようにしましょう。正方形の面積は \`一辺 * 一辺\` です。

\`\`\`
12
9
\`\`\``,
    initial: `type Shape =
  | { kind: "rect"; width: number; height: number }
  | { kind: "square"; size: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "rect":
      return shape.width * shape.height;
    default: {
      const unreachable: never = shape;
      throw new Error(\`未対応の図形: \${unreachable}\`);
    }
  }
}

console.log(area({ kind: "rect", width: 3, height: 4 }));
console.log(area({ kind: "square", size: 3 }));
`,
    solution: `type Shape =
  | { kind: "rect"; width: number; height: number }
  | { kind: "square"; size: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "rect":
      return shape.width * shape.height;
    case "square":
      return shape.size * shape.size;
    default: {
      const unreachable: never = shape;
      throw new Error(\`未対応の図形: \${unreachable}\`);
    }
  }
}

console.log(area({ kind: "rect", width: 3, height: 4 }));
console.log(area({ kind: "square", size: 3 }));
`,
    expectedOutput: '12\n9',
    hints: [
      'エラーメッセージを読むと、`{ kind: "square"; size: number; }` が `never` に入れられない、と言っています。',
      '`switch` 文に、まだ書かれていない種類があるということです。`default` の部分は消さずに残します。',
      '`case ＿＿:` を追加して、正方形の面積を `return` しましょう。1辺の長さは `shape.size` です。',
    ],
  },
  {
    id: 'ch15-3',
    title: '読み込み状態を表示する',
    kind: 'function',
    prompt: `読み込みの状態 \`RequestState\` を受け取り、表示用の文字列を返す関数 \`describeState\` を書きましょう。

- \`loading\` のとき：\`"読み込み中…"\`
- \`success\` のとき：\`"成功: "\` のあとに \`data\` を続けた文字列（例：\`"成功: こんにちは"\`）
- \`error\` のとき：\`"エラー（コード）: メッセージ"\`（例：\`"エラー（404）: 見つかりません"\`）`,
    initial: `type RequestState =
  | { status: "loading" }
  | { status: "success"; data: string }
  | { status: "error"; code: number; message: string };

function describeState(state: RequestState): string {
  // ここに処理を書こう
}

console.log(describeState({ status: "loading" }));
`,
    solution: `type RequestState =
  | { status: "loading" }
  | { status: "success"; data: string }
  | { status: "error"; code: number; message: string };

function describeState(state: RequestState): string {
  switch (state.status) {
    case "loading":
      return "読み込み中…";
    case "success":
      return \`成功: \${state.data}\`;
    case "error":
      return \`エラー（\${state.code}）: \${state.message}\`;
  }
}

console.log(describeState({ status: "loading" }));
`,
    tests: [
      { expr: 'describeState({ status: "loading" })', expected: '"読み込み中…"' },
      { expr: 'describeState({ status: "success", data: "こんにちは" })', expected: '"成功: こんにちは"' },
      { expr: 'describeState({ status: "error", code: 404, message: "見つかりません" })', expected: '"エラー（404）: 見つかりません"' },
    ],
    hints: ['`switch (state.status)` で場合分けします。', '`case "error":` の中では `state.code` と `state.message` が使えます。'],
  },
];

export default exercises;
