// Helpers used by more than one module. They are not part of the public API.

export const getAsciiWords = (str: string) => {
  return str.match(/[0-9A-Za-z]+/g) || [];
};

export const splitsSurrogatePair = (str: string, index: number) => {
  return (
    /[\uD800-\uDBFF]/.test(str.charAt(index - 1)) &&
    /[\uDC00-\uDFFF]/.test(str.charAt(index))
  );
};

export type CodeBlock = {
  language: string;
  code: string;
};

export type ScannedCodeBlock = CodeBlock & {
  start: number;
  end: number;
};

export const scanCodeBlockFences = (str: string): ScannedCodeBlock[] => {
  const blocks: ScannedCodeBlock[] = [];
  const openFenceRegex = /(?:^|[^`])(`{3,})([^\r\n`]*)$/;
  const closeFenceRegex = /(?:^|[^`])(`{3,})[ \t]*$/;

  let openFence: { start: number; fenceLen: number; language: string; contentStart: number } | null = null;
  let lineStart = 0;

  while (lineStart <= str.length) {
    const nl = str.indexOf("\n", lineStart);
    const hasNewline = nl !== -1;
    const rawLineEnd = hasNewline ? nl : str.length;
    const lineEnd = rawLineEnd > lineStart && str[rawLineEnd - 1] === "\r" ? rawLineEnd - 1 : rawLineEnd;
    const line = str.slice(lineStart, lineEnd);
    const nextLineStart = hasNewline ? nl + 1 : str.length + 1;

    if (!openFence) {
      const openMatch = openFenceRegex.exec(line);
      if (openMatch && hasNewline) {
        const ticksOffset = openMatch.index + (openMatch[0].length - openMatch[1].length - openMatch[2].length);
        openFence = {
          start: lineStart + ticksOffset,
          fenceLen: openMatch[1].length,
          language: openMatch[2].trim(),
          contentStart: nextLineStart,
        };
      }
    } else {
      const closeMatch = closeFenceRegex.exec(line);
      if (closeMatch && closeMatch[1].length >= openFence.fenceLen) {
        const trailingSpaces = closeMatch[0].length - closeMatch[1].length - (closeMatch[0].startsWith("`") ? 0 : 1);
        const closeTicksEnd = lineEnd - trailingSpaces;
        const closeTicksStart = closeTicksEnd - closeMatch[1].length;
        blocks.push({
          language: openFence.language,
          code: str.slice(openFence.contentStart, closeTicksStart).replace(/^\r?\n|\r?\n$/g, ""),
          start: openFence.start,
          end: closeTicksEnd,
        });
        openFence = null;
      }
    }

    lineStart = nextLineStart;
  }

  return blocks;
};
