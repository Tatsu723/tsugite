import type { RunRequest, RunResult, WorkerMessage } from './protocol';
import type { LogLine } from './sandbox';
import RunnerWorker from './runner.worker?worker';

export const RUN_TIMEOUT_MS = 3000;
/** ライブラリの読み込みを待つ上限 */
const LOAD_TIMEOUT_MS = 30000;

/**
 * 変換済みのコードを新しい Web Worker で実行する。
 * コードを動かし始めてから RUN_TIMEOUT_MS を過ぎたら Worker ごと止める（無限ループ対策）。
 */
export function execute(req: RunRequest, onLog?: (line: LogLine) => void): Promise<RunResult> {
  return new Promise((resolve) => {
    const worker = new RunnerWorker();
    const result: RunResult = { logs: [], tests: [], errors: [], timedOut: false };
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    let timer = setTimeout(() => {
      result.errors.push('採点に使うライブラリを読み込めませんでした。通信の状態を確かめて、もう一度試してください');
      finish();
    }, LOAD_TIMEOUT_MS);
    const onTimeout = () => {
      result.timedOut = true;
      result.errors.push(`${RUN_TIMEOUT_MS / 1000}秒以内に終わらなかったため、実行を止めました（無限ループの可能性があります）`);
      finish();
    };

    worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.type === 'start') {
        clearTimeout(timer);
        timer = setTimeout(onTimeout, RUN_TIMEOUT_MS);
      } else if (m.type === 'log') {
        result.logs.push(m.line);
        onLog?.(m.line);
      } else if (m.type === 'error') {
        result.errors.push(m.message);
      } else {
        result.tests = m.tests;
        finish();
      }
    };
    worker.onerror = (e) => {
      e.preventDefault();
      result.errors.push(e.message || 'Worker でエラーが起きました');
      finish();
    };
    worker.postMessage(req);
  });
}
