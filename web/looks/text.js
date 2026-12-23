// Makes the azkar easier to read without changing a word: drops the decorative
// stretching inside words and tidies the spacing.
(function (root) {
  const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
  const plain = (s) => s.replace(MARKS, "").replace(/\u0640/g, "");
  /** Same letters, cleaner setting: no stretch marks, no stray marks or spaces before a comma, one missing space restored. */
  const tidy = (s) => s.replace(/\u0640/g, "").replace(/(^|\s)[\u064B-\u0652]+(?=\s|$)/g, "$1").replace(/عوذُبِك/g, "عوذُ بِك").replace(/[^\S\n]+([،؛.])/g, "$1").replace(/[^\S\n]+/g, " ").trim();
  /** Without vowel marks, for people who read faster that way. */
  const unmarked = (s) => s.replace(/[\u064B-\u0652\u0656-\u065F]/g, "").replace(/\u0670/g, "").replace(/[\u06DF-\u06E8\u06EA-\u06ED]/g, "");
  const api = { tidy, unmarked, plain };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ZakkirText = api;
})(globalThis);
