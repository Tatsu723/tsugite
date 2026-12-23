/** 練習用ターミナルの本体。画面にも、node や tsc の動かし方にも依存しない（tools で受け取る） */
import type { Files } from '../content/types';
import { COMMANDS, NOT_SUPPORTED } from './commands';
import { HOME, PROJECTS, VirtualFs, dirname, normalizePath, type FsSnapshot } from './fs';
import { ShellSyntaxError, parseLine, type Pipeline, type RawCommand, type Word } from './parse';

export type Write = (text: string) => void;
export type NodeRequest = { fs: FsSnapshot; cwd: string; entry: string; args: string[]; signal: AbortSignal; out: Write; err: Write };
export type CompileResult = { js: Record<string, string>; diagnostics: { file: string; line: number; column: number; code: number; message: string }[] };

/** ブラウザ（browserTools.ts）と検証スクリプト（本物の Node.js と tsc）で差し替える部分 */
export type Tools = {
  runNode(req: NodeRequest): Promise<{ exitCode: number; fs: FsSnapshot }>;
  /** 絶対パス → 中身 の .ts を型チェックし、JavaScript に変換する */
  compile(files: Record<string, string>): Promise<CompileResult>;
};

export type Context = {
  shell: Shell;
  args: string[];
  /** パイプや < で渡された標準入力。なければ null */
  stdin: string | null;
  /** 標準出力が画面につながっているか（ls の並べ方が変わる） */
  tty: boolean;
  out: Write;
  err: Write;
  signal: AbortSignal;
};

export type ShellEvents = { clear?(): void; openEditor?(path: string): void };

export class Shell {
  cwd = PROJECTS;
  exitCode = 0;
  /** npm run の中では、node_modules/.bin のコマンド（tsc）を名前だけで呼べる */
  localBin = false;

  constructor(
    public fs: VirtualFs,
    public tools: Tools,
    public events: ShellEvents = {},
  ) {}

  /** 同じ状態の別のシェルを作る。採点で、学習者のファイルを変えずにコマンドを試すのに使う */
  clone(): Shell {
    const s = new Shell(VirtualFs.from(this.fs.snapshot()), this.tools);
    s.cwd = this.cwd;
    return s;
  }

  resolve(path: string): string {
    return normalizePath(path.startsWith('/') ? path : `${this.cwd}/${path}`);
  }
  /** プロンプトに出す場所。ホームフォルダは ~ と書く */
  promptPath(): string {
    return this.cwd === HOME || this.cwd.startsWith(`${HOME}/`) ? `~${this.cwd.slice(HOME.length)}` : this.cwd;
  }

  async run(line: string, out: Write, err: Write, signal: AbortSignal = new AbortController().signal): Promise<number> {
    let list: Pipeline[];
    try {
      list = parseLine(line);
    } catch (e) {
      if (!(e instanceof ShellSyntaxError)) throw e;
      err(`zsh: ${e.message}\n`);
      return (this.exitCode = 1);
    }
    for (const p of list) {
      if (signal.aborted) return (this.exitCode = 130);
      if ((p.when === 'success' && this.exitCode !== 0) || (p.when === 'failure' && this.exitCode === 0)) continue;
      this.exitCode = await this.runPipeline(p.commands, out, err, signal);
    }
    return this.exitCode;
  }

  /** 出力をまとめて受け取る（採点・検証用） */
  async capture(line: string, signal?: AbortSignal) {
    let stdout = '';
    let stderr = '';
    const exitCode = await this.run(line, (t) => (stdout += t), (t) => (stderr += t), signal);
    return { stdout, stderr, exitCode };
  }

  private async runPipeline(commands: RawCommand[], out: Write, err: Write, signal: AbortSignal): Promise<number> {
    let stdin: string | null = null;
    let code = 0;
    for (const [i, raw] of commands.entries()) {
      const last = i === commands.length - 1;
      let piped = '';
      let stdout: Write = last ? out : (t) => (piped += t);
      let stderr = err;
      let tty = last;
      let input = stdin;
      let failed = false;
      for (const r of raw.redirects) {
        if (r.mode === 'dup') {
          stderr = stdout;
          continue;
        }
        const name = this.expand(r.target).join(' ');
        const path = this.resolve(name);
        const fail = (why: string) => {
          err(`zsh: ${why}: ${name}\n`);
          failed = true;
        };
        if (path === '/dev/null') {
          if (r.fd === 0) input = '';
          else if (r.fd === 1) {
            stdout = () => {};
            tty = false;
          } else stderr = () => {};
        } else if (this.fs.isDir(path)) fail('is a directory');
        else if (r.mode === 'read') {
          const text = this.fs.read(path);
          if (text === undefined) fail('no such file or directory');
          else input = text;
        } else if (!this.fs.isDir(dirname(path))) fail('no such file or directory');
        else {
          if (r.mode === 'write' || !this.fs.isFile(path)) this.fs.files.set(path, '');
          const write: Write = (t) => void this.fs.files.set(path, (this.fs.read(path) ?? '') + t);
          if (r.fd === 1) {
            stdout = write;
            tty = false;
          } else stderr = write;
        }
        if (failed) break;
      }
      const args = raw.words.flatMap((w) => this.expand(w));
      if (failed) code = 1;
      else if (args.length) code = await this.exec(args, { stdin: input, tty, out: stdout, err: stderr, signal });
      else code = 0;
      stdin = piped;
    }
    return code;
  }

  async exec(args: string[], io: Omit<Context, 'shell' | 'args'>): Promise<number> {
    const [name, ...rest] = args;
    const command = Object.hasOwn(COMMANDS, name) ? COMMANDS[name] : undefined;
    if (command && (name !== 'tsc' || this.localBin)) return command({ ...io, shell: this, args: rest });
    if (NOT_SUPPORTED.includes(name)) {
      io.err(`${name}: この練習用ターミナルでは使えません。手元のターミナルで試してください\n`);
      return 127;
    }
    io.err(`zsh: command not found: ${name}\n`);
    return 127;
  }

  private expand(word: Word): string[] {
    let glob = false;
    const text = word
      .map((p, i) => {
        let t = p.text;
        if (p.vars) t = t.replace(/\$(\?|\w+)/g, (_, v: string) => (v === '?' ? String(this.exitCode) : v === 'HOME' ? HOME : v === 'PWD' ? this.cwd : ''));
        if (!p.quoted) {
          if (i === 0) t = t.replace(/^~(?=\/|$)/, HOME);
          if (t.includes('*')) glob = true;
        }
        return t;
      })
      .join('');
    if (!glob) return [text];
    // * は、1つのフォルダの中の名前にだけ使える（src/*.ts など）
    const cut = text.lastIndexOf('/') + 1;
    const pattern = new RegExp(`^${text.slice(cut).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
    const names = this.fs.list(this.resolve(text.slice(0, cut) || '.')).filter((n) => pattern.test(n) && (!n.startsWith('.') || text[cut] === '.'));
    return names.length ? names.map((n) => text.slice(0, cut) + n) : [text];
  }

  /** Tab キーの補完。入力全体を、補ったあとの文字列と候補にして返す */
  complete(line: string): { line: string; candidates: string[] } {
    const m = /(?:^|[\s|;&<>])([^\s|;&<>]*)$/.exec(line);
    const word = m?.[1] ?? '';
    const head = line.slice(0, line.length - word.length);
    const isCommand = /(^|[|;&])\s*$/.test(head) && !word.includes('/');
    let names: string[];
    let prefix = '';
    let typed = word;
    if (isCommand) names = Object.keys(COMMANDS).filter((c) => c !== 'tsc');
    else {
      prefix = word.slice(0, word.lastIndexOf('/') + 1);
      typed = word.slice(prefix.length);
      const dir = this.resolve(prefix.replace(/^~(?=\/)/, HOME) || '.');
      names = this.fs.list(dir).map((n) => (this.fs.isDir(normalizePath(`${dir}/${n}`)) ? `${n}/` : n));
      if (!typed.startsWith('.')) names = names.filter((n) => !n.startsWith('.'));
    }
    const candidates = names.filter((n) => n.startsWith(typed)).sort();
    if (!candidates.length) return { line, candidates };
    let common = candidates[0];
    for (const c of candidates) while (!c.startsWith(common)) common = common.slice(0, -1);
    const done = candidates.length === 1 && !common.endsWith('/') ? ' ' : '';
    return { line: head + prefix + common + done, candidates };
  }

  /* ---------- 書きかけの状態の保存（進捗の「コード」と同じ場所に入れる） ---------- */

  toSaved(): Files {
    const dirs = [...this.fs.dirs].map((d) => [`${d}/`, ''] as const);
    return { '#cwd': this.cwd, ...Object.fromEntries([...dirs, ...this.fs.files]) };
  }
  restore(saved: Files) {
    const entries = Object.entries(saved).filter(([k]) => k.startsWith('/'));
    this.fs.load({
      files: entries.filter(([k]) => !k.endsWith('/')),
      dirs: ['/', ...entries.filter(([k]) => k.endsWith('/')).map(([k]) => normalizePath(k))],
    });
    this.cwd = this.fs.isDir(saved['#cwd']) ? saved['#cwd'] : PROJECTS;
  }
}
