/**
 * Monaco Editor をローカルにバンドルして使う設定。
 * 型チェックと TypeScript → JavaScript の変換は、Monaco 内蔵の TypeScript ワーカーで行う。
 */
// monaco-editor 全体を読み込むと全言語分が入って重いので、エディタ本体と TypeScript 対応だけを読み込む
import 'monaco-editor/esm/vs/editor/edcore.main';
import 'monaco-editor/esm/vs/language/typescript/monaco.contribution';
import 'monaco-editor/esm/vs/basic-languages/typescript/typescript.contribution';
import 'monaco-editor/esm/vs/basic-languages/rust/rust.contribution';
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api';
import { loader } from '@monaco-editor/react';
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';

self.MonacoEnvironment = {
  getWorker(_id: string, label: string) {
    return label === 'typescript' || label === 'javascript' ? new TsWorker() : new EditorWorker();
  },
};

const ts = monaco.languages.typescript;

/** 教材全体で使うコンパイラ設定。scripts/verify-exercises.ts も同じ内容にそろえる */
export const COMPILER_OPTIONS: monaco.languages.typescript.CompilerOptions = {
  target: ts.ScriptTarget.ESNext,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  // API から渡すときは tsconfig.json と違い、ファイル名の形で指定する
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts'],
  strict: true,
  jsx: ts.JsxEmit.ReactJSX,
  noEmitOnError: false,
  allowNonTsExtensions: true,
  // すべてのファイルをモジュールとして扱う。
  // こうしないと、別々の練習問題で同じ名前の変数を宣言したときに衝突してしまう。
  moduleDetection: 3, // ts.ModuleDetectionKind.Force
};

ts.typescriptDefaults.setCompilerOptions(COMPILER_OPTIONS);
ts.typescriptDefaults.setEagerModelSync(true);
ts.typescriptDefaults.setDiagnosticsOptions({ noSemanticValidation: false, noSyntaxValidation: false });

loader.config({ monaco });

export { monaco };
