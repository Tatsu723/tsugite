import { PROJECTS } from '../../../terminal/fs';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';
import { ACCESS_LOG, REPORT_TS } from '../terminalFiles';

const read = (s: Shell, name: string) => (s.fs.read(`${PROJECTS}/${name}`) ?? '').trim();
const NOT_FOUND = ACCESS_LOG.split('\n').filter((l) => l.includes(' 404 '));

const exercises: Exercise[] = [
  {
    id: 'x25-pipe',
    title: 'ログから、必要な行だけを取り出す',
    kind: 'terminal',
    prompt: `
\`access.log\` は、サーバーに来たリクエストの記録です。1行に「IP アドレス・メソッド・パス・ステータスコード・大きさ」が並んでいます。

- ステータスコードが \`404\`（見つからない）の行だけを、\`not-found.txt\` に保存する
- その行数を、\`count.txt\` に保存する

\`404\` という文字は、パスや大きさにも出てきます。\`cat access.log\` で中身を見て、余計な行が混ざらないようにしましょう。
`,
    initial: { 'access.log': ACCESS_LOG },
    solution: `cat access.log
grep " 404 " access.log > not-found.txt
grep " 404 " access.log | wc -l > count.txt
cat not-found.txt count.txt`,
    terminal: {
      solve: 'grep " 404 " access.log > not-found.txt; cat access.log | grep " 404 " | wc -l > count.txt',
      checks: [
        {
          label: 'not-found.txt に、ステータスコードが 404 の行がすべて入っている',
          test: (s) => NOT_FOUND.every((l) => read(s, 'not-found.txt').split('\n').includes(l)),
        },
        {
          label: 'not-found.txt に、余計な行が入っていない',
          detail: '前後に空白を付けて " 404 " と探すと、ステータスコードだけを選べます',
          test: (s) => s.fs.exists(`${PROJECTS}/not-found.txt`) && read(s, 'not-found.txt').split('\n').every((l) => NOT_FOUND.includes(l)),
        },
        { label: 'count.txt に、その行数が入っている', test: (s) => read(s, 'count.txt') === String(NOT_FOUND.length) },
        { label: 'access.log が変わっていない', test: (s) => s.fs.read(`${PROJECTS}/access.log`) === ACCESS_LOG },
      ],
    },
    hints: [
      '`grep "探す言葉" ファイル名` で、その言葉を含む行だけを取り出せます。',
      '画面に出る内容をファイルに保存するには、うしろに `> ファイル名` を付けます。',
      '行数は `wc -l` で数えられます。`|` で、前のコマンドの結果を渡しましょう。',
    ],
  },
  {
    id: 'x25-redirect',
    title: '結果とエラーメッセージを、別々に保存する',
    kind: 'terminal',
    prompt: `
\`node report.ts\` を実行すると、売上の合計と、「おかしな値を飛ばしました」というメッセージが表示されます。

- 売上の合計（標準出力）だけを \`result.txt\` に保存する
- メッセージ（標準エラー出力）だけを \`errors.txt\` に保存する

\`report.ts\` は書き換えずに、コマンドの書き方だけで分けましょう。
`,
    initial: { 'report.ts': REPORT_TS },
    solution: `node report.ts                                # どちらも画面に出る
node report.ts > result.txt 2> errors.txt
cat result.txt
cat errors.txt`,
    terminal: {
      solve: 'node report.ts > result.txt 2> errors.txt',
      checks: [
        { label: 'result.txt に、売上の合計だけが入っている', test: (s) => read(s, 'result.txt') === '売上の合計：4400円' },
        { label: 'errors.txt に、メッセージだけが入っている', test: (s) => read(s, 'errors.txt') === 'おかしな値を飛ばしました：-50' },
        { label: 'report.ts が変わっていない', test: (s) => s.fs.read(`${PROJECTS}/report.ts`) === REPORT_TS },
      ],
    },
    hints: ['標準出力の行き先を変えるのは `>`、標準エラー出力の行き先を変えるのは `2>` です。', '`>` と `2>` は、1つのコマンドに両方付けられます。'],
  },
  {
    id: 'x25-chmod',
    title: 'スクリプトを実行できるようにする',
    kind: 'terminal',
    prompt: `
\`deploy.sh\` は、公開の準備をするスクリプトです。ところが \`./deploy.sh\` と打つと、\`permission denied\` と言われて動きません。

- \`ls -l\` で、\`deploy.sh\` の権限を確かめる
- 実行できるように権限を変える
- \`./deploy.sh\` で実行する
`,
    initial: { 'deploy.sh': '#!/bin/bash\necho "ファイルを dist にまとめています"\nmkdir -p dist\ncp index.html dist\necho "完了しました"\n', 'index.html': '<h1>こんにちは</h1>\n' },
    solution: `ls -l
chmod +x deploy.sh
ls -l              # -rwxr-xr-x に変わった
./deploy.sh`,
    terminal: {
      solve: 'chmod +x deploy.sh; ./deploy.sh',
      checks: [
        { label: 'deploy.sh に実行の権限がある', detail: 'ls -l の先頭に x が付いているかを確かめましょう', test: (s) => s.fs.execs.has(`${PROJECTS}/deploy.sh`) },
        { label: 'deploy.sh を実行して、dist/index.html ができている', test: (s) => s.fs.isFile(`${PROJECTS}/dist/index.html`) },
      ],
    },
    hints: ['権限を変えるのは `chmod` です。`+x` は「実行できる（execute）を足す」という意味です。'],
  },
  {
    id: 'x25-todo-command',
    title: 'ファイルに保存する ToDo コマンド',
    kind: 'app',
    advanced: true,
    libs: ['node'],
    prompt: `
TypeScript編の「演習：コンソール版ToDo管理」では、ToDo はプログラムを止めると消えてしまいました。ファイルに保存して、次に実行したときも残るコマンドを作ってみましょう。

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
      '完了にするときは、配列を直接書き換えず、`map` で新しい配列を作ってから保存します（TypeScript編の「値と参照」の章）。',
    ],
  },
];

export default exercises;
