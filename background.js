// Zakkir background — schedules pre-athan reminders and updates the toolbar
// badge with time-to-next-prayer. Works in Chrome (service_worker) and Firefox
// (event page via "scripts").

const PRAYER_ORDER = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
const notificationScheduler = globalThis.ZakkirNotifications;

const DEFAULTS = {
  city: "Cairo",
  country: "Egypt",
  method: 5,
  useCoords: false,
  lat: null,
  lng: null,
  prayerCache: null,
  previousPrayerCache: null,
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
  azkarReminderEnabled: false,
  azkarDone: {},
  _sentReminders: {},
  _lastTick: null,
};

function todayKey(date = new Date()) { return notificationScheduler.localDateKey(date); }
function ddmmyyyy(date = new Date()) {
  const d = date, p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
}
function toMin(s) { const [h, m] = s.split(":").map(Number); return h * 60 + m; }

function getState() {
  return new Promise((res) => chrome.storage.local.get(null, (raw) => {
    const state = { ...DEFAULTS, ...notificationScheduler.migrateSettings(raw) };
    // Write back only what migration really changed, so a setting the user is changing right now is never overwritten.
    const normal = notificationScheduler.normalizeSettings(state);
    const patch = Object.fromEntries(Object.entries(normal).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(raw[k])));
    if (Object.keys(patch).length) chrome.storage.local.set(patch);
    if ("reminderEnabled" in raw || "athanEnabled" in raw) chrome.storage.local.remove(["reminderEnabled", "athanEnabled"]);
    res(state);
  }));
}

// ---------- looks and toolbar icon ----------
const LOOK_PAGES = { daylight: "looks/daylight.html", flood: "looks/flood.html", line: "looks/line.html", grove: "looks/grove.html", classic: "popup.html" };
const usesLiveIcon = (state) => state.liveIcon ?? (!!state.look && state.look !== "classic");

function applyLook(look) {
  try { chrome.action.setPopup({ popup: LOOK_PAGES[look] || LOOK_PAGES.classic }); } catch {}
}

// The icon has to be readable on any Firefox theme, so take the colour the toolbar itself uses for icons.
async function toolbarInk() {
  const css = (c) => (Array.isArray(c) ? `rgb(${c.slice(0, 3).join(" ")})` : c);
  try {
    const { colors } = await browser.theme.getCurrent();
    const c = colors?.icons || colors?.toolbar_text || colors?.bookmark_text || colors?.tab_background_text;
    if (c) return css(c);
  } catch {}
  return matchMedia("(prefers-color-scheme: dark)").matches ? "#fbfbfe" : "#15141a";
}

let iconFont = null;
function loadIconFont() {
  iconFont ||= new FontFace("Mona Sans", `url(${chrome.runtime.getURL("looks/fonts/mona-sans.latin.woff2")})`, { weight: "200 900" }).load().then((f) => document.fonts.add(f), () => {});
  return iconFont;
}

// A ring that empties as the prayer approaches, with the hours or minutes left inside.
function drawIcon(size, left, done, ink) {
  const el = document.createElement("canvas"); el.width = el.height = size;
  const c = el.getContext("2d"), alert = left <= 10, col = alert ? "#e0362a" : ink; c.scale(size / 16, size / 16);
  if (left <= 0) {
    c.fillStyle = "#d5281b"; c.beginPath(); c.arc(8, 8, 7.6, 0, 7); c.fill();
    c.strokeStyle = "#fff"; c.lineWidth = 1.9; c.lineCap = c.lineJoin = "round"; c.beginPath(); c.moveTo(4.9, 8.3); c.lineTo(7.1, 10.5); c.lineTo(11.2, 5.9); c.stroke();
    return el;
  }
  c.lineWidth = 1.5; c.strokeStyle = col; c.globalAlpha = 0.28; c.beginPath(); c.arc(8, 8, 7.2, 0, 7); c.stroke();
  c.globalAlpha = 1; c.lineCap = "round"; c.beginPath(); c.arc(8, 8, 7.2, (-0.5 + 2 * done) * Math.PI, 1.5 * Math.PI); c.stroke();
  const t = left >= 60 ? `${Math.floor(left / 60)}h` : String(left);
  c.fillStyle = col; c.font = `800 ${t.length > 2 ? 6.4 : t.length > 1 ? 8.2 : 10}px "Mona Sans", sans-serif`; c.textAlign = "center"; c.fillText(t, 8, t.length > 2 ? 10.3 : t.length > 1 ? 10.9 : 11.6);
  return el;
}

async function updateIcon(state, left, done) {
  if (!usesLiveIcon(state)) { chrome.action.setIcon({ path: { 16: "icon_16.png", 48: "icon_48.png", 128: "icon.png" } }); return; }
  await loadIconFont();
  const ink = await toolbarInk(), imageData = {};
  for (const s of [16, 32, 64]) imageData[s] = drawIcon(s, left, done, ink).getContext("2d").getImageData(0, 0, s, s);
  chrome.action.setIcon({ imageData });
}

// The first city in this computer's time zone is a better start than Cairo for everyone.
function cityForThisComputer() {
  const tz = ZakkirTimes.deviceTz();
  for (const [country, [zone, cities]] of Object.entries(ZakkirCities.DATA))
    for (const [city, [, , own]] of Object.entries(cities)) if ((own || zone) === tz) return { country, city };
  return {};
}

// New installs start on Daylight. People updating keep the look they know, and are told once that there are others.
async function chooseFirstLook(reason) {
  const { look, city } = await chrome.storage.local.get(["look", "city"]);
  if (look) return;
  const fresh = reason === "install" && !city;
  await chrome.storage.local.set(fresh ? { look: "daylight", ...cityForThisComputer() } : { look: "classic", lookInvite: true });
}

chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== "local") return;
  if (ch.look) applyLook(ch.look.newValue);
  if (ch.look || ch.liveIcon || ch.badgeEnabled) tick();
});
try { browser.theme.onUpdated.addListener(() => tick()); } catch {}

async function ensurePrayers(state, date = new Date()) {
  const dateKey = todayKey(date);
  const currentDate = todayKey();
  // Worked out on the device whenever we know where the user is. The network is only for cities we have no coordinates for.
  const place = ZakkirTimes.place(state);
  if (place) {
    if (dateKey === currentDate) {
      const { Sunrise, ...timings } = ZakkirTimes.timings(place, state.method, state.asrFactor || 1, date);
      const hijri = `${ZakkirTimes.hijri(ZakkirTimes.localDay(date), state.hijriAdjust || 0).text} AH`, old = state.prayerCache;
      if (old?.date !== dateKey || old.hijri !== hijri || JSON.stringify(old.timings) !== JSON.stringify(timings) || old.method !== state.method)
        await chrome.storage.local.set({ prayerCache: { date: dateKey, city: state.city, country: state.country, lat: state.lat, lng: state.lng, method: state.method, timings, hijri } });
    }
    return ZakkirTimes.alarmTimings(place, state.method, state.asrFactor || 1, date);
  }
  const c = state.prayerCache?.date === dateKey ? state.prayerCache : state.previousPrayerCache?.date === dateKey ? state.previousPrayerCache : null;
  const sameLoc = c && (state.useCoords && state.lat != null && state.lng != null
    ? (c.lat === state.lat && c.lng === state.lng)
    : (c.city === state.city && c.country === state.country));
  if (c && sameLoc && c.method === state.method) return c.timings;

  let url;
  if (state.useCoords && state.lat != null && state.lng != null) {
    url = `https://api.aladhan.com/v1/timings/${ddmmyyyy(date)}?latitude=${state.lat}&longitude=${state.lng}&method=${state.method || 5}`;
  } else {
    url = `https://api.aladhan.com/v1/timingsByCity/${ddmmyyyy(date)}?city=${encodeURIComponent(state.city || "Cairo")}&country=${encodeURIComponent(state.country || "Egypt")}&method=${state.method || 5}`;
  }
  try {
    const r = await fetch(url);
    const j = await r.json();
    if (!j?.data?.timings) throw new Error("bad");
    const t = j.data.timings;
    const prayers = { Fajr: t.Fajr, Dhuhr: t.Dhuhr, Asr: t.Asr, Maghrib: t.Maghrib, Isha: t.Isha };
    const h = j.data.date.hijri;
    const hijri = `${h.day} ${h.month.en} ${h.year} AH`;
    const cache = {
      date: dateKey, city: state.city, country: state.country,
      lat: state.lat, lng: state.lng, method: state.method,
      timings: prayers, hijri,
    };
    const cacheKey = dateKey === currentDate ? "prayerCache" : "previousPrayerCache";
    const patch = { [cacheKey]: cache };
    if (cacheKey === "prayerCache" && state.prayerCache?.date && state.prayerCache.date !== dateKey) {
      patch.previousPrayerCache = state.prayerCache;
    }
    await chrome.storage.local.set(patch);
    return prayers;
  } catch (e) {
    return c?.timings || null;
  }
}

function isPrayerEnabled(reminderPrayers, prayerName) {
  if (Array.isArray(reminderPrayers)) return reminderPrayers.includes(prayerName);
  if (reminderPrayers && typeof reminderPrayers === "object") return Boolean(reminderPrayers[prayerName]);
  return true;
}

function playNotificationSound(soundName) {
  if (!soundName || soundName === "silent") return;
  try {
    const file = soundName.startsWith("adhan") ? `${soundName}.mp3` : `${soundName}.mp3`;
    const audio = new Audio(chrome.runtime.getURL(`sounds/${file}`));
    audio.play().catch(() => {});
  } catch (_) {}
}

function notify(id, title, message, soundName, iconUrl) {
  return new Promise((resolve) => {
    try {
      if (soundName) playNotificationSound(soundName);
      chrome.notifications.create(id, {
        type: "basic",
        iconUrl: iconUrl || chrome.runtime.getURL("icon_48.png"),
        title,
        message,
        priority: 2,
      }, (createdId) => {
        const error = chrome.runtime.lastError;
        if (error) resolve({ ok: false, error: error.message || String(error) });
        else resolve({ ok: true, id: createdId || id });
      });
    } catch (e) {
      resolve({ ok: false, error: e?.message || String(e) });
    }
  });
}

function getNextReminder(state, prayers) {
  if (!prayers) return null;
  const config = notificationScheduler.normalizeSettings(state);
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const enabled = state.reminderPrayers || {};
  const preMins = Math.max(0, state.reminderMinutes ?? 10);
  const iqMins = Math.max(0, state.iqamaMinutes ?? 10);
  const upcoming = [];
  for (const name of PRAYER_ORDER) {
    const p = toMin(prayers[name]);
    if (Number.isNaN(p)) continue;
    if (config.reminderPrayers.includes(name)) {
      if (config.remindersEnabled) {
        const pre = Math.max(1, state.reminderMinutesByPrayer?.[name] ?? preMins);
        upcoming.push({ label: `${name} before`, at: p - pre });
      }
      if (config.prayerAlertEnabled) upcoming.push({ label: `${name} at`, at: p });
      if (config.iqamaEnabled) {
        const iq = Math.max(1, state.iqamaMinutesByPrayer?.[name] ?? iqMins);
        upcoming.push({ label: `${name} iqama`, at: p + iq });
      }
    }
  }
  const next = upcoming
    .map((e) => ({ ...e, at: ((e.at % 1440) + 1440) % 1440, days: 0 }))
    .filter((e) => e.at >= nowM)
    .sort((a, b) => a.at - b.at)[0];
  if (!next) return null;
  const h = Math.floor(next.at / 60);
  const m = next.at % 60;
  return { label: next.label, time: `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` };
}

async function tick() {
  const state = await getState();
  const prayers = await ensurePrayers(state);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const previousPrayers = await ensurePrayers(state, yesterday);
  try { await chrome.storage.local.set({ _lastTick: new Date().toISOString() }); } catch {}

  if (!prayers) {
    try { chrome.action.setBadgeText({ text: "" }); } catch {}
    return;
  }

  const now = new Date();
  const nowM = now.getHours() * 60 + now.getMinutes();
  const list = PRAYER_ORDER.map((n) => ({ name: n, m: toMin(prayers[n]) }));
  let next = list.find((p) => p.m > nowM);
  if (!next) next = { ...list[0], m: list[0].m + 1440 };
  const left = next.m - nowM;
  const passed = list.filter((p) => p.m <= nowM).at(-1) || { m: list.at(-1).m - 1440 };
  const justIn = list.find((p) => nowM - p.m >= 0 && nowM - p.m < 5); // the icon shows a tick for the first five minutes

  try {
    const h = Math.floor(left / 60), m = left % 60;
    chrome.action.setTitle({ title: `Zakkir: ${next.name} in ${[h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(" ")}` });
    await updateIcon(state, justIn ? 0 : left, 1 - left / (next.m - passed.m));
  } catch {}

  // Badge
  try {
    if (state.badgeEnabled && !usesLiveIcon(state)) {
      const h = Math.floor(left / 60);
      const m = left % 60;
      const txt = h > 0 ? `${h}:${String(m).padStart(2, "0")}` : `${m}m`;
      chrome.action.setBadgeText({ text: txt });
      chrome.action.setBadgeBackgroundColor({ color: "#0ea5e9" });
    } else {
      chrome.action.setBadgeText({ text: "" });
    }
  } catch {}

  // Reminders
  const enabled = state.reminderPrayers || {};
  const anyEnabled = PRAYER_ORDER.some((n) => isPrayerEnabled(enabled, n));
  if (state.notificationsEnabled && anyEnabled) {
    const preMins = Math.max(0, state.reminderMinutes ?? 10);
    const iqMins = Math.max(0, state.iqamaMinutes ?? 10);
    const sound = state.reminderSound || "adhan-1";
    const today = todayKey();
    const sent = { ...(state._sentReminders || {}) };

const PRAYER_MESSAGES = {
  Fajr: [
    { title: "صلاة الفجر 🌅", body: "«أَقِمِ الصَّلَاةَ لِدُلُوكِ الشَّمْسِ إِلَى غَسَقِ اللَّيْلِ وَقُرْآنَ الْفَجْرِ ۖ إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا»" },
    { title: "صلاة الفجر 🌅", body: "«مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي ذِمَّةِ اللَّهِ» (صحيح مسلم)" },
    { title: "صلاة الفجر 🌅", body: "«رَكْعَتَا الْفَجْرِ خَيْرٌ مِنَ الدُّنْيَا وَمَا فِيهَا» (صحيح مسلم)" },
    { title: "صلاة الفجر 🌅", body: "«بَشِّرِ الْمَشَّائِينَ فِي الظُّلَمِ إِلَى الْمَسَاجِدِ بِالنُّورِ التَّامِّ يَوْمَ الْقِيَامَةِ» (سنن أبي داود والترمذي)" },
    { title: "صلاة الفجر 🌅", body: "«مَنْ صَلَّى الْبَرْدَيْنِ دَخَلَ الْجَنَّةَ» (متفق عليه)" },
    { title: "صلاة الفجر 🌅", body: "«أَثْقَلُ الصَّلَاةِ عَلَى الْمُنَافِقِينَ صَلَاةُ الْعِشَاءِ وَصَلَاةُ الْفَجْرِ» (متفق عليه)" },
    { title: "صلاة الفجر 🌅", body: "«لَنْ يَلِجَ النَّارَ أَحَدٌ صَلَّى قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ غُرُوبِهَا» (صحيح مسلم)" },
    { title: "صلاة الفجر 🌅", body: "قال عمر رضي الله عنه: «لَأَنْ أَشْهَدَ صَلَاةَ الصُّبْحِ فِي الْجَمَاعَةِ أَحَبُّ إِلَيَّ مِنْ قِيَامِ لَيْلَةٍ»" },
    { title: "صلاة الفجر 🌅", body: "«مَنْ بَاتَ طَاهِرًا بَاتَ فِي شِعَارِهِ مَلَكٌ... فَيَقُولُ الْمَلَكُ: اللَّهُمَّ اغْفِرْ لِعَبْدِكَ فُلَانٍ» (صحيح ابن حبان)" }
  ],
  Dhuhr: [
    { title: "صلاة الظهر ☀️", body: "«وَمِنْ آنَاءِ اللَّيْلِ فَسَبِّحْ وَأَطْرَافَ النَّهَارِ لَعَلَّكَ تَرْضَى»" },
    { title: "صلاة الظهر ☀️", body: "«إِنَّ أَوَّلَ مَا يُحَاسَبُ بِهِ الْعَبْدُ يَوْمَ الْقِيَامَةِ مِنْ عَمَلِهِ صَلَاتُهُ» (سنن الترمذي)" },
    { title: "صلاة الظهر ☀️", body: "«إِذَا زَالَتِ الشَّمْسُ فُتِحَتْ أَبْوَابُ السَّمَاءِ... فَأُحِبُّ أَنْ يَصْعَدَ لِي فِيهِنَّ عَمَلٌ صَالِحٌ» (سنن الترمذي)" },
    { title: "صلاة الظهر ☀️", body: "«أَرْبَعٌ قَبْلَ الظُّهْرِ لَيْسَ فِيهِنَّ تَسْلِيمٌ تُفْتَحُ لَهُنَّ أَبْوَابُ السَّمَاءِ» (سنن أبي داود)" },
    { title: "صلاة الظهر ☀️", body: "«مَنْ حَافَظَ عَلَى أَرْبَعِ رَكَعَاتٍ قَبْلَ الظُّهْرِ وَأَرْبَعٍ بَعْدَهَا حَرَّمَهُ اللَّهُ عَلَى النَّارِ» (سنن الترمذي)" }
  ],
  Asr: [
    { title: "صلاة العصر (الصلاة الوسطى) 🌤️", body: "«حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَى وَقُومُوا لِلَّهِ قَانِتِينَ»" },
    { title: "صلاة العصر 🌤️", body: "«مَنْ تَرَكَ صَلَاةَ الْعَصْرِ فَقَدْ حَبِطَ عَمَلُهُ» (صحيح البخاري)" },
    { title: "صلاة العصر 🌤️", body: "«الَّذِي تَفُوتُهُ صَلَاةُ الْعَصْرِ كَأَنَّمَا وُتِرَ أَهْلَهُ وَمَالَهُ» (متفق عليه)" },
    { title: "صلاة العصر 🌤️", body: "«مَنْ صَلَّى الْبَرْدَيْنِ دَخَلَ الْجَنَّةَ» (متفق عليه)" },
    { title: "صلاة العصر 🌤️", body: "قال بريدة رضي الله عنه: «بَكِّرُوا بِصَلَاةِ الْعَصْرِ، فَإِنَّ النَّبِيَّ ﷺ قَالَ: مَنْ تَرَكَ صَلَاةَ الْعَصْرِ فَقَدْ حَبِطَ عَمَلُهُ»" }
  ],
  Maghrib: [
    { title: "صلاة المغرب 🌅", body: "«وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ الْغُرُوبِ»" },
    { title: "صلاة المغرب 🌅", body: "«فَسُبْحَانَ اللَّهِ حِينَ تُمْسُونَ وَحِينَ تُصْبِحُونَ»" },
    { title: "صلاة المغرب 🌅", body: "«لَا تَزَالُ أُمَّتِي بِخَيْرٍ - أَوْ عَلَى الْفِطْرَةِ - مَا لَمْ يُؤَخِّرُوا الْمَغْرِبَ حَتَّى تَشْتَبِكَ النُّجُومُ» (سنن أبي داود)" },
    { title: "صلاة المغرب 🌅", body: "«إِذَا أَقْبَلَ اللَّيْلُ مِنْ هَا هُنَا، وَأَدْبَرَ النَّهَارُ مِنْ هَا هُنَا، وَغَرَبَتِ الشَّمْسُ، فَقَدْ أَفْطَرَ الصَّائِمُ» (متفق عليه)" }
  ],
  Isha: [
    { title: "صلاة العشاء 🌙", body: "«وَمِنَ اللَّيْلِ فَتَهَجَّدْ بِهِ نَافِلَةً لَكَ عَسَى أَنْ يَبْعَثَكَ رَبُّكَ مَقَامًا مَحْمُودًا»" },
    { title: "صلاة العشاء 🌙", body: "«مَنْ شَهِدَ الْعِشَاءَ فِي جَمَاعَةٍ كَانَ لَهُ قِيَامُ نِصْفِ لَيْلَةٍ» (صحيح مسلم)" },
    { title: "صلاة العشاء 🌙", body: "«لَوْ يَعْلَمُونَ مَا فِي الْعَتَمَةِ وَالصُّبْحِ لَأَتَوْهُمَا وَلَوْ حَبْوًا» (متفق عليه)" },
    { title: "صلاة العشاء 🌙", body: "«كَانُوا قَلِيلًا مِنَ اللَّيْلِ مَا يَهْجَعُونَ * وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ»" }
  ]
};

const PRE_PRAYER_MESSAGES = [
  { title: "اقتراب موعد الصلاة ⏳", body: "«مَنْ تَطَهَّرَ فِي بَيْتِهِ، ثُمَّ مَشَى إِلَى بَيْتٍ مِنْ بُيُوتِ اللَّهِ... كَانَتْ خَطْوَتَاهُ إِحْدَاهُمَا تَحُطُّ خَطِيئَةً، وَالْأُخْرَى تَرْفَعُ دَرَجَةً» (صحيح مسلم)" },
  { title: "اقتراب موعد الصلاة ⏳", body: "«إِسْبَاغُ الْوُضُوءِ عَلَى الْمَكَارِهِ، وَكَثْرَةُ الْخُطَا إِلَى الْمَسَاجِدِ، وَانْتِظَارُ الصَّلَاةِ بَعْدَ الصَّلَاةِ... يَمْحُو اللَّهُ بِهِ الْخَطَايَا» (صحيح مسلم)" },
  { title: "اقتراب موعد الصلاة ⏳", body: "«إِنَّ اللَّهَ يُحِبُّ التَّوَّابِينَ وَيُحِبُّ الْمُتَطَهِّرِينَ»" },
  { title: "اقتراب موعد الصلاة ⏳", body: "قال معاذ رضي الله عنه: «إِذَا صَلَّيْتَ صَلَاةً، فَصَلِّ صَلَاةَ مُوَدِّعٍ، لَا تَظُنَّ أَنَّكَ تَعُودُ إِلَيْهَا أَبَدًا»" },
  { title: "اقتراب موعد الصلاة ⏳", body: "قال وكيع بن الجراح رحمه الله: «مَنْ لَمْ يَأْخُذْ أُهْبَةَ الصَّلَاةِ قَبْلَ وَقْتِهَا لَمْ يَكُنْ وَقَّرَهَا»" },
  { title: "اقتراب موعد الصلاة ⏳", body: "«الدُّعَاءُ لَا يُرَدُّ بَيْنَ الْأَذَانِ وَالْإِقَامَةِ» (سنن الترمذي)" },
  { title: "اقتراب موعد الصلاة ⏳", body: "كتب عمر رضي الله عنه لعماله: «إِنَّ أَهَمَّ أُمُورِكُمْ عِنْدِي الصَّلَاةُ، فَمَنْ حَفِظَهَا وَحَافَظَ عَلَيْهَا حَفِظَ دِينَهُ»" }
];

function getRandomNotificationMessage(prayerName, isPre = false) {
  if (isPre) {
    const idx = Math.floor(Math.random() * PRE_PRAYER_MESSAGES.length);
    return PRE_PRAYER_MESSAGES[idx];
  }
  const list = PRAYER_MESSAGES[prayerName] || [];
  if (!list.length) {
    return { title: `صلاة ${prayerName}`, body: `حان الآن موعد صلاة ${prayerName}` };
  }
  const idx = Math.floor(Math.random() * list.length);
  return list[idx];
}

    const config = notificationScheduler.normalizeSettings(state);
    const cleaned = { ...(state._sentReminders || {}) };
    for (const event of notificationScheduler.dueEvents(prayers, config, new Date(), previousPrayers || prayers)) {
      if (cleaned[event.key]) continue;
      const msg = event.type === "pre" ? getRandomNotificationMessage(event.prayer, true) : getRandomNotificationMessage(event.prayer, false);
      const title = event.type === "pre" ? `${msg.title} (بعد ${event.minutes} دقيقة)` : event.type === "iqama" ? `إقامة صلاة ${event.prayer}` : msg.title;
      const body = event.type === "iqama" ? `حان وقت الإقامة، بعد ${event.minutes} دقيقة من الأذان.` : msg.body;
      const ring = usesLiveIcon(state) ? drawIcon(96, event.type === "pre" ? event.minutes : 0, event.type === "pre" ? 0.9 : 1, "#15141a").toDataURL() : null;
      const result = await notify(event.key, title, body, config.reminderSound, ring);
      if (result.ok) cleaned[event.key] = true;
    }
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    for (const key of Object.keys(cleaned)) {
      const date = new Date(`${key.split("|")[0]}T00:00:00`);
      if (!Number.isNaN(date.getTime()) && date.getTime() < cutoff) delete cleaned[key];
    }
    await chrome.storage.local.set({ _sentReminders: cleaned });
  }

  await remindAzkar(state, prayers);
}

const AZKAR_CATEGORIES = { morning: "أذكار الصباح", evening: "أذكار المساء" };
const AZKAR_REMINDERS = {
  morning: { title: "أذكار الصباح", body: "«فَاصْبِرْ عَلَىٰ مَا يَقُولُونَ وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ الْغُرُوبِ» (ق: 39)\nحان وقت أذكار الصباح." },
  evening: { title: "أذكار المساء", body: "«فَاصْبِرْ عَلَىٰ مَا يَقُولُونَ وَسَبِّحْ بِحَمْدِ رَبِّكَ قَبْلَ طُلُوعِ الشَّمْسِ وَقَبْلَ الْغُرُوبِ» (ق: 39)\nحان وقت أذكار المساء." },
};

// Morning/evening azkar nudges, skipped once the set is finished in the popup.
async function remindAzkar(state, prayers) {
  if (!state.notificationsEnabled || !state.azkarReminderEnabled || !prayers) return;
  const doneToday = state.azkarDone?.[todayKey()] || [];
  const due = notificationScheduler.dueAzkarReminders(prayers, doneToday, AZKAR_CATEGORIES, new Date());
  if (!due.length) return;
  const { _sentReminders: sent = {} } = await chrome.storage.local.get("_sentReminders");
  for (const event of due) {
    if (sent[event.key]) continue;
    const msg = AZKAR_REMINDERS[event.slot];
    const result = await notify(event.key, msg.title, msg.body, "soft-ping");
    if (result.ok) sent[event.key] = true;
  }
  await chrome.storage.local.set({ _sentReminders: sent });
}

function ensureAlarm() {
  try {
    chrome.alarms.get("tick", (a) => {
      if (!a) chrome.alarms.create("tick", { periodInMinutes: 1 });
    });
  } catch {
    try { chrome.alarms.create("tick", { periodInMinutes: 1 }); } catch {}
  }
}

// Clicking the azkar nudge opens that set.
chrome.notifications.onClicked.addListener((id) => {
  const slot = /\|azkar\|(morning|evening)$/.exec(id)?.[1];
  if (slot) chrome.tabs.create({ url: chrome.runtime.getURL(`looks/sidebar.html?set=${slot}`) });
  chrome.notifications.clear(id);
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => { ensureAlarm(); await chooseFirstLook(reason); tick(); });
chrome.runtime.onStartup?.addListener(() => { ensureAlarm(); tick(); });
chrome.alarms.onAlarm.addListener((a) => { if (a.name === "tick") tick(); });
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg && msg.type === "refresh") { ensureAlarm(); tick(); }
  if (msg && msg.type === "test-notification") {
    (async () => {
      const state = await getState();
      const result = await notify(`zakkir-test-${Date.now()}`, "Zakkir notification test", "Notifications are working. You will be reminded before and after each prayer you selected.", state.reminderSound || "adhan-1");
      sendResponse(result);
    })();
    return true;
  }
  if (msg && msg.type === "status") {
    (async () => {
      const state = await getState();
      const prayers = await ensurePrayers(state);
      const next = await getNextReminder(state, prayers);
      sendResponse({
        lastTick: state._lastTick || null,
        notificationsEnabled: state.notificationsEnabled,
        prayerAlertEnabled: state.prayerAlertEnabled,
        remindersEnabled: state.remindersEnabled,
        iqamaEnabled: state.iqamaEnabled,
        reminderPrayers: state.reminderPrayers,
        reminderMinutes: state.reminderMinutes,
        reminderMinutesByPrayer: state.reminderMinutesByPrayer,
        iqamaMinutes: state.iqamaMinutes,
        iqamaMinutesByPrayer: state.iqamaMinutesByPrayer,
        cacheDate: state.prayerCache?.date || null,
        hasPrayers: !!prayers,
        next: next,
      });
    })();
    return true;
  }
});
// Run once on script load (covers SW wake-ups)
chrome.storage.local.get("look", ({ look }) => applyLook(look));
ensureAlarm();
tick();
