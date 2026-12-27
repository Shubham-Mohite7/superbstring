const assert = require("node:assert/strict");
const test = require("node:test");

const superbString = require("../dist/index.js");

test("space helpers normalize or remove whitespace", () => {
  assert.equal(
    superbString.removeExtraSpaces("   One   space   between   each   word    "),
    "One space between each word"
  );
  assert.equal(superbString.removeExtraSpaces("Hello ,   world !"), "Hello, world!");
  assert.equal(superbString.removeExtraSpaces(""), "");
  assert.equal(superbString.removeAllSpaces("   No   space\tanywhere\n"), "Nospaceanywhere");
  assert.equal(superbString.removeAllSpaces(""), "");
});

test("removeExtraSpaces preserves spaces before non-punctuation symbols and Unicode", () => {
  for (const input of ["Hello (world)", "cost $5", "2 + 2 = 4", "un élève"]) {
    assert.equal(superbString.removeExtraSpaces(input), input);
  }
  assert.equal(superbString.removeExtraSpaces("Hello , world"), "Hello, world");
  assert.equal(superbString.removeExtraSpaces("Wait . What ? Yes ! No ; maybe : okay"), "Wait. What? Yes! No; maybe: okay");
});

test("removeExtraSpaces preserves periods followed directly by letters or digits", () => {
  for (const input of [
    "Works with .NET and .env files",
    "about .5 percent",
    "accent .é, CJK .中, astral .𐐀, digit .٣",
  ]) {
    assert.equal(superbString.removeExtraSpaces(input), input);
  }
  assert.equal(superbString.removeExtraSpaces(" .NET\t .5\n .env "), ".NET .5 .env");
  assert.equal(superbString.removeExtraSpaces("Hello , world ."), "Hello, world.");
  assert.equal(superbString.removeExtraSpaces("Punctuation . ? ! ; : ,"), "Punctuation.?!;:,");
  assert.equal(superbString.removeExtraSpaces("a .🙂 b"), "a.🙂 b");
});

test("removeAllSymbols keeps alphanumeric characters and spaces only", () => {
  assert.equal(superbString.removeAllSymbols("Hello, World!"), "Hello World");
  assert.equal(superbString.removeAllSymbols("abc/123_$"), "abc123");
  assert.equal(superbString.removeAllSymbols(""), "");
});

test("cleanup helpers remove duplicate lines and normalize unicode", () => {
  assert.equal(
    superbString.removeDuplicateLines("first\nsecond\nfirst\n\nsecond\nthird"),
    "first\nsecond\n\nthird"
  );
  assert.equal(superbString.removeDuplicateLines("same\r\nsame\r\nother"), "same\nother");
  assert.equal(superbString.removeDuplicateLines(""), "");

  assert.equal(superbString.normalizeUnicode("e\u0301"), "\u00e9");
  assert.equal(superbString.normalizeUnicode("\u00e9", "NFD"), "e\u0301");
  assert.equal(superbString.normalizeUnicode("", "NFKC"), "");
});

test("removeDuplicateLines preserves blank lines without leaving extras", () => {
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nThree."),
    "One.\n\nTwo.\n\nThree."
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nOne.\n\nThree."),
    "One.\n\nTwo.\n\nThree."
  );
  assert.equal(
    superbString.removeDuplicateLines("\n\nOne.\n\nOne.\n\nTwo."),
    "\n\nOne.\n\nTwo."
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nOne."),
    "One.\n\nTwo."
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nOne.\n"),
    "One.\n\nTwo.\n"
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nOne.\n\n"),
    "One.\n\nTwo.\n"
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\n\nOne.\n"),
    "One.\n\nTwo.\n"
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\n\nOne.\n"),
    "One.\n"
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\n\nTwo.\n\n"),
    "One.\n\n\nTwo.\n\n"
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n\nTwo.\n\nOne.\n\n\nThree."),
    "One.\n\nTwo.\n\nThree."
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\n  \nTwo.\n  \nOne.\n  \nThree."),
    "One.\n  \nTwo.\n  \nThree."
  );
  assert.equal(
    superbString.removeDuplicateLines("One.\nTwo.\n\nOne.\nTwo."),
    "One.\nTwo."
  );
});

test("paraToSingleLine collapses whitespace to spaces", () => {
  assert.equal(
    superbString.paraToSingleLine("Why so serious?\nLet's put a smile\tthere."),
    "Why so serious? Let's put a smile there."
  );
  assert.equal(superbString.paraToSingleLine(""), "");
});

test("normalizeWhitespace collapses repeated whitespace and trims", () => {
  assert.equal(superbString.normalizeWhitespace("  a   b\tc\n d  "), "a b c d");
  assert.equal(superbString.normalizeWhitespace("\n\t"), "");
  assert.equal(superbString.normalizeWhitespace(""), "");
});

test("normalizeLineEndings converts mixed line endings", () => {
  assert.equal(superbString.normalizeLineEndings("a\r\nb\rc\nd"), "a\nb\nc\nd");
  assert.equal(superbString.normalizeLineEndings("a\nb", "\r\n"), "a\r\nb");
  assert.equal(superbString.normalizeLineEndings(""), "");
});

test("stripHtml removes tags, comments, and attributes", () => {
  assert.equal(superbString.stripHtml("<p>Hello <strong>world</strong></p>"), "Hello world");
  assert.equal(superbString.stripHtml('<a href="https://example.com">Link</a><!-- note -->'), "Link");
  assert.equal(superbString.stripHtml("plain text"), "plain text");
  assert.equal(superbString.stripHtml("2 < 3 and <broken"), "2 < 3 and <broken");
});

test("stripHtml separates block elements and drops script/style content", () => {
  assert.equal(superbString.stripHtml("<p>One</p><p>Two</p>"), "One\nTwo");
  assert.equal(superbString.stripHtml("a<br>b"), "a\nb");
  assert.equal(superbString.stripHtml("<style>p{color:red}</style>Hi"), "Hi");
  assert.equal(superbString.stripHtml("a<script>if (a < b) { go(); }</script>b"), "ab");
  assert.equal(superbString.stripHtml('<a title="x > y">t</a>'), "t");
  assert.equal(superbString.stripHtml("<p>Hello <strong>world</strong></p>"), "Hello world");
  assert.equal(superbString.stripHtml("<ul><li>One</li><li>Two</li></ul>"), "One\nTwo");
  assert.equal(superbString.stripHtml("<DIV>One</DIV> <div>Two</div>"), "One\nTwo");
  assert.equal(superbString.stripHtml("<table><tr><td>Tea</td><td>5</td></tr></table>"), "Tea 5");
  assert.equal(
    superbString.stripHtml("<table><tr><th>Item</th><th>Qty</th></tr><tr><td>Tea</td><td>5</td></tr></table>"),
    "Item Qty\nTea 5"
  );
  assert.equal(superbString.stripHtml("<select><option>One</option><option>Two</option></select>"), "One\nTwo");
  assert.equal(superbString.stripHtml("<details><summary>More</summary>Body</details>"), "More\nBody");
  assert.equal(superbString.stripHtml("<!DOCTYPE html><p>Hi</p>"), "Hi");
  assert.equal(superbString.stripHtml("2 < 3 and <!DOCTYPE unclosed"), "2 < 3 and <!DOCTYPE unclosed");
});

test("stripHtml separates page titles, legends, and other blocks from adjacent text", () => {
  assert.equal(
    superbString.stripHtml("<title>Pricing</title><body>Plans start here</body>"),
    "Pricing\nPlans start here"
  );
  assert.equal(
    superbString.stripHtml("<legend>Address</legend><label>Street</label>"),
    "Address\nStreet"
  );
  for (const tag of ["caption", "dialog", "hgroup", "menu", "optgroup"]) {
    assert.equal(superbString.stripHtml(`A<${tag}>B</${tag}>C`), "A\nB\nC", tag);
  }
  assert.equal(superbString.stripHtml("A<span>B</span>C"), "ABC");
});

test("stripHtml handles apostrophes in unquoted attribute values", () => {
  assert.equal(superbString.stripHtml("<img alt=Bob's>Hi <b>there</b>"), "Hi there");
  assert.equal(superbString.stripHtml("<a title=it's>text</a>"), "text");
  assert.equal(superbString.stripHtml("<a href=/?q='x>text</a> <b>more</b>"), "text more");
  assert.equal(superbString.stripHtml('<a title = "x > y">t</a>'), "t");
  assert.equal(superbString.stripHtml("<a title='x > y' alt=Bob's>t</a>"), "t");
});

test("stripHtml stays fast on many block elements and long runs of spaces", () => {
  const cases = [
    ["<p>some words</p>".repeat(50000), Array(50000).fill("some words").join("\n")],
    ["<p>a" + " ".repeat(100000) + "b</p><p>c</p>", "a" + " ".repeat(100000) + "b\nc"],
  ];
  for (const [input, expected] of cases) {
    const startedAt = Date.now();
    assert.ok(superbString.stripHtml(input) === expected);
    assert.ok(Date.now() - startedAt < 3000);
  }
});

test("removeMarkdown removes common lightweight markdown syntax", () => {
  assert.equal(
    superbString.removeMarkdown("# Title\n- **Hello** _world_ [site](https://example.com) `code`\n> quote"),
    "Title\nHello world site code\nquote"
  );
  assert.equal(superbString.removeMarkdown("plain text"), "plain text");
});

test("removeMarkdown keeps identifiers, URLs, math and code content", () => {
  for (const text of [
    "use snake_case_name here",
    "https://x.com/a_b_c",
    "2 * 3 * 4",
    "2*3*4",
    "unclosed **bold",
    "\u043F\u0440\u0438\u0432\u0435\u0442_\u043C\u0438\u0440_\u0434\u0430",
  ]) {
    assert.equal(superbString.removeMarkdown(text), text);
  }
  assert.equal(superbString.removeMarkdown("```js\nconst a = 1;\n```"), "const a = 1;");
  assert.equal(superbString.removeMarkdown("a\n~~~\n# b\n_c_\n~~~\nd"), "a\n# b\n_c_\nd");
  assert.equal(superbString.removeMarkdown("`a_b_c` and **`x*y*z`**"), "a_b_c and x*y*z");
  assert.equal(superbString.removeMarkdown("``a ` b``"), "a ` b");
});

test("removeMarkdown handles nested emphasis, links and rules", () => {
  assert.equal(superbString.removeMarkdown("**bold _nested_ text** ***both***"), "bold nested text both");
  assert.equal(superbString.removeMarkdown("**a*b**"), "a*b");
  assert.equal(superbString.removeMarkdown("~~gone~~"), "gone");
  assert.equal(superbString.removeMarkdown("[a](https://x.com/a_(b)) ![alt](i.png)"), "a alt");
  assert.equal(superbString.removeMarkdown("a\n\n---\n\n- b"), "a\n\nb");
});

test("cleanup and extraction stay fast on repeated unclosed syntax", () => {
  const count = 100000;
  const cases = [
    ["stripHtml", "<a"],
    ["stripHtml", "<!--"],
    ["stripHtml", "<!DOCTYPE "],
    ["extractEmails", "a"],
    ["extractEmails", "a@"],
    ["removeMarkdown", "["],
    ["removeMarkdown", "[a]("],
    ["removeMarkdown", " *a"],
    ["removeMarkdown", "` ``"],
  ].map(([name, unit]) => [name, unit.repeat(count)]);
  cases.push(["removeMarkdown", "a" + " ".repeat(count) + "a"]);

  for (const [name, input] of cases) {
    const startedAt = Date.now();
    superbString[name](input);
    const elapsed = Date.now() - startedAt;
    assert.ok(elapsed < 3000, `${name} took ${elapsed} ms on ${input.slice(0, 5)}`);
  }
});

test("stripHtml and extractEmails keep their matching rules", () => {
  assert.equal(superbString.stripHtml("a<!-- x > y --><b>c</b><!-- open"), "ac<!-- open");
  assert.deepEqual(superbString.extractEmails("a@b.co1 c@d.e-f.org. @x.com g@h.com@i.com"), [
    "a@b.co",
    "c@d.e-f.org",
    "g@h.com",
  ]);
});

test("removeCodeBlocks removes fenced markdown code and keeps prose", () => {
  assert.equal(
    superbString.removeCodeBlocks("before\n```js\nconsole.log(1);\n```\nafter\n```\nraw\n```"),
    "before\nafter"
  );
  assert.equal(
    superbString.removeCodeBlocks('before\n```js\nconst f = "```";\nconst y = 1;\n```\nafter'),
    "before\nafter"
  );
  assert.equal(
    superbString.removeCodeBlocks("before\n````md\n```js\nx\n```\n````\nafter"),
    "before\nafter"
  );
  assert.equal(
    superbString.removeCodeBlocks("Intro\n```js\nx```\nImportant prose\n\n```js\ny\n```\nEnd"),
    "Intro\nImportant prose\n\nEnd"
  );
  assert.equal(
    superbString.removeCodeBlocks("> ```js\n> x\n> ```\n\nImportant prose\n\n```js\ny\n```\nEnd"),
    "> \n\nImportant prose\n\nEnd"
  );
  assert.equal(
    superbString.removeCodeBlocks("> ````js\n> x\n> ````\n\nImportant prose\n\n````js\ny\n````\nEnd"),
    "> \n\nImportant prose\n\nEnd"
  );
  const started = performance.now();
  assert.deepEqual(superbString.extractCodeBlocks("```js\nx\n".repeat(10_000)), []);
  assert.ok(performance.now() - started < 500);
  const withParagraphs = "Para one.\n\nPara two.\n\n```js\nx\n```\n\nPara three.";
  const cleaned = superbString.removeCodeBlocks(withParagraphs);
  assert.equal(cleaned, "Para one.\n\nPara two.\n\nPara three.");
  assert.deepEqual(superbString.splitIntoParagraphs(cleaned), ["Para one.", "Para two.", "Para three."]);
  assert.equal(
    superbString.removeCodeBlocks("A\n\n\n```js\nx\n```\n\n\nB\n\n```js\ny\n```\n\n```js\nz\n```\n\nC"),
    "A\n\nB\n\nC"
  );
});
