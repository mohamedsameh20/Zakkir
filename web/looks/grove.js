Z.start(() => {
const { $, $$, icon, lerp } = Z, pop = $("#pop");
$$(".vh>[data-close]").forEach((b) => (b.innerHTML = icon("left", 22, 2.4))); $("[data-open=sets]").innerHTML = icon("grid", 20, 2); $("[data-open=mon]").innerHTML = icon("cal", 20, 2); $("[data-open=set]").innerHTML = icon("gear", 20, 2); $("[data-prev]").innerHTML = icon("left", 20, 2.6); $("[data-next]").innerHTML = icon("right", 20, 2.6);

/* Cut-paper plants. Every dhikr finished is one leaf; a finished set opens the flower. Each set has its own species. */
const KIND = {
  morning: { stem: "#0f7a52", leaf: ["#1fa36f", "#0f7a52", "#7bd08f"], leafS: "almond", head: "sun", hc: ["#ff6a52", "#ffb81f"] },
  evening: { stem: "#3b46b8", leaf: ["#4f63e6", "#2f3aa8", "#8ea2ff"], leafS: "lobe", head: "bell", hc: ["#ff9ec4", "#e0508f"] },
  after: { stem: "#0b6b6b", leaf: ["#12a39a", "#0b7f7f", "#7fe0d0"], leafS: "coin", head: "bud", hc: ["#ffd45e", "#ff8f3f"] },
  tasbih: { stem: "#7a2f6f", leaf: ["#a8479a", "#d66fb8", "#7a2f6f"], leafS: "bead", head: "bead", hc: ["#ff6a52", "#ff9ec4"] },
  sleep: { stem: "#5168c9", leaf: ["#a9b9ff", "#7f93f0", "#d3dcff"], leafS: "almond", head: "moon", hc: ["#fff1b8", "#ffd45e"] },
  wake: { stem: "#3f8f2f", leaf: ["#8fd14f", "#5fb038", "#c4e86b"], leafS: "blade", head: "sun", hc: ["#ffd45e", "#ff8f3f"] },
  quran: { stem: "#0f5f4c", leaf: ["#1f8f6b", "#0f5f4c", "#57c79a"], leafS: "frond", head: "none", hc: ["#1f8f6b"] },
  prophets: { stem: "#8a4a1f", leaf: ["#e88a3c", "#c9631f", "#ffc07a"], leafS: "lobe", head: "bud", hc: ["#ff6a52", "#8a1f3c"] },
};
const LEAF = {
  almond: (w, l) => `M0 0C${l * 0.28} ${-w} ${l * 0.8} ${-w * 0.9} ${l} ${-w * 0.1}C${l * 0.7} ${w * 0.55} ${l * 0.25} ${w * 0.6} 0 0Z`,
  lobe: (w, l) => `M0 0C${l * 0.05} ${-w * 1.2} ${l * 0.3} ${-w * 1.2} ${l * 0.36} ${-w * 0.45}C${l * 0.42} ${-w * 1.35} ${l * 0.7} ${-w * 1.15} ${l * 0.7} ${-w * 0.4}C${l * 0.8} ${-w * 0.95} ${l * 1.05} ${-w * 0.5} ${l} 0C${l * 0.95} ${w * 0.45} ${l * 0.75} ${w * 0.5} ${l * 0.66} ${w * 0.2}C${l * 0.62} ${w * 0.85} ${l * 0.36} ${w * 0.9} ${l * 0.32} ${w * 0.25}C${l * 0.25} ${w * 0.8} ${l * 0.05} ${w * 0.6} 0 0Z`,
  coin: (w, l) => `M0 0L${l * 0.3} ${-l * 0.04}A${l * 0.36} ${l * 0.34} 0 1 1 ${l * 0.3} ${l * 0.05}Z`,
  bead: (w, l) => `M0 -1.500L${l * 0.45} -1.500A${l * 0.24} ${l * 0.24} 0 1 1 ${l * 0.45} 1.500L0 1.500Z`,
  blade: (w, l) => `M0 ${w * 0.25}C${l * 0.4} ${-w * 0.5} ${l * 0.8} ${-w * 0.7} ${l * 1.25} ${-w * 0.2}C${l * 0.8} ${-w * 0.1} ${l * 0.4} ${w * 0.4} 0 ${w * 0.5}Z`,
  frond: (w, l) => { let d = `M0 0L${l} -2L${l} 2Z`; for (let i = 1; i < 6; i++) { const x = (l * i) / 6, s = w * (1.1 - i * 0.13); d += `M${x} 0Q${x + s * 0.2} ${-s} ${x + s} ${-s * 1.1}Q${x + s * 0.7} ${-s * 0.2} ${x} 0ZM${x} 0Q${x + s * 0.2} ${s} ${x + s} ${s * 1.1}Q${x + s * 0.7} ${s * 0.2} ${x} 0Z`; } return d; },
};
const HEAD = {
  sun: (r, c) => `${Array.from({ length: 11 }, (_, i) => `<path transform="rotate(${(i * 360) / 11})" d="M0 0C${-r * 0.42} ${-r * 0.6} ${-r * 0.24} ${-r * 1.08} 0 ${-r * 1.12}C${r * 0.24} ${-r * 1.08} ${r * 0.42} ${-r * 0.6} 0 0Z" fill="${c[0]}"/>`).join("")}<circle r="${r * 0.4}" fill="${c[1]}"/>`,
  bell: (r, c) => `<path d="M0 ${r * 0.5}C${-r * 0.95} ${r * 0.35} ${-r} ${-r * 0.5} ${-r * 0.78} ${-r}L${-r * 0.32} ${-r * 0.52}L0 ${-r * 1.12}L${r * 0.32} ${-r * 0.52}L${r * 0.78} ${-r}C${r} ${-r * 0.5} ${r * 0.95} ${r * 0.35} 0 ${r * 0.5}Z" fill="${c[0]}"/><path d="M0 ${r * 0.5}C${-r * 0.45} ${r * 0.2} ${-r * 0.35} ${-r * 0.3} 0 ${-r * 0.52}C${r * 0.35} ${-r * 0.3} ${r * 0.45} ${r * 0.2} 0 ${r * 0.5}Z" fill="${c[1]}"/>`,
  bud: (r, c) => `<path d="M0 ${r * 0.6}C${-r} ${r * 0.1} ${-r * 0.7} ${-r * 0.8} 0 ${-r * 1.2}C${r * 0.7} ${-r * 0.8} ${r} ${r * 0.1} 0 ${r * 0.6}Z" fill="${c[0]}"/><path d="M0 ${r * 0.6}C${r * 0.1} ${r * 0.1} ${r * 0.05} ${-r * 0.8} 0 ${-r * 1.2}C${r * 0.7} ${-r * 0.8} ${r} ${r * 0.1} 0 ${r * 0.6}Z" fill="${c[1]}"/>`,
  moon: (r, c) => `<circle r="${r * 0.92}" fill="${c[1]}"/><circle cx="${r * 0.18}" cy="${-r * 0.14}" r="${r * 0.6}" fill="${c[0]}"/>`,
  bead: (r, c) => `<circle r="${r * 0.72}" fill="${c[0]}"/><circle cy="${-r * 0.1}" r="${r * 0.32}" fill="${c[1]}"/>`, none: () => "",
};
function plant({ kind, seed, h, n, done, part = 0, scale = 1, fresh }) { // n leaves in total, `done` of them open, `part` of the next one
  const K = KIND[kind], r = Z.rng(kind + seed), lean = (r() - 0.5) * h * 0.22, bow = (r() - 0.5) * h * 0.3, grow = Math.min(1, 0.1 + 0.9 * ((done + part) / n)), full = done >= n;
  const P = (t) => [2 * (1 - t) * t * bow + t * t * lean, -t * h], top = P(grow); let stem = "M0 2"; for (let i = 1; i <= 14; i++) { const [x, y] = P((grow * i) / 14); stem += `L${x.toFixed(1)} ${y.toFixed(1)}`; }
  let out = `<path d="${stem}" stroke="${K.stem}" stroke-width="${3.4 * scale}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  for (let i = 0; i < n; i++) { const o = i < done ? 1 : i === done ? part : 0, side = i % 2 ? 1 : -1, t = 0.12 + (0.82 * (i + 0.5)) / n, a = r(), b = r(), c = r(); if (!o || t > grow + 0.02) continue; const [x, y] = P(t), size = (17 + 17 * Math.sin(Math.PI * (0.25 + 0.7 * t)) + a * 9) * scale, ang = side > 0 ? -28 - b * 30 : 208 + b * 30, k = 0.35 + 0.65 * o;
    out += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(0)}) scale(${k.toFixed(2)} ${(k * (side > 0 ? 1 : -1)).toFixed(2)})"><path class="${fresh === i ? "new" : ""}" d="${LEAF[K.leafS](size * 0.34, size)}" fill="${K.leaf[Math.floor(c * 3)]}"/></g>`; }
  if (full) out += `<g transform="translate(${top[0].toFixed(1)} ${top[1].toFixed(1)}) rotate(${(lean / h) * 50})"><g class="${fresh === "head" ? "new" : ""}">${HEAD[K.head](21 * scale + h * 0.035, K.hc)}</g></g>`;
  else if (done > 1) out += `<circle cx="${top[0].toFixed(1)}" cy="${top[1].toFixed(1)}" r="${4 * scale}" fill="${K.hc[0]}"/>`;
  return out;
}
/* What grew on a past day comes from the user’s own record. */
const past = (d) => Z.history(d);
function today() { const o = {}; for (const c of Z.CATS.map((x) => x.id)) { const s = Z.session(c); if (s.tapped) o[c] = s.doneItems / s.items.length; } return o; }

function garden() {
  const N = 14, W = 62, L = 14, tw = 170, w = L + (N - 1) * W + tw, G = 262, T = Z.today(); let s = "";
  const hill = (y, a, f, k) => { let d = `M0 348V${y}`; for (let x = 0; x <= w + 20; x += 20) d += `L${x} ${(y + Math.sin(x / 74 + f) * a + Math.sin(x / 31 + f * 2) * a * 0.3).toFixed(1)}`; return `<path d="${d}V348Z" fill="var(${k})"/>`; };
  s += hill(196, 15, 1.2, "--h1") + hill(G - 6, 5, 4, "--h2");
  for (let i = 0; i < N - 1; i++) { const d = Z.addDays(T, i - N + 1), p = past(d), x = L + i * W + W / 2, ks = Object.keys(p), q = Z.rng("h" + Z.keyOf(d)); ks.slice(0, 3).forEach((k, j) => { const tall = k === "morning" || k === "evening", n = tall ? 11 : 7, h = (tall ? 100 : 58) + q() * 52; s += `<g transform="translate(${x + (j - (Math.min(ks.length, 3) - 1) / 2) * 25} ${G + 4 + j * 5})">${plant({ kind: k, seed: Z.keyOf(d), h, n, done: Math.round(n * p[k]), scale: 0.62 })}</g>`; }); s += `<text x="${x}" y="318" text-anchor="middle" opacity="${ks.length ? 1 : 0.6}">${Z.dfmt(d, { weekday: "short" })}</text>`; }
  const t = today(), x0 = L + (N - 1) * W + tw / 2 - 6, ks = Object.keys(t), cur = Z.autoCat(); if (!ks.includes(cur)) ks.push(cur);
  ks.sort((a, b) => (a === cur ? 1 : b === cur ? -1 : 0)).forEach((k, j) => { const S = Z.session(k), big = k === cur, n = Math.min(S.items.length, 16), f = S.items.length / n; s += `<g transform="translate(${x0 + (big ? 0 : (j % 2 ? 1 : -1) * (40 + j * 6))} ${G + (big ? 10 : 2)})">${plant({ kind: k, seed: "t" + Z.keyOf(T), h: big ? 208 : 104, n, done: S.done ? n : Math.floor(S.doneItems / f), part: 0, scale: big ? 1.05 : 0.65 })}</g>`; });
  s += `<text x="${x0}" y="318" text-anchor="middle" style="font-size:16px;font-weight:750">${Z.t("Today")}</text>`;
  $("#gd").innerHTML = `<svg width="${w}" viewBox="0 0 ${w} 348">${s}</svg>`; $("#gd").scrollLeft = 1e4;
}
const mood = (st) => { const a = Z.sunAt(st.m).alt; Z.tint(a < -8 ? "#1a2256" : a < 5 ? "#ffc9bd" : "#d5e4ff", a < -8); pop.classList.toggle("night", a < -8); pop.classList.toggle("dusk", a >= -8 && a < 5); };
const ptimes = (t, on) => Z.PRAYERS.map((p) => `<span class="${p === on ? "on" : ""}">${Z.name(p)}<b class="num">${Z.fmt(t[p], false)}</b></span>`).join("");
function home() { const st = Z.status(); mood(st); $(".tp h1").textContent = Z.name(st.next); $(".tp p").textContent = Z.t("in {t}", { t: Z.dur(st.left) }); $("#pop>.pt").innerHTML = ptimes(st.t, st.next);
  const id = Z.autoCat(), s = Z.session(id); $(".br button").dataset.cat = id; $(".br b").textContent = s.cat.title; $(".br small").textContent = s.done ? Z.t("Every leaf is open") : s.tapped ? (s.items.length - s.doneItems === 1 && !Z.ar() ? `1 leaf to go, about ${s.minutes} min` : Z.t("{n} leaves to go, about {m} min", { n: s.items.length - s.doneItems, m: s.minutes })) : Z.t("{n} leaves, about {m} min", { n: s.items.length, m: s.minutes }); $(".br em").textContent = Z.t(s.done ? "Open" : s.tapped ? "Continue" : "Plant"); const k = id + s.doneItems + Z.keyOf(Z.today()) + s.tapped; if (k !== home.k) { home.k = k; garden(); } }
let S0 = null;
const SW = 2; $$("[data-side]").forEach((b) => { b.innerHTML = icon("side", 20, SW); b.hidden = !Z.hasSidebar; b.onclick = (e) => { e.stopPropagation(); Z.openSidebar(S0?.id); }; });
const count = Z.counter({ session: () => S0, hold: 480, draw: (k) => read(k, k === "item" ? (S0.done ? "head" : S0.doneItems - 1) : null) });
const BLOB = `<svg viewBox="0 0 158 92" preserveAspectRatio="none"><path d="M18 14C40-3 118-4 141 13C162 30 160 66 138 80C112 95 42 95 18 78C-5 62-5 32 18 14Z" fill="#ff8a70"/></svg>`;
function drawPlant(fresh) { const s = S0, N = s.items.length; $("#pl").innerHTML = `<path d="M-10 580V520C20 505 60 512 92 524C120 534 138 552 150 580Z" fill="var(--h2)"/><g transform="translate(58 528)">${plant({ kind: s.id, seed: "t" + Z.keyOf(Z.today()), h: 430, n: N, done: s.doneItems, part: s.done ? 0 : s.pct < 1 ? s.pct : 0, scale: N > 16 ? 1.15 : 1.4, fresh })}</g>`; }
function read(kind, fresh) { const full = kind === true, s = S0, x = s.item, fin = s.done && kind !== "item"; $("#read").classList.toggle("fin", fin); $("#read h2").textContent = s.cat.title; $("#read .vh span").textContent = fin ? "" : Z.t("{d} of {n}", { d: s.idx + 1, n: s.items.length }); drawPlant(fresh);
  if (fin) { const st = Z.status(); $(".end p").textContent = Z.t("{x}, {n} adhkar. {p} is in {t}.", { x: s.cat.title, n: Z.adhkar(s.items.length), p: Z.name(st.next), t: Z.dur(st.left) }); return; }
  if (full || read.id !== x.id) { read.id = x.id; $(".pre").textContent = x.pre; $(".txt").textContent = x.text; $(".note").textContent = x.note || x.source; const b = $(".box"); b.scrollTop = 0; requestAnimationFrame(() => Z.fit(b.firstElementChild, 36, 17, b)); b.firstElementChild.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: Z.reduced ? 0 : 300, easing: "ease-out" }); }
  $(".c").innerHTML = BLOB + `<span>${s.count}</span><small>${Z.t("of {n}", { n: x.n })}</small>`; $("[data-prev]").disabled = !s.idx; $("[data-next]").disabled = s.idx === s.items.length - 1; }
function open(id) { S0 = Z.session(id).resume(); mood(Z.status()); view("read"); read(true); }
const step = count.step; Z.swipe($(".tz"), step);
let sel = 0;
function month() { const D = Z.monthDays(), T = +Z.today(), P = ["#2447c5", "#1f8f6b", "#ffc9dc", "#ffd45e", "#bcd3ff", "#ff8a70", "#0f5f4c"], DK = [0, 1, 6]; $("#mon h2").textContent = Z.dfmt(Z.today(), { month: "long", year: "numeric" }); const lead = (D[0].getUTCDay() + 1) % 7;
  $(".gr").innerHTML = [4, 5, 6, 7, 8, 9, 10].map((d) => `<i>${Z.dfmt(new Date(Date.UTC(2025, 0, d, 12)), { weekday: "short" })}</i>`).join("") + "<i></i>".repeat(lead) + D.map((d, i) => { const fu = +d > T, o = fu ? {} : +d === T ? today() : past(d), ks = Object.keys(o).slice(0, 3), c = Math.floor(Z.rng("c" + Z.keyOf(d))() * 7), f = Z.fast(d); return `<button data-d="${i}" class="${fu ? "fu" : ""} ${i === sel ? "sel" : ""} ${f ? "fa" : ""}" style="--c:${P[c]};--k:${DK.includes(c) ? "#fff" : "#14224d"}" aria-label="${Z.dfmt(d, { day: "numeric", month: "long" })}"><b>${i + 1}</b><svg viewBox="0 0 52 66">${ks.map((k, j) => `<g transform="translate(${26 + (j - (ks.length - 1) / 2) * 17} 68)">${plant({ kind: k, seed: Z.keyOf(d), h: 38 + j * 5, n: 6, done: Math.round(6 * o[k]), scale: 0.42 })}</g>`).join("")}</svg></button>`; }).join("");
  const d = D[sel], h = Z.hijri(d), f = Z.fast(d); $(".dd h3").textContent = Z.dfmt(d, { weekday: "long", day: "numeric", month: "long" }); $(".dd p").textContent = h.text + (f ? (Z.ar() ? "، " : ", ") + Z.fastText(d) : ""); $(".dd .pt").innerHTML = ptimes(Z.times(d), +d === T ? Z.status().next : ""); }
function sets() { const C = ["#ffd45e", "#2447c5", "#bcd3ff", "#ffc9dc", "#1a2256", "#d6f0b8", "#d5f0e3", "#ffe0c2"]; $(".sg").innerHTML = Z.CATS.map((c) => c.id).map((i, n) => { const s = Z.session(i), dk = n === 1 || n === 4; return `<button data-cat="${i}" style="--c:${C[n]};--k:${dk ? "#fff" : "#14224d"}"><span>${s.cat.en}</span><small>${s.done ? Z.t("Done") : Z.ar() ? Z.adhkar(s.items.length) : `${s.items.length} adhkar`}</small><svg viewBox="0 0 92 245" preserveAspectRatio="xMidYMax slice"><g transform="translate(46 248)">${plant({ kind: i, seed: "spec", h: 128, n: 10, done: 10, scale: 0.85 })}</g></svg></button>`; }).join(""); }
function view(id) { Z.shown(id); $$(".view").forEach((v) => v.classList.toggle("open", v.id === id)); if (id !== "read") { count.settle(); S0 = null; } if (id === "mon") { sel = Z.today().getUTCDate() - 1; month(); } if (id === "sets") sets(); if (id === "set") Z.settings($("#set>div:last-child")); if (!id) home(); }
Z.go = (v) => (v === "azkar" ? open(Z.autoCat()) : view({ month: "mon", settings: "set", sets: "sets" }[v]));
pop.addEventListener("click", (e) => { const b = e.target.closest("[data-again],[data-d],[data-open],[data-close],[data-cat],[data-prev],[data-next],[data-tap]"); if (!b) return; const d = b.dataset; if ("again" in d) { S0.restart(); read(true); } else if (d.d) { sel = +d.d; month(); $(`[data-d="${sel}"]`).focus(); } else if (d.open) view(d.open); else if ("close" in d) view(); else if (d.cat) open(d.cat); else if ("prev" in d) step(-1); else if ("next" in d) step(1); else count.tap(); });
Z.keys({ Backspace: count.undo, Space: () => (S0 ? count.tap() : open(Z.autoCat())), ArrowRight: () => step(1), ArrowLeft: () => step(-1), Escape: () => view() });
Z.on("tick", () => S0 || home()); Z.on("progress", () => (S0 ? read() : home()));
home(); if (Z.q.has("view")) Z.go(Z.q.get("view")); document.fonts.ready.then(() => { home.k = 0; S0 ? read(true) : home(); });
});
