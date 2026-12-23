Z.start(() => {
const { $, $$, lerp, clamp, icon } = Z, pop = $("#pop");
$$("[data-x]").forEach((b) => (b.innerHTML = icon("x"))); $("[data-open=year]").innerHTML = icon("cal"); $(".ib[data-open=set]").innerHTML = icon("gear");
$("#read [data-close]").innerHTML = icon("down"); $("[data-prev]").innerHTML = icon("left", 22); $("[data-next]").innerHTML = icon("right", 22);
$(".mo").innerHTML = [..."JFMAMJJASOND"].map((m) => `<span>${m}</span>`).join("");

const { mix, css, skyAt, moon } = Sky, sep = Z.ar() ? "، " : ", ";
/* The popup is 420x580. On a phone the spare height goes to the sky, the path and the sheet. */
const W = pop.clientWidth || 420, H = pop.clientHeight || 580, more = Math.max(0, H - 580), AT = 166 + Math.round(more * 0.32), AH = 212 + Math.round(more * 0.2), HZ = AT + 150 + Math.round(more * 0.12), YH = H - 238;
for (const [k, v] of [["at", AT], ["ah", AH], ["tt", AT + AH + 4], ["sh", 134 + Math.round(more * 0.42)], ["yh", YH]]) pop.style.setProperty("--" + k, v + "px");
pop.classList.toggle("roomy", more > 190);
const canvas = (el, w, h) => { const r = Math.min(3, devicePixelRatio || 1); el.width = w * r; el.height = h * r; const c = el.getContext("2d"); c.scale(r, r); return c; };
const sky = canvas($("#sky"), W, H), arc = canvas($("#arc"), W, AH);
const rnd = Z.rng("stars"), STARS = Array.from({ length: 90 }, () => [rnd() * W, rnd() ** 1.4 * (HZ + 14), 0.4 + rnd() * 0.9, 0.35 + rnd() * 0.65]);
let cur = null, peek = null, raf = 0;

function drawSky(s) {
  const [z, m, h] = skyAt(s.alt), c = sky, hz = lerp(HZ, H + 60, s.read);
  let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, css(z)); g.addColorStop(0.62, css(m)); g.addColorStop(1, css(h)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const dark = clamp((-s.alt - 5) / 10, 0, 1);
  if (dark) for (const [x, y, r, a] of STARS) { c.fillStyle = `rgb(255 255 255/${a * dark})`; c.beginPath(); c.arc(x, y * (1 + s.read * 0.35), r, 0, 7); c.fill(); }
  if (dark && s.read < 0.5) moon(c, W - 68, 122, 21, Z.hijri().d, dark * (1 - s.read * 2));
  if (s.read > 0) { // while reading, the light at the bottom of the page follows your progress
    const y = H - 20 - clamp(s.alt + 14, 0, 30) * 3, warm = clamp(1 - Math.abs(s.alt) / 16, 0, 1);
    g = c.createRadialGradient(W / 2, y, 10, W / 2, y, 240); g.addColorStop(0, `rgb(255 214 160/${0.75 * warm * s.read})`); g.addColorStop(1, "rgb(255 190 140/0)"); c.fillStyle = g; c.fillRect(0, H - 280, W, 280);
  }
  if (s.read < 1) { // the ground
    const near = mix(mix(h, z, 0.62), [6, 16, 48], 0.18), far = mix(z, [4, 10, 34], 0.4);
    g = c.createLinearGradient(0, hz, 0, hz + 154); g.addColorStop(0, css(near, 1 - s.read)); g.addColorStop(1, css(far, 1 - s.read)); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
  }
}
const bend = (a) => (a >= 0 ? a : 20 * Math.tanh(a / 20));
function drawArc() {
  const c = arc, st = Z.status(), t = st.t, m = peek ?? st.m, base = HZ - AT, noon = Z.sunAt(t.Dhuhr).alt, k = Math.min(4.5, (base - 58) / Math.max(noon, 30));
  const X = (m) => (m / 1440) * W, Y = (m) => base - bend(Z.sunAt(m).alt) * k;
  c.clearRect(0, 0, W, AH);
  c.strokeStyle = "rgb(255 255 255/.5)"; c.lineWidth = 1; c.beginPath(); c.moveTo(0, base + 0.5); c.lineTo(W, base + 0.5); c.stroke();
  const path = (a, b, col, w) => { c.beginPath(); for (let i = a; i <= b; i += 6) c.lineTo(X(i), Y(i)); c.lineTo(X(b), Y(b)); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = "round"; c.stroke(); };
  path(0, 1440, "rgb(255 255 255/.32)", 1.5); path(t.Fajr, Math.max(t.Fajr, Math.min(m, 1440)), "rgb(255 255 255/.95)", 2.5);
  Z.PRAYERS.forEach((p, i) => { const x = X(t[p]), y = Y(t[p]), lx = 8 + (W - 16) * ((i + 0.5) / 5), past = t[p] <= m;
    c.strokeStyle = "rgb(255 255 255/.38)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + 7); const my = Math.min(y + 7 + (AH - y) * 0.55, AH - 6); c.bezierCurveTo(x, my, lx, AH - (AH - y) * 0.45, lx, AH); c.stroke();
    c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = past ? "#fff" : css(skyAt(cur.alt)[0]); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke(); });
  const s = Z.sunAt(m), x = X(m), y = Y(m), up = clamp((s.alt + 3) / 4, 0, 1);
  if (up) { const g = c.createRadialGradient(x, y, 6, x, y, 58); g.addColorStop(0, `rgb(255 236 190/${0.75 * up})`); g.addColorStop(1, "rgb(255 236 190/0)"); c.fillStyle = g; c.fillRect(x - 60, y - 60, 120, 120); }
  c.beginPath(); c.arc(x, y, 11, 0, 7); c.fillStyle = up ? "#fff6dd" : css(skyAt(cur.alt)[0]); c.fill(); c.strokeStyle = up ? "#fff" : "rgb(255 255 255/.85)"; c.lineWidth = 2; c.stroke();
}
function aim() { // where the sky should be heading
  if (!S0) return { alt: Z.sunAt(peek ?? Z.now()).alt, read: 0 };
  const p = S0.tapped / S0.taps;
  if (S0.id === "morning") return { alt: lerp(-15, 14, p), read: 1 };
  if (S0.id === "evening") return { alt: lerp(9, -20, p), read: 1 };
  return { alt: Z.sunAt(Z.now()).alt, read: 1 };
}
function paint() {
  raf = 0; const a = aim(); cur ||= a; const f = Z.reduced ? 1 : peek != null ? 0.5 : 0.09;
  cur = { alt: lerp(cur.alt, a.alt, f), read: lerp(cur.read, a.read, f * 1.5 > 1 ? 1 : f * 1.5) };
  const still = Math.abs(cur.alt - a.alt) < 0.05 && Math.abs(cur.read - a.read) < 0.004; if (still) cur = a;
  drawSky(cur); Z.tint(css(skyAt(cur.alt)[0]), true); if (!S0) drawArc(); if (!still) kick();
}
const kick = () => (raf ||= requestAnimationFrame(paint));

let S0 = null, focus = null;
const SW = 1.8; $$("[data-side]").forEach((b) => { b.innerHTML = icon("side", 20, SW); b.hidden = !Z.hasSidebar; b.onclick = (e) => { e.stopPropagation(); Z.openSidebar(S0?.id); }; });
const count = Z.counter({ session: () => S0, draw: (k) => { if (k === "tap" || k === "item") $(".cnt span").animate([{ transform: "translateY(-5px)" }, { transform: "none" }], { duration: 180 }); read(k); } });
function home() {
  const st = Z.status(), m = peek ?? st.m, h = Z.hijri();
  $(".place").innerHTML = `${Z.esc(Z.place().name)}<span>${Z.dfmt(Z.today(), { weekday: "long", day: "numeric", month: "long" })}${sep}${h.d} ${h.name}</span>`;
  if (peek != null) { const q = Z.PRAYERS.filter((p) => st.t[p] <= m).pop(); $(".next h1").textContent = Z.fmt(m); $(".next p").textContent = q ? Z.t("{t} after {p}", { t: Z.dur(m - st.t[q]), p: Z.name(q) }) : Z.t("{t} before Fajr", { t: Z.dur(st.t.Fajr - m) }); }
  else if (focus) { const d = st.t[focus] - st.m; $(".next h1").textContent = Z.name(focus); $(".next p").textContent = Z.t(d > 0 ? "in {t}, at {a}" : "{t} ago, at {a}", { t: Z.dur(Math.abs(d)), a: Z.fmt(st.t[focus]) }); }
  else { $(".next h1").textContent = Z.name(st.next); $(".next p").textContent = Z.t(st.tomorrow ? "in {t}, at {a} tomorrow" : "in {t}, at {a}", { t: Z.dur(st.left), a: Z.fmt(st.at) }); }
  $(".next p + p").textContent = peek == null && !focus && st.next === "Fajr" ? Z.t("Last third of the night from {a}", { a: Z.fmt(st.lastThird) }) : "";
  $(".times").innerHTML = Z.PRAYERS.map((p) => `<button data-p="${p}" class="${p === (focus || st.next) ? "on" : st.t[p] < st.m ? "past" : ""}">${Z.name(p)}<b class="num">${Z.fmt(st.t[p], false)}</b></button>`).join("");
  const id = Z.autoCat(), s = Z.session(id);
  $(".go b").textContent = s.done ? Z.t("{x}, done", { x: s.cat.title }) : s.cat.title; $(".go small").textContent = s.done ? Z.t("Open again any time today") : s.tapped ? Z.t("{d} of {n} read, about {m} min left", { d: s.doneItems, n: s.items.length, m: s.minutes }) : Z.t("{n} adhkar, about {m} min", { n: Z.adhkar(s.items.length), m: s.minutes });
  $(".go .pill").textContent = Z.t(s.done ? "Open" : s.tapped ? "Continue" : "Begin"); $(".go").dataset.cat = id;
  const night = Z.sunAt(m).alt < -3; pop.classList.toggle("night", night); kick();
}
$(".sets").innerHTML = Z.CATS.map((c) => `<button data-cat="${c.id}">${Z.cat(c.id).en}</button>`).join("");

function read(kind) {
  const s = S0, x = s.item, fin = s.done && kind !== "item"; pop.classList.toggle("finished", fin);
  $(".rh b").textContent = s.cat.title; $(".rh span").textContent = Z.t("{d} of {n}", { d: s.idx + 1, n: s.items.length });
  if (fin) { const st = Z.status(); $(".fin h2").textContent = Z.t(s.id === "evening" ? "Night has settled in" : s.id === "morning" ? "It’s light out" : "All read"); $(".fin p").textContent = Z.t("{x} finished at {a}. {p} is in {t}.", { x: s.cat.title, a: Z.fmt(st.m), p: Z.name(st.next), t: Z.dur(st.left) }); }
  $(".cnt span").textContent = s.count; $(".cnt small").textContent = Z.t("of {n}", { n: x.n });
  if (read.id !== x.id) { read.id = x.id; $(".pre").textContent = x.pre; $(".txt").textContent = x.text; $(".note").textContent = x.note || x.source; const b = $(".box"); b.scrollTop = 0; requestAnimationFrame(() => Z.fit(b.firstElementChild, 46, 21, b)); b.firstElementChild.animate([{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], { duration: Z.reduced ? 0 : 320, easing: "cubic-bezier(.2,.8,.2,1)" }); }
  $("[data-prev]").disabled = !s.idx; $("[data-next]").disabled = s.idx === s.items.length - 1; kick();
}
function open(id) { S0 = Z.session(id).resume(); read.id = null; pop.classList.add("reading"); Z.shown("azkar"); read(); $(".tapzone").focus({ preventScroll: true }); }
function close() { count.settle(); S0 = null; pop.classList.remove("reading", "finished"); Z.shown(); home(); }
const step = count.step; Z.swipe($(".tapzone"), step);

function year() {
  const c = canvas($("#yc"), W, YH), y = Z.today().getUTCFullYear(), days = []; for (let d = new Date(Date.UTC(y, 0, 1, 12)); d.getUTCFullYear() === y; d = Z.addDays(d, 1)) days.push(d);
  const T = days.map((d) => Z.times(d)), cw = W / days.length;
  const px = document.createElement("canvas"); px.width = days.length; px.height = 171; const pc = px.getContext("2d"), im = pc.createImageData(days.length, 171);
  T.forEach((t, i) => { for (let r = 0; r < 171; r++) { const col = skyAt(Z.sunAt((r * 1440) / 171, days[i]).alt), v = mix(col[1], col[2], 0.45), o = (r * days.length + i) * 4; im.data[o] = v[0]; im.data[o + 1] = v[1]; im.data[o + 2] = v[2]; im.data[o + 3] = 255; } });
  pc.putImageData(im, 0, 0); c.imageSmoothingQuality = "high"; c.drawImage(px, 0, 0, W, YH);
  Z.PRAYERS.forEach((p) => { c.beginPath(); T.forEach((t, i) => c.lineTo((i + 0.5) * cw, (t[p] / 1440) * YH)); c.strokeStyle = "rgb(255 255 255/.92)"; c.lineWidth = 1.6; c.stroke(); });
  const snap = c.getImageData(0, 0, c.canvas.width, c.canvas.height), el = $("#yc"); let at = days.findIndex((d) => +d === +Z.today());
  const show = (i) => { at = clamp(i, 0, days.length - 1); c.putImageData(snap, 0, 0); const x = (at + 0.5) * cw; c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, YH); c.stroke(); Z.PRAYERS.forEach((p) => { c.beginPath(); c.arc(x, (T[at][p] / 1440) * YH, 4.5, 0, 7); c.fillStyle = "#fff"; c.fill(); });
    const f = Z.fastText(days[at]); $("#year .d b").textContent = Z.dfmt(days[at], { weekday: W < 420 ? "short" : "long", day: "numeric", month: "long" }); $("#year .d span").textContent = Z.hijri(days[at]).text + (f ? sep + f : "");
    $(".yt").innerHTML = Z.PRAYERS.map((p) => `<div>${Z.name(p)}<b>${Z.fmt(T[at][p], false)}</b></div>`).join(""); };
  show(at); el.onpointermove = el.onpointerdown = (e) => show(Math.floor(e.offsetX / cw)); year.step = (d) => show(at + d);
}
function panel(id) { Z.shown(id); $$(".panel").forEach((p) => p.classList.toggle("open", p.id === id)); if (id === "year") year(); if (id === "set") Z.settings($("#set > div:last-child")); }
Z.go = (v) => { if (v === "azkar") { panel(); open(Z.autoCat()); } else { close(); panel({ month: "year", settings: "set" }[v]); } };

pop.addEventListener("click", (e) => { const b = e.target.closest("[data-again],[data-open],[data-x],[data-close],[data-cat],[data-tap],[data-prev],[data-next],[data-p]"); if (!b) return; const d = b.dataset;
  if ("again" in d) { S0.restart(); read.id = null; read(); } else if (d.open) panel(d.open); else if ("x" in d) { panel(); home(); } else if ("close" in d) close(); else if (d.cat) open(d.cat); else if ("tap" in d) count.tap(); else if ("prev" in d) step(-1); else if ("next" in d) step(1); else if (d.p) { focus = focus === d.p ? null : d.p; home(); } });
const A = $("#arc"); const mv = (e) => { peek = clamp((e.offsetX / W) * 1440, 0, 1439); home(); };
A.onpointerdown = (e) => { A.setPointerCapture(e.pointerId); mv(e); }; A.onpointermove = (e) => A.hasPointerCapture(e.pointerId) && mv(e); A.onpointerup = A.onpointercancel = () => { peek = null; home(); };
Z.keys({ Backspace: count.undo, Space: () => (S0 ? count.tap() : open(Z.autoCat())), ArrowRight: () => ($("#year").classList.contains("open") ? year.step(1) : step(1)), ArrowLeft: () => ($("#year").classList.contains("open") ? year.step(-1) : step(-1)), Escape: () => ($(".panel.open") ? panel() : close()) });
Z.on("tick", () => S0 || home()); Z.on("progress", () => (S0 ? read() : home()));
home(); if (Z.q.has("view")) Z.go(Z.q.get("view")); document.fonts.ready.then(() => S0 && ((read.id = null), read()));
});
