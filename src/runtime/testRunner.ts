import type { TestCase } from '../content/types';
import { inspect } from './format';
import type { TestResult } from './protocol';
import { describeError } from './sandbox';

type Thunk = (() => unknown) | null;

/** テスト用の式を評価して、期待値と文字列表現で比べる */
export async function runTests(tests: TestCase[], actual: Thunk[], expected: Thunk[]): Promise<TestResult[]> {
  const results: TestResult[] = [];
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    const exp = t.throws !== undefined ? `例外: ${t.throws}` : await show(expected[i]);
    try {
      const value = await actual[i]?.();
      const shown = inspect(value);
      results.push({ expr: t.expr, label: t.label, ok: t.throws === undefined && shown === exp, actual: shown, expected: exp });
    } catch (err) {
      const msg = describeError(err);
      const ok = t.throws !== undefined && msg.includes(t.throws);
      results.push({ expr: t.expr, label: t.label, ok, actual: `例外: ${msg}`, expected: exp });
    }
  }
  return results;
}

async function show(thunk: Thunk): Promise<string> {
  if (!thunk) return '';
  try {
    return inspect(await thunk());
  } catch (err) {
    return `（期待値の評価に失敗: ${describeError(err)}）`;
  }
}
