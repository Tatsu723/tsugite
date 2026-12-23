import type { Files } from '../content/types';
import { browserTools } from './browserTools';
import { PROJECTS, VirtualFs, normalizePath } from './fs';
import { Shell } from './shell';

/** 練習用ターミナルを作る。saved があれば、前回の状態から始める */
export function createShell(files: Files, cwd = '', saved?: Files | null): Shell {
  const shell = new Shell(VirtualFs.fromFiles(files), browserTools);
  shell.cwd = normalizePath(`${PROJECTS}/${cwd}`);
  if (saved) shell.restore(saved);
  return shell;
}
