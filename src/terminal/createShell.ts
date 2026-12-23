import type { Files } from '../content/types';
import { browserTools } from './browserTools';
import { PROJECTS, VirtualFs, normalizePath } from './fs';
import { Shell } from './shell';

export type ShellOptions = {
  /** はじめに置いておくファイル（~/projects からの相対パス。最後が / ならフォルダ） */
  files: Files;
  /** はじめにいるフォルダ（~/projects からの相対パス） */
  cwd?: string;
  /** はじめの状態を作るコマンド（~/projects で実行する） */
  setup?: string;
  /** 'todo' なら、localhost:8787 で ToDo の API が動いていることにする */
  server?: 'todo';
};

/** 練習用ターミナルを作る。saved があれば、前回の状態から始める */
export function createShell({ files, cwd = '', setup, server }: ShellOptions, saved?: Files | null): Shell {
  const shell = new Shell(VirtualFs.fromFiles(files), browserTools);
  if (server) {
    let app: Promise<(req: Request) => Promise<Response>> | null = null;
    shell.servers['8787'] = async (req) => (await (app ??= import('./todoServer').then((m) => m.createTodoServer())))(req);
  }
  if (saved) shell.restore(saved);
  else {
    if (setup) shell.setup(setup);
    void shell.ready.then(() => (shell.cwd = normalizePath(`${PROJECTS}/${cwd}`)));
    if (!setup) shell.cwd = normalizePath(`${PROJECTS}/${cwd}`);
  }
  return shell;
}
