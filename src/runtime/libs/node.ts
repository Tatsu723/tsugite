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
  env?: Record<string, string>;
  /** 標準入力の中身。null なら readLine でキーボードから読む */
  stdin?: string | null;
  readLine?: () => Promise<string | null>;
};

/** Node.js の読み取りストリームのうち、for await と on('data') で読む部分だけのまね */
class Readable {
  private listeners: Record<string, ((v?: unknown) => void)[]> = {};
  private started = false;
  isTTY: boolean;
  constructor(
    private source: () => AsyncGenerator<string>,
    private track: (n: 1 | -1) => void,
    isTTY = false,
  ) {
    this.isTTY = isTTY;
  }
  async *[Symbol.asyncIterator]() {
    yield* this.source();
  }
  setEncoding() {
    return this;
  }
  on(name: string, fn: (v?: unknown) => void) {
    (this.listeners[name] ??= []).push(fn);
    if ((name === 'data' || name === 'end') && !this.started) {
      this.started = true;
      this.track(1);
      void this.pump().finally(() => this.track(-1));
    }
    return this;
  }
  once = this.on;
  resume = () => this;
  pause = () => this;
  private emit = (name: string, v?: unknown) => this.listeners[name]?.forEach((f) => f(v));
  private async pump() {
    await null; // on をすべて登録し終わってから流し始める
    try {
      for await (const chunk of this) this.emit('data', chunk);
      this.emit('end');
      this.emit('close');
    } catch (e) {
      if (!this.listeners.error) throw e;
      this.emit('error', e);
    }
  }
}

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
    readdir: async (p: PathLike, o?: { withFileTypes?: boolean }) => {
      const dir = abs(p);
      if (!dirs.has(dir)) throw files.has(dir) ? fail('ENOTDIR', 'not a directory', 'scandir', dir) : enoent('scandir', dir);
      const names = [...files.keys(), ...dirs].filter((x) => x !== '/' && dirname(x) === dir).map((x) => basename(x)).sort();
      if (!o?.withFileTypes) return names;
      return names.map((name) => {
        const isDir = dirs.has(normalize(`${dir}/${name}`));
        return { name, parentPath: dir, isFile: () => !isDir, isDirectory: () => isDir };
      });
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
    mkdir: async (p: PathLike, o?: { recursive?: boolean }) => {
      const path = abs(p);
      if (!o?.recursive) {
        if (dirs.has(path) || files.has(path)) throw fail('EEXIST', 'file already exists', 'mkdir', path);
        if (!dirs.has(dirname(path))) throw enoent('mkdir', path);
      }
      for (let d = path; !dirs.has(d); d = dirname(d)) dirs.add(d);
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

  let active = 0;
  const track = (n: 1 | -1) => void (active += n);
  const stdin = new Readable(
    async function* () {
      if (typeof options.stdin === 'string') {
        if (options.stdin) yield options.stdin;
        return;
      }
      for (let l = await options.readLine?.(); typeof l === 'string'; l = await options.readLine?.()) yield `${l}\n`;
    },
    track,
    typeof options.stdin !== 'string',
  );
  const createReadStream = (p: PathLike) =>
    new Readable(async function* () {
      yield get(p);
    }, track);
  /** 書いた分から、模擬のファイルに足していく。flags が 'a' でなければ、開いたときに中身を空にする */
  const createWriteStream = (p: PathLike, opt?: unknown) => {
    const append = typeof opt === 'object' && opt !== null && (opt as { flags?: string }).flags === 'a';
    writeFileSync(p, '', append ? { flag: 'a' } : undefined);
    const write = (d: Data) => (appendFileSync(p, d), true);
    return { write, end: (d?: Data) => void (d !== undefined && write(d)) };
  };
  const text = async (stream: AsyncIterable<unknown>) => {
    let s = '';
    for await (const chunk of stream) s += String(chunk);
    return s;
  };

  /** node:readline。ストリームを1行ずつに分ける */
  function createInterface({ input }: { input: AsyncIterable<unknown> }) {
    const it = input[Symbol.asyncIterator]();
    let rest = '';
    let ended = false;
    let closed = false;
    const next = async (): Promise<string | null> => {
      while (!closed) {
        const cut = rest.indexOf('\n');
        if (cut !== -1 || (ended && rest)) {
          const line = cut === -1 ? rest : rest.slice(0, cut);
          rest = cut === -1 ? '' : rest.slice(cut + 1);
          return line.replace(/\r$/, '');
        }
        if (ended) return null;
        const r = await it.next();
        if (r.done) ended = true;
        else rest += String(r.value);
      }
      return null;
    };
    const listeners: Record<string, ((v?: string) => void)[]> = {};
    const rl = {
      async *[Symbol.asyncIterator]() {
        for (let l = await next(); l !== null; l = await next()) yield l;
      },
      async question(query: string, callback?: (answer: string) => void) {
        process.stdout.write(query);
        track(1);
        const line = await next();
        track(-1);
        // 入力が終わっていたら、本物と同じく答えは返ってこない
        if (line === null) return new Promise<string>(() => {});
        callback?.(line);
        return line;
      },
      on(name: string, fn: (v?: string) => void) {
        const first = !listeners.line && name === 'line';
        (listeners[name] ??= []).push(fn);
        if (first) {
          track(1);
          void (async () => {
            await null;
            for await (const l of rl) listeners.line.forEach((f) => f(l));
            listeners.close?.forEach((f) => f());
          })().finally(() => track(-1));
        }
        return rl;
      },
      close() {
        closed = true;
      },
    };
    return rl;
  }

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
    env: { ...options.env } as Record<string, string | undefined>,
    stdin,
    platform: 'linux',
    stdout: { write: (t: string) => (options.write ? options.write(1, t) : (stdout += t), true), end: () => {} },
    stderr: { write: (t: string) => (options.write ? options.write(2, t) : (stderr += t), true), end: () => {} },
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
    /** 標準入力などを読んでいる途中か */
    reading: () => active > 0,
    modules: {
      'node:fs/promises': promises,
      'node:fs': { readFileSync, writeFileSync, appendFileSync, existsSync, createReadStream, createWriteStream, promises },
      'node:readline': { createInterface },
      'node:readline/promises': { createInterface },
      'node:stream': {}, // 型だけを import する
      'node:stream/consumers': { text, json: async (s: AsyncIterable<unknown>) => JSON.parse(await text(s)) as unknown },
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
