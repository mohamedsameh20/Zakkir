const test = require("node:test"), assert = require("node:assert"), { tidy, plain, unmarked } = require("./text.js");
const all = Object.values(require("../azkar.json")).flatMap((v) => v.flat()).map((x) => String(x?.content || "")).filter((s) => s.length > 6);
const letters = (s) => plain(s).replace(/\s/g, "");
const marks = (s) => s.replace(/\u0640/g, "").replace(/\s[\u064B-\u0652]+(?=\s)/g, "").replace(/\s/g, "");
test("tidying never changes a letter or a vowel mark", () => { assert.ok(all.length > 130); for (const s of all) { assert.equal(letters(tidy(s)), letters(s)); assert.equal(marks(tidy(s)), marks(s)); assert.ok(!tidy(s).includes("\u0640")); } });
test("hiding vowel marks keeps the letters", () => { for (const s of all) assert.equal(letters(unmarked(tidy(s))), letters(s)); });
