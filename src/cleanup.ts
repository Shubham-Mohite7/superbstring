import { scanCodeBlockFences } from "./shared.js";

/**
 * Removes extra spaces from a given string.
 *
 * @param {string} str - The input string.
 * @returns {string} The string with extra spaces removed.
 */
export const removeExtraSpaces = (str: string) => {
  const extraSpaceFreeStr = str
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ ([,!?;:]|\.(?![\p{L}\p{Nd}]))/gu, "$1");
  return extraSpaceFreeStr;
};

/**
 * Removes all spaces from a given text.
 *
 * @returns {string} The text with all spaces removed.
 */
export const removeAllSpaces = (str: string) => {
  const allSpaceFreeStr = str.replace(/\s+/g, "");
  return allSpaceFreeStr;
};

/**
 * Removes all symbols from a given string.
 *
 * @param {string} str - The input string.
 * @returns {string} The modified string with symbols removed.
 */
export const removeAllSymbols = (str: string) => {
  const regex = /[0-9A-Za-z ]/g;
  const letters = str.match(regex);
  const symbolFreeStr = letters ? letters.join("") : "";
  return symbolFreeStr;
};

/**
 * Removes repeated non-blank lines while preserving the first occurrence order and blank lines.
 *
 * Extra blank lines left behind by removing a duplicate are dropped.
 *
 * @param {string} str - The input string.
 * @returns {string} The text without duplicate lines.
 */
export const removeDuplicateLines = (str: string) => {
  const seen = new Set<string>();
  const lines = normalizeLineEndings(str).split("\n");
  const uniqueLines: string[] = [];
  let removedDuplicate = false;

  for (const line of lines) {
    if (line.trim() === "") {
      if (!removedDuplicate || uniqueLines[uniqueLines.length - 1].trim() !== "") {
        uniqueLines.push(line);
      }
      continue;
    }

    if (seen.has(line)) {
      removedDuplicate = true;
      continue;
    }

    seen.add(line);
    uniqueLines.push(line);
    removedDuplicate = false;
  }

  if (removedDuplicate) {
    while (uniqueLines.length > 0 && uniqueLines[uniqueLines.length - 1].trim() === "") {
      uniqueLines.pop();
    }
    if (lines[lines.length - 1].trim() === "") {
      uniqueLines.push("");
    }
  }

  return uniqueLines.join("\n");
};

/**
 * Normalizes Unicode using the native String.prototype.normalize method.
 *
 * @param {string} str - The input string.
 * @param {"NFC" | "NFD" | "NFKC" | "NFKD"} [form="NFC"] - The normalization form.
 * @returns {string} The normalized string.
 */
export const normalizeUnicode = (
  str: string,
  form: "NFC" | "NFD" | "NFKC" | "NFKD" = "NFC"
) => {
  return str.normalize(form);
};

/**
 * Collapses repeated whitespace into single spaces and trims the result.
 *
 * @param {string} str - The input string.
 * @returns {string} The normalized string.
 */
export const normalizeWhitespace = (str: string) => {
  const normalizedStr = str.replace(/\s+/g, " ").trim();
  return normalizedStr;
};

/**
 * Converts CRLF and CR line endings to the requested newline style.
 *
 * @param {string} str - The input string.
 * @param {"\n" | "\r\n"} [newline="\n"] - The newline style to use.
 * @returns {string} The string with normalized line endings.
 */
export const normalizeLineEndings = (
  str: string,
  newline: "\n" | "\r\n" = "\n"
) => {
  const normalizedStr = str.replace(/\r\n|\r|\n/g, "\n").replace(/\n/g, newline);
  return normalizedStr;
};

const blockTags = new Set([
  "address", "article", "aside", "blockquote", "br", "caption", "dd", "details",
  "dialog", "div", "dl", "dt", "fieldset", "figcaption", "figure", "footer",
  "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "hgroup", "hr",
  "legend", "li", "main", "menu", "nav", "ol", "optgroup", "option", "p", "pre",
  "section", "summary", "table", "tbody", "tfoot", "thead", "title", "tr", "ul",
]);

const cellTags = new Set(["td", "th"]);

// Scans forward from a tag/declaration opener to the matching ">", ignoring ">" in quotes.
const findClosingAngleBracket = (str: string, startIndex: number) => {
  let quote = "";
  let valueState: "none" | "expected" | "unquoted" = "none";
  for (let i = startIndex; i < str.length; i++) {
    const char = str.charAt(i);
    if (quote !== "") {
      if (char === quote) {
        quote = "";
        valueState = "none";
      }
    } else if (char === ">") {
      return i;
    } else if (/\s/.test(char)) {
      if (valueState === "unquoted") {
        valueState = "none";
      }
    } else if (valueState === "expected") {
      if (char === '"' || char === "'") {
        quote = char;
      } else {
        valueState = "unquoted";
      }
    } else if (valueState === "none" && char === "=") {
      valueState = "expected";
    }
  }
  return -1;
};

/**
 * Removes HTML comments and tags from a string.
 *
 * @param {string} str - The input string.
 * @returns {string} The text with HTML tags removed.
 */
export const stripHtml = (str: string) => {
  // Scans once instead of using one regular expression, which is quadratic on unclosed tags.
  const parts: string[] = [];
  let copiedTo = 0;
  let index = str.indexOf("<");
  let hasCommentEnd = true;
  // A block element separates text with one newline and a table cell separates
  // adjacent cells with a space, dropping leading/trailing separators so that,
  // for example, "<p>Hello <strong>world</strong></p>" stays "Hello world".
  let pendingSeparator: "none" | "space" | "newline" = "none";

  // Works on the last pieces only, because rescanning all the output is quadratic.
  const trimTrailingSpaces = () => {
    while (parts.length > 0) {
      const last = parts[parts.length - 1];
      let end = last.length;
      while (end > 0 && (last[end - 1] === " " || last[end - 1] === "\t")) {
        end--;
      }
      if (end > 0) {
        parts[parts.length - 1] = last.slice(0, end);
        return;
      }
      parts.pop();
    }
  };

  const appendText = (text: string) => {
    if (text === "") {
      return;
    }
    if (pendingSeparator !== "none") {
      if (/^\s+$/.test(text)) {
        return; // Whitespace between separated elements adds nothing.
      }
      const sep = pendingSeparator === "newline" ? "\n" : " ";
      if (parts.length > 0 && !parts[parts.length - 1].endsWith("\n") && !text.startsWith("\n")) {
        trimTrailingSpaces();
        parts.push(sep);
        text = text.replace(/^[ \t]+/, "");
      }
      pendingSeparator = "none";
    }
    parts.push(text);
  };

  while (index !== -1) {
    let end = -1;
    let separator: "none" | "space" | "newline" = "none";
    if (hasCommentEnd && str.startsWith("<!--", index)) {
      const commentEnd = str.indexOf("-->", index + 4);
      hasCommentEnd = commentEnd !== -1;
      end = hasCommentEnd ? commentEnd + 3 : -1;
    } else if (/^<!doctype(?=\s|>)/i.test(str.slice(index, index + 10))) {
      const doctypeEnd = findClosingAngleBracket(str, index + 9);
      if (doctypeEnd === -1) {
        break; // Unclosed declaration: keep the rest of the input as text.
      }
      end = doctypeEnd + 1;
    } else {
      const tag = /^<(\/?)([A-Za-z][A-Za-z0-9-]*)/.exec(str.slice(index, index + 64));
      if (tag) {
        // Find the closing ">", ignoring any ">" inside quoted attribute values.
        // A quote only counts at the start of a value, so alt=Bob's is not quoted.
        const tagEnd = findClosingAngleBracket(str, index + tag[0].length);
        if (tagEnd === -1) {
          break; // Unclosed tag: keep the rest of the input as text.
        }
        end = tagEnd + 1;
        const name = tag[2].toLowerCase();
        const isClosing = tag[1] === "/";
        const isSelfClosing = /\/\s*$/.test(str.slice(index, tagEnd));
        if (blockTags.has(name)) {
          separator = "newline";
        } else if (cellTags.has(name)) {
          separator = "space";
        }
        if (!isClosing && !isSelfClosing && (name === "script" || name === "style")) {
          // Drop the element together with its content.
          const closeTag = new RegExp(`</${name}\\s*>`, "gi");
          closeTag.lastIndex = end;
          const close = closeTag.exec(str);
          end = close ? close.index + close[0].length : str.length;
        }
      }
    }

    if (end !== -1) {
      appendText(str.slice(copiedTo, index));
      copiedTo = end;
      if (separator === "newline" || (separator === "space" && pendingSeparator === "none")) {
        pendingSeparator = separator;
      }
    }
    index = str.indexOf("<", end === -1 ? index + 1 : end);
  }

  appendText(str.slice(copiedTo));
  return parts.join("");
};

const isMarkdownWordChar = (char: string) => {
  return (
    char !== "" &&
    !/[\s!-/:-@[-^`{-~\u00A1-\u00BF\u2000-\u206F\u3000-\u303F\uE000-\uF8FF]/.test(char)
  );
};

// Removes matched emphasis and strikethrough markers from one line in a single pass.
const removeEmphasis = (line: string) => {
  type Opener = { end: number; count: number; size: number; canClose: boolean };
  const removed: boolean[] = [];
  const openers: { [marker: string]: Opener[] } = { "*": [], _: [], "~": [] };
  const markerRuns = /\*+|_+|~+/g;
  let match = markerRuns.exec(line);

  while (match) {
    const marker = match[0].charAt(0);
    const start = match.index;
    const end = start + match[0].length;
    const before = line.charAt(start - 1);
    const after = line.charAt(end);
    const isInsideWord =
      marker === "_"
        ? isMarkdownWordChar(before) && isMarkdownWordChar(after)
        : marker === "*" && /\d/.test(before) && /\d/.test(after);
    const isMarker = !isInsideWord && (marker !== "~" || match[0].length === 2);
    const canOpen =
      isMarker &&
      /\S/.test(after) &&
      (marker !== "_" || !isMarkdownWordChar(before));
    const canClose =
      isMarker &&
      /\S/.test(before) &&
      (marker !== "_" || !isMarkdownWordChar(after));
    const size = match[0].length;
    let remaining = size;

    if (canClose) {
      const stack = openers[marker];
      // CommonMark rule of three: keeps the inner "*" of "**a*b**" as text.
      const isPair = (opener: Opener) =>
        !(canOpen || opener.canClose) ||
        (opener.size + size) % 3 !== 0 ||
        size % 3 === 0;

      while (remaining > 0) {
        // Mismatches are rare, so a short look back keeps this linear.
        const lowest = Math.max(0, stack.length - 8);
        let position = stack.length - 1;
        while (position >= lowest && !isPair(stack[position])) {
          position--;
        }
        if (position < lowest) {
          break;
        }
        stack.length = position + 1;
        const opener = stack[position];
        const count = Math.min(remaining, opener.count);
        for (let offset = 0; offset < count; offset++) {
          removed[opener.end - 1 - offset] = true;
          removed[end - remaining + offset] = true;
        }
        opener.end -= count;
        opener.count -= count;
        remaining -= count;
        if (opener.count === 0) {
          stack.pop();
        }
      }
    }

    if (canOpen && remaining > 0) {
      openers[marker].push({ end, count: remaining, size, canClose });
    }
    match = markerRuns.exec(line);
  }

  return line
    .split("")
    .filter((_, index) => !removed[index])
    .join("");
};

/**
 * Removes common Markdown syntax while keeping readable text.
 *
 * The content of inline code and fenced code is kept unchanged.
 *
 * @param {string} str - The Markdown string.
 * @returns {string} The string with common Markdown markers removed.
 */
export const removeMarkdown = (str: string) => {
  // Code is swapped for placeholders so that later steps cannot change it.
  let placeholder = 0xe000;
  while (placeholder < 0xf8ff && str.includes(String.fromCharCode(placeholder))) {
    placeholder++;
  }
  const mark = String.fromCharCode(placeholder);
  const codes: string[] = [];
  const hideCode = (code: string) => mark + (codes.push(code) - 1) + mark;

  const lines: string[] = [];
  const sourceLines = str.split("\n");
  for (let index = 0; index < sourceLines.length; index++) {
    const fence = /^(\s*(?:(?:[-*+]|\d+\.)\s+)?)(`{3,}|~{3,})(.*)/.exec(sourceLines[index]);
    if (!fence || (fence[2].charAt(0) === "`" && fence[3].includes("`"))) {
      lines.push(sourceLines[index]);
      continue;
    }

    const code: string[] = [];
    for (index++; index < sourceLines.length; index++) {
      const line = sourceLines[index].trim();
      if (
        line.length >= fence[2].length &&
        line === fence[2].charAt(0).repeat(line.length)
      ) {
        break;
      }
      code.push(sourceLines[index]);
    }
    lines.push(fence[1] + hideCode(code.join("\n")));
  }

  // Pairs each run of backticks with the next run of the same length in its paragraph.
  const prose = lines.join("\n");
  const runs: { start: number; end: number; paragraph: number; next: number }[] = [];
  const runPattern = /`+|\n[^\S\n]*(?=\n)/g;
  let paragraph = 0;
  let run = runPattern.exec(prose);
  while (run) {
    if (run[0].charAt(0) === "\n") {
      paragraph++;
    } else {
      runs.push({ start: run.index, end: run.index + run[0].length, paragraph, next: -1 });
    }
    run = runPattern.exec(prose);
  }
  const nextByLength: { [length: number]: number } = {};
  for (let index = runs.length - 1; index >= 0; index--) {
    const length = runs[index].end - runs[index].start;
    const next = nextByLength[length];
    if (next !== undefined && runs[next].paragraph === runs[index].paragraph) {
      runs[index].next = next;
    }
    nextByLength[length] = index;
  }
  let text = "";
  let copiedTo = 0;
  for (let index = 0; index < runs.length; index++) {
    const next = runs[index].next;
    if (next !== -1) {
      text += prose.slice(copiedTo, runs[index].start);
      text += hideCode(prose.slice(runs[index].end, runs[next].start));
      copiedTo = runs[next].end;
      index = next;
    }
  }
  text += prose.slice(copiedTo);

  const linkTarget = "\\((?!\\))[^()]*(?:\\([^()]*\\)[^()]*)*\\)";
  text = text
    .replace(new RegExp("!\\[([^\\[\\]]*)\\]" + linkTarget, "g"), "$1")
    .replace(new RegExp("\\[([^\\[\\]]+)\\]" + linkTarget, "g"), "$1");

  const output: string[] = [];
  let skipBlankLines = false;
  let keptLines = 0;
  for (const sourceLine of text.split("\n")) {
    const line = sourceLine
      .replace(/^#{1,6}\s+/, "")
      .replace(/^\s*>\s?/, "")
      .replace(/^\s*(?:[-*+]|\d+\.)\s+/, "");
    const isRule = /^[-*_]{3,}$/.test(line.trim());

    if (skipBlankLines && line.trim() === "") {
      continue;
    }
    skipBlankLines = isRule;

    // Blank lines before a quote, list item or rule are dropped.
    if (isRule || /^\s*(?:>|(?:[-*+]|\d+\.)\s)/.test(sourceLine)) {
      while (output.length > keptLines && output[output.length - 1] === "") {
        output.pop();
      }
    }

    if (isRule && keptLines > 0 && keptLines === output.length) {
      continue;
    }

    let end = line.length;
    while (end > 0 && /[ \t]/.test(line.charAt(end - 1))) {
      end--;
    }
    output.push(isRule ? "" : removeEmphasis(line.slice(0, end)));
    if (isRule) {
      keptLines = output.length;
    }
  }

  return output
    .join("\n")
    .replace(new RegExp(mark + "(\\d+)" + mark, "g"), (_, index) => codes[Number(index)])
    .trim();
};

/**
 * Converts a paragraph to a single line by removing extra whitespace.
 *
 * @param {string} str - The paragraph to be converted.
 * @returns {string} The converted paragraph as a single line.
 */
export const paraToSingleLine = (str: string) => {
  const singleLine = str.replace(/\s+/g, " ");
  return singleLine;
};

/**
 * Removes fenced Markdown code blocks.
 *
 * @param {string} str - The Markdown string.
 * @returns {string} The string with code blocks removed.
 */
export const removeCodeBlocks = (str: string) => {
  const ranges: Array<[number, number]> = scanCodeBlockFences(str).map(({ start, end }) => [start, end]);

  if (ranges.length === 0) return str.trim();

  const countLeadingNewlines = (text: string) => {
    let i = 0;
    let count = 0;
    while (i < text.length) {
      if (text[i] === "\r" && text[i + 1] === "\n") {
        i += 2;
        count++;
      } else if (text[i] === "\n") {
        i++;
        count++;
      } else {
        break;
      }
    }
    return { count, rest: text.slice(i) };
  };

  const countTrailingNewlines = (text: string) => {
    let i = text.length;
    let count = 0;
    while (i > 0) {
      if (text[i - 1] === "\n") {
        i -= i >= 2 && text[i - 2] === "\r" ? 2 : 1;
        count++;
      } else {
        break;
      }
    }
    return { count, rest: text.slice(0, i) };
  };

  let out = "";
  let pos = 0;
  let pendingNewlines = 0;
  let removedBefore = false;

  for (const [start, end] of ranges) {
    const chunk = str.slice(pos, start);
    if (!removedBefore) {
      const trailing = countTrailingNewlines(chunk);
      out = trailing.rest;
      pendingNewlines = trailing.count;
      removedBefore = true;
    } else {
      const leading = countLeadingNewlines(chunk);
      if (leading.rest.trim() === "") {
        const trailing = countTrailingNewlines(chunk);
        pendingNewlines = Math.min(Math.max(pendingNewlines, leading.count, trailing.count), 2);
      } else {
        if (out.length > 0) {
          out += "\n".repeat(Math.min(Math.max(pendingNewlines, leading.count), 2));
        }
        const trailing = countTrailingNewlines(leading.rest);
        out += trailing.rest;
        pendingNewlines = trailing.count;
      }
    }
    pos = end;
  }

  const tail = countLeadingNewlines(str.slice(pos));
  if (tail.rest.length > 0) {
    if (out.length > 0) {
      out += "\n".repeat(Math.min(Math.max(pendingNewlines, tail.count), 2));
    }
    out += tail.rest;
  }

  return out.trim();
};
