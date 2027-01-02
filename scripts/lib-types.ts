/**
 * 演習で使うライブラリ（React・Hono など）の型定義を集める。
 *
 * エディタ（Monaco）は node_modules を読めないので、必要な .d.ts をまとめて渡す。
 * - Vite プラグイン：仮想モジュール virtual:lib-types/<id> として出す（画面側は演習を開いたときに初めて import する）
 * - scripts/verify-exercises.ts：同じ関数で集めた型を使い、ブラウザと同じ条件で検証する
 */
import ts from 'typescript';
import path from 'node:path';
import type { Plugin } from 'vite';

/** 型定義を集めるライブラリの組。値は学習者のコードから import できる名前 */
const ENTRIES: Record<string, string[]> = {
  react: ['react', 'react/jsx-runtime'],
  hono: ['hono', 'hono/client', 'hono/csrf', 'hono/factory', 'zod', '@hono/zod-validator'],
};

const cache = new Map<string, Record<string, string>>();

/** 「node_modules/〜」のパス → .d.ts の中身 */
export function collectLibTypes(id: string): Record<string, string> {
  const hit = cache.get(id);
  if (hit) return hit;
  const root = path.resolve(import.meta.dirname, '..');
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
    jsx: ts.JsxEmit.ReactJSX,
    types: [],
  };
  const rel = (f: string) => path.relative(root, f).split(path.sep).join('/');
  const host = ts.createCompilerHost(options);
  const main = path.join(root, '__lib_entry__.ts');
  const source = ENTRIES[id].map((m, i) => `import * as m${i} from ${JSON.stringify(m)};`).join('\n');
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (f, lang) => (f === main ? ts.createSourceFile(f, source, lang) : getSourceFile(f, lang));
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (f) => f === main || fileExists(f);

  const files: Record<string, string> = {};
  const aliases: Record<string, string> = {};
  for (const sf of ts.createProgram([main], options, host).getSourceFiles()) {
    const name = rel(sf.fileName);
    if (sf.fileName !== main) {
      if (!name.startsWith('node_modules/') || name.startsWith('node_modules/typescript/')) continue;
      files[name] = sf.text;
    }
    // エディタの型チェックは package.json の exports を見ないので、「hono/client」のような名前から
    // 本物の .d.ts へつなぐファイルを足す
    for (const spec of ts.preProcessFile(sf.text, true, true).importedFiles.map((f) => f.fileName)) {
      if (spec.startsWith('.')) continue;
      const resolved = ts.resolveModuleName(spec, sf.fileName, options, host).resolvedModule?.resolvedFileName;
      if (!resolved) continue;
      const target = rel(resolved);
      const alias = `node_modules/${spec}/index.d.ts`;
      if (target === alias || target.startsWith('node_modules/@types/')) continue;
      const from = path.posix.relative(path.posix.dirname(alias), target).replace(/\.d\.ts$/, '');
      const text = host.readFile(resolved) ?? '';
      const hasDefault = /export\s+default|\bas\s+default\b/.test(text);
      const to = JSON.stringify(from.startsWith('.') ? from : `./${from}`);
      aliases[alias] = `export * from ${to};\n${hasDefault ? `export { default } from ${to};\n` : ''}`;
    }
  }
  const all = { ...files, ...aliases };
  cache.set(id, all);
  return all;
}

const PREFIX = 'virtual:lib-types/';

export function libTypesPlugin(): Plugin {
  return {
    name: 'lib-types',
    resolveId(id) {
      return id.startsWith(PREFIX) ? '\0' + id : undefined;
    },
    load(id) {
      if (!id.startsWith('\0' + PREFIX)) return;
      // 大きなオブジェクトは JSON.parse のほうが速く読める
      const json = JSON.stringify(collectLibTypes(id.slice(PREFIX.length + 1)));
      return `export default JSON.parse(${JSON.stringify(json)});`;
    },
  };
}
