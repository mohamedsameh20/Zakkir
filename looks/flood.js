Z.start(() => {
const { $, $$, icon } = Z, pop = $("#pop"), run = $("#run");
$$("[data-x]").forEach((b) => (b.innerHTML = icon("x", 20, 2.4))); $("#run [data-close]").innerHTML = icon("down", 22, 2.4); $("[data-undo]").innerHTML = icon("undo", 20, 2.2); $("[data-prev]").innerHTML = icon("left", 22, 2.6); $("[data-next]").innerHTML = icon("right", 22, 2.6);

/* Each set runs along its own ramp. A dhikr sits on one colour and floods to the next, and that flood becomes the next page. */
const RAMP = {
  morning: ["#ffc9d8", "#ff9fb2", "#ff9676", "#ffb057", "#ffd052", "#ffe98a"], evening: ["#ffb27a", "#ff8f8a", "#f07fb8", "#b57be0", "#7d74e8", "#5a63cf"],
  after: ["#d3f5dd", "#93e5b4", "#5fd3b4", "#6fd0de"], tasbih: ["#cfe4ff", "#9cc6ff", "#a9b0ff", "#d2b1ff", "#ffb8e4"], sleep: ["#a5a0f0", "#8089e8", "#6a9bdd", "#7fb7d9"],
  wake: ["#fff0a8", "#ffd84f", "#ffb84d", "#ff9f6b"], quran: ["#e6d6ff", "#c9aaff", "#f3a4e2", "#ffacb4"], prophets: ["#ffe0c2", "#ffc08a", "#f7a08f", "#ec94b8"],
};
const rgb = (el) => getComputedStyle(el).backgroundColor, tint = () => Z.tint(rgb($(".panel.open") || (S0 ? run : $("#day .band"))), false);
const pos = (i) => { const x = (i * 0.23) % 2; return x > 1 ? 2 - x : x; }; // walks up and down the ramp so each flood is clearly a new colour
const DARKINK = { morning: "#3b0a1c", evening: "#22062f", after: "#04301f", tasbih: "#0b1b52", sleep: "#0d0a3a", wake: "#3a2200", quran: "#2b0a55", prophets: "#40140c" };
const ramp = (id, t) => { const r = RAMP[id], x = Z.clamp(t, 0, 1) * (r.length - 1), i = Math.min(r.length - 2, Math.floor(x)); return `color-mix(in oklab, ${r[i + 1]} ${((x - i) * 100).toFixed(1)}%, ${r[i]})`; };
const BAND = { Fajr: ["#ffc9d8", "#ff93ab", "#3b0a1c"], Dhuhr: ["#ffe07a", "#ffbf1f", "#3a2200"], Asr: ["#ffbf94", "#ff935c", "#401403"], Maghrib: ["#e3a6ef", "#c679dc", "#2d0640"], Isha: ["#9aa4f5", "#7079e6", "#0b0e45"] };

function day() {
  const st = Z.status(), P = Z.PRAYERS, id = Z.autoCat(), s = Z.session(id), h = Z.hijri();
  const len = (p, i) => (i < 4 ? st.t[P[i + 1]] : st.t.Fajr + 1440) - st.t[p];
  const html = P.map((p, i) => { const [a, b, k] = BAND[p], sty = `--a:${a};--b:${b};--ink:${k}`;
    if (p !== st.next) return `<div class="band" data-p="${p}" style="${sty};flex:${(0.62 + len(p, i) / 700).toFixed(2)} 1 0"><span><i style="font-style:normal">${Z.name(p)}</i><i class="num" style="font-style:normal">${Z.fmt(st.t[p])}</i></span></div>`;
    return `<div class="band now" data-p="${p}" style="${sty};flex:7.4 1 0"><i class="lv" style="transform:scaleX(${st.pct})"></i><div class="hd"><button data-open="month">${Z.dfmt(Z.today(), { weekday: "short", day: "numeric", month: "short" })}${Z.ar() ? "، " : ", "}${h.d} ${h.name}</button><span class="tools"><button class="ib" data-open="sets" aria-label="All azkar">${icon("book", 20, 2)}</button><button class="ib" data-open="month" aria-label="Month">${icon("cal", 20, 2.2)}</button><button class="ib" data-open="set" aria-label="Settings">${icon("gear", 20, 2.2)}</button></span></div>
      <h1>${Z.name(p)}</h1><p>${Z.t("in {t}, at {a}", { t: Z.dur(st.left), a: Z.fmt(st.at) })}</p><button class="cta" data-cat="${id}">${s.cat.title}<small>${s.done ? Z.t("done") : s.tapped ? Z.t("{n} left, {m} min", { n: s.items.length - s.doneItems, m: s.minutes }) : Z.t("{m} min", { m: s.minutes })}</small></button></div>`; }).join("");
  if (html !== day.h) { $("#day").innerHTML = day.h = html; const n = $(".now h1"); const w = pop.clientWidth - 35, z = parseFloat(getComputedStyle(n).fontSize); if (n.scrollWidth > w) n.style.fontSize = (z * w) / n.scrollWidth + "px"; tint(); }
}
let S0 = null;
const SW = 2.2; $$("[data-side]").forEach((b) => { b.innerHTML = icon("side", 20, SW); b.hidden = !Z.hasSidebar; b.onclick = (e) => { e.stopPropagation(); Z.openSidebar(S0?.id); }; });
const count = Z.counter({ session: () => S0, hold: 430, draw: (k) => { show(k); if (k === "tap" || k === "item") $(".big").animate([{ transform: "translateY(10px)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,1.6,.4,1)" }); } });
function show(kind) {
  const first = kind === true, s = S0, x = s.item, N = s.items.length, fin = s.done && kind !== "item"; run.classList.toggle("fin", fin);
  run.style.setProperty("--ink", DARKINK[s.id]);
  if (fin) { run.style.setProperty("--a", ramp(s.id, 1)); $("#lv").style.transform = "scaleY(0)"; $(".swatch").innerHTML = s.items.map((_, i) => `<i style="background:${ramp(s.id, pos(i))}"></i>`).join(""); const st = Z.status(); $("#fin h2").textContent = Z.t("Done."); $("#fin p").textContent = Z.t("{x}, {n} counts. {p} is in {t}.", { x: s.cat.title, n: s.taps, p: Z.name(st.next), t: Z.dur(st.left) }); $(".ti").textContent = ""; $(".r").textContent = ""; $("#fin .cta").style.cssText = `--a:${ramp(s.id, 1)}`; return; }
  if (show.id !== x.id || first) { show.id = x.id; const lv = $("#lv"); lv.classList.add("snap"); run.style.setProperty("--a", ramp(s.id, pos(s.idx))); run.style.setProperty("--b", ramp(s.id, pos(s.idx + 1))); lv.style.transform = "scaleY(0)"; lv.offsetWidth; lv.classList.remove("snap");
    $(".pre").textContent = x.pre; $(".txt").textContent = x.text; $(".note").textContent = x.note || x.source; const b = $(".box"); b.scrollTop = 0; requestAnimationFrame(() => Z.fit(b.firstElementChild, 58, 19, b));
    b.firstElementChild.animate([{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: Z.reduced ? 0 : 380, easing: "cubic-bezier(.25,1,.35,1)" }); }
  $("#lv").style.transform = `scaleY(${s.pct})`; $(".ti").textContent = s.cat.title; $(".r").textContent = `${s.idx + 1} / ${N}`;
  $(".big").textContent = x.n - s.count; $(".big").classList.toggle("l3", x.n - s.count > 99); $(".of").textContent = Z.t(x.n - s.count === 1 ? "more time" : "more times");
  $(".dots").innerHTML = s.items.map((y) => `<i class="${s.countOf(y) >= y.n ? "f" : ""}"></i>`).join(""); $("[data-prev]").disabled = !s.idx; $("[data-next]").disabled = s.idx === N - 1;
}
function open(id) { S0 = Z.session(id).resume(); panel(); pop.classList.add("on-run"); Z.shown("azkar"); show(true); tint(); }
function close() { count.settle(); S0 = null; pop.classList.remove("on-run"); Z.shown(); day(); tint(); }
const step = count.step; Z.swipe(run, step);
function sets() { $("#sets .g").innerHTML = Z.CATS.map((c) => c.id).map((i) => { const s = Z.session(i), p = s.tapped / s.taps; return `<button data-cat="${i}" style="--a:${ramp(i, 0.12)};--b:${ramp(i, 0.6)};--ink:${DARKINK[i]};--p:${p}"><i style="transform:scaleY(${p})"></i><b>${s.cat.en}</b><small><span>${s.done ? Z.t("Done") : Z.ar() ? Z.adhkar(s.items.length) : `${s.items.length} adhkar`}</span>${Z.ar() ? "" : `<em lang="ar">${s.cat.short || s.cat.ar}</em>`}</small></button>`; }).join(""); }
function month() { const D = Z.monthDays(), t = Z.today(); $("#month h2").textContent = Z.dfmt(t, { month: "long", year: "numeric" }); $("#month .hd").innerHTML = `<i></i>` + Z.PRAYERS.map((p) => `<span>${Z.name(p)}</span>`).join("");
  $("#month .rows").innerHTML = D.map((d, i) => { const T = Z.times(d), now = +d === +t, f = Z.fast(d); return `<div class="row ${now ? "t" : ""} ${f ? "f" : ""}" style="--ink:${now ? DARKINK.evening : "#22062f"};--a:${now ? "#fff" : ramp("evening", i / D.length)}"><i style="font-style:normal"><b>${d.getUTCDate()}</b>${Z.dfmt(d, { weekday: "short" })}</i>${Z.PRAYERS.map((p) => `<span>${Z.fmt(T[p], false)}</span>`).join("")}</div>`; }).join("");
  const r = $("#month .t"); r.parentElement.scrollTop = r.offsetTop - r.parentElement.offsetTop - 190; }
function panel(id) { if (id || !S0) Z.shown(id); $$(".panel").forEach((p) => p.classList.toggle("open", p.id === id)); if (id === "sets") sets(); if (id === "month") month(); if (id === "set") Z.settings($("#set > div:last-child")); if (Z.native) requestAnimationFrame(tint); }
Z.go = (v) => { if (v === "azkar") return open(Z.autoCat()); close(); panel({ sets: "sets", month: "month", settings: "set" }[v]); };
pop.addEventListener("click", (e) => { const b = e.target.closest("[data-again],[data-open],[data-x],[data-close],[data-cat],[data-prev],[data-next],[data-undo],[data-tap]"); if (!b) return; const d = b.dataset;
  if ("again" in d) { S0.restart(); show(true); } else if (d.open) panel(d.open); else if ("x" in d) { panel(); day(); } else if ("close" in d) close(); else if (d.cat) open(d.cat); else if ("prev" in d) step(-1); else if ("next" in d) step(1); else if ("undo" in d) count.undo(); else count.tap(); });
Z.keys({ Space: () => (S0 ? count.tap() : open(Z.autoCat())), ArrowRight: () => step(1), ArrowLeft: () => step(-1), Backspace: count.undo, Escape: () => ($(".panel.open") ? panel() : close()) });
Z.on("tick", () => S0 || day()); Z.on("progress", () => (S0 ? show() : day()));
day(); if (Z.q.has("view")) Z.go(Z.q.get("view")); document.fonts.ready.then(() => { day.h = ""; S0 ? show(true) : day(); });
});
