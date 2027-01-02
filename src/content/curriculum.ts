import type { ComponentType } from 'react';
import type { ChapterMeta, Edition, EditionId, Part } from './types';
import { extraExercises } from './extra/exercises';
import { exercisesByChapter } from './ts/exercises';

const mdxModules = import.meta.glob<{ default: ComponentType }>('./ts/chapters/*.mdx');
const extraMdxModules = import.meta.glob<{ default: ComponentType }>('./extra/chapters/*.mdx');

type Row = [number: number, title: string, goal: string, fixedId?: string];

/**
 * TypeScript編の部。章の ID（URL・進捗のキー・ファイル名）は、ふつうは番号から ch01 のように作る。
 * 章を追加・削除して番号がずれた章は、4つめの要素で元の ID を指定し、URL と学習の記録を保つ。
 */
function tsPart(title: string, rows: Row[]): Part {
  return {
    title,
    chapters: rows.map(([number, chTitle, goal, fixedId]) => {
      const id = fixedId ?? `ch${String(number).padStart(2, '0')}`;
      return {
        id,
        edition: 'ts',
        number,
        title: chTitle,
        goal,
        load: mdxModules[`./ts/chapters/${id}.mdx`],
        exercises: exercisesByChapter[id] ?? [],
      } satisfies ChapterMeta;
    }),
  };
}

/**
 * 周辺知識編の部。章の ID（URL と進捗のキー）は、ふつうは番号から x01 のように作る。
 * 章を追加・削除して番号がずれた章は、4つめの要素で元の ID を指定し、URL と既読の記録を保つ。
 */
function extraPart(title: string, rows: [number, string, string, string?][]): Part {
  return {
    title,
    chapters: rows.map(([number, chTitle, goal, fixedId]) => {
      const id = fixedId ?? `x${String(number).padStart(2, '0')}`;
      return {
        id,
        edition: 'extra',
        number,
        title: chTitle,
        goal,
        load: extraMdxModules[`./extra/chapters/${id}.mdx`],
        exercises: [],
        inlineExercises: extraExercises[id],
      } satisfies ChapterMeta;
    }),
  };
}

export const editions: Edition[] = [
  {
    id: 'ts',
    title: 'TypeScript編',
    description: 'ブラウザだけで完結。環境構築なしで、型を書きながら言語そのものを学びます。',
    parts: [
      tsPart('はじめに', [
        [0, 'プログラミングとTypeScript', 'プログラムとは何か、そしてTypeScriptで学ぶ理由を説明できるようになります。'],
        [1, 'この教材の使い方', 'エディタでコードを実行・提出でき、エラーメッセージを落ち着いて読めるようになります。'],
      ]),
      tsPart('基本の文法', [
        [2, 'はじめてのプログラム', 'console.log で文字を出力し、コメントでコードに説明を書けるようになります。'],
        [3, '値と演算', '数値・文字列・真偽値を使って計算し、結果を読みやすく出力できるようになります。'],
        [4, '変数', 'const と let で値に名前を付け、再代入するかどうかで使い分けられるようになります。'],
        [5, 'データ型', 'リテラルとプリミティブ型がわかり、型注釈と型推論で変数の型を決められるようになります。', 'ch25'],
        [6, '制御構文', '条件分岐と繰り返しで、状況に応じて動きが変わるプログラムを書けるようになります。', 'ch05'],
        [7, '配列', '複数の値を配列にまとめ、ループで1つずつ処理できるようになります。', 'ch06'],
        [8, '関数', '処理に名前を付けて関数にまとめ、引数と戻り値に型を付け、スコープを理解できるようになります。', 'ch07'],
        [9, 'オブジェクト', '関連するデータをオブジェクトにまとめ、プロパティとメソッドを使い分けられるようになります。', 'ch08'],
        [10, '型エイリアス', 'type で型に名前を付け、オブジェクト型・配列型・関数型を書き、| と & で型を組み合わせられるようになります。', 'ch09'],
      ]),
      tsPart('TypeScriptらしい書き方', [
        [11, '型の絞り込み', 'typeof や値の比較でユニオン型を絞り込み、型ごとに安全に使い分けられるようになります。', 'ch10'],
        [12, 'null と undefined', '「値がないかもしれない」ことを型で表し、?. と ?? で安全に扱えるようになります。', 'ch11'],
        [13, '配列メソッドとコールバック', 'map / filter / find / some / every / reduce で、配列の処理を短く読みやすく書けるようになります。', 'ch12'],
        [14, 'ジェネリクス入門', 'Array<T> のような型の読み方がわかり、どんな型にも使える関数を書けるようになります。', 'ch13'],
        [15, '値と参照', 'コピーと共有の違いを理解し、元のデータを壊さずに更新できるようになります。', 'ch14'],
        [16, '判別可能なユニオン', 'タグ付きのユニオン型で状態を表し、場合分けの漏れを型で防げるようになります。', 'ch15'],
        [17, 'interface とクラス', 'interface で約束を決め、それを満たすクラスを書けるようになります。', 'ch16'],
        [18, '型の抜け穴と道具', 'any や as の危険を知り、unknown と Utility Types で安全に型を付けられるようになります。', 'ch17'],
        [19, '演習：コンソール版ToDo管理', 'これまでの知識を組み合わせて、小さなアプリを段階的に作れるようになります。', 'ch18'],
      ]),
      tsPart('実用的なプログラムへ', [
        [20, 'エラー処理', '例外を投げて受け止め、失敗の可能性を型で表現できるようになります。', 'ch19'],
        [21, '組み込みオブジェクト', 'Map / Set / Date / JSON を使い、よくある処理を短く書けるようになります。', 'ch20'],
        [22, 'モジュール', 'import / export でコードを複数のファイルに分けられるようになります。', 'ch21'],
        [23, '非同期処理', 'Promise と async / await を理解し、fetch で取得したデータに型を付けられるようになります。', 'ch22'],
        [24, '入出力とファイル', '標準入力・コマンドの引数・ファイルを Node.js で読み書きし、外から来たデータを確かめて使えるようになります。', 'ch23'],
        [25, 'HTTPリクエストを処理する', '届いたリクエストをメソッドとパスで振り分け、データを確かめてレスポンスを返す関数を書けるようになります。', 'ch24'],
      ]),
    ],
  },
  {
    id: 'extra',
    title: '周辺知識編',
    description: 'コマンド・Git・デザイン・Webアプリ・DB・ネイティブアプリ・AIの活用まで。',
    parts: [
      extraPart('開発の土台', [
        [1, 'コマンドライン', 'ターミナル、Node.js と npm、tsc / tsconfig.json', 'x01'],
        [2, 'Git / GitHub', 'コミット、ブランチ、マージ、プルリクエスト', 'x02'],
        [3, '開発ツール', 'VS Code、ESLint + Prettier、Vitest、コンパイラとバンドラ', 'x03'],
      ]),
      extraPart('Webの基礎', [
        [4, 'HTML / CSS', '文書構造、ボックスモデル、Flexbox / Grid', 'x04'],
        [5, 'ブラウザとDOM', 'DOM操作、イベント、開発者ツール', 'x05'],
        [6, 'デバッグ', 'スタックトレースの読み方、原因の絞り込み、ブレークポイント、開発者ツールとサーバーのログ', 'x38'],
        [7, 'Webの仕組み', 'HTTP、URL、ステータスコード、REST API', 'x06'],
      ]),
      extraPart('企画とデザイン', [
        [8, '企画と設計', '作るものを決める、機能を絞る（MVP）、画面・データ・API の洗い出し、作る順番', 'x37'],
        [9, 'UI/UXデザイン', 'レイアウト、配色、タイポグラフィ、アクセシビリティ', 'x07'],
        [10, 'Figma', 'ワイヤーフレーム、プロトタイプ、デザインからの実装', 'x08'],
      ]),
      extraPart('Webアプリ', [
        [11, 'フロントエンド', 'React の考え方、JSX、props、イベント、状態、useEffect・useRef・自作フック、CSS Modules', 'x09'],
        [12, '画面遷移', 'React Router による画面の切り替え、URL の id、リンク、見つからないページ', 'x39'],
        [13, 'バックエンド', 'Hono、ルーティング、Zod によるバリデーション', 'x10'],
        [14, 'フロントとバックをつなぐ', 'Hono RPC で型を共有、Cloudflare Workers へのデプロイ', 'x11'],
        [15, '演習：簡単なWebアプリを作る', 'React + Hono で「ひとことメモ」アプリを作り、Cloudflare Workers に公開する', 'x33'],
      ]),
      extraPart('データベース', [
        [16, 'データベースの基礎', 'SQLite、テーブル設計、正規化、SQL', 'x12'],
        [17, 'TypeScriptから使う', 'Drizzle ORM + Cloudflare D1、マイグレーション', 'x13'],
        [18, '認証', 'セッション、Cookie、OAuth、パスワードの安全な扱い', 'x14'],
      ]),
      extraPart('公開と運用', [
        [19, 'デプロイ', 'Cloudflare Workers、本番用D1、シークレット管理', 'x15'],
        [20, 'セキュリティ', 'XSS、CSRF、SQLインジェクション', 'x16'],
        [21, 'チーム開発', 'Issue運用、コードレビュー、GitHub Actions', 'x17'],
        [22, 'ライセンス', '著作権、MIT・Apache・GPL の違い、ライブラリや素材の確かめ方、LICENSE の付け方', 'x36'],
        [23, '演習：データベースとログインのあるアプリを作る', '「ひとことメモ」に D1 と GitHub ログインを足し、自分のメモだけ消せるアプリとして公開する', 'x40'],
      ]),
      extraPart('ネイティブアプリ', [
        [24, 'Tauri入門', 'React + Vite の画面をネイティブアプリにする（デスクトップ・モバイル）', 'x18'],
        [25, 'Rust入門（Tauriに必要な範囲）', '所有権と借用、Result、enum、Tauriコマンド', 'x19'],
        [26, 'Tauriでモバイルへ', 'iOS / Android 向けのビルド', 'x20'],
        [27, '演習：簡単なネイティブアプリを作る', 'Tauri で「メモ帳」アプリを作り、ファイルの保存とインストーラーの作成まで', 'x34'],
      ]),
      extraPart('コンピュータの基礎知識', [
        [28, 'コンピュータの仕組み', 'CPU・メモリ・ストレージ、2進数と単位、小数の誤差、文字コード', 'x21'],
        [29, 'OS', 'プロセスとスレッド、ストリームと標準ストリーム（しくみと歴史）、ファイルシステム、権限', 'x25'],
        [30, 'ネットワーク', 'IPアドレス、DNS、TCP/IP モデルと OSI 参照モデル、HTTPS', 'x24'],
      ]),
      extraPart('AIの活用', [
        [31, 'AIでアプリを作る全体像', '生成AIの得意・不得意、無料ツールで作る流れ（Stitch → AI Studio → Antigravity CLI）', 'x26'],
        [32, 'Google Stitchで画面を設計する', 'プロンプトから画面デザインを生成、修正の指示、コードやFigmaへの書き出し', 'x27'],
        [33, 'Google AI Studioで試作する', 'Gemini との対話、Build モードでのアプリ生成、APIキーの取得', 'x28'],
        [34, 'Antigravity CLIで開発する', 'ローカルでのエージェント開発、指示の出し方、変更のレビューとGitでの管理', 'x29'],
        [35, '演習：3つのツールでアプリを作る', 'Stitchの設計とAI Studioの試作を手元に持ち込み、Antigravity CLIで完成・公開まで', 'x30'],
        [36, 'MCPでAIを拡張する', 'MCPの仕組み（ツール呼び出し、JSON-RPC、tools/list と tools/call）、MCPサーバーをCLIに接続する', 'x31'],
        [37, 'AIと安全に付き合う', '生成コードの確認、APIキーと個人情報の扱い、無料枠と利用規約', 'x32'],
      ]),
    ],
  },
];

export const allChapters: ChapterMeta[] = editions.flatMap((e) => e.parts.flatMap((p) => p.chapters));

export function findChapter(edition: string | undefined, id: string | undefined) {
  const list = allChapters.filter((c) => c.edition === (edition as EditionId));
  const index = list.findIndex((c) => c.id === id);
  if (index === -1) return null;
  return { chapter: list[index], prev: list[index - 1] ?? null, next: list[index + 1] ?? null };
}

export function chapterPath(ch: Pick<ChapterMeta, 'edition' | 'id'>) {
  return `/learn/${ch.edition}/${ch.id}`;
}
