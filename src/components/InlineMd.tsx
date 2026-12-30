import { Fragment } from 'react';

/**
 * 問題文・ヒント用のごく小さな Markdown 表示。
 * 空行で段落、`code` でインラインコード、**太字**、行頭の「- 」で箇条書き、``` でコードブロック。
 */
export function InlineMd({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <div className="inline-md">
      {blocks.map((b, i) => {
        if (b.startsWith('```')) {
          return <pre key={i}>{b.replace(/^```\w*\n?/, '').replace(/\n?```$/, '')}</pre>;
        }
        const lines = b.split('\n');
        if (lines.every((l) => l.startsWith('- '))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.slice(2))}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i}>
            {lines.map((l, j) => (
              <Fragment key={j}>
                {j > 0 && <br />}
                {inline(l)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}

function inline(s: string) {
  // 中にバッククォートを含むコードは、Markdown と同じく `` `...` `` のように2つで囲む
  return s.split(/(`` .+? ``|`[^`]+`|\*\*[^*]+\*\*)/).map((part, i) => {
    if (part.startsWith('`` ') && part.endsWith(' ``')) return <code key={i}>{part.slice(3, -3)}</code>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}
