import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'ch20-1',
    title: '単語の出現回数を Map で数える',
    kind: 'function',
    prompt: `空白区切りの文章を受け取り、単語ごとの出現回数を数えた \`Map\` を返す関数 \`countWords\` を書きましょう。
\`Map\` には、単語が最初に出てきた順に登録します。

例：\`countWords("a b a")\` は \`Map { "a" => 2, "b" => 1 }\`

文字列を空白で区切って配列にするには \`文字列.split(" ")\` を使います。空文字列 \`""\` は数えません。`,
    initial: `function countWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  // ここに処理を書こう
  return counts;
}

console.log(countWords("to be or not to be"));
`,
    solution: `function countWords(text: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of text.split(" ")) {
    if (word === "") continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return counts;
}

console.log(countWords("to be or not to be"));
`,
    tests: [
      { expr: 'countWords("a b a")', expected: 'new Map([["a", 2], ["b", 1]])' },
      {
        expr: 'countWords("to be or not to be")',
        expected: 'new Map([["to", 2], ["be", 2], ["or", 1], ["not", 1]])',
      },
      { expr: 'countWords("")', expected: 'new Map()' },
      { expr: 'countWords("x  x")', expected: 'new Map([["x", 2]])' },
    ],
    hints: [
      '文章を単語に分けて1つずつ見ながら、その単語の回数を1増やします。空文字列は飛ばします。',
      '`counts.get(word)` は `number | undefined` です。まだ出ていない単語は、0回と考えます。',
      '`counts.set(word, (counts.get(word) ?? ＿＿) + ＿＿);` の形です。',
    ],
  },
  {
    id: 'ch20-2',
    title: 'Set で重複を取り除く',
    kind: 'function',
    prompt: `数値の配列を受け取り、重複を取り除いて**小さい順**に並べた新しい配列を返す関数 \`uniqueSorted\` を書きましょう。

例：\`uniqueSorted([3, 1, 3, 2, 1])\` は \`[1, 2, 3]\``,
    initial: `function uniqueSorted(nums: number[]): number[] {
  // ここに処理を書こう
  return nums;
}

console.log(uniqueSorted([3, 1, 3, 2, 1]));
`,
    solution: `function uniqueSorted(nums: number[]): number[] {
  return [...new Set(nums)].sort((a, b) => a - b);
}

console.log(uniqueSorted([3, 1, 3, 2, 1]));
`,
    tests: [
      { expr: 'uniqueSorted([3, 1, 3, 2, 1])', expected: '[1, 2, 3]' },
      { expr: 'uniqueSorted([])', expected: '[]' },
      { expr: 'uniqueSorted([10, 9, 10, 100])', expected: '[9, 10, 100]' },
      { expr: '(() => { const a = [2, 1]; uniqueSorted(a); return a; })()', expected: '[2, 1]' },
    ],
    hints: [
      '「重複を取り除く」と「小さい順に並べる」の2つに分けて考えます。',
      '重複は `Set` に入れると消えます。引数なしの `sort()` は文字列として並べるので、`100` が `9` より前に来てしまいます。',
      '`[...new Set(＿＿)].sort((a, b) => ＿＿)` の形です。',
    ],
  },
  {
    id: 'ch20-3',
    title: '日付を日本語で表示する',
    kind: 'function',
    prompt: `\`Date\` を受け取り、\`"2026年11月27日（金）"\` の形の文字列を返す関数 \`formatDate\` を書きましょう。
曜日は \`getDay()\`（0 が日曜日、6 が土曜日）で求められます。`,
    initial: `function formatDate(date: Date): string {
  const days: string[] = ["日", "月", "火", "水", "木", "金", "土"];
  return \`\${date.getFullYear()}年\${date.getMonth()}月\${date.getDate()}日\`;
}

console.log(formatDate(new Date(2026, 10, 27)));
`,
    solution: `function formatDate(date: Date): string {
  const days: string[] = ["日", "月", "火", "水", "木", "金", "土"];
  return \`\${date.getFullYear()}年\${date.getMonth() + 1}月\${date.getDate()}日（\${days[date.getDay()]}）\`;
}

console.log(formatDate(new Date(2026, 10, 27)));
`,
    tests: [
      { expr: 'formatDate(new Date(2026, 10, 27))', expected: '"2026年11月27日（金）"' },
      { expr: 'formatDate(new Date(2026, 0, 1))', expected: '"2026年1月1日（木）"' },
      { expr: 'formatDate(new Date(2025, 11, 31))', expected: '"2025年12月31日（水）"' },
    ],
    hints: [
      '年・月・日・曜日を、それぞれ `Date` のメソッドで取り出します。',
      '`getMonth()` は 0 から始まる（1月が 0）ので、そのままでは1つずれます。',
      '曜日は、`"日"` から `"土"` までの配列を用意して、`days[＿＿]` で取り出します。',
    ],
  },
  {
    id: 'ch20-4',
    title: 'JSON を安全に読み込む',
    kind: 'function',
    advanced: true,
    prompt: `JSON の文字列を受け取り、それが「数値の配列」なら、その配列を返す関数 \`parseScores\` を書きましょう。
次の場合は、空の配列 \`[]\` を返します。

- JSON として正しくない文字列（\`JSON.parse\` が例外を投げる）
- 配列でない、または数値以外の要素が含まれている

\`any\` と型アサーションは使わずに書きましょう。値が配列かどうかは \`Array.isArray(値)\` で調べられます。`,
    initial: `function parseScores(json: string): number[] {
  return JSON.parse(json);
}

console.log(parseScores("[80, 95, 72]"));
console.log(parseScores("こわれたデータ"));
`,
    solution: `function parseScores(json: string): number[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) {
    return [];
  }
  const scores: number[] = [];
  for (const item of data) {
    if (typeof item !== "number") {
      return [];
    }
    scores.push(item);
  }
  return scores;
}

console.log(parseScores("[80, 95, 72]"));
console.log(parseScores("こわれたデータ"));
`,
    tests: [
      { expr: 'parseScores("[80, 95, 72]")', expected: '[80, 95, 72]' },
      { expr: 'parseScores("こわれたデータ")', expected: '[]' },
      { expr: 'parseScores("{\\"a\\": 1}")', expected: '[]' },
      { expr: 'parseScores("[1, \\"2\\", 3]")', expected: '[]' },
      { expr: 'parseScores("[]")', expected: '[]' },
    ],
    forbid: { any: true, assertion: true },
    hints: [
      '`JSON.parse` の結果は、まず `unknown` 型の変数に入れましょう。`try` / `catch` で例外を受け止めます。',
      '`Array.isArray(data)` で配列か確かめたら、for...of で要素が `number` かどうかを1つずつ確かめます。',
      '確かめた要素だけを `number[]` の配列に `push` していけば、`as` を使わずに型を付けられます。',
    ],
  },
];

export default exercises;
