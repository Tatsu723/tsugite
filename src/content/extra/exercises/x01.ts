import { PROJECTS } from '../../../terminal/fs';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';

const at = (path: string) => `${PROJECTS}/${path}`;
const json = (shell: Shell, path: string) => JSON.parse(shell.fs.read(at(path)) ?? '');
const limit = () => AbortSignal.timeout(10000);

const APP = {
  'my-app/main.ts': 'console.log("こんにちは");\n',
  'my-app/package.json': '{\n  "name": "my-app"\n}\n',
};

const MAIN_TS = `const price: number = "300";
const count: number = 2;

console.log("合計は" + (price + price * (count - 1)) + "円です");
`;

const exercises: Exercise[] = [
  {
    id: 'x01-files',
    title: 'フォルダとファイルを整理する',
    kind: 'terminal',
    prompt: `
\`~/projects\` フォルダを、次の状態にしましょう。

- \`my-app\` の中の \`old.txt\` を削除する（ほかのファイルは残す）
- \`~/projects\` の中に \`notes\` フォルダを作り、その中に空のファイル \`todo.txt\` を作る
- 最後に、\`notes\` フォルダに移動しておく

どの順番でも、どんなコマンドを使ってもかまいません。\`ls\` と \`pwd\` で確かめながら進め、できたら「提出」を押しましょう。
`,
    initial: { 'memo.txt': '牛乳を買う\nレポートを出す\n', ...APP, 'my-app/old.txt': '昔のメモ\n' },
    solution: `rm my-app/old.txt
mkdir notes
cd notes
touch todo.txt`,
    terminal: {
      solve: 'rm my-app/old.txt; mkdir notes; cd notes; touch todo.txt',
      checks: [
        { label: 'my-app の中の old.txt がなくなっている', test: (s) => s.fs.isDir(at('my-app')) && !s.fs.exists(at('my-app/old.txt')) },
        {
          label: 'ほかのファイルが残っている',
          detail: 'memo.txt・my-app/main.ts・my-app/package.json のどれかが見つかりません。「初期状態に戻す」でやり直せます',
          test: (s) => ['memo.txt', 'my-app/main.ts', 'my-app/package.json'].every((p) => s.fs.isFile(at(p))),
        },
        { label: '~/projects の中に notes フォルダがある', detail: 'pwd で、どこに作ったかを確かめましょう', test: (s) => s.fs.isDir(at('notes')) },
        { label: 'notes の中に空の todo.txt がある', test: (s) => s.fs.read(at('notes/todo.txt')) === '' },
        { label: '今いるフォルダが notes になっている', test: (s) => s.cwd === at('notes') },
      ],
    },
    hints: [
      '別のフォルダのファイルは、`cd` で移動してから名前で指定するか、`my-app/old.txt` のようにパスで指定します。',
      'フォルダを作るのは `mkdir`、空のファイルを作るのは `touch`、削除するのは `rm` です。',
    ],
  },
  {
    id: 'x01-path',
    title: '相対パスで指定する',
    kind: 'terminal',
    prompt: `
今、\`~/projects/my-app/src\` にいます。\`cd\` で**移動せずに**、次のことをしましょう。

- \`~/projects\` にある \`secret.txt\` の中身を表示する。フォルダの名前が1つ書いてあります
- その名前のフォルダを、\`my-app\` の中（\`src\` の隣）に作る
`,
    initial: { 'secret.txt': 'components\n', ...APP, 'my-app/src/index.ts': 'console.log("start");\n' },
    solution: `cat ../../secret.txt      # components と表示される
mkdir ../components`,
    terminal: {
      cwd: 'my-app/src',
      solve: 'cat ../../secret.txt; mkdir ../components',
      checks: [
        {
          label: 'my-app の中に、secret.txt に書かれた名前のフォルダがある',
          detail: '「ls ..」で、my-app の中身を確かめましょう',
          test: (s) => s.fs.isDir(at('my-app/components')),
        },
        { label: 'src の中や ~/projects には作っていない', test: (s) => !s.fs.exists(at('my-app/src/components')) && !s.fs.exists(at('components')) },
        { label: '今いるフォルダが ~/projects/my-app/src のまま', detail: '「cd ~/projects/my-app/src」で戻れます', test: (s) => s.cwd === at('my-app/src') },
      ],
    },
    hints: [
      '1つ上のフォルダは `..`、2つ上は `../..` です。今いる `src` の1つ上が `my-app`、2つ上が `projects` です。',
      '`mkdir` にも、`mkdir ../名前` のように相対パスを渡せます。',
    ],
  },
  {
    id: 'x01-tsc',
    title: 'TypeScript のプロジェクトを作って動かす',
    kind: 'terminal',
    prompt: `
\`hello-ts\` フォルダに \`src/main.ts\` だけが入っています。TypeScript のプロジェクトとして動くようにしましょう。

- \`npm init -y\` で \`package.json\` を作り、TypeScript を**開発用**として入れる
- \`tsconfig.json\` を作って、\`npx tsc\` で変換する。\`main.ts\` に型エラーが1つあるので、\`code src/main.ts\` でエディタを開いて直し、もう一度変換する
- \`node dist/main.js\` で実行して、\`合計は600円です\` と表示されることを確かめる
`,
    initial: { 'hello-ts/src/main.ts': MAIN_TS },
    solution: `npm init -y
npm install -D typescript
npx tsc --init
npx tsc                 # 型エラーが表示される
code src/main.ts        # 1行目の "300" を 300 に直す
npx tsc
node dist/main.js`,
    terminal: {
      cwd: 'hello-ts',
      solve: `npm init -y && npm install -D typescript && npx tsc --init && echo '${MAIN_TS.replace('"300"', '300').trimEnd()}' > src/main.ts && npx tsc && node dist/main.js`,
      checks: [
        {
          label: 'package.json の devDependencies に typescript がある',
          detail: '開発用として入れるときは、-D を付けます',
          test: (s) => 'typescript' in (json(s, 'hello-ts/package.json').devDependencies ?? {}),
        },
        { label: 'tsconfig.json がある', test: (s) => s.fs.isFile(at('hello-ts/tsconfig.json')) },
        {
          label: '型エラーがない',
          detail: '「npx tsc」を実行して、エラーの場所を確かめましょう',
          test: async (s) => {
            s.cwd = at('hello-ts');
            return s.fs.isFile(at('hello-ts/src/main.ts')) && (await s.capture('npx tsc --noEmit', limit())).exitCode === 0;
          },
        },
        {
          label: 'node dist/main.js で「合計は600円です」と表示される',
          detail: 'main.ts を直したあとに、もう一度 npx tsc で変換しましたか？',
          test: async (s) => {
            s.cwd = at('hello-ts');
            return (await s.capture('node dist/main.js', limit())).stdout.trim() === '合計は600円です';
          },
        },
      ],
    },
    hints: [
      '使うコマンドは、「npm でパッケージを入れる」と「tsc で TypeScript を変換する」の節にあります。',
      'tsc のエラーは `src/main.ts:1:7` のように、ファイル名・行・列の順に場所を表示します。',
      '`price` の型は `number` なのに、文字列の `"300"` を入れています。',
    ],
  },
];

export default exercises;
