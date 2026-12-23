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
      w.Z.go("azkar"); await wait(30);
      [...d.querySelectorAll("[data-tap]")].find((e) => e.getBoundingClientRect().width > 0).click(); await wait(20);
      r.counted = Object.values(w.saved.azkarCounts || {}).reduce((a, b) => a + b, 0);
      r.view = w.sent.filter((m) => m.type === "view-change").at(-1)?.view;
      w.ZakkirNative.receive({ type: "back" }); await wait(20);
      r.afterBack = w.sent.filter((m) => m.type === "view-change").at(-1)?.view;
      const s = w.sent.filter((m) => m.type === "schedule-notifications").at(-1); r.days = Object.keys(s.settings.upcomingTimings).length; r.fajr = s.times.Fajr;
      for (const v of ["month", "settings"]) { w.Z.go(v); await wait(20); }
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
    assert.equal(r.counted, 1, `${look}: one tap is one count, saved where Classic reads it`);
    assert.notEqual(r.view, "home", look); assert.equal(r.afterBack, "home", look);
    assert.equal(r.days, 61, look); assert.match(r.fajr, /^\d\d:\d\d$/, look);
    assert.ok(r.haptic && r.tint, look);
  }
  assert.equal(result.daylight.dir, "rtl"); assert.equal(result.flood.dir, ""); // every second look runs in Arabic
});
