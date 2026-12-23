/** curl のまねをする。インターネットにはつながず、この練習用ターミナルの中で動いているサーバーだけに送れる */
import type { Context } from './shell';

export async function curl(c: Context): Promise<number> {
  let method: string | null = null;
  let url: string | null = null;
  let body: string | null = null;
  let include = false;
  let output: string | null = null;
  const headers = new Headers();
  const bad = (text: string) => {
    c.err(`curl: ${text}\n`);
    return 2;
  };
  for (let i = 0; i < c.args.length; i++) {
    const a = c.args[i];
    const value = () => c.args[++i];
    if (a === '-X' || a === '--request') method = value() ?? null;
    else if (a === '-H' || a === '--header') {
      const h = value() ?? '';
      const cut = h.indexOf(':');
      if (cut < 1) return bad(`ヘッダーは "名前: 値" の形で書きます: ${h}`);
      try {
        headers.set(h.slice(0, cut).trim(), h.slice(cut + 1).trim());
      } catch {
        return bad(`このヘッダーは送れません: ${h}`);
      }
    } else if (a === '-d' || a === '--data' || a === '--json') {
      let text = value() ?? '';
      if (text.startsWith('@')) {
        const file = c.shell.fs.read(c.shell.resolve(text.slice(1)));
        if (file === undefined) return bad(`Failed to open ${text.slice(1)}`);
        text = file.replace(/\n/g, '');
      }
      body = body === null ? text : `${body}&${text}`;
      if (a === '--json') headers.set('Content-Type', 'application/json');
    } else if (a === '-i' || a === '--include') include = true;
    else if (a === '-o' || a === '--output') output = value() ?? null;
    else if (a === '-s' || a === '-S' || a === '-sS' || a === '--silent') continue;
    else if (a.startsWith('-')) return bad(`${a} には、この練習用ターミナルでは対応していません（使えるのは -X -H -d --json -i -o -s です）`);
    else url = a;
  }
  if (!url) return bad('(2) no URL specified');
  let target: URL;
  try {
    target = new URL(/^\w+:\/\//.test(url) ? url : `http://${url}`);
  } catch {
    c.err(`curl: (3) URL rejected: Malformed input to a URL function\n`);
    return 3;
  }
  const local = target.hostname === 'localhost' || target.hostname === '127.0.0.1';
  if (!local) {
    c.err(`curl: (6) この練習用ターミナルはインターネットにつながっていないので、${target.hostname} には送れません\n`);
    return 6;
  }
  const server = c.shell.servers[target.port || '80'];
  if (!server) {
    c.err(`curl: (7) Failed to connect to localhost port ${target.port || '80'} after 0 ms: Couldn't connect to server\n`);
    return 7;
  }
  if (body !== null && !headers.has('Content-Type')) headers.set('Content-Type', 'application/x-www-form-urlencoded');
  const verb = (method ?? (body === null ? 'GET' : 'POST')).toUpperCase();
  let res: Response;
  try {
    // GET に本文を付けることはできるが、ブラウザの Request では作れないので付けない
    res = await server(new Request(target, { method: verb, headers, body: verb === 'GET' || verb === 'HEAD' ? null : body }));
  } catch (e) {
    return bad(e instanceof Error ? e.message : String(e));
  }
  let text = await res.text();
  if (include) {
    const NAMES: Record<number, string> = { 200: 'OK', 201: 'Created', 204: 'No Content', 400: 'Bad Request', 404: 'Not Found', 405: 'Method Not Allowed', 500: 'Internal Server Error' };
    const list = [...res.headers].map(([k, v]) => `${k}: ${v}\n`).join('');
    text = `HTTP/1.1 ${res.status} ${res.statusText || (NAMES[res.status] ?? '')}\n${list}\n${text}`;
  }
  if (output) {
    const path = c.shell.resolve(output);
    if (!c.shell.fs.canWrite(path)) return bad(`(23) Failure writing output to destination: ${output}`);
    c.shell.fs.files.set(path, text);
  } else c.out(text);
  return 0;
}
