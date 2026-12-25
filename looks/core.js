// Shared engine for the looks, the sidebar and the new tab page: settings, times, azkar progress. No styling.
// Settings live under the same storage keys Classic uses, so switching looks keeps everything.
(function () {
  const T = globalThis.ZakkirTimes, C = globalThis.ZakkirCities, X = globalThis.ZakkirText, { mod } = T;
  const api = globalThis.browser || globalThis.chrome, store = api?.storage?.local;
  const native = globalThis.ZakkirNative || null; // set inside the Android app, see web/bridge.js there
  const q = new URLSearchParams(location.search);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const DAY = 864e5;

  /* ---------- storage ---------- */
  const RAW = {
    look: "classic", city: "Cairo", country: "Egypt", method: 5, useCoords: false, lat: null, lng: null, locationName: "", cityGeo: null,
    asrFactor: 1, clock24: false, hijriAdjust: 0, sunnahFastHighlight: true,
    notificationsEnabled: true, prayerAlertEnabled: true, remindersEnabled: false, reminderMinutes: 10, reminderMinutesByPrayer: {},
    iqamaEnabled: false, iqamaMinutes: 10, iqamaMinutesByPrayer: {}, reminderPrayers: [...T.PRAYERS], reminderSound: "adhan-1", azkarReminderEnabled: false,
    liveIcon: null, lookTextSize: 1, azkarAutoAdvance: true, azkarDone: {}, azkarProgress: null, azkarHistory: {}, sidebarSet: null,
    azkarMarks: true, azkarFont: "look", azkarTick: false, azkarSaved: [], inkTheme: "sun", inkNight: false,
    language: "en", arabicDigits: false, azkarCounts: {}, azkarResetDate: null, // used by the Android app
  };
  // Short names used by the pages -> stored names
  const KEY = { asr: "asrFactor", h24: "clock24", hijriAdj: "hijriAdjust", sunnah: "sunnahFastHighlight", alerts: "notificationsEnabled", alertOn: "prayerAlertEnabled", beforeOn: "remindersEnabled", before: "reminderMinutes", iqamaOn: "iqamaEnabled", iqama: "iqamaMinutes", prayers: "reminderPrayers", sound: "reminderSound", nudge: "azkarReminderEnabled", icon: "liveIcon", size: "lookTextSize", auto: "azkarAutoAdvance", marks: "azkarMarks", font: "azkarFont", tick: "azkarTick", theme: "inkTheme", dusk: "inkNight" };
  let raw = { ...RAW };
  const S = new Proxy({}, { get: (_, k) => (k === "icon" ? raw.liveIcon ?? raw.look !== "classic" : raw[KEY[k] || k]) });
  const read = () => native ? native.loadSettings() : new Promise((res) => { if (store) store.get(null, (r) => res(r || {})); else { try { res(JSON.parse(localStorage.getItem("azkar") || "{}")); } catch { res({}); } } });
  // Storage reports a page's own writes back to it, sometimes after a newer one. Those echoes must never win.
  const ME = Math.random().toString(36).slice(2), wrote = {};
  function write(patch) {
    Object.assign(raw, patch); for (const k in patch) wrote[k] = Date.now();
    if (native) return native.saveSettings(patch);
    if (store) return store.set(patch);
    try { localStorage.setItem("azkar", JSON.stringify({ ...JSON.parse(localStorage.getItem("azkar") || "{}"), ...patch })); } catch {}
  }
  const refresh = () => { if (native) return syncAlerts(); try { api?.runtime?.sendMessage?.({ type: "refresh" })?.catch?.(() => {}); } catch {} };
  const TIMES = new Set(["city", "country", "method", "asrFactor", "useCoords", "lat", "lng", "hijriAdjust"]);
  function setMany(patch) {
    const p = {}; for (const k in patch) p[KEY[k] || k] = patch[k];
    if ("reminderMinutes" in p) p.reminderMinutesByPrayer = {}; // one value here applies to every prayer
    if ("iqamaMinutes" in p) p.iqamaMinutesByPrayer = {};
    if (Object.keys(p).some((k) => TIMES.has(k))) { p.prayerCache = null; if (native) { p.offlinePrayerCache = null; p.scheduleCache = {}; } else p.previousPrayerCache = null; dayCache.clear(); }
    write(p); refresh(); emit("state", Object.keys(patch)[0]); emit("tick");
  }
  const set = (k, v) => setMany({ [k]: v });

  const subs = {};
  const on = (ev, fn) => ((subs[ev] ||= []).push(fn), fn);
  const emit = (ev, x) => (subs[ev] || []).forEach((f) => f(x));

  /* ---------- clock and prayer times ---------- */
  /** Android always stores coordinates. When they are a city from our list, use that city's own time zone. */
  function nativePlace() {
    if (raw.lat == null) return null; const lat = +raw.lat, lng = +raw.lng, c = C.at(lat, lng);
    if (c) return ar() ? { ...c, name: AR.cities[c.name] || c.name } : c;
    return { name: String(raw.locationName || "").split(/[,،]/)[0] || `${lat.toFixed(2)}, ${lng.toFixed(2)}`, lat, lng, tz: T.deviceTz() };
  }
  const place = () => (native ? nativePlace() : T.place(raw, C)) || C.find("Egypt", "Cairo");
  /** Hands Android two months of times, so its alarms never need the network. */
  function syncAlerts() {
    const p = place(), upcoming = {}, d = new Date(); d.setHours(12, 0, 0, 0);
    for (let i = 0; i <= 60; i++) { const x = new Date(d); x.setDate(d.getDate() + i); upcoming[keyOf(T.localDay(x))] = T.alarmTimings(p, raw.method, raw.asrFactor, x); }
    const o = { upcomingTimings: upcoming, lat: p.lat, lng: p.lng };
    for (const k of ["notificationsEnabled", "remindersEnabled", "reminderMinutes", "reminderMinutesByPrayer", "reminderPrayers", "reminderSound", "prayerAlertEnabled", "iqamaEnabled", "iqamaMinutes", "iqamaMinutesByPrayer", "method", "language"]) o[k] = raw[k];
    native.scheduleNotifications(upcoming[localKey()], o);
  }
  const parseT = (t) => { const m = /^(\d+):(\d+)$/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const simM = parseT(q.get("t")); // ?t=14:30 previews another time of day
  const today = () => T.dayAt(place().tz), now = () => simM ?? T.minutesAt(place().tz);
  const addDays = (d, n) => new Date(+d + n * DAY), keyOf = (d) => d.toISOString().slice(0, 10);
  const localKey = () => keyOf(T.localDay(new Date())); // progress belongs to this computer's day, as in Classic
  const dayCache = new Map();
  function times(day = today()) {
    const p = place(), k = [+day, p.lat, p.lng, p.tz, raw.method, raw.asrFactor].join();
    if (!dayCache.has(k)) { if (dayCache.size > 900) dayCache.clear(); dayCache.set(k, T.compute(day, p, raw.method, raw.asrFactor)); }
    return dayCache.get(k);
  }
  const sunAt = (m, day = today()) => ({ alt: T.sunAt(m, times(day), place().lat) });
  function status() {
    const m = now(), t = times(), t2 = times(addDays(today(), 1)), t0 = times(addDays(today(), -1));
    const seq = [["Isha", t0.Isha - 1440], ...T.PRAYERS.map((p) => [p, t[p]]), ["Fajr", t2.Fajr + 1440]];
    let i = seq.findIndex(([, x]) => x > m); if (i < 1) i = seq.length - 1;
    const [next, at] = seq[i], [prev, pa] = seq[i - 1];
    // Before Fajr the night in question began yesterday at Maghrib.
    const from = m < t.Fajr ? t0.Maghrib - 1440 : t.Maghrib, to = m < t.Fajr ? t.Fajr : t2.Fajr + 1440;
    return { m, t, next, at, prev, prevAt: pa, left: Math.max(0, at - m), pct: (m - pa) / (at - pa), tomorrow: at >= 1440, lastThird: mod(from + ((to - from) * 2) / 3, 1440), night: m < t.Fajr || m >= t.Maghrib };
  }

  /* ---------- words ---------- */
  const AR = globalThis.ZakkirStrings, ar = () => raw.language === "ar" && !!AR;
  const t = (text, v) => { let s = (ar() && AR.ui[text]) || text; for (const k in v) s = s.replace(`{${k}}`, v[k]); return s; };
  const name = (p) => (ar() && AR.names[p]) || p; // prayer names
  const adhkar = (n) => !ar() ? n : n === 1 ? "ذكر واحد" : n === 2 ? "ذكران" : n <= 10 ? `${n} أذكار` : `${n} ذكرًا`;
  function fmt(m, suffix = true) {
    m = mod(Math.round(m), 1440); const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, "0");
    return raw.clock24 ? `${String(h).padStart(2, "0")}:${mm}` : `${h % 12 || 12}:${mm}${suffix ? (ar() ? (h < 12 ? " ص" : " م") : h < 12 ? " am" : " pm") : ""}`;
  }
  function dur(m) { m = Math.max(0, Math.ceil(m - 1e-6)); const h = Math.floor(m / 60), r = m % 60; return [h && `${h} ${ar() ? "س" : "h"}`, (r || !h) && `${r} ${ar() ? "د" : "min"}`].filter(Boolean).join(" "); }
  function hijri(day = today()) { const h = T.hijri(day, raw.hijriAdjust); if (ar()) { h.name = AR.hijri[h.m - 1]; h.text = `${h.d} ${h.name} ${h.y}`; } return h; }
  const dfmt = (day, o) => new Intl.DateTimeFormat(ar() ? "ar-EG-u-nu-latn" : "en-GB", { timeZone: "UTC", ...o }).format(day);
  function fast(day = today()) { // recommended fasts; never on the Eids or the days of Tashriq
    if (!raw.sunnahFastHighlight) return "";
    const h = hijri(day), wd = day.getUTCDay();
    if (h.m === 9) return "Ramadan";
    if ((h.m === 10 && h.d === 1) || (h.m === 12 && h.d >= 10 && h.d <= 13)) return "";
    if (h.m === 12 && h.d === 9) return "Day of Arafah";
    if (h.m === 1 && h.d === 10) return "Ashura";
    if (h.d >= 13 && h.d <= 15) return "White day";
    return wd === 1 ? "Monday" : wd === 4 ? "Thursday" : "";
  }
  const fastText = (day) => { const f = fast(day); return t(f === "Monday" || f === "Thursday" ? "Sunnah fast" : f); };
  const monthDays = (off = 0) => { const t = today(), y = t.getUTCFullYear(), m = t.getUTCMonth() + off; const a = new Date(Date.UTC(y, m, 1, 12)), n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => addDays(a, i)); };

  /* ---------- azkar ---------- */
  const CATS = [
    { id: "morning", ar: "أذكار الصباح", en: "Morning", title: "Morning azkar" }, { id: "evening", ar: "أذكار المساء", en: "Evening", title: "Evening azkar" },
    { id: "after", ar: "أذكار بعد السلام من الصلاة المفروضة", short: "بعد الصلاة", en: "After prayer", title: "After-prayer azkar" }, { id: "tasbih", ar: "تسابيح", en: "Tasbih", title: "Tasbih" },
    { id: "sleep", ar: "أذكار النوم", en: "Before sleep", title: "Sleep azkar" }, { id: "wake", ar: "أذكار الاستيقاظ", en: "On waking", title: "Waking azkar" },
    { id: "quran", ar: "أدعية قرآنية", en: "Quran duas", title: "Duas from the Quran" }, { id: "prophets", ar: "أدعية الأنبياء", en: "Prophets’ duas", title: "Duas of the prophets" },
  ];
  function clean(x, cat, i) { // the words are never changed, only split into opening line, text and source
    let body = String(x.content).trim(), pre = "", source = "";
    const lines = body.split("\n");
    if (lines.length > 1 && /^(أَعُوذُ\s+بِالل|بِسْمِ\s+الل)/.test(lines[0].trim())) { pre = lines[0].trim(); body = lines.slice(1).join("\n").trim(); }
    const s = /["”]?\.?\s*\[([^\]]+)\]\.?\s*$/.exec(body);
    if (s && body.indexOf("[") === s.index + s[0].indexOf("[")) { source = s[1].trim(); body = body.slice(0, s.index).trim(); }
    body = X.tidy(body); pre = X.tidy(pre);
    return { id: cat + "-" + i, cat, n: parseInt(x.count, 10) || 1, pre, text: body, source, note: (x.description || "").trim(), letters: X.plain(pre + body).replace(/[^\u0621-\u064A]/g, "").length };
  }
  const DATA = {}, cat = (id) => { const c = CATS.find((x) => x.id === id), a = c && ar() && AR.cats[id]; return a ? { ...c, en: a[0], title: a[1], short: "", ar: c.ar } : c; };
  let P = { day: "", c: {}, i: {}, redo: {} };
  function rollDay() { const d = localKey(), p = native ? fromClassic(d) : raw.azkarProgress; P = p?.day === d ? { day: d, c: { ...p.c }, i: { ...p.i }, redo: { ...p.redo } } : { day: d, c: {}, i: {}, redo: {} }; }
  // Classic on Android keeps today's counts as "<category>|<index>". Both sides read and write the same ones.
  function fromClassic(d) {
    const c = {}, same = raw.azkarResetDate === d; if (same) for (const x of CATS) DATA[x.id].forEach((it, i) => { const n = raw.azkarCounts?.[`${x.ar}|${i}`]; if (n) c[it.id] = n; });
    const p = raw.azkarProgress?.day === d ? raw.azkarProgress : {}; return { day: d, c, i: p.i, redo: p.redo };
  }
  const toClassic = () => { const o = {}; for (const x of CATS) DATA[x.id].forEach((it, i) => { if (P.c[it.id]) o[`${x.ar}|${i}`] = P.c[it.id]; }); return { azkarCounts: o, azkarResetDate: P.day }; };
  const progress = () => ({ day: P.day, c: { ...P.c }, i: { ...P.i }, redo: { ...P.redo }, by: ME });
  const saveP = () => write({ azkarProgress: progress(), ...(native && toClassic()) });
  // Rough reading pace: Ayat al-Kursi in about 20 seconds, and quicker once a dhikr is being repeated.
  const secs = (x, n) => (n <= 0 ? 0 : n < x.n ? (n * x.letters) / 14 : x.letters / 10 + ((n - 1) * x.letters) / 14);
  /** Minutes shown for what is left of a set. Adhkar said a hundred times are left out: they are for the whole day, not one sitting. */
  const minutesOf = (its, countOf) => Math.max(1, Math.round(its.reduce((a, x) => a + (x.n >= 100 ? 0 : secs(x, x.n - countOf(x))), 0) / 60));
  const sessions = {}, homeOf = (x) => CATS.find((c) => c.id === x.cat);
  const doneInClassic = (x) => !P.redo[x.cat] && (raw.azkarDone?.[P.day] || []).includes(homeOf(x).ar);
  const cnt = (x) => P.c[x.id] || 0, countOf = (x) => (doneInClassic(x) ? x.n : cnt(x)), full = (x) => countOf(x) >= x.n;
  /** Adhkar still open in the set of the hour that take a few seconds each: about a minute in all. */
  function quickItems() {
    const open = DATA[autoCat()].filter((x) => !full(x)), out = []; let t = 0;
    for (const x of [...open].sort((a, b) => secs(a, a.n) - secs(b, b.n))) { const d = secs(x, x.n - cnt(x)); if (out.length && (t + d > 70 || out.length === 6)) break; out.push(x); t += d; }
    return out.sort((a, b) => open.indexOf(a) - open.indexOf(b));
  }
  const savedItems = () => (raw.azkarSaved || []).map((id) => DATA[id.split("-")[0]]?.find((x) => x.id === id)).filter(Boolean);
  const OWN = { quick: ["One minute", quickItems], saved: ["Saved", savedItems] };
  const isSaved = (x) => (raw.azkarSaved || []).includes(x.id);
  function toggleSaved(x) { write({ azkarSaved: isSaved(x) ? raw.azkarSaved.filter((i) => i !== x.id) : [...(raw.azkarSaved || []), x.id] }); return isSaved(x); }
  /** The last seven days, today last: how many of morning and evening were finished. */
  const week = () => Array.from({ length: 7 }, (_, i) => { const d = addDays(T.localDay(new Date()), i - 6), h = history(d); return { day: d, morning: h.morning >= 1, evening: h.evening >= 1 }; });
  function session(id) {
    if (OWN[id]) return makeSession(id, OWN[id][1]()); // built fresh each time
    return (sessions[id] ||= makeSession(id, DATA[id]));
  }
  function makeSession(id, its) {
    const homes = [...new Set(its.map((x) => x.cat))];
    // Short stretches of about two minutes, so a long set is a few small tasks. A dhikr of a hundred stands alone.
    const parts = []; { let t = 0; its.forEach((x, i) => { const d = secs(x, x.n), p = parts.at(-1); if (!p || t + d > 150 || i - p.from >= 8) { parts.push({ from: i, items: [x] }); t = d; } else { p.items.push(x); t += d; } }); }
    function record() { // feeds the garden, the azkar nudge and Classic's own done marks
      const h = { ...(raw.azkarHistory || {}) }, patch = {}; let doneToday = raw.azkarDone?.[P.day] || [];
      for (const k of homes) {
        const all = DATA[k], ar = homeOf(all[0]).ar, f = all.reduce((a, x) => a + countOf(x), 0) / all.reduce((a, x) => a + x.n, 0);
        h[P.day] = { ...(h[P.day] || {}), [k]: Math.max(h[P.day]?.[k] || 0, +f.toFixed(3)) };
        if (all.every((x) => cnt(x) >= x.n) && !doneToday.includes(ar)) { doneToday = [...doneToday, ar]; patch.azkarDone = { ...(raw.azkarDone || {}), [P.day]: doneToday }; }
      }
      const old = keyOf(addDays(T.localDay(new Date()), -400)); for (const k in h) if (k < old) delete h[k]; patch.azkarHistory = h;
      write({ ...patch, azkarProgress: progress(), ...(native && toClassic()) });
    }
    const o = {
      id, parts, get part() { return Math.max(0, parts.findLastIndex((p) => p.from <= o.idx)); }, partDone: (i) => parts[i].items.every(full), partMinutes: (i) => minutesOf(parts[i].items, countOf),
      get cat() { return OWN[id] ? { id, en: t(OWN[id][0]), title: t(OWN[id][0]), ar: "", short: "" } : cat(id); }, items: its, countOf,
      get idx() { return clamp(P.i[id] || 0, 0, Math.max(0, its.length - 1)); }, set idx(v) { P.i[id] = clamp(v, 0, its.length - 1); saveP(); },
      get item() { return its[o.idx]; }, get count() { return o.countOf(o.item); }, get left() { return o.item.n - o.count; }, get pct() { return o.count / o.item.n; },
      get doneItems() { return its.filter(full).length; }, get done() { return o.doneItems === its.length; },
      get taps() { return its.reduce((a, x) => a + x.n, 0); }, get tapped() { return its.reduce((a, x) => a + o.countOf(x), 0); },
      get minutes() { return minutesOf(its, o.countOf); },
      tap() { const x = o.item; if (o.done || full(x)) return "full"; P.c[x.id] = cnt(x) + 1; record(); return !full(x) ? "tap" : o.done ? "set" : "item"; },
      add(i, n) { const x = its[i]; if (x && n > 0) { P.c[x.id] = Math.min(x.n, cnt(x) + n); record(); } },
      undo() { const x = o.item; if (cnt(x)) { P.c[x.id]--; saveP(); } },
      /** To the next dhikr still open, going back for any that were skipped. */
      advance() { for (let k = 1; k <= its.length; k++) { const j = (o.idx + k) % its.length; if (!full(its[j])) { o.idx = j; return true; } } return false; },
      next() { if (o.idx < its.length - 1) o.idx++; }, prev() { if (o.idx > 0) o.idx--; },
      resume() { if (!o.done && full(o.item)) o.advance(); return o; },
      restart() { homes.forEach((k) => (P.redo[k] = 1)); its.forEach((x) => delete P.c[x.id]); P.i[id] = 0; saveP(); },
    };
    return o;
  }
  /** Taps from Android's Tasbih widget, keyed "<category>|<index>" as in Classic. */
  function addCounts(counts) {
    if (P.day !== localKey()) rollDay();
    for (const k in counts) { const [ar, i] = k.split("|"), c = CATS.find((x) => x.ar === ar); if (c) session(c.id).add(+i, counts[k]); }
    emit("progress");
  }
  /** One counter for every page. draw(kind) with kind: tap, item (just filled), move (now on another dhikr), done. */
  function counter({ session: get, draw, hold = 380 }) {
    let timer = 0, until = 0;
    const settle = () => { if (!timer) return; clearTimeout(timer); timer = 0; const s = get(); if (!s) return; if (s.done) draw("done"); else { s.advance(); draw("move"); } };
    return {
      tap() {
        const s = get(); if (!s) return;
        // A count of 1 moves straight on, so steady tapping is never lost. After a longer count, a stray extra tap is ignored for a moment.
        if (timer) { if (performance.now() < until) return; settle(); }
        if (s.done) return draw("done");
        const r = s.tap(); if (r === "full") { s.advance(); return draw("move"); }
        native?.haptic(r === "tap" ? "light" : r === "set" ? "success" : "selection"); draw(r === "tap" ? "tap" : "item"); tock(r, s.pct);
        if (r === "set" || (r === "item" && raw.azkarAutoAdvance)) { until = s.item.n > 1 ? performance.now() + 260 : 0; timer = setTimeout(settle, typeof hold === "function" ? hold(s) : hold); }
      },
      step(d) { settle(); const s = get(); if (s && !s.done) { d > 0 ? s.next() : s.prev(); draw("move"); } },
      undo() { clearTimeout(timer); timer = 0; const s = get(); if (s) { s.undo(); draw("move"); } },
      settle,
    };
  }
  /** A soft wooden knock for each count, a little higher as the count fills. Off unless asked for. */
  let ac; function tock(kind = "tap", pct = 0) {
    if (!raw.azkarTick) return; ac ||= new AudioContext(); if (ac.state === "suspended") ac.resume();
    const hit = (f, at, vol, len) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = "sine"; o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.018); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
    if (kind === "tap") hit(330 + 130 * pct, 0, 0.16, 0.07); else if (kind === "item") { hit(494, 0, 0.16, 0.09); hit(740, 0.075, 0.13, 0.16); } else [494, 622, 740, 988].forEach((f, i) => hit(f, i * 0.085, 0.14, 0.3));
  }
  const autoCat = () => { const { m, t } = status(); return m >= t.Fajr && m < t.Asr ? "morning" : m >= t.Asr && m < t.Isha + 90 ? "evening" : m >= t.Isha || m < 180 ? "sleep" : "wake"; };
  /** { morning: 1, evening: .4 } for any past day. Days before this version only know which sets were finished. */
  function history(day) { const k = keyOf(day), o = { ...(raw.azkarHistory?.[k] || {}) }; for (const a of raw.azkarDone?.[k] || []) { const c = CATS.find((x) => x.ar === a); if (c) o[c.id] = 1; } return o; }

  /* ---------- helpers ---------- */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function fit(el, max, min, box = el.parentElement) { // largest type size at which el fits its box
    max *= raw.lookTextSize; min *= Math.max(1, raw.lookTextSize) === 1 ? raw.lookTextSize : 1; let lo = min, hi = max;
    const ok = (s) => { el.style.fontSize = s + "px"; return el.offsetHeight <= box.clientHeight && el.scrollWidth <= box.clientWidth + 1; };
    if (ok(hi)) return; for (let i = 0; i < 8; i++) { const mid = (lo + hi) / 2; ok(mid) ? (lo = mid) : (hi = mid); } el.style.fontSize = lo + "px";
  }
  /** Writes a dhikr into .pre, .txt and .note at the largest size that fits. */
  const show = (s) => (raw.azkarMarks ? s : X.unmarked(s));
  function write_(x, box, max, min) {
    const q = (s) => document.querySelector(s); q(".pre").textContent = show(x.pre); q(".txt").textContent = show(x.text); q(".note").textContent = x.note || x.source; box.scrollTop = 0;
    requestAnimationFrame(() => fit(box.firstElementChild, max, min, box));
  }
  const rng = (seed) => { let a = [...String(seed)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const url = (p) => (api?.runtime?.getURL ? api.runtime.getURL(p) : "../" + p);
  let audio; function play(id = raw.reminderSound) { audio?.pause(); if (id === "silent") return; audio = new Audio(globalThis.__ZAKKIR_SOUNDS__?.[id] || url(`sounds/${id}.mp3`)); audio.play().catch(() => {}); }
  const I = {
    gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>', cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 2.8v4M16 2.8v4M3.5 10h17"/>',
    left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>', right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>', down: '<path d="m5.5 9.5 6.5 6.5 6.5-6.5"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
    undo: '<path d="M4.5 9.5h10a5 5 0 0 1 0 10H9"/><path d="M8.500 5.500l-4 4 4 4"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', play: '<path d="M8 5.500v13l10.500-6.500z"/>',
    book: '<path d="M12 6.500c-2-1.600-4.700-2-8-2v13c3.300 0 6 .4 8 2 2-1.600 4.700-2 8-2v-13c-3.300 0-6 .4-8 2zM12 6.500v13"/>', grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>',
    side: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M9.500 5v14"/>',
  };
  const icon = (n, s = 20, w = 1.8) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
  const inPopup = (() => { try { return api.extension.getViews({ type: "popup" }).includes(window); } catch { return false; } })();
  function openSidebar(id) { // must run inside a click
    if (!api?.sidebarAction?.open) return; const p = api.sidebarAction.open(); if (id) write({ sidebarSet: { id, at: Date.now() } }); Promise.resolve(p).then(() => inPopup && window.close(), () => {});
  }

  /* ---------- settings form: plain markup, styled by each look ---------- */
  const SOUNDS = { "adhan-1": "Adhan 1", "adhan-2": "Adhan 2", chime: "Chime", bell: "Bell", "soft-ping": "Soft ping", silent: "Silent" };
  const LOOKS = [["ink", "Ink"], ["daylight", "Daylight"], ["flood", "Flood"], ["line", "Line"], ["grove", "Grove"], ["classic", "Classic"]];
  const lt = (l) => (AR && ar() ? AR.countries[l] || AR.cities[l] || t(l) : l);
  const sel = (k, opts, v = S[k]) => `<select data-s="${k}" id="s-${k}">${opts.map(([x, l]) => `<option value="${esc(x)}"${String(v) === String(x) ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const seg = (k, opts) => `<span class="zseg" role="group">${opts.map(([v, l]) => `<button type="button" data-seg="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${S[k] === v}">${t(l)}</button>`).join("")}</span>`;
  const sw = (k, dis) => `<input type="checkbox" role="switch" class="zsw" id="s-${k}" data-s="${k}"${S[k] ? " checked" : ""}${dis ? " disabled" : ""}>`;
  const step = (k, a, b, by, u, mixed) => `<span class="zstep"><button type="button" data-step="${k}" data-d="${-by}" data-a="${a}" data-b="${b}" aria-label="Less">−</button><output class="num">${mixed ? t("varies") : (k === "hijriAdj" && S[k] > 0 ? "+" : "") + S[k] + u}</output><button type="button" data-step="${k}" data-d="${by}" data-a="${a}" data-b="${b}" aria-label="More">+</button></span>`;
  const row = (k, l, c, hint) => `<div class="zr"><label for="s-${k}">${t(l)}${hint ? `<small>${t(hint)}</small>` : ""}</label><span class="zc">${c}</span></div>`;
  const mixed = (m, base) => T.PRAYERS.some((p) => raw[m]?.[p] != null && +raw[m][p] !== +raw[base]);
  const allOn = () => (Array.isArray(raw.reminderPrayers) ? raw.reminderPrayers : T.PRAYERS.filter((p) => raw.reminderPrayers?.[p]));
  let note = "";
  const FONTS = { look: "Look’s own", naskh: "Naskh", amiri: "Amiri", mushaf: "Mushaf", clear: "Clear", cairo: "Cairo", tajawal: "Tajawal", mada: "Mada", readex: "Readex" };
  const fontNow = () => (raw.look === "ink" && raw.azkarFont === "look" ? "naskh" : raw.azkarFont);
  const readingHTML = (sheet) => `${row("size", "Text size", `<input type="range" id="s-size" data-s="size" min=".8" max="1.4" step=".05" value="${S.size}">`)}
      <div class="zfonts" role="group" aria-label="${t("Arabic font")}">${Object.entries(FONTS).filter(([k]) => !(k === "look" && raw.look === "ink")).map(([k, l]) => `<button type="button" data-font="${k}" aria-pressed="${fontNow() === k}"><span lang="ar" class="txt">الحَمْدُ لله</span>${t(l)}</button>`).join("")}</div>
      ${row("marks", "Vowel marks", sw("marks"))}
      ${row("tick", "Counting sound", sw("tick"))}
      ${sheet ? "" : row("auto", "Move on when a count is full", sw("auto"))}`;
  function settingsHTML() {
    if (native) { const h = C.at(+raw.lat, +raw.lng); raw.country = h?.country || ""; raw.city = h?.name || ""; }
    const gpsMode = native ? !raw.city : raw.useCoords;
    const co = C.DATA[raw.country] ? raw.country : "", cities = co ? Object.keys(C.DATA[co][1]) : [], off = !raw.notificationsEnabled, h3 = (l) => `<h3>${t(l)}</h3>`;
    const sounds = Object.entries(SOUNDS).filter(([k]) => k === "silent" || !globalThis.__ZAKKIR_SOUNDS__ || k in globalThis.__ZAKKIR_SOUNDS__).map(([k, l]) => [k, ar() ? AR.sounds[k] : l]);
    return `<section class="zg">${h3("Look")}<div class="zlooks">${LOOKS.map(([k, l]) => `<button type="button" data-look="${k}" aria-pressed="${raw.look === k}"><i></i>${t(l)}</button>`).join("")}</div></section>
    ${native ? `<section class="zg">${h3("Widgets")}${row("widgets", "Home screen widgets", `<button type="button" class="zbtn" id="s-widgets" data-act="widgets">${t("Open")}</button>`, "Their theme and date, and adding them")}</section>` : ""}
    <section class="zg">${h3("Place and times")}
      ${gpsMode ? row("city", esc(place().name), `<button type="button" class="zbtn" data-act="city">${t("Choose a city")}</button>`, raw.locationSource === "map" ? "Picked on the map" : "From your location")
        : row("country", "Country", sel("country", [...(co ? [] : [["", raw.country]]), ...Object.keys(C.DATA).map((c) => [c, lt(c)])])) + row("city", "City", sel("city", [...(cities.includes(raw.city) ? [] : [[raw.city, raw.city]]), ...cities.map((c) => [c, lt(c)])]))}
      <div class="zr"><span class="zc"><button type="button" class="zbtn" data-act="gps">${t("Use my location")}</button></span>${native ? "" : `<span class="zc"><button type="button" class="zbtn" data-act="map">${t("Pick on a map")}</button></span>`}</div>
      ${note ? `<p class="zmsg" role="status">${esc(t(note))}</p>` : ""}
      ${row("method", "Calculation", sel("method", Object.entries(T.METHODS).map(([k, v]) => [k, ar() ? AR.methods[k] : v.name])))}
      ${row("asr", name("Asr"), seg("asr", [[1, "Standard"], [2, "Hanafi"]]))}
      ${row("h24", "Clock", seg("h24", [[false, "12 h"], [true, "24 h"]]))}
      ${row("hijriAdj", "Hijri date", step("hijriAdj", -2, 2, 1, ""), "Match your local moon sighting")}
      ${row("sunnah", "Mark Sunnah fasts", sw("sunnah"), "Mondays, Thursdays, white days")}</section>
    <section class="zg">${h3("Alerts")}
      ${row("alerts", "Prayer alerts", sw("alerts"))}
      ${off ? "" : `${native && !native.exactAlarms ? row("exact", "Exact timing", `<button type="button" class="zbtn" id="s-exact" data-exact>${t("Turn on")}</button>`, "Without it, alerts can come late") : ""}${row("alertOn", "At prayer time", sw("alertOn"))}
      ${row("beforeOn", "Before prayer", (S.beforeOn ? step("before", 5, 60, 5, t(" min"), mixed("reminderMinutesByPrayer", "reminderMinutes")) : "") + sw("beforeOn"))}
      ${row("iqamaOn", "Iqama", (S.iqamaOn ? step("iqama", 5, 60, 5, t(" min"), mixed("iqamaMinutesByPrayer", "iqamaMinutes")) : "") + sw("iqamaOn"))}
      <div class="zr zpr"><span class="zc"><span class="zseg" role="group">${T.PRAYERS.map((p) => `<button type="button" data-pr="${p}" aria-pressed="${allOn().includes(p)}">${name(p)}</button>`).join("")}</span></span></div>
      ${row("sound", "Sound", sel("sound", sounds) + `<button type="button" class="zplay" data-act="play" aria-label="Play sound">${icon("play", 16)}</button>`)}
      ${native ? "" : row("nudge", "Azkar nudge", sw("nudge"), "Only if morning or evening is unfinished")}`}</section>
    <section class="zg">${h3("Azkar")}${readingHTML()}</section>
    ${native ? `<section class="zg">${h3("Language")}
      ${row("language", "Language", seg("language", [["en", "English"], ["ar", "العربية"]]))}
      ${ar() ? row("arabicDigits", "Numerals", seg("arabicDigits", [[false, "123"], [true, "١٢٣"]])) : ""}</section>` : `<section class="zg"><h3>Beyond the popup</h3>
      ${row("icon", "Live toolbar icon", sw("icon"), "Time left until the next prayer")}
      ${api?.sidebarAction ? row("side", "Sidebar", `<button type="button" class="zbtn" id="s-side" data-act="side">Open</button>`, "Stays open while you browse") : ""}
      ${row("full", "Full page", `<button type="button" class="zbtn" id="s-full" data-act="full">Open</button>`, "The whole day in a tab of its own")}</section>`}`;
  }
  /** What to store for a city or a detected position, in the words each app uses. */
  const at = (country, city) => { const c = C.find(country, city); return native ? { country, city, lat: c.lat, lng: c.lng, locationName: `${lt(city)}${ar() ? "،" : ","} ${lt(country)}`, locationSet: true, locationMethod: "manual", locationTab: "city" } : { country, city, useCoords: false, locationName: "", locationSource: "city", locationTab: "city" }; };
  async function gps() {
    note = "Finding you…"; emit("form");
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = +pos.coords.latitude.toFixed(5), lng = +pos.coords.longitude.toFixed(5), name = C.near(lat, lng);
      note = ""; setMany(native ? { lat, lng, city: "", locationName: name, locationSet: true, locationMethod: "gps", locationTab: "gps" } : { lat, lng, useCoords: true, locationName: name, locationSource: "gps", locationTab: "gps", locationDetectedAt: Date.now() }); emit("form");
    }, (e) => { note = e.code === 1 ? "Allow location for Zakkir, or choose a city." : "Couldn’t find you. Check your connection, or choose a city."; emit("form"); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function setLook(look) { if (native) return native.setLook(look); try { localStorage.setItem("zakkir-look", look); } catch {} Promise.resolve(write({ look, lookInvite: false })).then(() => { refresh(); location.replace(url(globalThis.ZakkirLooks[look])); }); }
  /** The settings form, or with "reading" only the part about the azkar text. */
  function settings(el, part) {
    el.classList.add("zset"); const draw = () => { const y = el.scrollTop; el.innerHTML = part === "reading" ? readingHTML(true) : settingsHTML(); el.scrollTop = y; }; draw();
    if (el._zk) return; el._zk = 1; on("form", draw);
    el.addEventListener("change", (e) => {
      const k = e.target.dataset?.s; if (!k) return; const v = e.target.type === "checkbox" ? e.target.checked : ["method", "size"].includes(k) ? +e.target.value : e.target.value;
      if (k === "country") setMany(at(v, Object.keys(C.DATA[v][1])[0]));
      else if (k === "city") setMany(at(raw.country, v)); else set(k, v);
      if (k === "tick") tock("item");
      if (k !== "size") { draw(); el.querySelector("#s-" + k)?.focus({ preventScroll: true }); } if (k === "sound") play();
    });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
      if (d.font) { set("font", d.font); draw(); el.querySelector(`[data-font="${d.font}"]`).focus({ preventScroll: true }); return; }
      if (d.look) { if (d.look !== raw.look) setLook(d.look); return; }
      if (d.act === "play") return play(); if (d.act === "side") return openSidebar(); if (d.act === "full") return api?.tabs?.create ? api.tabs.create({ url: url("looks/newtab.html") }) : open("newtab.html"); if (d.act === "gps") return gps(); if (d.act === "widgets") return native.openWidgets();
      if (d.act === "map") { const p = raw.lat != null ? `?lat=${raw.lat}&lng=${raw.lng}` : ""; api?.tabs?.create ? api.tabs.create({ url: url("map.html" + p) }) : open("../map.html" + p); return; }
      if (d.act === "city") setMany(native ? at("Egypt", "Cairo") : { useCoords: false, locationName: "", locationSource: "city", locationTab: "city" });
      else if (d.seg) { set(d.seg, JSON.parse(d.v)); if (d.seg === "language" || d.seg === "arabicDigits") return location.reload ? native.setLook(raw.look) : 0; } else if (d.step) set(d.step, clamp(S[d.step] + +d.d, +d.a, +d.b)); else if (d.pr) { const a = allOn(); set("prayers", T.PRAYERS.filter((p) => (p === d.pr ? !a.includes(p) : a.includes(p)))); } else return;
      draw(); el.querySelector(d.seg ? `[data-seg="${d.seg}"][data-v='${d.v}']` : d.step ? `[data-step="${d.step}"][data-d="${d.d}"]` : d.pr ? `[data-pr="${d.pr}"]` : "#s-city")?.focus({ preventScroll: true });
    });
  }

  function keys(map) { addEventListener("keydown", (e) => { if (e.repeat && e.key === " ") return e.preventDefault(); if (e.ctrlKey || e.metaKey || e.altKey || (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.key !== "Escape")) return; const k = e.key === " " ? "Space" : e.key; if (!map[k]) return; const b = e.target.closest?.("button,[role=button]"); if (k === "Space" && b && !("tap" in b.dataset)) return; e.preventDefault(); map[k](e); }); }

  /** Optional Arabic-Indic numerals, applied to whatever the look writes. */
  function digits() {
    if (!ar() || !raw.arabicDigits) return; const D = "٠١٢٣٤٥٦٧٨٩";
    const fix = (n) => { if (n.nodeType === 3) { if (/[0-9]/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/[0-9]/g, (d) => D[d]); } else if (n.nodeName !== "SCRIPT" && n.nodeName !== "STYLE") n.childNodes.forEach(fix); };
    fix(document.body); new MutationObserver((l) => l.forEach((m) => (m.type === "characterData" ? fix(m.target) : m.addedNodes.forEach(fix)))).observe(document.body, { childList: true, characterData: true, subtree: true });
  }
  /** Tells the app which screen is open (for the back button) and what colour the status bar should be. */
  let tinted = ""; const shown = (v) => native?.viewChanged(v || "home");
  const tint = (bg, dark) => { if (native && tinted !== bg + dark) { tinted = bg + dark; native.themeColor(bg, dark); } };
  /** Sideways swipes over a reading area. Taps still count. */
  function swipe(el, step) {
    if (!native) return; let x = 0, y = 0, moved = 0;
    el.addEventListener("touchstart", (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", (e) => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6) { moved = Date.now(); step((dx < 0 ? 1 : -1) * (ar() ? -1 : 1)); } }, { passive: true });
    el.addEventListener("click", (e) => { if (Date.now() - moved < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  }

  /* ---------- start ---------- */
  async function start(fn) {
    const root = document.documentElement; root.classList.toggle("tab", !native && !inPopup && !q.has("embed")); root.classList.toggle("phone", !!native);
    const [r, az] = await Promise.all([read(), globalThis.__ZAKKIR_AZKAR__ || fetch(url("azkar.json")).then((x) => x.json())]);
    raw = { ...RAW, ...r }; if (!r.look && store) raw.look = "classic"; if (ar()) { root.lang = "ar"; root.dir = "rtl"; }
    for (const c of CATS) DATA[c.id] = (az[c.ar] || []).flat().filter((x) => x?.content && !["stop", "-", "—"].includes(String(x.content).trim().toLowerCase())).map((x, i) => clean(x, c.id, i));
    if (q.has("theme")) raw.inkTheme = q.get("theme"); // previews
    rollDay(); document.querySelectorAll("[data-t]").forEach((e) => (e.textContent = t(e.textContent)));
    if (native) { native.onBack = () => (globalThis.Z.go("home"), true); native.onExactAlarms = () => emit("form"); syncAlerts(); digits(); }
    else if (!T.place(raw, C)) note = `We don’t know where ${raw.city} is. Choose the nearest city.`;
    api?.storage?.onChanged?.addListener((ch, area) => {
      if (area !== "local") return; let hit = false, prog = false; const mine = ch.azkarProgress?.newValue?.by === ME;
      for (const k in ch) if (k in RAW || k === "locationSource") {
        const az = /^azkar(Progress|Done|History)$/.test(k); if ((az && mine) || Date.now() - (wrote[k] || 0) < 400) continue; const v = ch[k].newValue ?? RAW[k]; if (JSON.stringify(v) === JSON.stringify(raw[k])) continue; raw[k] = v; if (az) prog = true; else hit = true; }
      if (prog) { rollDay(); emit("progress"); } if (hit) { dayCache.clear(); emit("state", "remote"); emit("tick"); }
    });
    setInterval(() => { if (P.day !== localKey()) { rollDay(); emit("progress"); } emit("tick"); }, 1000);
    const font = () => (root.dataset.font = fontNow()); font(); on("state", font);
    fn(); if (note) globalThis.Z.go?.("settings");
  }

  globalThis.Z = { t, name, adhkar, ar, shown, tint, swipe, native: !!native, S, set, setMany, write, on, emit, start, PRAYERS: T.PRAYERS, CATS, DATA, place, today, addDays, keyOf, now, times, sunAt, status, fmt, dur, hijri, dfmt, fast, fastText, monthDays, cat, session, addCounts, counter, autoCat, week, isSaved, toggleSaved, tock, buzz: () => native?.haptic("light"), text: write_, plainText: show, history, esc, fit, rng, play, icon, settings, keys, clamp, lerp, mod, q, url, openSidebar, inPopup, hasSidebar: !!api?.sidebarAction?.open, $: (s, r = document) => r.querySelector(s), $$: (s, r = document) => [...r.querySelectorAll(s)], reduced: matchMedia("(prefers-reduced-motion:reduce)").matches };
})();
