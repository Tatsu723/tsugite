import { isValidElement, useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import type { MDXComponents } from 'mdx/types';
import { CopyButton, copyableShell } from './CopyButton';
import { ExerciseCard } from './ExerciseCard';
import { Highlight } from './highlight';
import { Playground } from './Playground';
import { extraExercises } from '../content/extra/exercises';
import { createShell, type ShellOptions } from '../terminal/createShell';
import { TerminalView } from './TerminalView';

/* ---------- コールアウト：本筋から外れる補足やよりよい書き方を枠で囲む ---------- */

type CalloutProps = { title?: string; children: ReactNode };

function Callout({ kind, title, children }: CalloutProps & { kind: string }) {
  return (
    <aside className={`callout ${kind}`}>
      <div className="callout-title">{title}</div>
      <div className="callout-body">{children}</div>
    </aside>
  );
}

export const Hint = ({ title = 'ヒント', children }: CalloutProps) => (
  <Callout kind="hint" title={title}>
    {children}
  </Callout>
);
export const Note = ({ title = '補足', children }: CalloutProps) => (
  <Callout kind="note" title={title}>
    {children}
  </Callout>
);
export const Warning = ({ title = '注意', children }: CalloutProps) => (
  <Callout kind="warning" title={title}>
    {children}
  </Callout>
);
/** 「JavaScriptなら実行時エラー、TypeScriptなら書いた時点で気づける」比較用 */
export const TsPoint = ({ title = 'TypeScriptならではのポイント', children }: CalloutProps) => (
  <Callout kind="tspoint" title={title}>
    {children}
  </Callout>
);

/** 演習章で、答えを見る前に自分で書いたり予想したりしてほしい箇所 */
export const Think = ({ title = '自分で考えよう', children }: CalloutProps) => (
  <Callout kind="think" title={title}>
    {children}
  </Callout>
);

/** 開くまで中身が見えない枠。演習のヒントや解答例を、考えてから見られるようにする */
export function Answer({ title = '解答例を見る', children }: CalloutProps) {
  return (
    <details className="answer">
      <summary>{title}</summary>
      <div className="answer-body">{children}</div>
    </details>
  );
}

/* ---------- 本文の途中に置く、採点できる演習問題 ---------- */

/** 問題の中身は src/content/extra/exercises/ に書く。children は解答例の下に出す解説 */
export function Exercise({ id, children }: { id: string; children?: ReactNode }) {
  const ex = Object.values(extraExercises)
    .flat()
    .find((e) => e.id === id);
  if (!ex) throw new Error(`演習問題 ${id} が見つかりません`);
  return <ExerciseCard exercise={ex}>{children}</ExerciseCard>;
}

/* ---------- 自由に試せる練習用ターミナル ---------- */

export function Terminal(options: ShellOptions) {
  const [round, setRound] = useState(0);
  const [shell, setShell] = useState(() => createShell(options));
  return (
    <div className="terminal-play">
      <TerminalView key={round} shell={shell} />
      <div className="toolbar">
        <button
          className="btn ghost"
          onClick={() => {
            setShell(createShell(options));
            setRound((r) => r + 1);
          }}
        >
          はじめからやり直す
        </button>
        <span className="toolbar-note">ファイルはこのページの中だけにあるので、消しても大丈夫です</span>
      </div>
    </div>
  );
}

/* ---------- エラーメッセージの表示（動かないコードとエラーを並べる） ---------- */

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <div className="error-message">
      <div className="error-message-title">エラーメッセージ</div>
      <pre>{children}</pre>
    </div>
  );
}

/* ---------- 確認問題（節の途中に置く小さな選択問題） ---------- */

/** answer は choices の中での正解の位置。表示する順番は毎回入れ替わるので、choices は正解を先頭に書いてよい */
type QuizProps = { q: string; choices: string[]; answer: number; explain?: string };

/** 0 から n - 1 までを、かたよりなく並べ替えた配列（Fisher–Yates） */
function shuffledIndexes(n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function Quiz({ q, choices, answer, explain }: QuizProps) {
  // picked も answer も、choices の中での位置で持つ。order は表示する順番（章を開いている間は変えない）
  const [picked, setPicked] = useState<number | null>(null);
  const [order] = useState(() => shuffledIndexes(choices.length));
  return (
    <div className="quiz">
      <div className="quiz-title">確認問題</div>
      <p className="quiz-q">{q}</p>
      <div className="quiz-choices">
        {order.map((i, position) => (
          <button
            key={i}
            className={picked === null ? '' : i === answer ? 'correct' : picked === i ? 'wrong' : ''}
            onClick={() => setPicked(i)}
          >
            <span className="quiz-mark">{String.fromCharCode(65 + position)}</span> <code>{choices[i]}</code>
          </button>
        ))}
      </div>
      {picked !== null && (
        <p className={`quiz-result ${picked === answer ? 'ok' : 'ng'}`}>
          {picked === answer ? '正解です。' : `不正解。正解は ${String.fromCharCode(65 + order.indexOf(answer))} です。 `}
          {explain}
        </p>
      )}
    </div>
  );
}

/* ---------- 式の評価順などを 1 ステップずつ見せる図 ---------- */

type Step = { expr: string; note?: string };

export function EvalSteps({ title = '評価の順番', steps }: { title?: string; steps: Step[] }) {
  const [i, setI] = useState(0);
  return (
    <figure className="eval-steps">
      <figcaption>{title}</figcaption>
      <ol>
        {steps.map((s, k) => (
          <li key={k} className={k === i ? 'current' : k < i ? 'past' : 'future'}>
            <code>{s.expr}</code>
            {k <= i && s.note && <span className="step-note">{s.note}</span>}
          </li>
        ))}
      </ol>
      <div className="toolbar">
        <button className="btn ghost" onClick={() => setI((v) => Math.max(0, v - 1))} disabled={i === 0}>
          戻る
        </button>
        <button
          className="btn"
          onClick={() => setI((v) => Math.min(steps.length - 1, v + 1))}
          disabled={i === steps.length - 1}
        >
          次へ
        </button>
        <span className="toolbar-note">
          {i + 1} / {steps.length}
        </span>
      </div>
    </figure>
  );
}

/* ---------- 図（PNG は2倍の解像度で書き出し、width / height は等倍のサイズ） ---------- */

type FigureProps = { src: string; alt: string; caption?: string; width?: number; height?: number };

/**
 * 本文の幅に合わせて縮めて表示し、押すと元の大きさで見られる（画面いっぱいのシート）。
 * 狭い画面では元の大きさのまま横にスクロールして読める
 */
export function Figure({ src, alt, caption, width, height }: FigureProps) {
  const [open, setOpen] = useState(false);
  return (
    <figure className="figure">
      <button type="button" className="figure-button" onClick={() => setOpen(true)} aria-label={`図を拡大して見る：${alt}`}>
        <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" />
        <span className="figure-zoom" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.3 15.3L20 20M10.5 7.5v6M7.5 10.5h6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          拡大
        </span>
      </button>
      {caption && <figcaption>{caption}</figcaption>}
      {open && <FigureViewer src={src} alt={alt} width={width} height={height} onClose={() => setOpen(false)} />}
    </figure>
  );
}

function FigureViewer({ src, alt, width, height, onClose }: Omit<FigureProps, 'caption'> & { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="figure-viewer"
      aria-label="図の拡大表示"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current || (e.target as HTMLElement).classList.contains('figure-viewer-scroll')) onClose();
      }}
    >
      <button type="button" className="figure-viewer-close" onClick={onClose} aria-label="閉じる">
        <svg width="20" height="20" viewBox="0 0 24 24">
          <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </button>
      <div className="figure-viewer-scroll">
        <img src={src} alt={alt} width={width} height={height} style={{ ['--w' as string]: `${width ?? 1000}px` }} />
      </div>
    </dialog>
  );
}

/* ---------- Markdown 要素の差し替え ---------- */

type CodeElement = ReactElement<{ className?: string; children?: ReactNode }>;

/**
 * ```ts のコードブロックは、その場で実行・書き換えできるエディタにする。
 * ```js / ```text など、それ以外の言語は、色を付けて表示するだけにする（```text は色なし）。
 */
/** コードの右上に出す言語名。```node は「Node.js で実行する TypeScript」（エディタでは実行できない） */
const LANG_LABELS: Record<string, string> = { js: 'JavaScript', tsx: 'TypeScript', node: 'TypeScript（Node.js で実行）' };

function Pre(props: ComponentProps<'pre'>) {
  const child = props.children;
  if (isValidElement(child)) {
    const code = child as CodeElement;
    const lang = code.props.className?.replace('language-', '') ?? '';
    const text = String(code.props.children ?? '').replace(/\n$/, '');
    if (lang === 'ts' || lang === 'typescript') return <Playground code={text} />;
    // ```error はエラーメッセージの表示（動かないコードとエラーを並べる）
    if (lang === 'error') return <ErrorMessage>{text}</ErrorMessage>;
    const shell = lang === 'bash' || lang === 'sh' || lang === 'shell' || lang === 'console';
    return (
      <div className="code-block">
        <pre className={`static-code lang-${lang || 'text'}`} data-lang={LANG_LABELS[lang] ?? lang}>
          <Highlight code={text} lang={lang} />
        </pre>
        <CopyButton getText={() => (shell ? copyableShell(text) : text)} />
      </div>
    );
  }
  return <pre {...props} />;
}

/** 表は横に長くなることがあるので、狭い画面では表だけを横スクロールさせる */
function Table(props: ComponentProps<'table'>) {
  return (
    <div className="table-wrap">
      <table {...props} />
    </div>
  );
}

export const mdxComponents: MDXComponents = {
  pre: Pre,
  table: Table,
  Hint,
  Note,
  Warning,
  TsPoint,
  Think,
  Answer,
  Exercise,
  Terminal,
  ErrorMessage,
  Quiz,
  EvalSteps,
  Figure,
};
