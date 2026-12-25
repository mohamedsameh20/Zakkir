import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { ACCENTS, CLASSIC, contrast, FLOOD, INK, WIDGET_THEMES, widgetTheme } from "../src/widgets/colors.ts";
import { widgetSnapshot } from "../src/widgets/snapshot.ts";
import { AZKAR_WORDS, WORDS } from "../src/widgets/words.ts";

const read = (file: string) => fs.readFileSync(fileURLToPath(new URL(`../${file}`, import.meta.url).href), "utf8");
const azkar = JSON.parse(read("web/azkar.json"));
const MORNING = "أذكار الصباح";

const noon = new Date(2026, 11, 25, 12, 0);
const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).getTime();
const winter = { Fajr: "05:15", Dhuhr: "11:55", Asr: "14:42", Maghrib: "17:01", Isha: "18:24" };
const schedule = { upcomingTimings: { "2026-12-24": winter, "2026-12-25": winter, "2026-12-26": winter } };

test("no snapshot before the app has prayer times", () => {
  assert.equal(widgetSnapshot({}, {}, azkar, noon), null);
  assert.equal(widgetSnapshot({}, { upcomingTimings: { "2026-12-25": { Fajr: "05:15" } } }, azkar, noon), null);
});

test("days start today and hold real moments", () => {
  const s = widgetSnapshot({}, schedule, azkar, noon)!;
  assert.deepEqual(s.days.map((d) => d.date), ["2026-12-25", "2026-12-26"]);
  assert.deepEqual(s.days[0].times, [at(25, 5, 15), at(25, 11, 55), at(25, 14, 42), at(25, 17, 1), at(25, 18, 24)]);
});

test("an Isha after midnight belongs to the next morning", () => {
  const late = { Fajr: "02:40", Dhuhr: "13:10", Asr: "17:30", Maghrib: "21:50", Isha: "00:20" };
  const s = widgetSnapshot({}, { upcomingTimings: { "2026-12-25": late } }, azkar, noon)!;
  assert.equal(s.days[0].times[4], at(26, 0, 20));
  // Fajr is before three, so the waking set never gets a turn, as on the page.
  assert.deepEqual(s.sets, [[at(25, 0, 0), "sleep"], [at(25, 2, 40), "morning"], [at(25, 17, 30), "evening"]]);
});

test("azkar sets follow the hours autoCat() uses on the page", () => {
  const s = widgetSnapshot({}, schedule, azkar, noon)!;
  assert.deepEqual(s.sets.slice(0, 6), [
    [at(25, 0, 0), "sleep"], [at(25, 3, 0), "wake"], [at(25, 5, 15), "morning"], [at(25, 14, 42), "evening"], [at(25, 19, 54), "sleep"],
    [at(26, 0, 0), "sleep"],
  ]);
  const rule = /const autoCat = .*\n/.exec(read("web/looks/core.js"))![0];
  assert.match(rule, /m >= t\.Fajr && m < t\.Asr \? "morning" : m >= t\.Asr && m < t\.Isha \+ 90 \? "evening" : m >= t\.Isha \|\| m < 180 \? "sleep" : "wake"/);
});

test("progress counts finished adhkar, for today only", () => {
  const morning = (settings: Record<string, unknown>) => widgetSnapshot(settings, schedule, azkar, noon)!.azkar.sets.morning;
  const { total, today, fresh } = morning({});
  assert.ok(total > 10);
  assert.deepEqual(today, { read: 0, line: `${total} adhkar`, action: "Begin" });
  assert.deepEqual(today, fresh);
  const first = parseInt(azkar[MORNING].flat()[0].count, 10) || 1;
  const counted = { azkarResetDate: "2026-12-25", azkarCounts: { [`${MORNING}|0`]: first } };
  assert.deepEqual(morning(counted).today, { read: 1, line: `1 of ${total} read`, action: "Continue" });
  assert.deepEqual(morning(counted).fresh, fresh);
  assert.equal(morning({ ...counted, azkarResetDate: "2026-12-24" }).today.read, 0);
  const done = { azkarDone: { "2026-12-25": [MORNING] } };
  assert.deepEqual(morning(done).today, { read: total, line: `${total} of ${total} read`, action: "Done today" });
  assert.equal(morning({ ...done, azkarProgress: { day: "2026-12-25", redo: { morning: 1 } } }).today.read, 0);
});

test("the words are the app's own, in its language", () => {
  const strings = new Function(`${read("web/looks/strings.js")}; return globalThis.ZakkirStrings;`)();
  assert.deepEqual(WORDS.ar.prayers, WORDS.en.prayers.map((p) => strings.names[p]));
  assert.deepEqual(WORDS.ar.hijri, strings.hijri);
  for (const id of ["morning", "evening", "sleep", "wake"] as const) assert.equal(AZKAR_WORDS.ar.titles[id], strings.cats[id][1]);
  for (const k of ["begin", "carryOn", "done"] as const) assert.equal(AZKAR_WORDS.ar[k], strings.ui[AZKAR_WORDS.en[k]]);
  assert.equal(widgetSnapshot({ language: "ar" }, schedule, azkar, noon)!.words.prayers[0], "الفجر");
  assert.equal(widgetSnapshot({ language: "fr" }, schedule, azkar, noon)!.words.prayers[0], "Fajr");
});

test("Ink themes match the ones in the look", () => {
  const source = /const THEMES = (\{[\s\S]*?\n\});/.exec(read("web/looks/ink.js"))![1];
  const themes = new Function(`return ${source}`)() as Record<string, string[]>;
  assert.deepEqual(INK, Object.fromEntries(Object.entries(themes).map(([k, [, ...row]]) => [k, row])));
});

test("Flood, Daylight and Classic use the colours of their pages", () => {
  const band = new Function(`return ${/const BAND = (\{.*?\});/.exec(read("web/looks/flood.js"))![1]}`)() as Record<string, string[]>;
  assert.deepEqual(FLOOD, ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"].map((p) => band[p]));

  const sky = new Function(`return ${/const SKY = (\[\[[\s\S]*?\]\])\s*\.map/.exec(read("web/looks/sky.js"))![1]}`)() as [number, ...string[]][];
  const kotlin = read("modules/zakkir-widgets/android/src/main/java/expo/modules/zakkirwidgets/Scenes.kt");
  assert.deepEqual([...kotlin.matchAll(/(-?\d+)f to "(#.*?)"/g)].map((m) => [Number(m[1]), ...m[2].split(" ")]), sky);

  const classic = read("web/popup.js"), css = read("web/popup.css") + read("web/mobile.css");
  const themes = [...(/\nconst THEMES = \[([\s\S]*?)\n\];/.exec(classic)![1]).matchAll(/\["([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(Object.keys(CLASSIC).sort(), themes.sort());
  for (const [name, [, , ink, accent]] of Object.entries(CLASSIC)) {
    for (const [variable, value] of [["ink", ink], ["accent", accent]]) {
      assert.match(css, new RegExp(`theme-${name}(?![\\w-])[^{}]*\\{[^{}]*--${variable}:\\s*${value}`), `${name} --${variable}`);
    }
  }
  for (const [name, value] of Object.entries(ACCENTS)) assert.match(classic, new RegExp(`${name}:\\s*\\{[^}]*a: "${value}"`), name);
});

test("widgets follow the app until a theme is picked for them", () => {
  assert.deepEqual([widgetTheme({}).scene, widgetTheme({}).colors[0].ink], ["classic", CLASSIC.frutiger[2]]);
  assert.equal(widgetTheme({ theme: "layl" }).colors[0].bg, CLASSIC.layl[0]);
  for (const look of ["daylight", "flood", "line", "grove"]) assert.equal(widgetTheme({ look }).scene, look);
  assert.equal(widgetTheme({ look: "flood" }).colors.length, 5);
  assert.equal(widgetTheme({ look: "ink", inkTheme: "rose" }).colors[0].bg, INK.rose[0]);

  const own = widgetTheme({ look: "line", theme: "dark", widgetTheme: "ink:plum" });
  assert.deepEqual([own.scene, own.colors[0].bg], ["ink", INK.plum[0]]);
  assert.equal(widgetTheme({ look: "ink", widgetTheme: "classic:sakura" }).colors[0].bg, CLASSIC.sakura[0]);
  assert.equal(widgetTheme({ widgetTheme: "gone:one" }).scene, "classic"); // never throws on something it does not know
});

test("Ink turns dark after Maghrib only when asked, for the app and the widgets apart", () => {
  const sets = (settings: Record<string, unknown>) => widgetTheme(settings).colors.map((c) => c.bg);
  assert.deepEqual(sets({ look: "ink", inkTheme: "rose", inkNight: true }), [INK.rose[0], INK.night[0]]);
  assert.deepEqual(sets({ look: "ink", inkTheme: "rose", widgetNight: true }), [INK.rose[0]]);
  assert.deepEqual(sets({ widgetTheme: "ink:mint", widgetNight: true }), [INK.mint[0], INK.night[0]]);
  assert.deepEqual(sets({ widgetTheme: "ink:mint", inkNight: true }), [INK.mint[0]]);
  assert.deepEqual(sets({ look: "ink", inkTheme: "plum", inkNight: true }), [INK.plum[0]]);
});

test("Classic's accents and custom colours carry over, and stay readable", () => {
  const c = widgetTheme({ theme: "light", palette: "gold" }).colors[0];
  assert.notEqual(c.dot, CLASSIC.light[3]);
  for (const theme of Object.keys(CLASSIC)) for (const palette of ["default", ...Object.keys(ACCENTS)]) {
    const x = widgetTheme({ theme, palette }).colors[0];
    assert.ok(contrast(x.dot, x.slab) >= 4.5, `${theme} ${palette} on its card`);
    assert.ok(contrast(x.extra[2], x.dot) >= 4.5, `${theme} ${palette} pill`);
  }
  assert.equal(widgetTheme({ customBg: "#ffe9c7" }).colors[0].bg, "#ffe9c7");
  assert.equal(widgetTheme({ customBg: "red;" }).colors[0].bg, CLASSIC.frutiger[0]);
});

test("the settings page can name every theme it offers, in both languages", () => {
  const page = read("web/widgets.js");
  const names = new Function(`return ${/var NAMES = (\{[\s\S]*?\n  \});?\n/.exec(page)![1].replace(/;$/, "")}`)() as Record<string, string[]>;
  assert.deepEqual(Object.keys(names).sort(), WIDGET_THEMES.map((x) => x.id).sort());
  for (const { id } of WIDGET_THEMES) assert.equal(widgetTheme({ widgetTheme: id }).scene, id.split(":")[0]);
});

test("the date setting is one of four", () => {
  assert.equal(widgetSnapshot({}, schedule, azkar, noon)!.date, "both");
  assert.equal(widgetSnapshot({ widgetDate: "hijri" }, schedule, azkar, noon)!.date, "hijri");
  assert.equal(widgetSnapshot({ widgetDate: "x" }, schedule, azkar, noon)!.date, "both");
});

test("the Tasbih widget counts short adhkar from the app's own set", () => {
  const { target, items, of } = widgetSnapshot({}, schedule, azkar, noon)!.tasbih;
  assert.equal(target, 33);
  assert.equal(of, "of 33");
  assert.deepEqual(items.map((x) => x.text), [
    "سبحان الله", "الحمد لله رب العالمين", "الله أكبر", "لا إله إلا الله", "أستغفر الله", "لا حول ولا قوة إلا بالله", "سبحان الله وبحمده",
  ]);
  const hundred = widgetSnapshot({ widgetTasbih: 100, language: "ar" }, schedule, azkar, noon)!.tasbih;
  assert.deepEqual([hundred.target, hundred.of], [100, "من 100"]);
});
