import type { Exercise } from '../content/types';
import { normalizeOutput } from './format';
import type { RunResult } from './protocol';

/** 型エラー 1 件 */
export type Diagnostic = { file: string; line: number; column: number; message: string; code: number };

/** 型テストで使う補助の型。学習者のコードの末尾に、型テストと一緒に足される */
export const TYPE_TEST_PRELUDE = `
type __Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends (<T>() => T extends Y ? 1 : 2) ? true : false;
declare function __expectType<T extends true>(): void;
`;

export type Check = { label: string; ok: boolean; detail?: string };

export type Verdict = {
  passed: boolean;
  checks: Check[];
  /** 出力の比較をした場合だけ入る（不正解時に「期待した出力」と「実際の出力」を並べる） */
  output?: { expected: string; actual: string };
};

export type GradeInput = {
  diagnostics: Diagnostic[];
  /** 型テスト部分で起きた型エラー（＝指定どおりの型になっていない） */
  typeTestDiagnostics: Diagnostic[];
  banned: string[];
  /** reject に当てはまった書き方の説明 */
  rejected?: string[];
  run: RunResult | null;
};

/** 仕様書 3.3 の判定方法にしたがって採点する */
export function grade(ex: Exercise, input: GradeInput): Verdict {
  const checks: Check[] = [];
  const { diagnostics, typeTestDiagnostics, banned, rejected = [], run } = input;

  // 設定ファイル（JSON）には型チェックがない
  if (ex.kind !== 'config') {
    checks.push({
      label: '型エラーが0件',
      ok: diagnostics.length === 0,
      detail: diagnostics.length ? `${diagnostics.length}件の型エラーがあります` : undefined,
    });
  }

  if (ex.forbid) {
    checks.push({ label: '禁止された書き方を使っていない', ok: banned.length === 0, detail: banned.join(' ') });
  }

  if (ex.reject) {
    checks.push({ label: '指定した書き方になっている', ok: rejected.length === 0, detail: rejected.join('\n') });
  }

  if (ex.typeTests) {
    checks.push({
      label: '指定どおりの型になっている',
      ok: diagnostics.length === 0 && typeTestDiagnostics.length === 0,
      detail: typeTestDiagnostics.length ? '型が問題文の指定と一致していません' : undefined,
    });
  }

  if (run) {
    if (run.timedOut) {
      checks.push({ label: '時間内に実行が終わる', ok: false, detail: '無限ループになっていないか確認しましょう' });
    } else if (run.errors.length) {
      checks.push({ label: '実行時エラーが起きない', ok: false, detail: run.errors.join('\n') });
    }
  }

  let output: Verdict['output'];
  if (ex.expectedOutput !== undefined && run) {
    const actual = normalizeOutput(run.logs.map((l) => l.text).join('\n'));
    const expected = normalizeOutput(ex.expectedOutput);
    checks.push({ label: '出力が期待どおり', ok: actual === expected });
    output = { expected, actual };
  }

  if (ex.tests?.length && run) {
    const passed = run.tests.filter((t) => t.ok).length;
    checks.push({
      label: `テストケース（${passed}/${ex.tests.length}）`,
      ok: run.tests.length === ex.tests.length && passed === ex.tests.length,
    });
  }

  return { passed: checks.every((c) => c.ok), checks, output };
}

/** 型テスト付きのチェック用コードを作り、型テスト部分が何行目から始まるかを返す */
export function withTypeTests(code: string, typeTests: string): { code: string; firstTestLine: number } {
  const firstTestLine = code.split('\n').length + 1;
  return { code: `${code}\n${TYPE_TEST_PRELUDE}\n${typeTests}\n`, firstTestLine };
}
