/**
 * コマンドの1行を読み取る。対応しているのは、引用符・`\`・`#` のコメント・`&&` `||` `;`・
 * パイプ・リダイレクト（`>` `>>` `<` `2>` `2>>` `2>&1`）・`$?` `$HOME`・`~`・`*`。
 */
export type Redirect = { fd: 0 | 1 | 2; mode: 'read' | 'write' | 'append' | 'dup'; target: string };
export type Command = { args: string[]; redirects: Redirect[] };
/** パイプでつながったコマンドの列と、前の結果によって実行するかどうかの条件 */
export type Pipeline = { when: 'always' | 'success' | 'failure'; commands: RawCommand[] };

/** quoted な部分は ~ や * を展開しない */
type Part = { text: string; quoted: boolean; vars: boolean };
export type Word = Part[];
export type RawCommand = { words: Word[]; redirects: { fd: 0 | 1 | 2; mode: Redirect['mode']; target: Word }[] };

export class ShellSyntaxError extends Error {}

type Token = { word: Word } | { op: string };
const OPS = ['2>&1', '2>>', '2>', '&&', '||', '>>', '>', '<', '|', ';'];

function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let word: Word | null = null;
  const add = (text: string, quoted: boolean, vars: boolean) => {
    word ??= [];
    const last = word.at(-1);
    if (last && last.quoted === quoted && last.vars === vars) last.text += text;
    else word.push({ text, quoted, vars });
  };
  const flush = () => {
    if (word) tokens.push({ word });
    word = null;
  };
  let i = 0;
  while (i < line.length) {
    const c = line[i];
    if (/\s/.test(c)) {
      flush();
      if (c === '\n') tokens.push({ op: ';' });
      i++;
      continue;
    }
    if (c === '#' && !word) {
      while (i < line.length && line[i] !== '\n') i++;
      continue;
    }
    if (c === "'") {
      const end = line.indexOf("'", i + 1);
      if (end === -1) throw new ShellSyntaxError("閉じる ' がありません");
      add(line.slice(i + 1, end), true, false);
      i = end + 1;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let text = '';
      add('', true, true);
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && /["\\$`]/.test(line[j + 1] ?? '')) {
          if (text) add(text, true, true);
          text = '';
          add(line[j + 1], true, false);
          j += 2;
        } else text += line[j++];
      }
      if (j >= line.length) throw new ShellSyntaxError('閉じる " がありません');
      if (text) add(text, true, true);
      i = j + 1;
      continue;
    }
    if (c === '\\') {
      if (i + 1 < line.length && line[i + 1] !== '\n') add(line[i + 1], true, false);
      i += 2;
      continue;
    }
    // 2> は、直前が空白のときだけ「標準エラー出力」の意味になる
    const op = OPS.find((o) => line.startsWith(o, i) && !(o.startsWith('2') && word));
    if (op) {
      flush();
      tokens.push({ op });
      i += op.length;
      continue;
    }
    if (c === '&') throw new ShellSyntaxError('バックグラウンド実行（&）には対応していません');
    add(c, false, true);
    i++;
  }
  flush();
  return tokens;
}

const REDIRECTS: Record<string, [0 | 1 | 2, Redirect['mode']]> = {
  '>': [1, 'write'],
  '>>': [1, 'append'],
  '<': [0, 'read'],
  '2>': [2, 'write'],
  '2>>': [2, 'append'],
};

export function parseLine(line: string): Pipeline[] {
  const tokens = tokenize(line);
  const list: Pipeline[] = [];
  let when: Pipeline['when'] = 'always';
  let commands: RawCommand[] = [];
  let current: RawCommand = { words: [], redirects: [] };
  const isEmpty = () => !current.words.length && !current.redirects.length;
  const unexpected = (op: string) => new ShellSyntaxError(`parse error near \`${op}'`);

  const endPipeline = (op: string | null) => {
    if (isEmpty()) {
      if (commands.length || (op && op !== ';') || (!op && when !== 'always')) throw unexpected(op ?? '\\n');
      return;
    }
    list.push({ when, commands: [...commands, current] });
    commands = [];
    current = { words: [], redirects: [] };
  };

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if ('word' in t) {
      current.words.push(t.word);
    } else if (t.op === '2>&1') {
      current.redirects.push({ fd: 2, mode: 'dup', target: [] });
    } else if (REDIRECTS[t.op]) {
      const next = tokens[++i];
      if (!next || !('word' in next)) throw unexpected(next && 'op' in next ? next.op : '\\n');
      const [fd, mode] = REDIRECTS[t.op];
      current.redirects.push({ fd, mode, target: next.word });
    } else if (t.op === '|') {
      if (isEmpty()) throw unexpected('|');
      commands.push(current);
      current = { words: [], redirects: [] };
    } else {
      endPipeline(t.op);
      when = t.op === '&&' ? 'success' : t.op === '||' ? 'failure' : 'always';
    }
  }
  endPipeline(null);
  return list;
}
