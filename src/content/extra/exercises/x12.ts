import { PROJECTS } from '../../../terminal/fs';
import type { Shell } from '../../../terminal/shell';
import type { Exercise } from '../../types';

/** データベースに SQL を送り、結果を行ごとに返す */
const query = async (s: Shell, db: string, sql: string) => {
  s.cwd = PROJECTS;
  const r = await s.capture(`sqlite3 ${db} "${sql}"`);
  if (r.exitCode) throw new Error(r.stderr);
  return r.stdout.trim().split('\n');
};
const lines = (s: Shell, file: string) => (s.fs.read(`${PROJECTS}/${file}`) ?? '').trim().split('\n').map((l) => l.trim());
const same = (a: string[], b: string[]) => a.join('\n') === b.join('\n');

const exercises: Exercise[] = [
  {
    id: 'x12-crud',
    title: '商品のテーブルを作って、データを入れる',
    kind: 'terminal',
    prompt: `
\`sqlite3 shop.db\` でデータベースを開き、次の操作をしましょう。

- \`products\` テーブルを作る。列は \`id\`（主キー）、\`name\`（文字列）、\`price\`（整数）の3つで、\`name\` と \`price\` は空を許さない
- りんご 150円、みかん 80円、ぶどう 500円 の3つを追加する
- みかんを 100円に値上げする
- ぶどうを削除する

\`SELECT * FROM products;\` で確かめ、できたら \`.quit\` で終了してから提出しましょう。
`,
    initial: {},
    solution: `sqlite3 shop.db
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  price INTEGER NOT NULL
);
INSERT INTO products (name, price) VALUES ('りんご', 150), ('みかん', 80), ('ぶどう', 500);
UPDATE products SET price = 100 WHERE name = 'みかん';
DELETE FROM products WHERE name = 'ぶどう';
SELECT * FROM products;
.quit`,
    terminal: {
      solve: `sqlite3 shop.db "CREATE TABLE products (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, price INTEGER NOT NULL);"
sqlite3 shop.db "INSERT INTO products (name, price) VALUES ('りんご', 150), ('みかん', 80), ('ぶどう', 500);"
sqlite3 shop.db "UPDATE products SET price = 100 WHERE name = 'みかん'; DELETE FROM products WHERE name = 'ぶどう';"`,
      checks: [
        {
          label: 'products テーブルに id・name・price の列がある',
          detail: 'sqlite3 shop.db で開いて .schema products で確かめましょう',
          test: async (s) => same(await query(s, 'shop.db', "SELECT name FROM pragma_table_info('products') ORDER BY name"), ['id', 'name', 'price']),
        },
        { label: 'id が主キーになっている', test: async (s) => same(await query(s, 'shop.db', "SELECT name FROM pragma_table_info('products') WHERE pk > 0"), ['id']) },
        {
          label: 'name と price は空（NULL）を許さない',
          test: async (s) => same(await query(s, 'shop.db', "SELECT count(*) FROM pragma_table_info('products') WHERE name IN ('name', 'price') AND [notnull] = 1"), ['2']),
        },
        {
          label: 'りんご 150円、みかん 100円 の2つだけが入っている',
          test: async (s) => same(await query(s, 'shop.db', 'SELECT name, price FROM products ORDER BY price'), ['みかん|100', 'りんご|150']),
        },
      ],
    },
    hints: [
      'SQL の最後には `;` を付けます。付け忘れると `...>` と表示され、続きを待っている状態になります。`;` だけを打てば実行されます。',
      '`UPDATE` と `DELETE` には、対象の行を選ぶ `WHERE` を付けます。文字列は `\'みかん\'` のように `\'` で囲みます。',
      'まちがえてテーブルを作ったときは、`DROP TABLE products;` で消して作り直せます。',
    ],
  },
  {
    id: 'x12-join',
    title: 'テーブルをつなげて、結果をファイルに保存する',
    kind: 'terminal',
    prompt: `
\`blog.db\` には、本文と同じ形の \`users\` テーブルと \`posts\` テーブルがあり、データも入っています。

- 記事のタイトルと、書いた人の名前を、記事の \`id\` の小さい順に取り出し、\`posts.txt\` に保存する
- 書いた人の名前と記事の数を、記事の多い順に取り出し、\`count.txt\` に保存する

\`sqlite3 blog.db "SQL の文"\` と書くと、結果を標準出力に書いて終わります。\`>\` を使ってファイルに保存しましょう。結果は \`はじめまして|佐藤\` のように \`|\` で区切られます。
`,
    initial: {},
    solution: `sqlite3 blog.db "SELECT posts.title, users.name FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.id;" > posts.txt
sqlite3 blog.db "SELECT users.name, COUNT(*) AS n FROM posts JOIN users ON posts.user_id = users.id GROUP BY users.id ORDER BY n DESC;" > count.txt
cat posts.txt count.txt`,
    terminal: {
      setup: `sqlite3 blog.db "CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE);"
sqlite3 blog.db "CREATE TABLE posts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, body TEXT NOT NULL);"
sqlite3 blog.db "INSERT INTO users (name, email) VALUES ('佐藤', 'sato@example.com'), ('鈴木', 'suzuki@example.com'), ('田中', 'tanaka@example.com');"
sqlite3 blog.db "INSERT INTO posts (user_id, title, body) VALUES (3, 'はじめまして', '...'), (1, '自己紹介', '...'), (3, '2日目', '...'), (2, '旅行の記録', '...'), (3, '読んだ本', '...'), (2, 'おすすめのカフェ', '...');"`,
      solve: `sqlite3 blog.db "SELECT posts.title, users.name FROM posts JOIN users ON posts.user_id = users.id ORDER BY posts.id;" > posts.txt
sqlite3 blog.db "SELECT users.name, COUNT(*) AS n FROM posts JOIN users ON posts.user_id = users.id GROUP BY users.id ORDER BY n DESC;" > count.txt`,
      checks: [
        {
          label: 'posts.txt に、記事のタイトルと書いた人の名前が id の順に入っている',
          detail: 'cat posts.txt で確かめましょう。列の順番は「タイトル、名前」です',
          test: (s) => same(lines(s, 'posts.txt'), ['はじめまして|田中', '自己紹介|佐藤', '2日目|田中', '旅行の記録|鈴木', '読んだ本|田中', 'おすすめのカフェ|鈴木']),
        },
        {
          label: 'count.txt に、名前と記事の数が多い順に入っている',
          detail: 'cat count.txt で確かめましょう。列の順番は「名前、数」です',
          test: (s) => same(lines(s, 'count.txt'), ['田中|3', '鈴木|2', '佐藤|1']),
        },
      ],
    },
    hints: [
      '`posts.user_id` と `users.id` が同じ行どうしを、`JOIN users ON posts.user_id = users.id` でつなげます。',
      '並べ替えは `ORDER BY 列`、大きい順は `ORDER BY 列 DESC` です。',
      '人ごとに数えるには `GROUP BY users.id` と `COUNT(*)` を使います。',
    ],
  },
];

export default exercises;
