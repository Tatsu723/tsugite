import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { normalizeFiles, type Exercise, type ExerciseKind, type Files } from '../content/types';
import { codeStore, progress, useProgress } from '../progress/store';
import type { Verdict } from '../runtime/grade';
import { createShell } from '../terminal/createShell';
import { gradeTerminal } from '../terminal/grade';
import type { TestResult } from '../runtime/protocol';
import { ensureLibTypes } from '../runtime/libs/types';
import { runModels, submitExercise, type NamedModel } from '../runtime/session';
import { CodeEditor, resetModels } from './CodeEditor';
import { Highlight, langOf } from './highlight';
import { InlineMd } from './InlineMd';
import { LazyMount } from './LazyMount';
import { TerminalView } from './TerminalView';
import { OutputPanel, type OutputState } from './OutputPanel';

const KIND_LABEL: Record<ExerciseKind, string> = {
  output: '出力一致',
  function: '関数実装',
  type: '型を書く',
  fix: '型エラーを直す',
  app: '動作を確認',
  config: '設定を書く',
  terminal: 'ターミナル',
};

type Props = {
  exercise: Exercise;
  /** 章の終わりに並べるときの番号。本文の途中に置くときは付けない */
  index?: number;
  /** 解答例の下に出す解説 */
  children?: ReactNode;
};

export function ExerciseCard({ exercise: ex, index, children }: Props) {
  const p = useProgress();
  const initial = useMemo(() => normalizeFiles(ex.initial), [ex.initial]);
  const saved = useMemo(() => codeStore.load(ex.id), [ex.id]);
  const startFiles = useMemo<Files>(() => mergeSaved(initial, saved), [initial, saved]);
  const models = useRef<NamedModel[]>([]);
  const support = useRef<NamedModel[]>([]);
  // ターミナルの問題では、ファイルの状態をコードの代わりに保存する。round は「初期状態に戻す」たびに増やす
  const [round, setRound] = useState(0);
  const shell = useMemo(
    () => (ex.terminal ? createShell({ files: initial, ...ex.terminal }, round === 0 ? saved : null) : null),
    [ex.terminal, initial, saved, round],
  );
  const saveTimer = useRef<number>(undefined);

  const [output, setOutput] = useState<OutputState>({ status: 'idle' });
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tests, setTests] = useState<TestResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [typesReady, setTypesReady] = useState(!ex.libs?.length);
  const [showSolution, setShowSolution] = useState(false);

  const hintsSeen = p.hintsSeen[ex.id] ?? 0;
  const solved = !!p.solved[ex.id];
  // 解答例は一度提出するか、ヒントを見たあとに開ける（仕様書 3.2）
  const canOpenSolution = !!p.submitted[ex.id] || hintsSeen > 0;

  // ライブラリの型を読み込んでからエディタを出す（読み込む前だと、import がすべて型エラーに見えてしまう）
  useEffect(() => {
    if (!ex.libs?.length) return;
    let alive = true;
    const ready = () => alive && setTypesReady(true);
    ensureLibTypes(ex.libs).then(ready, ready);
    return () => {
      alive = false;
    };
  }, [ex.libs]);

  function handleChange(files: Files) {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => codeStore.save(ex.id, files), 300);
  }

  async function run() {
    setBusy(true);
    setVerdict(null);
    setOutput({ status: 'running', logs: [] });
    const result = await runModels(models.current, (line) =>
      setOutput((s) => (s.status === 'running' ? { status: 'running', logs: [...s.logs, line] } : s)),
    );
    setOutput({ status: 'done', ...result });
    setBusy(false);
  }

  async function submit() {
    if (shell) {
      setBusy(true);
      const result = await gradeTerminal(ex, shell);
      setVerdict(result);
      progress.markSubmitted(ex.id, result.passed);
      setBusy(false);
      return;
    }
    if (!models.current.length) return;
    setBusy(true);
    setFailure('');
    setOutput({ status: 'running', logs: [] });
    try {
      const result = await submitExercise(ex, models.current, support.current);
      setOutput({ status: 'done', diagnostics: result.diagnostics, run: result.run });
      setVerdict(result.verdict);
      setTests(result.run.tests);
      progress.markSubmitted(ex.id, result.verdict.passed);
    } catch (e) {
      // 通信の失敗など、採点そのものができなかったとき（不正解にはしない）
      setOutput({ status: 'idle' });
      setVerdict(null);
      setFailure(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    if (!window.confirm(shell ? 'この問題のターミナルを初期状態に戻しますか？（作ったファイルは消えます）' : 'この問題のコードを初期状態に戻しますか？（書いたコードは消えます）')) return;
    window.clearTimeout(saveTimer.current);
    setRound((r) => r + 1);
    resetModels(models.current, initial);
    codeStore.clear(ex.id);
    setVerdict(null);
    setFailure('');
    setOutput({ status: 'idle' });
  }

  const submitOnly = !!ex.harness || !!shell;
  const placeholder = (
    <pre className="editor-placeholder">
      <Highlight code={Object.values(startFiles)[0]} lang={langOf(Object.keys(startFiles)[0])} />
    </pre>
  );
  // 「提出」だけの問題では、見せるもの（型エラーや出力）があるときだけ出力欄を出す
  const showOutput =
    output.status === 'done'
      ? !submitOnly || output.diagnostics.length + output.run.logs.length > 0
      : output.status === 'running' && !submitOnly;

  return (
    <section className={`exercise ${solved ? 'solved' : ''}`} id={`exercise-${ex.id}`}>
      <header className="exercise-header">
        <h3>
          {index === undefined ? shell ? 'やってみよう：' : '自分で書こう：' : `問題${index + 1}`}
          {ex.advanced && <span className="advanced">（発展）</span>}
          {index !== undefined && '　'}
          {ex.title}
        </h3>
        <span className="badge kind">{KIND_LABEL[ex.kind]}</span>
        {solved && <span className="badge ok">✓ 正解済み</span>}
      </header>
      <InlineMd text={ex.prompt} />
      {ex.forbid && (
        <div className="forbid-note">
          <InlineMd
            text={`この問題では ${[ex.forbid.any && '`any`', ex.forbid.assertion && '型アサーション `as`']
              .filter(Boolean)
              .join(' と ')} を使えません。`}
          />
        </div>
      )}

      {shell ? (
        <TerminalView key={round} shell={shell} onChange={() => handleChange(shell.toSaved())} />
      ) : (
        <LazyMount placeholder={placeholder}>
          {typesReady ? (
            <CodeEditor
              basePath={`file:///exercises/${ex.id}/`}
              files={startFiles}
              support={ex.support}
              onReady={(m, s) => {
                models.current = m;
                support.current = s;
              }}
              onChange={handleChange}
            />
          ) : (
            placeholder
          )}
        </LazyMount>
      )}

      <div className="toolbar">
        {!submitOnly && (
          <button className="btn" onClick={run} disabled={busy}>
            実行
          </button>
        )}
        <button className="btn primary" onClick={submit} disabled={busy || !typesReady}>
          {busy && submitOnly ? '採点中…' : '提出'}
        </button>
        <button
          className="btn ghost"
          onClick={() => progress.seeHint(ex.id, Math.min(hintsSeen + 1, ex.hints.length))}
          disabled={hintsSeen >= ex.hints.length}
        >
          ヒント（{hintsSeen}/{ex.hints.length}）
        </button>
        <button
          className="btn ghost"
          onClick={() => setShowSolution((v) => !v)}
          disabled={!canOpenSolution}
          aria-describedby={canOpenSolution ? undefined : `${ex.id}-solution-note`}
        >
          {showSolution ? '解答例を閉じる' : '解答例'}
        </button>
        <button className="btn ghost danger" onClick={reset} disabled={busy}>
          初期状態に戻す
        </button>
      </div>
      {ex.language === 'rust' && (
        <p className="solution-lock-note">
          「提出」を押すと、書いたコードを Rust の公式サイト「Rust Playground」（play.rust-lang.org）に送って実行します。個人情報は書かないでください。
        </p>
      )}
      {!canOpenSolution && (
        <p className="solution-lock-note" id={`${ex.id}-solution-note`}>
          解答例は、一度提出するかヒントを見ると開けます。
        </p>
      )}

      {hintsSeen > 0 && (
        <ol className="hints">
          {ex.hints.slice(0, hintsSeen).map((h, i) => (
            <li key={i}>
              <InlineMd text={h} />
            </li>
          ))}
        </ol>
      )}

      {failure && (
        <div className="verdict fail" role="alert">
          {failure}
        </div>
      )}
      {verdict && <VerdictView verdict={verdict} tests={tests} />}
      {showOutput && <OutputPanel state={output} />}

      {showSolution && canOpenSolution && (
        <div className="solution">
          <div className="solution-title">解答例</div>
          {Object.entries(normalizeFiles(ex.solution)).map(([name, code]) => (
            <div key={name}>
              {Object.keys(normalizeFiles(ex.solution)).length > 1 && <div className="file-name">{name}</div>}
              <pre>
                <Highlight code={code} lang={ex.kind === 'terminal' ? 'sh' : langOf(name)} />
              </pre>
            </div>
          ))}
          {children}
        </div>
      )}
    </section>
  );
}

function VerdictView({ verdict, tests }: { verdict: Verdict; tests: TestResult[] }) {
  return (
    <div className={`verdict ${verdict.passed ? 'pass' : 'fail'}`} role="status">
      <div className="verdict-title">{verdict.passed ? '正解です' : 'もう少し！ 下の項目を確認しましょう'}</div>
      <ul className="checks">
        {verdict.checks.map((c, i) => (
          <li key={i} className={c.ok ? 'ok' : 'ng'}>
            {c.ok ? '✓' : '✗'} {c.label}
            {!c.ok && c.detail && <div className="check-detail">{c.detail}</div>}
          </li>
        ))}
      </ul>
      {!verdict.passed && verdict.output && verdict.output.expected !== verdict.output.actual && (
        <div className="compare">
          <div>
            <div className="compare-title">期待した出力</div>
            <pre>{verdict.output.expected || '（なし）'}</pre>
          </div>
          <div>
            <div className="compare-title">実際の出力</div>
            <pre>{verdict.output.actual || '（なし）'}</pre>
          </div>
        </div>
      )}
      {!verdict.passed && tests.some((t) => !t.ok) && (
        <table className="tests">
          <thead>
            <tr>
              <th>テスト</th>
              <th>期待した値</th>
              <th>実際の値</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((t, i) => (
              <tr key={i} className={t.ok ? 'ok' : 'ng'}>
                <td>
                  {t.label ?? <code>{t.expr}</code>}
                </td>
                <td>
                  <code>{t.expected}</code>
                </td>
                <td>
                  <code>{t.actual}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** 保存済みのコードを初期コードに重ねる（問題のファイル構成が変わっても壊れないように） */
function mergeSaved(initial: Files, saved: Files | null): Files {
  if (!saved) return initial;
  return Object.fromEntries(Object.entries(initial).map(([name, code]) => [name, saved[name] ?? code]));
}
