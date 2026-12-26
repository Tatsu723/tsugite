import { PROJECTS } from '../../../terminal/fs';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';
import { ACCESS_LOG, REPORT_TS } from '../terminalFiles';

const read = (s: Shell, name: string) => (s.fs.read(`${PROJECTS}/${name}`) ?? '').trim();
const NOT_FOUND = ACCESS_LOG.split('\n').filter((l) => l.includes(' 404 '));

const exercises: Exercise[] = [
  {
    id: 'x25-pipe',
    title: 'ログから、必要な行だけを取り出す',
    kind: 'terminal',
    prompt: `
\`access.log\` は、サーバーに来たリクエストの記録です。1行に「IP アドレス・メソッド・パス・ステータスコード・大きさ」が並んでいます。

- ステータスコードが \`404\`（見つからない）の行だけを、\`not-found.txt\` に保存する
- その行数を、\`count.txt\` に保存する

\`404\` という文字は、パスや大きさにも出てきます。\`cat access.log\` で中身を見て、余計な行が混ざらないようにしましょう。
`,
    initial: { 'access.log': ACCESS_LOG },
    solution: `cat access.log
grep " 404 " access.log > not-found.txt
grep " 404 " access.log | wc -l > count.txt
cat not-found.txt count.txt`,
    terminal: {
      solve: 'grep " 404 " access.log > not-found.txt; cat access.log | grep " 404 " | wc -l > count.txt',
      checks: [
        {
          label: 'not-found.txt に、ステータスコードが 404 の行がすべて入っている',
          test: (s) => NOT_FOUND.every((l) => read(s, 'not-found.txt').split('\n').includes(l)),
        },
        {
          label: 'not-found.txt に、余計な行が入っていない',
          detail: '前後に空白を付けて " 404 " と探すと、ステータスコードだけを選べます',
          test: (s) => s.fs.exists(`${PROJECTS}/not-found.txt`) && read(s, 'not-found.txt').split('\n').every((l) => NOT_FOUND.includes(l)),
        },
        { label: 'count.txt に、その行数が入っている', test: (s) => read(s, 'count.txt') === String(NOT_FOUND.length) },
        { label: 'access.log が変わっていない', test: (s) => s.fs.read(`${PROJECTS}/access.log`) === ACCESS_LOG },
      ],
    },
    hints: [
      '`grep "探す言葉" ファイル名` で、その言葉を含む行だけを取り出せます。',
      '画面に出る内容をファイルに保存するには、うしろに `> ファイル名` を付けます。',
      '行数は `wc -l` で数えられます。`|` で、前のコマンドの結果を渡しましょう。',
    ],
  },
  {
    id: 'x25-redirect',
    title: '結果とエラーメッセージを、別々に保存する',
    kind: 'terminal',
    prompt: `
\`node report.ts\` を実行すると、売上の合計と、「おかしな値を飛ばしました」というメッセージが表示されます。

- 売上の合計（標準出力）だけを \`result.txt\` に保存する
- メッセージ（標準エラー出力）だけを \`errors.txt\` に保存する

\`report.ts\` は書き換えずに、コマンドの書き方だけで分けましょう。
`,
    initial: { 'report.ts': REPORT_TS },
    solution: `node report.ts                                # どちらも画面に出る
node report.ts > result.txt 2> errors.txt
cat result.txt
cat errors.txt`,
    terminal: {
      solve: 'node report.ts > result.txt 2> errors.txt',
      checks: [
        { label: 'result.txt に、売上の合計だけが入っている', test: (s) => read(s, 'result.txt') === '売上の合計：4400円' },
        { label: 'errors.txt に、メッセージだけが入っている', test: (s) => read(s, 'errors.txt') === 'おかしな値を飛ばしました：-50' },
        { label: 'report.ts が変わっていない', test: (s) => s.fs.read(`${PROJECTS}/report.ts`) === REPORT_TS },
      ],
    },
    hints: ['標準出力の行き先を変えるのは `>`、標準エラー出力の行き先を変えるのは `2>` です。', '`>` と `2>` は、1つのコマンドに両方付けられます。'],
  },
  {
    id: 'x25-chmod',
    title: 'スクリプトを実行できるようにする',
    kind: 'terminal',
    prompt: `
\`deploy.sh\` は、公開の準備をするスクリプトです。ところが \`./deploy.sh\` と打つと、\`permission denied\` と言われて動きません。

- \`ls -l\` で、\`deploy.sh\` の権限を確かめる
- 実行できるように権限を変える
- \`./deploy.sh\` で実行する
`,
    initial: { 'deploy.sh': '#!/bin/bash\necho "ファイルを dist にまとめています"\nmkdir -p dist\ncp index.html dist\necho "完了しました"\n', 'index.html': '<h1>こんにちは</h1>\n' },
    solution: `ls -l
chmod +x deploy.sh
ls -l              # -rwxr-xr-x に変わった
./deploy.sh`,
    terminal: {
      solve: 'chmod +x deploy.sh; ./deploy.sh',
      checks: [
        { label: 'deploy.sh に実行の権限がある', detail: 'ls -l の先頭に x が付いているかを確かめましょう', test: (s) => s.fs.execs.has(`${PROJECTS}/deploy.sh`) },
        { label: 'deploy.sh を実行して、dist/index.html ができている', test: (s) => s.fs.isFile(`${PROJECTS}/dist/index.html`) },
      ],
    },
    hints: ['権限を変えるのは `chmod` です。`+x` は「実行できる（execute）を足す」という意味です。'],
  },
];

export default exercises;
