// Sends the toolbar popup to the look the user chose. Classic is popup.html, untouched.
(function (root) {
  const PAGES = { ink: "looks/ink.html", daylight: "looks/daylight.html", flood: "looks/flood.html", line: "looks/line.html", grove: "looks/grove.html", classic: "popup.html" };
  root.ZakkirLooks = PAGES;
  const q = new URLSearchParams(location.search);
  if (q.has("pinned") || q.has("stay")) return; // a pinned Classic window, or settings opened from the new tab
  const api = root.browser || root.chrome, here = location.pathname.replace(/^\//, "");
  if (!api?.storage) return;
  const go = (look) => { if (PAGES[look] && PAGES[look] !== here) location.replace(api.runtime.getURL(PAGES[look])); };
  let saved = null;
  try { saved = localStorage.getItem("zakkir-look"); } catch {}
  if (saved) go(saved); // instant, before anything is drawn
  api.storage.local.get("look", (r) => {
    const look = r?.look || "classic";
    try { localStorage.setItem("zakkir-look", look); } catch {}
    if (look !== saved) go(look);
  });
})(globalThis);
