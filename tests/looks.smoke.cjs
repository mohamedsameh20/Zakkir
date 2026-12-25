// Boots every look from looks.generated.ts in headless Chromium with a fake
// native bridge, all on one page so it takes a single browser start.
// Needs `npm run generate-renderer` first. Skips when no browser is found.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { execFileSync } = require("node:child_process");

const source = fs.readFileSync(path.join(__dirname, "..", "looks.generated.ts"), "utf8");
const pick = (name) => JSON.parse(new RegExp(`export const ${name}[^=]*= (.*);\\n`).exec(source)[1]);

const chrome = [process.env.CHROME_BIN, "chromium", "chromium-browser", "google-chrome", "google-chrome-stable"].filter(Boolean)
  .find((bin) => { try { execFileSync(bin, ["--version"], { stdio: "ignore" }); return true; } catch { return false; } });

const HEAD = `<script>
window.errors = []; window.saved = { look: "x", language: "LANG", lat: 30.0444, lng: 31.2357, locationName: "Cairo, Egypt", locationSet: true }; window.sent = [];
addEventListener("error", (e) => errors.push(String(e.message)));
addEventListener("unhandledrejection", (e) => errors.push("rejection: " + (e.reason && e.reason.message)));
window.ReactNativeWebView = { postMessage(raw) { const m = JSON.parse(raw); sent.push(m); if (m.type === "save-settings") Object.assign(saved, m.patch); if (m.type === "load-settings") setTimeout(() => ZakkirNative.receive({ type: "settings", value: { ...saved }, locale: "en" }), 0); } };
</script>`;

const TAIL = `<script>
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
addEventListener("load", async () => {
  await wait(300); const out = {};
  for (const f of document.querySelectorAll("iframe")) {
    const w = f.contentWindow, d = f.contentDocument, r = (out[f.title] = {});
    try {
      r.minutes = w.Z.CATS.map((c) => { // as shown, and what it would be with and without the adhkar said a hundred times
        const s = w.Z.session(c.id), sum = (its) => Math.max(1, Math.round(its.reduce((a, x) => a + x.letters / 10 + ((x.n - 1) * x.letters) / 14, 0) / 60));
        return [c.id, s.minutes, sum(s.items), sum(s.items.filter((x) => x.n < 100))];
      });
      w.Z.go("azkar"); await wait(30);
      [...d.querySelectorAll("[data-tap]")].find((e) => e.getBoundingClientRect().width > 0).click(); await wait(20);
      r.counted = Object.values(w.saved.azkarCounts || {}).reduce((a, b) => a + b, 0);
      r.view = w.sent.filter((m) => m.type === "view-change").at(-1)?.view;
      w.ZakkirNative.receive({ type: "back" }); await wait(20);
      r.afterBack = w.sent.filter((m) => m.type === "view-change").at(-1)?.view;
      const s = w.sent.filter((m) => m.type === "schedule-notifications").at(-1); r.days = Object.keys(s.settings.upcomingTimings).length; r.fajr = s.times.Fajr;
      for (const v of ["month", "settings"]) { w.Z.go(v); await wait(20); }
      w.ZakkirNative.receive({ type: "open", screen: "azkar" }); await wait(20); // a tapped widget, with settings open
      const view = () => w.sent.filter((m) => m.type === "view-change").at(-1)?.view;
      r.fromWidget = view();
      w.Z.go("settings"); await wait(20); const hidden = !d.querySelector("[data-exact]"); // exact alarms, off and then on again
      w.ZakkirNative.receive({ type: "exact-alarms", allowed: false }); d.querySelector("[data-exact]").click();
      r.exact = hidden && w.sent.at(-1).type === "ask-exact-alarms"; w.ZakkirNative.receive({ type: "exact-alarms", allowed: true }); r.exact &&= !d.querySelector("[data-exact]");
      d.querySelector("[data-act=widgets]").click(); await wait(60); // the widget settings
      r.widgets = view(); r.asked = w.sent.some((m) => m.type === "widget-previews"); d.querySelector('.zw [data-date="hijri"]').click(); await wait(20);
      r.widgetDate = w.saved.widgetDate; w.ZakkirNative.receive({ type: "back" }); await wait(20); r.widgetsShut = !d.querySelector(".zw") && view() !== "home";
      w.ZakkirNative.receive({ type: "back" }); await wait(20); r.home = view();
      const T = "تسابيح|0", had = { ...w.saved.azkarCounts }; // counted on the Tasbih widget, twice
      for (const n of [40, 70]) { w.ZakkirNative.receive({ type: "add-counts", counts: { [T]: n } }); await wait(20); (r.tasbih ||= []).push(w.saved.azkarCounts[T]); }
      r.kept = Object.keys(had).length > 0 && Object.entries(had).every(([k, n]) => w.saved.azkarCounts[k] === n); r.inPage = w.Z.session("tasbih").countOf(w.Z.session("tasbih").items[0]);
      r.haptic = w.sent.some((m) => m.type === "haptic"); r.tint = w.sent.some((m) => m.type === "theme-color"); r.dir = d.documentElement.dir;
    } catch (e) { w.errors.push("harness: " + e.message); }
    r.errors = w.errors;
  }
  document.body.innerHTML = '<pre id="result">' + JSON.stringify(out).replace(/</g, "&lt;") + "</pre>";
});
</script>`;

test("every look boots, counts, saves, schedules two months of alerts and handles back", (t) => {
  if (!chrome) return t.skip("no Chromium/Chrome found (set CHROME_BIN)");
  const looks = pick("lookHtml"), shared = pick("sharedData"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "zakkir-looks-"));
  const frames = Object.keys(looks).map((look, i) => {
    fs.writeFileSync(path.join(dir, `${look}.html`), looks[look].replace("/*SHARED*/", () => shared).replace("<head>", () => "<head>" + HEAD.replace("LANG", i % 2 ? "ar" : "en")));
    return `<iframe title="${look}" src="${look}.html" width="390" height="800"></iframe>`;
  });
  fs.writeFileSync(path.join(dir, "index.html"), `<!doctype html><meta charset="utf-8">${frames.join("")}${TAIL}`);
  const dom = execFileSync(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--force-prefers-reduced-motion", "--allow-file-access-from-files", `--user-data-dir=${path.join(dir, "profile")}`, "--window-size=1600,900", "--virtual-time-budget=2500", "--dump-dom", `file://${path.join(dir, "index.html")}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 60000, maxBuffer: 64 * 1024 * 1024 });
  const result = JSON.parse(/<pre id="result">([\s\S]*?)<\/pre>/.exec(dom)[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
  assert.deepEqual(Object.keys(result), ["ink", "daylight", "flood", "line", "grove"]);
  for (const [look, r] of Object.entries(result)) {
    assert.deepEqual(r.errors, [], look);
    for (const [id, shown, , short] of r.minutes) assert.equal(shown, short, `${look}: the minutes of ${id} leave out the adhkar said a hundred times`);
    if (process.env.SHOW_MINUTES && look === "ink") console.log(r.minutes.map(([id, , all, short]) => `${id}: ${all} -> ${short} min`).join("\n"));
    assert.equal(r.counted, 1, `${look}: one tap is one count, saved where Classic reads it`);
    assert.notEqual(r.view, "home", look); assert.equal(r.afterBack, "home", look);
    assert.equal(r.fromWidget, r.view, `${look}: the azkar widget opens the reading screen`);
    assert.ok(r.exact, `${look}: the exact timing button shows only while it is needed`);
    assert.deepEqual([r.widgets, r.asked, r.widgetDate, r.widgetsShut, r.home], ["widgets", true, "hijri", true, "home"], `${look}: widget settings open, save and go back one step`);
    assert.equal(r.days, 61, look); assert.match(r.fajr, /^\d\d:\d\d$/, look);
    assert.deepEqual([r.tasbih, r.kept, r.inPage], [[40, 100], true, 100], `${look}: taps on the Tasbih widget are added, up to the count, and nothing else is lost`);
    assert.ok(r.haptic && r.tint, look);
  }
  assert.equal(result.daylight.dir, "rtl"); assert.equal(result.flood.dir, ""); // every second look runs in Arabic
});
