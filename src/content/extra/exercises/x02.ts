import { PROJECTS } from '../../../terminal/fs';
import { Repo } from '../../../terminal/git/repo';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';

const APP = `${PROJECTS}/my-app`;
const URL = 'https://github.com/sato/my-app.git';
const repo = (s: Shell) => Repo.find(s.fs, APP);
const headFiles = (s: Shell) => repo(s).commitTree(repo(s).head);
const inMyApp = (s: Shell) => repo(s).root === APP;
const run = async (s: Shell, line: string) => {
  s.cwd = APP;
  return s.capture(line, AbortSignal.timeout(10000));
};
const clean = async (s: Shell) => (await run(s, 'git status -s')).stdout === '';

const SATO = `git config --global user.name "Sato Taro"
git config --global user.email "sato@example.com"`;

const PRICE = `const TAX_RATE = 0.08;
const SHIPPING = 300;

const price = 1000;
console.log(Math.floor(price * (1 + TAX_RATE)) + SHIPPING);
`;

const exercises: Exercise[] = [
  {
    id: 'x02-commit',
    title: '最初のコミットを作る',
    kind: 'terminal',
    prompt: `
\`my-app\` フォルダにいます。まだ Git で管理されていません。次の順に進めましょう。

- 名前とメールアドレスを登録して、\`my-app\` をリポジトリにする（名前とメールアドレスは、練習用の架空のものでかまいません）
- \`.gitignore\` を作り、\`node_modules\` と \`.env\` を Git に入れないようにする
- 残りのファイルをすべてコミットする（\`.gitignore\` も入れる）

コミットする前に \`git status\` で、入れたくないファイルが含まれていないかを確かめましょう。
`,
    initial: {
      'my-app/main.ts': 'console.log("買い物アプリ");\n',
      'my-app/README.md': '# 買い物アプリ\n',
      'my-app/.env': 'API_KEY=abc123-secret\n',
      'my-app/node_modules/typescript/package.json': '{ "name": "typescript" }\n',
    },
    solution: `git config --global user.name "Sato Taro"
git config --global user.email "sato@example.com"
git init
code .gitignore          # node_modules/ と .env の2行を書く
git status               # node_modules と .env が出てこないことを確かめる
git add .
git commit -m "最初のコミット"`,
    terminal: {
      cwd: 'my-app',
      solve: `${SATO}
git init
echo "node_modules/" > .gitignore
echo ".env" >> .gitignore
git add .
git commit -m "最初のコミット"`,
      checks: [
        { label: 'my-app がリポジトリになっている', detail: 'my-app の中で git init を実行しましょう', test: inMyApp },
        { label: 'コミットがある', detail: 'git log で履歴を確かめましょう', test: (s) => repo(s).head !== null },
        {
          label: 'main.ts・README.md・.gitignore がコミットされている',
          test: (s) => ['main.ts', 'README.md', '.gitignore'].every((p) => headFiles(s).has(p)),
        },
        {
          label: 'node_modules と .env が、履歴のどこにも入っていない',
          detail: '一度コミットに入れたものは、あとで消しても履歴に残ります。「初期状態に戻す」でやり直しましょう',
          test: (s) => {
            const r = repo(s);
            return r.head !== null && r.history([r.head]).every((c) => ![...r.commitTree(c.id).keys()].some((p) => p === '.env' || p.startsWith('node_modules/')));
          },
        },
        {
          label: '.env と node_modules のファイルは、フォルダに残っている',
          test: (s) => s.fs.isFile(`${APP}/.env`) && s.fs.isDir(`${APP}/node_modules/typescript`),
        },
        { label: 'コミットしていない変更が残っていない', detail: 'git status で確かめましょう', test: async (s) => inMyApp(s) && (await clean(s)) },
      ],
    },
    hints: [
      '`.gitignore` には、入れたくないものを1行に1つずつ書きます。フォルダには `/` を付けて `node_modules/` のように書きます。',
      '`code .gitignore` でエディタが開きます。`echo "node_modules/" > .gitignore` のように、リダイレクトで書くこともできます。',
      'まちがえて `git add` したものは、`git rm --cached ファイル名` でステージから外せます。',
    ],
  },
  {
    id: 'x02-branch',
    title: 'ブランチで作業して、マージする',
    kind: 'terminal',
    prompt: `
\`main\` ブランチに、コミットが1つあります。\`main\` を直接変えずに、新しいファイルを足しましょう。

- \`add-tax\` というブランチを作って移動する
- \`tax.ts\` を作ってコミットする（中身は自由。空でなければ何でもかまいません）
- \`main\` に戻って、\`add-tax\` をマージする。\`add-tax\` ブランチは消さずに残しておく

\`main\` に戻ったとき、\`ls\` で \`tax.ts\` が見えなくなることも確かめてみましょう。
`,
    initial: { 'my-app/main.ts': 'console.log("買い物アプリ");\n' },
    solution: `git switch -c add-tax
code tax.ts                 # 何か書く
git add tax.ts
git commit -m "税率を追加"
git switch main
ls                          # tax.ts はまだない
git merge add-tax`,
    terminal: {
      cwd: 'my-app',
      setup: `${SATO}
cd my-app
git init
git add .
git commit -m "最初のコミット"`,
      solve: `git switch -c add-tax
echo "export const TAX_RATE = 0.1;" > tax.ts
git add tax.ts
git commit -m "税率を追加"
git switch main
git merge add-tax`,
      checks: [
        {
          label: 'add-tax ブランチに tax.ts がコミットされている',
          test: (s) => {
            const r = repo(s);
            const e = r.commitTree(r.ref('refs/heads/add-tax')).get('tax.ts');
            return !!e && r.blob(e).trim() !== '';
          },
        },
        { label: '今いるブランチが main になっている', test: (s) => repo(s).branch === 'main' },
        {
          label: 'main に add-tax がマージされている',
          detail: 'main にいる状態で git merge add-tax を実行しましたか？',
          test: (s) => {
            const r = repo(s);
            const [main, tax] = [r.ref('refs/heads/main'), r.ref('refs/heads/add-tax')];
            return !!main && !!tax && r.ancestors(main).has(tax) && r.commitTree(main).has('tax.ts');
          },
        },
        { label: 'コミットしていない変更が残っていない', test: clean },
      ],
    },
    hints: [
      'ブランチを作って移動するのは `git switch -c 名前`、あるブランチに移動するのは `git switch 名前` です。',
      '今どのブランチにいるかは、`git status` の1行目か、`git branch` の `*` でわかります。',
      'マージは「取り込む側」のブランチにいる状態で実行します。',
    ],
  },
  {
    id: 'x02-conflict',
    title: 'コンフリクトを解決する',
    kind: 'terminal',
    prompt: `
\`main\` では税率を、\`free-shipping\` ブランチでは送料を変えました。となりあった行なので、マージするとコンフリクトが起きます。

- \`main\` に \`free-shipping\` をマージする
- コンフリクトした \`price.ts\` を開き、税率は \`main\` の \`0.1\`、送料は \`free-shipping\` の \`0\` になるように直す（記号の行も消す）
- もう一度 \`add\` と \`commit\` をして、マージを終える

直したら \`node price.ts\` を実行して、\`1100\` と表示されることを確かめましょう。
`,
    initial: { 'my-app/price.ts': PRICE },
    solution: `git merge free-shipping     # コンフリクトが起きる
git status
code price.ts               # 次の2行だけを残し、<<<<<<< ======= >>>>>>> の行を消す
                            #   const TAX_RATE = 0.1;
                            #   const SHIPPING = 0;
node price.ts
git add price.ts
git commit -m "送料無料の変更をマージ"`,
    terminal: {
      cwd: 'my-app',
      setup: `${SATO}
cd my-app
git init
git add .
git commit -m "最初のコミット"
git switch -c free-shipping
echo '${PRICE.replace('300', '0').trimEnd()}' > price.ts
git commit -am "送料を無料にする"
git switch main
echo '${PRICE.replace('0.08', '0.1').trimEnd()}' > price.ts
git commit -am "税率を10%にする"`,
      solve: `git merge free-shipping
echo '${PRICE.replace('300', '0').replace('0.08', '0.1').trimEnd()}' > price.ts
git add price.ts
git commit -m "送料無料の変更をマージ"`,
      checks: [
        {
          label: 'コンフリクトの記号（<<<<<<< など）が残っていない',
          test: (s) => !/^(<{7}|={7}|>{7})/m.test(s.fs.read(`${APP}/price.ts`) ?? '<<<<<<<'),
        },
        {
          label: '税率が 0.1、送料が 0 になっている',
          test: (s) => /TAX_RATE\s*=\s*0?\.10*\s*;?/.test(s.fs.read(`${APP}/price.ts`) ?? '') && /SHIPPING\s*=\s*0\s*;?\s*$/m.test(s.fs.read(`${APP}/price.ts`) ?? ''),
        },
        { label: 'node price.ts で 1100 と表示される', test: async (s) => (await run(s, 'node price.ts')).stdout.trim() === '1100' },
        {
          label: 'main に、2つのブランチを合わせたコミットがある',
          detail: 'git add と git commit で、マージを終えましたか？',
          test: (s) => {
            const r = repo(s);
            const [main, other] = [r.ref('refs/heads/main'), r.ref('refs/heads/free-shipping')];
            return r.branch === 'main' && !r.merging && !!main && !!other && r.history([main]).some((c) => c.parents.length === 2 && c.parents.includes(other));
          },
        },
        { label: 'コミットしていない変更が残っていない', test: clean },
      ],
    },
    hints: [
      '`<<<<<<< HEAD` から `=======` までが今いる `main` の内容、`=======` から `>>>>>>> free-shipping` までが取り込む側の内容です。',
      'どちらか片方を丸ごと選ぶのではなく、`main` の税率と `free-shipping` の送料を1行ずつ残します。',
      'わからなくなったら、`git merge --abort` でマージする前に戻れます。',
    ],
  },
  {
    id: 'x02-push',
    title: 'push を断られたときの対処',
    kind: 'terminal',
    prompt: `
あなたは \`main\` に1つコミットをしました。ところがその間に、チームの田中さんが GitHub の \`main\` に別のコミットを push しています。

- まず \`git push\` を実行して、断られることを確かめる
- 田中さんのコミットを取り込んでから、もう一度 push する

最後に \`git log --oneline\` で、田中さんのコミットと自分のコミットの両方が入っていることを確かめましょう。
`,
    initial: { 'my-app/main.ts': 'console.log("買い物アプリ");\n' },
    solution: `git push                 # 断られる
git pull --no-rebase     # 田中さんのコミットを取り込んで、マージする
git push
git log --oneline`,
    terminal: {
      cwd: 'my-app',
      setup: `${SATO}
cd my-app
git init
git add .
git commit -m "最初のコミット"
git remote add origin ${URL}
git push -u origin main
cd ..
git clone ${URL} tanaka
cd tanaka
git config user.name "Tanaka Hanako"
git config user.email "tanaka@example.com"
echo "# 買い物アプリ" > README.md
git add .
git commit -m "README を追加"
git push
cd ..
rm -rf tanaka
cd my-app
echo 'console.log("ようこそ");' >> main.ts
git commit -am "あいさつを追加"`,
      solve: 'git pull --no-rebase; git push',
      checks: [
        {
          label: 'GitHub の main に、自分のコミットが入っている',
          test: (s) => messages(s).includes('あいさつを追加'),
        },
        {
          label: '田中さんのコミットが消えていない',
          detail: '--force で上書きすると、ほかの人のコミットが消えてしまいます。「初期状態に戻す」でやり直しましょう',
          test: (s) => messages(s).includes('README を追加'),
        },
        { label: '手元の main と GitHub の main が同じコミットになっている', test: (s) => repo(s).ref('refs/heads/main') === remote(s).ref('refs/heads/main') },
      ],
    },
    hints: [
      'GitHub の新しいコミットを手元に取り込むのは `git pull` です。',
      '手元と GitHub の両方に新しいコミットがあると、`git pull` だけでは「合わせ方を決めてください」と止まります。マージで合わせるときは `git pull --no-rebase` です。',
    ],
  },
];

function remote(s: Shell): Repo {
  const dir = '/.github.com/sato/my-app.git';
  return new Repo(s.fs, dir, dir);
}
function messages(s: Shell): string[] {
  const r = remote(s);
  return r.history([r.ref('refs/heads/main')!]).map((c) => c.message);
}

export default exercises;
