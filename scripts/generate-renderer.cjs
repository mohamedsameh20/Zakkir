const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const web = path.join(root, "web");
const css = fs.readFileSync(path.join(web, "popup.css"), "utf8");
const js = fs.readFileSync(path.join(web, "popup.js"), "utf8");
const scheduler = fs.readFileSync(path.join(web, "notification-scheduler.js"), "utf8");
const azkar = fs.readFileSync(path.join(web, "azkar.json"), "utf8");
// Four reading faces: three classical naskh styles for Quran and azkar text and
// one clean sans. Each is inlined (~1.3x its size), so every extra face costs
// startup time on a low-end phone.
const fontNames = [
  ["scheherazade-new", "Scheherazade New"],
  ["amiri", "Amiri"],
  ["noto-naskh-arabic", "Noto Naskh Arabic"],
  ["cairo", "Cairo"],
];

const fonts = fontNames.map(([fileName, familyName]) => {
  const data = fs.readFileSync(path.join(web, "fonts", `${fileName}.ttf`)).toString("base64");
  return `@font-face{font-family:'${familyName}';src:url(data:font/ttf;base64,${data}) format('truetype');font-display:swap;}`;
}).join("");

const soundNames = require("./sounds.cjs").SOUND_IDS;
const soundsObj = {};
soundNames.forEach((name) => {
  const soundPath = path.join(web, "sounds", `${name}.mp3`);
  if (fs.existsSync(soundPath)) {
    const data = fs.readFileSync(soundPath).toString("base64");
    soundsObj[name] = `data:audio/mp3;base64,${data}`;
  }
});

// Android notification channels play audio from res/raw, not from the WebView,
// so the same MP3s are also mirrored into assets/sounds/ under Android-legal
// resource names (lowercase, underscores). The expo-notifications config plugin
// copies them into res/raw on prebuild.
require("./sounds.cjs").syncAndroidSoundAssets();

// The widget settings travel with the bridge, so every page has them.
const bridge = ["bridge.js", "widgets.js"].map((file) => fs.readFileSync(path.join(web, file), "utf8")).join("\n");

// Data the page reads at boot. Inlined so the app works fully offline.
const data = `
  document.documentElement.classList.add('zakkir-mobile');
  window.__ZAKKIR_AZKAR__ = ${azkar};
  window.__ZAKKIR_SOUNDS__ = ${JSON.stringify(soundsObj)};
`;

const looksDir = path.join(web, "looks");
const read = (file) => fs.readFileSync(path.join(looksDir, file), "utf8");
const safe = (code) => code.replace(/<\/script/gi, "<\\/script");
// Offline prayer times, used by Classic and by the looks.
const timesJs = `${read("cities.js")}\n${read("times.js")}`;

const mobileCss = fs.readFileSync(path.join(web, "mobile.css"), "utf8");

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=3,user-scalable=yes"/><style>${fonts}${css}${mobileCss}</style></head><body><div id="app"><div class="boot">Loading...</div></div><script>${scheduler.replace(/<\/script/gi, "<\\/script")}</script><script>${data}</script><script>${bridge}</script><script>${safe(timesJs)}</script><script>${safe(js)}</script></body></html>`;

// ---------- the other looks ----------
// Each is its own page, so opening one never parses the others or Classic. The
// azkar text and sounds are the same for all, so they are stored once and put in
// by App.tsx when a look is opened.
const AR = "U+0600-08FF,U+FB50-FEFF", LAT = "U+0000-05FF,U+2000-2FFF";
// The reading fonts offered in settings. Stored once with the shared data, for every look.
const READ = [["Noto Naskh", "noto-naskh.arabic.woff2", "400 700", AR], ["Amiri", "amiri.ttf"], ["Scheherazade New", "scheherazade-new.ttf"], ["Noto Sans Arabic", "noto-sans-arabic.arabic.woff2", "300 800", AR], ["Cairo", "cairo.ttf", "200 900"], ["Tajawal", "tajawal.ttf"], ["Mada", "mada.ttf", "200 900"], ["Readex Pro", "readex.arabic.woff2", "160 700", "U+0600-08FF"]];
const LOOK_FONTS = {
  ink: [["Readex Pro", "readex.latin.woff2", "160 700", LAT], ["Readex Pro", "readex.arabic.woff2", "160 700", "U+0600-08FF"]],
  daylight: [["Mona Sans", "mona-sans.latin.woff2", "200 900", LAT, "75% 125%"], ["Noto Sans Arabic", "noto-sans-arabic.arabic.woff2", "300 800", AR], ["Scheherazade New", "scheherazade-new.ttf"]],
  flood: [["Rubik", "rubik.latin.woff2", "300 900", LAT], ["Rubik", "rubik.arabic.woff2", "300 900", AR]],
  line: [["Overpass", "overpass.latin.woff2", "300 900", LAT], ["Noto Sans Arabic", "noto-sans-arabic.arabic.woff2", "300 800", AR]],
  grove: [["Baloo B", "baloo-bhaijaan.latin.woff2", "400 800", LAT], ["Baloo B", "baloo-bhaijaan.arabic.woff2", "400 800", AR]],
};
const face = ([family, file, weight, range, stretch]) => {
  const data = fs.readFileSync(path.join(web, "fonts", file)).toString("base64"), woff2 = file.endsWith("woff2");
  return `@font-face{font-family:"${family}";src:url(data:font/${woff2 ? "woff2" : "ttf"};base64,${data}) format("${woff2 ? "woff2" : "truetype"}");${weight ? `font-weight:${weight};` : ""}${stretch ? `font-stretch:${stretch};` : ""}${range ? `unicode-range:${range};` : ""}}`;
};
const lookHtml = {};
for (const [look, faces] of Object.entries(LOOK_FONTS)) {
  const body = /<body>([\s\S]*?)<script/.exec(read(`${look}.html`))[1];
  const scripts = [bridge, "/*SHARED*/", read("strings.js"), timesJs, read("text.js"), read("core.js"), look === "daylight" ? read("sky.js") : "", read(`${look}.js`)].filter(Boolean);
  lookHtml[look] = `<!doctype html><html lang="en" class="phone"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><style>${faces.map(face).join("")}${read("base.css")}${read(`${look}.css`)}</style></head><body>${body}${scripts.map((s) => `<script>${safe(s)}</script>`).join("")}</body></html>`;
}
const shared = safe(`${data.replace("document.documentElement.classList.add('zakkir-mobile');", "")}
{ const s = document.createElement("style"); s.textContent = ${JSON.stringify(READ.map(face).join(""))}; document.head.append(s); }`);
fs.writeFileSync(path.join(root, "renderer.generated.ts"), `export const rendererHtml = ${JSON.stringify(html)};\n`);
fs.writeFileSync(path.join(root, "looks.generated.ts"), `/** The other looks. sharedData replaces the SHARED marker when one is opened. */
export const lookHtml: Record<string, string> = ${JSON.stringify(lookHtml)};
export const sharedData = ${JSON.stringify(shared)};
`);
