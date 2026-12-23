import type { LibId, TestCase } from '../content/types';
import type { LogLine } from './sandbox';

/** 実行に必要なもの：変換済みの JavaScript とテストケース */
export type RunRequest = {
  /** ファイル名 → 変換済み JavaScript（ES Modules） */
  js: Record<string, string>;
  entry: string;
  tests?: TestCase[];
  libs?: LibId[];
};

export type TestResult = {
  expr: string;
  label?: string;
  ok: boolean;
  actual: string;
  expected: string;
};

export type RunResult = {
  logs: LogLine[];
  tests: TestResult[];
  /** 実行時エラー（例外）のメッセージ */
  errors: string[];
  timedOut: boolean;
};

export type WorkerMessage =
  /** ライブラリの読み込みが終わり、学習者のコードを動かし始める */
  | { type: 'start' }
  | { type: 'log'; line: LogLine }
  | { type: 'error'; message: string }
  | { type: 'done'; tests: TestResult[] };

/** エントリーファイルの末尾に足して、テスト用の式を同じスコープで評価できるようにする */
export function testsAppendix(tests: TestCase[] | undefined, style: 'esm' | 'cjs'): string {
  if (!tests?.length) return '';
  const actual = tests.map((t) => `() => (${t.expr})`).join(',\n');
  const expected = tests.map((t) => (t.expected ? `() => (${t.expected})` : 'null')).join(',\n');
  const body = `[\n${actual}\n]`;
  const exp = `[\n${expected}\n]`;
  return style === 'esm'
    ? `\n;export const __tests__ = ${body};\nexport const __expected__ = ${exp};\n`
    : `\n;exports.__tests__ = ${body};\nexports.__expected__ = ${exp};\n`;
}

/** テスト用のコードを入れるファイルの名前 */
export const HARNESS_FILE = '__harness__.js';

/** JSON のファイルを、読み込める JavaScript にする（形がおかしいときは実行時エラーになる） */
export const jsonModule = (text: string) => `export default JSON.parse(${JSON.stringify(text)});`;
