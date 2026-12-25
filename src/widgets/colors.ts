// How the home screen widgets are dressed. Every look of the app has a scene of
// its own, drawn by modules/zakkir-widgets/android/.../Scenes.kt. What a scene
// does with the colours, and which set it picks when, is explained there.

type Json = Record<string, unknown>;

/** bg and what is written on it (ink), the bottom panel and what is written on it (slab, on), the accent (dot), and a scene's own extras. */
export type Colors = { bg: string; ink: string; dot: string; slab: string; on: string; extra: string[] };
export type Scene = "ink" | "daylight" | "flood" | "line" | "grove" | "classic";
export type WidgetTheme = { scene: Scene; colors: Colors[] };

type Row = [bg: string, ink: string, dot: string, slab?: string];

// The same values as THEMES in web/looks/ink.js. tests/widgets.test.ts compares the two.
export const INK: Record<string, Row> = {
  sun: ["#ffd02e", "#1a1a55", "#f2412b"],
  mint: ["#b5f0d0", "#0a3d34", "#ff5638"],
  sky: ["#bfe0ff", "#0c2f6b", "#ff5a36"],
  rose: ["#ffc6d3", "#5a0f2e", "#e8352e"],
  lilac: ["#d8caff", "#2a1470", "#ff5638"],
  lime: ["#d6f25c", "#1f3310", "#ff4f2e"],
  clay: ["#ff9a75", "#3a0d12", "#fff3dc"],
  paper: ["#ffffff", "#141a2e", "#ff5638"],
  night: ["#17164f", "#f3f1ff", "#ff6a55", "#2e2c86"],
  forest: ["#0b4a3e", "#e9fff4", "#ffb020", "#14705d"],
  plum: ["#45102f", "#ffe6f0", "#ff8a4c", "#742050"],
  black: ["#000000", "#f4f4f4", "#ffd02e", "#262626"],
};
const isDark = (name: string) => Boolean(INK[name]?.[3]);
const ink = (name: string): Colors => {
  const [bg, text, dot, slab] = INK[name] || INK.sun;
  return { bg, ink: text, dot, slab: slab || text, on: slab ? text : bg, extra: [] };
};

// Light, deep and text for each prayer, Fajr to Isha. The same as BAND in web/looks/flood.js.
export const FLOOD = [
  ["#ffc9d8", "#ff93ab", "#3b0a1c"], ["#ffe07a", "#ffbf1f", "#3a2200"], ["#ffbf94", "#ff935c", "#401403"],
  ["#e3a6ef", "#c679dc", "#2d0640"], ["#9aa4f5", "#7079e6", "#0b0e45"],
];

const SCENES: Record<Exclude<Scene, "ink" | "classic">, Colors[]> = {
  // The sky itself is worked out from the hour, in Scenes.kt.
  daylight: [{ bg: "#1763b8", ink: "#ffffff", dot: "#fff6dd", slab: "#ffffff", on: "#ffffff", extra: ["#0e2744"] }],
  // One set per prayer. extra: the level that rises.
  flood: FLOOD.map(([a, b, k]) => ({ bg: a, ink: k, dot: k, slab: k, on: a, extra: [b] })),
  // For a light and a dark phone. extra: the line travelled, the line ahead, the countdown.
  line: [
    { bg: "#ffffff", ink: "#ffffff", dot: "#ffd200", slab: "#101318", on: "#101318", extra: ["#e2231a", "#f8c4c1", "#ffd200"] },
    { bg: "#14171d", ink: "#ffffff", dot: "#ffd200", slab: "#000000", on: "#f2f4f7", extra: ["#ff5247", "#5b2c30", "#ffd200"] },
  ],
  // Day, dusk and night. slab is the near hill; extra: the far hill, the middle one, the pill and its text.
  grove: [
    { bg: "#d5e4ff", ink: "#14224d", dot: "#ff6a52", slab: "#0f5f4c", on: "#ffffff", extra: ["#a9c8f5", "#1f8f6b", "#14224d", "#ffffff"] },
    { bg: "#ffc9bd", ink: "#4a1238", dot: "#ff6a52", slab: "#37246f", on: "#ffffff", extra: ["#f39ab4", "#5b3f9b", "#4a1238", "#ffffff"] },
    { bg: "#1a2256", ink: "#eef1ff", dot: "#ffd45e", slab: "#093c42", on: "#ffffff", extra: ["#2d3a86", "#0f5a58", "#ffd45e", "#1a2256"] },
  ],
};

// Classic's themes: page top and bottom, text, accent, text on the accent, card, empty part of a bar.
// Accents, inks and accent texts are those of popup.css; see-through cards are mixed with the page.
export const CLASSIC: Record<string, string[]> = {
  frutiger: ["#d3e1dc", "#aabd9b", "#304844", "#4b6d61", "#f8fffc", "#f1f7f2", "#dce9df"],
  "frutiger-dark": ["#0f1c2e", "#070c14", "#f0f6fa", "#86efac", "#052e16", "#172439", "#2b3d5c"],
  liquidglass: ["#e7ebe6", "#cbd2ce", "#303936", "#4f625d", "#f8fffb", "#eef0ec", "#bcc5c0"],
  sakura: ["#fbf5f5", "#f4e4e8", "#3d2b30", "#a43d5d", "#fff8fa", "#fffdfc", "#ead3d9"],
  light: ["#f1f2f5", "#f1f2f5", "#18181b", "#1d4ed8", "#ffffff", "#ffffff", "#dcdfe5"],
  dark: ["#0b0d12", "#0b0d12", "#f1f3f9", "#4b8df8", "#0b0d12", "#1b202e", "#2a3145"],
  onyx: ["#0b0b0d", "#0b0b0d", "#f2efe9", "#e8e2d4", "#141414", "#1c1c20", "#303036"],
  mushaf: ["#122a25", "#0d1f1c", "#f3ecda", "#d8b46a", "#22352c", "#1d4038", "#2d574c"],
  layl: ["#0d1326", "#101a36", "#e8edf8", "#b9c7e9", "#101a30", "#1a2440", "#2c3a60"],
  zellige: ["#103138", "#0c2229", "#f0ece0", "#d08a52", "#241812", "#133741", "#2a5f6c"],
};
// Classic's accent colours, PALETTES in web/popup.js.
export const ACCENTS: Record<string, string> = {
  emerald: "#0f8a5f", turquoise: "#0e8a96", lapis: "#2f5bd3", amethyst: "#7a3fc0", pomegranate: "#c0263f",
  henna: "#b5532a", saffron: "#e08a00", olive: "#6b7a1e", gold: "#c79a1e",
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Moves an accent towards the text colour until it reads on the card, as readableAccent() does in Classic. */
function readable(accent: string, ink: string, card: string): string {
  const from = rgb(accent), to = rgb(ink);
  for (let t = 0; t <= 1; t += 0.04) {
    const mixed = `#${from.map((c, i) => Math.round(c + (to[i] - c) * t).toString(16).padStart(2, "0")).join("")}`;
    if (contrast(mixed, card) >= 4.5) return mixed;
  }
  return ink;
}

const hex = (value: unknown) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : undefined);

function classic(name: string, settings: Json = {}): Colors {
  let [top, bottom, text, accent, onAccent, card, track] = CLASSIC[name] || CLASSIC.frutiger;
  const page = hex(settings.customBg);
  if (page) top = bottom = page;
  text = hex(settings.customInk) || text;
  card = hex(settings.customSurface) || card;
  const picked = hex(settings.customAccent) || ACCENTS[String(settings.palette)];
  if (picked) {
    accent = readable(picked, text, card);
    onAccent = contrast(accent, "#ffffff") >= contrast(accent, "#0b0f1a") ? "#ffffff" : "#0b0f1a";
  }
  return { bg: top, ink: text, dot: accent, slab: card, on: text, extra: [bottom, track, onAccent] };
}

/** The app's own look, or the one picked for the widgets in their settings: "line", "ink:rose", "classic:dark" and so on. */
export function widgetTheme(settings: Json): WidgetTheme {
  const choice = String(settings.widgetTheme || "app");
  const follow = choice === "app";
  const [scene, name] = follow ? [String(settings.look || "classic"), ""] : choice.split(":");
  if (scene === "ink") {
    const theme = follow ? String(settings.inkTheme || "sun") : name;
    // The second set is for Maghrib to Fajr.
    const dusk = (follow ? settings.inkNight : settings.widgetNight) === true && !isDark(theme);
    return { scene, colors: dusk ? [ink(theme), ink("night")] : [ink(theme)] };
  }
  if (scene in SCENES) return { scene: scene as keyof typeof SCENES, colors: SCENES[scene as keyof typeof SCENES] };
  return { scene: "classic", colors: [follow ? classic(String(settings.theme), settings) : classic(name)] };
}

/** Everything the widget settings offer, with three colours to draw a sample of each. */
export const WIDGET_THEMES: { id: string; swatch: [bg: string, panel: string, dot: string]; night?: true }[] = [
  { id: "daylight", swatch: ["#4087cb", "#123b70", "#fff6dd"] },
  { id: "flood", swatch: ["#ffbf94", "#ff935c", "#401403"] },
  { id: "line", swatch: ["#101318", "#ffffff", "#ffd200"] },
  { id: "grove", swatch: ["#d5e4ff", "#1f8f6b", "#ff6a52"] },
  ...Object.keys(INK).map((k) => {
    const c = ink(k);
    // The ones that can turn dark after Maghrib.
    return { id: `ink:${k}`, swatch: [c.bg, c.slab, c.dot] as [string, string, string], ...(isDark(k) ? {} : { night: true as const }) };
  }),
  ...Object.entries(CLASSIC).map(([k, c]) => ({ id: `classic:${k}`, swatch: [c[0], c[5], c[3]] as [string, string, string] })),
];
