/** 行ごとの差分と、3つの版からのマージ */

/** 改行を含んだまま、行に分ける */
export const splitLines = (text: string): string[] => text.match(/[^\n]*\n|[^\n]+$/g) ?? [];

/** a[aStart, aEnd) を b[bStart, bEnd) に置きかえる変更 */
export type Change = { aStart: number; aEnd: number; bStart: number; bEnd: number };

/** これより大きいファイルは、全体が変わったとみなす */
const MAX_CELLS = 4_000_000;

export function diffLines(a: string[], b: string[]): Change[] {
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const n = a.length - head - tail;
  const m = b.length - head - tail;
  if (!n && !m) return [];
  if (!n || !m || n * m > MAX_CELLS) return [{ aStart: head, aEnd: head + n, bStart: head, bEnd: head + m }];
  // lcs[i][j]：a の i 行目以降と b の j 行目以降で、共通する行の最大の数
  const w = m + 1;
  const lcs = new Uint32Array((n + 1) * w);
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i * w + j] = a[head + i] === b[head + j] ? lcs[(i + 1) * w + j + 1] + 1 : Math.max(lcs[(i + 1) * w + j], lcs[i * w + j + 1]);
  const changes: Change[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[head + i] === b[head + j]) {
      i++;
      j++;
      continue;
    }
    const c = { aStart: head + i, aEnd: 0, bStart: head + j, bEnd: 0 };
    while ((i < n || j < m) && !(i < n && j < m && a[head + i] === b[head + j])) {
      if (j >= m || (i < n && lcs[(i + 1) * w + j] >= lcs[i * w + j + 1])) i++;
      else j++;
    }
    c.aEnd = head + i;
    c.bEnd = head + j;
    changes.push(c);
  }
  // Git と同じく、同じ行が続くところの変更は、できるだけ後ろに寄せる
  return changes.map((c, k) => slide(c, a, b, changes[k + 1]));
}

function slide(c: Change, a: string[], b: string[], next?: Change): Change {
  const limit = next ? next.aStart : a.length;
  const pure = c.aStart === c.aEnd ? b : c.bStart === c.bEnd ? a : null;
  if (!pure) return c;
  const [s, e] = pure === b ? ['bStart', 'bEnd'] as const : ['aStart', 'aEnd'] as const;
  const r = { ...c };
  while (r.aEnd < limit && pure[r[s]] === pure[r[e]]) {
    r.aStart++;
    r.aEnd++;
    r.bStart++;
    r.bEnd++;
  }
  return r;
}

/** git diff の @@ から始まる部分 */
export function unified(before: string, after: string): string {
  const a = splitLines(before);
  const b = splitLines(after);
  const CONTEXT = 3;
  const groups: Change[][] = [];
  for (const c of diffLines(a, b)) {
    const last = groups.at(-1);
    if (last && c.aStart - last.at(-1)!.aEnd <= CONTEXT * 2) last.push(c);
    else groups.push([c]);
  }
  const line = (mark: string, l: string) => (l.endsWith('\n') ? mark + l : `${mark}${l}\n\\ No newline at end of file\n`);
  const range = (start: number, count: number) => `${count ? start + 1 : start}${count === 1 ? '' : `,${count}`}`;
  return groups
    .map((g) => {
      const from = Math.max(0, g[0].aStart - CONTEXT);
      const to = Math.min(a.length, g.at(-1)!.aEnd + CONTEXT);
      const bFrom = g[0].bStart - (g[0].aStart - from);
      const bTo = g.at(-1)!.bEnd + (to - g.at(-1)!.aEnd);
      let out = `@@ -${range(from, to - from)} +${range(bFrom, bTo - bFrom)} @@\n`;
      let i = from;
      for (const c of g) {
        out += a.slice(i, c.aStart).map((l) => line(' ', l)).join('');
        out += a.slice(c.aStart, c.aEnd).map((l) => line('-', l)).join('');
        out += b.slice(c.bStart, c.bEnd).map((l) => line('+', l)).join('');
        i = c.aEnd;
      }
      return out + a.slice(i, to).map((l) => line(' ', l)).join('');
    })
    .join('');
}

export function countChanges(before: string, after: string): { added: number; removed: number } {
  const changes = diffLines(splitLines(before), splitLines(after));
  return {
    added: changes.reduce((s, c) => s + c.bEnd - c.bStart, 0),
    removed: changes.reduce((s, c) => s + c.aEnd - c.aStart, 0),
  };
}

/** 共通の祖先 base からの2つの変更を合わせる。同じ場所を違う内容に変えていたら、印を付けて残す */
export function merge3(base: string, ours: string, theirs: string, labels: { ours: string; theirs: string }): { text: string; conflict: boolean } {
  const o = splitLines(base);
  const a = splitLines(ours);
  const b = splitLines(theirs);
  const da = diffLines(o, a);
  const db = diffLines(o, b);
  const out: string[] = [];
  let conflict = false;
  let pos = 0;
  let i = 0;
  let j = 0;
  /** 元の版の [from, to) が、変更のあとではどの行になるか */
  const side = (lines: string[], own: Change[], from: number, to: number, all: Change[]) => {
    const before = all.filter((c) => c.aEnd <= from && !own.includes(c)).at(-1);
    const shift = before ? before.bEnd - before.aEnd : 0;
    const start = from + shift;
    const last = own.at(-1);
    return lines.slice(start, last ? to + (last.bEnd - last.aEnd) : to + shift);
  };
  while (i < da.length || j < db.length) {
    const from = Math.min(da[i]?.aStart ?? Infinity, db[j]?.aStart ?? Infinity);
    let to = from;
    const ownA: Change[] = [];
    const ownB: Change[] = [];
    // 重なる変更と、すぐ隣の行の変更を、1つのかたまりとして扱う
    for (;;) {
      if (i < da.length && (da[i].aStart < to || da[i].aStart === from || (da[i].aStart === to && ownB.length))) {
        to = Math.max(to, da[i].aEnd);
        ownA.push(da[i++]);
      } else if (j < db.length && (db[j].aStart < to || db[j].aStart === from || (db[j].aStart === to && ownA.length))) {
        to = Math.max(to, db[j].aEnd);
        ownB.push(db[j++]);
      } else break;
    }
    out.push(...o.slice(pos, from));
    const sa = side(a, ownA, from, to, da);
    const sb = side(b, ownB, from, to, db);
    if (!ownB.length || sa.join('') === sb.join('')) out.push(...sa);
    else if (!ownA.length) out.push(...sb);
    else {
      conflict = true;
      let head = 0;
      while (head < sa.length && head < sb.length && sa[head] === sb[head]) head++;
      let tail = 0;
      while (tail < sa.length - head && tail < sb.length - head && sa[sa.length - 1 - tail] === sb[sb.length - 1 - tail]) tail++;
      const whole = (ls: string[]) => ls.map((l) => (l.endsWith('\n') ? l : `${l}\n`));
      out.push(...sa.slice(0, head), `<<<<<<< ${labels.ours}\n`, ...whole(sa.slice(head, sa.length - tail)), '=======\n');
      out.push(...whole(sb.slice(head, sb.length - tail)), `>>>>>>> ${labels.theirs}\n`, ...sa.slice(sa.length - tail));
    }
    pos = to;
  }
  out.push(...o.slice(pos));
  return { text: out.join(''), conflict };
}
