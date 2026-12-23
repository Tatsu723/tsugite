import { PROJECTS } from '../../../terminal/fs';
import { Repo } from '../../../terminal/git/repo';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';

const APP = `${PROJECTS}/kakeibo`;
const repo = (s: Shell) => Repo.find(s.fs, APP);

const HISTORY = `export type Expense = { id: number; title: string; amount: number };

export function total(list: Expense[]): number {
  return list.reduce((sum, e) => sum + e.amount, 0);
}
`;
const HISTORY_NEW = `${HISTORY}
export function removeExpense(list: Expense[], id: number): Expense[] {
  return list.filter((e) => e.id !== id);
}
`;
const CONFIG = `export const CURRENCY = "円";
export const MONTHLY_BUDGET = 50000;
`;
const TEST = `import { total } from "./history.ts";

const result = total([{ id: 1, title: "昼食", amount: 600 }, { id: 2, title: "本", amount: 1400 }]);
if (result !== 2000) throw new Error("合計がまちがっています：" + result);
console.log("テストは成功しました");
`;
const TEST_WEAK = TEST.replace('if (result !== 2000) throw new Error("合計がまちがっています：" + result);\n', '');

const exercises: Exercise[] = [
  {
    id: 'x29-review',
    title: 'AI の変更を確かめて、必要なものだけ取り込む',
    kind: 'terminal',
    prompt: `
家計簿アプリで、AI に「支出を1件削除する関数 \`removeExpense\` を \`src/history.ts\` に足して」と頼みました。AI は作業を終えましたが、頼んでいないことまでしているようです。

- \`git status\` と \`git diff\` で、何が変わったかを確かめる
- 頼んだ変更だけを残し、頼んでいない変更は元に戻す。新しく作られたいらないファイルも消す
- 残した変更をコミットする
`,
    initial: { 'kakeibo/src/history.ts': HISTORY, 'kakeibo/src/config.ts': CONFIG, 'kakeibo/src/history.test.ts': TEST },
    solution: `git status
git diff
git restore src/config.ts src/history.test.ts   # 頼んでいない変更を捨てる
rm memo.tmp                                     # 新しいファイルは restore では消えない
node src/history.test.ts
git add src/history.ts
git commit -m "支出を削除する関数を追加"`,
    terminal: {
      cwd: 'kakeibo',
      setup: `git config --global user.name "Sato Taro"
git config --global user.email "sato@example.com"
cd kakeibo
git init
git add .
git commit -m "支出の合計を計算する"
echo '${HISTORY_NEW.trimEnd()}' > src/history.ts
echo '${CONFIG.replace('50000', '100000').trimEnd()}' > src/config.ts
echo '${TEST_WEAK.trimEnd()}' > src/history.test.ts
echo "作業用のメモ：あとで消す" > memo.tmp`,
      solve: `git restore src/config.ts src/history.test.ts
rm memo.tmp
git add -A
git commit -m "支出を削除する関数を追加"`,
      checks: [
        {
          label: '頼んだ変更（src/history.ts の removeExpense）がコミットされている',
          test: (s) => repo(s).blob(repo(s).commitTree(repo(s).head).get('src/history.ts')).includes('removeExpense'),
        },
        { label: 'src/config.ts の予算が、元の 50000 のままになっている', test: (s) => s.fs.read(`${APP}/src/config.ts`) === CONFIG && committed(s, 'src/config.ts', CONFIG) },
        {
          label: 'テストの確認が弱められていない（src/history.test.ts が元のまま）',
          detail: 'テストを通すために、AI がテストのほうを書き換えることがあります。git diff で確かめましょう',
          test: (s) => s.fs.read(`${APP}/src/history.test.ts`) === TEST && committed(s, 'src/history.test.ts', TEST),
        },
        { label: 'いらないファイル（memo.tmp）が残っていない', test: (s) => !s.fs.exists(`${APP}/memo.tmp`) && !repo(s).commitTree(repo(s).head).has('memo.tmp') },
        {
          label: 'コミットしていない変更が残っていない',
          test: async (s) => {
            s.cwd = APP;
            return (await s.capture('git status -s')).stdout === '';
          },
        },
      ],
    },
    hints: [
      '`git diff` は、`-` の行が変更前、`+` の行が変更後です。ファイルごとに「頼んだことか」を考えましょう。',
      '1つのファイルの変更だけを捨てるときは、`git restore ファイル名` を使います。`git restore .` だと、頼んだ変更まで消えてしまいます。',
      '新しく作られたファイルは Git がまだ管理していないので、`git restore` では消えません。`rm` で消します。',
    ],
  },
];

function committed(s: Shell, path: string, text: string): boolean {
  const r = repo(s);
  return r.blob(r.commitTree(r.head).get(path)) === text;
}

export default exercises;
