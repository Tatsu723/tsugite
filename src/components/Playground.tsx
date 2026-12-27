import { useContext, useId, useMemo, useRef, useState } from 'react';
import { ChapterContext } from './ChapterContext';
import { CodeEditor, resetModels } from './CodeEditor';
import { Highlight } from './highlight';
import { LazyMount } from './LazyMount';
import { OutputPanel, type OutputState } from './OutputPanel';
import { runModels, type NamedModel } from '../runtime/session';

/** 本文中のコード例。その場で実行・書き換えができる（仕様書 3.1） */
export function Playground({ code }: { code: string }) {
  const { chapterId } = useContext(ChapterContext);
  const uid = useId().replace(/[^\w]/g, '');
  const files = useMemo(() => ({ 'main.ts': code }), [code]);
  const models = useRef<NamedModel[]>([]);
  const [output, setOutput] = useState<OutputState>({ status: 'idle' });
  const [edited, setEdited] = useState(false);

  async function run() {
    if (!models.current.length) return;
    const logs: OutputState & { status: 'running' } = { status: 'running', logs: [] };
    setOutput(logs);
    const result = await runModels(models.current, (line) =>
      setOutput((s) => (s.status === 'running' ? { status: 'running', logs: [...s.logs, line] } : s)),
    );
    setOutput({ status: 'done', ...result });
  }

  return (
    <div className="playground">
      <LazyMount placeholder={<pre className="editor-placeholder"><Highlight code={code} lang="ts" /></pre>}>
        <CodeEditor
          basePath={`file:///examples/${chapterId}/${uid}/`}
          files={files}
          onReady={(m) => (models.current = m)}
          onChange={() => setEdited(true)}
        />
      </LazyMount>
      <div className="toolbar">
        <button className="btn primary" onClick={run} disabled={output.status === 'running'}>
          実行
        </button>
        {edited && (
          <button
            className="btn ghost"
            onClick={() => {
              resetModels(models.current, files);
              setEdited(false);
            }}
          >
            元に戻す
          </button>
        )}
        <span className="toolbar-note">書き換えて試せます</span>
      </div>
      {output.status !== 'idle' && <OutputPanel state={output} />}
    </div>
  );
}
