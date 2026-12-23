Z.start(() => {
const { $, $$, icon } = Z, pop = $("#pop");
$$(".vh>[data-close]").forEach((b) => (b.innerHTML = icon("left", 22, 2.4))); $("[data-open=lines]").innerHTML = icon("book"); $(".ib[data-open=table]").innerHTML = icon("cal"); $("[data-open=set]").innerHTML = icon("gear"); $("[data-prev]").innerHTML = icon("left", 22, 2.4); $("[data-next]").innerHTML = icon("right", 22, 2.4); $("[data-mo='-1']").innerHTML = icon("left"); $("[data-mo='1']").innerHTML = icon("right");
const LC = { morning: "--blue", evening: "--blue", after: "--green", tasbih: "--red", sleep: "--blue", wake: "--blue", quran: "--green", prophets: "--green" };
const LL = { morning: "M", evening: "E", after: "P", tasbih: "T", sleep: "S", wake: "W", quran: "Q", prophets: "N" };
const W = pop.clientWidth || 420, X = Z.ar() ? 58 : 34, sep = Z.ar() ? "، " : ", ", AR = Z.ar();
let rows = [];
function layout() {
  const st = Z.status(), late = st.m < st.t.Fajr, T0 = Z.addDays(Z.today(), late ? -1 : 0), t = Z.times(T0), sub = (id, at, when) => ({ id, at, kind: "sub", when });
  // Until Fajr comes in you are still at the far end of last night’s line.
  layout.late = late;
  // Fixed spacing per stop keeps every gap legible; the train is interpolated between stops by time.
  rows = [
    { p: "Fajr", at: t.Fajr }, { kind: "sun", nm: "Sunrise", at: t.Sunrise }, sub("morning", t.Sunrise + 12),
    { p: "Dhuhr", at: t.Dhuhr }, { p: "Asr", at: t.Asr }, sub("evening", t.Asr + 12), { p: "Maghrib", at: t.Maghrib }, { p: "Isha", at: t.Isha }, sub("sleep", t.Isha + 30),
    { kind: "min", nm: "Last third of the night", at: st.lastThird < st.t.Fajr ? st.lastThird + 1440 : st.lastThird },
    { p: "Fajr", end: 1, at: Z.times(Z.addDays(T0, 1)).Fajr + 1440 },
  ].filter((r) => r.p !== undefined || r.kind);
  let y = 34; rows.forEach((r, i) => { if (i) y += r.kind === "sub" ? 58 : r.kind === "min" ? 50 : r.kind === "sun" ? 58 : rows[i - 1].kind ? 60 : 74; r.y = y; });
  rows.h = y + 40; return st;
}
function trainY(m) { const f = rows[0]; if (layout.late) m += 1440; let i = rows.findIndex((r) => r.at > m); if (i < 0) return rows.at(-1).y + 20; if (i === 0) return f.y; const a = rows[i - 1], b = rows[i]; return Z.lerp(a.y, b.y, (m - a.at) / (b.at - a.at)); }
let scrolled = false;
function draw() {
  const st = layout(), h = Z.hijri(), f = Z.fast(), m = st.m, ty = trainY(m), key = [Math.floor(m), Z.S.h24, Z.S.method, Z.S.asr, JSON.stringify(Z.place()), ...["morning", "evening", "sleep"].map((i) => Z.session(i).tapped)].join();
  $(".board .d").textContent = `${Z.dfmt(Z.today(), { weekday: W < 400 ? "short" : "long", day: "numeric", month: "long" })}${sep}${h.d} ${h.name}`; $(".board h1").textContent = Z.name(st.next); $(".board .in").textContent = st.left < 1 ? Z.t("now") : Z.dur(st.left);
  $(".notice").hidden = !f; $(".notice").textContent = f === "White day" ? Z.t("White day: fasting is Sunnah today ({h})", { h: `${h.d} ${h.name}` }) : f === "Ramadan" ? Z.t("Ramadan, day {d}. Iftar at {a}", { d: h.d, a: Z.fmt(st.t.Maghrib) }) : Z.t("{f}: fasting is Sunnah today", { f: Z.t(f) });
  if (key === draw.k) return; draw.k = key;
  const mAbs = layout.late ? m + 1440 : m, last = rows.at(-1).y;
  const svg = `<svg height="${rows.h}" fill="none">
    <path d="M${X} ${rows[0].y}V${last}" stroke="var(--red)" stroke-width="10" opacity=".28"/><path d="M${X} ${rows[0].y}V${ty}" stroke="var(--red)" stroke-width="10"/>
    ${rows.map((r) => { const past = r.at <= mAbs; if (r.p) return `<circle cx="${X}" cy="${r.y}" r="13" fill="var(--bg)" stroke="var(--ink)" stroke-width="5"/>${past ? `<circle cx="${X}" cy="${r.y}" r="5" fill="var(--ink)"/>` : ""}`;
      if (r.kind === "sun") return `<circle cx="${X}" cy="${r.y}" r="10" fill="var(--bg)" stroke="var(--ink)" stroke-width="4"/><path d="M${X - 6} ${r.y + 1}a6 6 0 0 1 12 0z" fill="var(--yel)" stroke="var(--ink)" stroke-width="1.500"/>`;
      if (r.id) { const s = Z.session(r.id), c = "var(--blue)"; return `<circle cx="${X}" cy="${r.y}" r="8.500" fill="${s.done ? c : "var(--bg)"}" stroke="${c}" stroke-width="4.500"/>`; } return `<path d="M${X} ${r.y}h${AR ? -15 : 15}" stroke="var(--red)" stroke-width="6" opacity="${past ? 1 : 0.4}"/>`; }).join("")}
    <g transform="translate(${X} ${ty})"><rect x="-10" y="-15" width="20" height="30" rx="7" fill="var(--yel)" stroke="#101318" stroke-width="3"/><path d="M-5.500-6h11" stroke="#101318" stroke-width="3" stroke-linecap="round"/><circle cx="-4" cy="7" r="1.800" fill="#101318"/><circle cx="4" cy="7" r="1.800" fill="#101318"/></g></svg>`;
  const html = rows.map((r) => { const past = r.at <= mAbs;
    if (r.p) return `<div class="stop ${past ? "past" : ""}" style="top:${r.y}px"><i></i><div class="nm"><b>${Z.name(r.p)}</b>${r.end ? `<small>${Z.t("End of the line")}</small>` : ""}</div><time class="num">${Z.fmt(r.at)}</time></div>`;
    if (r.id) { const s = Z.session(r.id); return `<div class="stop sub" style="top:${r.y}px"><i></i><button class="nm" data-cat="${r.id}"><b>${s.cat.title}</b><small>${s.done ? Z.t("All {n} read", { n: s.items.length }) : s.tapped ? Z.t("{d} of {n} read, about {m} min left", { d: s.doneItems, n: s.items.length, m: s.minutes }) : Z.t("{n} adhkar, about {m} min", { n: Z.adhkar(s.items.length), m: s.minutes })}</small><em>${Z.t(s.done ? "Done" : s.tapped ? "Continue" : "Begin")}</em></button></div>`; }
    if (r.kind === "sun") return `<div class="stop sun ${past ? "past" : ""}" style="top:${r.y}px"><i></i><div class="nm"><b>${Z.name(r.nm)}</b></div><time class="num">${Z.fmt(r.at)}</time></div>`;
    return `<div class="stop min" style="top:${r.y}px"><i></i><div class="nm"><small>${Z.t(r.nm)}</small></div><time class="num">${Z.fmt(r.at)}</time></div>`; }).join("");
  $("#map").style.height = rows.h + "px"; $("#map").innerHTML = svg + html;
  if (!scrolled || draw.m !== undefined && Math.abs(draw.m - m) > 2) { $("#line").scrollTop = ty - 130; scrolled = true; } draw.m = m;
}
let S0 = null;
const SW = 1.8; $$("[data-side]").forEach((b) => { b.innerHTML = icon("side", 20, SW); b.hidden = !Z.hasSidebar; b.onclick = (e) => { e.stopPropagation(); Z.openSidebar(S0?.id); }; });
const count = Z.counter({ session: () => S0, hold: 340, draw: (k) => ride(k) });
function ride(kind) {
  const full = kind === true, fin = S0.done && kind !== "item", s = S0, x = s.item, col = `var(${LC[s.id]})`, N = s.items.length; $("#ride").style.setProperty("--c", col); $("#ride").classList.toggle("arr", fin);
  $("#ride h2").textContent = s.cat.title; $("#ride .vh span").textContent = fin ? "" : Z.t("{d} of {n}", { d: s.idx + 1, n: N });
  const G = 38, w = N * G + 420;
  $(".strip svg").setAttribute("width", w); $(".strip svg").style.transform = `translateX(${W / 2 - s.idx * G - 20}px)`;
  $(".strip svg").innerHTML = `<path d="M20 23H${20 + (N - 1) * G}" stroke="${col}" stroke-width="8" opacity=".28"/><path d="M20 23H${20 + s.idx * G}" stroke="${col}" stroke-width="8"/>` + s.items.map((y, i) => { const d = s.countOf(y) >= y.n, c = i === s.idx; return `<circle data-i="${i}" cx="${20 + i * G}" cy="23" r="${c ? 11 : 6.5}" fill="${d ? col : "var(--bg)"}" stroke="${c ? "var(--ink)" : col}" stroke-width="4"/>`; }).join("");
  if (fin) { const st = Z.status(); $(".end h3").textContent = Z.t("End of the line."); $(".end p").textContent = Z.t("{x} finished at {a}. Next stop is {p}, in {t}.", { x: s.cat.title, a: Z.fmt(st.m), p: Z.name(st.next), t: Z.dur(st.left) }); return; }
  if (full || ride.id !== x.id) { ride.id = x.id; $(".pre").textContent = x.pre; $(".txt").textContent = x.text; $(".note").textContent = x.note || x.source; const b = $(".box"); b.scrollTop = 0; requestAnimationFrame(() => Z.fit(b.firstElementChild, 38, 19, b)); b.firstElementChild.animate([{ opacity: 0, transform: "translateX(26px)" }, { opacity: 1, transform: "none" }], { duration: Z.reduced ? 0 : 300, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  $(".c span").textContent = s.count; $(".c small").textContent = Z.t("of {n}", { n: x.n }); $(".c i").style.transform = `scaleX(${s.pct})`; $("[data-prev]").disabled = !s.idx; $("[data-next]").disabled = s.idx === N - 1;
}
function open(id) { S0 = Z.session(id).resume(); view("ride"); ride(true); }
Z.swipe($(".tz"), count.step); const step = count.step, COLS = ["Fajr", "Sunrise", ...Z.PRAYERS.slice(1)];
const CODE = AR ? "سبرم" : "SWRF"; // letters that mark fasting days in the timetable
let mo = 0;
function table() { const D = Z.monthDays(mo), t = +Z.today(), notes = new Set(); $("#table h2").textContent = Z.dfmt(D[0], { month: "long", year: "numeric" }); $("#table .th").innerHTML = `<span>${Z.t("Day")}</span>` + COLS.map((p) => `<span>${Z.name(p)}</span>`).join("");
  $("#table .tt").innerHTML = D.map((d) => { const T = Z.times(d), f = Z.fast(d), k = !f ? "" : f === "Monday" || f === "Thursday" ? CODE[0] : f === "White day" ? CODE[1] : f === "Ramadan" ? CODE[2] : CODE[3]; if (k) notes.add(k); return `<div class="tr ${+d === t ? "t" : ""}"><span>${d.getUTCDate()}<em>${Z.dfmt(d, { weekday: "short" })}</em>${k ? `<sup>${k}</sup>` : ""}</span>${COLS.map((p) => `<span>${Z.fmt(T[p], false)}</span>`).join("")}</div>`; }).join("");
  $(".key").innerHTML = [[CODE[0], "Mon and Thu fast"], [CODE[1], "White day"], [CODE[2], "Ramadan"], [CODE[3], "Recommended fast"]].filter(([k]) => notes.has(k)).map(([k, l]) => `<b>${k}</b> ${Z.t(l)}`).join("&ensp; ") || Z.esc(Z.place().name); const r = $("#table .t"); if (r) $("#table .tt").scrollTop = r.offsetTop - 300; else $("#table .tt").scrollTop = 0; }
function lines() { $("#lines .tt").innerHTML = Z.CATS.map((c) => c.id).map((i) => { const s = Z.session(i); return `<button class="ln" data-cat="${i}" style="--c:var(${LC[i]})"><i>${AR ? s.cat.en.replace(/^ال/, "")[0] : LL[i]}</i><span><b>${s.cat.title}</b><small>${s.done ? Z.t("Done today") : s.tapped ? Z.t("{d} of {n} read", { d: s.doneItems, n: s.items.length }) : Z.t("{n} adhkar, about {m} min", { n: Z.adhkar(s.items.length), m: s.minutes })}</small></span>${AR ? "" : `<em lang="ar">${s.cat.short || s.cat.ar}</em>`}</button>`; }).join(""); }
function view(id) { Z.shown(id); const dk = matchMedia("(prefers-color-scheme:dark)").matches; Z.tint(id ? (dk ? "#14171d" : "#ffffff") : dk ? "#000000" : "#101318", !id || dk); $$(".view").forEach((v) => v.classList.toggle("open", v.id === id)); if (id !== "ride") { count.settle(); S0 = null; } if (id === "table") table(); if (id === "lines") lines(); if (id === "set") Z.settings($("#set > div:last-child")); if (!id) draw(); }
Z.go = (v) => (v === "azkar" ? open(Z.autoCat()) : view({ month: "table", settings: "set", sets: "lines" }[v]));
pop.addEventListener("click", (e) => { const b = e.target.closest("[data-again],[data-i],[data-open],[data-close],[data-cat],[data-prev],[data-next],[data-tap],[data-mo]"); if (!b) return; const d = b.dataset;
  if ("again" in d) { S0.restart(); ride(true); } else if (d.i) { S0.idx = +d.i; ride(); } else if (d.open) { mo = 0; view(d.open); } else if ("close" in d) view(); else if (d.cat) open(d.cat); else if ("prev" in d) step(-1); else if ("next" in d) step(1); else if (d.mo) { mo += +d.mo; table(); } else count.tap(); });
Z.keys({ Backspace: count.undo, Space: () => (S0 ? count.tap() : open(Z.autoCat())), ArrowRight: () => step(1), ArrowLeft: () => step(-1), Escape: () => view() });
Z.on("tick", () => S0 || draw()); Z.on("progress", () => (S0 ? ride() : draw()));
view(); if (Z.q.has("view")) Z.go(Z.q.get("view")); document.fonts.ready.then(() => S0 && ride(true));
});
