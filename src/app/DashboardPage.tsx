import { Navigate, Link, useSearchParams } from 'react-router';
import { allChapters, chapterPath, editions } from '../content/curriculum';
import type { ChapterMeta, ChapterStatus, EditionId } from '../content/types';
import { chapterStatus, useProgress, type ProgressState } from '../progress/store';
import { useAuth, type SyncStatus } from '../progress/sync';
import { Icon, StatusIcon, STATUS_TEXT } from './Layout';
import { usePageMeta } from './usePageMeta';

const SYNC_TEXT: Record<SyncStatus, string> = {
  idle: '進捗はアカウントに保存されます',
  saving: '進捗を保存しています…',
  saved: 'アカウントに保存済み',
  error: '保存できませんでした。通信を確かめてください',
};

/**
 * ログインした人のホーム（ダッシュボード）。
 * 左の「インスペクター」で TypeScript編か周辺知識の分野を選ぶと、右にその章ごとの進み具合が出る（分割インスペクター型）。
 * ログインしていない人は LP（/）へ戻す。
 */
export default function DashboardPage() {
  usePageMeta('ダッシュボード');
  const auth = useAuth();
  const p = useProgress();
  const [params, setParams] = useSearchParams();

  if (auth.status === 'loading') return <div className="loading">読み込み中…</div>;
  if (auth.status !== 'signed-in') return <Navigate to="/" replace />;

  const groups = buildGroups(p);
  const ts = groups[0];
  const extras = groups.slice(1);
  const all = groups.flatMap((g) => g.chapters);
  const done = all.filter((c) => c.status === 'done').length;
  const exercises = exerciseStats(p);

  const resume = resumeChapter(p);
  const started = Object.keys(p.visited).length > 0 || exercises.solved > 0;

  // 選ばれている分野。URL（?view=）に持たせて、章から戻ったときも同じ表示にする。指定がなければ「続きから」の章の分野
  const view = params.get('view') ?? groupKeyOf(resume, groups);
  const selected = groups.find((g) => g.key === view) ?? ts;
  const select = (key: string) => {
    setParams({ view: key }, { replace: true });
    // 1列表示のときは、切り替わった一覧が画面の外にあるので、そこまで移動する
    if (window.matchMedia('(max-width: 900px)').matches) {
      requestAnimationFrame(() => document.getElementById('dash-detail-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
  };

  return (
    <div className="dashboard">
      {/* ---------- 左：インスペクター ---------- */}
      <aside className="dash-inspector" aria-label="学習の全体像">
        <section className="dash-total" aria-labelledby="dash-total-title">
          <div className="dash-total-head">
            <h2 id="dash-total-title">全体の学習進捗</h2>
            <span className="dash-total-pct">{pct(done, all.length)}%</span>
          </div>
          <Bar value={pct(done, all.length)} label="全体の進捗" />
          <p className="dash-total-sub">
            <strong>{done}</strong> / {all.length} 章完了
          </p>
          <p className="dash-total-sub">
            練習問題 <strong>{exercises.solved}</strong> / {exercises.total} 問正解
            {exercises.solved > 0 && <>（ヒントなし {exercises.noHint}問）</>}
          </p>
        </section>

        <nav className="dash-nav" aria-label="表示する分野">
          <p className="dash-nav-label">中心に学ぶ</p>
          <NavItem group={ts} selected={selected.key === ts.key} onSelect={select} />
          <p className="dash-nav-label">周辺知識（{extras.length}分野）</p>
          {extras.map((g) => (
            <NavItem key={g.key} group={g} selected={selected.key === g.key} onSelect={select} />
          ))}
        </nav>
      </aside>

      {/* ---------- 右：内容 ---------- */}
      <div className="dash-body">
        {/* 上の帯：あいさつと、続きの章へのボタン */}
        <section className="dash-card dash-resume" aria-labelledby="dash-title">
          <div className="dash-resume-info">
            <div className="dash-resume-head">
              <h1 id="dash-title" className="dash-title">
                {started ? `おかえりなさい、${auth.user.name}さん` : `ようこそ、${auth.user.name}さん`}
              </h1>
              <p className={`dash-sync ${auth.sync}`}>
                <span className="dash-sync-dot" aria-hidden="true" />
                {SYNC_TEXT[auth.sync]}
              </p>
            </div>
            <p className="dash-resume-goal">
              {started ? '前回の続き' : '最初の章'}：{editionTitle(resume.edition)} {chapterLabel(resume)}「{resume.title}」— {resume.goal}
            </p>
          </div>
          <Link className="btn primary dash-resume-btn" to={chapterPath(resume)}>
            {started ? '続きから再開' : '学びはじめる'}
            <Icon name="chevron" size={16} />
          </Link>
        </section>

        {/* 選んだ分野の、章ごとの進み具合 */}
        <section className="dash-card dash-detail" aria-labelledby="dash-detail-title">
          <header className="dash-detail-head">
            <div>
              <h2 id="dash-detail-title" className="dash-detail-title">
                <span className="dash-detail-icon">
                  <FieldIcon title={selected.title} size={20} />
                </span>
                {selected.title} — 章ごとの進捗
                <span className="dash-badge primary">{pct(selected.done, selected.chapters.length)}% 完了</span>
              </h2>
              <p className="dash-detail-sub">{selected.description}</p>
            </div>
            <p className="dash-detail-count">
              <strong>{selected.done}</strong> / {selected.chapters.length} 章
            </p>
          </header>

          <div className="dash-detail-scroll">
            {selected.sections.map((section) => (
              <div key={section.title || 'all'} className="dash-chapter-section">
                {section.title && <h3 className="dash-chapter-section-title">{section.title}</h3>}
                <ul className="dash-chapters">
                  {section.chapters.map(({ ch, status }) => (
                    <li key={ch.id}>
                      <Link
                        to={chapterPath(ch)}
                        className={`dash-chapter ${status}${ch.id === resume.id ? ' current' : ''}`}
                        aria-current={ch.id === resume.id ? 'step' : undefined}
                        title={`${ch.title}（${STATUS_TEXT[status]}）`}
                      >
                        <StatusIcon status={status} size={15} />
                        <span className="dash-chapter-num">{String(ch.number).padStart(2, '0')}</span>
                        <span className="dash-chapter-title">{ch.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ---------- 部品 ---------- */

/** 分野ごとのアイコン（SF Symbols 風の線画）。key は buildGroups の key ではなく分野名で引く */
const FIELD_ICONS: Record<string, string[]> = {
  TypeScript編: ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13.5 5l-3 14'],
  開発の土台: ['M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', 'M7 10l3 2-3 2', 'M12.5 15H17'],
  Webの基礎: [
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
    'M3 12h18',
    'M12 3c2.4 2.6 3.6 5.6 3.6 9s-1.2 6.4-3.6 9c-2.4-2.6-3.6-5.6-3.6-9S9.6 5.6 12 3z',
  ],
  デザイン: [
    'M12 3a9 9 0 1 0 0 18c1 0 1.6-.7 1.6-1.6 0-.9-.7-1.3-.7-2.1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3z',
    'M7.5 11.5h.01',
    'M10 7.5h.01',
    'M14.5 7.5h.01',
  ],
  Webアプリ: ['M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M3 9h18', 'M6 6.5h.01', 'M8.5 6.5h.01'],
  データベース: [
    'M12 3c3.9 0 7 1.3 7 3s-3.1 3-7 3-7-1.3-7-3 3.1-3 7-3z',
    'M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6',
    'M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3',
  ],
  公開と運用: ['M7 18a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.5', 'M12 12v8', 'M9 15l3-3 3 3'],
  ネイティブアプリ: ['M9 2.5h6a2 2 0 0 1 2 2v15a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z', 'M11 18.5h2'],
  コンピュータの基礎知識: [
    'M8.5 7h7A1.5 1.5 0 0 1 17 8.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 15.5v-7A1.5 1.5 0 0 1 8.5 7z',
    'M10 10h4v4h-4z',
    'M9.5 3v4M14.5 3v4M9.5 17v4M14.5 17v4M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4',
  ],
  AIの活用: ['M11 3l1.8 4.7 4.7 1.8-4.7 1.8L11 16l-1.8-4.7L4.5 9.5l4.7-1.8z', 'M18.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z'],
};
const FALLBACK_ICON = ['M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z', 'M5 17a3 3 0 0 1 3-3h11'];

function FieldIcon({ title, size = 18 }: { title: string; size?: number }) {
  return (
    <svg className="dash-field-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {(FIELD_ICONS[title] ?? FALLBACK_ICON).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function NavItem({ group, selected, onSelect }: { group: Group; selected: boolean; onSelect: (key: string) => void }) {
  const complete = group.done === group.chapters.length;
  return (
    <button
      type="button"
      className={`dash-nav-item${selected ? ' selected' : ''}`}
      onClick={() => onSelect(group.key)}
      aria-pressed={selected}
    >
      <span className={`dash-nav-icon ${complete ? 'done' : group.done > 0 || group.learning > 0 ? 'learning' : 'todo'}`}>
        <FieldIcon title={group.title} size={16} />
      </span>
      <span className="dash-nav-title">{group.title}</span>
      <span className={`dash-nav-count${complete ? ' complete' : ''}`}>
        {group.done}/{group.chapters.length}
      </span>
    </button>
  );
}

function Bar({ value, label }: { value: number; label?: string }) {
  return (
    <div
      className="dash-bar"
      role={label ? 'progressbar' : undefined}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? value : undefined}
      aria-hidden={label ? undefined : true}
    >
      <div style={{ width: `${value}%` }} />
    </div>
  );
}

/* ---------- 計算 ---------- */

type Entry = { ch: ChapterMeta; status: ChapterStatus };
type Group = {
  key: string;
  title: string;
  description: string;
  chapters: Entry[];
  /** 右側の一覧の区切り。TypeScript編は部ごとに分け、周辺知識の分野は区切りなし（title が空） */
  sections: { title: string; chapters: Entry[] }[];
  done: number;
  learning: number;
};

/** 左側に並べる単位：TypeScript編まるごと1つと、周辺知識編の分野（部）ごと */
function buildGroups(p: ProgressState): Group[] {
  const entry = (ch: ChapterMeta): Entry => ({
    ch,
    status: chapterStatus(p, ch),
  });
  const make = (key: string, title: string, description: string, sections: { title: string; chapters: Entry[] }[]): Group => {
    const chapters = sections.flatMap((s) => s.chapters);
    return {
      key,
      title,
      description,
      chapters,
      sections,
      done: chapters.filter((c) => c.status === 'done').length,
      learning: chapters.filter((c) => c.status === 'learning').length,
    };
  };
  const ts = editions.find((e) => e.id === 'ts');
  const extra = editions.find((e) => e.id === 'extra');
  return [
    make(
      'ts',
      ts?.title ?? 'TypeScript編',
      ts?.description ?? '',
      (ts?.parts ?? []).map((part) => ({
        title: part.title,
        chapters: part.chapters.map(entry),
      })),
    ),
    ...(extra?.parts ?? []).map((part, i) =>
      make(`x${i + 1}`, part.title, `周辺知識編の「${part.title}」の分野です。`, [{ title: '', chapters: part.chapters.map(entry) }]),
    ),
  ];
}

function groupKeyOf(ch: ChapterMeta, groups: Group[]) {
  return groups.find((g) => g.chapters.some((c) => c.ch.id === ch.id))?.key ?? 'ts';
}

/** 最後に開いた章（完了していれば、同じ編のその次の未完了の章）。何もなければ TypeScript編の最初の未完了の章 */
function resumeChapter(p: ProgressState): ChapterMeta {
  const last = allChapters.find((c) => c.id === p.lastChapter);
  if (last && chapterStatus(p, last) !== 'done') return last;
  const edition = last?.edition ?? 'ts';
  const sameEdition = allChapters.filter((c) => c.edition === edition && c.load);
  const from = last ? sameEdition.indexOf(last) + 1 : 0;
  return (
    sameEdition.slice(from).find((c) => chapterStatus(p, c) !== 'done') ??
    allChapters.find((c) => c.load && chapterStatus(p, c) !== 'done') ??
    allChapters[0]
  );
}

function exerciseStats(p: ProgressState) {
  const all = allChapters.flatMap((c) => [...c.exercises, ...(c.inlineExercises ?? [])]);
  const solved = all.filter((e) => p.solved[e.id]);
  return {
    total: all.length,
    solved: solved.length,
    noHint: solved.filter((e) => !p.hintsSeen[e.id]).length,
  };
}

function chapterLabel(ch: ChapterMeta) {
  const part = editions.flatMap((e) => e.parts).find((x) => x.chapters.includes(ch))?.title;
  return ch.edition === 'ts' || !part ? `第${ch.number}章` : `${part}・第${ch.number}章`;
}

function editionTitle(id: EditionId) {
  return editions.find((e) => e.id === id)?.title ?? '';
}

function pct(n: number, total: number) {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}
