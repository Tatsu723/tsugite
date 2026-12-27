/**
 * 本文の練習用ターミナルに、はじめから入れておくファイル。
 * CHAPTER_PROGRAMS は「入出力とファイル」の章（count-lines.ts だけは「OS」の章）の本文のコードと同じもの（npm run verify で、ずれていないかを確かめる）。
 */
import type { Files } from '../types';

export const CHAPTER_PROGRAMS: Files = {
  'count-lines.ts': `// count-lines.ts：標準入力の行数を数えて、標準出力に書く
import { text } from "node:stream/consumers";

const input = await text(process.stdin); // 標準入力を最後まで読む
const lines = input.split("\\n").filter((line) => line !== "");
console.log(lines.length);              // 結果は標準出力へ
console.error("数え終わりました");       // メッセージは標準エラー出力へ
`,
  'sum.ts': `// sum.ts：標準入力から数を読んで、合計を標準出力に書く
import { text } from "node:stream/consumers";

const input = await text(process.stdin); // 標準入力を最後まで読む（Promise<string>）
const words = input.split(/\\s+/).filter((w) => w !== "");
const numbers = words.map(Number);

const bad = words.filter((_, i) => Number.isNaN(numbers[i]));
if (bad.length > 0) {
  console.error(\`数ではない値があります：\${bad.join(", ")}\`); // 標準エラー出力
  process.exitCode = 1;                                      // 終了コードを「失敗」にする
} else {
  const total = numbers.reduce((sum, n) => sum + n, 0);
  console.log(total);                                        // 標準出力
}
`,
  'grep-lines.ts': `// grep-lines.ts：標準入力を1行ずつ読み、指定した言葉を含む行だけを書き出す
import { createInterface } from "node:readline";

const keyword = process.argv[2]; // node grep-lines.ts 404 の「404」
if (keyword === undefined) {
  console.error("使い方：node grep-lines.ts 探す言葉");
  process.exit(1);
}

const rl = createInterface({ input: process.stdin });
let count = 0;
for await (const line of rl) {
  if (line.includes(keyword)) {
    process.stdout.write(line + "\\n"); // console.log と同じく標準出力に書く
    count++;
  }
}
console.error(\`\${count} 行見つかりました\`);
`,
  'ask.ts': `// ask.ts：キーボードから入力してもらう
import { createInterface } from "node:readline/promises";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const name = await rl.question("名前を入力してください：");
const age = Number(await rl.question("年齢を入力してください："));
rl.close();

if (Number.isNaN(age)) {
  console.error("年齢は数で入力してください");
  process.exitCode = 1;
} else {
  console.log(\`\${name}さんは、10年後に \${age + 10} 歳です\`);
}
`,
  'files.ts': `// files.ts：ファイルとフォルダを読み書きする
import { mkdir, readFile, writeFile, appendFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const dir = join(import.meta.dirname, "data"); // このファイルと同じ場所の data フォルダ
await mkdir(dir, { recursive: true });         // なければ作る（あってもエラーにしない）

const file = join(dir, "diary.txt");
await writeFile(file, "12/16 晴れ\\n", "utf8");   // 書く（上書き）
await appendFile(file, "12/17 くもり\\n", "utf8"); // 最後に足す
const content = await readFile(file, "utf8");    // 読む（Promise<string>）
console.log(content);

for (const entry of await readdir(dir, { withFileTypes: true })) {
  const info = await stat(join(dir, entry.name));
  console.log(entry.isDirectory() ? "フォルダ" : "ファイル", entry.name, \`\${info.size} バイト\`);
}
`,
  'errors.ts': `// errors.ts：ファイルが見つからないときに、エラーを見分ける
import { readFile } from "node:fs/promises";

function isFsError(e: unknown): e is NodeJS.ErrnoException {
  return e instanceof Error && "code" in e;
}

async function readTextOrNull(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (e) {
    if (isFsError(e) && e.code === "ENOENT") return null; // ファイルがない
    throw e; // 権限がない（EACCES）など、ほかのエラーはそのまま投げ直す
  }
}

const text = await readTextOrNull("no-such-file.txt");
console.log(text ?? "ファイルがありませんでした");
`,
  'settings.ts': `// settings.ts：JSON の設定ファイルを読み、形を確かめてから使う
import { readFile } from "node:fs/promises";
import { z } from "zod";

const Settings = z.object({
  theme: z.enum(["light", "dark"]),
  fontSize: z.number().int().min(8).max(48),
});
type Settings = z.infer<typeof Settings>;

async function loadSettings(path: string): Promise<Settings> {
  const raw: unknown = JSON.parse(await readFile(path, "utf8")); // JSON.parse の結果は any なので unknown で受ける
  return Settings.parse(raw); // 形が違えばここでエラーになる
}

const settings = await loadSettings("settings.json");
console.log(\`テーマ：\${settings.theme}、文字の大きさ：\${settings.fontSize}\`);
`,
  'count-big.ts': `// count-big.ts：大きなファイルを、少しずつ読んで行数を数える
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

const path = process.argv[2];
if (path === undefined) {
  console.error("使い方：node count-big.ts ファイル名");
  process.exit(1);
}

const rl = createInterface({ input: createReadStream(path, "utf8") });
let lines = 0;
for await (const _line of rl) lines++;
console.log(\`\${lines} 行\`);
`,
  'number-lines.ts': `// number-lines.ts：行番号を付ける。入力元と出力先を引数で選べる
import { createReadStream, createWriteStream } from "node:fs";
import { createInterface } from "node:readline";
import type { Readable, Writable } from "node:stream";

const [inputPath, outputPath] = process.argv.slice(2);
// 引数があればファイル、なければ標準入出力を使う
const input: Readable = inputPath === undefined ? process.stdin : createReadStream(inputPath, "utf8");
const output: Writable = outputPath === undefined ? process.stdout : createWriteStream(outputPath, "utf8");

let count = 0;
for await (const line of createInterface({ input })) {
  count++;
  output.write(\`\${count}: \${line}\\n\`);
}
console.error(\`\${count} 行を処理しました\`);
`,
};

export const ACCESS_LOG = `203.0.113.5 GET /index.html 200 1520
203.0.113.8 GET /old-page.html 404 312
198.51.100.2 GET /images/logo.png 200 4040
203.0.113.5 GET /api/todos 200 87
198.51.100.7 GET /news/404-page-design 200 2210
203.0.113.8 GET /favicon.ico 404 312
198.51.100.2 POST /api/todos 201 65
203.0.113.9 GET /admin 404 312
`;

const pick = (...names: string[]): Files => Object.fromEntries(names.map((n) => [n, CHAPTER_PROGRAMS[n]]));

const MEMO = '牛乳を買う\nレポートを出す\n本を返す\n';

/** 結果は標準出力に、メッセージは標準エラー出力に書くプログラム */
export const REPORT_TS = `// report.ts：売上の合計を出す
const sales = [1200, 800, -50, 2400];

let total = 0;
for (const s of sales) {
  if (s < 0) {
    console.error(\`おかしな値を飛ばしました：\${s}\`); // 標準エラー出力
    continue;
  }
  total += s;
}
console.log(\`売上の合計：\${total}円\`); // 標準出力
`;

export const STREAM_FILES: Files = { ...pick('count-lines.ts'), 'report.ts': REPORT_TS, 'memo.txt': MEMO, 'access.log': ACCESS_LOG };

export const NODE_FILES: Files = {
  ...pick('sum.ts', 'grep-lines.ts', 'ask.ts', 'files.ts', 'errors.ts', 'settings.ts', 'count-big.ts', 'number-lines.ts'),
  'access.log': ACCESS_LOG,
  'settings.json': '{\n  "theme": "dark",\n  "fontSize": 16\n}\n',
  'package.json': '{\n  "name": "io-practice",\n  "type": "module"\n}\n',
};

const CONFIG = 'git config --global user.name "Sato Taro"; git config --global user.email "sato@example.com"';

/** 2つのコミットがあるリポジトリ */
export const GIT_HISTORY = `${CONFIG}
cd my-app
git init
git add README.md
git commit -m "最初のコミット"
git add .
git commit -m "合計金額を計算する関数を追加"`;

export const GIT_FILES: Files = {
  'my-app/README.md': '# 買い物アプリ\n',
  'my-app/src/total.ts': `export function total(prices: number[]): number {
  return prices.reduce((sum, p) => sum + p, 0);
}
`,
};
