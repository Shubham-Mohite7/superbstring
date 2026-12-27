const assert = require("node:assert/strict");
const test = require("node:test");

const superbString = require("../dist/index.js");

test("case conversion helpers handle spaces, separators, numbers, and empty strings", () => {
  assert.equal(superbString.camelCase("hello world"), "helloWorld");
  assert.equal(superbString.camelCase("  user-id_value 42  "), "userIdValue42");
  assert.equal(superbString.camelCase("AlreadyMixed_value"), "alreadymixedValue");
  assert.equal(superbString.camelCase(""), "");

  assert.equal(superbString.pascalCase("hello world"), "HelloWorld");
  assert.equal(superbString.pascalCase("user-id_value 42"), "UserIdValue42");
  assert.equal(superbString.pascalCase(""), "");

  assert.equal(superbString.snakeCase("hello world"), "hello_world");
  assert.equal(superbString.snakeCase("user-id value_42"), "user_id_value_42");
  assert.equal(superbString.snakeCase("Hello, World!"), "hello_world");
  assert.equal(superbString.snakeCase(""), "");

  assert.equal(superbString.kebabCase("hello world"), "hello-world");
  assert.equal(superbString.kebabCase("user_id value-42"), "user-id-value-42");
  assert.equal(superbString.kebabCase("Hello, World!"), "hello-world");
  assert.equal(superbString.kebabCase(""), "");

  assert.equal(superbString.titleCase("hello world"), "Hello World");
  assert.equal(superbString.titleCase("user-id_value 42"), "User Id Value 42");
  assert.equal(superbString.titleCase("hello, world!"), "Hello World");
  assert.equal(superbString.titleCase(""), "");

  assert.equal(superbString.capitalize("hello world"), "Hello world");
  assert.equal(superbString.capitalize("h"), "H");
  assert.equal(superbString.capitalize(""), "");
});

test("case-string migration helpers convert predictable text cases", () => {
  assert.equal(superbString.lowerCase("Hello WORLD 123!"), "hello world 123!");
  assert.equal(superbString.upperCase("Hello world 123!"), "HELLO WORLD 123!");
  assert.equal(superbString.lowerCase(""), "");
  assert.equal(superbString.upperCase(""), "");

  assert.equal(superbString.constantCase("User profile-title_42"), "USER_PROFILE_TITLE_42");
  assert.equal(superbString.pascalSnakeCase("User profile-title_42"), "User_Profile_Title_42");
  assert.equal(superbString.trainCase("user profile-title_42"), "User-Profile-Title-42");
  assert.equal(superbString.dotCase("User profile-title_42"), "user.profile.title.42");
  assert.equal(superbString.pathCase("User profile-title_42"), "user/profile/title/42");
  assert.equal(superbString.constantCase(""), "");
  assert.equal(superbString.pascalSnakeCase(""), "");
  assert.equal(superbString.trainCase(""), "");
  assert.equal(superbString.dotCase(""), "");
  assert.equal(superbString.pathCase(""), "");
});

test("case-string migration helpers transform character casing", () => {
  assert.equal(superbString.invertCase("AbC 123!"), "aBc 123!");
  assert.equal(superbString.toggleCase("hello WORLD 123"), "hELLO wORLD 123");
  assert.equal(superbString.alternateCase1("hello world!"), "HeLlO WoRlD!");
  assert.equal(superbString.alternateCase2("hello world!"), "hElLo wOrLd!");
  assert.equal(superbString.reverseTitleCase("The quick brown fox"), "thE quicK browN foX");
  assert.equal(superbString.invertCase(""), "");
  assert.equal(superbString.toggleCase(""), "");
  assert.equal(superbString.alternateCase1(""), "");
  assert.equal(superbString.alternateCase2(""), "");
  assert.equal(superbString.reverseTitleCase(""), "");
});

test("case-string migration helpers normalize existing case styles", () => {
  assert.equal(superbString.noCase("userProfileTitle"), "user profile title");
  assert.equal(superbString.noCase("user-profile_title.test"), "user profile title test");
  assert.equal(superbString.noCase("User Profile Title"), "user profile title");
  assert.equal(superbString.noCase(""), "");

  assert.equal(superbString.sentenceCase("hELLO WORLD. tHIS is A TEST!"), "Hello world. This is a test!");
  assert.equal(superbString.sentenceCase("already sentence case."), "Already sentence case.");
  assert.equal(superbString.sentenceCase("no punctuation here"), "No punctuation here");
  assert.equal(
    superbString.sentenceCase("visit example.com or open index.js. thanks"),
    "Visit example.com or open index.js. Thanks"
  );
  assert.equal(superbString.sentenceCase("ÉLAN VITAL. ÉTÉ."), "Élan vital. Été.");
  assert.equal(superbString.sentenceCase(""), "");
});
