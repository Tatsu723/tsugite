/**
 * React の演習のテストで使う道具。画面（DOM）のない Web Worker の中で、
 * 本物の React でコンポーネントを描き、ボタンを押す・文字を入力する操作をまねる。
 */
import type { ReactElement } from 'react';
import TestRenderer, { type ReactTestInstance } from 'react-test-renderer';

(globalThis as Record<string, unknown>).IS_REACT_NATIVE_TEST_ENVIRONMENT = true; // 開発時の警告を出さない
const wait = globalThis.setTimeout.bind(globalThis);

/** 状態の更新や通信のあとの描き直しが終わるまで待つ */
export const settle = async () => {
  for (let i = 0; i < 4; i++) await new Promise((r) => wait(r, 5));
};

const textOf = (n: ReactTestInstance | string): string => (typeof n === 'string' ? n : n.children.map(textOf).join(''));
const makeEvent = (value = '') => {
  const e = {
    defaultPrevented: false,
    preventDefault: () => void (e.defaultPrevented = true),
    stopPropagation() {},
    button: 0, // 左クリック（React Router の Link が確かめる）
    target: { value },
    currentTarget: { value },
  };
  return e;
};

export async function render(element: ReactElement) {
  const renderer = TestRenderer.create(element);
  await settle();
  const host = (type: string) => renderer.root.findAll((n) => n.type === type);

  function button(label: string): ReactTestInstance {
    const all = host('button');
    const name = (b: ReactTestInstance) => textOf(b).trim();
    const found =
      all.find((b) => name(b) === label || b.props['aria-label'] === label) ?? all.find((b) => name(b).startsWith(label));
    if (!found) throw new Error(`「${label}」ボタンが見つかりません`);
    return found;
  }

  return {
    text: () => renderer.root.children.map(textOf).join(''),
    /** 指定した種類の要素の文字を、上から順に並べる */
    texts: (type: string) => host(type).map((n) => textOf(n).trim()),
    className: (name: string) => renderer.root.findAll((n) => typeof n.type === 'string' && n.props.className === name).map(textOf).join(''),
    disabled: (label: string) => Boolean(button(label).props.disabled),
    async click(label: string) {
      const b = button(label);
      if (b.props.disabled) throw new Error(`「${label}」ボタンが押せない状態です`);
      const e = makeEvent();
      b.props.onClick?.(e);
      if ((b.props.type ?? 'submit') === 'submit' && !e.defaultPrevented) {
        let form = b.parent;
        while (form && form.type !== 'form') form = form.parent;
        form?.props.onSubmit?.(makeEvent());
      }
      await settle();
    },
    /** リンク（a 要素）を押す */
    async follow(label: string) {
      const link = host('a').find((a) => textOf(a).trim() === label);
      if (!link) throw new Error(`「${label}」のリンクが見つかりません`);
      link.props.onClick?.(makeEvent());
      await settle();
    },
    async type(value: string, type = 'input') {
      const field = host(type)[0];
      if (!field) throw new Error('入力欄が見つかりません');
      field.props.onChange?.(makeEvent(value));
      await settle();
    },
    unmount: () => renderer.unmount(),
  };
}
