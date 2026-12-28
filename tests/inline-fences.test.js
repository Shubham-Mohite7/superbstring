const test = require("node:test");
const assert = require("node:assert/strict");
const { extractCodeBlocks, removeCodeBlocks } = require("../dist/index.js");

test("inline triple backticks do not swallow following prose or fenced blocks", () => {
  assert.deepEqual(extractCodeBlocks("Run ```npm i``` first.\n\n```js\nrun();\n```"), [
    { language: "js", code: "run();" },
  ]);
  assert.equal(removeCodeBlocks("Run ```npm i``` first.\nKeep this.\n```js\nrun();\n```"),
    "Run ```npm i``` first.\nKeep this.");
});

test("paired runs of different lengths remain inline", () => {
  for (const line of ["Use ````npm i```` first.", "Use ```one``` and ```two```.",
    "Use `triple ``` inside` then ```real```.", "Use ```single ` inside``` first."]) {
    const text = line + "\r\n```js\r\nrun();\r\n```";
    assert.deepEqual(extractCodeBlocks(text), [{ language: "js", code: "run();" }]);
    assert.equal(removeCodeBlocks(text), line);
  }
});

test("unpaired final runs still open mid-line fences after inline code", () => {
  for (const line of ["Example: ```js", "Use ```inline``` then ```js",
    "Use ``unmatched then ```js", "Use ````unmatched then ```js"]) {
    assert.deepEqual(extractCodeBlocks(line + "\nrun();\n```"), [
      { language: "js", code: "run();" },
    ]);
  }
});

test("inline runs do not pair across lines or become blocks without a newline", () => {
  assert.deepEqual(extractCodeBlocks("```js\nrun();\n```"), [{ language: "js", code: "run();" }]);
  assert.deepEqual(extractCodeBlocks("Use ```inline```."), []);
  assert.deepEqual(extractCodeBlocks("Use ```js"), []);
});

test("long lines with many paired and unequal backtick runs remain fast", () => {
  const line = "```inline``` ".repeat(20000) + "``unmatched " + "`".repeat(30000);
  const text = line + "\ntext\n" + "`".repeat(30000);
  const started = performance.now();
  assert.deepEqual(extractCodeBlocks(text), [{ language: "", code: "text" }]);
  assert.equal(removeCodeBlocks(text), line.slice(0, -30000).trim());
  assert.ok(performance.now() - started < 1000);
});

test("a carriage return inside the info string does not open a fence", () => {
  assert.deepEqual(extractCodeBlocks("```js\rmore\nrun();\n```"), []);
});
