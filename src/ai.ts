import { normalizeLineEndings } from "./cleanup.js";
import { splitsSurrogatePair } from "./shared.js";

/**
 * Truncates a string to a maximum number of words.
 *
 * @param {string} str - The string to truncate.
 * @param {number} maxWords - The maximum number of words to keep.
 * @param {string} [suffix="..."] - The suffix appended when text is truncated.
 * @returns {string} The word-limited string.
 */
export const truncateWords = (
  str: string,
  maxWords: number,
  suffix: string = "..."
) => {
  const words = str.trim().match(/\S+/g) || [];

  if (maxWords <= 0) {
    return words.length > 0 ? suffix : "";
  }

  if (words.length <= maxWords) {
    return words.join(" ");
  }

  const truncatedStr = words.slice(0, maxWords).join(" ") + suffix;
  return truncatedStr;
};

/**
 * Splits text into trimmed, non-empty paragraphs.
 *
 * @param {string} str - The input text.
 * @returns {string[]} Paragraphs from the text.
 */
export const splitIntoParagraphs = (str: string) => {
  const paragraphs = normalizeLineEndings(str)
    .split(/\n\s*\n/g)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
  return paragraphs;
};

export type ChunkTextOptions = {
  /** Maximum chunk length, in the unit returned by `length`. */
  maxLength: number;
  /** Maximum length shared by neighbouring chunks. Defaults to 0. */
  overlap?: number;
  /** Measures text, for example in tokens. Defaults to the number of UTF-16 code units. */
  length?: (text: string) => number;
};

/**
 * Splits text into chunks, preferring whitespace breaks and never splitting a surrogate pair.
 *
 * A single character that is longer than `maxLength` is returned whole in its own chunk.
 *
 * @param {string} str - The input text.
 * @param {number | ChunkTextOptions} maxLengthOrOptions - Maximum chunk length, or an options object.
 * @param {number} [overlap=0] - Maximum overlap between chunks. Ignored when an options object is passed.
 * @returns {string[]} Text chunks.
 * @throws {TypeError} When the maximum length is not a number.
 */
export const chunkText = (
  str: string,
  maxLengthOrOptions: number | ChunkTextOptions,
  overlap: number = 0
): string[] => {
  const options: ChunkTextOptions =
    typeof maxLengthOrOptions === "object" && maxLengthOrOptions !== null
      ? maxLengthOrOptions
      : { maxLength: maxLengthOrOptions, overlap };

  if (typeof options.maxLength !== "number" || Number.isNaN(options.maxLength)) {
    throw new TypeError("chunkText: maxLength must be a number");
  }

  const measure = options.length;
  const maxLength = Math.floor(options.maxLength);
  const maxOverlap = Math.max(
    0,
    Math.min(Math.floor(options.overlap || 0), maxLength - 1)
  );

  if (maxLength <= 0) {
    return [];
  }

  const isSpace = (index: number) => /\s/.test(str.charAt(index));
  const fits = (from: number, to: number, limit: number) =>
    measure ? measure(str.slice(from, to)) <= limit : to - from <= limit;

  let textEnd = str.length;
  while (textEnd > 0 && isSpace(textEnd - 1)) {
    textEnd--;
  }

  const skipSpaces = (index: number) => {
    while (index < textEnd && isSpace(index)) {
      index++;
    }
    return index;
  };

  // Measuring can be slow, so search outwards from the size of the previous chunk.
  let sizeGuess = Math.min(maxLength * 4, textEnd);
  const findLongestFit = (from: number) => {
    if (!measure) {
      return Math.min(from + maxLength, textEnd);
    }

    let low = from;
    let high = Math.min(from + sizeGuess, textEnd);
    while (fits(from, high, maxLength)) {
      if (high === textEnd) {
        return textEnd;
      }
      low = high;
      high = Math.min(from + (high - from) * 2, textEnd);
    }
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      if (fits(from, middle, maxLength)) {
        low = middle;
      } else {
        high = middle;
      }
    }
    return low;
  };

  // Moves a cut back to the last whitespace, or off the middle of a surrogate pair.
  const alignCut = (from: number, cut: number) => {
    if (cut >= textEnd) {
      return textEnd;
    }
    if (isSpace(cut)) {
      while (isSpace(cut - 1)) {
        cut--;
      }
      return cut;
    }

    let space = cut - 1;
    while (space > from && !isSpace(space)) {
      space--;
    }
    while (space > from && isSpace(space - 1)) {
      space--;
    }
    if (space > from) {
      return space;
    }

    const safeCut = splitsSurrogatePair(str, cut) ? cut - 1 : cut;
    if (safeCut > from) {
      return safeCut;
    }
    return from + (splitsSurrogatePair(str, from + 1) ? 2 : 1);
  };

  const findOverlapStart = (from: number, end: number) => {
    let low = measure ? from : Math.max(from, end - maxOverlap);
    let high = end;
    while (measure && low < high) {
      const middle = Math.floor((low + high) / 2);
      if (fits(middle, end, maxOverlap)) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }

    let start = low;
    if (start > from && !isSpace(start) && !isSpace(start - 1)) {
      let wordStart = start;
      while (wordStart < end && !isSpace(wordStart)) {
        wordStart++;
      }
      // Inside one unbroken run of text there is no word boundary to prefer.
      const endsMidWord = wordStart === end && end < textEnd && !isSpace(end);
      if (!endsMidWord) {
        start = wordStart;
      }
    }
    if (splitsSurrogatePair(str, start)) {
      start++;
    }
    return skipSpaces(start);
  };

  const chunks: string[] = [];
  let start = skipSpaces(0);
  let previousEnd = start;

  while (start < textEnd) {
    let end = alignCut(start, findLongestFit(start));

    // Some tokenizers count a shorter text as longer, so check the final cut.
    while (measure && !fits(start, end, maxLength)) {
      const shorter = alignCut(start, end - 1);
      if (shorter >= end) {
        break;
      }
      end = shorter;
    }

    if (end <= previousEnd && start < previousEnd) {
      // The overlap left no room for new text, so continue without it.
      start = skipSpaces(previousEnd);
      continue;
    }

    chunks.push(str.slice(start, end));
    sizeGuess = Math.max(1, end - start);
    previousEnd = end;

    if (end >= textEnd) {
      break;
    }
    start = maxOverlap > 0 ? findOverlapStart(start, end) : skipSpaces(end);
    if (start >= end) {
      start = skipSpaces(end);
    }
  }

  return chunks;
};

/**
 * Parses JSON without throwing.
 *
 * The type parameter `T` is not checked at runtime. It only tells TypeScript
 * what shape you expect.
 *
 * @param {string} str - The JSON string to parse.
 * @param {unknown} [fallback=null] - The value returned when parsing fails.
 * @returns {unknown} Parsed JSON or the fallback value.
 */
export function safeJsonParse(str: string): unknown;
export function safeJsonParse<T>(str: string): T | null;
export function safeJsonParse<T>(str: string, fallback: T): T;
export function safeJsonParse(str: string, fallback?: unknown): unknown {
  try {
    const parsedJson = JSON.parse(str);
    return parsedJson;
  } catch (error) {
    return fallback === undefined ? null : fallback;
  }
}

/**
 * Finds where the JSON object or array at `start` ends.
 *
 * Every container seen is recorded in `ends`: its end index, or -1 when it is invalid.
 * This lets the caller skip nested containers that were already checked.
 */
const scanJsonContainer = (str: string, start: number, ends: Map<number, number>) => {
  const stack: number[] = [];
  const stringText = /[^"\\\u0000-\u001F]*/y;
  // Bound per-match escape repetitions so millions of escapes never exhaust the regex stack.
  const escapeChunk = /(?:\\(?:["\\/bfnrt]|u[0-9A-Fa-f]{4})[^"\\\u0000-\u001F]*){1,1024}/y;
  const scalar = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  const space = /[ \t\r\n]*/y;
  const read = (pattern: RegExp, index: number) => {
    pattern.lastIndex = index;
    return pattern.test(str) ? pattern.lastIndex : -1;
  };
  const readString = (index: number) => {
    if (str.charCodeAt(index) !== 34) {
      return -1;
    }
    let cursor = read(stringText, index + 1);
    while (cursor < str.length) {
      const code = str.charCodeAt(cursor);
      if (code === 34) {
        return cursor + 1;
      }
      if (code !== 92) {
        return -1;
      }
      cursor = read(escapeChunk, cursor);
      if (cursor === -1) {
        return -1;
      }
    }
    return -1;
  };

  let index = start;
  let expected: "value" | "first" | "key" | "next" = "value";

  while (index !== -1) {
    index = read(space, index);
    const char = str.charAt(index);
    const isObject = str.charAt(stack[stack.length - 1]) === "{";

    if ((expected === "first" || expected === "next") && char === (isObject ? "}" : "]")) {
      index++;
      ends.set(stack.pop() as number, index);
      if (stack.length === 0) {
        return;
      }
      expected = "next";
    } else if (expected === "next") {
      if (char !== ",") {
        break;
      }
      index++;
      expected = isObject ? "key" : "value";
    } else if (expected === "key" || (expected === "first" && isObject)) {
      index = readString(index);
      if (index !== -1) {
        index = read(space, index);
        index = str.charAt(index) === ":" ? index + 1 : -1;
      }
      expected = "value";
    } else if (char === "{" || char === "[") {
      stack.push(index);
      index++;
      expected = "first";
    } else {
      index = char === '"' ? readString(index) : read(scalar, index);
      expected = "next";
    }
  }

  stack.forEach((open) => ends.set(open, -1));
};

/**
 * Finds and parses the first valid JSON object or array in a text, such as model output.
 *
 * Works with fenced code blocks and surrounding prose. It does not repair invalid JSON.
 * The type parameter is not checked at runtime.
 *
 * @param {string} str - The text to search.
 * @returns {unknown} The parsed object or array, or `null` when none is found.
 */
export const extractJson = <T = unknown>(str: string): T | null => {
  const ends = new Map<number, number>();
  const containerStart = /[{[]/g;
  let match = containerStart.exec(str);

  while (match) {
    if (!ends.has(match.index)) {
      scanJsonContainer(str, match.index, ends);
    }
    const end = ends.get(match.index) as number;
    if (end !== -1) {
      return JSON.parse(str.slice(match.index, end));
    }
    match = containerStart.exec(str);
  }

  return null;
};
