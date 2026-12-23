/**
 * sqlite3 コマンド。本物の SQLite（WebAssembly 版の sql.js）で動かす。
 * データベースのファイルには、テーブルとデータを作り直す SQL を書いておく（小さく、進捗といっしょに保存できる）。
 */
import type { Database, QueryExecResult, SqlValue } from 'sql.js';
import { dirname } from './fs';
import type { Context } from './shell';

const HEADER = '-- 練習用ターミナルの SQLite データベース（sqlite3 コマンドで開きます）\n';

const quote = (s: string) => `"${s.replace(/"/g, '""')}"`;
function literal(v: SqlValue): string {
  if (v === null) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
  return `X'${[...v].map((b) => b.toString(16).padStart(2, '0')).join('')}'`;
}

export function dump(db: Database): string {
  const rows = (sql: string) => db.exec(sql)[0]?.values ?? [];
  const items = rows("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid") as [string, string, string][];
  let text = HEADER;
  for (const [type, name, sql] of items) {
    text += `${sql};\n`;
    if (type === 'table') for (const r of rows(`SELECT * FROM ${quote(name)}`)) text += `INSERT INTO ${quote(name)} VALUES(${r.map(literal).join(',')});\n`;
  }
  // AUTOINCREMENT の続きの番号
  if (rows("SELECT 1 FROM sqlite_master WHERE name = 'sqlite_sequence'").length) {
    text += 'DELETE FROM sqlite_sequence;\n';
    for (const r of rows('SELECT name, seq FROM sqlite_sequence')) text += `INSERT INTO sqlite_sequence VALUES(${r.map(literal).join(',')});\n`;
  }
  return text;
}

/** セミコロンまで書き終わった SQL か（文字列とコメントの中の ; は数えない） */
function isComplete(sql: string): boolean {
  const bare = sql.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"|--.*|\/\*[\s\S]*?\*\//g, ' ');
  return !/['"]|\/\*/.test(bare) && /;\s*$/.test(bare);
}

type Mode = 'list' | 'column' | 'box';

export async function sqlite3(c: Context): Promise<number> {
  const flags = c.args.filter((a) => a.startsWith('-'));
  const [file, ...commands] = c.args.filter((a) => !a.startsWith('-'));
  const { fs } = c.shell;
  const path = file && file !== ':memory:' ? c.shell.resolve(file) : null;
  if (path && (fs.isDir(path) || !fs.isDir(dirname(path)))) {
    c.err(`Error: unable to open database "${file}": unable to open database file\n`);
    return 1;
  }
  const SQL = await c.shell.tools.openSql();
  const db = new SQL.Database();
  let mode: Mode = flags.includes('-box') ? 'box' : flags.includes('-column') ? 'column' : 'list';
  let headers = mode !== 'list' || flags.includes('-header');
  let failed = false;

  const text = path ? (fs.read(path) ?? '') : '';
  if (text) {
    if (!text.startsWith(HEADER)) {
      c.err('Error: file is not a database\n');
      db.close();
      return 26;
    }
    db.exec(text);
  }
  const save = () => {
    const next = dump(db);
    if (path && (next !== HEADER || fs.isFile(path))) fs.files.set(path, next);
  };
  const error = (e: unknown) => {
    failed = true;
    c.err(`Error: ${e instanceof Error ? e.message : String(e)}\n`);
  };
  const run = (sql: string) => {
    try {
      for (const r of db.exec(sql)) c.out(table(r, mode, headers));
    } catch (e) {
      error(e);
    }
    // トランザクションの途中で保存すると、続きの COMMIT や ROLLBACK ができなくなる
    if (!inTransaction(db)) save();
  };
  /** . から始まる命令。終わるなら true */
  const dot = (line: string): boolean => {
    const [name, ...args] = line.replace(/\s+#.*$/, '').trim().split(/\s+/);
    const names = (type: string) => (db.exec(`SELECT name FROM sqlite_master WHERE type = '${type}' AND name NOT LIKE 'sqlite_%' ORDER BY name`)[0]?.values ?? []).map((r) => String(r[0]));
    if (name === '.quit' || name === '.exit' || name === '.q') return true;
    if (name === '.tables') {
      const list = names('table');
      if (list.length) c.out(`${list.join('  ')}\n`);
    } else if (name === '.schema') {
      const rows = db.exec("SELECT tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid")[0]?.values ?? [];
      for (const [t, sql] of rows) if (!args[0] || t === args[0]) c.out(`${String(sql)};\n`);
    } else if (name === '.headers' || name === '.header') headers = args[0] === 'on';
    else if (name === '.mode' && (args[0] === 'list' || args[0] === 'column' || args[0] === 'box')) {
      mode = args[0];
      headers = mode !== 'list' || headers;
    } else if (name === '.help') {
      c.out('.tables              テーブルの一覧\n.schema テーブル名   テーブルを作ったときの SQL\n.mode box            結果を罫線の表で表示する（column・list も選べる）\n.headers on          列の名前も表示する\n.quit                終了する\n');
    } else {
      failed = true;
      c.err(`Error: ${line.trim()} には、この練習用ターミナルでは対応していません。使えるものは .help で見られます\n`);
    }
    return false;
  };

  try {
    if (commands.length || c.stdin !== null) {
      const input = commands.length ? commands : [c.stdin!];
      for (const text of input) {
        let sql = '';
        for (const line of text.split('\n')) {
          if (!sql.trim() && line.startsWith('.')) {
            if (dot(line)) return failed ? 1 : 0;
          } else sql += `${line}\n`;
          if (isComplete(sql)) {
            run(sql);
            sql = '';
          }
        }
        if (sql.trim()) run(sql);
      }
      return failed ? 1 : 0;
    }
    if (!c.shell.events.readLine) return 0;
    c.out(`SQLite version ${String(db.exec('SELECT sqlite_version()')[0].values[0][0])}\nEnter ".help" for usage hints.\n`);
    if (!path) c.out('Connected to a transient in-memory database.\n');
    let sql = '';
    while (!c.signal.aborted) {
      const line = await c.shell.events.readLine(sql ? '   ...>' : 'sqlite>', c.signal);
      if (line === null) break;
      if (!sql && line.trim().startsWith('.')) {
        if (dot(line.trim())) break;
        continue;
      }
      if (!sql && !line.trim()) continue;
      sql += `${line}\n`;
      if (isComplete(sql)) {
        run(sql);
        sql = '';
      }
    }
    return 0;
  } finally {
    if (!inTransaction(db)) save();
    db.close();
  }
}

/** トランザクションの途中かどうか。途中なら BEGIN は失敗する */
function inTransaction(db: Database): boolean {
  try {
    db.exec('BEGIN');
    db.exec('ROLLBACK');
    return false;
  } catch {
    return true;
  }
}

/** 全角の文字は2文字分の幅で数える */
const width = (s: string) => [...s].reduce((n, ch) => n + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(ch) ? 2 : 1), 0);

function table({ columns, values }: QueryExecResult, mode: Mode, headers: boolean): string {
  const cell = (v: SqlValue) => (v === null ? '' : typeof v === 'object' ? new TextDecoder().decode(v) : String(v));
  const rows = values.map((r) => r.map(cell));
  if (mode === 'list') return [...(headers ? [columns] : []), ...rows].map((r) => `${r.join('|')}\n`).join('');
  const w = columns.map((h, i) => Math.max(width(h), ...rows.map((r) => width(r[i]))));
  const pad = (s: string, i: number) => s + ' '.repeat(w[i] - width(s));
  if (mode === 'column') {
    const line = (r: string[]) => `${r.map(pad).join('  ').trimEnd()}\n`;
    return (headers ? line(columns) + line(w.map((n) => '-'.repeat(n))) : '') + rows.map(line).join('');
  }
  const rule = (l: string, m: string, r: string) => `${l}${w.map((n) => '─'.repeat(n + 2)).join(m)}${r}\n`;
  const line = (r: string[]) => `│ ${r.map(pad).join(' │ ')} │\n`;
  return rule('┌', '┬', '┐') + line(columns) + rule('├', '┼', '┤') + rows.map(line).join('') + rule('└', '┴', '┘');
}
