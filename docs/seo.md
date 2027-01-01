# Google 検索に載せるための設定

## サイト側でしていること（このリポジトリ）

- **章ごとの HTML**：`scripts/seo.ts`（ビルド時に `dist/learn/<編>/<章>.html` を書き出す）
  - 中身は同じ画面で、`<title>`・説明文・canonical・OGP・パンくずの構造化データだけを章ごとに入れています。
  - JavaScript を動かす前から何のページか分かるので、検索結果のタイトルと説明文が章ごとになります。
  - 例：「変数｜TypeScript編｜TSugite（つぎて）」
- **`sitemap.xml`**：すべてのページの一覧。ビルド時に作ります。
- **`public/robots.txt`**：すべてのページを許可し、`/api/` だけを除外。サイトマップの場所も書いてあります。
- **ページを移動したとき**：`src/app/usePageMeta.ts` が `<title>` と説明文を書き換えます。
- **`index.html`**：サイト全体の構造化データ（WebSite。名前「TSugite」、別名「つぎて」など）を入れています。

章を追加したときは、`src/content/curriculum.ts` に行を足すだけで、HTML とサイトマップにも自動で入ります。

## 持ち主がすること（1 回だけ）

### 1. Google Search Console にサイトを登録する

1. [Google Search Console](https://search.google.com/search-console) を開き、**プロパティを追加** を押します。
2. **ドメイン** を選び、`types-tips.app` と入力します。
3. 表示された TXT レコード（`google-site-verification=...`）をコピーします。
4. Cloudflare ダッシュボードの types-tips.app → **DNS** → **Records** → **Add record** で、次のように追加します。
   - Type：`TXT`
   - Name：`@`
   - Content：コピーした値
5. Search Console に戻って **確認** を押します（反映まで数分〜1 時間かかることがあります）。

### 2. サイトマップを送る

Search Console の **サイトマップ** で `https://types-tips.app/sitemap.xml` と入力して **送信** します。

### 3. 早く載せたいページの登録をリクエストする（任意）

Search Console 上部の検索窓（URL 検査）に、次のページを入れて **インデックス登録をリクエスト** を押します。

- `https://types-tips.app/`
- いくつかの章（例：`https://types-tips.app/learn/ts/ch00`）

検索結果に出るまでは、数日〜数週間かかります。

### 4. （おすすめ）workers.dev の URL を止める

同じ内容が `ts-app-daizen.hirotatsu723.workers.dev` でも開けると、検索エンジンにとって重複になります。canonical で `types-tips.app` が正しい URL だと伝えてあるので問題は起きにくいですが、止めておくとより確実です。

Cloudflare ダッシュボードの Workers & Pages → ts-app-daizen → Settings → **Domains & Routes** で、`workers.dev` を **Disable** にします。

## 検索に出やすくするために（今後）

- **外部からのリンク**：note・X・サークルの紹介ページなどから `https://types-tips.app/` にリンクすると、見つけてもらいやすくなります。
- **名前の書き方**：紹介するときは「TSugite（つぎて）」と、読み方を添えて書きます。「つぎて」でも探せるようになります。
- **確認のしかた**：`site:types-tips.app` で Google 検索すると、登録されたページの一覧を確かめられます。
