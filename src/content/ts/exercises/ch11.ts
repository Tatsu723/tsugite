import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch11-1',
    title: '名前がないときの表示',
    kind: 'function',
    prompt: `名前（\`string\` または \`null\`）を受け取り、表示用の名前を返す関数 \`displayName\` を完成させましょう。
\`null\` のときは \`"名無し"\` を返します。`,
    initial: `function displayName(name: string | null): string {
  return name;
}

console.log(displayName("花子"));
console.log(displayName(null));
`,
    solution: `function displayName(name: string | null): string {
  return name ?? "名無し";
}

console.log(displayName("花子"));
console.log(displayName(null));
`,
    tests: [
      { expr: 'displayName("花子")', expected: '"花子"' },
      { expr: 'displayName(null)', expected: '"名無し"' },
      { expr: 'displayName("")', expected: '""' },
    ],
    hints: [
      '`name` が `null` かもしれないので、そのまま `string` として返すとエラーになります。',
      '「`null` のときだけ別の値を使う」には `??` が使えます。空文字列 `""` は、そのまま返ります。',
      '`return name ?? ＿＿;` の形です。',
    ],
  },
  {
    id: 'ch11-2',
    title: '住所が未登録のユーザー',
    kind: 'fix',
    prompt: `ユーザーの住所（都道府県）を表示するプログラムですが、住所が未登録のユーザーがいるため型エラーになっています。
\`?.\` と \`??\` を使って直し、次のように出力されるようにしましょう。

\`\`\`
佐藤: 東京都
鈴木: 未登録
\`\`\``,
    initial: `type Address = { prefecture: string; city: string };
type User = { name: string; address?: Address };

const users: User[] = [
  { name: "佐藤", address: { prefecture: "東京都", city: "文京区" } },
  { name: "鈴木" },
];

for (const user of users) {
  console.log(\`\${user.name}: \${user.address.prefecture}\`);
}
`,
    solution: `type Address = { prefecture: string; city: string };
type User = { name: string; address?: Address };

const users: User[] = [
  { name: "佐藤", address: { prefecture: "東京都", city: "文京区" } },
  { name: "鈴木" },
];

for (const user of users) {
  console.log(\`\${user.name}: \${user.address?.prefecture ?? "未登録"}\`);
}
`,
    expectedOutput: '佐藤: 東京都\n鈴木: 未登録',
    hints: [
      '`user.address` は `undefined` かもしれないので、`.prefecture` をそのまま続けるとエラーになります。',
      '「なければ `undefined`、あれば中のプロパティ」と書ける `?.` と、既定値を決める `??` を組み合わせます。',
      '`user.address＿＿prefecture ＿＿ "未登録"` の形です。',
    ],
  },
  {
    id: 'ch11-3',
    title: '見つからないかもしれない結果',
    kind: 'function',
    prompt: `単語の配列を受け取り、**5文字以上**の最初の単語を返す関数 \`firstLong\` を書きましょう。
見つからないときは \`undefined\` を返します。戻り値の型は \`string | undefined\` です。`,
    initial: `function firstLong(words: string[]): string | undefined {
  // ここに処理を書こう
}

console.log(firstLong(["cat", "elephant", "tiger"]));
console.log(firstLong(["a", "bb"]));
`,
    solution: `function firstLong(words: string[]): string | undefined {
  for (const word of words) {
    if (word.length >= 5) {
      return word;
    }
  }
  return undefined;
}

console.log(firstLong(["cat", "elephant", "tiger"]));
console.log(firstLong(["a", "bb"]));
`,
    tests: [
      { expr: 'firstLong(["cat", "elephant", "tiger"])', expected: '"elephant"' },
      { expr: 'firstLong(["a", "bb"])', expected: 'undefined' },
      { expr: 'firstLong([])', expected: 'undefined' },
      { expr: 'firstLong(["apple"])', expected: '"apple"' },
    ],
    hints: [
      '1つずつ見て、条件に合う単語が見つかったら、その時点で返します。`return` すると、そこで関数が終わります。',
      '文字数は `word.length` で求められます。',
      '`for (const word of words) { if (＿＿) { return ＿＿; } }` のあと、最後まで見つからなかったときの `return` を書きます。',
    ],
  },
  {
    id: 'ch11-4',
    title: '未設定の項目に既定値を入れる',
    kind: 'function',
    advanced: true,
    prompt: `サーバーの設定 \`Config\` を受け取り、未設定の項目に既定値を入れた設定を返す関数 \`resolveConfig\` を書きましょう。

- \`port\` の既定値は \`3000\`
- \`host\` の既定値は \`"localhost"\`

ただし \`port: 0\` のように**値が設定されているとき**は、その値をそのまま使います。`,
    initial: `type Config = { port?: number; host?: string };
type ResolvedConfig = { port: number; host: string };

function resolveConfig(config: Config): ResolvedConfig {
  return {
    port: config.port || 3000,
    host: config.host,
  };
}

console.log(resolveConfig({}));
console.log(resolveConfig({ port: 8080 }));
`,
    solution: `type Config = { port?: number; host?: string };
type ResolvedConfig = { port: number; host: string };

function resolveConfig(config: Config): ResolvedConfig {
  return {
    port: config.port ?? 3000,
    host: config.host ?? "localhost",
  };
}

console.log(resolveConfig({}));
console.log(resolveConfig({ port: 8080 }));
`,
    tests: [
      { expr: 'resolveConfig({})', expected: '({ port: 3000, host: "localhost" })' },
      { expr: 'resolveConfig({ port: 8080 })', expected: '({ port: 8080, host: "localhost" })' },
      { expr: 'resolveConfig({ host: "example.com" })', expected: '({ port: 3000, host: "example.com" })' },
      { expr: 'resolveConfig({ port: 0 })', expected: '({ port: 0, host: "localhost" })' },
    ],
    hints: [
      '`host` は `string | undefined` なので、そのままでは `string` のプロパティに入れられません。',
      '既定値を決める書き方には `||` と `??` があります。`port` が `0` のとき、`||` だとどうなるでしょうか。',
      '`return { port: config.port ＿＿ 3000, host: ＿＿ };` の形です。',
    ],
  },
];

export default exercises;
