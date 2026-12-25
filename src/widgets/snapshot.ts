// Everything the home screen widgets need to draw themselves for the next two
// months, worked out from what the app already stores. No device APIs here, so
// it runs under node:test (see tests/widgets.test.ts). The other side is
// modules/zakkir-widgets/android/.../Snapshot.kt; change both together.

import { cachedDays, dateKey, parseHHMM, startOfDay } from "../notifications/plan.ts";
import { type WidgetTheme, widgetTheme } from "./colors.ts";
import { AZKAR_WORDS, TASBIH_WORDS, type TasbihWords, WORDS, type Words } from "./words.ts";

type Json = Record<string, unknown>;
export type AzkarData = Record<string, unknown[]>;

const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
/** The sets that belong to an hour of the day, by their names in azkar.json. */
const SETS = { morning: "أذكار الصباح", evening: "أذكار المساء", sleep: "أذكار النوم", wake: "أذكار الاستيقاظ" };
export type SetId = keyof typeof SETS;
export type WidgetDate = "both" | "hijri" | "gregorian" | "none";
const DATES: unknown[] = ["both", "hijri", "gregorian", "none"];

/** The set in azkar.json that the Tasbih widget counts towards. */
export const TASBIH = "تسابيح";
/** The short ones, by their place in that set, in the order the widget goes through them. */
const TASBIH_ITEMS = [0, 7, 12, 11, 9, 6, 1];

type Reading = { read: number; line: string; action: string };

export type WidgetSnapshot = {
  v: 1;
  lang: "en" | "ar";
  h24: boolean;
  arabicDigits: boolean;
  hijriAdjust: number;
  /** Which dates the Today widget shows. */
  date: WidgetDate;
  theme: WidgetTheme;
  /** Epoch milliseconds: Fajr to Isha, and sunrise. */
  days: { date: string; times: number[]; sunrise: number }[];
  /** When each azkar set takes over from the one before. */
  sets: [at: number, set: SetId][];
  /** How each set stands on `day`. On any other day it is `fresh`. */
  azkar: { day: string; sets: Record<SetId, { title: string; total: number; today: Reading; fresh: Reading }> };
  /** What the Tasbih widget counts. `i` is the place in the app's own set. */
  tasbih: TasbihWords & { target: 33 | 100; items: { i: number; text: string }[] };
  words: Words;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAYS = 61; // what the page sends: today and the next 60 days
const object = (value: unknown): Json => (typeof value === "object" && value !== null ? (value as Json) : {});

/** The times of one day as real moments, or null if any is missing. */
function moments(date: Date, times: Json): number[] | null {
  const out: number[] = [];
  for (const prayer of PRAYERS) {
    const parsed = parseHHMM(times[prayer]);
    if (!parsed) return null;
    const at = new Date(date);
    at.setHours(parsed[0], parsed[1], 0, 0);
    // In a northern summer Isha can fall after midnight, which "00:20" alone doesn't say.
    if (out.length && at.getTime() < out[out.length - 1]) at.setDate(at.getDate() + 1);
    out.push(at.getTime());
  }
  return out;
}

/** The same hours as autoCat() in web/looks/core.js, which decides what a tap on the widget opens. */
function setsOf(date: Date, [fajr, , asr, , isha]: number[]): [number, SetId][] {
  const midnight = date.getTime();
  const next = new Date(date);
  next.setDate(next.getDate() + 1);
  const out: [number, SetId][] = [[midnight, "sleep"]];
  if (fajr > midnight + 3 * HOUR) out.push([midnight + 3 * HOUR, "wake"]);
  out.push([fajr, "morning"], [asr, "evening"]);
  if (isha + 90 * MINUTE < next.getTime()) out.push([isha + 90 * MINUTE, "sleep"]);
  return out;
}

/** The adhkar of a set, leaving out the same empty entries as the page does. */
const adhkar = (azkar: AzkarData, name: string): Json[] =>
  ((azkar[name] || []) as unknown[]).flat()
    .map(object)
    .filter((x) => x.content && !["stop", "-", "—"].includes(String(x.content).trim().toLowerCase()));
const counts = (azkar: AzkarData, name: string) => adhkar(azkar, name).map((x) => parseInt(String(x.count), 10) || 1);

function tasbih(settings: Json, azkar: AzkarData, lang: "en" | "ar"): WidgetSnapshot["tasbih"] {
  const all = adhkar(azkar, TASBIH), target = settings.widgetTasbih === 100 ? 100 : 33, words = TASBIH_WORDS[lang];
  // Without the vowel marks: at this size they only blur the words.
  const items = TASBIH_ITEMS.map((i) => ({ i, text: String(all[i]?.content ?? "").replace(/[\u064B-\u065F\u0670\u0640]/g, "").trim() })).filter((x) => x.text);
  return { ...words, of: words.of.replace("%s", String(target)), target, items };
}

function progress(settings: Json, azkar: AzkarData, day: string, lang: "en" | "ar"): WidgetSnapshot["azkar"] {
  const taps = settings.azkarResetDate === day ? object(settings.azkarCounts) : {};
  const finished = object(settings.azkarDone)[day];
  const page = object(settings.azkarProgress);
  const again = page.day === day ? object(page.redo) : {}; // sets being read a second time today
  const words = AZKAR_WORDS[lang];
  const reading = (read: number, total: number): Reading => ({
    read,
    line: read ? words.read(read, total) : words.adhkar(total),
    action: total > 0 && read >= total ? words.done : read ? words.carryOn : words.begin,
  });
  const sets = {} as WidgetSnapshot["azkar"]["sets"];
  for (const [id, name] of Object.entries(SETS) as [SetId, string][]) {
    const needed = counts(azkar, name);
    const done = Array.isArray(finished) && finished.includes(name) && !again[id];
    const read = done ? needed.length : needed.filter((n, i) => Number(taps[`${name}|${i}`]) >= n).length;
    sets[id] = { title: words.titles[id], total: needed.length, today: reading(read, needed.length), fresh: reading(0, needed.length) };
  }
  return { day, sets };
}

/** Null until the app has prayer times, which is before a location is chosen. */
export function widgetSnapshot(settings: Json, schedule: Json, azkar: AzkarData, now = new Date()): WidgetSnapshot | null {
  const days: WidgetSnapshot["days"] = [];
  const sets: WidgetSnapshot["sets"] = [];
  for (const { date, times } of cachedDays(schedule, startOfDay(now), DAYS)) {
    const at = moments(date, times);
    if (!at) continue;
    // Only the colour of the sky depends on sunrise, so a guess is good enough when it is missing.
    const rise = parseHHMM(times.Sunrise);
    days.push({ date: dateKey(date), times: at, sunrise: rise ? date.getTime() + (rise[0] * 60 + rise[1]) * MINUTE : at[0] + 80 * MINUTE });
    sets.push(...setsOf(date, at));
  }
  if (!days.length) return null;
  const lang = settings.language === "ar" ? "ar" : "en";
  return {
    v: 1,
    lang,
    h24: settings.clock24 === true,
    arabicDigits: lang === "ar" && settings.arabicDigits === true,
    hijriAdjust: Number(settings.hijriAdjust) || 0,
    date: DATES.includes(settings.widgetDate) ? (settings.widgetDate as WidgetDate) : "both",
    theme: widgetTheme(settings),
    days,
    sets,
    azkar: progress(settings, azkar, dateKey(now), lang),
    tasbih: tasbih(settings, azkar, lang),
    words: WORDS[lang],
  };
}
