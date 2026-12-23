import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'x34-text-stats',
    title: '行数と文字数を数える（Rust）',
    kind: 'function',
    language: 'rust',
    prompt: `
\`text_stats\` の中身を書きましょう。

- \`lines\`：行数。ただし、何も書いていない（空の）ときは \`0\` 行にする
- \`chars\`：文字数。「あいう」なら \`3\` になるようにする

Rust の文字列には、長さを調べる方法として \`text.len()\` と \`text.chars().count()\` があります。
\`"あいう"\` を渡したとき、それぞれいくつになると思いますか？ 予想してから、両方を試して比べてみましょう。
`,
    initial: { 'lib.rs': `use serde::Serialize;

#[derive(Serialize)]
struct TextStats {
    lines: usize,
    chars: usize,
}

#[tauri::command]
fn text_stats(text: &str) -> TextStats {
    // TODO：text の行数と文字数を数えて、TextStats を返す
}` },
    solution: { 'lib.rs': `use serde::Serialize;

#[derive(Serialize)]
struct TextStats {
    lines: usize,
    chars: usize,
}

#[tauri::command]
fn text_stats(text: &str) -> TextStats {
    TextStats {
        lines: if text.is_empty() { 0 } else { text.lines().count() },
        chars: text.chars().count(), // 日本語も1文字ずつ数える
    }
}` },
    harness: `fn __show(s: TextStats) -> String {
    format!("lines: {}, chars: {}", s.lines, s.chars)
}`,
    tests: [
      { expr: 'text_stats("")', expected: 'lines: 0, chars: 0' },
      { expr: 'text_stats("hello")', expected: 'lines: 1, chars: 5' },
      { expr: 'text_stats("あいう")', expected: 'lines: 1, chars: 3' },
      { expr: 'text_stats("牛乳\\n卵\\nパン")', expected: 'lines: 3, chars: 7' },
    ],
    hints: [
      '行ごとに分ける `text.lines()` に、数を数える `.count()` をつなげると、行数になります。',
      'Rust の `if` は式なので、`if 条件 { 0 } else { ... }` の結果をそのまま値として使えます。',
      '構造体は `TextStats { lines: ..., chars: ... }` の形で作ります。最後の式に `;` を付けなければ、それが関数の戻り値になります。',
    ],
  },
  {
    id: 'x34-permissions',
    title: '必要な機能だけを許可する',
    kind: 'config',
    prompt: `
このアプリが画面から使う機能は、「ファイルを開く・保存するダイアログを出す」「テキストファイルを読む」「テキストファイルに書く」「ウィンドウのタイトルを変える」の4つです。
次の候補から、**必要なものだけ**を選んで \`permissions\` に足しましょう。いらないものまで許可しないことが大切です。

- \`dialog:default\`：ファイルを開く・保存するダイアログ、確認のメッセージなどを出す
- \`fs:allow-read-text-file\`：テキストファイルを読む
- \`fs:allow-write-text-file\`：テキストファイルに書く
- \`fs:allow-remove\`：ファイルやフォルダを削除する
- \`fs:allow-read-dir\`：フォルダの中の一覧を読む
- \`core:window:allow-set-title\`：ウィンドウのタイトルを変える
- \`core:window:allow-close\`：ウィンドウを閉じる
`,
    initial: { 'default.json': `{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "メインウィンドウで使う機能",
  "windows": ["main"],
  "permissions": [
    "core:default"
  ]
}` },
    solution: { 'default.json': `{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "メインウィンドウで使う機能",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:window:allow-set-title",
    "dialog:default",
    "fs:allow-read-text-file",
    "fs:allow-write-text-file"
  ]
}` },
    harness: `
import config from "./default.json";

const needed = [
  "dialog:default",
  "fs:allow-read-text-file",
  "fs:allow-write-text-file",
  "core:window:allow-set-title",
];
const list = Array.isArray(config.permissions) ? config.permissions : [];
// 足りないものの名前を見せると答えになってしまうので、数だけを返す
const missing = () => needed.filter((p) => !list.includes(p)).length;
const extra = () => list.filter((p) => p !== "core:default" && !needed.includes(p));
`,
    tests: [
      { label: '必要なのに許可していない機能の数', expr: 'missing()', expected: '0' },
      { label: 'いらないのに許可している機能', expr: 'extra()', expected: '[]' },
      { label: 'もとの core:default が残っている', expr: 'list.includes("core:default")', expected: 'true' },
    ],
    hints: [
      '4つの機能それぞれに、候補のどれが当てはまるかを1つずつ考えてみましょう。',
      'JSON の配列は、要素と要素の間に `,` を書き、最後の要素のうしろには書きません。',
    ],
  },
  {
    id: 'x34-save',
    title: 'ファイルに保存する',
    kind: 'app',
    libs: ['react', 'tauri'],
    prompt: `
\`handleSave\` を書きましょう。\`handleOpen\` が手本になります。次のように動けば完成です。

- **保存**：一度開いた（または保存した）ファイルがあれば、そのファイルに上書きする。まだファイルがなければ、保存先を選ぶダイアログを出す
- **名前を付けて保存**（\`saveAs\` が \`true\`）：いつも保存先を選ぶダイアログを出す
- ダイアログでキャンセルされたら、何もしない
- 保存できたら、タイトルの「●」が消える。保存に失敗したら、画面にメッセージを出す

採点では、模擬の Tauri の上で、文字を入力して保存ボタンを押したときの動きを確かめます。
`,
    initial: { 'App.tsx': `// src/App.tsx
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import "./App.css";

type TextStats = { lines: number; chars: number };
const filters = [{ name: "テキスト", extensions: ["txt", "md"] }];

export default function App() {
  const [text, setText] = useState("");
  const [savedText, setSavedText] = useState(""); // 最後に保存（または読み込み）した内容
  const [path, setPath] = useState<string | null>(null);
  const [stats, setStats] = useState<TextStats>({ lines: 0, chars: 0 });
  const [message, setMessage] = useState("");

  const dirty = text !== savedText; // 保存していない変更があるか
  const fileName = path ? path.split(/[\\\\/]/).pop() : "無題";

  // 書くたびに Rust で数える
  useEffect(() => {
    invoke<TextStats>("text_stats", { text }).then(setStats);
  }, [text]);

  // ウィンドウのタイトルに、ファイル名と未保存の印を出す
  useEffect(() => {
    getCurrentWindow().setTitle(\`\${dirty ? "● " : ""}\${fileName} - Memo Pad\`);
  }, [dirty, fileName]);

  async function handleOpen() {
    const selected = await open({ multiple: false, filters });
    if (!selected) return; // キャンセルされた
    const content = await readTextFile(selected);
    setText(content);
    setSavedText(content);
    setPath(selected);
    setMessage(\`\${selected} を開きました\`);
  }

  async function handleSave(saveAs = false) {
    // TODO：保存する（saveAs が true のときは「名前を付けて保存」）
  }

  // Ctrl + S（macOS は ⌘ + S）で保存する
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave(e.shiftKey); // Shift も押していたら「名前を付けて保存」
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown); // 片付け
  });

  return (
    <main className="app">
      <div className="toolbar">
        <button onClick={handleOpen}>開く</button>
        <button onClick={() => handleSave()}>保存</button>
        <button onClick={() => handleSave(true)}>名前を付けて保存</button>
        <span className="message">{message}</span>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="ここにメモを書きます"
        aria-label="メモの本文"
      />
      <div className="status">
        {fileName}{dirty ? "（未保存）" : ""} ／ {stats.lines} 行 ／ {stats.chars} 文字
      </div>
    </main>
  );
}` },
    solution: { 'App.tsx': `// src/App.tsx
import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import "./App.css";

type TextStats = { lines: number; chars: number };
const filters = [{ name: "テキスト", extensions: ["txt", "md"] }];

export default function App() {
  const [text, setText] = useState("");
  const [savedText, setSavedText] = useState(""); // 最後に保存（または読み込み）した内容
  const [path, setPath] = useState<string | null>(null);
  const [stats, setStats] = useState<TextStats>({ lines: 0, chars: 0 });
  const [message, setMessage] = useState("");

  const dirty = text !== savedText; // 保存していない変更があるか
  const fileName = path ? path.split(/[\\\\/]/).pop() : "無題";

  // 書くたびに Rust で数える
  useEffect(() => {
    invoke<TextStats>("text_stats", { text }).then(setStats);
  }, [text]);

  // ウィンドウのタイトルに、ファイル名と未保存の印を出す
  useEffect(() => {
    getCurrentWindow().setTitle(\`\${dirty ? "● " : ""}\${fileName} - Memo Pad\`);
  }, [dirty, fileName]);

  async function handleOpen() {
    const selected = await open({ multiple: false, filters });
    if (!selected) return; // キャンセルされた
    const content = await readTextFile(selected);
    setText(content);
    setSavedText(content);
    setPath(selected);
    setMessage(\`\${selected} を開きました\`);
  }

  async function handleSave(saveAs = false) {
    let target = path;
    if (!target || saveAs) {
      target = await save({ filters, defaultPath: "memo.txt" });
      if (!target) return; // キャンセルされた
    }
    try {
      await writeTextFile(target, text);
      setPath(target);
      setSavedText(text); // 保存した内容と同じになるので「●」が消える
      setMessage("保存しました");
    } catch (e) {
      setMessage(\`保存できませんでした：\${String(e)}\`);
    }
  }

  // Ctrl + S（macOS は ⌘ + S）で保存する
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "s") {
        e.preventDefault();
        handleSave(e.shiftKey); // Shift も押していたら「名前を付けて保存」
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown); // 片付け
  });

  return (
    <main className="app">
      <div className="toolbar">
        <button onClick={handleOpen}>開く</button>
        <button onClick={() => handleSave()}>保存</button>
        <button onClick={() => handleSave(true)}>名前を付けて保存</button>
        <span className="message">{message}</span>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="ここにメモを書きます"
        aria-label="メモの本文"
      />
      <div className="status">
        {fileName}{dirty ? "（未保存）" : ""} ／ {stats.lines} 行 ／ {stats.chars} 文字
      </div>
    </main>
  );
}` },
    harness: `
import { createElement } from "react";
import { render } from "@test/react";
import { tauri } from "@test/tauri";
import App from "./App";

/** アプリを開いて「こんにちは」と入力する */
async function open(savePath) {
  tauri.reset();
  tauri.savePath = savePath;
  const screen = await render(createElement(App));
  await screen.type("こんにちは", "textarea");
  return screen;
}
const saved = () => Object.fromEntries(tauri.files);

async function firstSave() {
  const screen = await open("/memo.txt");
  await screen.click("保存");
  return { files: saved(), title: tauri.title };
}
async function overwrite() {
  const screen = await open("/memo.txt");
  await screen.click("保存");
  tauri.savePath = "/other.txt";
  await screen.type("さようなら", "textarea");
  await screen.click("保存");
  return { files: saved(), ダイアログの回数: tauri.saveDialogs };
}
async function saveAs() {
  const screen = await open("/memo.txt");
  await screen.click("保存");
  tauri.savePath = "/copy.txt";
  await screen.click("名前を付けて保存");
  return { files: saved(), title: tauri.title };
}
async function cancel() {
  const screen = await open(null);
  await screen.click("保存");
  return { files: saved(), title: tauri.title };
}
async function failed() {
  const screen = await open("/memo.txt");
  tauri.failWrite = true;
  await screen.click("保存");
  return { メッセージがある: screen.className("message") !== "", 未保存の印: tauri.title.startsWith("●") };
}
`,
    tests: [
      {
        label: '初めての保存：書き込まれたファイルと、ウィンドウのタイトル',
        expr: 'firstSave()',
        expected: '{ files: { "/memo.txt": "こんにちは" }, title: "memo.txt - Memo Pad" }',
      },
      {
        label: '2回目の保存：ダイアログを出さずに同じファイルへ上書きする',
        expr: 'overwrite()',
        expected: '{ files: { "/memo.txt": "さようなら" }, ダイアログの回数: 1 }',
      },
      {
        label: '名前を付けて保存：新しいファイルにも書き込む',
        expr: 'saveAs()',
        expected: '{ files: { "/memo.txt": "こんにちは", "/copy.txt": "こんにちは" }, title: "copy.txt - Memo Pad" }',
      },
      { label: 'キャンセルしたとき：何も書き込まない', expr: 'cancel()', expected: '{ files: {}, title: "● 無題 - Memo Pad" }' },
      { label: '書き込みに失敗したとき', expr: 'failed()', expected: '{ メッセージがある: true, 未保存の印: true }' },
    ],
    hints: [
      '保存先を選ぶダイアログは、`open` の代わりに dialog プラグインの `save({ filters, defaultPath: "memo.txt" })` です。選ばれたパス（`string`）か、キャンセルなら `null` が返ります。',
      '書き込みは fs プラグインの `writeTextFile(パス, 中身)` です。',
      '「●」は `text !== savedText` のときに付きます。保存できたら、何を更新すればよいでしょうか。',
      '書き込みは失敗することがあります。TypeScript編の「エラー処理」の章の `try` / `catch` で受け止めましょう。',
    ],
  },
];

export default exercises;
