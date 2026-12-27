const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const superbString = require("../dist/index.js");

test("truncateWords limits text by word count and appends suffix", () => {
  assert.equal(superbString.truncateWords("one two three", 5), "one two three");
  assert.equal(superbString.truncateWords("one two three", 3), "one two three");
  assert.equal(superbString.truncateWords("one two three", 2), "one two...");
  assert.equal(superbString.truncateWords("one two three", 0), "...");
  assert.equal(superbString.truncateWords("one two three", 2, " [more]"), "one two [more]");
});

test("splitIntoParagraphs returns trimmed non-empty paragraphs", () => {
  assert.deepEqual(superbString.splitIntoParagraphs(" first\r\n\r\nsecond\n\n\n third "), [
    "first",
    "second",
    "third",
  ]);
  assert.deepEqual(superbString.splitIntoParagraphs(" \n\t "), []);
});

test("chunkText chunks by character length and prefers whitespace boundaries", () => {
  assert.deepEqual(superbString.chunkText("short", 10), ["short"]);
  assert.deepEqual(superbString.chunkText("one two three four", 7), ["one two", "three", "four"]);
  assert.deepEqual(superbString.chunkText("abcdefghij", 4), ["abcd", "efgh", "ij"]);
  assert.deepEqual(superbString.chunkText("abcdef", 4, 2), ["abcd", "cdef"]);
  assert.deepEqual(superbString.chunkText("abc", 0), []);
  assert.deepEqual(superbString.chunkText("abcdef", 4, 10), ["abcd", "bcde", "cdef"]);
});

test("chunkText rejects invalid lengths instead of hanging", () => {
  for (const value of [undefined, null, NaN, "abc", "10", {}]) {
    assert.throws(() => superbString.chunkText("hello", value), TypeError);
  }
  assert.deepEqual(superbString.chunkText("hello", 0.5), []);
  assert.deepEqual(superbString.chunkText("hello", -1), []);
  assert.deepEqual(superbString.chunkText("abcde", 2.9), ["ab", "cd", "e"]);
  assert.deepEqual(superbString.chunkText("one two", Infinity), ["one two"]);
  assert.deepEqual(superbString.chunkText("abcdef", 4, NaN), ["abcd", "ef"]);
});

test("chunkText overlaps on word boundaries", () => {
  assert.deepEqual(superbString.chunkText("hello wonderful world", 10, 4), ["hello", "wonderful", "world"]);
  assert.deepEqual(superbString.chunkText("one two three four", 9, 4), ["one two", "two three", "four"]);
  assert.deepEqual(superbString.chunkText("aaa bbb ccccccccc", 10, 5), ["aaa bbb", "ccccccccc"]);
});

test("chunkText and truncate never split a surrogate pair", () => {
  const wave = "\u{1F44B}";
  assert.equal(superbString.truncate(wave + wave, 1), "");
  assert.equal(superbString.truncate(wave + wave, 2), wave);
  assert.equal(superbString.truncate(wave + wave, 3), wave);
  assert.deepEqual(superbString.chunkText(wave.repeat(3), 3), [wave, wave, wave]);
  assert.deepEqual(superbString.chunkText(wave.repeat(3), 3, 1), [wave, wave, wave]);
  assert.deepEqual(superbString.chunkText(wave.repeat(2), 1), [wave, wave]);
});

test("chunkText keeps its limits for many inputs", () => {
  const inputs = [
    "The quick brown fox jumps over the lazy dog. ".repeat(5),
    "  lead\n\nand   trail \t ",
    "\u{1F44B}a \u{1F680}\u{1F680}\u{1F680} b".repeat(4),
    "abcdefghijklmnopqrstuvwxyz",
    "\u041F\u0440\u0438\u0432\u0435\u0442 \u043C\u0438\u0440\r\n".repeat(4),
  ];
  // Counts a word as one token per three characters, like a rough tokenizer.
  const tokens = (text) => (text.match(/\S{1,3}/g) || []).length;

  for (const input of inputs) {
    const words = input.match(/\S+/g);
    for (let maxLength = 2; maxLength <= 30; maxLength++) {
      for (const overlap of [0, 1, 5, maxLength]) {
        for (const length of [undefined, tokens]) {
          const chunks = superbString.chunkText(input, { maxLength, overlap, length });
          for (const chunk of chunks) {
            assert.ok((length ? length(chunk) : chunk.length) <= maxLength);
            assert.equal(chunk, chunk.trim());
            assert.doesNotThrow(() => encodeURIComponent(chunk));
          }
          if (overlap === 0) {
            assert.equal(chunks.join("").replace(/\s/g, ""), words.join(""));
          }
          for (const word of words.filter((item) => item.length <= maxLength)) {
            assert.ok(length || chunks.some((chunk) => chunk.includes(word)));
          }
        }
      }
    }
  }
});

test("chunkText accepts a custom length function", () => {
  const words = (text) => (text.match(/\S+/g) || []).length;
  assert.deepEqual(
    superbString.chunkText("one two three four five", { maxLength: 2, length: words }),
    ["one two", "three four", "five"]
  );
  assert.deepEqual(
    superbString.chunkText("one two three four", { maxLength: 2, overlap: 1, length: words }),
    ["one two", "two three", "three four"]
  );
  assert.deepEqual(superbString.chunkText("one two three four", { maxLength: 7 }), ["one two", "three", "four"]);

  let calls = 0;
  superbString.chunkText("word ".repeat(10000), {
    maxLength: 100,
    length: (text) => {
      calls++;
      return words(text);
    },
  });
  assert.ok(calls < 100 * 20, `expected few length calls, got ${calls}`);
});

test("safeJsonParse returns parsed JSON or fallback without throwing", () => {
  assert.deepEqual(superbString.safeJsonParse('{"ok":true}'), { ok: true });
  assert.deepEqual(superbString.safeJsonParse("[1,2]"), [1, 2]);
  assert.equal(superbString.safeJsonParse("true"), true);
  assert.equal(superbString.safeJsonParse("{bad"), null);
  assert.equal(superbString.safeJsonParse("{bad", "fallback"), "fallback");
});

test("safeJsonParse declaration returns the requested type", () => {
  const declarations = fs.readFileSync(
    path.join(__dirname, "..", "dist", "src", "ai.d.ts"),
    "utf8"
  );

  assert.match(
    declarations,
    /export declare function safeJsonParse\(str: string\): unknown;/
  );
  assert.match(
    declarations,
    /export declare function safeJsonParse<T>\(str: string\): T \| null;/
  );
  assert.match(
    declarations,
    /export declare function safeJsonParse<T>\(str: string, fallback: T\): T;/
  );
});

test("extractJson finds the first object or array in surrounding text", () => {
  const { extractJson } = superbString;
  assert.deepEqual(extractJson('Sure:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(extractJson('The answer is {"a":1}.'), { a: 1 });
  assert.deepEqual(extractJson('{"text":"a } b \\" {","n":[1,-2.5e3,true,null,{}]} {"b":2}'), {
    text: 'a } b " {',
    n: [1, -2500, true, null, {}],
  });
  assert.deepEqual(extractJson('use {name} then [1, 2]'), [1, 2]);
  assert.deepEqual(extractJson('broken {"a": {"b": 1}, oops'), { b: 1 });
  assert.deepEqual(extractJson('{"a {"b":1}'), { b: 1 });
});

test("extractJson returns null when there is no valid object or array", () => {
  for (const text of ["", "no json", "42", '"text"', "{a: 1}", "[1,]", '{"a":1', "[01]", '["a\nb"]']) {
    assert.equal(superbString.extractJson(text), null);
  }
});

test("extractJson stays fast on many unclosed brackets", () => {
  for (const unit of ["{", "[", '{"a":', '["', '[","', "[1,"]) {
    const startedAt = Date.now();
    assert.equal(superbString.extractJson(unit.repeat(50000) + "x"), null);
    assert.ok(Date.now() - startedAt < 3000, unit);
  }
});

test("extractJson handles millions of escapes in a string without throwing", () => {
  const escapes = "\\n".repeat(4_000_000);
  const parsed = superbString.extractJson(`{"a":"${escapes}"}`);
  assert.equal(parsed.a.length, 4_000_000);

  const startedAt = Date.now();
  assert.equal(superbString.extractJson(`{"a":"${escapes}`), null);
  assert.ok(Date.now() - startedAt < 3000);
});
