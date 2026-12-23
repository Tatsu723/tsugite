import type { Exercise } from '../content/types';

/**
 * any や型アサーションによる「ごまかし」を見つける（仕様書 3.3）。
 * コメント・文字列の中身を空白に置き換えてから、単語として探す。
 */
export function findBanned(code: string, forbid: { any?: boolean; assertion?: boolean } | undefined): string[] {
  if (!forbid) return [];
  const src = stripCommentsAndStrings(code)
    // import { a as b } / export { a as b } / import * as ns は型アサーションではない
    .replace(/\b(import|export)\s+(type\s+)?\{[^}]*\}/g, ' ')
    .replace(/\bimport\s+\*\s+as\s+[\w$]+/g, ' ');
  const found: string[] = [];
  if (forbid.any && /(?<![\w$.])any(?![\w$])/.test(src)) {
    found.push('この問題では `any` を使えません。');
  }
  if (forbid.assertion && /(?<![\w$.])as\s+(?!const\b)[\w$({[<'"`]/.test(src)) {
    found.push('この問題では型アサーション（`as 型`）を使えません。');
  }
  return found;
}

/** 問題ごとに決めた「使ってほしくない書き方」（reject）を見つける */
export function findRejected(code: string, reject: Exercise['reject']): string[] {
  if (!reject) return [];
  const src = stripCommentsAndStrings(code);
  return reject.filter((r) => r.pattern.test(src)).map((r) => r.message);
}

export function stripCommentsAndStrings(code: string): string {
  let out = '';
  let i = 0;
  // テンプレートリテラルの ${ } の入れ子を追跡する
  const braceStack: number[] = [];
  let depth = 0;
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');

  while (i < code.length) {
    const c = code[i];
    const next = code[i + 1];
    if (c === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? code.length : end;
      out += blank(code.slice(i, stop));
      i = stop;
    } else if (c === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? code.length : end + 2;
      out += blank(code.slice(i, stop));
      i = stop;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < code.length && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' ? 2 : 1;
      out += c + blank(code.slice(i + 1, j)) + (code[j] ?? '');
      i = j + 1;
    } else if (c === '`' || (c === '}' && braceStack.length > 0 && braceStack[braceStack.length - 1] === depth)) {
      if (c === '}') braceStack.pop();
      let j = i + 1;
      while (j < code.length && code[j] !== '`' && !(code[j] === '$' && code[j + 1] === '{')) {
        j += code[j] === '\\' ? 2 : 1;
      }
      out += c + blank(code.slice(i + 1, j));
      if (code[j] === '$') {
        braceStack.push(depth);
        out += '${';
        i = j + 2;
      } else {
        out += code[j] ?? '';
        i = j + 1;
      }
    } else {
      if (c === '{') depth++;
      if (c === '}') depth--;
      out += c;
      i++;
    }
  }
  return out;
}
