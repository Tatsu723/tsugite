import type { Exercise } from '../../types';

const exercises: Exercise[] = [
  {
    id: 'x37-data',
    title: '要望からデータの形を決める',
    kind: 'type',
    prompt: `
部室の本を貸し借りするアプリを作ります。部員から、次の要望を聞き取りました。

- 本の**題名**（\`title\`）が見たい
- だれが、どの本を借りているかを知りたい。部員は**名前**（\`name\`）で表示する
- **返す期限**（\`dueDate\`）を見たい
- 返したら、**返した日**（\`returnedAt\`）を記録したい。まだ返していない本もある

初期コードは、すべてを1つの型に詰め込んでいます。これを \`Book\`・\`Member\`・\`Loan\`（貸し出し1回分）の3つの型に分けましょう。

- どの型にも、番号の \`id\`（数）を付ける
- \`Loan\` には題名や名前を書かず、本と部員の番号 \`bookId\`・\`memberId\` を持たせる
- 日付は文字列（\`"2027-01-10"\`）で表す
`,
    initial: `type Loan = {
  title: string;
  name: string;
  dueDate: string;
  returnedAt: string;
};`,
    solution: `type Book = { id: number; title: string };
type Member = { id: number; name: string };
type Loan = {
  id: number;
  bookId: number;
  memberId: number;
  dueDate: string;
  returnedAt: string | null; // まだ返していなければ null
};`,
    typeTests: `
__expectType<__Equal<Book, { id: number; title: string }>>();
__expectType<__Equal<Member, { id: number; name: string }>>();
__expectType<__Equal<Loan, { id: number; bookId: number; memberId: number; dueDate: string; returnedAt: string | null }>>();
`,
    hints: [
      '要望に出てくる**名詞**のうち、それだけで1件ずつ数えられるものが型になります。ここでは「本」「部員」「貸し出し」です。',
      '初期コードのままだと、同じ本が10回借りられたとき、題名を10回書くことになります。題名を直すときは何か所直せばよいでしょうか。',
      '「まだ返していない」は、値がないことを表す `null` を使って `string | ＿＿` と書けます。',
    ],
  },
];

export default exercises;
