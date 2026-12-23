// Zakkir map picker: bundled Leaflet 1.9.4 on a map drawn from vendor/land.json
// (coastlines from Natural Earth, public domain). Click to drop a pin, then
// "Use this location" saves it and refreshes the prayer times. Only the search
// box goes online, and it asks first.

const api = globalThis.chrome || globalThis.browser;
const base = api?.runtime?.getURL ? api.runtime.getURL("vendor/") : "vendor/";

delete L.Icon.Default.prototype._getIconUrl; // it would put a folder in front of these
// Point Leaflet's default icon at our bundled images.
L.Icon.Default.mergeOptions({
  iconUrl: base + "marker-icon.png",
  iconRetinaUrl: base + "marker-icon-2x.png",
  shadowUrl: base + "marker-shadow.png",
});

const url = new URL(location.href);
const startLat = parseFloat(url.searchParams.get("lat"));
const startLng = parseFloat(url.searchParams.get("lng"));
const hasStart = Number.isFinite(startLat) && Number.isFinite(startLng);
const initLat = hasStart ? startLat : 30.0444;
const initLng = hasStart ? startLng : 31.2357;

const map = L.map("map", { preferCanvas: true, minZoom: 2, maxZoom: 11, maxBounds: [[-85, -200], [85, 200]] }).setView([initLat, initLng], hasStart ? 7 : 5);
map.attributionControl.setPrefix("Leaflet").addAttribution("Natural Earth");
const marker = L.marker([initLat, initLng], { draggable: true }).addTo(map);
map.on("click", (e) => setPick(e.latlng.lat, e.latlng.lng));
marker.on("dragend", () => {
  const ll = marker.getLatLng();
  setPick(ll.lat, ll.lng);
});

fetch("vendor/land.json").then((r) => r.json()).then((land) => {
  L.geoJSON(land, { interactive: false, style: { color: "#5d6b84", weight: 1, fillColor: "#262d3b", fillOpacity: 1 } }).addTo(map).bringToBack();
});
// The cities Zakkir knows. Names appear once there is room for them.
const names = L.layerGroup();
for (const [, cities] of Object.values(ZakkirCities.DATA)) for (const [name, [lat, lng]] of Object.entries(cities)) {
  L.circleMarker([lat, lng], { radius: 4, stroke: false, fillColor: "#9db4d8", fillOpacity: 1, bubblingMouseEvents: false })
    .on("click", () => setPick(lat, lng)).addTo(map);
  names.addLayer(L.tooltip({ permanent: true, direction: "right", offset: [6, 0], className: "city" }).setLatLng([lat, lng]).setContent(name));
}
const showNames = () => (map.getZoom() >= 6 ? names.addTo(map) : names.remove());
map.on("zoomend", showNames);
showNames();

let picked = { lat: initLat, lng: initLng };

const info = document.getElementById("info");
const useBtn = document.getElementById("useBtn");
const search = document.getElementById("search");
const searchBtn = document.getElementById("searchBtn");

function setPick(lat, lng, fly = false) {
  picked = { lat, lng };
  marker.setLatLng([lat, lng]);
  if (fly) map.setView([lat, lng], Math.max(map.getZoom(), 8));
  info.textContent = `Selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

async function doSearch() {
  const q = search.value.trim();
  if (!q) return;
  // Must stay the first thing awaited: Firefox only asks straight after a click or key press.
  if (!(await globalThis.browser.permissions.request({ data_collection: ["locationInfo"] }))) {
    info.textContent = "Search is off. Click the map to choose your place.";
    return;
  }
  searchBtn.disabled = true;
  searchBtn.textContent = "…";
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`);
    const j = await r.json();
    if (j[0]) {
      setPick(parseFloat(j[0].lat), parseFloat(j[0].lon), true);
    } else {
      info.textContent = "No matches. Try a different search.";
    }
  } catch {
    info.textContent = "Search failed. Check your connection.";
  } finally {
    searchBtn.disabled = false;
    searchBtn.textContent = "Search";
  }
}
searchBtn.addEventListener("click", doSearch);
search.addEventListener("keydown", (e) => { if (e.key === "Enter") doSearch(); });

useBtn.addEventListener("click", async () => {
  useBtn.disabled = true;
  useBtn.textContent = "Saving…";
  const name = ZakkirCities.near(picked.lat, picked.lng);

  await new Promise((res) => api.storage.local.set({
    lat: picked.lat,
    lng: picked.lng,
    useCoords: true,
    locationName: name,
    locationSource: "map",
    locationTab: "map",
    prayerCache: null,
  }, res));

  try { api.runtime.sendMessage({ type: "refresh" }); } catch {}
  window.close();
});

// Initial label
info.textContent = hasStart
  ? `Selected: ${initLat.toFixed(4)}, ${initLng.toFixed(4)}. Drag the pin or click anywhere.`
  : "Click anywhere on the map to pick your location.";
