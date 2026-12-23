import type { FsSnapshot } from './fs';

/** js：実行するファイルの絶対パス → JavaScript（TypeScript のファイルは変換済み） */
export type NodeWorkerRequest = { fs: FsSnapshot; js: Record<string, string>; cwd: string; entry: string; args: string[]; env: Record<string, string>; stdin: string | null; keyboard: boolean };
/** キーボードから読んだ1行。入力が終わったら null */
export type NodeWorkerInput = { line: string | null };
export type NodeWorkerMessage =
  | { type: 'out'; fd: 1 | 2; text: string }
  | { type: 'read' }
  | { type: 'done'; exitCode: number; fs: FsSnapshot };

export const IMPORT_PATTERN = /(\bfrom\s*|\bimport\s*\(?\s*)(["'])([^"'\n]+)\2/g;
