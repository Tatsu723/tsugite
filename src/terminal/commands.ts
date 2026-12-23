/** 練習用ターミナルで使えるコマンド。メッセージは macOS の zsh での表示に近づけている */
import { HOME, basename, dirname, normalizePath, type FsSnapshot, type VirtualFs } from './fs';
import { curl } from './curl';
import { git } from './git';
import { npm, npx, tsc } from './npm';
import type { Context } from './shell';
import { sqlite3 } from './sqlite';

type CommandFn = (c: Context) => number | Promise<number>;

const NODE_VERSION = 'v24.11.0';

/** 教材に出てくるが、この練習用ターミナルでは動かせないコマンド */
export const NOT_SUPPORTED = [
  'ps', 'kill', 'top', 'tty', 'sudo', 'ssh', 'open', 'man', 'source',
  'wrangler', 'cargo', 'rustc', 'rustup', 'gcc', 'objdump', 'nm', 'ldd', 'nslookup', 'xxd', 'brew', 'python3', 'agy', 'gh',
];

/** -la のような1文字のオプションと、それ以外の引数に分ける。知らないオプションがあれば null */
function options(c: Context, name: string, allowed: string): { flags: Set<string>; rest: string[] } | null {
  const flags = new Set<string>();
  const rest: string[] = [];
  let end = false;
  for (const a of c.args) {
    if (!end && a === '--') end = true;
    else if (!end && /^-./.test(a)) {
      for (const f of a.slice(1)) {
        if (!allowed.includes(f)) {
          c.err(`${name}: ${a} には、この練習用ターミナルでは対応していません\n`);
          return null;
        }
        flags.add(f);
      }
    } else rest.push(a);
  }
  return { flags, rest };
}

/** ファイル名があればその中身、なければ標準入力を読む */
function inputs(c: Context, name: string, paths: string[]): { texts: { path: string; text: string }[]; code: number } {
  if (!paths.length) {
    if (c.stdin !== null) return { texts: [{ path: '', text: c.stdin }], code: 0 };
    c.err(`${name}: 読み込むファイルを指定してください（キーボードからの入力には対応していません）\n`);
    return { texts: [], code: 1 };
  }
  let code = 0;
  const texts: { path: string; text: string }[] = [];
  for (const path of paths) {
    const abs = c.shell.resolve(path);
    const text = c.shell.fs.read(abs);
    if (text !== undefined && !path.endsWith('/')) texts.push({ path, text });
    else {
      c.err(`${name}: ${path}: ${c.shell.fs.isDir(abs) ? 'Is a directory' : 'No such file or directory'}\n`);
      code = 1;
    }
  }
  return { texts, code };
}

const linesOf = (text: string) => (text === '' ? [] : text.replace(/\n$/, '').split('\n'));

function ls(c: Context): number {
  const opt = options(c, 'ls', 'al1AF');
  if (!opt) return 1;
  const { fs } = c.shell;
  const show = (dir: string, names: string[]) => {
    if (opt.flags.has('l')) {
      for (const n of names) {
        const p = normalizePath(`${dir}/${n}`);
        const size = new TextEncoder().encode(fs.read(p) ?? '').length;
        const mode = fs.isDir(p) ? 'drwxr-xr-x' : fs.execs.has(p) ? '-rwxr-xr-x' : '-rw-r--r--';
        c.out(`${mode}  1 sato  staff  ${String(size).padStart(5)}  ${n}\n`);
      }
    } else if (names.length) c.out(c.tty && !opt.flags.has('1') ? `${names.join('  ')}\n` : names.map((n) => `${n}\n`).join(''));
  };
  let code = 0;
  const targets = opt.rest.length ? opt.rest : ['.'];
  const dirs: string[] = [];
  const files: string[] = [];
  for (const t of targets) {
    const p = c.shell.resolve(t);
    if (fs.isDir(p)) dirs.push(t);
    else if (fs.isFile(p)) files.push(t);
    else {
      c.err(`ls: ${t}: No such file or directory\n`);
      code = 1;
    }
  }
  show(c.shell.cwd, files);
  dirs.forEach((t, i) => {
    const p = c.shell.resolve(t);
    if (targets.length > 1) c.out(`${i || files.length ? '\n' : ''}${t}:\n`);
    const names = fs.list(p).filter((n) => opt.flags.has('a') || opt.flags.has('A') || !n.startsWith('.'));
    show(p, opt.flags.has('a') ? ['.', '..', ...names] : names);
  });
  return code;
}

function cd(c: Context): number {
  const target = c.args[0] ?? HOME;
  const p = c.shell.resolve(target);
  if (!c.shell.fs.isDir(p)) {
    c.err(`cd: ${c.shell.fs.isFile(p) ? 'not a directory' : 'no such file or directory'}: ${target}\n`);
    return 1;
  }
  c.shell.cwd = p;
  return 0;
}

function mkdir(c: Context): number {
  const opt = options(c, 'mkdir', 'p');
  if (!opt) return 1;
  if (!opt.rest.length) return usage(c, 'mkdir フォルダ名');
  let code = 0;
  for (const t of opt.rest) {
    const p = c.shell.resolve(t);
    const { fs } = c.shell;
    if (opt.flags.has('p') && !fs.isFile(p)) {
      fs.mkdirp(p);
      continue;
    }
    const why = fs.exists(p) ? 'File exists' : !fs.isDir(dirname(p)) ? 'No such file or directory' : null;
    if (why) {
      c.err(`mkdir: ${t}: ${why}\n`);
      code = 1;
    } else fs.dirs.add(p);
  }
  return code;
}

function touch(c: Context): number {
  if (!c.args.length) return usage(c, 'touch ファイル名');
  let code = 0;
  for (const t of c.args) {
    const p = c.shell.resolve(t);
    if (c.shell.fs.exists(p)) continue;
    if (!c.shell.fs.isDir(dirname(p))) {
      c.err(`touch: ${t}: No such file or directory\n`);
      code = 1;
    } else c.shell.fs.files.set(p, '');
  }
  return code;
}

function rm(c: Context): number {
  const opt = options(c, 'rm', 'rRf');
  if (!opt) return 1;
  if (!opt.rest.length) return opt.flags.has('f') ? 0 : usage(c, 'rm ファイル名');
  let code = 0;
  for (const t of opt.rest) {
    const p = c.shell.resolve(t);
    const { fs } = c.shell;
    let why: string | null = null;
    if (!fs.exists(p)) {
      if (opt.flags.has('f')) continue;
      why = 'No such file or directory';
    } else if (fs.isDir(p) && !opt.flags.has('r') && !opt.flags.has('R')) why = 'is a directory';
    else if (`${c.shell.cwd}/`.startsWith(p === '/' ? '/' : `${p}/`)) why = '今いるフォルダや、その上のフォルダは削除できません';
    if (why) {
      c.err(`rm: ${t}: ${why}\n`);
      code = 1;
    } else fs.remove(p);
  }
  return code;
}

function rmdir(c: Context): number {
  let code = 0;
  for (const t of c.args) {
    const p = c.shell.resolve(t);
    const { fs } = c.shell;
    const why = !fs.exists(p) ? 'No such file or directory' : !fs.isDir(p) ? 'Not a directory' : fs.under(p).length > 1 ? 'Directory not empty' : p === c.shell.cwd ? 'Invalid argument' : null;
    if (why) {
      c.err(`rmdir: ${t}: ${why}\n`);
      code = 1;
    } else fs.dirs.delete(p);
  }
  return code;
}

/** cp と mv。最後の引数が既にあるフォルダなら、その中に入れる */
const transfer =
  (name: 'cp' | 'mv'): CommandFn =>
  (c) => {
    const opt = options(c, name, name === 'cp' ? 'rR' : 'f');
    if (!opt) return 1;
    if (opt.rest.length < 2) return usage(c, `${name} 元の場所 新しい場所`);
    const { fs } = c.shell;
    const sources = opt.rest.slice(0, -1);
    const destArg = opt.rest.at(-1)!;
    const dest = c.shell.resolve(destArg);
    const intoDir = fs.isDir(dest);
    if (sources.length > 1 && !intoDir) {
      c.err(`${name}: ${destArg} is not a directory\n`);
      return 1;
    }
    let code = 0;
    for (const s of sources) {
      const from = c.shell.resolve(s);
      const to = intoDir ? normalizePath(`${dest}/${basename(from)}`) : dest;
      const why = !fs.exists(from)
        ? `${s}: No such file or directory`
        : !fs.isDir(dirname(to))
          ? `${destArg}: No such file or directory`
          : from === to
            ? `${s} and ${destArg} are identical`
            : fs.isDir(from) && name === 'cp' && !opt.flags.size
              ? `${s} is a directory (not copied).`
              : `${to}/`.startsWith(`${from}/`) || (name === 'mv' && `${c.shell.cwd}/`.startsWith(`${from}/`))
                ? `${s}: Invalid argument`
                : fs.isDir(from) && fs.isFile(to)
                  ? `${destArg}: Not a directory`
                  : fs.isFile(from) && fs.isDir(to)
                    ? `${to}: Is a directory`
                    : null;
      if (why) {
        c.err(`${name}: ${why}\n`);
        code = 1;
        continue;
      }
      fs.copy(from, to);
      if (name === 'mv') fs.remove(from);
    }
    return code;
  };

function cat(c: Context): number {
  const { texts, code } = inputs(c, 'cat', c.args);
  texts.forEach((t) => c.out(t.text));
  return code;
}

function echo(c: Context): number {
  const noNewline = c.args[0] === '-n';
  c.out((noNewline ? c.args.slice(1) : c.args).join(' ') + (noNewline ? '' : '\n'));
  return 0;
}

function grep(c: Context): number {
  const opt = options(c, 'grep', 'invc');
  if (!opt) return 2;
  const [pattern, ...paths] = opt.rest;
  if (pattern === undefined) return usage(c, 'grep 探す言葉 ファイル名');
  let re: RegExp;
  try {
    re = new RegExp(pattern, opt.flags.has('i') ? 'i' : '');
  } catch {
    c.err(`grep: 探す言葉の書き方がおかしいようです: ${pattern}\n`);
    return 2;
  }
  const { texts, code } = inputs(c, 'grep', paths);
  let hits = 0;
  for (const { path, text } of texts) {
    const prefix = paths.length > 1 ? `${path}:` : '';
    let n = 0;
    linesOf(text).forEach((l, i) => {
      if (re.test(l) === opt.flags.has('v')) return;
      n++;
      if (!opt.flags.has('c')) c.out(`${prefix}${opt.flags.has('n') ? `${i + 1}:` : ''}${l}\n`);
    });
    if (opt.flags.has('c')) c.out(`${prefix}${n}\n`);
    hits += n;
  }
  return code ? 2 : hits ? 0 : 1;
}

function wc(c: Context): number {
  const opt = options(c, 'wc', 'lwcm');
  if (!opt) return 1;
  const { texts, code } = inputs(c, 'wc', opt.rest);
  const kinds = opt.flags.size ? [...'lwcm'].filter((f) => opt.flags.has(f)) : ['l', 'w', 'c'];
  for (const { path, text } of texts) {
    const n: Record<string, number> = {
      l: text.split('\n').length - 1,
      w: text.split(/\s+/).filter(Boolean).length,
      c: new TextEncoder().encode(text).length,
      m: [...text].length,
    };
    c.out(`${kinds.map((k) => String(n[k]).padStart(8)).join('')}${path && ` ${path}`}\n`);
  }
  return code;
}

const slice =
  (name: 'head' | 'tail'): CommandFn =>
  (c) => {
    let n = 10;
    const paths: string[] = [];
    for (let i = 0; i < c.args.length; i++) {
      const m = /^-n?(\d+)$/.exec(c.args[i]);
      if (m) n = Number(m[1]);
      else if (c.args[i] === '-n') n = Number(c.args[++i]);
      else paths.push(c.args[i]);
    }
    if (!Number.isInteger(n)) return usage(c, `${name} -n 行数 ファイル名`);
    const { texts, code } = inputs(c, name, paths);
    for (const { text } of texts) {
      const lines = linesOf(text);
      const part = name === 'head' ? lines.slice(0, n) : lines.slice(Math.max(0, lines.length - n));
      c.out(part.map((l) => `${l}\n`).join(''));
    }
    return code;
  };

function sort(c: Context): number {
  const opt = options(c, 'sort', 'rnu');
  if (!opt) return 2;
  const { texts, code } = inputs(c, 'sort', opt.rest);
  let lines = texts.flatMap((t) => linesOf(t.text));
  lines.sort((a, b) => (opt.flags.has('n') ? (parseFloat(a) || 0) - (parseFloat(b) || 0) : 0) || (a < b ? -1 : a > b ? 1 : 0));
  if (opt.flags.has('u')) lines = [...new Set(lines)];
  if (opt.flags.has('r')) lines.reverse();
  c.out(lines.map((l) => `${l}\n`).join(''));
  return code;
}

function uniq(c: Context): number {
  const { texts, code } = inputs(c, 'uniq', c.args);
  for (const { text } of texts) c.out(linesOf(text).filter((l, i, all) => l !== all[i - 1]).map((l) => `${l}\n`).join(''));
  return code;
}

function code(c: Context): number {
  const target = c.args[0];
  if (!target) return usage(c, 'code ファイル名');
  const p = c.shell.resolve(target);
  if (c.shell.fs.isDir(p)) {
    c.err('code: この練習用ターミナルでは、フォルダではなくファイルを1つ指定してください\n');
    return 1;
  }
  if (!c.shell.fs.isDir(dirname(p))) {
    c.err(`code: ${target}: No such file or directory\n`);
    return 1;
  }
  c.shell.events.openEditor?.(p);
  return 0;
}

async function node(c: Context): Promise<number> {
  const [file, ...args] = c.args;
  if (file === '-v' || file === '--version') {
    c.out(`${NODE_VERSION}\n`);
    return 0;
  }
  if (!file || file.startsWith('-')) {
    c.err('node: この練習用ターミナルでは「node ファイル名」の形で使ってください\n');
    return 9;
  }
  const entry = c.shell.resolve(file);
  if (!c.shell.fs.isFile(entry)) {
    c.err(`Error: Cannot find module '${entry}'\n\nNode.js ${NODE_VERSION}\n`);
    return 1;
  }
  const { fs, cwd } = c.shell;
  const before = fs.snapshot();
  const r = await c.shell.tools.runNode({ fs: before, cwd, entry, args, env: c.shell.env, stdin: c.stdin, readLine: c.shell.events.readLine, signal: c.signal, out: c.out, err: c.err });
  mergeResult(fs, before, r.fs);
  return r.exitCode;
}

/** プログラムが変えたファイルだけを取り込む（> の書き込み先のように、実行中にシェルが書いたファイルは残す） */
function mergeResult(fs: VirtualFs, before: FsSnapshot, after: FsSnapshot) {
  const old = new Map(before.files);
  const now = new Map(after.files);
  for (const [p, text] of now) if (old.get(p) !== text) fs.files.set(p, text);
  for (const p of old.keys()) if (!now.has(p)) fs.files.delete(p);
  after.dirs.forEach((d) => fs.dirs.add(d));
}

/** コマンドの本体が置かれている場所。シェルに組み込みのものは載せない */
function which(c: Context): number {
  let code = 0;
  for (const n of c.args) {
    const local = ['node', 'npm', 'npx', 'code'];
    if (['cd', 'echo', 'pwd', 'exit', 'export', 'true', 'false', 'which'].includes(n)) c.out(`${n}: shell built-in command\n`);
    else if (local.includes(n)) c.out(`/usr/local/bin/${n}\n`);
    else if (Object.hasOwn(COMMANDS, n) && !['tsc', 'help'].includes(n)) c.out(`${['ls', 'cat', 'mkdir', 'rm', 'rmdir', 'cp', 'mv', 'chmod', 'bash', 'sh'].includes(n) ? '/bin' : '/usr/bin'}/${n}\n`);
    else {
      c.out(`${n} not found\n`);
      code = 1;
    }
  }
  return code;
}

function chmod(c: Context): number {
  const [mode, ...paths] = c.args;
  if (!mode || !paths.length) return usage(c, 'chmod +x ファイル名');
  const symbolic = /^[ugoa]*([+-])x$/.exec(mode);
  const on = symbolic ? symbolic[1] === '+' : mode === '755' ? true : mode === '644' ? false : null;
  if (on === null) {
    c.err(`chmod: この練習用ターミナルで使えるのは +x・-x・755・644 です: ${mode}\n`);
    return 1;
  }
  let code = 0;
  for (const t of paths) {
    const p = c.shell.resolve(t);
    if (!c.shell.fs.exists(p)) {
      c.err(`chmod: ${t}: No such file or directory\n`);
      code = 1;
    } else if (c.shell.fs.isFile(p)) c.shell.fs.execs[on ? 'add' : 'delete'](p);
  }
  return code;
}

function exportEnv(c: Context): number {
  for (const a of c.args) {
    const cut = a.indexOf('=');
    if (cut > 0) c.shell.env = { ...c.shell.env, [a.slice(0, cut)]: a.slice(cut + 1) };
  }
  if (!c.args.length) return env(c);
  return 0;
}
function env(c: Context): number {
  c.out(Object.entries(c.shell.env).map(([k, v]) => `${k}=${v}\n`).join(''));
  return 0;
}

/** bash deploy.sh のように、スクリプトを渡して動かす（実行の権限はいらない） */
function bash(c: Context): number | Promise<number> {
  if (!c.args[0]) return usage(c, 'bash ファイル名');
  const text = c.shell.fs.read(c.shell.resolve(c.args[0]));
  if (text === undefined) {
    c.err(`bash: ${c.args[0]}: No such file or directory\n`);
    return 127;
  }
  return c.shell.runScript(text, c);
}

const HELP = `この練習用ターミナルで使えるコマンド：
  場所と一覧    pwd  ls  cd
  作る・消す    mkdir  touch  cp  mv  rm  rmdir
  中身を見る    cat  head  tail  grep  wc  sort  uniq  echo
  書き換える    code ファイル名（下にエディタが開きます）
  Node.js      node  npm  npx tsc
  Git          git（使えるものは git help で見られます）
  データと通信  sqlite3  curl（このターミナルの中のサーバーだけ）
  権限と環境    chmod +x  ./スクリプト  bash  env  export  which
  そのほか      clear  help
ファイルはブラウザの中だけにあるので、消してもパソコンのファイルには影響しません。
`;

function usage(c: Context, text: string): number {
  c.err(`使い方：${text}\n`);
  return 1;
}

export const COMMANDS: Record<string, CommandFn> = {
  pwd: (c) => (c.out(`${c.shell.cwd}\n`), 0),
  ls, cd, mkdir, touch, rm, rmdir, cat, echo, grep, wc, sort, uniq, code, node, npm, npx, tsc, git, curl, sqlite3, which, chmod, env, bash,
  sh: bash,
  export: exportEnv,
  cp: transfer('cp'),
  mv: transfer('mv'),
  head: slice('head'),
  tail: slice('tail'),
  exit: (c) => Number(c.args[0] ?? 0) || 0,
  true: () => 0,
  false: () => 1,
  clear: (c) => (c.shell.events.clear?.(), 0),
  help: (c) => (c.out(HELP), 0),
};
