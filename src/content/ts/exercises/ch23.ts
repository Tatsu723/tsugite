import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch23-output-file',
    title: '結果の書き出し先を選べるようにする',
    kind: 'app',
    libs: ['node'],
    prompt: `
金額が1行に1つずつ書かれたファイルを読んで、合計を出すコマンド \`total.ts\` を作りましょう。

\`\`\`
$ node total.ts sales.txt
合計：730円
$ node total.ts sales.txt result.txt
$ cat result.txt
合計：730円
\`\`\`

- 1つめの引数は、読み込むファイル
- 2つめの引数があれば、結果を画面に出さず、そのファイルに書く。なければ標準出力に書く
- 空の行は無視する

採点では、ブラウザの中に用意した模擬の Node.js で実行した結果を確かめます。
`,
    initial: { 'total.ts': `// total.ts：金額の合計を出す
import { readFile, writeFile } from "node:fs/promises";

const [inputPath, outputPath] = process.argv.slice(2);
const content = await readFile(inputPath, "utf8");

// TODO：合計を計算して、標準出力かファイルに書く` },
    solution: { 'total.ts': `// total.ts：金額の合計を出す
import { readFile, writeFile } from "node:fs/promises";

const [inputPath, outputPath] = process.argv.slice(2);
const content = await readFile(inputPath, "utf8");

const total = content
  .split("\\n")
  .filter((line) => line.trim() !== "")
  .reduce((sum, line) => sum + Number(line), 0);
const result = \`合計：\${total}円\`;

if (outputPath === undefined) {
  console.log(result);
} else {
  await writeFile(outputPath, result + "\\n", "utf8");
}` },
    harness: `
import { run, reset, files } from "@test/node";

async function total(text, ...args) {
  reset();
  files.set("/home/you/sales.txt", text);
  const r = await run(console, "total.ts", "sales.txt", ...args);
  return { 標準出力: r.stdout, ファイル: (files.get("/home/you/result.txt") ?? "なし").trimEnd() };
}
`,
    tests: [
      { label: 'node total.ts sales.txt', expr: 'total("100\\n250\\n380\\n")', expected: '{ 標準出力: "合計：730円", ファイル: "なし" }' },
      { label: 'node total.ts sales.txt result.txt', expr: 'total("100\\n250\\n380\\n", "result.txt")', expected: '{ 標準出力: "", ファイル: "合計：730円" }' },
      { label: '空の行があるとき', expr: 'total("500\\n\\n20\\n\\n")', expected: '{ 標準出力: "合計：520円", ファイル: "なし" }' },
    ],
    hints: [
      '`content.split("\\n")` で行に分け、`filter` で空の行を除き、`Number` で数に変えて合計します。',
      '`outputPath === undefined` なら `console.log`、そうでなければ `writeFile` で書きます。',
    ],
  },
  {
    // もとは周辺知識編の「OS」の章の問題。解いた記録を引き継ぐため、ID は変えない
    id: 'x25-todo-command',
    title: 'ファイルに保存する ToDo コマンド',
    kind: 'app',
    advanced: true,
    libs: ['node'],
    prompt: `
「演習：コンソール版ToDo管理」では、ToDo はプログラムを止めると消えてしまいました。ファイルに保存して、次に実行したときも残るコマンドを作ってみましょう。

\`\`\`
$ node todo.ts add 牛乳を買う
追加しました：牛乳を買う
$ node todo.ts add レポートを出す
追加しました：レポートを出す
$ node todo.ts done 1
完了にしました：牛乳を買う
$ node todo.ts
1. [x] 牛乳を買う
2. [ ] レポートを出す
$ node todo.ts done 5
5 番の ToDo はありません
\`\`\`

- ToDo の一覧は、\`todo.ts\` と同じフォルダの \`todos.json\` に保存する
- \`todos.json\` がまだないとき（初めて使うとき）は、空の一覧として扱う
- 番号がおかしいときや、使い方がまちがっているときは、標準エラー出力に説明を書き、終了コードを \`1\` にする

採点では、ブラウザの中に用意した模擬の Node.js で、上のように順番に実行した結果を確かめます。使えるのは \`node:fs\`・\`node:fs/promises\`・\`node:path\`・\`node:url\`・\`process\` の、よく使う機能だけです。

できたら、手元の Node.js で、\`todos.json\` の形を Zod で確かめるようにも直してみましょう。解答例は \`raw as Todo[]\` で済ませているので、ファイルを手で書き換えられると、壊れた形のまま進んでしまいます。
`,
    initial: { 'todo.ts': `// todo.ts：ToDo をファイルに保存するコマンド
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

type Todo = { title: string; done: boolean };

// TODO：引数（process.argv）を読み取って、add・done・一覧の表示を作る` },
    solution: { 'todo.ts': `// todo.ts：ToDo をファイルに保存するコマンド
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

type Todo = { title: string; done: boolean };
const FILE = join(import.meta.dirname, "todos.json");

async function load(): Promise<Todo[]> {
  try {
    const raw: unknown = JSON.parse(await readFile(FILE, "utf8"));
    return Array.isArray(raw) ? (raw as Todo[]) : [];
  } catch (e) {
    if (e instanceof Error && "code" in e && e.code === "ENOENT") return []; // まだファイルがない
    throw e;
  }
}

async function save(todos: Todo[]): Promise<void> {
  await writeFile(FILE, JSON.stringify(todos, null, 2) + "\\n", "utf8");
}

const [command, ...rest] = process.argv.slice(2);
const todos = await load();

if (command === "add" && rest.length > 0) {
  await save([...todos, { title: rest.join(" "), done: false }]);
  console.log(\`追加しました：\${rest.join(" ")}\`);
} else if (command === "done" && rest.length === 1) {
  const n = Number(rest[0]);
  if (!Number.isInteger(n) || n < 1 || n > todos.length) {
    console.error(\`\${rest[0]} 番の ToDo はありません\`);
    process.exitCode = 1;
  } else {
    await save(todos.map((t, i) => (i === n - 1 ? { ...t, done: true } : t)));
    console.log(\`完了にしました：\${todos[n - 1].title}\`);
  }
} else if (command === "list" || command === undefined) {
  todos.forEach((t, i) => console.log(\`\${i + 1}. [\${t.done ? "x" : " "}] \${t.title}\`));
} else {
  console.error("使い方：node todo.ts [list | add 内容 | done 番号]");
  process.exitCode = 1;
}` },
    harness: `
import { run, reset, files } from "@test/node";

const todo = (...args) => run(console, "todo.ts", ...args);
/** 失敗するはずの実行。説明の文は自由なので、どこに出したかと終了コードだけを見る */
async function fails(...args) {
  const r = await todo(...args);
  return { 標準出力: r.stdout, 標準エラー出力に説明がある: r.stderr !== "", 終了コード: r.exitCode };
}
async function first() {
  reset();
  const r = await todo();
  return [r.stdout, r.exitCode];
}
async function setup() {
  reset();
  await todo("add", "牛乳を買う");
  await todo("add", "レポートを出す");
  await todo("done", "1");
}
async function firstAdd() {
  reset();
  return out("add", "牛乳を買う");
}
const fileExists = () => files.has("/home/you/todo/todos.json");
const out = async (...args) => (await todo(...args)).stdout;
const lines = async (...args) => (await out(...args)).split("\\n");
`,
    tests: [
      { label: 'todos.json がないときの node todo.ts（出力と終了コード）', expr: 'first()', expected: '["", 0]' },
      { label: 'node todo.ts add 牛乳を買う', expr: 'firstAdd()', expected: '"追加しました：牛乳を買う"' },
      { label: 'todo.ts と同じフォルダに todos.json ができている', expr: 'fileExists()', expected: 'true' },
      { label: 'もう1つ add して done 1 を実行', expr: 'out("add", "レポートを出す").then(() => out("done", "1"))', expected: '"完了にしました：牛乳を買う"' },
      { label: 'そのあとの node todo.ts', expr: 'setup().then(() => lines())', expected: '["1. [x] 牛乳を買う", "2. [ ] レポートを出す"]' },
      { label: 'node todo.ts done 5（ない番号）', expr: 'setup().then(() => fails("done", "5"))', expected: '{ 標準出力: "", 標準エラー出力に説明がある: true, 終了コード: 1 }' },
      { label: 'node todo.ts done abc（数ではない）', expr: 'setup().then(() => fails("done", "abc"))', expected: '{ 標準出力: "", 標準エラー出力に説明がある: true, 終了コード: 1 }' },
      { label: 'node todo.ts remove（知らないコマンド）', expr: 'setup().then(() => fails("remove"))', expected: '{ 標準出力: "", 標準エラー出力に説明がある: true, 終了コード: 1 }' },
    ],
    hints: [
      '引数は `const [command, ...rest] = process.argv.slice(2);` のように分割代入で受け取ると扱いやすくなります。',
      '「読み込む `load`」と「保存する `save`」の2つの関数に分けると、各コマンドの処理がすっきりします。',
      'ファイルがないときは `ENOENT` のエラーになります。「ファイル操作のエラーを見分ける」の書き方で、空の配列を返しましょう。',
      '完了にするときは、配列を直接書き換えず、`map` で新しい配列を作ってから保存します（「値と参照」の章）。',
    ],
  },
];

export default exercises;
