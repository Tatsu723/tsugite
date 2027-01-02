import type { ComponentType } from 'react';
import type { Shell } from '../terminal/shell';

/** ファイル名 → コード。最初のキーがエントリー（実行を始めるファイル）になる */
export type Files = Record<string, string>;

/**
 * 練習問題の種類（仕様書 3.3）
 * - output:   指定どおりに console.log する → 出力を期待値と比較
 * - function: 指定の関数を完成させる     → 複数のテストケースを実行して比較
 * - type:     型注釈や型定義を書き足す   → 型エラー0件かつ、指定の型になっているか
 * - fix:      型エラーのあるコードを直す → 型エラー0件かつ出力が正しいか
 * - app:      アプリやコマンドを作る     → 実際に動かして、操作や入力への反応を確かめる
 * - config:   設定ファイル（JSON）を書く → 中身を確かめる
 * - terminal: コマンドを打つ             → 結果のファイルや、今いるフォルダを確かめる
 */
export type ExerciseKind = 'output' | 'function' | 'type' | 'fix' | 'app' | 'config' | 'terminal';

/** 演習で使えるライブラリの組。router は React Router（react と一緒に指定する）。node と tauri は模擬の環境（src/runtime/libs/） */
export type LibId = 'react' | 'router' | 'hono' | 'node' | 'tauri';

export type TestCase = {
  /** 学習者のコードと同じスコープで評価される式（JavaScript として書く） */
  expr: string;
  /** 結果の表に、式の代わりに出す説明（harness を使う問題で付ける） */
  label?: string;
  /** 期待値を表す式。結果は表示用の文字列に変換して比較する */
  expected?: string;
  /** 例外が投げられることを期待する場合、メッセージに含まれるべき文字列 */
  throws?: string;
};

export type Exercise = {
  id: string;
  title: string;
  kind: ExerciseKind;
  /** 難しい問題には「（発展）」を付ける */
  advanced?: boolean;
  /** 問題文。空行で段落、`code` でインラインコード */
  prompt: string;
  initial: string | Files;
  solution: string | Files;
  /** 出力一致・型エラー修正で比較する出力 */
  expectedOutput?: string;
  /** 関数実装で使うテストケース */
  tests?: TestCase[];
  /**
   * 型を書く問題で使う型テスト。学習者のコードの末尾に足して型チェックする。
   * `__expectType<__Equal<A, B>>();` の形で書く。
   */
  typeTests?: string;
  /** 「ごまかし」の禁止（仕様書 3.3） */
  forbid?: { any?: boolean; assertion?: boolean };
  /** 使ってほしくない書き方。コメントと文字列を除いたコードから探す */
  reject?: { pattern: RegExp; message: string }[];
  /** 使うライブラリ。型と本体を、問題を開いたとき・提出したときに読み込む */
  libs?: LibId[];
  /** 学習者には見せずに用意しておくファイル（API のサーバーなど） */
  support?: Files;
  /**
   * テスト用のコード（JavaScript）。学習者のファイルを import して動かす関数を書き、tests の expr から呼ぶ。
   * これがある問題では「実行」ボタンを出さず、「提出」だけにする。
   */
  harness?: string;
  /**
   * ターミナルで解く問題。initial は、はじめに置いておくファイル（~/projects からの相対パス。最後が / ならフォルダ）、
   * solution は解答例として見せるコマンド。
   */
  terminal?: {
    /** はじめにいるフォルダ（~/projects からの相対パス） */
    cwd?: string;
    /** はじめの状態を作るコマンド（~/projects で実行する。Git の履歴など） */
    setup?: string;
    /** 打ったコマンドではなく、結果を調べる。渡されるのは複製なので、コマンドを試しても学習者の状態は変わらない */
    checks: { label: string; detail?: string; test: (shell: Shell) => boolean | Promise<boolean> }[];
    /** 検証スクリプトで実行する、正解になるコマンド */
    solve: string;
  };
  /** rust のときは harness に main 関数を書き、Rust Playground で実行する（src/runtime/rust.ts） */
  language?: 'rust';
  hints: string[];
  /** 初期コードのままで正解になる問題（「この教材の使い方」の章の練習用）。検証スクリプトが参照する */
  initialPasses?: boolean;
};

export type ChapterStatus = 'todo' | 'learning' | 'done';

export type ChapterMeta = {
  /** URL に使う ID（例: ch07） */
  id: string;
  edition: EditionId;
  number: number;
  title: string;
  /** この章でできるようになること（1〜2文） */
  goal: string;
  load?: () => Promise<{ default: ComponentType }>;
  exercises: Exercise[];
  /** 本文の途中に <Exercise id="..." /> で置く演習問題（周辺知識編）。章の完了の条件には含めない */
  inlineExercises?: Exercise[];
};

export type EditionId = 'ts' | 'extra';

export type Part = { title: string; chapters: ChapterMeta[] };

export type Edition = { id: EditionId; title: string; description: string; parts: Part[] };

export function normalizeFiles(code: string | Files): Files {
  return typeof code === 'string' ? { 'main.ts': code } : code;
}
