import type { ReactNode } from 'react';

// Minimal safe markdown renderer (no HTML injection / dangerouslySetInnerHTML)
export function MarkdownText({ content }: { content: string }) {
  const renderInline = (line: string, keyPrefix: string): ReactNode[] => {
    const parts: ReactNode[] = [];
    const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    let idx = 0;

    while ((match = tokenRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith('**') && token.endsWith('**')) {
        parts.push(
          <strong key={`${keyPrefix}-b-${idx++}`} className="font-semibold text-charcoal">
            {token.slice(2, -2)}
          </strong>
        );
      } else if (token.startsWith('`') && token.endsWith('`')) {
        parts.push(
          <code
            key={`${keyPrefix}-c-${idx++}`}
            className="px-1.5 py-0.5 rounded-md bg-warm text-coral-700 font-mono text-[12px]"
          >
            {token.slice(1, -1)}
          </code>
        );
      } else if (token.startsWith('*') && token.endsWith('*')) {
        parts.push(
          <em key={`${keyPrefix}-i-${idx++}`} className="italic text-mutedInk">
            {token.slice(1, -1)}
          </em>
        );
      }
      lastIndex = match.index + token.length;
    }

    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }
    return parts;
  };

  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-charcoal">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('> ')) {
          return (
            <div
              key={i}
              className="border-l-2 border-amber-400 bg-amber-50/70 rounded-r-lg px-3 py-1.5 text-xs text-amber-900"
            >
              {renderInline(trimmed.slice(2), `q-${i}`)}
            </div>
          );
        }
        if (trimmed.startsWith('- ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-2 w-1.5 h-1.5 rounded-full bg-coral-400 shrink-0" />
              <div className="flex-1">{renderInline(trimmed.slice(2), `li-${i}`)}</div>
            </div>
          );
        }
        return <p key={i}>{renderInline(line, `p-${i}`)}</p>;
      })}
    </div>
  );
}
