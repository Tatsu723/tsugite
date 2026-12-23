import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { basename } from '../terminal/fs';
import type { Shell } from '../terminal/shell';
import { CodeEditor } from './CodeEditor';

type Entry = { kind: 'cmd' | 'out' | 'err'; text: string; prompt?: string };
type Opened = { path: string; text: string; version: number };

/** 古い出力から捨てて、表示が重くならないようにする */
const MAX_ENTRIES = 500;

/** 練習用ターミナルの画面。コマンドの処理は src/terminal/ にある */
export function TerminalView({ shell, onChange }: { shell: Shell; onChange?: () => void }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [line, setLine] = useState('');
  const [running, setRunning] = useState(false);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [prompt, setPrompt] = useState(() => shell.promptPath());
  const history = useRef<string[]>([]);
  const cursor = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const openedRef = useRef<Opened | null>(null);
  openedRef.current = opened;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // 出力が続けて届いても重くならないように、少しためてからまとめて表示する
  const queue = useRef<Entry[]>([]);
  const timer = useRef<number>(undefined);
  function flush() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const added = queue.current;
    queue.current = [];
    if (added.length) setEntries((old) => mergeEntries(old, added));
  }
  function print(kind: Entry['kind'], text: string, at?: string) {
    queue.current.push({ kind, text, prompt: at });
    timer.current ??= window.setTimeout(flush, 30);
  }
  function clear() {
    queue.current = [];
    setEntries([]);
  }

  useEffect(() => {
    shell.events = {
      clear,
      openEditor: (path) => setOpened((o) => ({ path, text: shell.fs.read(path) ?? '', version: (o?.version ?? 0) + 1 })),
    };
    return () => {
      shell.events = {};
      window.clearTimeout(timer.current);
      timer.current = undefined;
      abort.current?.abort();
    };
  }, [shell]);

  useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, running]);

  async function execute(text: string) {
    print('cmd', text, shell.promptPath());
    if (!text.trim()) return;
    if (history.current.at(-1) !== text) history.current.push(text);
    cursor.current = history.current.length;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    try {
      await shell.run(text, (t) => print('out', t), (t) => print('err', t), controller.signal);
    } catch (e) {
      print('err', `${e instanceof Error ? e.message : String(e)}\n`);
    }
    if (controller.signal.aborted) print('err', '^C\n');
    abort.current = null;
    flush();
    setRunning(false);
    setPrompt(shell.promptPath());
    syncEditor();
    onChangeRef.current?.();
  }

  /** コマンドで、開いているファイルが消えたり書き換わったりしたら、エディタも合わせる */
  function syncEditor() {
    const o = openedRef.current;
    if (!o) return;
    const text = shell.fs.read(o.path);
    if (text === undefined && o.text !== '') setOpened(null);
    else if (text !== undefined && text !== o.text) setOpened({ path: o.path, text, version: o.version + 1 });
  }

  function edit(text: string) {
    const o = openedRef.current;
    if (!o) return;
    shell.fs.files.set(o.path, text);
    o.text = text; // エディタが正なので、描き直さない
    onChangeRef.current?.();
  }

  function recall(step: number) {
    const next = Math.min(Math.max(cursor.current + step, 0), history.current.length);
    cursor.current = next;
    setLine(history.current[next] ?? '');
  }

  function handleKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return; // 日本語の変換中
    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      const { selectionStart, selectionEnd } = e.currentTarget;
      if (selectionStart !== selectionEnd) return; // 文字を選んでいるときはコピー
      e.preventDefault();
      if (running) abort.current?.abort();
      else {
        print('cmd', `${line}^C`, prompt);
        flush();
        setLine('');
      }
    } else if (running) {
      return;
    } else if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      clear();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      setLine('');
      void execute(line);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      recall(e.key === 'ArrowUp' ? -1 : 1);
    } else if (e.key === 'Tab' && !e.shiftKey && line.trim()) {
      // 何も打っていないときの Tab は、ふつうどおり次のボタンへ移れるようにする
      e.preventDefault();
      const r = shell.complete(line);
      if (r.line === line && r.candidates.length > 1) {
        print('cmd', line, prompt);
        print('out', `${r.candidates.join('  ')}\n`);
        flush();
      }
      setLine(r.line);
    }
  }

  /** 教材のコマンド例を貼り付けたときに、先頭の $ を取り除く。複数行なら上から順に実行する */
  async function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData('text');
    if (running || (!text.includes('\n') && !/^\s*\$ /.test(text))) return;
    e.preventDefault();
    const lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/^\s*\$ /, ''));
    if (lines.at(-1) === '') lines.pop();
    if (lines.length === 1) return setLine(line + lines[0]);
    setLine('');
    for (const [i, l] of lines.entries()) if (l.trim()) await execute(i === 0 ? line + l : l);
  }

  return (
    <div className="terminal">
      <div
        className="terminal-screen"
        ref={scroll}
        onClick={() => {
          if (!window.getSelection()?.toString()) input.current?.focus({ preventScroll: true });
        }}
      >
        <div role="log" aria-label="ターミナルの出力">
          {entries.map((e, i) => (
            <div key={i} className={`terminal-${e.kind}`}>
              {e.kind === 'cmd' ? (
                <>
                  <span className="terminal-prompt">{e.prompt} $</span> {e.text}
                </>
              ) : (
                e.text.replace(/\n$/, '')
              )}
            </div>
          ))}
        </div>
        <div className="terminal-input">
          {!running && <span className="terminal-prompt">{prompt} $</span>}
          <input
            ref={input}
            value={line}
            readOnly={running}
            onChange={(e) => setLine(e.target.value)}
            onKeyDown={handleKey}
            onPaste={handlePaste}
            aria-label={`コマンド（今いるフォルダ：${prompt}）`}
            placeholder={entries.length || running ? undefined : 'ここにコマンドを打って Enter'}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
          />
          {running && (
            <button type="button" className="terminal-stop" onClick={() => abort.current?.abort()}>
              止める（Ctrl + C）
            </button>
          )}
        </div>
      </div>
      {opened && (
        <div className="terminal-editor">
          <div className="terminal-editor-bar">
            <span className="file-name">{basename(opened.path)}</span>
            <span className="toolbar-note">書き換えると自動で保存されます</span>
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                setOpened(null);
                input.current?.focus({ preventScroll: true });
              }}
            >
              閉じる
            </button>
          </div>
          <FileEditor key={`${opened.path}:${opened.version}`} path={opened.path} text={opened.text} onEdit={edit} />
        </div>
      )}
    </div>
  );
}

function mergeEntries(old: Entry[], added: Entry[]): Entry[] {
  const entries = [...old];
  for (const e of added) {
    const last = entries.at(-1);
    if (e.kind !== 'cmd' && last?.kind === e.kind) entries[entries.length - 1] = { ...last, text: last.text + e.text };
    else entries.push(e);
  }
  return entries.slice(-MAX_ENTRIES);
}

let editorSeq = 0;

function FileEditor({ path, text, onEdit }: { path: string; text: string; onEdit: (text: string) => void }) {
  const [base] = useState(() => `file:///terminal-editor/${editorSeq++}/`);
  const name = basename(path);
  const [files] = useState(() => ({ [name]: text }));
  return <CodeEditor basePath={base} files={files} onChange={(f) => onEdit(f[name])} />;
}
