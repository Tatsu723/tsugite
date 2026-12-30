import Editor from '@monaco-editor/react';
import { CopyButton } from './CopyButton';
import { useEffect, useRef, useState } from 'react';
import type { Files } from '../content/types';
import { monaco } from '../runtime/monaco';
import type { NamedModel } from '../runtime/session';
import { useTheme } from '../theme/store';
import { Highlight, langOf } from './highlight';

type Props = {
  /** モデルの URI の土台。問題ごとに一意にする（例: file:///exercises/ch07-1/） */
  basePath: string;
  files: Files;
  onChange?: (files: Files) => void;
  /** 画面には出さないが、import できるようにしておくファイル */
  support?: Files;
  onReady?: (models: NamedModel[], support: NamedModel[]) => void;
  readOnly?: boolean;
};

// global.css の --code-size / --code-line とそろえる
const FONT_SIZE = 16;
const LINE_HEIGHT = 24;
// 狭い画面では、1行目が「コピー」ボタンと重ならないように上の余白を広げる
const PADDING_TOP = window.matchMedia('(max-width: 640px)').matches ? 40 : 12;
const PADDING_BOTTOM = 12;

// エディタの背景をページのコード背景（--c-editor-bg）とそろえる
monaco.editor.defineTheme('daizen-light', {
  base: 'vs',
  inherit: true,
  rules: [],
  colors: { 'editor.background': '#eef3f9', 'editorGutter.background': '#eef3f9', 'editorLineNumber.foreground': '#a5b1c0' },
});
monaco.editor.defineTheme('daizen-dark', {
  base: 'vs-dark',
  inherit: true,
  rules: [],
  colors: { 'editor.background': '#141b24', 'editorGutter.background': '#141b24', 'editorLineNumber.foreground': '#5d6a7a' },
});

/**
 * Monaco Editor のラッパー。複数ファイルのときはタブで切り替える（「モジュール」の章で使う）。
 * import を解決できるように、表示していないファイルのモデルも常に作っておく。
 */
export function CodeEditor({ basePath, files, support, onChange, onReady, readOnly }: Props) {
  const theme = useTheme();
  const [models, setModels] = useState<NamedModel[] | null>(null);
  const [active, setActive] = useState(0);
  const [lines, setLines] = useState(() => Math.max(...Object.values(files).map((c) => c.split('\n').length)));
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  // files はマウント時の内容だけを使う（以降はモデルが正となる）
  const initialFiles = useRef(files);
  const supportFiles = useRef(support ?? {});

  useEffect(() => {
    const create = ([name, code]: [string, string]): NamedModel => {
      const uri = monaco.Uri.parse(`${basePath}${name}`);
      monaco.editor.getModel(uri)?.dispose();
      return { name, model: monaco.editor.createModel(code, languageOf(name), uri) };
    };
    const hidden = Object.entries(supportFiles.current).map(create);
    const created = Object.entries(initialFiles.current).map(create);
    const snapshot = () => Object.fromEntries(created.map((m) => [m.name, m.model.getValue()]));
    const subs = created.map(({ model }) =>
      model.onDidChangeContent(() => {
        setLines(Math.max(...created.map((m) => m.model.getLineCount())));
        onChangeRef.current?.(snapshot());
      }),
    );
    setModels(created);
    onReadyRef.current?.(created, hidden);
    return () => {
      subs.forEach((s) => s.dispose());
      [...created, ...hidden].forEach((m) => m.model.dispose());
      setModels(null);
    };
  }, [basePath]);

  const height = Math.min(Math.max(lines, 4), 28) * LINE_HEIGHT + PADDING_TOP + PADDING_BOTTOM;
  const current = models?.[active];

  return (
    <div className="code-editor">
      {models && models.length > 1 && (
        <div className="editor-tabs" role="tablist">
          {models.map((m, i) => (
            <button
              key={m.name}
              role="tab"
              aria-selected={i === active}
              className={i === active ? 'active' : ''}
              onClick={() => setActive(i)}
            >
              {m.name}
            </button>
          ))}
        </div>
      )}
      <div style={{ height, position: 'relative' }}>
        {current && <CopyButton className="on-editor" getText={() => current.model.getValue()} />}
        {current ? (
          <Editor
            height="100%"
            path={current.model.uri.toString()}
            language={languageOf(current.name)}
            theme={theme === 'dark' ? 'daizen-dark' : 'daizen-light'}
            keepCurrentModel
            options={{
              readOnly,
              fontSize: FONT_SIZE,
              lineHeight: LINE_HEIGHT,
              tabSize: 2,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              fixedOverflowWidgets: true,
              padding: { top: PADDING_TOP, bottom: PADDING_BOTTOM },
              renderLineHighlight: 'none',
              overviewRulerLanes: 0,
              scrollbar: { alwaysConsumeMouseWheel: false },
            }}
            loading={
              <pre className="editor-placeholder">
                <Highlight code={initialFiles.current[current.name] ?? ''} lang={langOf(current.name)} />
              </pre>
            }
          />
        ) : (
          <pre className="editor-placeholder">
            <Highlight code={Object.values(initialFiles.current)[0]} lang={langOf(Object.keys(initialFiles.current)[0])} />
          </pre>
        )}
      </div>
    </div>
  );
}

function languageOf(name: string) {
  if (name.endsWith('.rs')) return 'rust';
  return /\.(tsx?|jsx?|mjs)$/.test(name) ? 'typescript' : 'plaintext';
}

/** すべてのモデルを指定の内容に戻す */
export function resetModels(models: NamedModel[], files: Files) {
  for (const { name, model } of models) model.setValue(files[name] ?? '');
}
