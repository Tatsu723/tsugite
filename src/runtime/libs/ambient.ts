import type { LibId } from '../../content/types';

/**
 * 模擬の環境（Node.js・Tauri）の型。本物の型定義は大きく、ブラウザの型ともぶつかるので、
 * 演習で使いそうな範囲だけを書いている。実装は node.ts / tauri.ts。
 */
export const AMBIENT_TYPES: Partial<Record<LibId, string>> = {
  react: `
declare module "*.module.css" {
  const styles: { readonly [name: string]: string };
  export default styles;
}
declare module "*.css" {}
`,
  node: `
interface __Stats { size: number; mtime: Date; isFile(): boolean; isDirectory(): boolean }
type __Enc = "utf8" | "utf-8" | { encoding: "utf8" | "utf-8"; flag?: string };
type __WriteOpt = "utf8" | "utf-8" | { encoding?: "utf8" | "utf-8"; flag?: string };
interface __Buffer extends Uint8Array { toString(encoding?: "utf8" | "utf-8"): string }
declare module "node:fs/promises" {
  export function readFile(path: string | URL, options: __Enc): Promise<string>;
  export function readFile(path: string | URL): Promise<__Buffer>;
  export function writeFile(path: string | URL, data: string | Uint8Array, options?: __WriteOpt): Promise<void>;
  export function appendFile(path: string | URL, data: string | Uint8Array, options?: __WriteOpt): Promise<void>;
  export function access(path: string | URL, mode?: number): Promise<void>;
  export function stat(path: string | URL): Promise<__Stats>;
  export function rename(from: string | URL, to: string | URL): Promise<void>;
  export function unlink(path: string | URL): Promise<void>;
  export function rm(path: string | URL, options?: { force?: boolean; recursive?: boolean }): Promise<void>;
  export function mkdir(path: string | URL, options?: { recursive?: boolean }): Promise<string | undefined>;
}
declare module "node:fs" {
  export function readFileSync(path: string | URL, options: __Enc): string;
  export function readFileSync(path: string | URL): __Buffer;
  export function writeFileSync(path: string | URL, data: string | Uint8Array, options?: __WriteOpt): void;
  export function appendFileSync(path: string | URL, data: string | Uint8Array, options?: __WriteOpt): void;
  export function existsSync(path: string | URL): boolean;
  export * as promises from "node:fs/promises";
}
declare module "node:path" {
  export function join(...parts: string[]): string;
  export function resolve(...parts: string[]): string;
  export function dirname(path: string): string;
  export function basename(path: string, ext?: string): string;
  export function extname(path: string): string;
  const path: { join: typeof join; resolve: typeof resolve; dirname: typeof dirname; basename: typeof basename; extname: typeof extname };
  export default path;
}
declare module "node:url" {
  export function fileURLToPath(url: string | URL): string;
}
interface __Process {
  argv: string[];
  exitCode: number | string | null | undefined;
  exit(code?: number | string | null): never;
  cwd(): string;
  env: Record<string, string | undefined>;
  platform: string;
  stdout: { write(text: string): boolean };
  stderr: { write(text: string): boolean };
}
declare module "node:process" {
  const process: __Process;
  export default process;
}
declare var process: __Process;
interface ImportMeta { dirname: string; filename: string; url: string }
`,
  tauri: `
declare module "@tauri-apps/api/core" {
  export function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}
declare module "@tauri-apps/api/window" {
  export interface Window { setTitle(title: string): Promise<void> }
  export function getCurrentWindow(): Window;
}
declare module "@tauri-apps/plugin-dialog" {
  export interface DialogFilter { name: string; extensions: string[] }
  export interface OpenDialogOptions { title?: string; filters?: DialogFilter[]; defaultPath?: string; multiple?: false; directory?: boolean }
  export interface SaveDialogOptions { title?: string; filters?: DialogFilter[]; defaultPath?: string }
  export function open(options?: OpenDialogOptions): Promise<string | null>;
  export function save(options?: SaveDialogOptions): Promise<string | null>;
  export function message(text: string, options?: string | { title?: string; kind?: "info" | "warning" | "error" }): Promise<void>;
}
declare module "@tauri-apps/plugin-fs" {
  export function readTextFile(path: string | URL): Promise<string>;
  export function writeTextFile(path: string | URL, data: string): Promise<void>;
}
`,
};
