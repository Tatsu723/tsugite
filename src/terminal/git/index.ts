/**
 * 練習用ターミナルの git コマンド。メッセージは本物の Git に合わせている。
 * GitHub は、同じファイル置き場の隠しフォルダ（/.github.com）にあるリポジトリで代用する。
 */
import { HOME, basename, normalizePath, type VirtualFs } from '../fs';
import type { Context } from '../shell';
import { countChanges, merge3, unified } from './diff';
import { GitError, Repo, readConfig, writeConfig, type Commit, type Conflict, type Entry, type Tree } from './repo';

type Run = { c: Context; args: string[]; out: (s: string) => void };

const short = (id: string) => id.slice(0, 7);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const subject = (c: Commit) => c.message.split('\n')[0];

const NOT_YET = ['rebase', 'stash', 'tag', 'cherry-pick', 'bisect', 'blame', 'reflog', 'mv', 'worktree', 'submodule', 'am', 'apply', 'shortlog', 'describe'];

export function git(c: Context): number {
  const [name, ...args] = c.args;
  const run: Run = { c, args, out: c.out };
  try {
    if (!name || name === 'help' || name === '--help') {
      c.out(`この練習用ターミナルで使える git のコマンド：\n  ${Object.keys(GIT).join('  ')}\n`);
      return 0;
    }
    if (name === '--version' || name === '-v') {
      c.out('git version 2.52.0\n');
      return 0;
    }
    const f = Object.hasOwn(GIT, name) ? GIT[name] : undefined;
    if (!f) {
      c.err(NOT_YET.includes(name) ? `git ${name} は、この練習用ターミナルでは使えません。手元のターミナルで試してください\n` : `git: '${name}' is not a git command. See 'git --help'.\n`);
      return 1;
    }
    return f(run) ?? 0;
  } catch (e) {
    if (!(e instanceof GitError)) throw e;
    c.err(`${e.message}\n`);
    return e.code;
  }
}

/* ---------- 引数 ---------- */

/** オプションとそれ以外に分ける。values に書いたものは、次の引数を値として受け取る */
function parse(args: string[], command: string, flags: string[], values: string[] = []) {
  const on = new Set<string>();
  const value: Record<string, string> = {};
  const rest: string[] = [];
  let paths: string[] | null = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (paths) paths.push(a);
    else if (a === '--') paths = [];
    else if (a.startsWith('--') && a.includes('=') && values.includes(a.slice(0, a.indexOf('=')))) value[a.slice(0, a.indexOf('='))] = a.slice(a.indexOf('=') + 1);
    else if (values.includes(a)) {
      if (args[i + 1] === undefined) throw new GitError(`error: ${a} のうしろに値が必要です`, 129);
      value[a] = args[++i];
    } else if (flags.includes(a)) on.add(a);
    // -am "メッセージ" のように、まとめて書いたもの
    else if (/^-[a-zA-Z]{2,}$/.test(a) && [...a.slice(1)].every((f, k, all) => flags.includes(`-${f}`) || (k === all.length - 1 && values.includes(`-${f}`)))) {
      for (const f of a.slice(1)) if (flags.includes(`-${f}`)) on.add(`-${f}`);
      const last = `-${a.at(-1)}`;
      if (values.includes(last)) {
        if (args[i + 1] === undefined) throw new GitError(`error: ${last} のうしろに値が必要です`, 129);
        value[last] = args[++i];
      }
    } else if (a.startsWith('-') && a !== '-') throw new GitError(`error: git ${command} の ${a} には、この練習用ターミナルでは対応していません`, 129);
    else rest.push(a);
  }
  return { on, value, rest, paths, all: [...rest, ...(paths ?? [])] };
}

const open = (r: Run) => Repo.find(r.c.shell.fs, r.c.shell.cwd);

/** 今いるフォルダからのパスを、リポジトリの中のパスにする。リポジトリ全体なら空文字 */
function inside(r: Run, repo: Repo, path: string): string {
  const full = r.c.shell.resolve(path);
  if (full === repo.root) return '';
  const base = repo.root === '/' ? '/' : `${repo.root}/`;
  if (!full.startsWith(base)) throw new GitError(`fatal: ${path}: '${path}' is outside repository at '${repo.root}'`);
  return full.slice(base.length);
}
const covers = (spec: string, path: string) => spec === '' || path === spec || path.startsWith(`${spec}/`);
/** 表示用に、今いるフォルダからのパスにする */
function shown(r: Run, repo: Repo, path: string): string {
  const from = r.c.shell.cwd.slice(repo.root.length).split('/').filter(Boolean);
  const to = path.split('/');
  let i = 0;
  while (i < from.length && i < to.length - 1 && from[i] === to[i]) i++;
  return [...from.slice(i).map(() => '..'), ...to.slice(i)].join('/');
}
function need(repo: Repo, name: string): string {
  const id = repo.resolve(name);
  if (!id) throw new GitError(name === 'HEAD' ? `fatal: your current branch '${repo.branch}' does not have any commits yet` : `fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`);
  return id;
}

/* ---------- 差分の表示 ---------- */

type FileDiff = { path: string; before: Entry | null; after: Entry | null; a: string; b: string };

function treeDiff(repo: Repo, a: Tree, b: Tree): FileDiff[] {
  return [...new Set([...a.keys(), ...b.keys()])]
    .sort(byName)
    .map((path) => ({ path, before: a.get(path) ?? null, after: b.get(path) ?? null }))
    .filter((d) => d.before?.id !== d.after?.id || d.before?.mode !== d.after?.mode)
    .map((d) => ({ ...d, a: repo.blob(d.before), b: repo.blob(d.after) }));
}

function workDiff(repo: Repo, from: Tree): FileDiff[] {
  const work = repo.work();
  return [...from]
    .filter(([p, e]) => !repo.same(p, e))
    .map(([path, before]) => {
      const text = work.get(path);
      // 比べるだけなので、ID は計算のためだけに作る
      const after = text === undefined ? null : { mode: repo.modeOf(path), id: new Repo(repo.fs, repo.root, SCRATCH).saveBlob(text) };
      return { path, before, after, a: repo.blob(before), b: text ?? '' };
    });
}
/** 保存しないオブジェクトの置き場。コマンドが終わるたびに消す */
const SCRATCH = '/.git-scratch';

function showDiff(diffs: FileDiff[]): string {
  return diffs
    .map(({ path, before, after, a, b }) => {
      let s = `diff --git a/${path} b/${path}\n`;
      if (!before) s += `new file mode ${after!.mode}\n`;
      else if (!after) s += `deleted file mode ${before.mode}\n`;
      else if (before.mode !== after.mode) s += `old mode ${before.mode}\nnew mode ${after.mode}\n`;
      if (before?.id === after?.id) return s;
      const same = before && after && before.mode === after.mode ? ` ${before.mode}` : '';
      s += `index ${before ? short(before.id) : '0000000'}..${after ? short(after.id) : '0000000'}${same}\n`;
      if (a === b) return s;
      return `${s}--- ${before ? `a/${path}` : '/dev/null'}\n+++ ${after ? `b/${path}` : '/dev/null'}\n${unified(a, b)}`;
    })
    .join('');
}

function total(diffs: FileDiff[]): string {
  const n = diffs.map((d) => countChanges(d.a, d.b));
  const added = n.reduce((s, x) => s + x.added, 0);
  const removed = n.reduce((s, x) => s + x.removed, 0);
  const parts = [` ${plural(diffs.length, 'file')} changed`];
  if (added || !removed) parts.push(`${plural(added, 'insertion')}(+)`);
  if (removed || !added) parts.push(`${plural(removed, 'deletion')}(-)`);
  return `${parts.join(', ')}\n`;
}
const modes = (diffs: FileDiff[]) =>
  diffs.map((d) => (!d.before ? ` create mode ${d.after!.mode} ${d.path}\n` : !d.after ? ` delete mode ${d.before.mode} ${d.path}\n` : d.before.mode !== d.after.mode ? ` mode change ${d.before.mode} => ${d.after.mode} ${d.path}\n` : '')).join('');

function stat(diffs: FileDiff[]): string {
  if (!diffs.length) return '';
  const rows = diffs.map((d) => ({ path: d.path, ...countChanges(d.a, d.b) }));
  const width = Math.max(...rows.map((x) => x.path.length));
  const digits = Math.max(...rows.map((x) => String(x.added + x.removed).length));
  const max = Math.max(...rows.map((x) => x.added + x.removed));
  const scale = (n: number) => (max <= 50 ? n : n && Math.max(1, Math.round((n * 50) / max)));
  return rows.map((x) => ` ${x.path.padEnd(width)} | ${String(x.added + x.removed).padStart(digits)}${x.added + x.removed ? ' ' : ''}${'+'.repeat(scale(x.added))}${'-'.repeat(scale(x.removed))}\n`).join('') + total(diffs);
}

/* ---------- 状態 ---------- */

function changes(repo: Repo) {
  const { files, conflicts } = repo.index();
  const staged = treeDiff(repo, new Map([...repo.commitTree(repo.head)].filter(([p]) => !conflicts.has(p))), files);
  const unstaged = workDiff(repo, files);
  const untracked = [...repo.work().keys()].filter((p) => !files.has(p) && !conflicts.has(p) && !repo.ignored(p));
  return { files, conflicts, staged, unstaged, untracked };
}
/** まるごと追跡されていないフォルダは、フォルダの名前だけにまとめる */
function groupUntracked(paths: string[], tracked: string[]): string[] {
  const names = paths.map((p) => {
    const parts = p.split('/');
    for (let n = 1; n < parts.length; n++) {
      const dir = `${parts.slice(0, n).join('/')}/`;
      if (!tracked.some((t) => t.startsWith(dir))) return dir;
    }
    return p;
  });
  return [...new Set(names)];
}

function tracking(repo: Repo): string {
  const up = repo.upstream();
  if (!up?.id || !repo.head) return '';
  const name = `'${up.remote}/${up.name}'`;
  const mine = repo.ancestors(repo.head);
  const theirs = repo.ancestors(up.id);
  const ahead = [...mine].filter((id) => !theirs.has(id)).length;
  const behind = [...theirs].filter((id) => !mine.has(id)).length;
  if (!ahead && !behind) return `Your branch is up to date with ${name}.\n`;
  if (!behind) return `Your branch is ahead of ${name} by ${plural(ahead, 'commit')}.\n  (use "git push" to publish your local commits)\n`;
  if (!ahead) return `Your branch is behind ${name} by ${plural(behind, 'commit')}, and can be fast-forwarded.\n  (use "git pull" to update your local branch)\n`;
  return `Your branch and ${name} have diverged,\nand have ${ahead} and ${behind} different commits each, respectively.\n  (use "git pull" if you want to integrate the remote branch with yours)\n`;
}

function status(r: Run): void {
  const { on } = parse(r.args, 'status', ['-s', '--short']);
  const repo = open(r);
  const { files, conflicts, staged, unstaged, untracked } = changes(repo);
  const group = groupUntracked(untracked, [...files.keys(), ...conflicts.keys()]);
  const kind = (d: FileDiff) => (!d.before ? 'new file:   ' : !d.after ? 'deleted:    ' : 'modified:   ');
  if (on.size) {
    const mark = (d?: FileDiff) => (!d ? ' ' : !d.before ? 'A' : !d.after ? 'D' : 'M');
    const paths = [...new Set([...staged, ...unstaged].map((d) => d.path))].sort(byName);
    for (const p of paths) r.out(`${mark(staged.find((d) => d.path === p))}${mark(unstaged.find((d) => d.path === p))} ${shown(r, repo, p)}\n`);
    for (const p of conflicts.keys()) r.out(`UU ${shown(r, repo, p)}\n`);
    for (const p of group) r.out(`?? ${shown(r, repo, p)}\n`);
    return;
  }
  const sections: string[] = [];
  const list = (title: string, hints: string[], rows: string[]) => {
    if (rows.length) sections.push(`${title}\n${hints.map((h) => `  (${h})\n`).join('')}${rows.map((x) => `\t${x}\n`).join('')}`);
  };
  const { head, merging } = repo;
  r.out(repo.branch === null ? `HEAD detached at ${short(head!)}\n` : `On branch ${repo.branch}\n`);
  const track = tracking(repo);
  if (track) sections.push(track);
  if (!head) sections.push('No commits yet\n');
  if (merging)
    sections.push(
      conflicts.size
        ? 'You have unmerged paths.\n  (fix conflicts and run "git commit")\n  (use "git merge --abort" to abort the merge)\n'
        : 'All conflicts fixed but you are still merging.\n  (use "git commit" to conclude merge)\n',
    );
  list('Changes to be committed:', merging ? [] : [head ? 'use "git restore --staged <file>..." to unstage' : 'use "git rm --cached <file>..." to unstage'], staged.map((d) => kind(d) + shown(r, repo, d.path)));
  list('Unmerged paths:', [[...conflicts.values()].every((x) => x.ours && x.theirs) ? 'use "git add <file>..." to mark resolution' : 'use "git add/rm <file>..." as appropriate to mark resolution'], [...conflicts].map(([p, x]) => (x.ours && x.theirs ? (x.base ? 'both modified:   ' : 'both added:      ') : x.ours ? 'deleted by them: ' : 'deleted by us:   ') + shown(r, repo, p)));
  list(
    'Changes not staged for commit:',
    [`use "git add${unstaged.some((d) => !d.after) ? '/rm' : ''} <file>..." to update what will be committed`, 'use "git restore <file>..." to discard changes in working directory'],
    unstaged.map((d) => kind(d) + shown(r, repo, d.path)),
  );
  list('Untracked files:', ['use "git add <file>..." to include in what will be committed'], group.map((p) => shown(r, repo, p)));
  // 追跡の説明は「On branch」のすぐ下、ほかは1行空けて並べる
  sections.forEach((s, i) => r.out((i === 0 && (track || (merging && head)) ? '' : '\n') + s));
  if (staged.length || (merging && !conflicts.size)) {
    if (sections.length) r.out('\n');
    return;
  }
  if (sections.length && (track || !head || merging || unstaged.length || untracked.length)) r.out('\n');
  if (conflicts.size || unstaged.length) r.out('no changes added to commit (use "git add" and/or "git commit -a")\n');
  else if (untracked.length) r.out('nothing added to commit but untracked files present (use "git add" to track)\n');
  else r.out(head ? 'nothing to commit, working tree clean\n' : 'nothing to commit (create/copy files and use "git add" to track)\n');
}

/* ---------- 記録する ---------- */

function init(r: Run) {
  const { rest } = parse(r.args, 'init', []);
  const root = r.c.shell.resolve(rest[0] ?? '.');
  r.c.shell.fs.mkdirp(root);
  const repo = new Repo(r.c.shell.fs, root);
  const again = r.c.shell.fs.isFile(`${repo.dir}/HEAD`);
  if (!again) repo.init();
  r.out(`${again ? 'Reinitialized existing' : 'Initialized empty'} Git repository in ${repo.dir}/\n`);
}

function config(r: Run) {
  const { on, rest } = parse(r.args, 'config', ['--global', '--local', '--list', '-l']);
  const { fs } = r.c.shell;
  const file = `${HOME}/.gitconfig`;
  const [key, value] = rest;
  if (on.has('--list') || on.has('-l')) {
    let head = '';
    for (const l of (fs.read(file) ?? '').split('\n')) {
      const h = /^\[(\w+)(?: "(.*)")?\]/.exec(l);
      if (h) head = h[2] ? `${h[1]}.${h[2]}` : h[1];
      else if (l.includes('=')) r.out(`${head}.${l.trim().replace(/\s*=\s*/, '=')}\n`);
    }
    return;
  }
  if (!key || !/^\w+\..*\w$/.test(key)) throw new GitError('error: 使い方：git config --global user.name "名前"', 1);
  if (value === undefined) {
    const found = on.has('--global') ? readConfig(fs.read(file) ?? '', key) : safeConfig(r, key);
    if (found === null) return 1;
    r.out(`${found}\n`);
  } else if (on.has('--global')) fs.files.set(file, writeConfig(fs.read(file) ?? '', key, value));
  else open(r).setConfig(key, value);
}
function safeConfig(r: Run, key: string): string | null {
  try {
    return open(r).config(key);
  } catch {
    return readConfig(r.c.shell.fs.read(`${HOME}/.gitconfig`) ?? '', key);
  }
}

function add(r: Run) {
  const { on, all } = parse(r.args, 'add', ['-A', '--all', '-f', '-v']);
  const repo = open(r);
  const whole = on.has('-A') || on.has('--all');
  if (!all.length && !whole) {
    r.c.err('Nothing specified, nothing added.\nhint: Maybe you wanted to say \'git add .\'?\n');
    return;
  }
  const specs = all.length ? all.map((p) => inside(r, repo, p)) : [''];
  const { files, conflicts } = repo.index();
  const work = [...repo.work().keys()];
  const skipped: string[] = [];
  const stage: string[] = [];
  specs.forEach((spec, i) => {
    const hits = work.filter((p) => covers(spec, p));
    const gone = [...files.keys(), ...conflicts.keys()].filter((p) => covers(spec, p) && !work.includes(p));
    if (!hits.length && !gone.length && spec !== '' && !repo.fs.isDir(repo.full(spec))) throw new GitError(`fatal: pathspec '${all[i]}' did not match any files`);
    const usable = hits.filter((p) => files.has(p) || conflicts.has(p) || on.has('-f') || !repo.ignored(p));
    if (hits.length && !usable.length && spec !== '' && repo.ignored(spec)) skipped.push(all[i]);
    stage.push(...usable);
    for (const p of gone) {
      files.delete(p);
      conflicts.delete(p);
    }
  });
  for (const p of stage) {
    files.set(p, { mode: repo.modeOf(p), id: repo.saveBlob(repo.fs.read(repo.full(p))!) });
    conflicts.delete(p);
  }
  repo.saveIndex(files, conflicts);
  if (skipped.length) throw new GitError(`The following paths are ignored by one of your .gitignore files:\n${skipped.join('\n')}\nhint: Use -f if you really want to add them.`, 1);
}

function identity(r: Run, repo: Repo) {
  const author = repo.config('user.name');
  const email = repo.config('user.email');
  if (!author || !email)
    throw new GitError(
      'Author identity unknown\n\n*** Please tell me who you are.\n\nRun\n\n  git config --global user.email "you@example.com"\n  git config --global user.name "Your Name"\n\nto set your account\'s default identity.\nOmit --global to set the identity only in this repository.\n\nfatal: unable to auto-detect email address',
    );
  return { author, email, time: r.c.shell.now() };
}

function commit(r: Run) {
  const { on, value, all } = parse(r.args, 'commit', ['-a', '--all', '--amend', '--no-edit', '--allow-empty', '-q'], ['-m', '--message']);
  const repo = open(r);
  if (all.length) throw new GitError('error: この練習用ターミナルでは、先に git add でステージに載せてから git commit -m "メッセージ" を使ってください', 1);
  if (on.has('-a') || on.has('--all')) {
    const { files, conflicts } = repo.index();
    for (const d of workDiff(repo, files)) {
      if (d.after) files.set(d.path, { mode: repo.modeOf(d.path), id: repo.saveBlob(d.b) });
      else files.delete(d.path);
    }
    repo.saveIndex(files, conflicts);
  }
  const { files, conflicts, staged, unstaged, untracked } = changes(repo);
  if (conflicts.size)
    throw new GitError(`${[...conflicts.keys()].map((p) => `U\t${p}\n`).join('')}error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add/rm <file>'\nhint: as appropriate to mark resolution and make a commit.\nfatal: Exiting because of an unresolved conflict.`);
  const { head, merging } = repo;
  const amend = on.has('--amend');
  if (amend && !head) throw new GitError('fatal: You have nothing to amend.');
  if (!staged.length && !merging && !amend && !on.has('--allow-empty')) {
    status({ ...r, args: [] });
    void unstaged;
    void untracked;
    return 1;
  }
  const old = amend ? repo.commit(head!) : null;
  const message = (value['-m'] ?? value['--message'] ?? (merging ? repo.mergeMessage() : old?.message) ?? '').trim();
  if (value['-m'] === undefined && value['--message'] === undefined && !merging && !old) throw new GitError('error: この練習用ターミナルでは、git commit -m "メッセージ" の形で、メッセージを付けてください', 1);
  if (!message) throw new GitError('Aborting commit due to empty commit message.', 1);
  const who = identity(r, repo);
  const parents = old ? old.parents : [head, merging].filter((p) => p !== null);
  const id = repo.saveCommit({ ...who, time: old?.time ?? who.time, committed: who.time, tree: repo.saveTree(files), parents, message });
  repo.head = id;
  repo.drop('MERGE_HEAD');
  repo.drop('MERGE_MSG');
  if (on.has('-q')) return;
  r.out(`[${repo.branch ?? 'detached HEAD'}${parents.length ? '' : ' (root-commit)'} ${short(id)}] ${message.split('\n')[0]}\n`);
  if (parents.length > 1) return;
  const diffs = treeDiff(repo, repo.commitTree(parents[0] ?? null), files);
  if (diffs.length) r.out(total(diffs) + modes(diffs));
}

/* ---------- 見る ---------- */

function decorations(repo: Repo): Map<string, string[]> {
  const map = new Map<string, string[]>();
  const push = (id: string | null, name: string) => id && map.set(id, [...(map.get(id) ?? []), name]);
  if (repo.branch === null) push(repo.head, 'HEAD');
  else push(repo.head, `HEAD -> ${repo.branch}`);
  repo.refs('refs/remotes').forEach((n) => push(repo.ref(`refs/remotes/${n}`), n));
  repo.refs('refs/heads').filter((n) => n !== repo.branch).forEach((n) => push(repo.ref(`refs/heads/${n}`), n));
  return map;
}
function date(time: number): string {
  const d = new Date((time + 9 * 3600) * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${day} ${month} ${d.getUTCDate()} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:${two(d.getUTCSeconds())} ${d.getUTCFullYear()} +0900`;
}
function header(c: Commit, names?: string[]): string {
  const merge = c.parents.length > 1 ? `Merge: ${c.parents.map(short).join(' ')}\n` : '';
  const body = c.message.split('\n').map((l) => (l ? `    ${l}` : '')).join('\n');
  return `commit ${c.id}${names ? ` (${names.join(', ')})` : ''}\n${merge}Author: ${c.author} <${c.email}>\nDate:   ${date(c.time)}\n\n${body}\n`;
}

function log(r: Run) {
  const args = r.args.flatMap((a) => (/^-\d+$/.test(a) ? ['-n', a.slice(1)] : [a]));
  const { on, value, rest } = parse(args, 'log', ['--oneline', '--all', '--stat', '-p', '--no-merges'], ['-n']);
  const repo = open(r);
  const starts = on.has('--all') ? [...repo.refs('refs/heads').map((n) => repo.ref(`refs/heads/${n}`)!), ...repo.refs('refs/remotes').map((n) => repo.ref(`refs/remotes/${n}`)!)] : [];
  let hidden = new Set<string>();
  for (const name of rest) {
    const [from, to] = name.split('..');
    if (to !== undefined) hidden = repo.ancestors(need(repo, from || 'HEAD'));
    starts.push(need(repo, to === undefined ? name : to || 'HEAD'));
  }
  if (!starts.length) starts.push(need(repo, 'HEAD'));
  const names = r.c.tty ? decorations(repo) : new Map<string, string[]>();
  const list = repo.history(starts).filter((c) => !hidden.has(c.id) && !(on.has('--no-merges') && c.parents.length > 1)).slice(0, value['-n'] ? Number(value['-n']) : undefined);
  r.out(
    list
      .map((c) => {
        const n = names.get(c.id);
        const diffs = (on.has('-p') || on.has('--stat')) && c.parents.length < 2 ? treeDiff(repo, repo.commitTree(c.parents[0] ?? null), repo.commitTree(c.id)) : [];
        const extra = on.has('-p') ? showDiff(diffs) : stat(diffs);
        if (on.has('--oneline')) return `${short(c.id)}${n ? ` (${n.join(', ')})` : ''} ${subject(c)}\n${extra}`;
        return header(c, n) + (extra && `\n${extra}`);
      })
      .join(on.has('--oneline') ? '' : '\n'),
  );
}

function show(r: Run) {
  const { on, rest } = parse(r.args, 'show', ['--stat']);
  const repo = open(r);
  const c = repo.commit(need(repo, rest[0] ?? 'HEAD'));
  const diffs = c.parents.length > 1 ? [] : treeDiff(repo, repo.commitTree(c.parents[0] ?? null), repo.commitTree(c.id));
  r.out(`${header(c, r.c.tty ? decorations(repo).get(c.id) : undefined)}${diffs.length ? '\n' : ''}${on.has('--stat') ? stat(diffs) : showDiff(diffs)}`);
}

function diff(r: Run) {
  const { on, rest, paths } = parse(r.args, 'diff', ['--staged', '--cached', '--stat', '--name-only']);
  const repo = open(r);
  const revs: string[] = [];
  const specs = (paths ?? []).map((p) => inside(r, repo, p));
  for (const a of rest) {
    const range = /^(.*?)\.\.\.?(.*)$/.exec(a);
    if (range && !specs.length) {
      const [from, to] = [need(repo, range[1] || 'HEAD'), need(repo, range[2] || 'HEAD')];
      revs.push(a.includes('...') ? (repo.mergeBase(from, to) ?? from) : from, to);
    } else if (!specs.length && !paths && repo.resolve(a)) revs.push(need(repo, a));
    else if (repo.fs.exists(r.c.shell.resolve(a)) || repo.index().files.has(inside(r, repo, a))) specs.push(inside(r, repo, a));
    else throw new GitError(`fatal: ambiguous argument '${a}': unknown revision or path not in the working tree.`);
  }
  const { files, conflicts } = repo.index();
  let diffs: FileDiff[];
  if (on.has('--staged') || on.has('--cached')) diffs = treeDiff(repo, repo.commitTree(revs[0] ?? repo.head), files);
  else if (revs.length > 1) diffs = treeDiff(repo, repo.commitTree(revs[0]), repo.commitTree(revs[1]));
  else if (revs.length) diffs = workDiff(repo, repo.commitTree(revs[0]));
  else {
    // コンフリクト中のファイルは、自分の版からの変更として見せる
    const ours = [...conflicts].flatMap(([p, x]) => (x.ours ? [[p, x.ours] as const] : []));
    diffs = workDiff(repo, new Map([...files, ...ours].sort((a, b) => byName(a[0], b[0]))));
  }
  if (specs.length) diffs = diffs.filter((d) => specs.some((s) => covers(s, d.path)));
  r.out(on.has('--stat') ? stat(diffs) : on.has('--name-only') ? diffs.map((d) => `${d.path}\n`).join('') : showDiff(diffs));
}

function catFile(r: Run) {
  const { on, rest } = parse(r.args, 'cat-file', ['-p', '-t', '-s']);
  const repo = open(r);
  const name = rest[0];
  if (!name || on.size !== 1) throw new GitError('usage: git cat-file (-p | -t) <object>', 129);
  const treeOf = /^(.*)\^\{tree\}$/.exec(name);
  const file = /^([^:]+):(.+)$/.exec(name);
  let id: string | null;
  if (treeOf) id = repo.commit(need(repo, treeOf[1])).tree;
  else if (file) id = repo.commitTree(need(repo, file[1])).get(file[2])?.id ?? null;
  else id = repo.resolve(name);
  if (!id) throw new GitError(`fatal: Not a valid object name ${name}`);
  const o = repo.object(id);
  if (on.has('-t')) r.out(`${o.type}\n`);
  else if (on.has('-p')) r.out(o.text);
  else throw new GitError('error: -s には、この練習用ターミナルでは対応していません', 129);
}

function grep(r: Run) {
  const { on, rest } = parse(r.args, 'grep', ['-n', '-i', '-l']);
  const repo = open(r);
  if (!rest[0]) throw new GitError('fatal: no pattern given');
  let re: RegExp;
  try {
    re = new RegExp(rest[0], on.has('-i') ? 'i' : '');
  } catch {
    throw new GitError(`fatal: 探す言葉の書き方がおかしいようです: ${rest[0]}`);
  }
  let hit = false;
  for (const p of repo.index().files.keys()) {
    const lines = (repo.fs.read(repo.full(p)) ?? '').split('\n');
    const found = lines.flatMap((l, i) => (re.test(l) ? [`${shown(r, repo, p)}:${on.has('-n') ? `${i + 1}:` : ''}${l}\n`] : []));
    if (!found.length) continue;
    hit = true;
    r.out(on.has('-l') ? `${shown(r, repo, p)}\n` : found.join(''));
  }
  return hit ? 0 : 1;
}

/* ---------- 元に戻す ---------- */

function restore(r: Run) {
  const { on, value, all } = parse(r.args, 'restore', ['--staged', '-S', '--worktree', '-W'], ['--source', '-s']);
  const repo = open(r);
  if (!all.length) throw new GitError('fatal: you must specify path(s) to restore');
  const staged = on.has('--staged') || on.has('-S');
  const { files, conflicts } = repo.index();
  const source = value['--source'] ?? value['-s'];
  const from = source ? repo.commitTree(need(repo, source)) : staged ? repo.commitTree(repo.head) : files;
  const known = new Set([...from.keys(), ...files.keys()]);
  const targets = all.flatMap((a) => {
    const spec = inside(r, repo, a);
    if (!staged && conflicts.size && [...conflicts.keys()].some((p) => covers(spec, p))) throw new GitError(`error: path '${[...conflicts.keys()].find((p) => covers(spec, p))}' is unmerged`, 1);
    const hits = [...known].filter((p) => covers(spec, p));
    if (!hits.length && spec !== '') throw new GitError(`error: pathspec '${a}' did not match any file(s) known to git`, 1);
    return hits;
  });
  for (const p of targets) {
    const e = from.get(p) ?? null;
    if (staged) {
      if (e) files.set(p, e);
      else files.delete(p);
      conflicts.delete(p);
    }
    if (!staged || on.has('--worktree') || on.has('-W')) repo.writeFile(p, e);
  }
  if (staged) repo.saveIndex(files, conflicts);
}

function rm(r: Run) {
  const { on, all } = parse(r.args, 'rm', ['--cached', '-r', '-f']);
  const repo = open(r);
  const { files, conflicts } = repo.index();
  if (!all.length) throw new GitError('fatal: No pathspec was given. Which files should I remove?');
  for (const a of all) {
    const spec = inside(r, repo, a);
    const hits = [...files.keys(), ...conflicts.keys()].filter((p) => covers(spec, p));
    if (!hits.length) throw new GitError(`fatal: pathspec '${a}' did not match any files`);
    if (!on.has('-r') && !hits.includes(spec)) throw new GitError(`fatal: not removing '${a}' recursively without -r`);
    for (const p of hits) {
      const e = files.get(p);
      if (!on.has('--cached') && !on.has('-f') && e && repo.fs.isFile(repo.full(p)) && !repo.same(p, repo.commitTree(repo.head).get(p)))
        throw new GitError(`error: the following file has local modifications:\n    ${p}\n(use --cached to keep the file, or -f to force removal)`, 1);
      files.delete(p);
      conflicts.delete(p);
      if (!on.has('--cached')) repo.writeFile(p, null);
      r.out(`rm '${p}'\n`);
    }
  }
  repo.saveIndex(files, conflicts);
}

function clean(r: Run) {
  const { on } = parse(r.args, 'clean', ['-f', '-d', '-n']);
  const repo = open(r);
  if (!on.has('-f') && !on.has('-n')) throw new GitError('fatal: clean.requireForce is true and -f not given: refusing to clean');
  const { files, conflicts, untracked } = changes(repo);
  for (const p of groupUntracked(untracked, [...files.keys(), ...conflicts.keys()])) {
    if (p.endsWith('/') && !on.has('-d')) continue;
    r.out(`${on.has('-n') ? 'Would remove' : 'Removing'} ${p}\n`);
    if (!on.has('-n')) for (const f of untracked) if (f === p || f.startsWith(p)) repo.writeFile(f, null);
  }
}

function reset(r: Run) {
  const { on, rest, paths } = parse(r.args, 'reset', ['--soft', '--mixed', '--hard', '-q']);
  const repo = open(r);
  const id = rest[0] && !paths ? repo.resolve(rest[0]) : repo.head;
  if (paths || (rest[0] && !id)) return restore({ ...r, args: ['--staged', ...rest.filter((x) => x !== 'HEAD'), ...(paths ?? [])] });
  if (!id) throw new GitError(`fatal: Failed to resolve 'HEAD' as a valid ref.`);
  const target = repo.commitTree(id);
  if (on.has('--hard')) {
    const tracked = new Set([...repo.index().files.keys(), ...repo.index().conflicts.keys(), ...repo.commitTree(repo.head).keys()]);
    for (const p of tracked) if (!target.has(p)) repo.writeFile(p, null);
    target.forEach((e, p) => repo.writeFile(p, e));
  }
  repo.head = id;
  if (!on.has('--soft')) repo.saveIndex(target);
  repo.drop('MERGE_HEAD');
  repo.drop('MERGE_MSG');
  if (on.has('--hard')) r.out(`HEAD is now at ${short(id)} ${subject(repo.commit(id))}\n`);
  else if (!on.has('--soft')) {
    const left = workDiff(repo, target);
    if (left.length) r.out(`Unstaged changes after reset:\n${left.map((d) => `${d.after ? 'M' : 'D'}\t${d.path}\n`).join('')}`);
  }
}

/* ---------- ブランチ ---------- */

/** 作業ツリーを別のコミットの状態に切り替える。書きかけの変更が消えてしまうなら断る */
function moveTo(repo: Repo, id: string, action: string) {
  const from = repo.commitTree(repo.head);
  const to = repo.commitTree(id);
  const { files, conflicts } = repo.index();
  if (conflicts.size) throw new GitError(`${[...conflicts.keys()].map((p) => `${p}: needs merge\n`).join('')}error: you need to resolve your current index first`, 1);
  const moving = treeDiff(repo, from, to);
  const dirty = moving.filter((d) => {
    const e = files.get(d.path);
    const target = d.after?.id;
    if (d.before) return e?.id !== target && (e?.id !== d.before.id || (repo.fs.isFile(repo.full(d.path)) ? !repo.same(d.path, d.before) : false));
    return e ? e.id !== target : repo.fs.isFile(repo.full(d.path));
  });
  const tracked = dirty.filter((d) => files.has(d.path));
  const loose = dirty.filter((d) => !files.has(d.path));
  if (tracked.length) throw new GitError(`error: Your local changes to the following files would be overwritten by ${action}:\n${tracked.map((d) => `\t${d.path}\n`).join('')}Please commit your changes or stash them before you ${action === 'merge' ? 'merge' : 'switch branches'}.\nAborting`, 1);
  if (loose.length) throw new GitError(`error: The following untracked working tree files would be overwritten by ${action}:\n${loose.map((d) => `\t${d.path}\n`).join('')}Please move or remove them before you ${action === 'merge' ? 'merge' : 'switch branches'}.\nAborting`, 1);
  for (const d of moving) {
    repo.writeFile(d.path, d.after);
    if (d.after) files.set(d.path, d.after);
    else files.delete(d.path);
  }
  repo.saveIndex(files);
}

function createBranch(repo: Repo, name: string, id: string | null) {
  if (!/^(?!-)[^\s~^:?*[\\]+$/.test(name) || name.includes('..') || name.endsWith('/') || name === 'HEAD') throw new GitError(`fatal: '${name}' is not a valid branch name`);
  if (repo.ref(`refs/heads/${name}`)) throw new GitError(`fatal: a branch named '${name}' already exists`);
  if (id) repo.setRef(`refs/heads/${name}`, id);
}

function switchTo(r: Run) {
  const { on, value, rest } = parse(r.args, 'switch', ['--detach'], ['-c', '--create']);
  const repo = open(r);
  const created = value['-c'] ?? value['--create'];
  const previous = repo.branch;
  if (repo.merging) throw new GitError(`fatal: cannot switch branch while merging\nConsider "git merge --quit" or "git worktree add".`);
  const remember = () => previous && repo.put('PREV_BRANCH', previous);
  if (created) {
    const start = rest[0] ? need(repo, rest[0]) : repo.head;
    createBranch(repo, created, start);
    if (rest[0] && start) moveTo(repo, start, 'checkout');
    remember();
    repo.branch = created;
    r.out(`Switched to a new branch '${created}'\n`);
    return;
  }
  let name = rest[0];
  if (name === '-') name = repo.ref('PREV_BRANCH') ?? '-';
  if (!name) throw new GitError('fatal: missing branch or commit argument');
  if (name === previous) {
    r.out(`Already on '${name}'\n${tracking(repo)}`);
    return;
  }
  let id = repo.ref(`refs/heads/${name}`);
  if (on.has('--detach')) {
    id = need(repo, name);
    moveTo(repo, id, 'checkout');
    remember();
    repo.detach(id);
    r.out(`HEAD is now at ${short(id)} ${subject(repo.commit(id))}\n`);
    return;
  }
  let note = '';
  if (!id && repo.ref(`refs/remotes/origin/${name}`)) {
    id = repo.ref(`refs/remotes/origin/${name}`)!;
    createBranch(repo, name, id);
    follow(repo, name, 'origin', name);
    note = `branch '${name}' set up to track 'origin/${name}'.\n`;
  }
  if (!id) throw new GitError(repo.resolve(name) ? `fatal: a branch is expected, got commit '${name}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.` : `fatal: invalid reference: ${name}`);
  moveTo(repo, id, 'checkout');
  remember();
  repo.branch = name;
  const { files } = repo.index();
  const kept = [...treeDiff(repo, repo.commitTree(id), files), ...workDiff(repo, files)];
  r.out([...new Map(kept.map((d) => [d.path, `${!d.before ? 'A' : d.after ? 'M' : 'D'}\t${d.path}\n`])).values()].join(''));
  r.out(`${note}Switched to ${note ? 'a new branch' : 'branch'} '${name}'\n${tracking(repo)}`);
}

/** 昔からある checkout は、switch と restore に振り分ける */
function checkout(r: Run) {
  const { value, rest, paths } = parse(r.args, 'checkout', [], ['-b']);
  if (value['-b']) return switchTo({ ...r, args: ['-c', value['-b'], ...rest] });
  if (paths) return restore({ ...r, args: [...(rest[0] ? ['--source', rest[0]] : []), ...paths] });
  const repo = open(r);
  const name = rest[0] ?? '';
  if (name === '-' || repo.ref(`refs/heads/${name}`) || repo.ref(`refs/remotes/origin/${name}`)) return switchTo({ ...r, args: [name] });
  if (repo.resolve(name)) return switchTo({ ...r, args: ['--detach', name] });
  return restore({ ...r, args: rest });
}

function branch(r: Run) {
  const { on, rest } = parse(r.args, 'branch', ['-a', '-r', '-d', '-D', '-v', '-m', '-M', '--show-current']);
  const repo = open(r);
  if (on.has('--show-current')) {
    r.out(repo.branch === null ? '' : `${repo.branch}\n`);
    return;
  }
  if (on.has('-m') || on.has('-M')) {
    const [from, to] = rest.length > 1 ? rest : [repo.branch ?? '', rest[0] ?? ''];
    const id = repo.ref(`refs/heads/${from}`);
    if (from !== to) createBranch(repo, to, id);
    if (id && from !== to) repo.drop(`refs/heads/${from}`);
    if (repo.branch === from) repo.branch = to;
    return;
  }
  if (on.has('-d') || on.has('-D')) {
    for (const name of rest) {
      const id = repo.ref(`refs/heads/${name}`);
      if (!id) throw new GitError(`error: branch '${name}' not found`, 1);
      if (name === repo.branch) throw new GitError(`error: cannot delete branch '${name}' used by worktree at '${repo.root}'`, 1);
      const merged = repo.head && repo.ancestors(repo.head).has(id);
      if (!merged && !on.has('-D')) throw new GitError(`error: the branch '${name}' is not fully merged.\nhint: If you are sure you want to delete it, run 'git branch -D ${name}'`, 1);
      repo.drop(`refs/heads/${name}`);
      r.out(`Deleted branch ${name} (was ${short(id)}).\n`);
    }
    return;
  }
  if (rest.length) {
    createBranch(repo, rest[0], need(repo, rest[1] ?? 'HEAD'));
    return;
  }
  const wide = Math.max(0, ...repo.refs('refs/heads').map((n) => n.length));
  const row = (name: string, id: string, mark = ' ') => `${mark} ${on.has('-v') ? name.padEnd(wide) : name}${on.has('-v') ? ` ${short(id)} ${subject(repo.commit(id))}` : ''}\n`;
  if (repo.branch === null) r.out(row(`(HEAD detached at ${short(repo.head!)})`, repo.head!, '*'));
  if (!on.has('-r')) for (const n of repo.refs('refs/heads')) r.out(row(n, repo.ref(`refs/heads/${n}`)!, n === repo.branch ? '*' : ' '));
  if (on.has('-a') || on.has('-r')) for (const n of repo.refs('refs/remotes')) r.out(row(on.has('-a') ? `remotes/${n}` : n, repo.ref(`refs/remotes/${n}`)!));
}

/* ---------- マージ ---------- */

/** 3つの tree を合わせる。結果はステージと作業ツリーに書き込む */
function mergeTrees(repo: Repo, base: Tree, ours: Tree, theirs: Tree, labels: { ours: string; theirs: string }): { files: Tree; conflicts: Map<string, Conflict>; notes: string } {
  const files: Tree = new Map();
  const conflicts = new Map<string, Conflict>();
  let notes = '';
  const paths = [...new Set([...base.keys(), ...ours.keys(), ...theirs.keys()])].sort(byName);
  const work: [string, Entry | null, string][] = [];
  for (const p of paths) {
    const [o, a, b] = [base.get(p) ?? null, ours.get(p) ?? null, theirs.get(p) ?? null];
    if (a?.id === b?.id || o?.id === b?.id) {
      if (a) files.set(p, a);
      continue;
    }
    if (o?.id === a?.id) {
      if (b) files.set(p, b);
      work.push([p, b, repo.blob(b)]);
      continue;
    }
    if (!a || !b) {
      conflicts.set(p, { base: o, ours: a, theirs: b });
      const [gone, kept] = a ? [labels.theirs, labels.ours] : [labels.ours, labels.theirs];
      notes += `CONFLICT (modify/delete): ${p} deleted in ${gone} and modified in ${kept}.  Version ${kept} of ${p} left in tree.\n`;
      work.push([p, a ?? b, repo.blob(a ?? b)]);
      continue;
    }
    const m = merge3(repo.blob(o), repo.blob(a), repo.blob(b), labels);
    notes += `Auto-merging ${p}\n`;
    if (m.conflict) {
      conflicts.set(p, { base: o, ours: a, theirs: b });
      notes += `CONFLICT (${o ? 'content' : 'add/add'}): Merge conflict in ${p}\n`;
    } else files.set(p, { mode: a.mode, id: repo.saveBlob(m.text) });
    work.push([p, a, m.text]);
  }
  const { files: index } = repo.index();
  const dirty = work.filter(([p]) => (index.has(p) ? !repo.same(p, ours.get(p)) : repo.fs.isFile(repo.full(p)))).map(([p]) => p);
  if (dirty.length) throw new GitError(`error: Your local changes to the following files would be overwritten by merge:\n${dirty.map((p) => `\t${p}\n`).join('')}Please commit your changes or stash them before you merge.\nAborting`, 1);
  for (const [p, e, text] of work) repo.writeFile(p, e, text);
  repo.saveIndex(files, conflicts);
  return { files, conflicts, notes };
}

function merge(r: Run) {
  const { on, value, rest } = parse(r.args, 'merge', ['--abort', '--no-ff', '--ff-only', '--no-edit', '--continue'], ['-m']);
  const repo = open(r);
  if (on.has('--abort')) {
    if (!repo.merging) throw new GitError('fatal: There is no merge to abort (MERGE_HEAD missing).');
    return reset({ ...r, args: ['--hard'], out: () => {} });
  }
  if (on.has('--continue')) return commit({ ...r, args: [] });
  if (!rest[0]) throw new GitError('fatal: マージするブランチの名前を指定してください');
  const id = repo.resolve(rest[0]);
  if (!id) throw new GitError(`merge: ${rest[0]} - not something we can merge`, 1);
  const isRemote = !repo.ref(`refs/heads/${rest[0]}`) && !!repo.ref(`refs/remotes/${rest[0]}`);
  const into = repo.branch === 'main' || repo.branch === 'master' ? '' : ` into ${repo.branch}`;
  return mergeCommit(r, repo, id, rest[0], value['-m'] ?? `Merge ${isRemote ? 'remote-tracking branch' : 'branch'} '${rest[0]}'${into}`, on);
}

function mergeCommit(r: Run, repo: Repo, id: string, name: string, message: string, on: Set<string>): number {
  const { head } = repo;
  if (repo.index().conflicts.size)
    throw new GitError("error: Merging is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add/rm <file>'\nhint: as appropriate to mark resolution and make a commit.\nfatal: Exiting because of an unresolved conflict.");
  if (repo.merging) throw new GitError('fatal: You have not concluded your merge (MERGE_HEAD exists).\nPlease, commit your changes before you merge.');
  if (!head) {
    moveTo(repo, id, 'merge');
    repo.head = id;
    return 0;
  }
  if (repo.ancestors(head).has(id)) {
    r.out('Already up to date.\n');
    return 0;
  }
  const base = repo.mergeBase(head, id);
  if (base === head && !on.has('--no-ff')) {
    const diffs = treeDiff(repo, repo.commitTree(head), repo.commitTree(id));
    r.out(`Updating ${short(head)}..${short(id)}\n`);
    moveTo(repo, id, 'merge');
    repo.head = id;
    r.out(`Fast-forward\n${stat(diffs)}${modes(diffs)}`);
    return 0;
  }
  if (on.has('--ff-only')) throw new GitError('fatal: Not possible to fast-forward, aborting.');
  if (!base) throw new GitError('fatal: refusing to merge unrelated histories');
  const who = identity(r, repo);
  const ours = repo.commitTree(head);
  const { files, conflicts, notes } = mergeTrees(repo, repo.commitTree(base), ours, repo.commitTree(id), { ours: 'HEAD', theirs: name });
  r.out(notes);
  if (conflicts.size) {
    repo.setRef('MERGE_HEAD', id);
    repo.put('MERGE_MSG', `${message}\n`);
    r.out('Automatic merge failed; fix conflicts and then commit the result.\n');
    return 1;
  }
  repo.head = repo.saveCommit({ ...who, tree: repo.saveTree(files), parents: [head, id], message });
  const diffs = treeDiff(repo, ours, files);
  r.out(`Merge made by the 'ort' strategy.\n${stat(diffs)}${modes(diffs)}`);
  return 0;
}

function revert(r: Run) {
  const { rest } = parse(r.args, 'revert', ['--no-edit']);
  const repo = open(r);
  const c = repo.commit(need(repo, rest[0] ?? 'HEAD'));
  if (c.parents.length > 1) throw new GitError('error: マージコミットの revert には、この練習用ターミナルでは対応していません');
  const { files, conflicts, notes } = mergeTrees(repo, repo.commitTree(c.id), repo.commitTree(repo.head), repo.commitTree(c.parents[0] ?? null), { ours: 'HEAD', theirs: `parent of ${short(c.id)} (${subject(c)})` });
  if (conflicts.size) {
    r.out(`${notes}error: could not revert ${short(c.id)}... ${subject(c)}\nhint: 直したあとに git add と git commit -m を使ってください\n`);
    return 1;
  }
  const before = repo.head!;
  const message = `Revert "${subject(c)}"\n\nThis reverts commit ${c.id}.`;
  const id = repo.saveCommit({ ...identity(r, repo), tree: repo.saveTree(files), parents: [before], message });
  repo.head = id;
  const diffs = treeDiff(repo, repo.commitTree(before), files);
  r.out(`[${repo.branch ?? 'detached HEAD'} ${short(id)}] ${message.split('\n')[0]}\n${total(diffs)}${modes(diffs)}`);
}

/* ---------- GitHub とのやり取り ---------- */

function remoteRepo(fs: VirtualFs, url: string): Repo {
  const m = /^(?:https:\/\/github\.com\/|git@github\.com:)([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(url);
  if (!m) throw new GitError(`fatal: この練習用ターミナルでは、https://github.com/ユーザー名/リポジトリ名.git の形の URL だけが使えます: ${url}`);
  const dir = `/.github.com/${m[1]}/${m[2]}.git`;
  return new Repo(fs, dir, dir);
}
const exists = (repo: Repo) => repo.fs.isFile(`${repo.dir}/HEAD`);

function copyObjects(from: Repo, to: Repo) {
  const base = `${from.dir}/objects/`;
  for (const [p, text] of [...from.fs.files]) if (p.startsWith(base)) to.put(`objects/${p.slice(base.length)}`, text);
}
function follow(repo: Repo, branch: string, remote: string, name: string) {
  repo.setConfig(`branch.${branch}.remote`, remote);
  repo.setConfig(`branch.${branch}.merge`, `refs/heads/${name}`);
}
function urlOf(repo: Repo, name: string): string {
  const url = repo.config(`remote.${name}.url`);
  if (!url) throw new GitError(`fatal: '${name}' does not appear to be a git repository\nfatal: Could not read from remote repository.\n\nPlease make sure you have the correct access rights\nand the repository exists.`);
  return url;
}

function remote(r: Run) {
  const { on, rest } = parse(r.args, 'remote', ['-v']);
  const repo = open(r);
  const [sub, name, url] = rest;
  const names = [...(repo.fs.read(`${repo.dir}/config`) ?? '').matchAll(/^\[remote "(.*)"\]/gm)].map((m) => m[1]);
  if (!sub) r.out(names.map((n) => (on.has('-v') ? `${n}\t${urlOf(repo, n)} (fetch)\n${n}\t${urlOf(repo, n)} (push)\n` : `${n}\n`)).join(''));
  else if (sub === 'add' && name && url) {
    if (names.includes(name)) throw new GitError(`error: remote ${name} already exists.`, 3);
    repo.setConfig(`remote.${name}.url`, url);
  } else if (sub === 'set-url' && name && url) {
    urlOf(repo, name);
    repo.setConfig(`remote.${name}.url`, url);
  } else throw new GitError('error: 使えるのは git remote -v・git remote add 名前 URL・git remote set-url 名前 URL です', 129);
}

const REJECTED = `hint: Updates were rejected because the remote contains work that you do not
hint: have locally. This is usually caused by another repository pushing to
hint: the same ref. If you want to integrate the remote changes, use
hint: 'git pull' before pushing again.
hint: See the 'Note about fast-forwards' in 'git push --help' for details.`;

function push(r: Run) {
  const { on, rest } = parse(r.args, 'push', ['-u', '--set-upstream', '-f', '--force', '--force-with-lease']);
  const repo = open(r);
  const up = repo.upstream();
  const local = (rest[1] === 'HEAD' ? repo.branch : rest[1]) ?? repo.branch;
  if (!local) throw new GitError('fatal: You are not currently on a branch.');
  if (!rest[1] && !up) {
    if (!rest[0]) urlOf(repo, 'origin');
    throw new GitError(`fatal: The current branch ${local} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream origin ${local}\n`);
  }
  const to = rest[0] ?? up?.remote ?? 'origin';
  const url = urlOf(repo, to);
  const target = remoteRepo(repo.fs, url);
  const id = repo.ref(`refs/heads/${local}`);
  if (!id) throw new GitError(`error: src refspec ${local} does not match any\nerror: failed to push some refs to '${url}'`, 1);
  // 練習用なので、GitHub 側のリポジトリは、まだなければ空のものがあることにする
  if (!exists(target)) target.init();
  const old = target.ref(`refs/heads/${local}`);
  const force = on.has('-f') || on.has('--force') || on.has('--force-with-lease');
  if (old && !force && !repo.ancestors(id).has(old)) {
    const known = repo.fs.isFile(`${repo.dir}/objects/${old.slice(0, 2)}/${old.slice(2)}`);
    throw new GitError(
      `To ${url}\n ! [rejected]        ${local} -> ${local} (${known ? 'non-fast-forward' : 'fetch first'})\nerror: failed to push some refs to '${url}'\n${known ? "hint: Updates were rejected because the tip of your current branch is behind\nhint: its remote counterpart. If you want to integrate the remote changes,\nhint: use 'git pull' before pushing again.\nhint: See the 'Note about fast-forwards' in 'git push --help' for details." : REJECTED}`,
      1,
    );
  }
  if (old === id) r.out('Everything up-to-date\n');
  else {
    copyObjects(repo, target);
    target.setRef(`refs/heads/${local}`, id);
    if (target.refs('refs/heads').length === 1) target.branch = local;
    const plus = old && !repo.ancestors(id).has(old);
    r.out(`To ${url}\n${old ? ` ${plus ? '+' : ' '} ${short(old)}..${plus ? '.' : ''}${short(id)}  ${local} -> ${local}${plus ? ' (forced update)' : ''}` : ` * [new branch]      ${local} -> ${local}`}\n`);
  }
  repo.setRef(`refs/remotes/${to}/${local}`, id);
  if (on.has('-u') || on.has('--set-upstream')) {
    follow(repo, local, to, local);
    r.out(`branch '${local}' set up to track '${to}/${local}'.\n`);
  }
}

function fetchFrom(r: Run, repo: Repo, name: string) {
  const url = urlOf(repo, name);
  const source = remoteRepo(repo.fs, url);
  if (!exists(source)) throw new GitError(`remote: Repository not found.\nfatal: repository '${url}' not found`);
  let said = false;
  for (const b of source.refs('refs/heads')) {
    const id = source.ref(`refs/heads/${b}`)!;
    const old = repo.ref(`refs/remotes/${name}/${b}`);
    if (old === id) continue;
    copyObjects(source, repo);
    if (!said) r.out(`From ${url.replace(/\.git$/, '')}\n`);
    said = true;
    r.out(old ? `   ${short(old)}..${short(id)}  ${b.padEnd(10)} -> ${name}/${b}\n` : ` * [new branch]      ${b.padEnd(10)} -> ${name}/${b}\n`);
    repo.setRef(`refs/remotes/${name}/${b}`, id);
  }
}
function fetch(r: Run) {
  const { rest } = parse(r.args, 'fetch', ['--all', '-p', '--prune']);
  const repo = open(r);
  fetchFrom(r, repo, rest[0] ?? repo.upstream()?.remote ?? 'origin');
}

function pull(r: Run) {
  const { on, rest } = parse(r.args, 'pull', ['--no-rebase', '--rebase', '--ff-only', '--no-edit', '--no-ff']);
  if (on.has('--rebase')) throw new GitError('error: --rebase には、この練習用ターミナルでは対応していません（--no-rebase を使ってください）', 129);
  const repo = open(r);
  const up = repo.upstream();
  const name = rest[0] ?? up?.remote ?? 'origin';
  if (!rest[1] && !up) {
    urlOf(repo, name);
    throw new GitError(`There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.\n\n    git pull <remote> <branch>\n\nIf you wish to set tracking information for this branch you can do so with:\n\n    git branch --set-upstream-to=${name}/<branch> ${repo.branch}\n`, 1);
  }
  const b = rest[1] ?? up!.name;
  fetchFrom(r, repo, name);
  const id = repo.ref(`refs/remotes/${name}/${b}`);
  if (!id) throw new GitError(`fatal: couldn't find remote ref ${b}`);
  const { head } = repo;
  const diverged = head && !repo.ancestors(head).has(id) && !repo.ancestors(id).has(head);
  if (diverged && !on.has('--no-rebase') && !on.has('--no-ff') && !on.has('--ff-only') && repo.config('pull.rebase') !== 'false')
    throw new GitError(
      `hint: You have divergent branches and need to specify how to reconcile them.\nhint: You can do so by running one of the following commands sometime before\nhint: your next pull:\nhint:\nhint:   git config pull.rebase false  # merge\nhint:   git config pull.rebase true   # rebase\nhint:   git config pull.ff only       # fast-forward only\nhint:\nhint: You can replace "git config" with "git config --global" to set a default\nhint: preference for all repositories. You can also pass --rebase, --no-rebase,\nhint: or --ff-only on the command line to override the configured default per\nhint: invocation.\nfatal: Need to specify how to reconcile divergent branches.`,
    );
  return mergeCommit(r, repo, id, id, `Merge branch '${b}' of ${urlOf(repo, name).replace(/\.git$/, '')}`, on);
}

function clone(r: Run) {
  const { rest } = parse(r.args, 'clone', []);
  const { fs } = r.c.shell;
  const url = rest[0];
  if (!url) throw new GitError('fatal: You must specify a repository to clone.', 129);
  const source = remoteRepo(fs, url);
  const name = rest[1] ?? basename(source.dir).replace(/\.git$/, '');
  const root = r.c.shell.resolve(name);
  if (fs.exists(root) && fs.under(root).length > 1) throw new GitError(`fatal: destination path '${name}' already exists and is not an empty directory.`);
  r.out(`Cloning into '${name}'...\n`);
  if (!exists(source)) throw new GitError(`remote: Repository not found.\nfatal: repository '${url}' not found`);
  fs.mkdirp(root);
  const repo = new Repo(fs, root);
  repo.init();
  repo.setConfig('remote.origin.url', url);
  copyObjects(source, repo);
  for (const b of source.refs('refs/heads')) repo.setRef(`refs/remotes/origin/${b}`, source.ref(`refs/heads/${b}`)!);
  const main = source.branch ?? 'main';
  const id = source.ref(`refs/heads/${main}`);
  repo.branch = main;
  if (!id) {
    r.out('warning: You appear to have cloned an empty repository.\n');
    return;
  }
  follow(repo, main, 'origin', main);
  moveTo(repo, id, 'checkout');
  repo.setRef(`refs/heads/${main}`, id);
}

const cleaned =
  (f: (r: Run) => number | void) =>
  (r: Run): number | void => {
    try {
      return f(r);
    } finally {
      r.c.shell.fs.remove(normalizePath(SCRATCH));
    }
  };

const GIT: Record<string, (r: Run) => number | void> = Object.fromEntries(
  Object.entries({
    init, config, status, add, commit, log, show, diff, restore, rm, clean, reset, revert, branch, checkout, merge, remote, push, fetch, pull, clone, grep,
    switch: switchTo,
    'cat-file': catFile,
    'rev-parse': (r: Run): void => void r.out(`${need(open(r), r.args.at(-1) ?? 'HEAD')}\n`),
  }).map(([name, f]) => [name, cleaned(f)]),
);
