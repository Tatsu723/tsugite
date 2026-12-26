/**
 * 練習問題の検証スクリプト（npm run verify）
 *
 * すべての練習問題について、ブラウザと同じ採点ロジックで次を確かめる。
 * - 解答例が正解と判定されること
 * - 初期コードが（そのままでは）不正解と判定されること
 *
 * ブラウザでは Monaco 内蔵の TypeScript で型チェックし、Web Worker で ES Modules として実行する。
 * ここでは typescript パッケージで型チェックし、CommonJS に変換して同じプロセス内で実行する。
 */
import initSqlJs from 'sql.js';
import ts from 'typescript';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { CHAPTER_PROGRAMS } from '../src/content/extra/terminalFiles';
import { extraExercises } from '../src/content/extra/exercises';
import { exercisesByChapter } from '../src/content/ts/exercises';
import { normalizeFiles, type Exercise, type Files } from '../src/content/types';
import { findBanned, findRejected } from '../src/runtime/banned';
import { grade, withTypeTests, type Diagnostic, type Verdict } from '../src/runtime/grade';
import { AMBIENT_TYPES } from '../src/runtime/libs/ambient';
import { loadLibs } from '../src/runtime/libs';
import { replaceImportMeta } from '../src/runtime/libs/node';
import { HARNESS_FILE, jsonModule, testsAppendix, type RunResult } from '../src/runtime/protocol';
import { gradeRust, rustProgram } from '../src/runtime/rust';
import { createSandbox, describeError, type LogLine } from '../src/runtime/sandbox';
import { runTests } from '../src/runtime/testRunner';
import { PROJECTS, VirtualFs, normalizePath, type FsSnapshot } from '../src/terminal/fs';
import { gradeTerminal } from '../src/terminal/grade';
import { Shell, type Tools } from '../src/terminal/shell';
import { collectLibTypes } from './lib-types';

/** src/runtime/monaco.ts の COMPILER_OPTIONS とそろえる */
const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
  strict: true,
  jsx: ts.JsxEmit.ReactJSX,
  noEmit: true,
  moduleDetection: ts.ModuleDetectionKind.Force,
  types: [],
};

const baseHost = ts.createCompilerHost(options);

let reportUnhandled: (err: unknown) => void = () => {};
process.on('unhandledRejection', (err) => reportUnhandled(err));
const libCache = new Map<string, ts.SourceFile | undefined>();

/** 演習で使うライブラリの型（ブラウザでは src/runtime/libs/types.ts がエディタに読み込む） */
function libFiles(ex: Exercise): Files {
  return Object.assign(
    {},
    ...(ex.libs ?? []).map((id) => ({
      ...(id === 'react' || id === 'hono' ? collectLibTypes(id) : {}),
      ...(AMBIENT_TYPES[id] ? { [`__libs__/${id}.d.ts`]: AMBIENT_TYPES[id] } : {}),
    })),
  );
}

function typecheck(ex: Exercise, own: Files): Diagnostic[] {
  const root = '/virtual/';
  const libs = libFiles(ex);
  const sources = Object.fromEntries(Object.entries({ ...ex.support, ...own }).filter(([n]) => /\.tsx?$/.test(n)));
  const virtual = new Map(Object.entries({ ...libs, ...sources }).map(([n, c]) => [root + n, c]));
  const host: ts.CompilerHost = {
    ...baseHost,
    fileExists: (f) => virtual.has(f) || baseHost.fileExists(f),
    directoryExists: (d) => d === root.slice(0, -1) || [...virtual.keys()].some((f) => f.startsWith(`${d.replace(/\/$/, '')}/`)) || (baseHost.directoryExists?.(d) ?? false),
    readFile: (f) => virtual.get(f) ?? baseHost.readFile(f),
    getSourceFile: (f, lang) => {
      const text = virtual.get(f);
      if (text !== undefined) return ts.createSourceFile(f, text, lang, true);
      if (!libCache.has(f)) libCache.set(f, baseHost.getSourceFile(f, lang));
      return libCache.get(f);
    },
  };
  const program = ts.createProgram([...Object.keys(sources), ...Object.keys(libs).filter((n) => n.startsWith('__libs__/'))].map((n) => root + n), options, host);
  const all = [...program.getSyntacticDiagnostics(), ...program.getSemanticDiagnostics()];
  return all
    .filter((d) => d.category === ts.DiagnosticCategory.Error && d.file && d.file.fileName.slice(root.length) in sources)
    .map((d) => {
      const { line, character } = d.file!.getLineAndCharacterOfPosition(d.start ?? 0);
      return {
        file: d.file!.fileName.slice(root.length),
        line: line + 1,
        column: character + 1,
        message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
        code: d.code,
      };
    });
}

async function execute(ex: Exercise, own: Files): Promise<RunResult> {
  const tests = ex.tests;
  const files: Files = { ...own, ...ex.support, ...(ex.harness ? { [HARNESS_FILE]: ex.harness } : {}) };
  const logs: LogLine[] = [];
  const errors: string[] = [];
  const report = (e: unknown) => {
    if (e instanceof Error && e.name === 'ProcessExit') return;
    errors.push(describeError(e));
  };
  const sandbox = createSandbox((l) => logs.push(l), report);
  // 学習者のコードで起きた未処理の Promise の失敗は、この実行のエラーとして記録する
  reportUnhandled = report;
  const g = sandbox.globals;
  const names = Object.keys(files);
  const entry = ex.harness ? HARNESS_FILE : names[0];
  const js = Object.fromEntries(
    names.map((n) => [
      n,
      ts.transpileModule(n.endsWith('.json') ? jsonModule(files[n]) : replaceImportMeta(files[n], n), {
        compilerOptions: {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.CommonJS,
          jsx: ts.JsxEmit.ReactJSX,
          esModuleInterop: true,
        },
      }).outputText + (n === entry ? testsAppendix(tests, 'cjs') : ''),
    ]),
  );
  const cache = new Map<string, Record<string, unknown>>();
  const params = 'exports, require, module, console, setTimeout, clearTimeout, setInterval, clearInterval, fetch, process';
  // 必要なら毎回新しく読み込む（コマンドを何度も実行する問題で使う）
  const { modules, process: nodeProcess } = await loadLibs(ex.libs, async (name) => {
    cache.delete(name);
    await load(name, true).done;
  });
  if (ex.libs?.includes('react')) (globalThis as Record<string, unknown>).window ??= new EventTarget();

  const load = (name: string, isEntry: boolean): { exports: Record<string, unknown>; done: Promise<unknown> } => {
    const exports: Record<string, unknown> = {};
    cache.set(name, exports);
    const require = (spec: string) => {
      // __esModule を付けて、default を持つ ES モジュールとして扱わせる
      if (modules[spec]) return { ...modules[spec], default: modules[spec].default ?? modules[spec], __esModule: true };
      if (spec.endsWith('.css')) return { __esModule: true, default: new Proxy({}, { get: (_, k) => String(k) }) };
      const stem = (n: string) => n.replace(/^\.\//, '').replace(/\.(js|tsx?)$/, '');
      const target = names.find((n) => stem(n) === stem(spec));
      if (!target) throw new Error(`Cannot find module '${spec}'`);
      return cache.get(target) ?? load(target, false).exports;
    };
    const wrapper = isEntry ? `(async function (${params}) {\n${js[name]}\n})` : `(function (${params}) {\n${js[name]}\n})`;
    (globalThis as Record<string, unknown>).__verify_args__ = [exports, require, { exports }, g.console, g.setTimeout, g.clearTimeout, g.setInterval, g.clearInterval, g.fetch, nodeProcess];
    // 同期的に動く部分（無限ループなど）は timeout で止める
    const done = vm.runInThisContext(`${wrapper}(...globalThis.__verify_args__)`, { filename: name, timeout: 2000 }) as unknown;
    return { exports, done: Promise.resolve(done) };
  };

  let testResults: RunResult['tests'] = [];
  let timedOut = false;
  try {
    const { exports, done } = load(entry, true);
    await done;
    await sandbox.waitIdle();
    if (tests?.length) {
      testResults = await runTests(tests, (exports.__tests__ as []) ?? [], (exports.__expected__ as []) ?? []);
      await sandbox.waitIdle();
    }
  } catch (err) {
    if (String(err).includes('Script execution timed out')) timedOut = true;
    errors.push(describeError(err));
  } finally {
    sandbox.dispose();
  }
  return { logs, tests: testResults, errors, timedOut };
}

/** 手元に rustc がないときは null。serde は使わない問題だけなので、derive ごと消してコンパイルする */
function judgeRust(ex: Exercise, files: Files) {
  if (spawnSync('rustc', ['--version']).error) return null;
  const dir = mkdtempSync(join(tmpdir(), 'verify-rust-'));
  try {
    const src = rustProgram(ex, Object.values(files)[0]).replace('use serde::Serialize;', '').replace('#[derive(Serialize)]', '');
    writeFileSync(join(dir, 'main.rs'), src);
    const build = spawnSync('rustc', ['--edition', '2021', '-o', join(dir, 'main'), join(dir, 'main.rs')], { encoding: 'utf8' });
    const run = build.status === 0 ? spawnSync(join(dir, 'main'), { encoding: 'utf8', timeout: 5000 }) : null;
    const out = { success: run?.status === 0, stdout: run?.stdout ?? '', stderr: build.stderr + (run?.stderr ?? '') };
    return { ...gradeRust(ex, out), diagnostics: [], typeTestDiagnostics: [] };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** 練習用ターミナルの node と tsc。ここでは、一時フォルダに書き出して本物の Node.js と TypeScript で動かす */
const nodeTools: Tools = {
  async runNode({ fs, cwd, entry, args, env, stdin, out, err }) {
    const dir = mkdtempSync(join(tmpdir(), 'verify-terminal-'));
    try {
      fs.dirs.forEach((d) => mkdirSync(dir + d, { recursive: true }));
      fs.files.forEach(([p, text]) => {
        mkdirSync(dirname(dir + p), { recursive: true });
        writeFileSync(dir + p, text);
      });
      const r = spawnSync(process.execPath, [dir + entry, ...args], { cwd: dir + cwd, encoding: 'utf8', timeout: 10000, env: { ...process.env, ...env, PATH: process.env.PATH }, input: stdin ?? '' });
      out(r.stdout);
      err(r.stderr);
      const after: FsSnapshot = { files: [], dirs: ['/'] };
      for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
        const full = join(e.parentPath, e.name);
        if (e.isDirectory()) after.dirs.push(full.slice(dir.length));
        else after.files.push([full.slice(dir.length), readFileSync(full, 'utf8')]);
      }
      return { exitCode: r.status ?? 1, fs: after };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
  openSql: () => initSqlJs(),
  async compile(files) {
    const diagnostics = typecheck({ libs: ['node'] } as unknown as Exercise, Object.fromEntries(Object.entries(files).map(([p, t]) => [p.slice(1), t])));
    const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext };
    return {
      js: Object.fromEntries(Object.entries(files).map(([p, t]) => [p, ts.transpileModule(t, { compilerOptions }).outputText])),
      diagnostics: diagnostics.map((d) => ({ ...d, file: `/${d.file}` })),
    };
  },
};

/** 解答のコマンドを実行する前とあとで採点し、おかしな点を返す */
async function verifyTerminal(ex: Exercise): Promise<string[]> {
  if (!ex.terminal?.checks.length) return ['  terminal がありません'];
  const shell = new Shell(VirtualFs.fromFiles(normalizeFiles(ex.initial)), nodeTools);
  if (ex.terminal.setup) shell.setup(ex.terminal.setup);
  await shell.ready;
  shell.cwd = normalizePath(`${PROJECTS}/${ex.terminal.cwd ?? ''}`);
  const problems: string[] = [];
  if ((await gradeTerminal(ex, shell)).passed) problems.push('  何もしなくても正解になってしまいます');
  const r = await shell.capture(ex.terminal.solve);
  if (r.stderr) problems.push(`  解答のコマンドでエラーが出ます\n${r.stderr}`);
  const saved = shell.toSaved();
  shell.restore(saved);
  if (JSON.stringify(shell.toSaved()) !== JSON.stringify(saved)) problems.push('  保存した状態から元に戻せません');
  const v = await gradeTerminal(ex, shell);
  if (!v.passed) problems.push(`  解答例が不正解になります\n${describe(v, [], { logs: [], tests: [], errors: [], timedOut: false }, [])}\n${r.stdout}`);
  return problems;
}

async function judge(ex: Exercise, files: Files) {
  const diagnostics = typecheck(ex, files);
  let typeTestDiagnostics: Diagnostic[] = [];
  if (ex.typeTests) {
    const entry = Object.keys(files)[0];
    const { code, firstTestLine } = withTypeTests(files[entry], ex.typeTests);
    typeTestDiagnostics = typecheck(ex, { ...files, [entry]: code }).filter((d) => d.file === entry && d.line >= firstTestLine);
  }
  const banned = [...new Set(Object.values(files).flatMap((c) => findBanned(c, ex.forbid)))];
  const rejected = [...new Set(Object.values(files).flatMap((c) => findRejected(c, ex.reject)))];
  const run = await execute(ex, files);
  return { verdict: grade(ex, { diagnostics, typeTestDiagnostics, banned, rejected, run }), diagnostics, run, typeTestDiagnostics };
}

function describe(v: Verdict, d: Diagnostic[], run: RunResult, tt: Diagnostic[]) {
  const lines = v.checks.filter((c) => !c.ok).map((c) => `    ✗ ${c.label}${c.detail ? `: ${c.detail}` : ''}`);
  d.forEach((x) => lines.push(`      ${x.file}:${x.line}:${x.column} TS${x.code} ${x.message.split('\n')[0]}`));
  tt.forEach((x) => lines.push(`      [型テスト] ${x.line}行目 ${x.message.split('\n')[0]}`));
  if (v.output && v.output.expected !== v.output.actual) {
    lines.push(`      期待: ${JSON.stringify(v.output.expected)}`, `      実際: ${JSON.stringify(v.output.actual)}`);
  }
  run.tests.filter((t) => !t.ok).forEach((t) => lines.push(`      テスト ${t.expr}: 期待 ${t.expected} / 実際 ${t.actual}`));
  return lines.join('\n');
}

const filter = process.argv[2];
let failures = 0;
let count = 0;
const ids = new Set<string>();

for (const [chapterId, list] of Object.entries({ ...exercisesByChapter, ...extraExercises })) {
  if (filter && !chapterId.startsWith(filter)) continue;
  for (const ex of list) {
    count++;
    const problems: string[] = [];
    if (ids.has(ex.id)) problems.push('  ID が重複しています');
    ids.add(ex.id);
    if (!ex.hints.length) problems.push('  ヒントがありません');
    if (ex.kind === 'output' || ex.kind === 'fix') {
      if (ex.expectedOutput === undefined) problems.push('  expectedOutput がありません');
    }
    if (ex.kind === 'function' && !ex.tests?.length) problems.push('  tests がありません');
    if (ex.kind === 'type' && !ex.typeTests) problems.push('  typeTests がありません');
    if ((ex.kind === 'app' || ex.kind === 'config') && !(ex.harness && ex.tests?.length)) problems.push('  harness か tests がありません');

    if (ex.kind === 'terminal') {
      problems.push(...(await verifyTerminal(ex)));
      if (problems.length) failures++;
      console.log(`${problems.length ? '✗' : '✓'} ${ex.id} ${ex.title}${problems.length ? `\n${problems.join('\n')}` : ''}`);
      continue;
    }

    if (ex.language === 'rust') {
      const sol = judgeRust(ex, normalizeFiles(ex.solution));
      const init = judgeRust(ex, normalizeFiles(ex.initial));
      if (!sol || !init) {
        console.log(`- ${ex.id} ${ex.title}（rustc がないので確かめていません）`);
        continue;
      }
      if (!sol.verdict.passed) problems.push(`  解答例が不正解になります\n${describe(sol.verdict, [], sol.run, [])}`);
      if (init.verdict.passed) problems.push('  初期コードのままで正解になってしまいます');
      if (problems.length) failures++;
      console.log(`${problems.length ? '✗' : '✓'} ${ex.id} ${ex.title}${problems.length ? `\n${problems.join('\n')}` : ''}`);
      continue;
    }

    const sol = await judge(ex, normalizeFiles(ex.solution));
    if (!sol.verdict.passed) problems.push(`  解答例が不正解になります\n${describe(sol.verdict, sol.diagnostics, sol.run, sol.typeTestDiagnostics)}`);

    const init = await judge(ex, normalizeFiles(ex.initial));
    if (ex.initialPasses && !init.verdict.passed) {
      problems.push(`  初期コードが正解になるはずですが不正解です\n${describe(init.verdict, init.diagnostics, init.run, init.typeTestDiagnostics)}`);
    }
    if (!ex.initialPasses && init.verdict.passed) problems.push('  初期コードのままで正解になってしまいます');
    if (ex.kind === 'fix' && init.diagnostics.length === 0) problems.push('  型エラーを直す問題なのに、初期コードに型エラーがありません');

    if (problems.length) {
      failures++;
      console.log(`✗ ${ex.id} ${ex.title}\n${problems.join('\n')}`);
    } else {
      console.log(`✓ ${ex.id} ${ex.title}`);
    }
  }
}

// 「OS」と「入出力とファイル」の章のターミナルに入れてあるプログラムが、本文のコードとずれていないか
const terminalChapters = ['../src/content/extra/chapters/x25.mdx', '../src/content/ts/chapters/ch23.mdx']
  .map((p) => readFileSync(new URL(p, import.meta.url), 'utf8'))
  .join('\n');
for (const [name, code] of Object.entries(CHAPTER_PROGRAMS)) {
  if (!terminalChapters.includes(`\`\`\`node\n${code}\`\`\``)) {
    failures++;
    console.log(`✗ terminalFiles.ts の ${name} が、本文のコードと違います`);
  }
}

console.log(`\n${count} 問中 ${count - failures} 問 OK`);
process.exit(failures ? 1 : 0);
