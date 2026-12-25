// The widget settings. One page for every look and for Classic, opened with
// ZakkirNative.openWidgets(). The pictures come from the native side, which
// draws them with the same code as the real widgets.
(function () {
  var native = window.ZakkirNative;
  var AR = {
    Widgets: "الأدوات", Close: "إغلاق", Add: "أضف", "Next prayer": "الصلاة القادمة", Azkar: "الأذكار", Tasbih: "تسبيح", "Count on the Tasbih widget": "العدد في أداة التسبيح", "33 of each": "33 لكل ذكر", "100 of each": "100 لكل ذكر", "Today’s prayers": "صلوات اليوم", "Clock and prayers": "الساعة والصلوات",
    "To add one, hold an empty spot on your home screen, then choose Widgets.": "لإضافة أداة، اضغط مطولًا على مكان فارغ في الشاشة الرئيسية ثم اختر الأدوات.",
    "Choose your location first, and the widgets will appear here.": "حدد موقعك أولًا لتظهر الأدوات هنا.",
    "Widgets work in the installed app only.": "تعمل الأدوات في التطبيق المثبّت فقط.",
    Theme: "السمة", "Same as the app": "مثل التطبيق", Looks: "المظاهر", Ink: "الحبر", Classic: "الكلاسيكي", "Darker after Maghrib": "ألوان داكنة بعد المغرب",
    "Date on the widgets": "التاريخ في الأدوات", Both: "كلاهما", Hijri: "هجري", Gregorian: "ميلادي", None: "بدون",
  };
  var NAMES = {
    daylight: ["Daylight", "ضوء النهار"], flood: ["Flood", "الفيض"], line: ["Line", "الخط"], grove: ["Grove", "البستان"],
    "ink:sun": ["Yellow", "أصفر"], "ink:mint": ["Mint", "نعناعي"], "ink:sky": ["Sky", "سماوي"], "ink:rose": ["Rose", "وردي"], "ink:lilac": ["Lilac", "ليلكي"], "ink:lime": ["Lime", "ليموني"],
    "ink:clay": ["Clay", "طيني"], "ink:paper": ["White", "أبيض"], "ink:night": ["Night", "ليلي"], "ink:forest": ["Forest", "غابة"], "ink:plum": ["Plum", "برقوقي"], "ink:black": ["Black", "أسود"],
    "classic:frutiger": ["Frutiger Aero", "مروج"], "classic:frutiger-dark": ["Frutiger Space", "مجرّة"], "classic:liquidglass": ["Liquid Glass", "زجاج"], "classic:sakura": ["Sakura", "أزهار"], "classic:light": ["Light", "فاتح"],
    "classic:dark": ["Dark", "داكن"], "classic:onyx": ["Onyx", "أسود حالك"], "classic:mushaf": ["Mushaf", "مصحف"], "classic:layl": ["Layl", "ليل"], "classic:zellige": ["Zellige", "زليج"],
  };
  var CSS = ".zw{position:fixed;inset:0;z-index:9999;overflow:auto;overscroll-behavior:contain;background:#f5f6f8;color:#14171d;font:500 16px/1.4 system-ui,sans-serif;--line:#d9dde4;--card:#fff;--on:#14171d;--off:#fff}" +
    ".zw.dark{background:#101318;color:#f2f4f7;--line:#333a46;--card:#1b2029;--on:#f2f4f7;--off:#14171d}.zw *{box-sizing:border-box}.zw button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}" +
    ".zw button:focus-visible,.zw input:focus-visible{outline:3px solid currentColor;outline-offset:3px}" +
    ".zw header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;height:56px;padding-inline:20px 10px;background:inherit}.zw h2{margin:0;font-size:21px;font-weight:700}.zw header button{display:grid;place-items:center;width:44px;height:44px;border-radius:14px}" +
    ".zw main{max-width:560px;margin:auto;padding:4px 20px 40px}.zw h3{margin:28px 0 10px;font-size:16px;font-weight:700}.zw h4{margin:18px 0 8px;font-size:14px;font-weight:500;opacity:.75}" +
    ".zw .see{display:grid;grid-template-columns:1fr 1fr;gap:16px 14px}.zw figure{margin:0;text-align:center}.zw .wide,.zw .mid{grid-column:1/-1}.zw .mid{justify-self:center;width:calc(50% - 7px)}.zw figure img{display:block;width:100%;height:auto;aspect-ratio:var(--r)}" +
    ".zw figcaption{display:flex;justify-content:center;align-items:center;gap:10px;min-height:44px;font-size:14px}.zw figcaption button{min-height:36px;padding:0 16px;border-radius:18px;background:var(--on);color:var(--off);font-weight:600}" +
    ".zw .say{margin:0;font-size:14px;opacity:.75}.zw .pick{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px 10px}.zw .pick button{align-self:start;font-size:13px;line-height:1.25;text-align:center}" +
    ".zw .pick i{position:relative;display:block;height:46px;margin-bottom:6px;border-radius:12px;overflow:hidden;background:var(--a);box-shadow:inset 0 0 0 1px rgb(128 128 128/.35)}.zw .pick i::before{content:'';position:absolute;inset:58% 0 0;background:var(--b)}.zw .pick i::after{content:'';position:absolute;inset-inline-start:60%;top:22%;width:12px;height:12px;border-radius:50%;background:var(--c)}" +
    ".zw .pick [aria-pressed=true] i{outline:3px solid var(--on);outline-offset:2px}.zw .same{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:52px;padding:0 16px!important;border-radius:14px;background:var(--card)!important;box-shadow:inset 0 0 0 1px var(--line);font-weight:600!important;text-align:start}.zw .same[aria-pressed=true]{box-shadow:inset 0 0 0 3px var(--on)}" +
    ".zw .seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;border-radius:14px;background:var(--card);box-shadow:inset 0 0 0 1px var(--line);overflow:hidden}.zw .seg button{min-height:46px;font-size:14px;text-align:center}.zw .seg [aria-pressed=true]{background:var(--on);color:var(--off);font-weight:600}" +
    ".zw label{display:flex;align-items:center;justify-content:space-between;min-height:48px;margin-top:10px}.zw input{width:24px;height:24px;accent-color:var(--on)}";

  var panel = null, s = {}, got = null, back = null, from = "home";
  var ar = function () { return s.language === "ar"; };
  var t = function (text) { return (ar() && AR[text]) || text; };
  var button = function (data, on, inner, cls) { return '<button type="button" class="' + (cls || "") + '" ' + data + ' aria-pressed="' + !!on + '">' + inner + "</button>"; };

  function draw() {
    var theme = s.widgetTheme || "app", date = s.widgetDate || "both", list = (got && got.themes) || [], images = got && got.images;
    var see = function (id, label, ratio, cls) {
      return "<figure" + ' class="' + (cls || (ratio === 1 ? "" : "wide")) + '"' + ">" + '<img alt="" style="--r:' + ratio + '" src="data:image/png;base64,' + images[id] + '"><figcaption>' + t(label) + (got.canPin ? '<button type="button" data-pin="' + id + '" aria-label="' + t("Add") + " " + t(label) + '">' + t("Add") + "</button>" : "") + "</figcaption></figure>";
    };
    var group = function (label, start) {
      return "<h4>" + t(label) + '</h4><div class="pick">' + list.filter(function (x) { return start ? x.id.indexOf(start) === 0 : x.id.indexOf(":") < 0; }).map(function (x) {
        return button('data-theme-id="' + x.id + '"', theme === x.id, '<i style="--a:' + x.swatch[0] + ";--b:" + x.swatch[1] + ";--c:" + x.swatch[2] + '"></i>' + (NAMES[x.id] || [x.id, x.id])[ar() ? 1 : 0]);
      }).join("") + "</div>";
    };
    var chosen = list.find(function (x) { return x.id === theme; });
    var top = !got ? '<div class="see" style="min-height:300px"></div>'
      : images ? '<div class="see">' + see("next", "Next prayer", 1) + see("azkar", "Azkar", 1) + see("day", "Today’s prayers", 2.1) + see("clock", "Clock and prayers", 1.4) + see("tasbih", "Tasbih", 1, "mid") + "</div>" + (got.canPin ? "" : '<p class="say">' + t("To add one, hold an empty spot on your home screen, then choose Widgets.") + "</p>")
        : '<p class="say">' + t(s.locationSet || s.lat != null ? "Widgets work in the installed app only." : "Choose your location first, and the widgets will appear here.") + "</p>";
    panel.querySelector("main").innerHTML = top +
      "<h3>" + t("Theme") + "</h3>" + button('data-theme-id="app"', theme === "app", t("Same as the app"), "same") +
      group("Looks", "") + group("Ink", "ink:") + (chosen && chosen.night ? "<label>" + t("Darker after Maghrib") + '<input type="checkbox" data-night' + (s.widgetNight ? " checked" : "") + "></label>" : "") + group("Classic", "classic:") +
      "<h3>" + t("Date on the widgets") + '</h3><div class="seg" role="group">' + [["both", "Both"], ["hijri", "Hijri"], ["gregorian", "Gregorian"], ["none", "None"]].map(function (d) { return button('data-date="' + d[0] + '"', date === d[0], t(d[1])); }).join("") + "</div>" +
      "<h3>" + t("Count on the Tasbih widget") + '</h3><div class="seg" role="group">' + [33, 100].map(function (n) { return button('data-count="' + n + '"', (s.widgetTasbih === 100 ? 100 : 33) === n, t(n + " of each")); }).join("") + "</div>";
  }

  function save(patch, focus) {
    Object.assign(s, patch);
    native.saveSettings(patch);
    native.widgetPreviews();
    draw();
    var el = panel.querySelector(focus);
    if (el) el.focus({ preventScroll: true });
  }

  function close() {
    if (!panel) return false;
    panel.remove();
    panel = null;
    native.onBack = back;
    native.viewChanged(from);
    return true;
  }

  native.onWidgetPreviews = function (message) { got = message; if (panel) draw(); };

  native.openWidgets = function () {
    if (panel) return;
    native.loadSettings().then(function (settings) {
      if (panel) return;
      s = settings;
      if (!s.language) s.language = document.documentElement.lang === "ar" ? "ar" : "en";
      panel = document.createElement("div");
      panel.className = "zw" + (native.dark ? " dark" : "");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-label", t("Widgets"));
      panel.dir = ar() ? "rtl" : "ltr";
      panel.innerHTML = "<style>" + CSS + "</style><header><h2>" + t("Widgets") + '</h2><button type="button" data-shut aria-label="' + t("Close") + '"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><main></main>';
      panel.addEventListener("click", function (e) {
        e.stopPropagation(); // the page underneath listens for some of the same names
        var b = e.target.closest("button");
        if (!b) return;
        var d = b.dataset;
        if ("shut" in d) close();
        else if (d.themeId) save({ widgetTheme: d.themeId }, '[data-theme-id="' + d.themeId + '"]');
        else if (d.date) save({ widgetDate: d.date }, '[data-date="' + d.date + '"]');
        else if (d.count) save({ widgetTasbih: +d.count }, '[data-count="' + d.count + '"]');
        else if (d.pin) native.pinWidget(d.pin);
      });
      panel.addEventListener("change", function (e) { e.stopPropagation(); if ("night" in e.target.dataset) save({ widgetNight: e.target.checked }, "[data-night]"); });
      panel.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") close(); });
      draw();
      document.body.appendChild(panel);
      panel.querySelector("[data-shut]").focus({ preventScroll: true });
      back = native.onBack;
      from = native.view;
      native.onBack = close;
      native.viewChanged("widgets");
      native.widgetPreviews();
    });
  };
})();
