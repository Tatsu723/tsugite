/**
 * Git のリポジトリ。本物と同じ考え方（blob・tree・commit、ステージ、ブランチは ID を書いたファイル）で、.git の中に保存する。
 * オブジェクトの ID は本物の Git と同じになる。ただし中身は圧縮せず、読める文字のまま置く。
 */
import { HOME, dirname, normalizePath, type VirtualFs } from '../fs';
import { sha1 } from './sha1';

export type Entry = { mode: string; id: string };
export type Tree = Map<string, Entry>;
/** コンフリクト中のファイル。共通の祖先・自分・相手の版（なければ null） */
export type Conflict = { base: Entry | null; ours: Entry | null; theirs: Entry | null };
export type Commit = { id: string; tree: string; parents: string[]; author: string; email: string; time: number; /** 記録した時刻。書かなければ time と同じ（--amend で変わる） */ committed?: number; message: string };

/** 使った人に見せるエラー。code は終了コード */
export class GitError extends Error {
  constructor(
    message: string,
    public code = 128,
  ) {
    super(message);
  }
}

const encode = (s: string) => new TextEncoder().encode(s);
const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export class Repo {
  constructor(
    public fs: VirtualFs,
    public root: string,
    public dir = normalizePath(`${root}/.git`),
  ) {}

  /** 今いるフォルダから上へたどって、.git のあるフォルダを探す */
  static find(fs: VirtualFs, cwd: string): Repo {
    for (let d = cwd; ; d = dirname(d)) {
      if (fs.isFile(normalizePath(`${d}/.git/HEAD`))) return new Repo(fs, d);
      if (d === '/') throw new GitError('fatal: not a git repository (or any of the parent directories): .git');
    }
  }

  private path = (name: string) => `${this.dir}/${name}`;
  private get(name: string): string | null {
    return this.fs.read(this.path(name)) ?? null;
  }
  put(name: string, text: string) {
    this.fs.mkdirp(dirname(this.path(name)));
    this.fs.files.set(this.path(name), text);
  }
  drop(name: string) {
    this.fs.files.delete(this.path(name));
  }

  init() {
    this.fs.mkdirp(this.path('objects'));
    this.fs.mkdirp(this.path('refs/heads'));
    this.put('HEAD', 'ref: refs/heads/main\n');
    this.put('config', '[core]\n\trepositoryformatversion = 0\n');
  }

  /* ---------- オブジェクト ---------- */

  private save(type: string, body: Uint8Array, stored: string): string {
    const head = encode(`${type} ${body.length}\0`);
    const all = new Uint8Array(head.length + body.length);
    all.set(head);
    all.set(body, head.length);
    const id = sha1(all);
    this.put(`objects/${id.slice(0, 2)}/${id.slice(2)}`, `${type}\n${stored}`);
    return id;
  }
  object(id: string): { type: string; text: string } {
    const raw = this.get(`objects/${id.slice(0, 2)}/${id.slice(2)}`);
    if (raw === null) throw new GitError(`fatal: Not a valid object name ${id}`);
    const cut = raw.indexOf('\n');
    return { type: raw.slice(0, cut), text: raw.slice(cut + 1) };
  }
  saveBlob = (text: string) => this.save('blob', encode(text), text);
  blob = (e: Entry | null | undefined) => (e ? this.object(e.id).text : '');

  /** パス → blob の対応表から、フォルダごとの tree を作る */
  saveTree(files: Tree): string {
    const children = new Map<string, Tree | Entry>();
    for (const [path, entry] of files) {
      const cut = path.indexOf('/');
      if (cut === -1) children.set(path, entry);
      else {
        const name = path.slice(0, cut);
        const sub = (children.get(name) as Tree | undefined) ?? new Map<string, Entry>();
        sub.set(path.slice(cut + 1), entry);
        children.set(name, sub);
      }
    }
    const list = [...children].map(([name, c]) => (c instanceof Map ? { name, mode: '40000', id: this.saveTree(c) } : { name, ...c }));
    // Git は、フォルダの名前のうしろに / が付いているものとして並べる
    const key = (e: { name: string; mode: string }) => (e.mode === '40000' ? `${e.name}/` : e.name);
    list.sort((a, b) => byName(key(a), key(b)));
    const body = list.flatMap((e) => [...encode(`${e.mode} ${e.name}\0`), ...e.id.match(/../g)!.map((h) => parseInt(h, 16))]);
    const stored = list.map((e) => `${e.mode.padStart(6, '0')} ${e.mode === '40000' ? 'tree' : 'blob'} ${e.id}\t${e.name}\n`).join('');
    return this.save('tree', new Uint8Array(body), stored);
  }
  tree(id: string | null, prefix = ''): Tree {
    const files: Tree = new Map();
    if (!id) return files;
    for (const l of this.object(id).text.split('\n').filter(Boolean)) {
      const [, mode, type, sub, name] = /^(\d+) (\w+) (\w+)\t(.*)$/.exec(l)!;
      if (type === 'tree') this.tree(sub, `${prefix}${name}/`).forEach((e, p) => files.set(p, e));
      else files.set(prefix + name, { mode, id: sub });
    }
    return files;
  }

  saveCommit(c: Omit<Commit, 'id'>): string {
    const who = `${c.author} <${c.email}>`;
    const text = `tree ${c.tree}\n${c.parents.map((p) => `parent ${p}\n`).join('')}author ${who} ${c.time} +0900\ncommitter ${who} ${c.committed ?? c.time} +0900\n\n${c.message}\n`;
    return this.save('commit', encode(text), text);
  }
  commit(id: string): Commit {
    const { type, text } = this.object(id);
    if (type !== 'commit') throw new GitError(`fatal: ${id} はコミットではありません`);
    const cut = text.indexOf('\n\n');
    const head = text.slice(0, cut);
    const [, author, email, time] = /^author (.*) <(.*)> (\d+)/m.exec(head)!;
    return {
      id,
      tree: /^tree (\w+)/m.exec(head)![1],
      parents: [...head.matchAll(/^parent (\w+)/gm)].map((m) => m[1]),
      author,
      email,
      time: Number(time),
      message: text.slice(cut + 2).replace(/\n$/, ''),
    };
  }
  commitTree = (id: string | null): Tree => (id ? this.tree(this.commit(id).tree) : new Map());

  /* ---------- 名札（ブランチと HEAD） ---------- */

  /** 今いるブランチの名前。ブランチにいない（detached HEAD）なら null */
  get branch(): string | null {
    return /^ref: refs\/heads\/(.*)\n?$/.exec(this.get('HEAD') ?? '')?.[1] ?? null;
  }
  set branch(name: string) {
    this.put('HEAD', `ref: refs/heads/${name}\n`);
  }
  get head(): string | null {
    const b = this.branch;
    return b === null ? this.get('HEAD')!.trim() : this.ref(`refs/heads/${b}`);
  }
  /** コミットしたときのように、今いるブランチの名札を付け替える */
  set head(id: string) {
    const b = this.branch;
    if (b === null) this.put('HEAD', `${id}\n`);
    else this.setRef(`refs/heads/${b}`, id);
  }
  detach = (id: string) => this.put('HEAD', `${id}\n`);
  ref = (name: string): string | null => this.get(name)?.trim() ?? null;
  setRef = (name: string, id: string) => this.put(name, `${id}\n`);
  refs(prefix: string): string[] {
    const base = `${this.path(prefix)}/`;
    return [...this.fs.files.keys()].filter((p) => p.startsWith(base)).map((p) => p.slice(base.length)).sort(byName);
  }

  /** HEAD~1・ブランチ名・ID の先頭などから、コミットを探す */
  resolve(name: string): string | null {
    const m = /^(.*?)((?:[~^]\d*)*)$/.exec(name)!;
    const base = m[1] === '@' ? 'HEAD' : m[1];
    let id = base === 'HEAD' ? this.head : (this.ref(`refs/heads/${base}`) ?? this.ref(`refs/remotes/${base}`) ?? this.byPrefix(base));
    for (const [, op, n] of m[2].matchAll(/([~^])(\d*)/g)) {
      const count = n === '' ? 1 : Number(n);
      if (op === '^') id = id && count ? (this.commit(id).parents[count - 1] ?? null) : id;
      else for (let i = 0; i < count && id; i++) id = this.commit(id).parents[0] ?? null;
    }
    return id;
  }
  byPrefix(prefix: string): string | null {
    if (!/^[0-9a-f]{4,40}$/.test(prefix)) return null;
    const base = `${this.path('objects')}/`;
    const hits = [...this.fs.files.keys()].filter((p) => p.startsWith(base)).map((p) => p.slice(base.length).replace('/', '')).filter((id) => id.startsWith(prefix));
    return hits.length === 1 ? hits[0] : null;
  }

  /** start からたどれるコミットを、新しい順に並べる */
  history(starts: string[]): Commit[] {
    const seen = new Set<string>();
    const queue: Commit[] = [];
    const push = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      const c = this.commit(id);
      const at = queue.findIndex((q) => q.time < c.time);
      queue.splice(at === -1 ? queue.length : at, 0, c);
    };
    starts.forEach(push);
    const list: Commit[] = [];
    for (let c = queue.shift(); c; c = queue.shift()) {
      list.push(c);
      c.parents.forEach(push);
    }
    return list;
  }
  ancestors = (id: string) => new Set(this.history([id]).map((c) => c.id));
  mergeBase(a: string, b: string): string | null {
    const others = this.ancestors(b);
    const common = this.history([a]).filter((c) => others.has(c.id));
    return common.find((c) => !common.some((d) => d.id !== c.id && this.ancestors(d.id).has(c.id)))?.id ?? null;
  }

  /* ---------- ステージ ---------- */

  index(): { files: Tree; conflicts: Map<string, Conflict> } {
    const files: Tree = new Map();
    const conflicts = new Map<string, Conflict>();
    for (const l of (this.get('index') ?? '').split('\n').filter(Boolean)) {
      const [, mode, id, stage, path] = /^(\d+) (\w+) (\d)\t(.*)$/.exec(l)!;
      if (stage === '0') files.set(path, { mode, id });
      else {
        const c = conflicts.get(path) ?? { base: null, ours: null, theirs: null };
        c[(['base', 'ours', 'theirs'] as const)[Number(stage) - 1]] = { mode, id };
        conflicts.set(path, c);
      }
    }
    return { files, conflicts };
  }
  saveIndex(files: Tree, conflicts = new Map<string, Conflict>()) {
    const line = (path: string, stage: number, e: Entry | null) => (e ? `${e.mode} ${e.id} ${stage}\t${path}\n` : '');
    const rows: [string, string][] = [...files].map(([p, e]) => [p, line(p, 0, e)]);
    for (const [p, c] of conflicts) rows.push([p, line(p, 1, c.base) + line(p, 2, c.ours) + line(p, 3, c.theirs)]);
    this.put('index', rows.sort((a, b) => byName(a[0], b[0])).map((r) => r[1]).join(''));
  }

  /* ---------- 作業ツリー ---------- */

  full = (path: string) => normalizePath(`${this.root}/${path}`);
  /** 作業ツリーのファイル（.git と、入れ子のリポジトリは除く） */
  work(): Map<string, string> {
    const base = this.root === '/' ? '/' : `${this.root}/`;
    const nested = [...this.fs.files.keys()].filter((p) => p.startsWith(base) && p.endsWith('/.git/HEAD') && p !== this.path('HEAD')).map((p) => p.slice(0, -'.git/HEAD'.length));
    const files = [...this.fs.files].filter(([p]) => p.startsWith(base) && !p.startsWith(`${this.dir}/`) && !nested.some((n) => p.startsWith(n)));
    return new Map(files.map(([p, t]) => [p.slice(base.length), t] as const).sort((a, b) => byName(a[0], b[0])));
  }
  modeOf = (path: string) => (this.fs.execs.has(this.full(path)) ? '100755' : '100644');
  /** 今の中身の ID。保存はしない */
  same(path: string, e: Entry | undefined): boolean {
    const text = this.fs.read(this.full(path));
    return text !== undefined && !!e && this.blob(e) === text && e.mode === this.modeOf(path);
  }
  writeFile(path: string, e: Entry | null, text = this.blob(e)) {
    const full = this.full(path);
    if (e) {
      this.fs.mkdirp(dirname(full));
      this.fs.files.set(full, text);
      if (e.mode === '100755') this.fs.execs.add(full);
      else this.fs.execs.delete(full);
      return;
    }
    this.fs.files.delete(full);
    // 空になったフォルダは消す（Git はフォルダだけを記録しない）
    for (let d = dirname(full); d !== this.root && this.fs.isDir(d) && this.fs.under(d).length === 1; d = dirname(d)) this.fs.dirs.delete(d);
  }

  /** .gitignore に当てはまるか */
  ignored(path: string): boolean {
    const parts = path.split('/');
    for (let n = 1; n <= parts.length; n++) {
      const target = parts.slice(0, n).join('/');
      if (this.matches(target, n < parts.length)) return true;
    }
    return false;
  }
  private matches(path: string, isDir: boolean): boolean {
    let hit = false;
    const parts = path.split('/');
    for (let n = 0; n < parts.length; n++) {
      const base = parts.slice(0, n).join('/');
      const rules = this.fs.read(this.full(`${base}/.gitignore`));
      if (!rules) continue;
      const rest = parts.slice(n).join('/');
      for (const raw of rules.split('\n')) {
        let rule = raw.trim();
        if (!rule || rule.startsWith('#')) continue;
        const negate = rule.startsWith('!');
        if (negate) rule = rule.slice(1);
        if (rule.endsWith('/')) {
          if (!isDir) continue;
          rule = rule.slice(0, -1);
        }
        const anchored = rule.includes('/');
        const source = rule
          .replace(/^\//, '')
          .replace(/[.+^${}()|[\]\\]/g, '\\$&')
          .replace(/\*\*\/?|\*|\?/g, (s) => (s === '**/' ? '(?:.*/)?' : s === '**' ? '.*' : s === '*' ? '[^/]*' : '[^/]'));
        if (new RegExp(`^${anchored ? '' : '(?:.*/)?'}${source}$`).test(rest)) hit = !negate;
      }
    }
    return hit;
  }

  /* ---------- 設定 ---------- */

  config = (key: string) => readConfig(this.get('config') ?? '', key) ?? readConfig(this.fs.read(`${HOME}/.gitconfig`) ?? '', key);
  setConfig = (key: string, value: string) => this.put('config', writeConfig(this.get('config') ?? '', key, value));
  get merging(): string | null {
    return this.ref('MERGE_HEAD');
  }
  mergeMessage = () => (this.get('MERGE_MSG') ?? '').trim();
  /** 今のブランチが追いかけている、リモートのブランチ（origin/main など） */
  upstream(branch = this.branch): { remote: string; name: string; id: string | null } | null {
    const remote = branch && this.config(`branch.${branch}.remote`);
    const name = branch && this.config(`branch.${branch}.merge`)?.replace('refs/heads/', '');
    return remote && name ? { remote, name, id: this.ref(`refs/remotes/${remote}/${name}`) } : null;
  }
}

/** user.name や branch.main.remote のような名前を、[user] や [branch "main"] の見出しに分ける */
function section(key: string): { head: string; name: string } {
  const parts = key.split('.');
  const name = parts.pop() ?? '';
  const [first, ...sub] = parts;
  return { head: sub.length ? `[${first} "${sub.join('.')}"]` : `[${first}]`, name };
}
export function readConfig(text: string, key: string): string | null {
  const { head, name } = section(key);
  let inside = false;
  let value: string | null = null;
  for (const l of text.split('\n')) {
    if (l.startsWith('[')) inside = l.trim() === head;
    else if (inside) {
      const m = /^\s*([\w-]+)\s*=\s*(.*)$/.exec(l);
      if (m && m[1].toLowerCase() === name.toLowerCase()) value = m[2];
    }
  }
  return value;
}
export function writeConfig(text: string, key: string, value: string): string {
  const { head, name } = section(key);
  const lines = text.replace(/\n$/, '').split('\n').filter((l) => l !== '');
  const start = lines.findIndex((l) => l.trim() === head);
  if (start === -1) lines.push(head, `\t${name} = ${value}`);
  else {
    let end = lines.findIndex((l, i) => i > start && l.startsWith('['));
    if (end === -1) end = lines.length;
    const at = lines.findIndex((l, i) => i > start && i < end && l.trim().toLowerCase().startsWith(`${name.toLowerCase()} =`));
    if (at === -1) lines.splice(end, 0, `\t${name} = ${value}`);
    else lines[at] = `\t${name} = ${value}`;
  }
  return `${lines.join('\n')}\n`;
}
