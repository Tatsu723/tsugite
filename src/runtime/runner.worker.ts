/// <reference lib="webworker" />
/**
 * 学習者のコードを実行する Web Worker。
 * 実行のたびに新しい Worker を作り、終わったら（または時間切れなら）捨てる。
 * 無限ループはメインスレッド側のタイムアウトで terminate() して止める。
 */
import { loadLibs } from './libs';
import { replaceImportMeta } from './libs/node';
import { createSandbox, describeError } from './sandbox';
import { testsAppendix, type RunRequest, type WorkerMessage } from './protocol';
import { runTests } from './testRunner';

const post = (m: WorkerMessage) => self.postMessage(m);

self.onmessage = async (e: MessageEvent<RunRequest>) => {
  const { js, entry, tests, libs } = e.data;
  const reportError = (err: unknown) => {
    // process.exit() で止めたことは、エラーではない
    if (err instanceof Error && err.name === 'ProcessExit') return;
    post({ type: 'error', message: describeError(err) });
  };

  let results: Awaited<ReturnType<typeof runTests>> = [];
  try {
    const scope = globalThis as Record<string, unknown>;
    const fresh = (name: string) => import(/* @vite-ignore */ createModuleBuilder(js, entry, '', scope.__libs__ as Libs)(name));
    const { modules, process } = await loadLibs(libs, fresh);
    scope.__libs__ = modules;
    if (process) scope.process = process;
    // 画面のコードが使う window.addEventListener などを、Worker 自身で受ける
    if (libs?.includes('react')) scope.window = globalThis;

    const sandbox = createSandbox((line) => post({ type: 'log', line }), reportError);
    Object.assign(globalThis, sandbox.globals);
    self.addEventListener('unhandledrejection', (ev) => {
      ev.preventDefault();
      reportError(ev.reason);
    });
    post({ type: 'start' });

    const build = createModuleBuilder(js, entry, testsAppendix(tests, 'esm'), modules);
    const mod = await import(/* @vite-ignore */ build(entry));
    await sandbox.waitIdle();
    if (tests?.length) {
      results = await runTests(tests, mod.__tests__ ?? [], mod.__expected__ ?? []);
      await sandbox.waitIdle();
    }
  } catch (err) {
    reportError(err);
  }
  post({ type: 'done', tests: results });
};

type Libs = Record<string, Record<string, unknown>>;

const toUrl = (code: string) => URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));

/**
 * 各ファイルを Blob URL のモジュールにする。
 * - `import { add } from "./math"` のような相対 import は、対応する Blob URL に書き換える
 * - `import { useState } from "react"` のようなライブラリは、読み込み済みの本体を渡すモジュールに書き換える
 */
function createModuleBuilder(js: Record<string, string>, entry: string, appendix: string, libs: Libs) {
  const urls: Record<string, string> = {};
  const visiting = new Set<string>();
  const stem = (name: string) => name.replace(/^\.\//, '').replace(/\.(js|tsx?|mjs)$/, '');

  const resolve = (spec: string): string | undefined => Object.keys(js).find((name) => stem(name) === stem(spec));

  const build = (name: string): string => {
    if (urls[name]) return urls[name];
    if (visiting.has(name)) throw new Error(`循環 import には対応していません: ${name}`);
    visiting.add(name);
    let code = replaceImportMeta(js[name], name).replace(
      /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g,
      (whole, head: string, q: string, spec: string) => {
        if (libs[spec]) return `${head}${q}${(urls[spec] ??= toUrl(libModule(spec, libs[spec])))}${q}`;
        if (!spec.startsWith('./')) return whole;
        if (spec.endsWith('.css')) return `${head}${q}${(urls['.css'] ??= toUrl(CSS_MODULE))}${q}`;
        const target = resolve(spec);
        if (!target) throw new Error(`モジュール "${spec}" が見つかりません`);
        return `${head}${q}${build(target)}${q}`;
      },
    );
    if (name === entry) code += appendix;
    urls[name] = toUrl(code);
    return urls[name];
  };
  return build;
}

/** CSS Modules の代わり。styles.page は "page" になる */
const CSS_MODULE = 'export default new Proxy({}, { get: (_, name) => String(name) });';

function libModule(spec: string, lib: Record<string, unknown>): string {
  const names = Object.keys(lib).filter((k) => k !== 'default' && /^[A-Za-z_$][\w$]*$/.test(k));
  return [
    `const m = globalThis.__libs__[${JSON.stringify(spec)}];`,
    ...names.map((k, i) => `const _${i} = m[${JSON.stringify(k)}];`),
    `export { ${names.map((k, i) => `_${i} as ${k}`).join(', ')} };`,
    'export default m.default ?? m;',
  ].join('\n');
}
