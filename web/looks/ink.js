Z.start(() => {
const { $, $$, icon, t } = Z, pop = $("#pop"), rtl = Z.ar();
const HEART = '<path d="M12 19.500 5.200 12.900a4.300 4.300 0 0 1 6.100-6.100l.7.700.7-.700a4.300 4.300 0 0 1 6.100 6.100z"/>', heart = (on) => icon("x", 20, 2).replace(/<path.*\/>/, on ? HEART.replace("<path", '<path fill="currentColor"') : HEART);
$$("[data-x]").forEach((b) => (b.innerHTML = icon("x", 20, 2.2))); $$("[data-open=sets]").forEach((b) => (b.innerHTML = icon("book", 20, 2))); $$("header [data-open=month]").forEach((b) => (b.innerHTML = icon("cal", 20, 2))); $$("header [data-open=set]").forEach((b) => (b.innerHTML = icon("gear", 20, 2)));
$("#read [data-close]").innerHTML = icon("x", 21, 2.2); $("[data-back]").innerHTML = icon("left", 24, 2.2); $("[data-next]").innerHTML = icon("right", 24, 2.2);

/* ---------- colours: ground, ink, dot, and for dark themes the slab and what is written on it ---------- */
const THEMES = {
  sun: ["Yellow", "#ffd02e", "#1a1a55", "#f2412b"], mint: ["Mint", "#b5f0d0", "#0a3d34", "#ff5638"], sky: ["Sky", "#bfe0ff", "#0c2f6b", "#ff5a36"], rose: ["Rose", "#ffc6d3", "#5a0f2e", "#e8352e"],
  lilac: ["Lilac", "#d8caff", "#2a1470", "#ff5638"], lime: ["Lime", "#d6f25c", "#1f3310", "#ff4f2e"], clay: ["Clay", "#ff9a75", "#3a0d12", "#fff3dc"], paper: ["White", "#ffffff", "#141a2e", "#ff5638"],
  night: ["Night", "#17164f", "#f3f1ff", "#ff6a55", "#2e2c86"], forest: ["Forest", "#0b4a3e", "#e9fff4", "#ffb020", "#14705d"], plum: ["Plum", "#45102f", "#ffe6f0", "#ff8a4c", "#742050"], black: ["Black", "#000000", "#f4f4f4", "#ffd02e", "#262626"],
};
const dark = (k) => THEMES[k].length > 4;
const theme = () => { const k = THEMES[Z.S.theme] ? Z.S.theme : "sun", st = Z.status(); return Z.S.dusk && !dark(k) && st.night ? "night" : k; };
function paint(el, k) { const [, bg, ink, dot, slab] = THEMES[k]; for (const [n, v] of Object.entries({ bg, ink, dot, slab: slab || ink, on: slab ? ink : bg })) el.style.setProperty("--" + n, v); }
let painted = ""; function dress() { const k = theme(); if (k === painted) return; painted = k; paint(pop, k); pop.classList.toggle("dark", dark(k)); Z.tint(THEMES[k][1], dark(k)); }

/* ---------- the shape from the icon, at any size ---------- */
const LEAN = 0.32;
function mold(el, spur, cut, r) { // el fills the width; the body starts `spur` px below its top
  const w = el.clientWidth, h = el.clientHeight, x = h * LEAN; if (!w) return;
  $(".shape", el).style.clipPath = `path("M0 ${h}L${x} 0L${x + cut} ${cut * 0.5}L${x + cut - (spur - cut * 0.5) * LEAN} ${spur}H${w - r}Q${w} ${spur} ${w} ${spur + r}V${h}Z")`;
}
const MARK = (k) => { const [, bg, ink, dot] = THEMES[k]; return `<svg viewBox="18 24 72 62" aria-hidden="true"><path d="M22 78L45 36L52 40L47 49H66C78 49 84 56 84 67V78Z" fill="${ink}"/><path d="M10 63.500H69" stroke="${bg}" stroke-width="3.600" stroke-linecap="round"/><circle cx="63" cy="37" r="7.200" fill="${dot}"/></svg>`; };

/* ---------- home ---------- */
const weekHTML = () => { const w = Z.week(); return `<span class="days">${w.map((d, i) => `<i class="${d.morning ? "m" : ""} ${d.evening ? "e" : ""} ${i === 6 ? "t" : ""}"><b></b>${Z.dfmt(d.day, { weekday: "narrow" })}</i>`).join("")}</span>`; };
const btn = (id, label, cls = "") => `<button class="go ${cls}" data-cat="${id}">${label}</button>`;
function home() {
  dress(); const st = Z.status(), id = Z.autoCat(), s = Z.session(id).resume(), h = Z.hijri(), sep = rtl ? "، " : ", ";
  $(".where").textContent = `${Z.dfmt(Z.today(), { weekday: "short", day: "numeric", month: "short" })}${sep}${h.d} ${h.name}`;
  $(".next h1").textContent = Z.name(st.next); $(".next p").textContent = t(st.tomorrow ? "in {t}, at {a} tomorrow" : "in {t}, at {a}", { t: Z.dur(st.left), a: Z.fmt(st.at) });
  const ti = Z.PRAYERS.map((p) => `<span class="${p === st.next ? "on" : ""}">${Z.name(p)}<b>${Z.fmt(st.t[p], false)}</b></span>`).join(""); if (ti !== home.t) $(".times").innerHTML = home.t = ti;
  const p = s.part, quick = s.done || s.parts[p].items.length < 4 ? null : Z.session("quick"), left = s.parts.filter((_, i) => !s.partDone(i)).length;
  const what = s.done ? t("Done today") : s.parts.length > 1 ? t("Part {a} of {b}, about {m} min", { a: p + 1, b: s.parts.length, m: s.partMinutes(p) }) : t("{m} min", { m: s.partMinutes(p) });
  const html = `<h2>${s.cat.title}</h2><p>${what}</p>${s.parts.length > 1 ? `<div class="segs">${s.parts.map((_, i) => `<i class="${s.partDone(i) ? "f" : i === p ? "n" : ""}"></i>`).join("")}</div>` : `<div class="segs"></div>`}<div class="gos">${s.done ? (Z.session("tasbih").done ? btn(id, t("Read again")) : btn("tasbih", t("One more: Tasbih"))) : btn(id, t(s.tapped ? "Continue" : "Begin"))}${quick ? btn("quick", t("One minute"), "q") : ""}</div>`;
  if (html !== home.h) $("#home .in").innerHTML = home.h = html;
  // The dot rolls along the slab from the last prayer to the next.
  const el = $("#home .slab"), a = el.clientHeight * LEAN + 62, b = el.clientWidth - 74; $("#home .ball").style.transform = `translate(${(rtl ? b - (b - a) * st.pct : a + (b - a) * st.pct).toFixed(1)}px,0)`;
}

/* ---------- reading: the text, one button, and how much of this part is left ---------- */
let S0 = null, part = 0, resting = false;
const count = Z.counter({ session: () => S0, hold: 330, draw: show });
function show(kind) {
  const s = S0, x = s.item; if (!x) return close(); if (kind === "item") return button(true);
  if (s.done) return finish(); if (kind !== true && part >= 0 && s.part !== part && s.partDone(part)) return rest();
  part = s.part; resting = false; pop.classList.remove("on-fin");
  if (kind === true || show.id !== x.id) {
    show.id = x.id; const box = $("#read .box"); refit(); $(".why").hidden = !x.note; $(".note").hidden = !!x.note || !x.source;
    if (!Z.reduced) box.firstElementChild.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
  }
  button(kind === "tap"); $("[data-back]").disabled = !s.idx && !s.count; $("[data-next]").disabled = s.idx === s.items.length - 1;
}
/** Lays the current dhikr out again, with no animation. */
function refit() { if (!S0?.item || S0.done) return; Z.text(S0.item, $("#read .box"), 38, 25); requestAnimationFrame(more); }
/** A soft edge at the bottom while there is more text to scroll to. */
function more() { const b = $("#read .box"); b.classList.toggle("more", b.scrollHeight - b.clientHeight - b.scrollTop > 14); }
$("#read .box").addEventListener("scroll", more, { passive: true });
function button(pop_) {
  const s = S0, x = s.item, k = s.count, full = k >= x.n, b = $(".big"); b.classList.toggle("ok", full); b.style.setProperty("--p", x.n > 1 ? k / x.n : full ? 1 : 0);
  $("span", b).innerHTML = full ? icon("check", 34, 3.2) : x.n === 1 ? t("Done") : `${k}<small>${t("of {n}", { n: x.n })}</small>`;
  if (pop_ && !Z.reduced) $("span", b).animate([{ transform: "scale(1.18)" }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(.2,1.4,.4,1)" });
  const P = s.parts[s.part]; $(".pips").innerHTML = P.items.map((y, i) => `<i class="${s.countOf(y) >= y.n ? "f" : P.from + i === s.idx ? "n" : ""}"></i>`).join(""); $(".pips").setAttribute("aria-label", t("{d} of {n}", { d: s.idx - P.from + 1, n: P.items.length }));
}
const mark = () => { if (Z.reduced) return; $("#fin svg .b").animate([{ transform: "translateY(16px) scaleY(.9)" }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,1.3,.4,1)" }); $("#fin circle").animate([{ transform: "translateY(-60px)", easing: "cubic-bezier(.5,0,.9,.6)" }, { transform: "none", offset: 0.5, easing: "cubic-bezier(.1,.6,.4,1)" }, { transform: "translateY(-13px)", offset: 0.7, easing: "cubic-bezier(.6,0,.9,.5)" }, { transform: "none" }], { duration: 760, delay: 120, fill: "backwards" }); };
/** Between two parts: a small finish, and the choice to stop here. */
function rest() {
  const s = S0, left = s.parts.filter((_, i) => !s.partDone(i)).length; resting = true; pop.classList.add("on-fin"); mark();
  $("#fin h2").textContent = t("Part {a} done", { a: part + 1 }); $("#fin p").textContent = t(left === 1 ? "One part left, about {m} min" : "The next one is about {m} min", { m: s.partMinutes(s.part) });
  $("#fin .wk").innerHTML = `<div class="segs">${s.parts.map((_, i) => `<i class="${s.partDone(i) ? "f" : ""}"></i>`).join("")}</div>`;
  $("#fin .more").innerHTML = `<button class="go" data-on>${t("Next part")}</button><button class="lk" data-close>${t("Enough for now")}</button>`;
}
function finish() {
  const s = S0, st = Z.status(), w = Z.week().filter((d) => d.morning || d.evening).length; resting = false; pop.classList.add("on-fin"); mark();
  $("#fin h2").textContent = s.id === "quick" ? t("A minute well spent") : t("{x}, done", { x: s.cat.title }); $("#fin p").textContent = `${Z.name(st.next)} ${t("in {t}", { t: Z.dur(st.left) })}`;
  $("#fin .wk").innerHTML = weekHTML() + (w > 1 ? `<small>${t("Azkar on {n} of the last 7 days", { n: w })}</small>` : "");
  $("#fin .more").innerHTML = `<button class="go" data-close>${t("Back to the day")}</button>${s.id === "quick" && !Z.session(Z.autoCat()).done ? `<button class="lk" data-cat="${Z.autoCat()}">${t("Carry on with the rest")}</button>` : `<button class="lk" data-again>${t("Read again")}</button>`}`;
}
function tap() { if (!S0) return; if (resting) return show(true); if (pop.classList.contains("on-fin")) return close(); count.tap(); }
/** One button for both: takes back the last count, or goes to the dhikr before. */
function back() { if (!S0 || pop.classList.contains("on-fin")) return; S0.count && S0.left ? count.undo() : (part = -1, count.step(-1)); }
function open(id) { S0 = Z.session(id).resume(); if (!S0.items.length) { S0 = null; return; } panel(); pop.classList.add("on-read"); Z.shown("azkar"); show(true); }
function close() { count.settle(); S0 = null; pop.classList.remove("on-read", "on-fin"); Z.shown(); home(); }
const step = (d) => { part = -1; count.step(d); }; Z.swipe($("#read"), step);

/* ---------- panels ---------- */
function sets() {
  $("#sets .ls").innerHTML = [...(Z.session("saved").items.length ? ["saved"] : []), ...Z.CATS.map((c) => c.id)].map((i) => { const s = Z.session(i); return `<button data-cat="${i}" class="${i === Z.autoCat() ? "cur" : ""}"><b>${s.cat.title}</b><small>${s.done ? t("Done today") : s.tapped ? t("{d} of {n} read", { d: s.doneItems, n: s.items.length }) : s.items.length === 1 && !rtl ? "1 dhikr" : t("{n} adhkar, about {m} min", { n: Z.adhkar(s.items.length), m: s.minutes })}</small>${rtl || !s.cat.ar ? "" : `<em lang="ar">${s.cat.short || s.cat.ar}</em>`}<i style="--p:${s.tapped / s.taps}"></i></button>`; }).join("");
}
function month() {
  const D = Z.monthDays(), now = Z.today(); $("#month h2").textContent = Z.dfmt(now, { month: "long", year: "numeric" }); $("#month .hd").innerHTML = "<i></i>" + Z.PRAYERS.map((p) => `<span>${Z.name(p)}</span>`).join("");
  $("#month .rows").innerHTML = D.map((d) => { const T = Z.times(d); return `<div class="row ${+d === +now ? "t" : ""} ${Z.fast(d) ? "f" : ""}"><i><b>${d.getUTCDate()}</b> ${Z.dfmt(d, { weekday: "short" })}</i>${Z.PRAYERS.map((p) => `<span>${Z.fmt(T[p], false)}</span>`).join("")}</div>`; }).join("");
  const r = $("#month .t"); r.parentElement.scrollTop = r.offsetTop - r.parentElement.offsetTop - 180;
}
function swatches() { $(".sw").innerHTML = Object.entries(THEMES).map(([k, v]) => `<button data-theme="${k}" aria-pressed="${Z.S.theme === k}"><i style="background:${v[1]}">${MARK(k)}</i>${t(v[0])}</button>`).join(""); $("#dusk").checked = !!Z.S.dusk; }
$("#dusk").onchange = (e) => { Z.set("dusk", e.target.checked); dress(); };
function panel(id) {
  const was = $("#text").classList.contains("open"); if (id || !S0) Z.shown(id); $$(".panel,.sheet").forEach((p) => p.classList.toggle("open", p.id === id));
  if (id === "sets") sets(); if (id === "month") month(); if (id === "set") { swatches(); Z.settings($("#set .form")); } if (id === "text") { Z.settings($("#text .form"), "reading"); saved(); } if (was && !id && S0) show(true);
}
Z.go = (v) => { if (v === "azkar") return open(Z.autoCat()); close(); panel({ sets: "sets", month: "month", settings: "set" }[v]); };
const saved = () => { const on = Z.isSaved(S0.item), b = $("[data-save]"); b.innerHTML = `${heart(on)}${t(on ? "Saved" : "Save this dhikr")}`; b.setAttribute("aria-pressed", on); };
pop.addEventListener("click", (e) => {
  const b = e.target.closest("[data-theme],[data-save],[data-again],[data-on],[data-open],[data-x],[data-close],[data-cat],[data-back],[data-next],.why,.sheet,[data-tap]"); if (!b) return; const d = b.dataset;
  if (d.theme) { Z.set("theme", d.theme); dress(); swatches(); $(`[data-theme="${d.theme}"]`).focus(); } else if ("save" in d) { Z.toggleSaved(S0.item); saved(); }
  else if (b.className === "why") { b.hidden = true; $(".note").hidden = false; $(".note").scrollIntoView({ block: "nearest" }); more(); }
  else if ("again" in d) { S0.restart(); show(true); } else if ("on" in d) show(true); else if (d.open) panel(d.open); else if ("x" in d) { panel(); S0 || home(); } else if ("close" in d) close(); else if (d.cat) open(d.cat);
  else if ("back" in d) back(); else if ("next" in d) step(1); else if ("tap" in d && !getSelection().toString()) tap();
});
Z.keys({ Space: () => (S0 ? tap() : open(Z.autoCat())), Enter: () => (S0 ? tap() : open(Z.autoCat())), ArrowRight: () => (rtl ? back() : step(1)), ArrowLeft: () => (rtl ? step(1) : back()), Backspace: back, Escape: () => ($(".panel.open,.sheet.open") ? panel() : close()) });
Z.on("tick", () => (dress(), S0 || home())); Z.on("progress", () => { if (!S0) home(); else if (!pop.classList.contains("on-fin")) show("sync"); }); Z.on("state", () => (S0 ? refit() : home()));
const lay = () => { const hs = $("#home .slab"); mold(hs, 62, 42, 62); $("#home .in").style.left = `${Math.round((hs.clientHeight - 80) * LEAN + 16)}px`; home(); }; 
// Firefox's popup reports a resize whenever its content changes, even at the same size. Answering those with a redraw never ends.
let size = ""; addEventListener("resize", () => { const now = `${innerWidth}x${innerHeight}`; if (now === size) return; size = now; lay(); refit(); }); size = `${innerWidth}x${innerHeight}`;
lay();
if (Z.q.has("view")) Z.go(Z.q.get("view")); document.fonts.ready.then(() => { lay(); refit(); });
});
