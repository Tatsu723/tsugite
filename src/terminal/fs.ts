import type { Files } from '../content/types';

/** 練習用ターミナルのホームフォルダ。本文の例（/Users/sato/projects）とそろえる */
export const HOME = '/Users/sato';
export const PROJECTS = `${HOME}/projects`;

/** execs は、実行してよいファイル（chmod +x したもの） */
export type FsSnapshot = { files: [string, string][]; dirs: string[]; execs?: string[] };

/** 「.」「..」をたどって、/ から始まるパスにそろえる */
export function normalizePath(path: string): string {
  const out: string[] = [];
  for (const part of path.split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return '/' + out.join('/');
}
export const dirname = (p: string) => p.replace(/\/[^/]*$/, '') || '/';
export const basename = (p: string) => p.split('/').pop() ?? '';

/** メモリの上だけにあるファイル置き場。パスはすべて絶対パスで渡す */
export class VirtualFs {
  files = new Map<string, string>();
  dirs = new Set<string>(['/', '/Users', HOME, PROJECTS]);
  execs = new Set<string>();

  static from(s: FsSnapshot): VirtualFs {
    const fs = new VirtualFs();
    fs.load(s);
    return fs;
  }
  /** 問題データの形（projects からの相対パス。最後が / ならフォルダ）から作る */
  static fromFiles(files: Files): VirtualFs {
    const fs = new VirtualFs();
    for (const [name, text] of Object.entries(files)) {
      const path = normalizePath(`${PROJECTS}/${name}`);
      if (name.endsWith('/')) fs.mkdirp(path);
      else {
        fs.mkdirp(dirname(path));
        fs.files.set(path, text);
      }
    }
    return fs;
  }

  snapshot(): FsSnapshot {
    return { files: [...this.files], dirs: [...this.dirs], execs: [...this.execs] };
  }
  load(s: FsSnapshot) {
    this.files = new Map(s.files);
    this.dirs = new Set(s.dirs);
    this.execs = new Set(s.execs);
  }
  isFile = (p: string) => this.files.has(p);
  isDir = (p: string) => this.dirs.has(p);
  exists = (p: string) => this.isFile(p) || this.isDir(p);
  /** ファイルとして書き込める場所か */
  canWrite = (p: string) => !this.isDir(p) && this.isDir(dirname(p));
  read = (p: string) => this.files.get(p);

  mkdirp(p: string) {
    for (let d = p; !this.dirs.has(d); d = dirname(d)) this.dirs.add(d);
  }
  /** フォルダの中の名前を、名前の順に並べる */
  list(dir: string): string[] {
    return [...this.files.keys(), ...this.dirs]
      .filter((p) => p !== '/' && dirname(p) === dir)
      .map(basename)
      .sort((a, b) => (a < b ? -1 : 1));
  }
  /** ファイルか、フォルダを中身ごと消す */
  remove(p: string) {
    for (const f of this.under(p)) {
      this.files.delete(f);
      this.execs.delete(f);
      this.dirs.delete(f);
    }
  }
  copy(from: string, to: string) {
    for (const p of this.under(from)) {
      const dest = to + p.slice(from.length);
      const text = this.files.get(p);
      if (text === undefined) this.dirs.add(dest);
      else {
        this.files.set(dest, text);
        if (this.execs.has(p)) this.execs.add(dest);
        else this.execs.delete(dest);
      }
    }
  }
  under(p: string): string[] {
    return [...this.files.keys(), ...this.dirs].filter((x) => x === p || x.startsWith(`${p}/`));
  }
}
