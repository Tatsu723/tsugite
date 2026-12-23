/** npm・npx・tsc のまねをする。インターネットにはつながず、入れられるパッケージは TypeScript だけ */
import { basename, dirname, normalizePath } from './fs';
import type { Context } from './shell';

const PACKAGES: Record<string, string> = { typescript: '5.9.3', zod: '4.1.13', '@types/node': '24.10.1' };

type PackageJson = {
  name?: string;
  version?: string;
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const toJson = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

/** 今いるフォルダから上へたどって、package.json のあるフォルダを探す */
function findUp(c: Context, name: string): string | null {
  for (let d = c.shell.cwd; ; d = dirname(d)) {
    if (c.shell.fs.isFile(normalizePath(`${d}/${name}`))) return d;
    if (d === '/') return null;
  }
}

function readPackage(c: Context, dir: string): PackageJson | null {
  try {
    return JSON.parse(c.shell.fs.read(`${dir}/package.json`) ?? '') as PackageJson;
  } catch (e) {
    c.err(`npm error code EJSONPARSE\nnpm error JSON.parse ${dir}/package.json の書き方がおかしいようです\nnpm error JSON.parse ${(e as Error).message}\n`);
    return null;
  }
}

export async function npm(c: Context): Promise<number> {
  const [sub, ...rest] = c.args;
  switch (sub) {
    case '-v':
    case '--version':
      c.out('11.6.1\n');
      return 0;
    case 'init':
      return init(c, rest);
    case 'install':
    case 'i':
    case 'ci':
      return install(c, rest);
    case 'run':
    case 'run-script':
      return runScript(c, rest);
    case 'start':
    case 'test':
      return runScript(c, [sub, ...rest]);
    default:
      c.err(`npm: この練習用ターミナルで使えるのは npm init -y・npm install・npm run・npm start・npm test・npm -v です\n`);
      return 1;
  }
}

function init(c: Context, args: string[]): number {
  if (!args.includes('-y') && !args.includes('--yes')) {
    c.err('npm: この練習用ターミナルでは、質問に答えずに作る「npm init -y」を使ってください\n');
    return 1;
  }
  const { cwd, fs } = c.shell;
  const path = normalizePath(`${cwd}/package.json`);
  const old = fs.isFile(path) ? readPackage(c, cwd) : {};
  if (!old) return 1;
  const json = toJson({
    name: basename(cwd).toLowerCase(),
    version: '1.0.0',
    description: '',
    main: 'index.js',
    scripts: { test: 'echo "Error: no test specified" && exit 1' },
    keywords: [],
    author: '',
    license: 'ISC',
    ...old,
  });
  fs.files.set(path, json);
  c.out(`Wrote to ${path}:\n\n${json}\n`);
  return 0;
}

function install(c: Context, args: string[]): number {
  const dev = args.some((a) => a === '-D' || a === '--save-dev');
  const unknown = args.find((a) => a.startsWith('-') && !['-D', '--save-dev', '-S', '--save'].includes(a));
  if (unknown) {
    c.err(`npm: ${unknown} には、この練習用ターミナルでは対応していません\n`);
    return 1;
  }
  const names = args.filter((a) => !a.startsWith('-')).map((a) => a.replace(/(?<=.)@[^@/]*$/, ''));
  const missing = names.find((n) => !Object.hasOwn(PACKAGES, n));
  if (missing) {
    c.err(`npm: この練習用ターミナルはインターネットにつながっていないので、${missing} は入れられません（使えるのは typescript と zod です）\n`);
    return 1;
  }
  const dir = findUp(c, 'package.json') ?? c.shell.cwd;
  const { fs } = c.shell;
  if (!names.length && !fs.isFile(`${dir}/package.json`)) {
    c.err(`npm error code ENOENT\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '${dir}/package.json'\n`);
    return 1;
  }
  const pkg = fs.isFile(`${dir}/package.json`) ? readPackage(c, dir) : {};
  if (!pkg) return 1;
  if (names.length) {
    const key = dev ? 'devDependencies' : 'dependencies';
    const other = dev ? 'dependencies' : 'devDependencies';
    for (const n of names) {
      pkg[key] = { ...pkg[key], [n]: `^${PACKAGES[n]}` };
      if (pkg[other]) delete pkg[other][n];
    }
    if (pkg[other] && !Object.keys(pkg[other]).length) delete pkg[other];
    fs.files.set(normalizePath(`${dir}/package.json`), toJson(pkg));
  }
  const all = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((n) => Object.hasOwn(PACKAGES, n));
  let added = 0;
  for (const n of all) {
    const home = normalizePath(`${dir}/node_modules/${n}`);
    if (fs.isDir(home)) continue;
    fs.mkdirp(home);
    fs.files.set(`${home}/package.json`, toJson({ name: n, version: PACKAGES[n] }));
    added++;
  }
  const lock = { name: pkg.name, lockfileVersion: 3, packages: Object.fromEntries(all.map((n) => [`node_modules/${n}`, { version: PACKAGES[n] }])) };
  fs.files.set(normalizePath(`${dir}/package-lock.json`), toJson(lock));
  const s = (n: number) => `${n} package${n === 1 ? '' : 's'}`;
  c.out(`\n${added ? `added ${s(added)}, and audited` : 'up to date, audited'} ${s(all.length + 1)} in 1s\n\nfound 0 vulnerabilities\n`);
  return 0;
}

async function runScript(c: Context, [name, ...extra]: string[]): Promise<number> {
  const dir = findUp(c, 'package.json');
  if (!dir) {
    c.err(`npm error code ENOENT\nnpm error enoent Could not read package.json: Error: ENOENT: no such file or directory, open '${c.shell.cwd}/package.json'\n`);
    return 1;
  }
  const pkg = readPackage(c, dir);
  if (!pkg) return 1;
  const scripts = pkg.scripts ?? {};
  if (!name) {
    c.out(`Scripts available in ${pkg.name ?? basename(dir)}:\n${Object.entries(scripts).map(([k, v]) => `  ${k}\n    ${v}\n`).join('')}`);
    return 0;
  }
  if (!Object.hasOwn(scripts, name)) {
    c.err(`npm error Missing script: "${name}"\nnpm error\nnpm error To see a list of scripts, run:\nnpm error   npm run\n`);
    return 1;
  }
  const args = extra.filter((a) => a !== '--').map((a) => ` '${a.replace(/'/g, `'\\''`)}'`).join('');
  const line = scripts[name] + args;
  c.out(`\n> ${pkg.name ?? basename(dir)}@${pkg.version ?? ''} ${name}\n> ${line}\n\n`);
  if (npmDepth >= 5) {
    c.err('npm: scripts が自分自身を呼び続けています\n');
    return 1;
  }
  // scripts は、package.json のあるフォルダで動く別のシェル。ファイルは共有し、移動は持ち越さない
  const { shell } = c;
  const before = { cwd: shell.cwd, localBin: shell.localBin };
  shell.cwd = dir;
  shell.localBin = true;
  npmDepth++;
  try {
    return await shell.run(line, c.out, c.err, c.signal);
  } finally {
    npmDepth--;
    Object.assign(shell, before);
  }
}
let npmDepth = 0;

export async function npx(c: Context): Promise<number> {
  const [name, ...args] = c.args;
  if (name !== 'tsc') {
    c.err('npx: この練習用ターミナルで使えるのは npx tsc だけです\n');
    return 1;
  }
  return tsc({ ...c, args });
}

const TSCONFIG = `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true
  }
}
`;

function typescriptInstalled(c: Context): boolean {
  for (let d = c.shell.cwd; ; d = dirname(d)) {
    if (c.shell.fs.isDir(normalizePath(`${d}/node_modules/typescript`))) return true;
    if (d === '/') return false;
  }
}

export async function tsc(c: Context): Promise<number> {
  const { fs } = c.shell;
  if (!typescriptInstalled(c)) {
    c.err('                This is not the tsc command you are looking for\n\nTypeScript が入っていないようです。先に npm install -D typescript を実行しましょう。\n');
    return 1;
  }
  const flags = c.args.filter((a) => a.startsWith('-'));
  const named = c.args.filter((a) => !a.startsWith('-'));
  const bad = flags.find((f) => !['--init', '--noEmit', '-v', '--version'].includes(f));
  if (bad) {
    c.err(`tsc: ${bad} には、この練習用ターミナルでは対応していません（使えるのは --init・--noEmit・-v です）\n`);
    return 1;
  }
  if (flags.includes('-v') || flags.includes('--version')) {
    c.out(`Version ${PACKAGES.typescript}\n`);
    return 0;
  }
  if (flags.includes('--init')) {
    const path = c.shell.resolve('tsconfig.json');
    if (fs.isFile(path)) {
      c.err(`error TS5054: A 'tsconfig.json' file is already defined at: '${path}'.\n`);
      return 1;
    }
    fs.files.set(path, TSCONFIG);
    c.out('\nCreated a new tsconfig.json\n\n');
    return 0;
  }

  let root = c.shell.cwd;
  let options: { rootDir?: string; outDir?: string; noEmit?: boolean; noEmitOnError?: boolean } = {};
  let sources: string[];
  if (named.length) {
    sources = named.map((n) => c.shell.resolve(n));
    const i = sources.findIndex((p) => !fs.isFile(p));
    if (i !== -1) {
      c.out(`error TS6053: File '${named[i]}' not found.\n`);
      return 1;
    }
  } else {
    const found = findUp(c, 'tsconfig.json');
    if (!found) {
      c.out('tsconfig.json が見つかりません。npx tsc --init で作るか、npx tsc main.ts のようにファイルを指定しましょう。\n');
      return 1;
    }
    root = found;
    try {
      const text = (fs.read(`${root}/tsconfig.json`) ?? '').replace(/("(?:\\.|[^"\\])*")|\/\/.*|\/\*[\s\S]*?\*\//g, '$1').replace(/,(\s*[}\]])/g, '$1');
      options = (JSON.parse(text) as { compilerOptions?: typeof options }).compilerOptions ?? {};
    } catch (e) {
      c.out(`tsconfig.json - error: 書き方がおかしいようです（${(e as Error).message}）\n`);
      return 1;
    }
    const out = options.outDir ? normalizePath(`${root}/${options.outDir}`) : null;
    sources = fs
      .under(root)
      .filter((p) => p.endsWith('.ts') && !p.endsWith('.d.ts') && fs.isFile(p) && !p.slice(root.length).includes('/node_modules/') && !(out && p.startsWith(`${out}/`)));
    if (!sources.length) {
      c.out(`error TS18003: No inputs were found in config file '${root}/tsconfig.json'.\n\n\nFound 1 error.\n\n`);
      return 2;
    }
  }
  const rootDir = options.rootDir ? normalizePath(`${root}/${options.rootDir}`) : commonDir(sources);
  const outside = sources.find((p) => options.rootDir && !p.startsWith(`${rootDir}/`));
  if (outside) {
    c.out(`error TS6059: File '${outside}' is not under 'rootDir' '${rootDir}'. 'rootDir' is expected to contain all source files.\n\n\nFound 1 error.\n\n`);
    return 2;
  }

  const { js, diagnostics } = await c.shell.tools.compile(Object.fromEntries(sources.map((p) => [p, fs.read(p) ?? ''])));
  const rel = (p: string) => relative(c.shell.cwd, p);
  for (const d of diagnostics) {
    const line = (fs.read(d.file) ?? '').split('\n')[d.line - 1] ?? '';
    const gutter = String(d.line);
    c.out(`${rel(d.file)}:${d.line}:${d.column} - error TS${d.code}: ${d.message}\n\n${gutter} ${line}\n${' '.repeat(gutter.length + d.column)}~\n\n`);
  }
  if (diagnostics.length) {
    const places = new Set(diagnostics.map((d) => d.file));
    const at = places.size === 1 ? ` in ${rel(diagnostics[0].file)}:${diagnostics[0].line}` : ` in ${places.size} files`;
    c.out(`\nFound ${diagnostics.length} error${diagnostics.length === 1 ? '' : 's'}${at}\n\n`);
  }
  const noEmit = flags.includes('--noEmit') || options.noEmit;
  if (!noEmit && !(options.noEmitOnError && diagnostics.length)) {
    for (const p of sources) {
      const to = options.outDir ? normalizePath(`${root}/${options.outDir}`) + p.slice(rootDir.length) : p;
      const path = to.replace(/\.ts$/, '.js');
      fs.mkdirp(dirname(path));
      fs.files.set(path, js[p] ?? '');
    }
  }
  return diagnostics.length ? (noEmit ? 1 : 2) : 0;
}

function commonDir(paths: string[]): string {
  let dir = dirname(paths[0]);
  for (const p of paths) while (!p.startsWith(`${dir}/`)) dir = dirname(dir);
  return dir;
}

function relative(from: string, to: string): string {
  const a = from.split('/').filter(Boolean);
  const b = to.split('/').filter(Boolean);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/');
}
