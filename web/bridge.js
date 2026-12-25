// Bridge between this page and the native shell (App.tsx). Every message in
// either direction goes through window.ZakkirNative; src/bridge.ts types the
// same protocol on the native side, so change both together.
//
// Page -> native: ZakkirNative.<method>() posts a JSON message.
// Native -> page: the shell injects ZakkirNative.receive({ type, ... }).
(function () {
  function post(message) {
    try { window.ReactNativeWebView.postMessage(JSON.stringify(message)); } catch (_) {}
  }

  var pendingSettings = null;

  // A widget was tapped. Z.go exists once a look has started, which can be a
  // moment after its settings arrive. Classic has no Z: its home screen already
  // shows the azkar of the hour, so going back there is enough.
  function openScreen(screen, tries) {
    if (screen === "widgets") native.openWidgets(); // web/widgets.js, the same for every look
    else if (window.Z && window.Z.go) window.Z.go(screen);
    else if (window.Z) { if (tries) setTimeout(function () { openScreen(screen, tries - 1); }, 50); }
    else if (native.onBack) native.onBack();
  }

  // Counted on the Tasbih widget. The page is asked once it has loaded its own counts.
  function addCounts(counts, tries) {
    var add = window.Z ? window.Z.go && window.Z.addCounts : native.onAddCounts;
    if (add) add(counts);
    else if (tries) setTimeout(function () { addCounts(counts, tries - 1); }, 50);
  }

  var native = {
    // Device locale, delivered with the settings. Empty until then.
    locale: "",
    // Set by the page: returns true when it handled the back press itself.
    onBack: null,
    // The screen and status bar the page last reported.
    view: "home",
    dark: false,
    // Whether Android may ring at the exact minute. The page shows a button when it may not.
    exactAlarms: true,
    onExactAlarms: null,
    onAddCounts: null, // Classic only; the looks have Z.addCounts

    loadSettings: function () {
      return new Promise(function (resolve) {
        var done = false;
        // Resolve with defaults if the shell never answers.
        var timer = setTimeout(function () { finish({}); }, 3000);
        function finish(value) {
          if (done) return;
          done = true;
          clearTimeout(timer);
          pendingSettings = null;
          resolve(value || {});
        }
        pendingSettings = finish;
        post({ type: "load-settings" });
      });
    },
    saveSettings: function (patch) { post({ type: "save-settings", patch: patch }); },
    scheduleNotifications: function (times, settings) {
      post({ type: "schedule-notifications", times: times || {}, settings: settings || {} });
    },
    haptic: function (kind) { post({ type: "haptic", kind: kind || "light" }); },
    themeColor: function (bg, isDark) { native.dark = !!isDark; post({ type: "theme-color", bg: bg, isDark: isDark }); },
    // Opens another look (or this one again, after a language change).
    setLook: function (look) { post({ type: "set-look", look: look }); },
    viewChanged: function (view) { native.view = view; post({ type: "view-change", view: view }); },
    // Answered with a widget-previews message, see web/widgets.js.
    widgetPreviews: function () { post({ type: "widget-previews" }); },
    pinWidget: function (widget) { post({ type: "pin-widget", widget: widget }); },

    receive: function (message) {
      if (!message) return;
      if (message.type === "settings") {
        native.exactAlarms = message.exactAlarms !== false;
        if (message.locale) native.locale = String(message.locale);
        if (pendingSettings) pendingSettings(message.value);
      } else if (message.type === "back") {
        if (native.onBack) native.onBack();
      } else if (message.type === "exact-alarms") {
        if (native.exactAlarms === message.allowed) return;
        native.exactAlarms = message.allowed;
        if (native.onExactAlarms) native.onExactAlarms();
      } else if (message.type === "widget-previews") {
        if (native.onWidgetPreviews) native.onWidgetPreviews(message);
      } else if (message.type === "add-counts") {
        addCounts(message.counts, 600);
      } else if (message.type === "open") {
        openScreen(message.screen, 100);
      }
    },
  };
  window.ZakkirNative = native;

  // The same button in every look and in Classic.
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-exact]")) post({ type: "ask-exact-alarms" });
  });

  // Pick the boot text direction before the app renders. The device locale
  // only arrives with the settings, so this uses the WebView's language.
  if (String(navigator.language || "en").toLowerCase().indexOf("ar") === 0) {
    document.documentElement.setAttribute("lang", "ar");
    document.documentElement.dir = "rtl";
    var boot = document.querySelector(".boot");
    if (boot) boot.textContent = "جارٍ التحميل…";
  }
})();
