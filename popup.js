// Azkar Extension — Prayer Times + Azkar (Hisn al-Muslim)
// Prayer times: api.aladhan.com (timingsByCity)
// Azkar:        bundled azkar.json (Hisn al-Muslim, nawafalqari/azkar-api)

const notificationScheduler = globalThis.ZakkirNotifications;

const DEFAULTS = {
  view: "home",
  font: "Scheherazade",
  arSize: 0.9,
  zoom: 1.0,
  popupW: 420,
  popupH: 580,
  theme: "frutiger",
  palette: "default",
  city: "Cairo",
  country: "Egypt",
  method: 5,
  // Coordinates (preferred when useCoords is true)
  useCoords: false,
  lat: null,
  lng: null,
  locationName: "",
  // Which source produced the current location: gps | map | city | manual
  locationSource: "city",
  locationDetectedAt: null,
  // UI: which source panel is currently visible in settings (not persisted to value)
  locationTab: "city",
  // UI: active settings section (not persisted to value)
  settingsSection: "general",
  // Advanced (raw lat/lng inputs) collapsed by default
  locationAdvancedOpen: false,
  // Reminders + badge
  notificationsEnabled: true,
  remindersEnabled: false,
  reminderMinutes: 10,
  reminderMinutesByPrayer: {},
  prayerAlertEnabled: true,
  reminderPrayers: ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"],
  iqamaEnabled: false,
  iqamaMinutes: 10,
  iqamaMinutesByPrayer: {},
  badgeEnabled: false,
  // Nudge for morning/evening azkar (skipped once that set is finished)
  azkarReminderEnabled: false,
  // Azkar
  category: "أذكار الصباح",
  autoTime: true,
  azkarIndex: 0,
  azkarCount: 0,
  azkarResetDate: null,
  prayerCache: null,
  // Monthly schedule view
  scheduleMonth: null, // "YYYY-MM"; null = current month
  scheduleDateMode: "g", // "g" = Gregorian column, "h" = Hijri column
  scheduleCache: {},
  // Highlight Mondays & Thursdays (Sunnah fasting days)
  sunnahFastHighlight: true,
  prayerCollapsed: false,
  // Pick the light or dark sibling of the chosen theme from the OS setting
  followSystemTheme: false,
  // { "YYYY-MM-DD": [category, ...] } for completed azkar sets, pruned to 60 days
  azkarDone: {},
  tapHintSeen: false,
  // This popup is the "Classic" look; the others live in looks/
  look: "classic",
  lookInvite: false,
  asrFactor: 1,
  hijriAdjust: 0,
};

// Transient (not persisted)
let focusedPrayer = null;
let countSaveTimer = null;

function persistAzkarCount(count) {
  clearTimeout(countSaveTimer);
  countSaveTimer = setTimeout(() => {
    storage.set({ azkarCount: count });
    countSaveTimer = null;
  }, 180);
}

const FONT_MAP = {
  "Noto Naskh Arabic": '"Noto Naskh Arabic", serif',
  Amiri: '"Amiri", serif',
  Scheherazade: '"Scheherazade New", serif',
  Lateef: '"Lateef", serif',
  Mada: '"Mada", sans-serif',
  "Reem Kufi": '"Reem Kufi", sans-serif',
  "Aref Ruqaa": '"Aref Ruqaa", serif',
  Cairo: '"Cairo", sans-serif',
  Tajawal: '"Tajawal", sans-serif',
  "El Messiri": '"El Messiri", sans-serif',
};

// Eight curated themes: four light, four dark.
const THEMES = [
  ["frutiger",      "Frutiger Aero"],
  ["light",         "Light"],
  ["paper",         "Paper"],
  ["liquidglass",   "Liquid Glass"],
  ["dark",          "Dark"],
  ["midnight-dark", "Midnight Indigo"],
  ["nord",          "Nord"],
  ["mocha",         "Catppuccin Mocha"],
];

const THEME_BASES = {
  "midnight-dark": "midnight",
};

// Older versions shipped ~120 themes; move anyone on a retired one to its
// closest surviving sibling instead of dropping them on the default.
const RETIRED_THEMES = {
  "frutiger-dark": "frutiger", "frutiger-sunset": "frutiger", aqua: "frutiger",
  "mint-l": "frutiger", "sage-l": "frutiger", "sky-l": "frutiger", minaret: "frutiger", olive: "frutiger",
  metro: "light", material: "light", neumorphic: "light", swiss: "light", porcelain: "light",
  fog: "light", "lavender-l": "light", "rose-l": "light", latte: "light", mono: "light", monochrome: "light",
  linen: "paper", sepia: "paper", "solar-l": "paper", "gruv-l": "paper", "rosepine-d": "paper",
  "peach-l": "paper", "lemon-l": "paper", editorial: "paper", noor: "paper", sahara: "paper",
  terracotta: "paper", scandi: "paper", calligraphy: "paper", zen: "paper", neobrutal: "paper", webbrutal: "paper", softclay: "paper",
  "macos-ventura": "liquidglass", "macos-sequoia": "liquidglass", "macos-sonoma": "liquidglass",
  crystal: "liquidglass", mist: "liquidglass", midnight: "liquidglass", jade: "liquidglass", slatestudio: "liquidglass",
  nebula: "liquidglass", aurora: "liquidglass", "sahara-glass": "liquidglass", prism: "liquidglass",
  opal: "liquidglass", fajr: "liquidglass", motherpearl: "liquidglass", dusk: "liquidglass",
  "macos-ventura-dark": "midnight-dark", "macos-sequoia-dark": "midnight-dark", "macos-sonoma-dark": "midnight-dark",
  "crystal-dark": "midnight-dark", "mist-dark": "midnight-dark", "jade-dark": "midnight-dark",
  "slatestudio-dark": "midnight-dark", "monochrome-dark": "midnight-dark", "nebula-dark": "midnight-dark",
  "aurora-dark": "midnight-dark", "sahara-glass-dark": "midnight-dark", "liquidglass-dark": "midnight-dark",
  "aqua-dark": "midnight-dark", glass: "midnight-dark", blueprint: "midnight-dark", tokyo: "midnight-dark", celestial: "midnight-dark",
  slate: "nord", ocean: "nord", "solar-d": "nord", forest: "nord", wadi: "nord", andalus: "nord", patina: "nord",
  dracula: "mocha", rosepine: "mocha", cyberpunk: "mocha", wine: "mocha", ramadan: "mocha", nightdune: "mocha", "dusk-dark": "mocha",
};

// Light and dark siblings used by "Match system light/dark".
const THEME_PAIRS = [
  ["frutiger", "midnight-dark"],
  ["light", "dark"],
  ["paper", "mocha"],
  ["liquidglass", "nord"],
];
const systemDark = globalThis.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;

function effectiveTheme() {
  if (!state.followSystemTheme || !systemDark) return state.theme;
  const pair = THEME_PAIRS.find((p) => p.includes(state.theme));
  if (!pair) return state.theme;
  return systemDark.matches ? pair[1] : pair[0];
}

function resolveTheme(id) {
  if (THEMES.some(([t]) => t === id)) return id;
  if (RETIRED_THEMES[id]) return RETIRED_THEMES[id];
  return /-dark$|-d$/.test(id || "") ? "dark" : DEFAULTS.theme;
}

// Accent colors layered on top of any theme.
const PALETTES = {
  default:  { name: "Theme default" },
  sky:      { name: "Sky",      a: "#7dd3fc" },
  blue:     { name: "Blue",     a: "#3b82f6" },
  indigo:   { name: "Indigo",   a: "#818cf8" },
  teal:     { name: "Teal",     a: "#2dd4bf" },
  emerald:  { name: "Emerald",  a: "#34d399" },
  violet:   { name: "Violet",   a: "#a78bfa" },
  rose:     { name: "Rose",     a: "#fb7185" },
  crimson:  { name: "Crimson",  a: "#ef4444" },
  amber:    { name: "Amber",    a: "#fbbf24" },
  copper:   { name: "Copper",   a: "#d97706" },
  slate:    { name: "Slate",    a: "#94a3b8" },
};

const RETIRED_PALETTES = {
  powderblue: "sky", babyblue: "sky", skylight: "sky", azure: "blue", sapphire: "blue",
  aqualight: "teal", seafoam: "teal", cyan: "teal", ocean: "teal",
  mintice: "emerald", pistachio: "emerald", mint: "emerald", forest: "emerald", lime: "emerald", jade: "emerald",
  butter: "amber", cream: "amber", gold: "amber", apricot: "copper", peach: "copper", ember: "copper", sand: "copper",
  blush: "rose", pink: "rose", ruby: "crimson", lilac: "violet", lavender: "violet", purple: "violet", plum: "violet",
  pearl: "slate", cloud: "slate", stone: "slate", steel: "slate", silver: "slate",
};

const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];

const METHODS = [
  [2, "ISNA (North America)"],
  [3, "Muslim World League"],
  [4, "Umm Al-Qura (Makkah)"],
  [5, "Egyptian Authority"],
  [8, "Gulf Region"],
  [13, "Diyanet (Turkey)"],
];

// Curated country → cities list for users who prefer choosing from a list
// instead of entering coordinates. Names match what api.aladhan.com accepts.
const COUNTRY_CITIES = {
  "Saudi Arabia": ["Mecca","Medina","Riyadh","Jeddah","Dammam","Khobar","Taif","Tabuk","Abha","Khamis Mushait","Jubail","Yanbu","Hail","Buraydah","Najran"],
  "Egypt": ["Cairo","Alexandria","Giza","Mansoura","Tanta","Asyut","Luxor","Aswan","Port Said","Suez","Ismailia","Hurghada","Sharm El Sheikh","Damietta","Zagazig"],
  "United Arab Emirates": ["Dubai","Abu Dhabi","Sharjah","Ajman","Ras Al Khaimah","Fujairah","Al Ain"],
  "Kuwait": ["Kuwait City","Hawalli","Salmiya","Jahra","Farwaniya"],
  "Qatar": ["Doha","Al Wakrah","Al Khor","Al Rayyan"],
  "Bahrain": ["Manama","Muharraq","Riffa","Hamad Town"],
  "Oman": ["Muscat","Salalah","Sohar","Nizwa","Sur"],
  "Jordan": ["Amman","Zarqa","Irbid","Aqaba","Madaba"],
  "Palestine": ["Jerusalem","Gaza","Hebron","Nablus","Ramallah","Bethlehem"],
  "Lebanon": ["Beirut","Tripoli","Sidon","Tyre","Zahle"],
  "Syria": ["Damascus","Aleppo","Homs","Hama","Latakia"],
  "Iraq": ["Baghdad","Basra","Mosul","Erbil","Najaf","Karbala","Sulaymaniyah"],
  "Yemen": ["Sanaa","Aden","Taiz","Hodeidah","Ibb"],
  "Turkey": ["Istanbul","Ankara","Izmir","Bursa","Antalya","Konya","Gaziantep"],
  "Morocco": ["Casablanca","Rabat","Marrakech","Fes","Tangier","Agadir","Meknes"],
  "Algeria": ["Algiers","Oran","Constantine","Annaba","Setif"],
  "Tunisia": ["Tunis","Sfax","Sousse","Kairouan","Bizerte"],
  "Libya": ["Tripoli","Benghazi","Misrata","Sabha"],
  "Sudan": ["Khartoum","Omdurman","Port Sudan","Kassala"],
  "Somalia": ["Mogadishu","Hargeisa","Kismayo","Bosaso"],
  "Pakistan": ["Karachi","Lahore","Islamabad","Rawalpindi","Faisalabad","Multan","Peshawar","Quetta"],
  "India": ["New Delhi","Mumbai","Hyderabad","Bangalore","Chennai","Kolkata","Lucknow","Ahmedabad"],
  "Bangladesh": ["Dhaka","Chittagong","Khulna","Sylhet","Rajshahi"],
  "Indonesia": ["Jakarta","Surabaya","Bandung","Medan","Makassar","Yogyakarta"],
  "Malaysia": ["Kuala Lumpur","George Town","Johor Bahru","Ipoh","Shah Alam"],
  "Singapore": ["Singapore"],
  "Iran": ["Tehran","Mashhad","Isfahan","Shiraz","Tabriz","Qom"],
  "Afghanistan": ["Kabul","Kandahar","Herat","Mazar-i-Sharif"],
  "Nigeria": ["Lagos","Abuja","Kano","Ibadan","Kaduna"],
  "United Kingdom": ["London","Manchester","Birmingham","Leeds","Glasgow","Liverpool","Bradford"],
  "United States": ["New York","Los Angeles","Chicago","Houston","Dallas","Detroit","Minneapolis","Washington","Atlanta"],
  "Canada": ["Toronto","Montreal","Vancouver","Ottawa","Calgary","Edmonton"],
  "France": ["Paris","Marseille","Lyon","Toulouse","Nice","Strasbourg"],
  "Germany": ["Berlin","Hamburg","Munich","Cologne","Frankfurt","Stuttgart"],
  "Netherlands": ["Amsterdam","Rotterdam","The Hague","Utrecht"],
  "Belgium": ["Brussels","Antwerp","Ghent"],
  "Spain": ["Madrid","Barcelona","Valencia","Seville","Granada"],
  "Italy": ["Rome","Milan","Naples","Turin","Florence"],
  "Sweden": ["Stockholm","Gothenburg","Malmö"],
  "Australia": ["Sydney","Melbourne","Brisbane","Perth","Adelaide"],
  "South Africa": ["Johannesburg","Cape Town","Durban","Pretoria"],
};

let state = { ...DEFAULTS };
let AZKAR_DATA = null; // raw json
let CATS = [];
let prayers = null;
let hijri = null;
let lastErr = null;

// ---------- storage ----------
const storage = {
  get: () =>
    new Promise((res) => {
      if (globalThis.chrome?.storage) chrome.storage.local.get(null, res);
      else {
        try {
          const raw = localStorage.getItem("azkar");
          res(raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS });
        } catch { res({ ...DEFAULTS }); }
      }
    }),
  set: (patch) => {
    if (globalThis.chrome?.storage) chrome.storage.local.set(patch);
    else {
      try {
        const raw = localStorage.getItem("azkar");
        const cur = raw ? JSON.parse(raw) : {};
        localStorage.setItem("azkar", JSON.stringify({ ...cur, ...patch }));
      } catch {}
    }
  },
};

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const todayKey = () => notificationScheduler.localDateKey(new Date());
const reminderPrayerEnabled = (prayer) => Array.isArray(state.reminderPrayers)
  ? state.reminderPrayers.includes(prayer)
  : !!state.reminderPrayers?.[prayer];

// azkar.json has nested arrays in some entries; flatten to a single list per category.
function flattenCategory(arr) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) for (const sub of item) out.push(sub);
    else out.push(item);
  }
  // Drop empty entries and known placeholder/sentinel rows (e.g. {content:"stop"}).
  return out.filter((x) => {
    if (!x || !x.content) return false;
    const c = String(x.content).trim().toLowerCase();
    if (c === "stop" || c === "—" || c === "-") return false;
    if (String(x.category).toLowerCase() === "stop") return false;
    return true;
  });
}

const MORNING_CAT = "أذكار الصباح";
const EVENING_CAT = "أذكار المساء";

// Morning: from Fajr to Maghrib. Evening: from Maghrib to Fajr.
function autoTimeCategory() {
  const nowM = (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })();
  if (prayers && prayers.Fajr && prayers.Maghrib) {
    const fajr = toMinutes(prayers.Fajr);
    const maghrib = toMinutes(prayers.Maghrib);
    return (nowM >= fajr && nowM < maghrib) ? MORNING_CAT : EVENING_CAT;
  }
  // Fallback when prayers aren't loaded yet
  const h = new Date().getHours();
  return (h >= 5 && h < 18) ? MORNING_CAT : EVENING_CAT;
}

// If autoTime is on, force category to the time-appropriate one.
// Returns true when the category changed.
function applyAutoCategory() {
  if (!state.autoTime) return false;
  const want = autoTimeCategory();
  if (state.category === want) return false;
  state.category = want;
  state.azkarIndex = 0;
  state.azkarCount = 0;
  storage.set({ category: want, azkarIndex: 0, azkarCount: 0 });
  return true;
}

function currentDhikrList() {
  if (!AZKAR_DATA) return [];
  return flattenCategory(AZKAR_DATA[state.category] || []);
}

function fmt12(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const am = h < 12;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${am ? "AM" : "PM"}`;
}
function toMinutes(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
function nextPrayer() {
  if (!prayers) return null;
  const now = new Date();
  const nowM = now.getHours() * 60 + now.getMinutes();
  const list = PRAYER_ORDER.map((n) => ({ name: n, m: toMinutes(prayers[n]) }));
  let nextIdx = list.findIndex((p) => p.m > nowM);
  let next, prev;
  if (nextIdx === -1) {
    next = { ...list[0], m: list[0].m + 1440 };
    prev = list[list.length - 1];
  } else {
    next = list[nextIdx];
    prev = nextIdx === 0
      ? { ...list[list.length - 1], m: list[list.length - 1].m - 1440 }
      : list[nextIdx - 1];
  }
  const d = next.m - nowM;
  const total = Math.max(1, next.m - prev.m);
  const elapsed = Math.max(0, nowM - prev.m);
  const pct = Math.min(100, Math.max(0, (elapsed / total) * 100));
  return { name: next.name, h: Math.floor(d / 60), m: d % 60, pct, prev: prev.name };
}

// ---------- data ----------
async function loadAzkar() {
  if (AZKAR_DATA) return;
  const url = globalThis.chrome?.runtime?.getURL ? chrome.runtime.getURL("azkar.json") : "azkar.json";
  const r = await fetch(url);
  AZKAR_DATA = await r.json();
  CATS = Object.keys(AZKAR_DATA);
  if (!CATS.includes(state.category)) state.category = CATS[0];
}

function ddmmyyyy() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

async function loadPrayers(force = false) {
  const today = todayKey();
  const cache = state.prayerCache;
  const useCoords = state.useCoords && state.lat != null && state.lng != null;
  const sameLoc = cache && (useCoords
    ? (cache.lat === state.lat && cache.lng === state.lng)
    : (cache.city === state.city && cache.country === state.country));
  if (!force && cache && cache.date === today && sameLoc && cache.method === state.method) {
    prayers = cache.timings;
    hijri = cache.hijri;
    return;
  }
  // Worked out on the device; the network is only for cities we have no coordinates for.
  const place = ZakkirTimes.place(state);
  if (place) {
    const { Sunrise, ...timings } = ZakkirTimes.timings(place, state.method, state.asrFactor || 1);
    prayers = timings;
    hijri = `${ZakkirTimes.hijri(ZakkirTimes.localDay(new Date()), state.hijriAdjust || 0).text} AH`;
    state.prayerCache = { date: today, city: state.city, country: state.country, lat: state.lat, lng: state.lng, method: state.method, timings, hijri };
    storage.set({ prayerCache: state.prayerCache });
    lastErr = null;
    return;
  }
  try {
    let url;
    if (useCoords) {
      url = `https://api.aladhan.com/v1/timings/${ddmmyyyy()}?latitude=${state.lat}&longitude=${state.lng}&method=${state.method}`;
    } else {
      url = `https://api.aladhan.com/v1/timingsByCity/${ddmmyyyy()}?city=${encodeURIComponent(state.city)}&country=${encodeURIComponent(state.country)}&method=${state.method}`;
    }
    const r = await fetch(url);
    const j = await r.json();
    if (!j?.data?.timings) throw new Error("Bad response");
    const t = j.data.timings;
    prayers = { Fajr: t.Fajr, Dhuhr: t.Dhuhr, Asr: t.Asr, Maghrib: t.Maghrib, Isha: t.Isha };
    const h = j.data.date.hijri;
    hijri = `${h.day} ${h.month.en} ${h.year} AH`;
    state.prayerCache = {
      date: today, city: state.city, country: state.country,
      lat: state.lat, lng: state.lng, method: state.method,
      timings: prayers, hijri,
    };
    storage.set({ prayerCache: state.prayerCache });
    lastErr = null;
  } catch (e) {
    lastErr = useCoords
      ? "Failed to load prayer times. Check your connection."
      : "Failed to load prayer times. Check city/country.";
  }
}

function nudgeBackground() {
  try { globalThis.chrome?.runtime?.sendMessage?.({ type: "refresh" }); } catch {}
}

function maybeResetDaily() {
  const today = todayKey();
  if (state.azkarResetDate !== today) {
    state.azkarResetDate = today;
    state.azkarIndex = 0;
    state.azkarCount = 0;
    storage.set({ azkarResetDate: today, azkarIndex: 0, azkarCount: 0 });
  }
}

// ---------- icons ----------
const icon = {
  gear: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
  back: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>`,
  prev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg>`,
  next: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg>`,
  reset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>`,
  chevronDown: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg>`,
  expand: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6"/></svg>`,
  pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4.76l2 3.24H7l2-3.24Z"/></svg>`,
  unpin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18"/><path d="M12 17v5"/><path d="M9 10.76V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4.76l2 3.24H7l2-3.24Z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>`,
  cal: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>`,
};

const IS_PINNED = (() => {
  try { return new URLSearchParams(location.search).get("pinned") === "1"; }
  catch { return false; }
})();

// ---------- views ----------
function headerHTML() {
  return `${state.lookInvite ? `<div class="look-invite"><span>4 new looks</span><button type="button" data-look-see>See them</button><button type="button" data-look-dismiss aria-label="Dismiss">×</button></div>` : ""}
    <div class="icons">
      <button class="icon-btn" id="pinBtn" title="${IS_PINNED ? "Close pinned window" : "Pin (keep open)"}">${IS_PINNED ? icon.unpin : icon.pin}</button>
      <button class="icon-btn" data-go="schedule" title="Monthly schedule">${icon.cal}</button>
      <button class="icon-btn" data-go="settings" title="Settings">${icon.gear}</button>
    </div>`;
}

function timeToPrayer(name) {
  if (!prayers || !prayers[name]) return null;
  const now = new Date();
  const nowM = now.getHours() * 60 + now.getMinutes();
  let m = toMinutes(prayers[name]) - nowM;
  const passed = m < 0;
  if (passed) m += 1440; // next occurrence tomorrow
  return { h: Math.floor(m / 60), m: m % 60, passed };
}

function focusedLine() {
  if (!focusedPrayer || !prayers) return "";
  const t = timeToPrayer(focusedPrayer);
  if (!t) return "";
  const dur = t.h > 0 ? `${t.h}h ${t.m}m` : `${t.m}m`;
  const label = t.passed
    ? `<b>${focusedPrayer}</b> prayer was <b>${dur}</b> ago`
    : `<b>${focusedPrayer}</b> prayer in <b>${dur}</b>`;
  return `<div class="focus-line"><span>${label}</span><button class="focus-x" id="focusClose" title="Clear">×</button></div>`;
}

function prayerCardHTML() {
  const np = nextPrayer();
  const nextName = np ? np.name : (lastErr ? "Unavailable" : "Loading…");
  const countdown = np ? `${np.h}h ${String(np.m).padStart(2, "0")}m` : "--";
  return `
    <div class="prayer-collapsed-row">
      <div class="prayer-collapsed-main"><strong><span>Next prayer:</span> ${nextName}</strong></div>
      <span class="prayer-collapsed-countdown">${countdown}</span>
      <button type="button" class="prayer-collapse" aria-label="Show prayer times" aria-expanded="false" title="Show prayer times">${icon.chevronDown}</button>
    </div>
    <div class="prayer-expanded-content">
      <div class="prayer-expanded-inner">
    <div class="prayer-hero">
      <div class="next-line">
        <span class="eyebrow">Next prayer</span>
        <div class="prayer-meta"><span class="hijri">${hijri || ""}</span><button type="button" class="prayer-collapse" aria-label="Minimize prayer times" aria-expanded="true" title="Minimize prayer times">${icon.chevronDown}</button></div>
      </div>
      <div class="next-prayer">
        <div class="next-name">${nextName}</div>
        ${np ? `<div class="next-countdown"><strong>${np.h}<small>h</small></strong><span>:</span><strong>${String(np.m).padStart(2, "0")}<small>m</small></strong></div>` : ""}
      </div>
    </div>
    ${np ? `<div class="prayer-progress" title="${np.prev} → ${np.name}"><div style="width:${np.pct}%"></div></div>` : ""}
    <div class="prayer-grid">
      ${PRAYER_ORDER.map((name) => {
        const isCurrent = np && np.name === name;
        const isFocus = focusedPrayer === name;
        const t = prayers ? fmt12(prayers[name]) : "--";
        const cls = ["prayer"];
        if (isCurrent) cls.push("current");
        if (isFocus) cls.push("focused");
        return `<button type="button" class="${cls.join(" ")}" data-prayer="${name}"><div class="n">${name}</div><div class="t">${t}</div></button>`;
      }).join("")}
    </div>
    ${focusedLine()}
      </div>
    </div>
    ${lastErr ? `<div class="err">${lastErr}</div>` : ""}`;
}

function wirePrayerCollapse() {
  document.querySelectorAll(".prayer-collapse").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      state.prayerCollapsed = !state.prayerCollapsed;
      storage.set({ prayerCollapsed: state.prayerCollapsed });
      document.querySelectorAll(".prayer-collapse").forEach((item) => {
        item.setAttribute("aria-expanded", String(!state.prayerCollapsed));
      });
      $("#prayerRegion")?.classList.toggle("is-collapsed", state.prayerCollapsed);
    });
  });
}

// ---------- themed dropdown (replaces native <select> in our UI) ----------
const dCaret = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="ts-caret"><path d="M6 9l6 6 6-6"/></svg>`;
function dropdownHTML(id, value, options, opts = {}) {
  const cur = options.find((o) => String(o.v) === String(value));
  const label = cur ? cur.l : (opts.placeholder || "--");
  return `<div class="ts-wrap${opts.full ? " ts-full" : ""}" data-ts="${id}">
    <button type="button" class="ts-btn" data-ts-btn aria-haspopup="listbox">
      <span class="ts-label">${label}</span>${dCaret}
    </button>
    <div class="ts-menu" data-ts-menu role="listbox" hidden>
      ${options.map((o) => `<div class="ts-item${String(o.v) === String(value) ? " active" : ""}" role="option" data-ts-item="${String(o.v).replace(/"/g, "&quot;")}">${o.l}</div>`).join("")}
    </div>
  </div>`;
}
function wireDropdowns(handlers, root) {
  (root || document).querySelectorAll("[data-ts]").forEach((wrap) => {
    const id = wrap.dataset.ts;
    // Only wire dropdowns this caller actually handles — prevents double-binding
    // when both the global wire() and a scoped wireLocation()/patchAzkarCard()
    // run over overlapping regions (would otherwise toggle the menu twice on
    // the first click, making it appear "frozen").
    if (!handlers || !(id in handlers)) return;
    const btn = wrap.querySelector("[data-ts-btn]");
    const menu = wrap.querySelector("[data-ts-menu]");
    if (!btn || !menu) return;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = !menu.hidden;
      document.querySelectorAll("[data-ts-menu]").forEach((m) => (m.hidden = true));
      document.querySelectorAll("[data-ts]").forEach((w) => w.classList.remove("open"));
      if (!open) { menu.hidden = false; wrap.classList.add("open"); }
    });
    menu.querySelectorAll("[data-ts-item]").forEach((it) =>
      it.addEventListener("click", (e) => {
        e.stopPropagation();
        const v = it.dataset.tsItem;
        menu.hidden = true;
        wrap.classList.remove("open");
        handlers[id]?.(v);
      })
    );
  });
  if (!document._tsOutsideBound) {
    document.addEventListener("click", () => {
      document.querySelectorAll("[data-ts-menu]").forEach((m) => (m.hidden = true));
      document.querySelectorAll("[data-ts]").forEach((w) => w.classList.remove("open"));
    });
    document._tsOutsideBound = true;
  }
}

function splitOpeningFormula(content) {
  const lines = String(content || "").split("\n");
  if (lines.length < 2) return { preamble: "", body: String(content || "") };
  const first = lines[0].trim();
  const kind = /أَعُوذُ\s+بِالله|أَعُوذُ\s+بِاللَّه/.test(first)
    ? "istiadhah"
    : /بِسْمِ\s+الله|بِسْمِ\s+اللَّه/.test(first)
      ? "basmala" : "";
  return kind
    ? { preamble: first, preambleKind: kind, body: lines.slice(1).join("\n").trim() }
    : { preamble: "", body: String(content || "") };
}

function azkarCardHTML() {
  const list = currentDhikrList();
  const z = list[state.azkarIndex] || { content: "--", count: "1", description: "" };
  const target = parseInt(z.count, 10) || 1;
  const pct = Math.min(100, (state.azkarCount / target) * 100);
  const overallPct = list.length ? Math.min(100, ((state.azkarIndex + 1) / list.length) * 100) : 0;
  const reading = splitOpeningFormula(z.content);
  const morning = state.category === MORNING_CAT;
  return `
    <div class="azkar-context ${morning ? "is-morning" : "is-evening"}" aria-live="polite">
      <span class="azkar-context-balance" aria-hidden="true"></span>
      <div class="azkar-context-copy"><button type="button" class="azkar-cat-btn" id="catMenuBtn" aria-haspopup="menu" aria-expanded="false" title="Change azkar (C)"><strong lang="ar">${state.category}</strong>${categoryDoneToday(state.category) ? `<span class="azkar-cat-done" title="Completed today">${icon.check}</span>` : ""}<span class="azkar-cat-chev" aria-hidden="true">${icon.chevronDown}</span></button></div>
      <span class="counter azkar-current-count" aria-label="Current dhikr progress"><span class="azkar-count-cur">${state.azkarCount}</span><span class="azkar-count-sep" aria-hidden="true">/</span><span class="azkar-count-total">${target}</span></span>
    </div>
    <div class="progress azkar-current-progress"><div style="transform:scaleX(${pct / 100})"></div></div>
    <div class="azkar-body-wrapper">
      ${reading.preamble ? `<div class="dhikr-preamble dhikr-preamble-${reading.preambleKind}" lang="ar">${reading.preamble}</div>` : ""}
      <div class="dhikr" lang="ar">${reading.body}</div>
      ${z.description ? `<div class="desc">${z.description}</div>` : ""}
    </div>
    <div class="azkar-overall-track" role="progressbar" aria-label="Overall azkar progress" aria-valuemin="0" aria-valuemax="${list.length}" aria-valuenow="${state.azkarIndex + 1}"><div style="transform:scaleX(${overallPct / 100})"></div></div>
    ${state.tapHintSeen ? "" : `<div class="azkar-tap-hint" aria-hidden="true">Tap anywhere on the card to count</div>`}`;
}

function navIndicatorText() {
  const list = currentDhikrList();
  return `${state.azkarIndex + 1} / ${list.length || 0}`;
}

let azkarNavigationBusy = false;
let azkarTransitionTimer = null;
function animateAzkarSwap(direction, paint) {
  const el = $("#azkarTap");
  if (!el) { paint(); return; }
  if (azkarNavigationBusy) return;
  azkarNavigationBusy = true;
  if (azkarTransitionTimer) clearTimeout(azkarTransitionTimer);

  const startHeight = el.getBoundingClientRect().height;
  el.style.height = `${startHeight}px`;

  const innerContent = el.querySelector(".azkar-body-wrapper") || el.querySelector(".dhikr") || el;

  innerContent.style.transition = "transform 120ms cubic-bezier(0.4, 0, 1, 1), opacity 120ms ease-in";
  innerContent.style.transform = `translateX(${direction > 0 ? -16 : 16}px)`;
  innerContent.style.opacity = "0";

  window.setTimeout(() => {
    paint();
    const newEl = $("#azkarTap");
    if (!newEl) { azkarNavigationBusy = false; return; }
    newEl.style.height = "auto";
    const nextHeight = newEl.getBoundingClientRect().height;
    newEl.style.height = `${startHeight}px`;

    const newInner = newEl.querySelector(".azkar-body-wrapper") || newEl.querySelector(".dhikr") || newEl;
    newInner.style.transition = "none";
    newInner.style.transform = `translateX(${direction > 0 ? 16 : -16}px)`;
    newInner.style.opacity = "0";

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        newInner.style.transition = "transform var(--dur-2) var(--ease), opacity var(--dur-2) var(--ease)";
        newInner.style.transform = "translateX(0)";
        newInner.style.opacity = "1";
        newEl.style.transition = "height var(--dur-2) var(--ease)";
        newEl.style.height = `${nextHeight}px`;
      });
    });

    azkarTransitionTimer = window.setTimeout(() => {
      newEl.style.transition = "";
      newEl.style.height = "";
      if (newInner) {
        newInner.style.transition = "";
        newInner.style.transform = "";
        newInner.style.opacity = "";
      }
      azkarNavigationBusy = false;
      azkarTransitionTimer = null;
    }, 240);
  }, 120);
}

// ---------- counting, completion and the category menu ----------
let azkarCelebrating = false;
let azkarAdvancePending = false;

function countDhikr() {
  if (azkarCelebrating || azkarNavigationBusy || azkarAdvancePending) return;
  const list = currentDhikrList();
  const z = list[state.azkarIndex]; if (!z) return;
  if (!state.tapHintSeen) {
    state.tapHintSeen = true;
    storage.set({ tapHintSeen: true });
    const hint = document.querySelector(".azkar-tap-hint");
    if (hint) { hint.classList.add("is-leaving"); setTimeout(() => hint.remove(), 220); }
  }
  const target = parseInt(z.count, 10) || 1;
  const next = state.azkarCount + 1;
  if (next < target) {
    // in-place patch: no full re-render, no flicker
    state.azkarCount = next;
    persistAzkarCount(next);
    patchCount(next, target);
    return;
  }
  patchCount(target, target);
  if (state.azkarIndex === list.length - 1) {
    markCategoryDone(state.category);
    celebrateCompletion();
  } else {
    // finish: advance through the same animated path as navigation
    azkarAdvancePending = true;
    setTimeout(() => { azkarAdvancePending = false; navigateAzkar(1); }, 280);
  }
}

function dateKeyOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return notificationScheduler.localDateKey(d);
}

function categoryDoneToday(cat) {
  return (state.azkarDone?.[dateKeyOffset(0)] || []).includes(cat);
}

function markCategoryDone(cat) {
  const today = dateKeyOffset(0);
  const done = { ...(state.azkarDone || {}) };
  if (!(done[today] || []).includes(cat)) done[today] = [...(done[today] || []), cat];
  const oldest = dateKeyOffset(60);
  for (const k of Object.keys(done)) if (k < oldest) delete done[k];
  state.azkarDone = done;
  storage.set({ azkarDone: done });
}

// Consecutive days with both morning and evening azkar finished. Today only
// counts once it is complete, so an unfinished evening never breaks a streak.
function azkarStreak() {
  const full = (k) => {
    const d = state.azkarDone?.[k] || [];
    return d.includes(MORNING_CAT) && d.includes(EVENING_CAT);
  };
  let day = full(dateKeyOffset(0)) ? 0 : 1;
  let streak = 0;
  while (full(dateKeyOffset(day))) { streak++; day++; }
  return streak;
}

function celebrateCompletion() {
  const card = $("#azkarTap");
  if (!card) return;
  azkarCelebrating = true;
  const streak = azkarStreak();
  const isPair = state.category === MORNING_CAT || state.category === EVENING_CAT;
  const done = document.createElement("div");
  done.className = "azkar-done";
  done.setAttribute("role", "status");
  setHTML(done, `
    <span class="azkar-done-mark">${icon.check}</span>
    <strong lang="ar">تقبّل الله منّا ومنكم</strong>
    <span lang="ar" dir="rtl">أتممت ${state.category}</span>
    ${isPair && streak > 1 ? `<span class="azkar-done-streak">${streak}-day streak</span>` : ""}`);
  card.appendChild(done);
  requestAnimationFrame(() => done.classList.add("is-in"));
  patchAzkarCard();
  const finish = () => {
    card.removeEventListener("click", finishEarly, true);
    done.classList.remove("is-in");
    setTimeout(() => {
      done.remove();
      azkarCelebrating = false;
      navigateAzkar(1);
    }, 220);
  };
  const timer = setTimeout(finish, 2200);
  // A tap dismisses the celebration early instead of counting.
  function finishEarly(e) { e.stopPropagation(); clearTimeout(timer); finish(); }
  setTimeout(() => card.addEventListener("click", finishEarly, true), 300);
}

function closeCatMenu() {
  const menu = document.querySelector(".cat-menu");
  if (!menu) return;
  document.removeEventListener("pointerdown", menu._outside, true);
  $("#catMenuBtn")?.setAttribute("aria-expanded", "false");
  menu.classList.remove("open");
  setTimeout(() => menu.remove(), 160);
}

function chooseCategory(cat) {
  closeCatMenu();
  const auto = cat === null;
  const want = auto ? autoTimeCategory() : cat;
  state.autoTime = auto;
  storage.set({ autoTime: auto });
  if (want === state.category) { $("#catMenuBtn")?.focus(); return; }
  animateAzkarSwap(1, () => {
    state.category = want;
    state.azkarIndex = 0;
    state.azkarCount = 0;
    storage.set({ category: want, azkarIndex: 0, azkarCount: 0 });
    patchAzkarCard();
  });
}

function openCatMenu(anchor) {
  closeCatMenu();
  const streak = azkarStreak();
  const menu = document.createElement("div");
  menu.className = "cat-menu";
  menu.setAttribute("role", "menu");
  menu.setAttribute("aria-label", "Choose azkar");
  setHTML(menu, `
    <button type="button" class="cat-opt cat-opt-auto ${state.autoTime ? "active" : ""}" role="menuitemradio" aria-checked="${state.autoTime}" data-cat-auto>
      <span class="cat-opt-text"><strong>Morning / evening</strong><small>Switches automatically at Fajr and Maghrib</small></span>
      <span class="cat-opt-state">${state.autoTime ? icon.check : ""}</span>
    </button>
    <div class="cat-menu-sep" role="separator"></div>
    ${CATS.map((c) => `
      <button type="button" class="cat-opt ${!state.autoTime && state.category === c ? "active" : ""}" role="menuitemradio" aria-checked="${!state.autoTime && state.category === c}" data-cat="${c}">
        <span class="cat-opt-text" lang="ar" dir="rtl"><strong>${c}</strong></span>
        <span class="cat-opt-meta">${categoryDoneToday(c) ? `<span class="cat-opt-done" title="Completed today">${icon.check}</span>` : ""}<span class="cat-opt-count">${flattenCategory(AZKAR_DATA[c] || []).length}</span></span>
      </button>`).join("")}
    ${streak > 0 ? `<div class="cat-menu-foot"><strong>${streak}-day streak</strong><span>Morning and evening azkar, every day</span></div>` : ""}`);
  document.body.appendChild(menu);

  const r = anchor.getBoundingClientRect();
  const width = Math.min(300, innerWidth - 24);
  const left = Math.max(12, Math.min(innerWidth - width - 12, r.left + r.width / 2 - width / 2));
  menu.style.width = `${width}px`;
  menu.style.left = `${left}px`;
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.maxHeight = `${Math.max(160, innerHeight - r.bottom - 18)}px`;
  menu.style.transformOrigin = `${r.left + r.width / 2 - left}px 0`;
  anchor.setAttribute("aria-expanded", "true");
  requestAnimationFrame(() => menu.classList.add("open"));

  const items = [...menu.querySelectorAll(".cat-opt")];
  (menu.querySelector(".cat-opt.active") || items[0]).focus({ preventScroll: true });
  menu.querySelector("[data-cat-auto]").addEventListener("click", () => chooseCategory(null));
  menu.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => chooseCategory(b.dataset.cat)));
  menu.addEventListener("keydown", (e) => {
    const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      items[e.key === "Home" ? 0 : items.length - 1].focus();
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      closeCatMenu();
      anchor.focus();
    }
    e.stopPropagation();
  });
  menu._outside = (e) => { if (!menu.contains(e.target) && !anchor.contains(e.target)) closeCatMenu(); };
  document.addEventListener("pointerdown", menu._outside, true);
}

// ---------- keyboard shortcuts ----------
document.addEventListener("keydown", (e) => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  if (state.view !== "home") {
    if (e.key === "Escape") { e.preventDefault(); update({ view: "home" }); }
    return;
  }
  if (document.querySelector(".cat-menu")) return;
  const onOtherButton = t && t.tagName === "BUTTON";
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ((key === " " || key === "Enter") && !onOtherButton) { e.preventDefault(); countDhikr(); }
  else if (key === "ArrowRight") { e.preventDefault(); navigateAzkar(1); }
  else if (key === "ArrowLeft") { e.preventDefault(); navigateAzkar(-1); }
  else if (key === "r") $("#resetBtn")?.click();
  else if (key === "c") { e.preventDefault(); const b = $("#catMenuBtn"); if (b) openCatMenu(b); }
  else if (key === "s") update({ view: "settings" });
  else if (key === "m") update({ view: "schedule" });
});

function navigateAzkar(direction) {
  const list = currentDhikrList();
  if (!list.length || azkarNavigationBusy) return;
  const paint = () => {
    state.azkarIndex = (state.azkarIndex + direction + list.length) % list.length;
    state.azkarCount = 0;
    storage.set({ azkarIndex: state.azkarIndex, azkarCount: 0 });
    patchAzkarCard();
  };
  animateAzkarSwap(direction, paint);
}

function renderHome() {
  return `
    <div class="app home-view">
      <div class="header" id="headerRegion">${headerHTML()}</div>
      <section class="card prayer-card ${state.prayerCollapsed ? "is-collapsed" : ""}" id="prayerRegion" aria-label="Prayer times">${prayerCardHTML()}</section>
      <div class="azkar-card" id="azkarTap" role="button" tabindex="0" aria-label="Count this dhikr">${azkarCardHTML()}</div>
      <div class="nav-row">
        <button class="nav-btn" data-nav="-1" title="Previous dhikr">${icon.prev}<span>Previous</span></button>
        <button class="nav-btn reset-btn" id="resetBtn" title="Reset count">${icon.reset}<span>Reset</span></button>
        <button class="nav-btn" data-nav="1" title="Next dhikr"><span>Next</span>${icon.next}</button>
      </div>
    </div>
  `;
}


function locationCardHTML() {
  const src = state.locationSource || (state.useCoords ? "manual" : "city");
  const srcLabel = { gps: "via GPS", map: "via map", city: "via city", manual: "via manual" }[src] || "";
  const resolved = state.useCoords && state.lat != null
    ? (state.locationName
        ? `${state.locationName}`
        : `${Number(state.lat).toFixed(3)}, ${Number(state.lng).toFixed(3)}`)
    : `${state.city}, ${state.country}`;
  const detectedAt = state.locationDetectedAt
    ? new Date(state.locationDetectedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })
    : null;
  const tab = state.locationTab || src;
  const tabs = [["gps", "GPS"], ["map", "Map"], ["city", "City"]];
  const panel =
    tab === "gps"
      ? `<div class="loc-panel">
          <button class="loc-btn primary" id="detectLoc">Detect my location</button>
          ${detectedAt && src === "gps" ? `<div class="loc-sub">Last detected ${detectedAt}</div>` : `<div class="loc-sub">Uses your browser's location. You'll be asked once for permission.</div>`}
        </div>`
      : tab === "map"
      ? `<div class="loc-panel">
          <button class="loc-btn primary" id="pickMap">Open map picker</button>
          <div class="loc-sub">Click anywhere on the map or search to drop a pin.</div>
        </div>`
      : `<div class="loc-panel">
          <div class="row">
            <label>Country</label>
            ${dropdownHTML("country", state.country, Object.keys(COUNTRY_CITIES).map((c) => ({ v: c, l: c })))}
          </div>
          <div class="row">
            <label>City</label>
            ${dropdownHTML("city", state.city, (COUNTRY_CITIES[state.country] || [state.city]).map((c) => ({ v: c, l: c })))}
          </div>
        </div>`;
  return `
    <div class="loc-card">
      <div class="loc-current">
        <div class="loc-resolved">${resolved}</div>
        ${srcLabel ? `<span class="loc-chip">${srcLabel}</span>` : ""}
      </div>
      <div class="seg" role="tablist">
        ${tabs.map(([id, lbl]) => `<button type="button" class="seg-btn ${tab === id ? "active" : ""}" data-loc-tab="${id}">${lbl}</button>`).join("")}
      </div>
      ${panel}
    </div>
  `;
}

function patchLocation() {
  const el = $("#locRegion");
  if (!el) { render(); return; }
  setHTML(el, locationCardHTML());
  wireLocation();
}

function wireLocation() {
  const root = $("#locRegion");
  // Re-wire country / city dropdowns within the location region
  wireDropdowns({
    country: async (v) => {
      const cities = COUNTRY_CITIES[v] || [];
      state.country = v;
      state.city = cities[0] || state.city;
      state.useCoords = false;
      state.locationName = "";
      state.locationSource = "city";
      state.locationTab = "city";
      storage.set({ country: state.country, city: state.city, useCoords: false, locationName: "", locationSource: "city", locationTab: "city", prayerCache: null });
      patchLocation();
      await loadPrayers(true);
      nudgeBackground();
      patchPrayerCard();
    },
    city: async (v) => {
      state.city = v;
      state.useCoords = false;
      state.locationName = "";
      state.locationSource = "city";
      state.locationTab = "city";
      storage.set({ city: state.city, useCoords: false, locationName: "", locationSource: "city", locationTab: "city", prayerCache: null });
      patchLocation();
      await loadPrayers(true);
      nudgeBackground();
      patchPrayerCard();
    },
  }, root);
  // Segmented tabs
  document.querySelectorAll("#locRegion [data-loc-tab]").forEach((b) =>
    b.addEventListener("click", () => {
      state.locationTab = b.dataset.locTab;
      storage.set({ locationTab: state.locationTab });
      patchLocation();
    })
  );
  // Detect (GPS)
  const detect = $("#detectLoc");
  if (detect) detect.addEventListener("click", () => {
    if (!navigator.geolocation) { alert("Geolocation not supported in this browser."); return; }
    detect.disabled = true;
    detect.textContent = "Detecting…";
    navigator.geolocation.getCurrentPosition(async (pos) => {
      state.lat = +pos.coords.latitude.toFixed(5);
      state.lng = +pos.coords.longitude.toFixed(5);
      state.useCoords = true;
      state.locationName = "";
      state.locationSource = "gps";
      state.locationTab = "gps";
      state.locationDetectedAt = Date.now();
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${state.lat}&lon=${state.lng}&zoom=10`);
        const j = await r.json();
        const a = j.address || {};
        state.locationName = a.city || a.town || a.village || a.state || "";
      } catch {}
      storage.set({
        lat: state.lat, lng: state.lng, useCoords: true,
        locationName: state.locationName,
        locationSource: "gps", locationTab: "gps",
        locationDetectedAt: state.locationDetectedAt,
        prayerCache: null,
      });
      patchLocation();
      await loadPrayers(true);
      nudgeBackground();
      patchPrayerCard();
    }, (err) => {
      detect.disabled = false;
      detect.textContent = "Detect my location";
      alert("Couldn't get your location: " + err.message);
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  });
  // Map picker (opens new tab)
  const pick = $("#pickMap");
  if (pick) pick.addEventListener("click", () => {
    const params = new URLSearchParams();
    if (state.lat != null) params.set("lat", state.lat);
    if (state.lng != null) params.set("lng", state.lng);
    const u = globalThis.chrome?.runtime?.getURL
      ? chrome.runtime.getURL("map.html") + (params.toString() ? "?" + params : "")
      : "map.html";
    if (globalThis.chrome?.tabs?.create) chrome.tabs.create({ url: u });
    else window.open(u, "_blank");
  });
}

// ---------- Monthly schedule ----------
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// Aladhan calendar endpoint returns times like "04:23 (EET)" — strip suffix.
function cleanTime(s) {
  if (!s) return "00:00";
  const m = String(s).match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : s;
}


function currentScheduleYM() {
  if (state.scheduleMonth && /^\d{4}-\d{2}$/.test(state.scheduleMonth)) return state.scheduleMonth;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function stepScheduleMonth(delta) {
  const [y, m] = currentScheduleYM().split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
function scheduleCacheKey(state, ym) {
  const useCoords = state.useCoords && state.lat != null && state.lng != null;
  return useCoords
    ? `v3|coords|${state.lat}|${state.lng}|${state.method}|${ym}`
    : `v3|city|${state.city}|${state.country}|${state.method}|${ym}`;
}

// Notable Hijri days — keyed as "hMonthNumber|hDayNumber"
const HIJRI_EVENTS = {
  "1|1": "Islamic New Year",
  "1|10": "Day of Ashura",
  "3|12": "Mawlid an-Nabi",
  "7|27": "Isra & Mi'raj",
  "8|15": "Mid-Sha'ban",
  "9|1": "1st of Ramadan",
  "9|27": "Laylat al-Qadr (likely)",
  "10|1": "Eid al-Fitr",
  "12|9": "Day of Arafah",
  "12|10": "Eid al-Adha",
};
function hijriEventName(hMonthNum, hDay) {
  return HIJRI_EVENTS[`${Number(hMonthNum)}|${Number(hDay)}`] || "";
}

let _scheduleData = null;     // { ym, key, days: [{g, h, timings}], loading, error }
let _scheduleLoadingKey = null;

const HIJRI_MONTHS_AR = ["مُحَرَّم", "صَفَر", "رَبيع الأوّل", "رَبيع الثاني", "جُمادى الأولى", "جُمادى الآخرة", "رَجَب", "شَعْبان", "رَمَضان", "شَوّال", "ذوالقعدة", "ذوالحجة"];
function offlineMonth(ym, place) {
  const [y, m] = ym.split("-").map(Number);
  return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
    const date = new Date(y, m - 1, i + 1), hj = ZakkirTimes.hijri(ZakkirTimes.localDay(date), state.hijriAdjust || 0);
    const { Sunrise, ...timings } = ZakkirTimes.timings(place, state.method, state.asrFactor || 1, date);
    return {
      g: String(i + 1).padStart(2, "0"), weekday: date.toLocaleDateString("en", { weekday: "long" }), h: `${hj.d} ${hj.name}`,
      hDay: String(hj.d).padStart(2, "0"), hMonth: hj.name, hMonthAr: HIJRI_MONTHS_AR[hj.m - 1], hMonthNum: hj.m, hYear: String(hj.y), timings,
    };
  });
}

async function fetchMonth(ym) {
  const key = scheduleCacheKey(state, ym);
  const place = ZakkirTimes.place(state);
  if (place) {
    _scheduleData = { ym, key, days: offlineMonth(ym, place), error: null, loading: false };
    if (state.view === "schedule") Promise.resolve().then(() => { if (state.view === "schedule") patchSchedule(); });
    return;
  }
  const cached = state.scheduleCache?.[key];
  const fresh = cached && (Date.now() - (cached.fetchedAt || 0) < 24 * 3600 * 1000);
  if (cached) {
    _scheduleData = { ym, key, days: cached.days, error: null, loading: !fresh };
  } else {
    _scheduleData = { ym, key, days: null, error: null, loading: true };
  }
  // Always reflect the new _scheduleData in the DOM on the next tick, so
  // a cache hit (fresh or stale) doesn't leave a stale "Loading…" body
  // when fetchMonth is called after the initial render.
  if (state.view === "schedule") {
    Promise.resolve().then(() => { if (state.view === "schedule") patchSchedule(); });
  }
  if (fresh) return;
  if (_scheduleLoadingKey === key) return;
  _scheduleLoadingKey = key;
  try {
    const [y, m] = ym.split("-").map(Number);
    const useCoords = state.useCoords && state.lat != null && state.lng != null;
    const url = useCoords
      ? `https://api.aladhan.com/v1/calendar/${y}/${m}?latitude=${state.lat}&longitude=${state.lng}&method=${state.method}`
      : `https://api.aladhan.com/v1/calendarByCity/${y}/${m}?city=${encodeURIComponent(state.city)}&country=${encodeURIComponent(state.country)}&method=${state.method}`;
    const r = await fetch(url);
    const j = await r.json();
    if (!Array.isArray(j?.data)) throw new Error("bad response");
    const days = j.data.map((d) => {
      const hj = d.date?.hijri;
      return {
        g: d.date?.gregorian?.day || "",
        weekday: d.date?.gregorian?.weekday?.en || "",
        h: hj ? `${hj.day} ${hj.month.en}` : "",
        hDay: hj?.day || "",
        hMonth: hj?.month?.en || "",
        hMonthAr: hj?.month?.ar || "",
        hMonthNum: hj?.month?.number || null,
        hYear: hj?.year || "",
        timings: {
          Fajr: cleanTime(d.timings.Fajr),
          Dhuhr: cleanTime(d.timings.Dhuhr),
          Asr: cleanTime(d.timings.Asr),
          Maghrib: cleanTime(d.timings.Maghrib),
          Isha: cleanTime(d.timings.Isha),
        },
      };
    });
    const entry = { days, fetchedAt: Date.now() };
    state.scheduleCache = { ...(state.scheduleCache || {}), [key]: entry };
    storage.set({ scheduleCache: state.scheduleCache });
    _scheduleData = { ym, key, days, error: null, loading: false };
  } catch (e) {
    if (_scheduleData) _scheduleData.error = "Failed to load schedule. Check your connection.";
    if (_scheduleData) _scheduleData.loading = false;
    if (!_scheduleData?.days) _scheduleData = { ym, key, days: null, error: "Failed to load schedule.", loading: false };
  } finally {
    _scheduleLoadingKey = null;
    if (state.view === "schedule") patchSchedule();
  }
}

function scheduleHeaderHTML() {
  const ym = currentScheduleYM();
  const [y, m] = ym.split("-").map(Number);
  const monthName = MONTH_NAMES[m - 1];
  // Hijri label: derive a range from first/last day so month transitions are visible.
  let hijriLabel = "";
  const days = _scheduleData?.days || [];
  if (days.length) {
    const first = days[0];
    const last = days[days.length - 1];
    if (first?.hMonth && last?.hMonth) {
      if (first.hMonth === last.hMonth && first.hYear === last.hYear) {
        hijriLabel = `${first.hMonth} ${first.hYear} AH`;
      } else {
        const yA = first.hYear, yB = last.hYear;
        hijriLabel = yA === yB
          ? `${first.hMonth} → ${last.hMonth} ${yB} AH`
          : `${first.hMonth} ${yA} → ${last.hMonth} ${yB} AH`;
      }
    }
  }
  const mode = state.scheduleDateMode === "h" ? "h" : "g";
  return `
    <div class="sched-head">
      <button class="icon-btn" id="schedPrev" title="Previous month">${icon.prev}</button>
      <div class="sched-title">
        <div class="sched-month">${monthName} ${y}</div>
        ${hijriLabel ? `<div class="sched-hijri">${hijriLabel}</div>` : ""}
      </div>
      <button class="icon-btn" id="schedNext" title="Next month">${icon.next}</button>
    </div>
    <div class="sched-mode" role="tablist">
      <button class="sched-mode-btn ${mode === "g" ? "active" : ""}" data-mode="g" role="tab">Gregorian</button>
      <button class="sched-mode-btn ${mode === "h" ? "active" : ""}" data-mode="h" role="tab">Hijri</button>
    </div>`;
}

function scheduleBodyHTML() {
  if (_scheduleData?.error && !_scheduleData?.days) {
    return `<div class="sched-msg">${_scheduleData.error} <button class="loc-btn" id="schedRetry">Retry</button></div>`;
  }
  if (!_scheduleData?.days) {
    return `<div class="sched-msg">Loading schedule…</div>`;
  }
  const mode = state.scheduleDateMode === "h" ? "h" : "g";
  const ym = currentScheduleYM();
  const today = new Date();
  const todayYM = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const todayDay = today.getDate();
  const isCurrentMonth = ym === todayYM;
  let prevHMonth = null;
  const rows = _scheduleData.days.map((d) => {
    const isToday = isCurrentMonth && parseInt(d.g, 10) === todayDay;
    const rollover = prevHMonth !== null && d.hMonth && d.hMonth !== prevHMonth;
    prevHMonth = d.hMonth || prevHMonth;
    const evt = hijriEventName(d.hMonthNum, d.hDay);
    const wd = (d.weekday || "").toLowerCase();
    const isSunnahFast = state.sunnahFastHighlight && (wd === "monday" || wd === "thursday");
    const fastTitle = wd === "monday" ? "Sunnah fast: Monday" : "Sunnah fast: Thursday";
    const classes = [
      isToday ? "today" : "",
      rollover ? "hijri-rollover" : "",
      evt ? "hijri-event" : "",
      isSunnahFast ? "sunnah-fast" : "",
    ].filter(Boolean).join(" ");
    const evtBadge = evt ? `<span class="sched-event" title="${evt}">★</span>` : "";
    const fastBadge = isSunnahFast ? `<span class="sched-fast" title="${fastTitle}">صوم</span>` : "";
    let dateCell;
    if (mode === "h") {
      const hijriMain = d.hDay
        ? (rollover
            ? `<b>${d.hDay}</b><span class="wd">${d.hMonth} ${d.hYear}</span>`
            : `<b>${d.hDay}</b><span class="wd">${(d.hMonth || "").slice(0, 8)}</span>`)
        : "";
      dateCell = `<td class="d h-primary">${hijriMain}${evtBadge}${fastBadge}</td>`;
    } else {
      dateCell = `<td class="d"><b>${d.g}</b><span class="wd">${(d.weekday || "").slice(0, 3)}</span>${evtBadge}${fastBadge}</td>`;
    }
    return `<tr class="${classes}">
      ${dateCell}
      <td>${fmt12(d.timings.Fajr)}</td>
      <td>${fmt12(d.timings.Dhuhr)}</td>
      <td>${fmt12(d.timings.Asr)}</td>
      <td>${fmt12(d.timings.Maghrib)}</td>
      <td>${fmt12(d.timings.Isha)}</td>
    </tr>`;
  }).join("");
  const dateHeader = mode === "h" ? "Hijri" : "Date";
  return `
    <div class="sched-table-wrap">
      <table class="sched-table">
        <thead><tr><th>${dateHeader}</th><th>Fajr</th><th>Dhuhr</th><th>Asr</th><th>Maghrib</th><th>Isha</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    ${_scheduleData.loading ? `<div class="sched-msg subtle">Updating…</div>` : ""}`;
}

function scheduleFooterHTML() {
  const useCoords = state.useCoords && state.lat != null && state.lng != null;
  const where = useCoords
    ? (state.locationName || `${Number(state.lat).toFixed(2)}, ${Number(state.lng).toFixed(2)}`)
    : `${state.city}, ${state.country}`;
  const methodName = (METHODS.find(([v]) => v === state.method) || [, `Method ${state.method}`])[1];
  return `
    <div class="sched-foot">
      <span>${where} · ${methodName}</span>
      <button class="sched-csv" id="schedCsv" title="Download CSV">Export CSV</button>
    </div>`;
}

function renderSchedule() {
  return `
    <div class="app">
      <div class="settings-head">
        <button class="icon-btn" data-go="home">${icon.back}</button>
        <h1>Schedule</h1>
        <span style="width:30px"></span>
      </div>
      <div id="schedHead">${scheduleHeaderHTML()}</div>
      <div id="schedBody">${scheduleBodyHTML()}</div>
      <div id="schedFoot">${scheduleFooterHTML()}</div>
    </div>
  `;
}

function patchSchedule() {
  const head = $("#schedHead"); if (head) setHTML(head, scheduleHeaderHTML());
  const body = $("#schedBody"); if (body) setHTML(body, scheduleBodyHTML());
  const foot = $("#schedFoot"); if (foot) setHTML(foot, scheduleFooterHTML());
  wireSchedule();
}

function downloadScheduleCsv() {
  if (!_scheduleData?.days) return;
  const ym = currentScheduleYM();
  const header = ["Gregorian", "Weekday", "Hijri", "Hijri Month", "Hijri Year", "Event", "Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const rows = _scheduleData.days.map((d) => [
    `${ym}-${String(d.g).padStart(2, "0")}`,
    d.weekday || "",
    d.hDay || "",
    d.hMonth || "",
    d.hYear || "",
    hijriEventName(d.hMonthNum, d.hDay),
    d.timings.Fajr, d.timings.Dhuhr, d.timings.Asr, d.timings.Maghrib, d.timings.Isha,
  ]);
  const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `zakkir-schedule-${ym}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function wireSchedule() {
  const prev = $("#schedPrev");
  if (prev) prev.addEventListener("click", () => {
    state.scheduleMonth = stepScheduleMonth(-1);
    storage.set({ scheduleMonth: state.scheduleMonth });
    fetchMonth(state.scheduleMonth);
    patchSchedule();
  });
  const next = $("#schedNext");
  if (next) next.addEventListener("click", () => {
    state.scheduleMonth = stepScheduleMonth(1);
    storage.set({ scheduleMonth: state.scheduleMonth });
    fetchMonth(state.scheduleMonth);
    patchSchedule();
  });
  const retry = $("#schedRetry");
  if (retry) retry.addEventListener("click", () => { fetchMonth(currentScheduleYM()); patchSchedule(); });
  const csv = $("#schedCsv");
  if (csv) csv.addEventListener("click", downloadScheduleCsv);
  document.querySelectorAll(".sched-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-mode") === "h" ? "h" : "g";
      if (state.scheduleDateMode === mode) return;
      state.scheduleDateMode = mode;
      storage.set({ scheduleDateMode: mode });
      patchSchedule();
    });
  });
}

function themeCardsHTML(themes) {
  return themes.map(([id, label]) => `
    <button class="theme-card ${state.theme === id ? "active" : ""}" data-theme="${id}">
      <div class="sw" data-theme-sw="${id}"></div><span class="theme-name">${label}</span>
    </button>`).join("");
}

const LOOKS = [["daylight", "Daylight"], ["flood", "Flood"], ["line", "Line"], ["grove", "Grove"], ["classic", "Classic"]];
function lookCardHTML() {
  return `<div class="settings-card"><div class="settings-card-title">Look</div><div class="look-grid">${LOOKS.map(([id, label]) => `<button type="button" class="look-card" data-look="${id}" aria-pressed="${id === "classic"}"><i></i><span>${label}</span></button>`).join("")}</div><p class="look-note">Your settings and progress stay the same. Come back to Classic any time from Settings, under Look.</p></div>`;
}

function settingsSectionHTML(id, title, description, body) {
  return `<section class="settings-section" data-settings-panel="${id}">
    <div class="settings-section-intro"><div class="sec">${title}</div><p>${description}</p></div>
    ${body}
  </section>`;
}

function prayerMinute(map, prayer, fallback) {
  return Math.min(60, Math.max(1, Number(map?.[prayer]) || fallback));
}

function prayerTimingHTML(prayer, disabled) {
  const before = prayerMinute(state.reminderMinutesByPrayer, prayer, state.reminderMinutes);
  const after = prayerMinute(state.iqamaMinutesByPrayer, prayer, state.iqamaMinutes);
  const on = reminderPrayerEnabled(prayer);
  return `<div class="prayer-timing-row ${on ? "on" : ""}" data-prayer-timing="${prayer}"><label class="prayer-check"><input type="checkbox" data-rp="${prayer}" ${on ? "checked" : ""} ${disabled ? "disabled" : ""}/><strong>${prayer}</strong></label><label class="minute-group"><span>Before</span><span class="minute-field"><input type="number" inputmode="numeric" min="1" max="60" step="1" value="${before}" data-prayer-minutes="before" aria-label="Minutes before ${prayer}" ${disabled ? "disabled" : ""}/><small>min</small></span></label><label class="minute-group"><span>After</span><span class="minute-field"><input type="number" inputmode="numeric" min="1" max="60" step="1" value="${after}" data-prayer-minutes="after" aria-label="Minutes after ${prayer}" ${disabled ? "disabled" : ""}/><small>min</small></span></label></div>`;
}

function notificationSummary() {
  if (!state.notificationsEnabled) return "Prayer notifications are paused. Your choices are saved.";
  const prayers = PRAYER_ORDER.filter(reminderPrayerEnabled);
  if (!prayers.length) return "Choose at least one prayer to start receiving reminders.";
  const prayerText = prayers.length === PRAYER_ORDER.length ? "all five prayers" : prayers.join(", ");
  const config = notificationScheduler.normalizeSettings(state);
  const events = [];
  if (config.remindersEnabled) events.push("before athan");
  if (config.prayerAlertEnabled) events.push("at athan");
  if (config.iqamaEnabled) events.push("after athan");
  if (!events.length) return "Choose when you want to be notified.";
  return `You will be notified ${events.join(", ")} for ${prayerText}.`;
}

function syncNotificationUI() {
  const enabled = state.notificationsEnabled;
  const config = document.querySelector(".notification-config");
  config?.classList.toggle("is-paused", !enabled);
  const master = $("#notificationsEnabled");
  if (master) master.checked = enabled;
  const reminders = $("#remindersEnabled");
  if (reminders) { reminders.checked = !!state.remindersEnabled; reminders.disabled = !enabled; }
  const athan = $("#prayerAlertEnabled");
  if (athan) { athan.checked = !!state.prayerAlertEnabled; athan.disabled = !enabled; }
  const iqama = $("#iqamaEnabled");
  if (iqama) { iqama.checked = !!state.iqamaEnabled; iqama.disabled = !enabled; }
  const azkarReminder = $("#azkarReminderEnabled");
  if (azkarReminder) azkarReminder.disabled = !enabled;
  document.querySelectorAll("[data-rp]").forEach((input) => {
    const active = reminderPrayerEnabled(input.dataset.rp);
    input.checked = active;
    input.disabled = !enabled;
    input.closest("[data-prayer-timing]")?.classList.toggle("on", active);
  });
  document.querySelectorAll("[data-prayer-minutes]").forEach((input) => { input.disabled = !enabled; });
  const summary = document.querySelector(".notification-confirmation p");
  if (summary) summary.textContent = notificationSummary();
  document.querySelector(".notification-confirmation")?.classList.toggle("paused", !enabled);
}

function setNotificationStatus(text, cls) {
  const el = $("#notificationStatus");
  if (!el) return;
  el.textContent = text;
  el.className = "notification-status" + (cls ? " " + cls : "");
}

function refreshNotificationStatus() {
  if (!$("#notificationStatus")) return;
  const api = globalThis.chrome;
  if (!api?.runtime) { setNotificationStatus("This build does not run inside a browser extension."); return; }
  setNotificationStatus("Checking…");
  try {
    api.runtime.sendMessage({ type: "status" }, (resp) => {
      if (api.runtime.lastError || !resp) {
        setNotificationStatus("Background is not responding. Reload the extension and try again.", "err");
        return;
      }
      const parts = [];
      parts.push("Firefox notification API ready");
      parts.push(resp.lastTick ? "background ticked " + new Date(resp.lastTick).toLocaleTimeString() : "background has not ticked yet");
      if (resp.hasPrayers && resp.next) parts.push("next: " + resp.next.label + " " + resp.next.time);
      else if (resp.hasPrayers) parts.push("no upcoming reminders for your selection");
      else parts.push("prayer times not loaded yet");
      setNotificationStatus(parts.join(" · "), resp.hasPrayers ? "ok" : "");
    });
  } catch (_) { setNotificationStatus("Could not reach the background script.", "err"); }
}

const SOUNDS = [
  ["adhan-1", "Adhan 1"],
  ["adhan-2", "Adhan 2"],
  ["chime", "Chime"],
  ["bell", "Bell"],
  ["soft-ping", "Soft Ping"],
  ["silent", "Silent"],
];

let activeAudio = null;
function playSound(soundId, onEndCb) {
  if (activeAudio) {
    try { activeAudio.pause(); activeAudio.currentTime = 0; } catch (e) {}
    activeAudio = null;
  }
  if (soundId === "silent") { if (onEndCb) onEndCb(); return; }
  const base = globalThis.chrome?.runtime?.getURL ? chrome.runtime.getURL("") : "";
  const src = base + `sounds/${soundId}.mp3`;
  try {
    activeAudio = new Audio(src);
    if (onEndCb) {
      activeAudio.addEventListener("ended", onEndCb);
      activeAudio.addEventListener("pause", onEndCb);
    }
    const promise = activeAudio.play();
    if (promise !== undefined) promise.catch(() => { if (onEndCb) onEndCb(); });
  } catch (e) {
    if (onEndCb) onEndCb();
  }
}

const SETTINGS_SECTIONS = ["general", "notifications", "reading", "appearance", "window"];
const SETTINGS_NAV = [["general", "General"], ["notifications", "Notifications"], ["reading", "Reading"], ["appearance", "Appearance"], ["window", "Window"]];
const SETTINGS_META = {
  general: ["General", "Set your prayer location and schedule preferences."],
  notifications: ["Notifications", "Choose when Zakkir should remind you."],
  reading: ["Reading", "Tune Arabic text for comfortable daily reading."],
  appearance: ["Appearance", "Choose the visual atmosphere and accent color."],
  window: ["Window", "Adjust the popup to fit the way you use it."],
};

function settingsBodyHTML(id) {
  if (id === "general") return `
    <div id="locRegion">${locationCardHTML()}</div>
    <details class="loc-adv" ${state.locationAdvancedOpen ? "open" : ""}>
      <summary>Advanced (manual coordinates)</summary>
      <div class="row"><label>Latitude</label><input class="input" id="lat" type="number" step="0.0001" placeholder="e.g. 30.0444" value="${state.lat ?? ""}" /></div>
      <div class="row"><label>Longitude</label><input class="input" id="lng" type="number" step="0.0001" placeholder="e.g. 31.2357" value="${state.lng ?? ""}" /></div>
    </details>
    <div class="settings-card"><div class="row"><label>Calculation method</label>${dropdownHTML("method", state.method, METHODS.map(([v, n]) => ({ v, l: n })))}</div>
      <div class="row"><label>Highlight Mon/Thu (Sunnah fasting)</label><label class="switch"><input type="checkbox" id="sunnahFastHighlight" ${state.sunnahFastHighlight ? "checked" : ""}/><span></span></label></div></div>`;
  if (id === "notifications") {
    const notificationsOff = !state.notificationsEnabled;
    return `
    <div class="notification-master settings-card"><div><strong>Prayer notifications</strong><span>Receive timely reminders around each prayer.</span></div><label class="switch" aria-label="Prayer notifications"><input type="checkbox" id="notificationsEnabled" ${state.notificationsEnabled ? "checked" : ""}/><span></span></label></div>
    <div class="notification-config ${notificationsOff ? "is-paused" : ""}" aria-disabled="${notificationsOff}">
      <div class="notification-block settings-card"><div class="notification-block-head"><div><span class="notification-kicker">When to notify</span><strong>Prayer reminders</strong></div></div>
        <div class="athan-line"><div class="athan-copy"><strong>Before athan</strong><span>Prepare for the prayer ahead of time.</span></div><label class="switch" aria-label="Notify before athan"><input type="checkbox" id="remindersEnabled" ${state.remindersEnabled ? "checked" : ""} ${notificationsOff ? "disabled" : ""}/><span></span></label></div>
        <div class="athan-line"><div class="athan-copy"><strong>At athan</strong><span>Notify when the exact prayer time begins.</span></div><label class="switch" aria-label="Notify at athan"><input type="checkbox" id="prayerAlertEnabled" ${state.prayerAlertEnabled ? "checked" : ""} ${notificationsOff ? "disabled" : ""}/><span></span></label></div>
        <div class="athan-line"><div class="athan-copy"><strong>After athan</strong><span>Remind me when it is time for iqama.</span></div><label class="switch" aria-label="Notify for iqama"><input type="checkbox" id="iqamaEnabled" ${state.iqamaEnabled ? "checked" : ""} ${notificationsOff ? "disabled" : ""}/><span></span></label></div>
        <div class="prayer-timing-list">${PRAYER_ORDER.map((p) => prayerTimingHTML(p, notificationsOff)).join("")}</div>
      </div>
      <div class="notification-block settings-card azkar-reminder-block"><div class="athan-line"><div class="athan-copy"><strong>Morning and evening azkar</strong><span>A gentle nudge after Fajr and Asr. Skipped on days you have already finished them.</span></div><label class="switch" aria-label="Remind me of morning and evening azkar"><input type="checkbox" id="azkarReminderEnabled" ${state.azkarReminderEnabled ? "checked" : ""} ${notificationsOff ? "disabled" : ""}/><span></span></label></div></div>
      <div class="settings-card"><div class="settings-card-title">Reminder sound</div><div class="sound-grid">${SOUNDS.map(([id, label]) => `<label class="sound-option ${state.reminderSound === id ? "active" : ""}" data-sound="${id}"><input type="radio" name="reminderSound" value="${id}" ${state.reminderSound === id ? "checked" : ""} style="display:none">${label}</label>`).join("")}</div><div class="sound-actions"><button class="loc-btn" id="testSoundBtn">Test Sound</button></div></div>
    </div>
    <div class="notification-confirmation ${state.notificationsEnabled ? "" : "paused"}"><span class="confirmation-dot"></span><p>${notificationSummary()}</p></div>`;
  }
  if (id === "reading") return `<div class="settings-card"><div class="font-grid">${Object.keys(FONT_MAP).map((f) => `<button class="pill ${state.font === f ? "active" : ""}" data-font="${f}" aria-label="${f}"><span class="font-sample">أبجد</span><span>${f}</span></button>`).join("")}</div><div class="row"><label>Arabic size</label><input type="range" min="0.7" max="2" step="0.05" value="${state.arSize}" id="arSize"/><span>${state.arSize.toFixed(2)}×</span></div><div class="preview">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div></div><div class="settings-card"><div class="settings-card-title">Keyboard shortcuts</div><dl class="kbd-list">${[["Space", "Count"], ["→ / ←", "Next / previous dhikr"], ["C", "Choose azkar"], ["R", "Reset count"], ["S", "Settings"], ["M", "Monthly schedule"], ["Esc", "Back to home"]].map(([k, d]) => `<div><dt><kbd>${k}</kbd></dt><dd>${d}</dd></div>`).join("")}</dl></div>`;
  if (id === "appearance") return `${lookCardHTML()}<div class="settings-card"><div class="settings-card-title">Theme</div><div class="theme-grid">${themeCardsHTML(THEMES)}</div><div class="theme-follow"><div><strong>Match system light/dark</strong><span>Each theme has a light or dark partner. Zakkir switches between them with your system.</span></div><label class="switch" aria-label="Match system light or dark mode"><input type="checkbox" id="followSystemTheme" ${state.followSystemTheme ? "checked" : ""}/><span></span></label></div></div><div class="settings-card"><div class="settings-card-title">Accent color</div><div class="palette-grid">${Object.entries(PALETTES).map(([id, p]) => `<button class="palette-chip ${state.palette === id ? "active" : ""}" data-palette="${id}" title="${p.name}" aria-label="${p.name}" style="background:${p.a || "transparent"};${!p.a ? "background:repeating-linear-gradient(45deg,var(--surface-2) 0 4px,var(--line) 4px 8px);" : ""}"></button>`).join("")}</div></div>`;
  if (id === "window") return `<div class="settings-card"><div class="row"><label>UI zoom</label><div class="zoom-row"><button class="zoom-btn" data-zoom="-0.1">−</button><span class="zoom-val">${Math.round(state.zoom * 100)}%</span><button class="zoom-btn" data-zoom="0.1">+</button></div></div><div class="row"><label>Width</label><input type="range" min="320" max="780" step="10" value="${state.popupW}" id="popupW"/><span>${state.popupW}px</span></div><div class="row"><label>Height</label><input type="range" min="420" max="600" step="10" value="${state.popupH}" id="popupH"/><span>${state.popupH}px</span></div></div><div class="settings-card badge-setting"><div><strong>Toolbar countdown</strong><span>Show time until the next prayer on the extension icon.</span></div><label class="switch"><input type="checkbox" id="badgeEnabled" ${state.badgeEnabled ? "checked" : ""}/><span></span></label></div>`;
  return "";
}
function buildSettingsSection(id) {
  const [title, description] = SETTINGS_META[id];
  return settingsSectionHTML(id, title, description, settingsBodyHTML(id));
}
function renderSettings() {
  const active = SETTINGS_SECTIONS.includes(state.settingsSection) ? state.settingsSection : "general";
  return `<div class="app settings-view"><div class="settings-head"><button class="icon-btn" data-go="home">${icon.back}</button><h1>Settings</h1><span style="width:30px"></span></div><nav class="settings-nav" aria-label="Settings sections">${SETTINGS_NAV.map(([id, label]) => `<button type="button" class="settings-nav-btn ${active === id ? "active" : ""}" data-settings-section="${id}">${label}</button>`).join("")}</nav>${buildSettingsSection(active)}</div>`;
}
function htmlToNode(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return doc.body.firstElementChild;
}
function renderSettingsSectionInPlace() {
  const old = document.querySelector(".settings-section");
  if (!old || state.view !== "settings") { render(); return; }
  const active = SETTINGS_SECTIONS.includes(state.settingsSection) ? state.settingsSection : "general";
  old.replaceWith(htmlToNode(buildSettingsSection(active)));
  document.querySelectorAll("[data-settings-section]").forEach((b) => b.classList.toggle("active", b.dataset.settingsSection === active));
  wireSettings();
}

// ---------- render & wire ----------
function contrastInk(hex) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substr(0, 2), 16);
  const g = parseInt(h.substr(2, 2), 16);
  const b = parseInt(h.substr(4, 2), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#0b0f1a" : "#ffffff";
}

function applyVars() {
  const validThemes = THEMES.map(([id]) => id);
  for (const id of validThemes) {
    document.body.classList.remove("theme-" + id);
    if (THEME_BASES[id]) document.body.classList.remove("theme-" + THEME_BASES[id]);
  }
  const wanted = effectiveTheme();
  const theme = validThemes.includes(wanted) ? wanted : DEFAULTS.theme;
  document.body.classList.add("theme-" + theme);
  if (THEME_BASES[theme]) document.body.classList.add("theme-" + THEME_BASES[theme]);
  const font = FONT_MAP[state.font] ? state.font : "Scheherazade";
  document.body.style.setProperty("--ar-font", FONT_MAP[font]);
  document.body.style.setProperty("--ar-size", state.arSize);
  document.body.style.setProperty("--zoom", state.zoom);
  document.body.style.setProperty("--popup-w", state.popupW + "px");
  document.body.style.setProperty("--popup-h", state.popupH + "px");
  document.body.classList.toggle("pinned", IS_PINNED);

  // Palette: single accent color, no gradient
  document.body.style.removeProperty("--accent");
  document.body.style.removeProperty("--accent-ink");
  const p = PALETTES[state.palette];
  if (p && p.a) {
    document.body.style.setProperty("--accent", p.a);
    document.body.style.setProperty("--accent-ink", contrastInk(p.a));
  }
}


function setHTML(el, html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  el.textContent = "";
  while (doc.body.firstChild) el.appendChild(doc.body.firstChild);
}

function render() {
  applyVars();
  const app = $("#app");
  const html = state.view === "settings" ? renderSettings()
    : state.view === "schedule" ? renderSchedule()
    : renderHome();
  setHTML(app, html);
  wire();
}

function patchCount(count, target) {
  const contextCounter = document.querySelector("#azkarTap .azkar-current-count");
  if (contextCounter) {
    const cur = contextCounter.querySelector(".azkar-count-cur");
    if (cur) cur.textContent = count;
    const total = contextCounter.querySelector(".azkar-count-total");
    if (total) total.textContent = target;
  }
  const bar = document.querySelector("#azkarTap .azkar-current-progress > div");
  if (bar) bar.style.transform = `scaleX(${Math.min(1, count / target)})`;
  const list = currentDhikrList();
  const overallProgress = document.querySelector("#azkarTap .azkar-overall-track");
  if (overallProgress) overallProgress.setAttribute("aria-valuenow", String(list.length ? state.azkarIndex + 1 : 0));
  const overallBar = document.querySelector("#azkarTap .azkar-overall-track > div");
  if (overallBar) overallBar.style.transform = `scaleX(${list.length ? Math.min(1, (state.azkarIndex + 1) / list.length) : 0})`;
}

function patchAzkarCard() {
  const el = $("#azkarTap");
  if (el) {
    const list = currentDhikrList();
    const z = list[state.azkarIndex] || { content: "--", count: "1", description: "" };
    const target = parseInt(z.count, 10) || 1;
    const bodyWrapper = el.querySelector(".azkar-body-wrapper");

    if (bodyWrapper) {
      const reading = splitOpeningFormula(z.content);
      const morning = state.category === MORNING_CAT;
      const contextCopy = el.querySelector(".azkar-context-copy strong");
      if (contextCopy) contextCopy.textContent = state.category;
      const catBtn = el.querySelector(".azkar-cat-btn");
      const doneMark = catBtn?.querySelector(".azkar-cat-done");
      if (catBtn && categoryDoneToday(state.category) && !doneMark) {
        catBtn.querySelector(".azkar-cat-chev")?.insertAdjacentHTML("beforebegin", `<span class="azkar-cat-done" title="Completed today">${icon.check}</span>`);
      } else if (doneMark && !categoryDoneToday(state.category)) doneMark.remove();
      const context = el.querySelector(".azkar-context");
      if (context) {
        context.classList.toggle("is-morning", morning);
        context.classList.toggle("is-evening", !morning);
      }

      bodyWrapper.innerHTML = `
        ${reading.preamble ? `<div class="dhikr-preamble dhikr-preamble-${reading.preambleKind}" lang="ar">${reading.preamble}</div>` : ""}
        <div class="dhikr" lang="ar">${reading.body}</div>
        ${z.description ? `<div class="desc">${z.description}</div>` : ""}`;

      patchCount(state.azkarCount, target);
    } else {
      setHTML(el, azkarCardHTML());
    }
  }
}

function patchPrayerCard() {
  const el = $("#prayerRegion");
  if (!el) return;
  const np = nextPrayer();
  const nextName = np ? np.name : (lastErr ? "Unavailable" : "Loading…");
  const currentName = el.querySelector(".next-name")?.textContent.trim();
  if (!currentName || currentName !== nextName) {
    setHTML(el, prayerCardHTML());
    el.classList.toggle("is-collapsed", state.prayerCollapsed);
    wirePrayerClicks();
    wirePrayerCollapse();
    return;
  }
  if (np) {
    const compact = el.querySelector(".prayer-collapsed-countdown");
    if (compact) compact.textContent = `${np.h}h ${String(np.m).padStart(2, "0")}m`;
    const hours = el.querySelector(".next-countdown strong:first-child");
    const minutes = el.querySelector(".next-countdown strong:last-child");
    if (hours) hours.innerHTML = `${np.h}<small>h</small>`;
    if (minutes) minutes.innerHTML = `${String(np.m).padStart(2, "0")}<small>m</small>`;
    const progress = el.querySelector(".prayer-progress > div");
    if (progress) progress.style.width = `${np.pct}%`;
  }
}

function wirePrayerClicks() {
  document.querySelectorAll("[data-prayer]").forEach((b) =>
    b.addEventListener("click", () => {
      const name = b.dataset.prayer;
      focusedPrayer = focusedPrayer === name ? null : name;
      patchPrayerCard();
    })
  );
  const fx = $("#focusClose");
  if (fx) fx.addEventListener("click", (e) => {
    e.stopPropagation();
    focusedPrayer = null;
    patchPrayerCard();
  });
}

// Settings in-place helpers
function patchSettingsActive(attr, value) {
  document.querySelectorAll(`[${attr}]`).forEach((b) => {
    b.classList.toggle("active", b.getAttribute(attr) === String(value));
  });
}
function patchSliderLabel(inputId, text) {
  const inp = $("#" + inputId);
  const span = inp && inp.parentElement && inp.parentElement.querySelector("span");
  if (span) span.textContent = text;
}
function patchZoomLabel() {
  const v = document.querySelector(".zoom-val");
  if (v) v.textContent = Math.round(state.zoom * 100) + "%";
}
function syncNotificationDependencies() {
  const notificationsEnabled = $("#notificationsEnabled")?.checked ?? state.notificationsEnabled;
  const reminder = $("#remindersEnabled");
  const reminderMinutes = $("#reminderMinutes");
  if (reminderMinutes) {
    reminderMinutes.disabled = !notificationsEnabled || !reminder?.checked;
    reminderMinutes.closest(".row")?.classList.toggle("is-disabled", reminderMinutes.disabled);
  }
  const iqama = $("#iqamaEnabled");
  const iqamaMinutes = $("#iqamaMinutes");
  if (iqamaMinutes) {
    iqamaMinutes.disabled = !notificationsEnabled || !iqama?.checked;
    iqamaMinutes.closest(".row")?.classList.toggle("is-disabled", iqamaMinutes.disabled);
  }
}

const VAR_ONLY_KEYS = new Set(["font", "arSize", "theme", "followSystemTheme", "palette", "zoom", "popupW", "popupH"]);
const AZKAR_ONLY_KEYS = new Set(["azkarIndex", "azkarCount", "category"]);

function update(patch, persist = true) {
  state = { ...state, ...patch };
  if (persist) {
    const save = {};
    for (const k of Object.keys(patch)) save[k] = state[k];
    storage.set(save);
  }
  const keys = Object.keys(patch);
  // CSS-vars-only changes never need a DOM rerender, in either view.
  if (keys.length && keys.every((k) => VAR_ONLY_KEYS.has(k))) { applyVars(); return; }
  if (state.view === "settings") { render(); return; }
  if (keys.length && keys.every((k) => AZKAR_ONLY_KEYS.has(k))) { patchAzkarCard(); return; }
  render();
}

function wire() {
  document.querySelectorAll("[data-go]").forEach((b) =>
    b.addEventListener("click", () => update({ view: b.dataset.go }))
  );
  document.querySelectorAll("[data-settings-section]").forEach((b) =>
    b.addEventListener("click", () => {
      state.settingsSection = b.dataset.settingsSection;
      renderSettingsSectionInPlace();
    })
  );
  $("[data-look-see]")?.addEventListener("click", () => update({ lookInvite: false, settingsSection: "appearance", view: "settings" }));
  $("[data-look-dismiss]")?.addEventListener("click", () => update({ lookInvite: false }));

  if (state.view === "schedule") {
    const ym = currentScheduleYM();
    if (!_scheduleData || _scheduleData.ym !== ym) {
      fetchMonth(ym);
    }
    wireSchedule();
  }


  // Home interactions
  wirePrayerCollapse();
  const tap = $("#azkarTap");
  if (tap) tap.addEventListener("click", (e) => {
    if (e.target.closest(".azkar-cat-btn")) return;
    countDhikr();
  });
  if (tap) tap.addEventListener("keydown", (e) => {
    if (e.target !== tap || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    countDhikr();
  });
  const catBtn = $("#catMenuBtn");
  if (catBtn) catBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (document.querySelector(".cat-menu")) closeCatMenu();
    else openCatMenu(catBtn);
  });
  document.querySelectorAll("[data-nav]").forEach((b) =>
    b.addEventListener("click", () => {
      const dir = parseInt(b.dataset.nav, 10);
      navigateAzkar(dir);
    })
  );
  const reset = $("#resetBtn");
  if (reset) reset.addEventListener("click", () => {
    const list = currentDhikrList();
    const z = list[state.azkarIndex];
    const target = z ? (parseInt(z.count, 10) || 1) : 1;
    state.azkarCount = 0;
    storage.set({ azkarCount: 0 });
    patchCount(0, target);
  });
  const pinBtn = $("#pinBtn");
  if (pinBtn) pinBtn.addEventListener("click", () => {
    if (IS_PINNED) { window.close(); return; }
    const base = globalThis.chrome?.runtime?.getURL ? chrome.runtime.getURL("popup.html") : "popup.html";
    const url = base + "?pinned=1";
    const w = Math.round(state.popupW + 16);
    const h = Math.round(state.popupH + 40);
    if (globalThis.chrome?.windows?.create) {
      chrome.windows.create({ url, type: "popup", width: w, height: h, focused: true }, () => window.close());
    } else {
      window.open(url, "zakkir-pinned", `popup=yes,width=${w},height=${h}`);
    }
  });

  if (state.view === "home") wirePrayerClicks();
  if (state.view === "settings") wireSettings();
}

function wireSettings() {
  document.querySelectorAll("[data-look]").forEach((b) => b.addEventListener("click", async () => {
    const look = b.dataset.look;
    if (look === "classic") return;
    try { localStorage.setItem("zakkir-look", look); } catch {}
    await chrome.storage.local.set({ look, lookInvite: false, view: "home" });
    location.replace(chrome.runtime.getURL(ZakkirLooks[look]));
  }));
  wireDropdowns({
    method: async (v) => {
      state.method = parseInt(v, 10);
      storage.set({ method: state.method });
      await loadPrayers(true); render();
    },
  });
  if (state.settingsSection === "general") wireLocation();
  // Track Advanced disclosure open state
  const adv = document.querySelector(".loc-adv");
  if (adv) adv.addEventListener("toggle", () => {
    state.locationAdvancedOpen = adv.open;
    storage.set({ locationAdvancedOpen: adv.open });
  });

  // Settings interactions

  document.querySelectorAll("[data-font]").forEach((b) => {
    b.querySelector(".font-sample")?.style.setProperty("font-family", FONT_MAP[b.dataset.font]);
    b.addEventListener("click", () => {
      update({ font: b.dataset.font });
      patchSettingsActive("data-font", b.dataset.font);
    });
  });
  document.querySelectorAll("[data-theme]").forEach((b) =>
    b.addEventListener("click", () => {
      update({ theme: b.dataset.theme });
      patchSettingsActive("data-theme", b.dataset.theme);
    })
  );
  document.querySelectorAll("[data-palette]").forEach((b) =>
    b.addEventListener("click", () => {
      update({ palette: b.dataset.palette });
      patchSettingsActive("data-palette", b.dataset.palette);
    })
  );

  // paint theme swatches with each theme's accent/bg preview
  const THEME_SW = {
    frutiger:        { bg: "linear-gradient(180deg,#d3e1dc 0 48%,#aabd9b 49%)", a: "#5d8778", style: "frutiger" },
    light:           { bg: "#fafafa", a: "#2563eb" },
    paper:           { bg: "#f7f5ef", a: "#374151" },
    liquidglass:     { bg: "linear-gradient(135deg,#e7ebe6,#cbd2ce 48%,#dfdfd7)", a: "#657d77", style: "liquidglass" },
    dark:            { bg: "#0b0d12", a: "#3b82f6" },
    "midnight-dark": { bg: "linear-gradient(180deg,#0d0f17,#05060b)", a: "#3b82f6" },
    nord:            { bg: "#2e3440", a: "#88c0d0" },
    mocha:           { bg: "#1e1e2e", a: "#cba6f7" },
  };
  document.querySelectorAll("[data-theme-sw]").forEach((el) => {
    const t = THEME_SW[el.dataset.themeSw];
    if (!t) return;
    el.style.cssText = `background:${t.bg};border:1px solid var(--line);position:relative;`;
    el.textContent = "";
    const dot = document.createElement("span");
    dot.className = `sw-scene sw-${t.style || "plain"}`;
    dot.style.setProperty("--sw-accent", t.a);
    el.appendChild(dot);
  });
  const arSize = $("#arSize");
  if (arSize) arSize.addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    update({ arSize: v });
    patchSliderLabel("arSize", v.toFixed(2) + "×");
  });
  document.querySelectorAll("[data-zoom]").forEach((b) =>
    b.addEventListener("click", () => {
      const z = Math.max(0.6, Math.min(2, +(state.zoom + parseFloat(b.dataset.zoom)).toFixed(2)));
      update({ zoom: z });
      patchZoomLabel();
    })
  );
  const w = $("#popupW");
  if (w) w.addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    update({ popupW: v });
    patchSliderLabel("popupW", v + "px");
  });
  const h = $("#popupH");
  if (h) h.addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    update({ popupH: v });
    patchSliderLabel("popupH", v + "px");
  });

  const latI = $("#lat");
  if (latI) latI.addEventListener("change", async (e) => {
    const v = parseFloat(e.target.value);
    state.lat = Number.isFinite(v) ? v : null;
    state.useCoords = state.lat != null && state.lng != null;
    state.locationSource = "manual";
    storage.set({ lat: state.lat, useCoords: state.useCoords, locationSource: "manual", prayerCache: null });
    if (state.useCoords) { await loadPrayers(true); nudgeBackground(); patchLocation(); patchPrayerCard(); }
  });
  const lngI = $("#lng");
  if (lngI) lngI.addEventListener("change", async (e) => {
    const v = parseFloat(e.target.value);
    state.lng = Number.isFinite(v) ? v : null;
    state.useCoords = state.lat != null && state.lng != null;
    state.locationSource = "manual";
    storage.set({ lng: state.lng, useCoords: state.useCoords, locationSource: "manual", prayerCache: null });
    if (state.useCoords) { await loadPrayers(true); nudgeBackground(); patchLocation(); patchPrayerCard(); }
  });

  // --- Settings: reminders ---
  const ne = $("#notificationsEnabled");
  if (ne) ne.addEventListener("change", (e) => {
    state.notificationsEnabled = e.target.checked;
    storage.set({ notificationsEnabled: state.notificationsEnabled, _sentReminders: {} });
    nudgeBackground();
    syncNotificationUI();
    refreshNotificationStatus();
  });
  const re = $("#remindersEnabled");
  if (re) re.addEventListener("change", (e) => {
    state.remindersEnabled = e.target.checked;
    storage.set({ remindersEnabled: state.remindersEnabled, _sentReminders: {} });
    nudgeBackground();
    syncNotificationUI();
  });
  const ae = $("#prayerAlertEnabled");
  if (ae) ae.addEventListener("change", (e) => {
    state.prayerAlertEnabled = e.target.checked;
    storage.set({ prayerAlertEnabled: state.prayerAlertEnabled, _sentReminders: {} });
    nudgeBackground();
    syncNotificationUI();
  });
  const rm = $("#reminderMinutes");
  if (rm) rm.addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    state.reminderMinutes = v;
    const output = document.querySelector('[data-minute-output="reminderMinutes"]');
    if (output) output.textContent = v;
    const summary = document.querySelector(".notification-confirmation p");
    if (summary) summary.textContent = notificationSummary();
  });
  if (rm) rm.addEventListener("change", () => {
    const v = state.reminderMinutes;
    storage.set({ reminderMinutes: v, _sentReminders: {} });
    nudgeBackground();
  });
  const are = $("#azkarReminderEnabled");
  if (are) are.addEventListener("change", (e) => {
    state.azkarReminderEnabled = e.target.checked;
    storage.set({ azkarReminderEnabled: state.azkarReminderEnabled });
    nudgeBackground();
  });
  const ie = $("#iqamaEnabled");
  if (ie) ie.addEventListener("change", (e) => {
    state.iqamaEnabled = e.target.checked;
    storage.set({ iqamaEnabled: state.iqamaEnabled, _sentReminders: {} });
    nudgeBackground();
    syncNotificationUI();
  });
  const im = $("#iqamaMinutes");
  if (im) im.addEventListener("input", (e) => {
    const v = parseInt(e.target.value, 10);
    state.iqamaMinutes = v;
    const output = document.querySelector('[data-minute-output="iqamaMinutes"]');
    if (output) output.textContent = v;
    const summary = document.querySelector(".notification-confirmation p");
    if (summary) summary.textContent = notificationSummary();
  });
  if (im) im.addEventListener("change", () => {
    const v = state.iqamaMinutes;
    storage.set({ iqamaMinutes: v, _sentReminders: {} });
    nudgeBackground();
  });
  document.querySelectorAll("[data-prayer-action]").forEach((button) =>
    button.addEventListener("click", () => {
      const selected = button.dataset.prayerAction === "all";
      state.reminderPrayers = selected ? [...PRAYER_ORDER] : [];
      storage.set({ reminderPrayers: state.reminderPrayers });
      nudgeBackground();
      syncNotificationUI();
    })
  );
  document.querySelectorAll("[data-rp]").forEach((c) =>
    c.addEventListener("change", (e) => {
      const name = e.target.dataset.rp;
      const selected = new Set(Array.isArray(state.reminderPrayers) ? state.reminderPrayers : PRAYER_ORDER.filter(reminderPrayerEnabled));
      if (e.target.checked) selected.add(name); else selected.delete(name);
      state.reminderPrayers = PRAYER_ORDER.filter((prayer) => selected.has(prayer));
      storage.set({ reminderPrayers: state.reminderPrayers });
      nudgeBackground();
      syncNotificationUI();
    })
  );
  document.querySelectorAll("[data-prayer-minutes]").forEach((input) => {
    input.addEventListener("input", () => {
      const minutes = Math.min(60, Math.max(1, parseInt(input.value, 10) || 1));
      const prayer = input.closest("[data-prayer-timing]")?.dataset.prayerTiming;
      if (!prayer) return;
      const key = input.dataset.prayerMinutes === "before" ? "reminderMinutesByPrayer" : "iqamaMinutesByPrayer";
      state[key] = { ...state[key], [prayer]: minutes };
    });
    input.addEventListener("change", () => {
      input.value = String(Math.min(60, Math.max(1, parseInt(input.value, 10) || 1)));
      const key = input.dataset.prayerMinutes === "before" ? "reminderMinutesByPrayer" : "iqamaMinutesByPrayer";
      storage.set({ [key]: state[key], _sentReminders: {} });
      nudgeBackground();
    });
  });
  const fst = $("#followSystemTheme");
  if (fst) fst.addEventListener("change", (e) => update({ followSystemTheme: e.target.checked }));
  const be = $("#badgeEnabled");
  if (be) be.addEventListener("change", (e) => {
    state.badgeEnabled = e.target.checked;
    storage.set({ badgeEnabled: state.badgeEnabled });
    nudgeBackground();
  });
  const sf = $("#sunnahFastHighlight");
  if (sf) sf.addEventListener("change", (e) => {
    state.sunnahFastHighlight = e.target.checked;
    storage.set({ sunnahFastHighlight: state.sunnahFastHighlight });
  });
  document.querySelectorAll("[data-sound]").forEach((lbl) => {
    lbl.addEventListener("click", () => {
      state.reminderSound = lbl.dataset.sound;
      storage.set({ reminderSound: state.reminderSound });
      document.querySelectorAll("[data-sound]").forEach((l) => l.classList.toggle("active", l.dataset.sound === state.reminderSound));
      nudgeBackground();
      if (activeAudio && !activeAudio.paused) {
        playSound(state.reminderSound);
      }
    });
  });
  const testSoundBtn = $("#testSoundBtn");
  if (testSoundBtn) {
    testSoundBtn.addEventListener("click", () => {
      if (activeAudio && !activeAudio.paused) {
        playSound("silent");
        testSoundBtn.textContent = "Test Sound";
      } else {
        testSoundBtn.textContent = "Stop Preview";
        playSound(state.reminderSound || "adhan-1", () => {
          testSoundBtn.textContent = "Test Sound";
        });
      }
    });
  }
}

// ---------- init ----------
(async function init() {
  const data = await storage.get();
  const migratedNotifications = notificationScheduler.migrateSettings(data);
  state = { ...DEFAULTS, ...migratedNotifications };
  storage.set(notificationScheduler.normalizeSettings(state));
  chrome.storage.local.remove(["reminderEnabled", "athanEnabled"]);
  // Retired themes and accents map to their closest surviving sibling.
  if (!PALETTES[state.palette]) {
    state.palette = RETIRED_PALETTES[state.palette] || "default";
    storage.set({ palette: state.palette });
  }
  const theme = resolveTheme(state.theme);
  if (theme !== state.theme) {
    state.theme = theme;
    storage.set({ theme });
  }
  // Migrate: infer location source for users upgrading from older versions
  if (!data.locationSource) {
    state.locationSource = state.useCoords ? "manual" : "city";
    state.locationTab = state.locationSource;
    storage.set({ locationSource: state.locationSource, locationTab: state.locationTab });
  }
  try { await loadAzkar(); } catch (e) { lastErr = "Failed to load azkar data."; }
  maybeResetDaily();
  applyAutoCategory();
  render();
  await loadPrayers();
  // Re-evaluate auto category now that real prayer times are loaded.
  const switched = applyAutoCategory();
  if (state.view === "settings") render();
  else { patchPrayerCard(); if (switched) patchAzkarCard(); }
  nudgeBackground();

  // Smooth countdown + auto morning/evening swap, in-place only.
  setInterval(() => {
    if (state.view !== "home") return;
    patchPrayerCard();
    if (applyAutoCategory()) patchAzkarCard();
  }, 30_000);
})();

systemDark?.addEventListener?.("change", () => { if (state.followSystemTheme) applyVars(); });

addEventListener("pagehide", () => {
  if (countSaveTimer) storage.set({ azkarCount: state.azkarCount });
});
