import { scanCodeBlockFences } from "./shared.js";

const trailingUrlPunctuation = new Set([".", ",", "!", "?", ";", ":", "`", "*"]);

const trimTrailingUrlPunctuation = (url: string) => {
  let openParens = 0;
  let closeParens = 0;
  let openBrackets = 0;
  let closeBrackets = 0;
  for (let i = 0; i < url.length; i++) {
    const c = url[i];
    if (c === "(") openParens++;
    else if (c === ")") closeParens++;
    else if (c === "[") openBrackets++;
    else if (c === "]") closeBrackets++;
  }

  let end = url.length;
  while (end > 0) {
    const ch = url[end - 1];
    if (trailingUrlPunctuation.has(ch)) {
      end--;
    } else if (ch === ")" && closeParens > openParens) {
      end--;
      closeParens--;
    } else if (ch === "]" && closeBrackets > openBrackets) {
      end--;
      closeBrackets--;
    } else {
      break;
    }
  }

  return url.slice(0, end);
};

const findUnmatchedCloseParen = (text: string, start: number, end: number): number => {
  let depth = 0;
  for (let i = start; i < end; i++) {
    const ch = text[i];
    if (ch === "(") depth++;
    else if (ch === ")") {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
};

const splitMarkdownLinkUrls = (raw: string, startsAfterMarkdownOpen: boolean): string[] => {
  const parts: string[] = [];
  let start = 0;
  let searchFrom = 0;
  let inMarkdownLink = startsAfterMarkdownOpen;

  while (true) {
    const sep = raw.indexOf("](", searchFrom);
    if (sep === -1) break;
    if (raw.startsWith("http://", sep + 2) || raw.startsWith("https://", sep + 2)) {
      let end = sep;
      if (inMarkdownLink) {
        const close = findUnmatchedCloseParen(raw, start, sep);
        if (close !== -1) end = close;
      }
      parts.push(raw.slice(start, end));
      start = sep + 2;
      searchFrom = start;
      inMarkdownLink = true;
    } else {
      searchFrom = sep + 2;
    }
  }

  let end = raw.length;
  if (inMarkdownLink) {
    const close = findUnmatchedCloseParen(raw, start, raw.length);
    if (close !== -1) end = close;
  }
  parts.push(raw.slice(start, end));
  return parts;
};

/**
 * Extracts HTTP and HTTPS URLs from a string.
 *
 * @param {string} str - The input string.
 * @returns {string[]} A list of URLs.
 */
export const extractUrls = (str: string) => {
  const urls: string[] = [];
  const pattern = /https?:\/\/[^\s<>"']+/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(str)) !== null) {
    const startsAfterMarkdownOpen =
      match.index >= 2 && str[match.index - 2] === "]" && str[match.index - 1] === "(";
    for (const part of splitMarkdownLinkUrls(match[0], startsAfterMarkdownOpen)) {
      urls.push(trimTrailingUrlPunctuation(part));
    }
  }
  return urls;
};

/**
 * Extracts email-looking addresses from a string.
 *
 * @param {string} str - The input string.
 * @returns {string[]} A list of email addresses.
 */
export const extractEmails = (str: string): string[] => {
  // Expands outwards from each "@" so long text without one stays cheap.
  const emails: string[] = [];
  let searchFrom = 0;
  let at = str.indexOf("@");

  while (at !== -1) {
    let start = at;
    while (start > searchFrom && /[A-Z0-9._%+-]/i.test(str.charAt(start - 1))) {
      start--;
    }

    let domainEnd = at + 1;
    let emailEnd = -1;
    let dot = -1;
    while (/[A-Z0-9.-]/i.test(str.charAt(domainEnd))) {
      const char = str.charAt(domainEnd);
      if (char === ".") {
        dot = domainEnd > at + 1 ? domainEnd : -1;
      } else if (!/[A-Z]/i.test(char)) {
        dot = -1;
      } else if (dot !== -1 && domainEnd - dot >= 2) {
        emailEnd = domainEnd + 1;
      }
      domainEnd++;
    }

    if (start < at && emailEnd !== -1) {
      emails.push(str.slice(start, emailEnd));
      searchFrom = emailEnd;
    }
    at = str.indexOf("@", at + 1);
  }

  return emails;
};

/**
 * Extracts alphabetic characters from a given string.
 *
 * @param {string} str - The input string from which alphabetic characters will be extracted.
 * @returns {string} - The extracted alphabetic characters as a single string.
 */
export const extractText = (str: string) => {
  const regex = /[A-Za-z ]/g;
  const letters = str.match(regex);
  const extractedText = letters ? letters.join("") : "";
  return extractedText;
};

/**
 * Extracts numbers from a given string.
 *
 * @param {string} str - The input string from which numbers need to be extracted.
 * @returns {string} - The extracted numbers as a string.
 */
export const extractNumber = (str: string) => {
  const regex = /[0-9 ]/g;
  const nums = str.match(regex);
  const extractedNumber = nums ? nums.join("") : "";
  return extractedNumber;
};

/**
 * Extracts fenced Markdown code blocks.
 *
 * @param {string} str - The Markdown string.
 * @returns {CodeBlock[]} Extracted code blocks.
 */
export const extractCodeBlocks = (str: string) => {
  return scanCodeBlockFences(str).map(({ language, code }) => ({ language, code }));
};
