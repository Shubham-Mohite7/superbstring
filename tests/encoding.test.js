const assert = require("node:assert/strict");
const test = require("node:test");

const superbString = require("../dist/index.js");

test("base64 helpers encode, decode, and compare ASCII strings", () => {
  const encoded = superbString.base64Encode("The quick brown fox.");
  assert.equal(encoded, "VGhlIHF1aWNrIGJyb3duIGZveC4=");
  assert.equal(superbString.base64Decode(encoded), "The quick brown fox.");
  assert.equal(superbString.compare("The quick brown fox.", encoded), true);
  assert.equal(superbString.compare("different", encoded), false);
  assert.equal(superbString.compare("anything", "not valid base64"), false);
});

test("base64Decode throws for malformed base64", () => {
  assert.throws(() => superbString.base64Decode("!!!!"));
});

test("URI helpers encode, decode, and preserve native malformed URI errors", () => {
  const encoded = superbString.encodeUri("https://example.com/Hello, World!");
  assert.equal(encoded, "https://example.com/Hello,%20World!");
  assert.equal(superbString.decodeUri(encoded), "https://example.com/Hello, World!");
  assert.throws(() => superbString.decodeUri("%E0%A4%A"), URIError);
});
