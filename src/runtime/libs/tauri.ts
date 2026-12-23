/** Tauri の演習のための模擬環境。ダイアログの答えや書き込みの失敗を、テストから決められる */
export function createTauri() {
  const state = {
    files: new Map<string, string>(),
    title: '',
    /** 「保存先を選ぶ」「開く」ダイアログで選ばれるパス（null はキャンセル） */
    savePath: null as string | null,
    openPath: null as string | null,
    saveDialogs: 0,
    failWrite: false,
    reset() {
      state.files.clear();
      Object.assign(state, { title: '', savePath: null, openPath: null, saveDialogs: 0, failWrite: false });
    },
  };
  return {
    modules: {
      '@tauri-apps/api/core': {
        invoke: async (cmd: string, args: { text?: string } = {}) => {
          if (cmd !== 'text_stats') throw `Command ${cmd} not found`;
          const text = args.text ?? '';
          return { lines: text === '' ? 0 : text.replace(/\n$/, '').split('\n').length, chars: [...text].length };
        },
      },
      '@tauri-apps/api/window': { getCurrentWindow: () => ({ setTitle: async (t: string) => void (state.title = t) }) },
      '@tauri-apps/plugin-dialog': {
        open: async () => state.openPath,
        save: async () => (state.saveDialogs++, state.savePath),
        message: async () => {},
      },
      '@tauri-apps/plugin-fs': {
        readTextFile: async (p: string) => {
          const text = state.files.get(String(p));
          if (text === undefined) throw `failed to open file at path: ${p}`;
          return text;
        },
        writeTextFile: async (p: string, text: string) => {
          if (state.failWrite) throw `failed to write file at path: ${p}`;
          state.files.set(String(p), text);
        },
      },
      '@test/tauri': { tauri: state },
    },
  };
}
