import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import mdx from '@mdx-js/rollup';
import remarkGfm from 'remark-gfm';
import { libTypesPlugin } from './scripts/lib-types';
import { searchIndexPlugin } from './scripts/search-index';
import { seoPlugin } from './scripts/seo';

export default defineConfig({
  plugins: [
    // MDX → JSX 変換は React プラグインより先に行う。remark-gfm で | の表（GitHub 形式の Markdown）を表として表示する
    { enforce: 'pre', ...mdx({ providerImportSource: '@mdx-js/react', remarkPlugins: [remarkGfm] }) },
    react({ include: /\.(mdx|js|jsx|ts|tsx)$/ }),
    // サイト内検索の索引（virtual:search-index）
    searchIndexPlugin(),
    // 演習で使うライブラリの型定義（virtual:lib-types/*）
    libTypesPlugin(),
    // 検索エンジン向けの章ごとの HTML と sitemap.xml（ビルド時だけ）
    seoPlugin(),
  ],
  worker: { format: 'es' },
  server: {
    // /api は wrangler dev（server/index.ts、http://localhost:8787）に回す。npm run dev が両方を起動する。
    // Host はそのまま渡すので、サーバーから見ても http://localhost:5173 で開かれているように見える
    // （Google から戻ってくる先も http://localhost:5173/api/auth/google/callback になる）
    proxy: { '/api': { target: 'http://localhost:8787', changeOrigin: false } },
  },
});
