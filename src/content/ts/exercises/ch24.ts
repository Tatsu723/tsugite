import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch24-1',
    title: 'あいさつを返すサーバー',
    kind: 'function',
    prompt: `リクエストを受け取ってレスポンスを返す関数 \`handle\` を書きましょう。

- \`GET /hello?name=佐藤\` → \`こんにちは、佐藤さん\` という文字列を返す（\`200\`）
- \`GET /hello\`（\`name\` がない）→ \`こんにちは、ゲストさん\` を返す（\`200\`）
- それ以外のメソッドやパス → ステータスコード \`404\` を返す（ボディは自由）`,
    initial: `function handle(request: Request): Response {
  const url = new URL(request.url);
  // ここに処理を書こう
  return new Response("");
}

async function main(): Promise<void> {
  const res = handle(new Request("https://api.example.com/hello?name=佐藤"));
  console.log(res.status, await res.text());
}

main();
`,
    solution: `function handle(request: Request): Response {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/hello") {
    const name = url.searchParams.get("name") ?? "ゲスト";
    return new Response(\`こんにちは、\${name}さん\`);
  }
  return new Response("見つかりません", { status: 404 });
}

async function main(): Promise<void> {
  const res = handle(new Request("https://api.example.com/hello?name=佐藤"));
  console.log(res.status, await res.text());
}

main();
`,
    tests: [
      { expr: 'handle(new Request("https://api.example.com/hello?name=佐藤")).text()', expected: '"こんにちは、佐藤さん"' },
      { expr: 'handle(new Request("https://api.example.com/hello?name=佐藤")).status', expected: '200' },
      { expr: 'handle(new Request("https://api.example.com/hello")).text()', expected: '"こんにちは、ゲストさん"' },
      { expr: 'handle(new Request("https://api.example.com/bye")).status', expected: '404' },
      { expr: 'handle(new Request("https://api.example.com/hello", { method: "POST" })).status', expected: '404' },
    ],
    hints: [
      'メソッドは `request.method`、パスは `url.pathname` で調べます。',
      '`url.searchParams.get("name")` は、付いていなければ `null` です。`??` で既定値を決められます。',
    ],
  },
  {
    id: 'ch24-2',
    title: '届いたデータを確かめる',
    kind: 'function',
    prompt: `商品を登録するリクエストを処理する関数 \`createItem\` を完成させましょう。ボディには、次のような JSON が届くはずです。

\`\`\`
{ "name": "ノート", "price": 150 }
\`\`\`

- \`name\` が文字列で、\`price\` が 0 以上の数値なら、\`{ name, price }\` を JSON で返す（\`201\`）
- 形が違うときは、ステータスコード \`400\` を返す（ボディは自由）

届くデータは、JSON としては正しいものとします。`,
    initial: `async function createItem(request: Request): Promise<Response> {
  const body: unknown = await request.json();
  // ここに処理を書こう
  return Response.json(body);
}

async function main(): Promise<void> {
  const res = await createItem(
    new Request("https://api.example.com/items", { method: "POST", body: '{"name":"ノート","price":150}' }),
  );
  console.log(res.status, await res.json());
}

main();
`,
    solution: `async function createItem(request: Request): Promise<Response> {
  const body: unknown = await request.json();
  if (
    typeof body === "object" &&
    body !== null &&
    "name" in body &&
    typeof body.name === "string" &&
    "price" in body &&
    typeof body.price === "number" &&
    body.price >= 0
  ) {
    return Response.json({ name: body.name, price: body.price }, { status: 201 });
  }
  return Response.json({ error: "name と price が必要です" }, { status: 400 });
}

async function main(): Promise<void> {
  const res = await createItem(
    new Request("https://api.example.com/items", { method: "POST", body: '{"name":"ノート","price":150}' }),
  );
  console.log(res.status, await res.json());
}

main();
`,
    tests: [
      ['{"name":"ノート","price":150}', '[201, { name: "ノート", price: 150 }]', true],
      ['{"name":"ペン","price":0,"admin":true}', '[201, { name: "ペン", price: 0 }]', true],
      ['{"name":"ノート"}', '400', false],
      ['{"name":"ノート","price":"150円"}', '400', false],
      ['{"name":"ノート","price":-1}', '400', false],
      ['null', '400', false],
    ].map(([body, expected, withBody]) => ({
      label: `${body} を送ったとき`,
      expr: `createItem(new Request("https://api.example.com/items", { method: "POST", body: ${JSON.stringify(body)} })).then(async (r) => ${withBody ? '[r.status, await r.json()]' : 'r.status'})`,
      expected: String(expected),
    })),
    forbid: { any: true, assertion: true },
    hints: [
      'ボディは送った人しだいなので、`unknown` で受け取って、使う前に確かめます。',
      '「型の抜け穴と道具」の章の `getName` と同じように、`typeof`、`!== null`、`in` で1つずつ絞り込みます。',
      '返すのは `{ name: ＿＿, price: ＿＿ }` の形の新しいオブジェクトです。`body` をそのまま返すと、余計なプロパティまで混ざってしまいます。',
    ],
  },
];

export default exercises;
