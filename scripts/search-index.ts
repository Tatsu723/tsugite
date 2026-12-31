/**
 * サイト内検索の索引を作る Vite プラグイン。
 *
 * src/content/{ts,extra}/chapters/*.mdx をビルド時に読み、h2 / h3 の見出しごとに
 * 「見出し・本文（プレーンテキスト）」へ分けて、仮想モジュール virtual:search-index として出す。
 * 画面側は検索を開いたときに初めて import するので、最初の読み込みは重くならない。
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import type { SearchDoc, SearchSection } from '../src/search/types.ts';

const VIRTUAL_ID = 'virtual:search-index';
const RESOLVED_ID = '\0' + VIRTUAL_ID;

export function searchIndexPlugin(): Plugin {
  const root = join(process.cwd(), 'src/content');
  const dirs = [
    { edition: 'ts' as const, dir: join(root, 'ts/chapters') },
    { edition: 'extra' as const, dir: join(root, 'extra/chapters') },
  ];
  return {
    name: 'search-index',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return;
      const docs: SearchDoc[] = [];
      for (const { edition, dir } of dirs) {
        for (const file of readdirSync(dir).filter((f) => f.endsWith('.mdx')).sort()) {
          const path = join(dir, file);
          this.addWatchFile(path);
          docs.push({ edition, id: file.replace(/\.mdx$/, ''), sections: splitSections(readFileSync(path, 'utf8')) });
        }
      }
      return `export default ${JSON.stringify(docs)};`;
    },
    handleHotUpdate({ file, server }) {
      if (!file.endsWith('.mdx')) return;
      const mod = server.moduleGraph.getModuleById(RESOLVED_ID);
      if (mod) server.moduleGraph.invalidateModule(mod);
    },
  };
}

/** MDX を見出しごとに区切る（コードブロックの中の # は見出しとして扱わない） */
export function splitSections(source: string): SearchSection[] {
  const sections: SearchSection[] = [];
  let current: SearchSection = { heading: null, parent: null, level: null, text: '' };
  let lastH2: string | null = null;
  let buf: string[] = [];
  let inFence = false;

  const flush = () => {
    current.text = toPlainText(buf.join('\n'));
    if (current.heading !== null || current.text) sections.push(current);
    buf = [];
  };

  for (const line of source.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const m = !inFence && /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) {
      flush();
      const level = m[1].length as 2 | 3;
      const heading = inlineToText(m[2]);
      if (level === 2) lastH2 = heading;
      current = { heading, parent: level === 3 ? lastH2 : null, level, text: '' };
    } else {
      buf.push(line);
    }
  }
  flush();
  return sections;
}

/** 見出し 1 行ぶんの Markdown を、画面に出る文字に直す */
function inlineToText(s: string) {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(\*|_)(.+?)\1/g, '$2')
    .trim();
}

/** 本文の MDX をプレーンテキストにする。コンポーネントは属性の文字列（問題文・解説など）だけ残す */
function toPlainText(src: string) {
  let s = src
    .replace(/^\s*(import|export)\s.*$/gm, '')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  s = stripJsxTags(s);
  s = s
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) return '';
      if (/^\s*\|?\s*:?-{3,}/.test(line)) return '';
      // 表の行（| で始まる行）だけ、区切りの | を空白にする（|| 演算子は残す）
      const cells = /^\s*\|/.test(line) ? line.replace(/(?<!\|)\|(?!\|)/g, ' ') : line;
      return inlineToText(cells.replace(/^\s*(>\s*)+/, '').replace(/^\s*([-*+]|\d+\.)\s+/, ''));
    })
    .join(' ');
  return s.replace(/\s+/g, ' ').trim();
}

/** <Figure alt="..." /> のような JSX タグを、属性の文字列だけに置き換える（引用符や {} の中の > に注意して読む） */
function stripJsxTags(s: string) {
  let out = '';
  let i = 0;
  while (i < s.length) {
    const isTag = s[i] === '<' && /[A-Z/]/.test(s[i + 1] ?? '') && (s[i + 1] !== '/' || /[A-Z]/.test(s[i + 2] ?? ''));
    if (!isTag) {
      out += s[i++];
      continue;
    }
    // タグの終わりの > まで読み、途中の文字列リテラルを拾う
    let j = i + 1;
    const strings: string[] = [];
    let depth = 0;
    while (j < s.length) {
      const c = s[j];
      if (c === '"' || c === "'" || c === '`') {
        const end = findStringEnd(s, j);
        strings.push(s.slice(j + 1, end));
        j = end + 1;
        continue;
      }
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth <= 0) break;
      j++;
    }
    out += ' ' + strings.filter((t) => !/^(https?:|\.{0,2}\/|[\w-]+\.(png|svg|jpe?g))/.test(t)).join(' ') + ' ';
    i = j + 1;
  }
  return out;
}

function findStringEnd(s: string, start: number) {
  const q = s[start];
  let k = start + 1;
  while (k < s.length && s[k] !== q) {
    if (s[k] === '\\') k++;
    k++;
  }
  return k;
}
