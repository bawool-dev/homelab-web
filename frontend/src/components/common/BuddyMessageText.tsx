import { Fragment } from 'react';

export interface InlineToken {
  type: 'text' | 'bold' | 'code';
  value: string;
}

/**
 * Lightweight zero-dependency inline markdown tokenizer for AI chat bubbles.
 * Safely converts **bold** and `code` into React nodes without pulling heavy markdown bundles
 * into the initial Home chunk or using dangerouslySetInnerHTML.
 */
export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*([^*]+?)\*\*|__([^_]+?)__|`([^`]+?)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      tokens.push({ type: 'bold', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'bold', value: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: 'code', value: match[4] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }

  return tokens;
}

function renderInline(line: string) {
  const tokens = parseInlineTokens(line);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className="font-bold text-[#2B2520]">
          {token.value}
        </strong>
      );
    }
    if (token.type === 'code') {
      return (
        <code
          key={idx}
          className="rounded bg-[#F4EFE6] px-1 py-0.5 font-mono text-[0.9em] text-[#4F7253]"
        >
          {token.value}
        </code>
      );
    }
    return <Fragment key={idx}>{token.value}</Fragment>;
  });
}

interface BuddyMessageTextProps {
  text: string;
  className?: string;
}

export function BuddyMessageText({ text, className = '' }: BuddyMessageTextProps) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');

  return (
    <div className={`space-y-1.5 break-words ${className}`}>
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
        if (headingMatch) {
          return (
            <p key={idx} className="font-display font-bold text-[#2B2520]">
              {renderInline(headingMatch[1])}
            </p>
          );
        }

        const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-0.5">
              <span className="mt-[0.48em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7A99A]" />
              <span className="min-w-0 flex-1">{renderInline(bulletMatch[1])}</span>
            </div>
          );
        }

        const numberedMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-0.5">
              <span className="shrink-0 font-mono text-[0.92em] font-bold text-[#6E6257]">
                {numberedMatch[1]}
              </span>
              <span className="min-w-0 flex-1">{renderInline(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(rawLine)}</p>;
      })}
    </div>
  );
}
