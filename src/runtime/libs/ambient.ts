import type { LibId } from '../../content/types';

/**
 * 模擬の環境（Node.js・Tauri）と React Router の型。本物の型定義は大きく、ブラウザの型ともぶつかるので、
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
  router: `
declare module "react-router" {
  import type { AnchorHTMLAttributes, ReactElement, ReactNode } from "react";
  type __To = string | { pathname?: string; search?: string; hash?: string };
  export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> { to: __To; replace?: boolean }
  export function Link(props: LinkProps): ReactElement;
  export function NavLink(props: LinkProps & { end?: boolean }): ReactElement;
  export function Routes(props: { children?: ReactNode }): ReactElement | null;
  export function Route(props: { path?: string; index?: boolean; element?: ReactNode; children?: ReactNode }): ReactElement | null;
  export function Outlet(): ReactElement | null;
  export function BrowserRouter(props: { children?: ReactNode }): ReactElement;
  export function MemoryRouter(props: { children?: ReactNode; initialEntries?: string[] }): ReactElement;
  export function useParams(): Readonly<Record<string, string | undefined>>;
  export function useNavigate(): (to: __To | number, options?: { replace?: boolean }) => void;
  export function useLocation(): { pathname: string; search: string; hash: string };
  export function useSearchParams(): [URLSearchParams, (next: URLSearchParams | Record<string, string>) => void];
}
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
  export function readdir(path: string | URL, options: { withFileTypes: true }): Promise<{ name: string; parentPath: string; isFile(): boolean; isDirectory(): boolean }[]>;
  export function readdir(path: string | URL): Promise<string[]>;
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
  export function createReadStream(path: string | URL, options?: __Enc): __Readable;
  export function createWriteStream(path: string | URL, options?: "utf8" | "utf-8" | { encoding?: "utf8" | "utf-8"; flags?: string }): __Writable;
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
interface __Readable extends AsyncIterable<string> {
  isTTY: boolean;
  setEncoding(encoding: "utf8" | "utf-8"): this;
  on(event: "data", listener: (chunk: string) => void): this;
  on(event: "end" | "close", listener: () => void): this;
  on(event: "error", listener: (error: Error) => void): this;
}
interface __Writable { write(data: string | Uint8Array): boolean; end(data?: string | Uint8Array): void }
declare module "node:stream" {
  export type Readable = __Readable;
  export type Writable = __Writable;
}
interface __Interface extends AsyncIterable<string> {
  on(event: "line", listener: (line: string) => void): this;
  on(event: "close", listener: () => void): this;
  close(): void;
}
declare module "node:readline" {
  export function createInterface(options: { input: __Readable; output?: unknown }): __Interface & { question(query: string, callback: (answer: string) => void): void };
}
declare module "node:readline/promises" {
  export function createInterface(options: { input: __Readable; output?: unknown }): __Interface & { question(query: string): Promise<string> };
}
declare module "node:stream/consumers" {
  export function text(stream: AsyncIterable<unknown>): Promise<string>;
  export function json(stream: AsyncIterable<unknown>): Promise<unknown>;
}
declare namespace NodeJS {
  interface ErrnoException extends Error { code?: string; syscall?: string; path?: string }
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
  stdin: __Readable;
  stdout: __Writable;
  stderr: __Writable;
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
