/// <reference lib="webworker" />
/** 練習用ターミナルの node コマンド。1回の実行ごとに新しい Worker を作り、終わったら捨てる */
import { createNode, replaceImportMeta } from '../runtime/libs/node';
import { createSandbox, describeError } from '../runtime/sandbox';
import { basename, dirname, normalizePath } from './fs';
import { IMPORT_PATTERN, type NodeWorkerInput, type NodeWorkerMessage, type NodeWorkerRequest } from './protocol';

const post = (m: NodeWorkerMessage) => self.postMessage(m);

self.onmessage = async (e: MessageEvent<NodeWorkerRequest>) => {
  const { fs, js, cwd, entry, args, env, stdin, keyboard } = e.data;
  const files = new Map(fs.files);
  const dirs = new Set(fs.dirs);
  // キーボードからの入力は、必要になるたびに画面側へ頼む
  const waiting: ((line: string | null) => void)[] = [];
  self.onmessage = (ev: MessageEvent<NodeWorkerInput>) => waiting.shift()?.(ev.data.line);
  const readLine = () =>
    new Promise<string | null>((resolve) => {
      waiting.push(resolve);
      post({ type: 'read' });
    });
  const { modules, process, reading } = createNode(async () => {}, {
    cwd,
    files,
    dirs,
    env,
    stdin,
    readLine: keyboard ? readLine : undefined,
    write: (fd, text) => post({ type: 'out', fd, text }),
  });
  const libs: Record<string, object> = modules;
  if (Object.values(js).some((code) => /["']zod["']/.test(code)) && [...files.keys()].some((p) => p.endsWith('/node_modules/zod/package.json'))) libs.zod = await import('zod');
  process.argv = ['/usr/local/bin/node', entry, ...args];

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    post({ type: 'done', exitCode: Number(process.exitCode ?? 0) || 0, fs: { files: [...files], dirs: [...dirs] } });
  };
  /** Blob URL → 元のファイル。エラーの場所を、学習者のファイル名で表示するのに使う */
  const origins = new Map<string, string>();
  const crash = (err: unknown) => {
    if (finished) return;
    if (!(err instanceof Error && err.name === 'ProcessExit')) {
      process.stderr.write(`${describeError(err)}\n${stackOf(err, origins)}\nNode.js v24.11.0\n`);
      process.exitCode = 1;
    }
    finish();
  };

  const scope = globalThis as Record<string, unknown>;
  scope.__libs__ = libs;
  scope.process = process;
  const sandbox = createSandbox((l) => process[l.level === 'error' || l.level === 'warn' ? 'stderr' : 'stdout'].write(`${l.text}\n`), crash);
  Object.assign(globalThis, sandbox.globals);
  self.addEventListener('unhandledrejection', (ev) => {
    ev.preventDefault();
    crash(ev.reason);
  });
  self.addEventListener('error', (ev) => {
    ev.preventDefault();
    crash(ev.error ?? new Error(ev.message));
  });
  try {
    await import(/* @vite-ignore */ createBuilder(js, libs, origins)(entry));
    // 標準入力を読んでいる間は、終わらずに待つ
    do await sandbox.waitIdle();
    while (reading() && !finished);
    finish();
  } catch (err) {
    crash(err);
  }
};

function stackOf(err: unknown, origins: Map<string, string>): string {
  if (!(err instanceof Error) || !err.stack) return '';
  const lines: string[] = [];
  for (const m of err.stack.matchAll(/(blob:[^\s):]+:\/\/[^\s):]+(?::\d+)?\/[\w-]+)(:\d+:\d+)?/g)) {
    const path = origins.get(m[1]);
    // TypeScript のファイルは変換で行がずれることがあるので、ファイル名だけを出す
    if (path) lines.push(`    at file://${path}${path.endsWith('.ts') ? '' : (m[2] ?? '')}\n`);
  }
  return [...new Set(lines)].join('');
}

const toUrl = (code: string) => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));

/** import を、変換済みのファイルや模擬のモジュールの Blob URL に書き換える */
function createBuilder(js: Record<string, string>, libs: Record<string, object>, origins: Map<string, string>) {
  const urls: Record<string, string> = {};
  const visiting = new Set<string>();
  const notFound = (what: string, from: string) =>
    Object.assign(new Error(`Cannot find ${what} imported from ${from}`), { code: 'ERR_MODULE_NOT_FOUND' });

  const build = (path: string): string => {
    if (urls[path]) return urls[path];
    if (visiting.has(path)) throw new Error(`循環 import には、この練習用ターミナルでは対応していません: ${path}`);
    visiting.add(path);
    const code = replaceImportMeta(js[path], basename(path), dirname(path)).replace(IMPORT_PATTERN, (whole, head: string, q: string, spec: string) => {
      const lib = libs[spec] ? spec : libs[`node:${spec}`] ? `node:${spec}` : null;
      if (lib) return `${head}${q}${(urls[lib] ??= toUrl(libModule(lib, libs[lib])))}${q}`;
      if (spec.startsWith('.') || spec.startsWith('/')) {
        const target = normalizePath(spec.startsWith('/') ? spec : `${dirname(path)}/${spec}`);
        if (js[target] === undefined) throw notFound(`module '${target}'`, path);
        return `${head}${q}${build(target)}${q}`;
      }
      if (/^\w+:/.test(spec) && !spec.startsWith('node:')) return whole;
      throw spec.startsWith('node:') ? new Error(`${spec} は、この練習用ターミナルでは使えません`) : notFound(`package '${spec}'`, path);
    });
    urls[path] = toUrl(code);
    origins.set(urls[path], path);
    return urls[path];
  };
  return build;
}

function libModule(spec: string, lib: object): string {
  const names = Object.keys(lib).filter((k) => k !== 'default' && /^[A-Za-z_$][\w$]*$/.test(k));
  return [
    `const m = globalThis.__libs__[${JSON.stringify(spec)}];`,
    ...names.map((k, i) => `const _${i} = m[${JSON.stringify(k)}];`),
    `export { ${names.map((k, i) => `_${i} as ${k}`).join(', ')} };`,
    'export default m.default ?? m;',
  ].join('\n');
}
