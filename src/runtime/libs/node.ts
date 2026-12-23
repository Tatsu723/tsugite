/**
 * Node.js の演習のための、ごく小さな模擬環境。
 * ファイルはメモリの上だけにあり、process.exit は例外を投げて実行を止める。
 */
import { formatArgs } from '../format';

export const NODE_DIR = '/home/you/todo';
const HOME = '/home/you';

/** process.exit で実行を止めるための例外。未処理のまま届いてもエラーとしては扱わない */
export class ProcessExit extends Error {
  override name = 'ProcessExit';
}

type Data = string | Uint8Array;
type PathLike = string | URL;

function normalize(p: string): string {
  const out: string[] = [];
  for (const part of p.split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return '/' + out.join('/');
}

export type NodeOptions = {
  /** 今いるフォルダ */
  cwd?: string;
  files?: Map<string, string>;
  dirs?: Set<string>;
  /** 出力を、ためずにそのまま渡す先（練習用ターミナルで使う） */
  write?: (fd: 1 | 2, text: string) => void;
};

export function createNode(fresh: (name: string) => Promise<unknown>, options: NodeOptions = {}) {
  const cwd = options.cwd ?? HOME;
  const files = options.files ?? new Map<string, string>();
  const dirs = options.dirs ?? new Set(['/', '/home', HOME, NODE_DIR]);

  const abs = (p: PathLike) => {
    const s = p instanceof URL ? decodeURIComponent(p.pathname) : String(p);
    return normalize(s.startsWith('/') ? s : `${cwd}/${s}`);
  };
  const fail = (code: string, text: string, call: string, p: string) =>
    Object.assign(new Error(`${code}: ${text}, ${call} '${p}'`), { code, syscall: call, path: p });
  const enoent = (call: string, p: string) => fail('ENOENT', 'no such file or directory', call, p);
  const toText = (d: Data) => (typeof d === 'string' ? d : new TextDecoder().decode(d));
  const get = (p: PathLike, call = 'open') => {
    const text = files.get(abs(p));
    if (text === undefined) throw enoent(call, abs(p));
    return text;
  };

  const readFileSync = (p: PathLike, enc?: unknown) => {
    const text = get(p);
    if (enc) return text;
    const bytes = new TextEncoder().encode(text);
    return Object.assign(bytes, { toString: () => text });
  };
  const writeFileSync = (p: PathLike, data: Data, opt?: unknown) => {
    const path = abs(p);
    if (!dirs.has(dirname(path))) throw enoent('open', path);
    const flag = typeof opt === 'object' && opt ? (opt as { flag?: string }).flag : undefined;
    if (flag === 'wx' && files.has(path)) throw fail('EEXIST', 'file already exists', 'open', path);
    files.set(path, (flag === 'a' ? (files.get(path) ?? '') : '') + toText(data));
  };
  const appendFileSync = (p: PathLike, data: Data) => writeFileSync(p, data, { flag: 'a' });
  const existsSync = (p: PathLike) => files.has(abs(p)) || dirs.has(abs(p));

  const promises = {
    readFile: async (p: PathLike, enc?: unknown) => readFileSync(p, enc),
    writeFile: async (p: PathLike, d: Data, o?: unknown) => writeFileSync(p, d, o),
    appendFile: async (p: PathLike, d: Data) => appendFileSync(p, d),
    access: async (p: PathLike) => {
      if (!existsSync(p)) throw enoent('access', abs(p));
    },
    stat: async (p: PathLike) => {
      const isDir = dirs.has(abs(p));
      const text = isDir ? '' : get(p, 'stat');
      return { size: new TextEncoder().encode(text).length, mtime: new Date(), isFile: () => !isDir, isDirectory: () => isDir };
    },
    rename: async (a: PathLike, b: PathLike) => {
      const text = get(a, 'rename');
      files.delete(abs(a));
      files.set(abs(b), text);
    },
    unlink: async (p: PathLike) => {
      get(p, 'unlink');
      files.delete(abs(p));
    },
    rm: async (p: PathLike, o?: { force?: boolean }) => {
      if (!files.delete(abs(p)) && !o?.force) throw enoent('rm', abs(p));
    },
    mkdir: async (p: PathLike) => {
      dirs.add(abs(p));
    },
  };

  const dirname = (p: string) => p.replace(/\/[^/]*$/, '') || '/';
  const basename = (p: string, ext = '') => {
    const base = p.split('/').pop() ?? '';
    return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
  };
  const path = {
    join: (...parts: string[]) => {
      const joined = parts.join('/');
      return joined.startsWith('/') ? normalize(joined) : normalize(joined).slice(1) || '.';
    },
    resolve: (...parts: string[]) => normalize(parts.reduce((a, b) => (b.startsWith('/') ? b : `${a}/${b}`), cwd)),
    dirname,
    basename,
    extname: (p: string) => /\.[^./]*$/.exec(p)?.[0] ?? '',
  };

  let stdout = '';
  let stderr = '';
  const process = {
    argv: [] as string[],
    exitCode: undefined as number | string | null | undefined,
    exit(code?: number | string | null): never {
      if (code !== undefined && code !== null) process.exitCode = code;
      throw new ProcessExit('process.exit');
    },
    cwd: () => cwd,
    env: {} as Record<string, string | undefined>,
    platform: 'linux',
    stdout: { write: (t: string) => (options.write ? options.write(1, t) : (stdout += t), true) },
    stderr: { write: (t: string) => (options.write ? options.write(2, t) : (stderr += t), true) },
  };

  const wait = globalThis.setTimeout.bind(globalThis);

  /** `node <ファイル> <引数>` のように実行し、出力と終了コードを返す */
  async function run(sandboxConsole: Record<string, unknown>, file: string, ...args: string[]) {
    stdout = '';
    stderr = '';
    process.argv = ['/usr/bin/node', `${NODE_DIR}/${file}`, ...args];
    process.exitCode = undefined;
    const original = { ...sandboxConsole };
    const out = (...a: unknown[]) => void (stdout += formatArgs(a) + '\n');
    const err = (...a: unknown[]) => void (stderr += formatArgs(a) + '\n');
    Object.assign(sandboxConsole, { log: out, info: out, debug: out, table: out, warn: err, error: err });
    try {
      await fresh(file);
      // main() を await せずに呼んでいる書き方でも、終わるのを待つ
      await new Promise((r) => wait(r, 30));
    } catch (e) {
      if (!(e instanceof ProcessExit)) {
        stderr += `${e instanceof Error ? `${e.name}: ${e.message}` : String(e)}\n`;
        process.exitCode = 1;
      }
    } finally {
      Object.assign(sandboxConsole, original);
    }
    return { stdout: stdout.trimEnd(), stderr: stderr.trimEnd(), exitCode: Number(process.exitCode ?? 0) };
  }

  const reset = () => {
    files.clear();
  };

  return {
    process,
    modules: {
      'node:fs/promises': promises,
      'node:fs': { readFileSync, writeFileSync, appendFileSync, existsSync, promises },
      'node:path': { ...path, default: path },
      'node:url': { fileURLToPath: (u: PathLike) => decodeURIComponent(new URL(String(u)).pathname) },
      'node:process': { default: process },
      '@test/node': { run, reset, files },
    },
  };
}

/** import.meta.dirname などを、模擬のフォルダの場所に置きかえる */
export function replaceImportMeta(js: string, name: string, dir = NODE_DIR): string {
  return js
    .replace(/\bimport\.meta\.dirname\b/g, JSON.stringify(dir))
    .replace(/\bimport\.meta\.filename\b/g, JSON.stringify(`${dir}/${name}`))
    .replace(/\bimport\.meta\.url\b/g, JSON.stringify(`file://${dir}/${name}`));
}
