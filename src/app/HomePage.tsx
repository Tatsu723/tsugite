import { Fragment, type CSSProperties } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { allChapters, chapterPath, editions } from '../content/curriculum';
import { chapterStatus, useProgress } from '../progress/store';
import { Icon, useTsProgress } from './Layout';
import { Logo } from './Logo';
import { probablySignedIn, useAuth } from '../progress/sync';

export function HomePage() {
  const auth = useAuth();
  const { pathname } = useLocation();
  const p = useProgress();
  const { done, percent } = useTsProgress();
  const ts = allChapters.filter((c) => c.edition === 'ts');
  const last = ts.find((c) => c.id === p.lastChapter);
  // 最後に開いた章が完了済みなら、その次の未完了の章へ
  const resume =
    last && chapterStatus(p, last) !== 'done'
      ? last
      : (ts.find((c) => chapterStatus(p, c) !== 'done') ?? ts[ts.length - 1]);
  const started = done > 0 || Object.keys(p.visited).length > 0;
  const firstExtra = allChapters.find((c) => c.edition === 'extra' && c.load);

  // LP はログインしていない人だけに見せる。ログインしていればダッシュボードへ
  // （"*" で表示される「見つからないページ」はそのまま）
  if (pathname === '/') {
    if (auth.status === 'signed-in') return <Navigate to="/dashboard" replace />;
    if (auth.status === 'loading' && probablySignedIn()) return <div className="loading">読み込み中…</div>;
  }

  // LP は画面1つに収める：見出し・説明・ボタンと円形ナビだけを置く（章の一覧はサイドバーと円形ナビから）
  return (
    <div className="home">
      <section className="hero">
        <p className="hero-eyebrow">ブラウザだけで、型を書きながら学ぶ</p>
        <h1 className="hero-title">
          <Logo variant="hero" className="hero-logo" />
          <span className="hero-reading">つぎて</span>
          <span className="hero-subtitle">TypeScriptから始めるアプリ開発のTips</span>
        </h1>
        <p className="lead">Webアプリ、データベース、ネイティブアプリまで。最初の環境構築は不要です。</p>
        <HubNav resumePath={chapterPath(resume)} percent={percent} />
        <div className="hero-actions">
          <Link className="btn primary big" to={chapterPath(resume)}>
            {started ? '続きから学ぶ' : '最初の章から学びはじめる'}
          </Link>
          {firstExtra && (
            <Link className="text-link" to={chapterPath(firstExtra)}>
              周辺知識編を見る <Icon name="chevron" size={14} />
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}

/**
 * ホームの円形ナビ。中央が TypeScript編（続きの章へ）、周りに周辺知識編の各部を並べる。
 * 各部を押すと、その部の最初の章へ移動する。
 */
function HubNav({ resumePath, percent }: { resumePath: string; percent: number }) {
  const parts = editions.find((e) => e.id === 'extra')?.parts ?? [];
  const n = parts.length;
  const nodes = parts.map((part, i) => {
    // 真上・真下を避けて左右対称に並べる
    const angle = ((-90 + 180 / n + (360 / n) * i) * Math.PI) / 180;
    return { part, i, x: 50 + 40 * Math.cos(angle), y: 50 + 39 * Math.sin(angle) };
  });

  return (
    <nav className="hub" aria-label="TypeScriptと周辺知識の分野">
      <svg className="hub-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {nodes.map(({ i, x, y }) => (
          <line key={i} x1="50" y1="50" x2={x} y2={y} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
      <Link className="hub-center" to={resumePath}>
        <span className="hub-center-eyebrow">中心に学ぶ</span>
        <span className="hub-center-title">TypeScript</span>
        <span className="hub-center-sub">{percent}% 完了</span>
      </Link>
      {nodes.map(({ part, i, x, y }) => {
        const ready = part.chapters.some((c) => c.load);
        return (
          <Link
            key={part.title}
            className="hub-node"
            to={chapterPath(part.chapters.find((c) => c.load) ?? part.chapters[0])}
            style={
              {
                '--x': `${x}%`,
                '--y': `${y}%`,
                // 風船ごとに揺れる速さと始まりの位置をずらし、そろって動かないようにする
                '--sway-dur': `${5.2 + (i % 3) * 0.9}s`,
                '--sway-delay': `${-i * 0.73}s`,
              } as CSSProperties
            }
          >
            <span className="hub-node-title">{breakAfterNo(part.title)}</span>
            {!ready && <span className="hub-node-sub">準備中</span>}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * 「の」「と」の後ろと「アプリ」の前でだけ改行できるようにする（例：コンピュータの／基礎知識、ネイティブ／アプリ）。
 * CSS の word-break: keep-all と組み合わせる
 */
function breakAfterNo(text: string) {
  const segs = text.split(/(?<=[のと])|(?=アプリ)/).filter(Boolean);
  return segs.map((seg, i) => (
    <Fragment key={i}>
      {seg}
      {i < segs.length - 1 && <wbr />}
    </Fragment>
  ));
}
