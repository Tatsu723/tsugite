import type { FsSnapshot } from './fs';

/** js：実行するファイルの絶対パス → JavaScript（TypeScript のファイルは変換済み） */
export type NodeWorkerRequest = { fs: FsSnapshot; js: Record<string, string>; cwd: string; entry: string; args: string[] };
export type NodeWorkerMessage =
  | { type: 'out'; fd: 1 | 2; text: string }
  | { type: 'done'; exitCode: number; fs: FsSnapshot };

export const IMPORT_PATTERN = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g;
