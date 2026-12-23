import type { LibId } from '../../content/types';
import { monaco } from '../monaco';
import { AMBIENT_TYPES } from './ambient';

const loaders: Partial<Record<LibId, () => Promise<{ default: Record<string, string> }>>> = {
  react: () => import('virtual:lib-types/react'),
  hono: () => import('virtual:lib-types/hono'),
};

const loaded = new Map<LibId, Promise<void>>();

/** 演習で使うライブラリの型をエディタに読み込む（1度だけ）。TypeScript編しか開かない人には読み込ませない */
export async function ensureLibTypes(ids: LibId[] = []): Promise<void> {
  await Promise.all(
    ids.map((id) => {
      let p = loaded.get(id);
      if (!p) {
        p = register(id);
        loaded.set(id, p);
        // 通信の失敗などのときは、次に開いたときにやり直せるようにする
        p.catch(() => loaded.delete(id));
      }
      return p;
    }),
  );
}

async function register(id: LibId) {
  const files = (await loaders[id]?.())?.default ?? {};
  const ts = monaco.languages.typescript.typescriptDefaults;
  for (const [path, text] of Object.entries(files)) ts.addExtraLib(text, `file:///${path}`);
  const ambient = AMBIENT_TYPES[id];
  if (ambient) ts.addExtraLib(ambient, `file:///__libs__/${id}.d.ts`);
}
