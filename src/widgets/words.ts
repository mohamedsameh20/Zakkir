// What the widgets say. It travels in the snapshot rather than in Android's own
// string files because the app has its own language setting, and Google Play only
// delivers the languages the phone is set to. The wording matches web/looks/strings.js.

import type { SetId } from "./snapshot.ts";

export type Words = {
  prayers: string[];
  hijri: string[];
  /** Around the countdown, which Android puts in place of %s. */
  in: string;
  am: string;
  pm: string;
};
type AzkarWords = {
  titles: Record<SetId, string>;
  begin: string;
  carryOn: string;
  done: string;
  read: (read: number, total: number) => string;
  adhkar: (n: number) => string;
};

export type TasbihWords = { of: string; done: string; next: string };
export const TASBIH_WORDS: Record<"en" | "ar", TasbihWords> = {
  en: { of: "of %s", done: "Done", next: "Next dhikr" },
  ar: { of: "من %s", done: "تم", next: "الذكر التالي" },
};

export const WORDS: Record<"en" | "ar", Words> = {
  en: {
    prayers: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
    hijri: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Qadah", "Dhul Hijjah"],
    in: "in %s", am: "am", pm: "pm",
  },
  ar: {
    prayers: ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"],
    hijri: ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
    in: "بعد %s", am: "ص", pm: "م",
  },
};

export const AZKAR_WORDS: Record<"en" | "ar", AzkarWords> = {
  en: {
    titles: { morning: "Morning azkar", evening: "Evening azkar", sleep: "Sleep azkar", wake: "Waking azkar" },
    begin: "Begin", carryOn: "Continue", done: "Done today",
    read: (read, total) => `${read} of ${total} read`,
    adhkar: (n) => (n === 1 ? "1 dhikr" : `${n} adhkar`),
  },
  ar: {
    titles: { morning: "أذكار الصباح", evening: "أذكار المساء", sleep: "أذكار النوم", wake: "أذكار الاستيقاظ" },
    begin: "ابدأ", carryOn: "أكمل", done: "تمت اليوم",
    read: (read, total) => `قرأت ${read} من ${total}`,
    adhkar: (n) => (n === 1 ? "ذكر واحد" : n === 2 ? "ذكران" : n <= 10 ? `${n} أذكار` : `${n} ذكرًا`),
  },
};
