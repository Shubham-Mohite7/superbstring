const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const superbString = require("../dist/index.js");

test("extractText keeps letters and spaces only", () => {
  assert.equal(superbString.extractText("3.14 is a pi number."), " is a pi number");
  assert.equal(superbString.extractText("abc/123_$"), "abc");
  assert.equal(superbString.extractText(""), "");
});

test("extractNumber keeps digits and spaces only", () => {
  assert.equal(superbString.extractNumber("4 apples, 3 oranges, 1 banana, 2 pears"), "4  3  1  2 ");
  assert.equal(superbString.extractNumber("abc/123_$"), "123");
  assert.equal(superbString.extractNumber(""), "");
});

test("extractUrls preserves mixed-case schemes in text and adjacent Markdown links", () => {
  const urls = ["Https://example.com", "HTTPS://EXAMPLE.COM/A"];
  assert.deepEqual(superbString.extractUrls("Open Https://example.com or HTTPS://EXAMPLE.COM/A"), urls);
  assert.deepEqual(superbString.extractUrls("[Https://example.com](HTTPS://EXAMPLE.COM/A)"), urls);
  assert.deepEqual(superbString.extractUrls("[a](HTtp://a.test)[b](hTTps://b.test)"), [
    "HTtp://a.test",
    "hTTps://b.test",
  ]);
});

test("extractUrls returns http and https URLs without trailing punctuation", () => {
  assert.deepEqual(superbString.extractUrls("See https://example.com, then http://a.test/path?q=1."), [
    "https://example.com",
    "http://a.test/path?q=1",
  ]);
  assert.deepEqual(superbString.extractUrls("(see https://en.wikipedia.org/wiki/Foo_(bar))"), [
    "https://en.wikipedia.org/wiki/Foo_(bar)",
  ]);
  assert.deepEqual(superbString.extractUrls("(Go to https://example.com.)"), ["https://example.com"]);
  assert.deepEqual(superbString.extractUrls("`https://a.com`"), ["https://a.com"]);
  assert.deepEqual(superbString.extractUrls("[https://a.com](https://a.com)"), [
    "https://a.com",
    "https://a.com",
  ]);
  assert.deepEqual(superbString.extractUrls("[https://a.com]"), ["https://a.com"]);
  assert.deepEqual(superbString.extractUrls("**https://a.com**"), ["https://a.com"]);
  assert.deepEqual(superbString.extractUrls("https://a.com/?q[]=1 http://[::1]:3000/x"), [
    "https://a.com/?q[]=1",
    "http://[::1]:3000/x",
  ]);
  assert.deepEqual(superbString.extractUrls("[a](https://a.com),[b](https://b.com)"), [
    "https://a.com",
    "https://b.com",
  ]);
  assert.deepEqual(superbString.extractUrls("[a](https://a.com),https://b.com/x"), [
    "https://a.com",
    "https://b.com/x",
  ]);
  assert.deepEqual(
    superbString.extractUrls("[a](https://a.com)|https://b.com/x|[c](https://c.com)"),
    ["https://a.com", "https://b.com/x|[c", "https://c.com"]
  );
  assert.deepEqual(superbString.extractUrls("See [the docs](https://a.com/x)for details"), [
    "https://a.com/x",
  ]);
  assert.deepEqual(superbString.extractUrls("[wiki](https://en.wikipedia.org/wiki/A_(b))"), [
    "https://en.wikipedia.org/wiki/A_(b)",
  ]);
  assert.deepEqual(superbString.extractUrls("[wiki](https://en.wikipedia.org/wiki/A_(b))more"), [
    "https://en.wikipedia.org/wiki/A_(b)",
  ]);
  assert.deepEqual(superbString.extractUrls("no url"), []);
});

test("extractUrls stays fast on long runs of punctuation and many adjacent links", () => {
  const dotInput = "http://a" + ".".repeat(40000) + "x";
  const parenInput = "http://a" + ")".repeat(40000) + "x";
  const bracketInput = "http://a" + "]".repeat(40000) + "x";
  const starInput = "http://a" + "*".repeat(40000) + "x";
  const trailingDotInput = "https://example.com" + ".".repeat(40000);
  const trailingParenInput = "https://example.com" + ")".repeat(40000);
  const trailingBracketInput = "https://example.com" + "]".repeat(40000);
  const trailingStarInput = "https://example.com" + "*".repeat(40000);
  const mdBalancedInput = "[x](https://example.com/" + "(".repeat(20000) + ")".repeat(20000) + ")tail";
  const mdExpected = "https://example.com/" + "(".repeat(20000) + ")".repeat(20000);
  const adjacentLinks = "[a](https://a.com),".repeat(20000);
  const adjacentUnclosedLinks = "[a](https://a.com/(,".repeat(20000);
  const unclosedExpected = [...Array(19999).fill("https://a.com/(,[a"), "https://a.com/("];

  for (const [input, expected] of [
    [dotInput, [dotInput]],
    [parenInput, [parenInput]],
    [bracketInput, [bracketInput]],
    [starInput, [starInput]],
    [trailingDotInput, ["https://example.com"]],
    [trailingParenInput, ["https://example.com"]],
    [trailingBracketInput, ["https://example.com"]],
    [trailingStarInput, ["https://example.com"]],
    [mdBalancedInput, [mdExpected]],
    [adjacentLinks, Array(20000).fill("https://a.com")],
    [adjacentUnclosedLinks, unclosedExpected],
  ]) {
    const startedAt = Date.now();
    assert.deepEqual(superbString.extractUrls(input), expected);
    const elapsed = Date.now() - startedAt;
    assert.ok(elapsed < 1000, `extractUrls took ${elapsed} ms`);
  }
});

test("extractEmails returns valid email-looking addresses", () => {
  assert.deepEqual(superbString.extractEmails("no email here"), []);
  assert.deepEqual(superbString.extractEmails("Email one@example.com"), ["one@example.com"]);
  assert.deepEqual(superbString.extractEmails("Mail a+b@example.co.uk and user@test.io."), [
    "a+b@example.co.uk",
    "user@test.io",
  ]);
  assert.deepEqual(superbString.extractEmails("Copy one@example.com and one@example.com"), [
    "one@example.com",
    "one@example.com",
  ]);
  assert.deepEqual(superbString.extractEmails("bad @example and a@b and user@example"), []);
});

test("extractEmails declaration exposes a string array return type", () => {
  const declarations = fs.readFileSync(
    path.join(__dirname, "..", "dist", "src", "extraction.d.ts"),
    "utf8"
  );

  assert.match(
    declarations,
    /export declare const extractEmails: \(str: string\) => string\[\];/
  );
});

test("extractCodeBlocks returns fenced markdown code blocks", () => {
  assert.deepEqual(
    superbString.extractCodeBlocks("```js\nconsole.log(1);\n```\ntext\n```\nraw\n```"),
    [
      { language: "js", code: "console.log(1);" },
      { language: "", code: "raw" },
    ]
  );
  assert.deepEqual(
    superbString.extractCodeBlocks('```js\nconst f = "```";\nconst y = 1;\n```'),
    [{ language: "js", code: 'const f = "```";\nconst y = 1;' }]
  );
  assert.deepEqual(
    superbString.extractCodeBlocks("````md\n```js\nx\n```\n````"),
    [{ language: "md", code: "```js\nx\n```" }]
  );
  assert.deepEqual(superbString.extractCodeBlocks("no blocks"), []);
});

test("extractCodeBlocks removes list indentation but preserves deeper indentation", () => {
  const markdown = "1. Install:\n\n   ```bash\n   npm install\n     --save-dev\n   ```";
  assert.deepEqual(superbString.extractCodeBlocks(markdown), [
    { language: "bash", code: "npm install\n  --save-dev" },
  ]);
  assert.equal(superbString.removeCodeBlocks(markdown), "1. Install:");
});

test("extractCodeBlocks handles partial indentation, blank lines and CRLF", () => {
  const markdown = "  ```js\r\n one\r\n\r\n    two\r\nthree\r\n    ```\r\n";
  assert.deepEqual(superbString.extractCodeBlocks(markdown), [
    { language: "js", code: "one\r\n\r\n  two\r\nthree" },
  ]);
  assert.deepEqual(superbString.extractCodeBlocks("\t```\n\t\ttext\n\t```"), [
    { language: "", code: "\ttext" },
  ]);
});

test("extractCodeBlocks preserves code indentation under an unindented fence", () => {
  assert.deepEqual(superbString.extractCodeBlocks("```\n  text\n  ```"), [
    { language: "", code: "  text" },
  ]);
  assert.deepEqual(superbString.extractCodeBlocks("Example: ```\n  text\nend```"), [
    { language: "", code: "  text\nend" },
  ]);
});
