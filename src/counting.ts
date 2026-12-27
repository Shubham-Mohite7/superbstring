import { getAsciiWords } from "./shared.js";

/**
 * Counts ASCII word-like sequences in a string.
 *
 * @param {string} str - The input string.
 * @returns {number} The word count.
 */
export const wordCount = (str: string) => {
  return getAsciiWords(str).length;
};

/**
 * Counts Unicode code points in a string.
 *
 * @param {string} str - The input string.
 * @returns {number} The character count.
 */
export const charCount = (str: string) => {
  return Array.from(str).length;
};

/**
 * Counts basic sentence-ending punctuation groups.
 *
 * @param {string} str - The input string.
 * @returns {number} The sentence count.
 */
export const sentenceCount = (str: string) => {
  const sentences = str.match(/[.!?]+/g) || [];
  return sentences.length;
};

/**
 * Checks whether a string is a lowercase URL slug.
 *
 * @param {string} str - The input string.
 * @returns {boolean} True when the string is a valid slug.
 */
export const isSlug = (str: string) => {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(str);
};
