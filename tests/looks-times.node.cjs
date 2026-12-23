// Same file as looks/times.test.cjs in the Firefox extension. Reference values: api.aladhan.com, December 2026 and Ramadan 1447.
const test = require("node:test"), assert = require("node:assert/strict");
const T = require("../web/looks/times.js"), C = require("../web/looks/cities.js");
const day = (y, m, d) => new Date(Date.UTC(y, m - 1, d, 12));
const at = (country, city, method, date, asr) => { const t = T.compute(date, C.find(country, city), method, asr); return ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"].map((p) => T.hhmm(t[p])).join(" "); };

test("Cairo, Egyptian Authority", () => assert.equal(at("Egypt", "Cairo", 5, day(2026, 12, 23)), "05:15 06:48 11:54 14:42 17:00 18:24"));
test("Umm al-Qura delays Isha to two hours after Maghrib in Ramadan", () => {
  const isha = (d) => { const t = T.compute(d, C.find("Saudi Arabia", "Mecca"), 4); return t.Isha - t.Maghrib; };
  assert.equal(isha(day(2026, 3, 5)), 120); assert.equal(isha(day(2026, 3, 25)), 90);
});
test("Morocco has been on UTC+0 since 20 September 2026", () => { assert.equal(T.offset(day(2026, 9, 1), "Africa/Casablanca"), 60); assert.equal(T.offset(day(2026, 12, 23), "Africa/Casablanca"), 0); });
test("Stockholm in June still has a Fajr and an Isha", () => { const t = T.compute(day(2026, 6, 21), C.find("Sweden", "Stockholm"), 3); assert.ok(t.Fajr < t.Sunrise && t.Isha > t.Maghrib); });
test("an unknown city has no place, coordinates always do", () => { assert.equal(T.place({ city: "Nowhere", country: "Egypt" }, C), null); assert.equal(T.place({ useCoords: true, lat: 30, lng: 31 }, C).lat, 30); });
