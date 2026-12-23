/**
 * Rust の演習の採点。Rust はブラウザの中では動かせないので、公式の Rust Playground に送って実行する。
 * テスト用の main 関数（harness）が「印 番号 結果」の行を出力し、それを期待値と比べる。
 */
import type { Exercise } from '../content/types';
import type { Check, Verdict } from './grade';
import type { RunResult, TestResult } from './protocol';

const ENDPOINT = 'https://play.rust-lang.org/execute';
const MARK = '__TEST__';
const REQUEST_TIMEOUT_MS = 30000;

/** 学習者のコードにテスト用の main を足す。Tauri の属性は Playground では使えないので消す（行番号は変えない） */
export function rustProgram(ex: Exercise, code: string): string {
  const calls = (ex.tests ?? []).map((t, i) => `    println!("${MARK} ${i} {}", __show(${t.expr}));`).join('\n');
  return `${code.replace(/#\[tauri::command\]/g, '')}\n${ex.harness ?? ''}\nfn main() {\n${calls}\n}\n`;
}

export type RustOutput = { success: boolean; stdout: string; stderr: string };

/** 実行結果から正誤を判定する（検証スクリプトからも使う） */
export function gradeRust(ex: Exercise, out: RustOutput): { verdict: Verdict; run: RunResult } {
  const lines = out.stdout.split('\n');
  const tests: TestResult[] = (ex.tests ?? []).map((t, i) => {
    const prefix = `${MARK} ${i} `;
    const line = lines.find((l) => l.startsWith(prefix));
    const actual = line?.slice(prefix.length) ?? '（結果なし）';
    const expected = t.expected ?? '';
    return { expr: t.expr, label: t.label, ok: actual === expected, actual, expected };
  });
  const compiled = !/^error(\[E\d+\])?:/m.test(out.stderr);
  const checks: Check[] = [{ label: 'コンパイルできる', ok: compiled, detail: compiled ? undefined : compilerErrors(out.stderr) }];
  if (compiled) {
    if (!out.success) checks.push({ label: '実行時エラーが起きない', ok: false, detail: out.stderr.match(/panicked at[^]*?(?=\nnote:|$)/)?.[0] });
    const ok = tests.filter((t) => t.ok).length;
    checks.push({ label: `テストケース（${ok}/${tests.length}）`, ok: ok === tests.length });
  }
  const logs = lines.filter((l) => l && !l.startsWith(MARK)).map((text) => ({ level: 'log' as const, text }));
  return {
    verdict: { passed: checks.every((c) => c.ok), checks },
    run: { logs, tests: compiled ? tests : [], errors: [], timedOut: false },
  };
}

/** cargo の進み具合や警告を除いて、エラーの説明だけを残す */
function compilerErrors(stderr: string): string {
  const errors = stderr.split(/\n\n+/).filter((block) => /^error/m.test(block) && !/could not compile|aborting due to/.test(block));
  return errors.join('\n\n') || stderr;
}

export async function submitRust(ex: Exercise, code: string) {
  let out: RustOutput;
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        channel: 'stable',
        mode: 'debug',
        edition: '2021',
        crateType: 'bin',
        tests: false,
        backtrace: false,
        code: rustProgram(ex, code),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    out = (await res.json()) as RustOutput;
    if (typeof out.stdout !== 'string' || typeof out.stderr !== 'string') throw new Error('unexpected response');
  } catch {
    throw new Error('Rust Playground に接続できず、採点できませんでした。少し待ってから、もう一度提出してください。');
  }
  return { diagnostics: [], ...gradeRust(ex, out) };
}
