import { monaco } from './monaco';
import type { Diagnostic } from './grade';
import { jsonModule } from './protocol';

type TsDiagnostic = monaco.languages.typescript.Diagnostic;
type MessageChain = monaco.languages.typescript.DiagnosticMessageChain;

const ERROR_CATEGORY = 1;

async function getClient(uris: monaco.Uri[]) {
  // ページで最初の TypeScript のモデルを作った直後は、Monaco の準備が終わっておらず失敗するので、少し待ってやり直す
  for (let i = 0; ; i++) {
    try {
      const getWorker = await monaco.languages.typescript.getTypeScriptWorker();
      return await getWorker(...uris);
    } catch (e) {
      if (i >= 100) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

function flatten(msg: string | MessageChain, indent = 0): string {
  if (typeof msg === 'string') return msg;
  const head = '  '.repeat(indent) + msg.messageText;
  const rest = (msg.next ?? []).map((m) => flatten(m, indent + 1));
  return [head, ...rest].join('\n');
}

function toDiagnostic(model: monaco.editor.ITextModel, fileName: string, d: TsDiagnostic): Diagnostic {
  const pos = model.getPositionAt(d.start ?? 0);
  return { file: fileName, line: pos.lineNumber, column: pos.column, message: flatten(d.messageText), code: d.code };
}

export type Analysis = { js: Record<string, string>; diagnostics: Diagnostic[] };

/**
 * 各モデルの型エラーを集め、JavaScript に変換する。
 * 型エラーがあっても変換結果は得られる（TypeScript Playground と同じふるまい）。
 */
export async function analyze(models: { name: string; model: monaco.editor.ITextModel }[]): Promise<Analysis> {
  const tsModels = models.filter((m) => /\.tsx?$/.test(m.name));
  const js: Record<string, string> = {};
  const diagnostics: Diagnostic[] = [];
  for (const { name, model } of models) {
    if (name.endsWith('.json')) js[name] = jsonModule(model.getValue());
  }
  // TypeScript のファイルを1つも開いていないと、型チェックのワーカーは使えない
  if (tsModels.length === 0) return { js, diagnostics };
  const client = await getClient(tsModels.map((m) => m.model.uri));
  for (const { name, model } of tsModels) {
    const uri = model.uri.toString();
    const [syntactic, semantic, emitted] = await Promise.all([
      client.getSyntacticDiagnostics(uri),
      client.getSemanticDiagnostics(uri),
      client.getEmitOutput(uri),
    ]);
    for (const d of [...syntactic, ...semantic]) {
      if (d.category === ERROR_CATEGORY) diagnostics.push(toDiagnostic(model, name, d));
    }
    js[name] = emitted.outputFiles.find((f) => f.name.endsWith('.js'))?.text ?? '';
  }
  return { js, diagnostics };
}

let checkSeq = 0;

/** 学習者には見えない一時モデルで型チェックだけを行う（型テスト用） */
export async function checkHidden(code: string): Promise<Diagnostic[]> {
  const uri = monaco.Uri.parse(`file:///__check__/${checkSeq++}/main.ts`);
  const model = monaco.editor.createModel(code, 'typescript', uri);
  try {
    const { diagnostics } = await analyze([{ name: 'main.ts', model }]);
    return diagnostics;
  } finally {
    model.dispose();
  }
}
