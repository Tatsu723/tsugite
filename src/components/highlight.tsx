import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-shell-session';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-yaml';
import type { ReactNode } from 'react';

// 読み込んだときに Prism がページ全体を書き換えないようにする（色付けは Highlight だけが行う）
Prism.manual = true;

/** ``` の後ろに書く言語名やファイルの拡張子 → Prism の言語名。ここにないもの（text など）は色を付けない */
const GRAMMARS: Record<string, string> = {
  ts: 'typescript',
  typescript: 'typescript',
  node: 'typescript',
  tsx: 'tsx',
  js: 'javascript',
  json: 'json',
  jsonc: 'json',
  bash: 'shell-session', // $ から始まる行をコマンド、それ以外を出力として扱う
  sh: 'bash',
  html: 'markup',
  css: 'css',
  c: 'c',
  rs: 'rust',
  rust: 'rust',
  sql: 'sql',
  yaml: 'yaml',
  yml: 'yaml',
};

/** エディタ（Monaco）に近い色でコードを表示する。色は global.css の .tok-* で決める */
export function Highlight({ code = '', lang }: { code?: string; lang: string }) {
  const grammar = Prism.languages[GRAMMARS[lang] ?? ''];
  if (!grammar) return code;
  return <>{render(Prism.tokenize(code, grammar))}</>;
}

/** ファイル名から言語名を決める。はじめのファイルがない演習（ターミナルの問題など）では、名前が undefined になる */
export const langOf = (fileName: string | undefined) => fileName?.split('.').pop() ?? '';

function render(stream: Prism.TokenStream): ReactNode {
  if (typeof stream === 'string') return stream;
  if (Array.isArray(stream)) return stream.map((t, i) => (typeof t === 'string' ? t : <Token key={i} token={t} />));
  return <Token token={stream} />;
}

function Token({ token }: { token: Prism.Token }) {
  // Promise や Array は string や number と同じ種類（builtin）になるが、エディタでは型の名前の色になる
  if (token.type === 'builtin' && token.content === 'console') return 'console';
  const type = token.type === 'builtin' && /^[A-Z]/.test(String(token.content)) ? 'class-name' : token.type;
  return <span className={`tok-${type}`}>{render(token.content)}</span>;
}
