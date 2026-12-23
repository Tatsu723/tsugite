/** ブラウザでの node と tsc。node は Web Worker、tsc は Monaco に内蔵の TypeScript を使う */
import { analyze } from '../runtime/compile';
import { ensureLibTypes } from '../runtime/libs/types';
import { monaco } from '../runtime/monaco';
import { dirname, normalizePath } from './fs';
import sqlWasm from 'sql.js/dist/sql-wasm.wasm?url';
import NodeWorker from './node.worker?worker';
import { IMPORT_PATTERN, type NodeWorkerInput, type NodeWorkerMessage, type NodeWorkerRequest } from './protocol';
import type { CompileResult, NodeRequest, Tools } from './shell';

/** ずっと動き続けるプログラムを止めるまでの時間 */
const NODE_TIMEOUT_MS = 30000;
/** 出力が多すぎてページが固まらないようにする上限（文字数） */
const MAX_OUTPUT = 200000;

let seq = 0;

async function compile(files: Record<string, string>): Promise<CompileResult> {
  if (!Object.keys(files).length) return { js: {}, diagnostics: [] };
  const usesZod = Object.values(files).some((t) => /["']zod["']/.test(t));
  await ensureLibTypes(usesZod ? ['node', 'hono'] : ['node']);
  const base = `file:///terminal/${seq++}`;
  const models = Object.entries(files).map(([name, text]) => ({
    name,
    model: monaco.editor.createModel(text, 'typescript', monaco.Uri.parse(base + name)),
  }));
  try {
    return await analyze(models);
  } finally {
    models.forEach((m) => m.model.dispose());
  }
}

async function runNode({ fs, cwd, entry, args, env, stdin, readLine, signal, out, err }: NodeRequest) {
  // entry から import でたどれるファイルを集め、.ts は型を取り除く
  const all = new Map(fs.files);
  const js: Record<string, string> = {};
  const queue = [entry];
  for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
    const text = all.get(path);
    if (text === undefined || js[path] !== undefined) continue;
    js[path] = text;
    for (const m of text.matchAll(IMPORT_PATTERN)) {
      if (/^[./]/.test(m[3])) queue.push(normalizePath(m[3].startsWith('/') ? m[3] : `${dirname(path)}/${m[3]}`));
    }
  }
  const ts = await compile(Object.fromEntries(Object.entries(js).filter(([p]) => p.endsWith('.ts'))));
  // 1000番台は文法の間違い。型の間違いは、本物の node と同じく実行時には調べない
  const syntax = ts.diagnostics.find((d) => d.code < 2000);
  if (syntax) {
    err(`file://${syntax.file}:${syntax.line}\nSyntaxError [ERR_INVALID_TYPESCRIPT_SYNTAX]: ${syntax.message}\n\nNode.js v24.11.0\n`);
    return { exitCode: 1, fs };
  }
  Object.assign(js, ts.js);

  return new Promise<{ exitCode: number; fs: typeof fs }>((resolve) => {
    const worker = new NodeWorker();
    let size = 0;
    const stop = (exitCode: number, result = fs) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', onAbort);
      worker.terminate();
      resolve({ exitCode, fs: result });
    };
    const onAbort = () => stop(130);
    let timer: ReturnType<typeof setTimeout>;
    const startTimer = () => {
      timer = setTimeout(() => {
        err(`（${NODE_TIMEOUT_MS / 1000}秒たったので止めました）\n`);
        stop(124);
      }, NODE_TIMEOUT_MS);
    };
    startTimer();
    if (signal.aborted) return stop(130);
    signal.addEventListener('abort', onAbort);
    worker.onmessage = (e: MessageEvent<NodeWorkerMessage>) => {
      const m = e.data;
      if (m.type === 'out') {
        size += m.text.length + 1;
        (m.fd === 1 ? out : err)(m.text);
        if (size > MAX_OUTPUT) {
          err('（出力が多すぎるので止めました。無限ループになっていないか確認しましょう）\n');
          stop(1);
        }
      } else if (m.type === 'read') {
        // 人が入力している間は、時間を数えない
        clearTimeout(timer);
        void readLine?.('', signal).then((line) => {
          if (signal.aborted) return;
          startTimer();
          worker.postMessage({ line } satisfies NodeWorkerInput);
        });
      } else if (m.type === 'done') stop(m.exitCode, m.fs);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      err(`${e.message || 'エラーが起きました'}\n`);
      stop(1);
    };
    worker.postMessage({ fs, js, cwd, entry, args, env, stdin, keyboard: !!readLine } satisfies NodeWorkerRequest);
  });
}

let sql: ReturnType<Tools['openSql']> | null = null;
/** SQLite の本体は、sqlite3 を初めて使ったときに読み込む */
const openSql: Tools['openSql'] = () =>
  (sql ??= import('sql.js').then((m) => m.default({ locateFile: () => sqlWasm })).catch((e) => {
    sql = null;
    throw e;
  }));

export const browserTools: Tools = { compile, runNode, openSql };
