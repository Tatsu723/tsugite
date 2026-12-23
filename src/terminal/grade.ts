import type { Exercise } from '../content/types';
import type { Check, Verdict } from '../runtime/grade';
import type { Shell } from './shell';

/** 打ったコマンドではなく、結果の状態を調べて採点する */
export async function gradeTerminal(ex: Exercise, shell: Shell): Promise<Verdict> {
  await shell.ready;
  const checks: Check[] = [];
  for (const { label, detail, test } of ex.terminal?.checks ?? []) {
    let ok = false;
    try {
      ok = await test(shell.clone());
    } catch {
      // ファイルがない・JSON の形がおかしいなどは、不正解とみなす
    }
    checks.push({ label, ok, detail: ok ? undefined : detail });
  }
  return { passed: checks.length > 0 && checks.every((c) => c.ok), checks };
}
