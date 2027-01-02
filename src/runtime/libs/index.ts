import type { LibId } from '../../content/types';

type Modules = Record<string, Record<string, unknown>>;

/** 学習者のコードから import できる、本物または模擬のモジュールを用意する。必要なものだけを読み込む */
export async function loadLibs(ids: LibId[] = [], fresh: (name: string) => Promise<unknown>) {
  const modules: Modules = {};
  let process: unknown;
  for (const id of ids) {
    if (id === 'react') {
      const [react, jsx, test] = await Promise.all([import('react'), import('react/jsx-runtime'), import('./reactTest')]);
      modules['react'] = unwrap(react);
      modules['react/jsx-runtime'] = unwrap(jsx);
      modules['@test/react'] = test;
    } else if (id === 'router') {
      modules['react-router'] = { ...(await import('react-router')) };
    } else if (id === 'hono') {
      const [hono, client, csrf, factory, zod, validator] = await Promise.all([
        import('hono'),
        import('hono/client'),
        import('hono/csrf'),
        import('hono/factory'),
        import('zod'),
        import('@hono/zod-validator'),
      ]);
      Object.assign(modules, { hono, 'hono/client': client, 'hono/csrf': csrf, 'hono/factory': factory, zod, '@hono/zod-validator': validator });
    } else if (id === 'node') {
      const node = (await import('./node')).createNode(fresh);
      Object.assign(modules, node.modules);
      process = node.process;
    } else {
      Object.assign(modules, (await import('./tauri')).createTauri().modules);
    }
  }
  return { modules, process };
}

/** CommonJS のモジュール（React）は、本体が default に入っていることがある */
function unwrap(m: object): Record<string, unknown> {
  const ns = m as Record<string, unknown>;
  return (ns.default ?? ns) as Record<string, unknown>;
}
