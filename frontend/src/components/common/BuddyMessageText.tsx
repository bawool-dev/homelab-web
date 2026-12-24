import { Fragment } from 'react';

export interface InlineToken {
  type: 'text' | 'bold' | 'code';
  value: string;
}

/**
 * Lightweight zero-dependency inline markdown tokenizer for AI chat bubbles.
 * Safely converts **bold** and `code` into React nodes without pulling heavy markdown bundles
 * into the initial Home chunk or using dangerouslySetInnerHTML.
 * Intentionally excludes `__...__` so filenames/identifiers like V1__init.sql stay intact.
 */
export function parseInlineTokens(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*([^*]+?)\*\*|`([^`]+?)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: line.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      tokens.push({ type: 'bold', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'code', value: match[3] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < line.length) {
    tokens.push({ type: 'text', value: line.slice(lastIndex) });
  }

  return tokens;
}

function renderCodeInsideText(text: string) {
  const pattern = /`([^`]+?)`/g;
  const parts: Array<{ type: 'text' | 'code'; value: string }> = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', value: match[1] });
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return parts.map((part, idx) =>
    part.type === 'code' ? (
      <code
        key={idx}
        className="rounded bg-[#F4EFE6] px-1 py-0.5 font-mono text-[0.9em] font-semibold text-[#4F7253]"
      >
        {part.value}
      </code>
    ) : (
      <Fragment key={idx}>{part.value}</Fragment>
    ),
  );
}

function renderInline(line: string) {
  const tokens = parseInlineTokens(line);
  return tokens.map((token, idx) => {
    if (token.type === 'bold') {
      return (
        <strong key={idx} className="font-bold text-[#2B2520]">
          {renderCodeInsideText(token.value)}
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

export type ChatBlock =
  | { type: 'spacer' }
  | { type: 'codeblock'; content: string }
  | { type: 'heading'; content: string }
  | { type: 'bullet'; content: string }
  | { type: 'numbered'; marker: string; content: string }
  | { type: 'paragraph'; content: string };

/**
 * Splits a chat message into structured blocks while preserving fenced code blocks (```...```)
 * so `#` comments inside code fences are never misparsed as markdown headings.
 */
export function parseChatBlocks(text: string): ChatBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: ChatBlock[] = [];
  let inCodeFence = false;
  let codeLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith('```')) {
      if (inCodeFence) {
        blocks.push({ type: 'codeblock', content: codeLines.join('\n') });
        codeLines = [];
        inCodeFence = false;
      } else {
        inCodeFence = true;
        codeLines = [];
      }
      continue;
    }

    if (inCodeFence) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) {
      blocks.push({ type: 'spacer' });
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ type: 'heading', content: headingMatch[1] });
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      blocks.push({ type: 'bullet', content: bulletMatch[1] });
      continue;
    }

    const numberedMatch = trimmed.match(/^(\d+[.)])\s+(.+)$/);
    if (numberedMatch) {
      blocks.push({ type: 'numbered', marker: numberedMatch[1], content: numberedMatch[2] });
      continue;
    }

    blocks.push({ type: 'paragraph', content: rawLine });
  }

  if (inCodeFence && codeLines.length > 0) {
    blocks.push({ type: 'codeblock', content: codeLines.join('\n') });
  }

  return blocks;
}

interface BuddyMessageTextProps {
  text: string;
  className?: string;
}

export function BuddyMessageText({ text, className = '' }: BuddyMessageTextProps) {
  const blocks = parseChatBlocks(text);

  return (
    <div className={`space-y-1.5 break-words ${className}`}>
      {blocks.map((block, idx) => {
        if (block.type === 'spacer') {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        if (block.type === 'codeblock') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl border border-[#E8DFD3] bg-[#F4EFE6]/90 px-3 py-2 font-mono text-[11px] leading-relaxed text-[#2B2520]"
            >
              <code>{block.content}</code>
            </pre>
          );
        }

        if (block.type === 'heading') {
          return (
            <p key={idx} className="font-display font-bold text-[#2B2520]">
              {renderInline(block.content)}
            </p>
          );
        }

        if (block.type === 'bullet') {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-0.5">
              <span className="mt-[0.48em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#B7A99A]" />
              <span className="min-w-0 flex-1">{renderInline(block.content)}</span>
            </div>
          );
        }

        if (block.type === 'numbered') {
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-0.5">
              <span className="shrink-0 font-mono text-[0.92em] font-bold text-[#6E6257]">
                {block.marker}
              </span>
              <span className="min-w-0 flex-1">{renderInline(block.content)}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInline(block.content)}</p>;
      })}
    </div>
  );
}
