// Prayer times, sun position and time zones, worked out on the device.
// Shared by the background script and every page. No DOM, no storage.
(function (root) {
  const RAD = Math.PI / 180, DAY = 864e5;
  const sin = (d) => Math.sin(d * RAD), cos = (d) => Math.cos(d * RAD), tan = (d) => Math.tan(d * RAD);
  const asin = (x) => Math.asin(x) / RAD, acos = (x) => Math.acos(x) / RAD, atan2 = (y, x) => Math.atan2(y, x) / RAD;
  const mod = (a, n) => ((a % n) + n) % n;
  const PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"];
  const METHODS = {
    5: { name: "Egyptian Authority", fajr: 19.5, isha: 17.5 },
    4: { name: "Umm al-Qura, Mecca", fajr: 18.5, ishaMin: 90, ramadanIshaMin: 120 },
    3: { name: "Muslim World League", fajr: 18, isha: 17 },
    2: { name: "ISNA, North America", fajr: 15, isha: 15 },
    8: { name: "Gulf Region", fajr: 19.5, ishaMin: 90 },
    13: { name: "Diyanet, Turkey", fajr: 18, isha: 17, tune: { Sunrise: -7, Dhuhr: 5, Asr: 4, Maghrib: 7 } },
  };

  const deviceTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  // Zones that changed their rules in 2026, for browsers whose time zone data is older than that.
  const MOVED = {
    "Africa/Casablanca": [Date.UTC(2026, 8, 20, 1), "Etc/GMT"], "Africa/El_Aaiun": [Date.UTC(2026, 8, 20, 1), "Etc/GMT"],
    "America/Edmonton": [Date.UTC(2026, 2, 8, 9), "Etc/GMT+6"], "America/Vancouver": [Date.UTC(2026, 2, 8, 10), "Etc/GMT+7"],
  };
  const fmts = new Map();
  function parts(date, tz) {
    const moved = MOVED[tz]; if (moved && +date >= moved[0]) tz = moved[1];
    let f = fmts.get(tz);
    if (!f) fmts.set(tz, (f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })));
    const o = {};
    for (const p of f.formatToParts(date)) o[p.type] = +p.value;
    return o;
  }
  // Days are Date objects at 12:00 UTC, so adding 24 hours is always "the next day".
  const dayAt = (tz, date = new Date()) => { const p = parts(date, tz); return new Date(Date.UTC(p.year, p.month - 1, p.day, 12)); };
  const minutesAt = (tz, date = new Date()) => { const p = parts(date, tz); return p.hour * 60 + p.minute + p.second / 60; };
  const offsets = new Map();
  function offset(day, tz) { // minutes east of UTC on that day
    const k = tz + +day;
    if (!offsets.has(k)) { const p = parts(day, tz); offsets.set(k, Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - day) / 6e4)); }
    return offsets.get(k);
  }

  function sun(jd) {
    const D = jd - 2451545, g = mod(357.529 + 0.98560028 * D, 360), q = mod(280.459 + 0.98564736 * D, 360);
    const L = mod(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    return { decl: asin(sin(e) * sin(L)), eqt: q / 15 - mod(atan2(cos(e) * sin(L), cos(L)) / 15, 24) };
  }
  /** Minutes after local midnight for each time on `day` at `place` {lat,lng,tz}. asr: 1 standard, 2 Hanafi. */
  function compute(day, place, methodId = 5, asr = 1) {
    const M = METHODS[methodId] || METHODS[5], { lat, lng } = place, jd = +day / DAY + 2440587.5 - 0.5 - lng / 360;
    const noon = (t) => { let n = 12 - sun(jd + t / 24).eqt; return mod(n, 24); };
    const at = (ang, t, dir) => { const d = sun(jd + t / 24).decl; return noon(t) + (dir * acos((-sin(ang) - sin(d) * sin(lat)) / (cos(d) * cos(lat)))) / 15; };
    const asrAngle = -Math.atan(1 / (asr + tan(Math.abs(lat - sun(jd + 13 / 24).decl)))) / RAD;
    const r = { Fajr: at(M.fajr, 5, -1), Sunrise: at(0.833, 6, -1), Dhuhr: noon(12), Asr: at(asrAngle, 13, 1), Maghrib: at(0.833, 18, 1), Isha: M.ishaMin ? 0 : at(M.isha, 18, 1) };
    // Far north or south the sun may never get low enough: use a share of the night instead.
    const night = 24 - (r.Maghrib - r.Sunrise), cap = (deg) => (night * deg) / 60;
    if (!(r.Sunrise - r.Fajr <= cap(M.fajr))) r.Fajr = r.Sunrise - cap(M.fajr);
    if (M.ishaMin) r.Isha = r.Maghrib + (M.ramadanIshaMin && hijri(day).m === 9 ? M.ramadanIshaMin : M.ishaMin) / 60;
    else if (!(r.Isha - r.Maghrib <= cap(M.isha))) r.Isha = r.Maghrib + cap(M.isha);
    const shift = offset(day, place.tz) - lng * 4;
    for (const k in r) r[k] = Math.round(r[k] * 60 + shift) + (M.tune?.[k] || 0);
    r.decl = sun(jd + 0.5).decl;
    return r;
  }
  function sunAt(m, t, lat) {
    const H = (m - t.Dhuhr) / 4;
    return asin(sin(lat) * sin(t.decl) + cos(lat) * cos(t.decl) * cos(H));
  }
  /** Where the user is, from the stored settings. Null when the city is one we have no coordinates for. */
  function place(s, cities = root.ZakkirCities) {
    if (s.useCoords && s.lat != null && s.lng != null) return { name: s.locationName || `${(+s.lat).toFixed(2)}, ${(+s.lng).toFixed(2)}`, lat: +s.lat, lng: +s.lng, tz: deviceTz() };
    const c = cities?.find(s.country || "Egypt", s.city || "Cairo"); if (c) return c;
    const g = s.cityGeo; return g && g.city === s.city && g.country === s.country ? { name: s.city, country: s.country, lat: g.lat, lng: g.lng, tz: deviceTz() } : null;
  }
  const hhmm = (m) => { m = mod(Math.round(m), 1440); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
  const localDay = (date) => new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12));
  const text = (t, shift) => Object.fromEntries([...PRAYERS, "Sunrise"].map((p) => [p, hhmm(t[p] + shift)]));
  /** "HH:MM" as a clock at that place shows it. */
  const timings = (place, methodId, asr, date = new Date()) => text(compute(localDay(date), place, methodId, asr), 0);
  /** "HH:MM" on this browser's own clock, which is what alarms are compared against. */
  function alarmTimings(place, methodId, asr, date = new Date()) {
    const day = localDay(date), noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
    return text(compute(day, place, methodId, asr), -noon.getTimezoneOffset() - offset(day, place.tz));
  }

  const HM = ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhirah", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhul Qadah", "Dhul Hijjah"];
  const hf = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" });
  function hijri(day, adjust = 0) {
    const o = {}; for (const p of hf.formatToParts(new Date(+day + adjust * DAY))) o[p.type] = parseInt(p.value, 10);
    return { d: o.day, m: o.month, y: o.year, name: HM[o.month - 1], text: `${o.day} ${HM[o.month - 1]} ${o.year}` };
  }
  const api = { PRAYERS, METHODS, HM, compute, sunAt, place, deviceTz, dayAt, minutesAt, offset, timings, alarmTimings, localDay, hhmm, hijri, mod };
  if (typeof module === "object" && module.exports) module.exports = api; else root.ZakkirTimes = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
