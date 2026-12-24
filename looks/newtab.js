Z.start(() => {
const { $, lerp, clamp } = Z, { mix, css, skyAt, moon } = Sky, cv = $("#sky"); let c, W, H, cur = null, peek = null, raf = 0;
const r = Z.rng("wide"), STARS = Array.from({ length: 260 }, () => [r(), r() ** 1.3 * 0.62, 0.5 + r() * 1.1, 0.3 + r() * 0.7]);
const duas = Z.DATA.quran.filter((x) => x.text.length < 150); let di = Math.floor(Z.today() / 864e5) % duas.length;
function size() { const k = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * k; cv.height = H * k; c = cv.getContext("2d"); c.scale(k, k); cur = null; draw(); }
const bend = (a) => (a >= 0 ? a : 20 * Math.tanh(a / 20));
function paint() {
  raf = 0; const st = Z.status(), t = st.t, m = peek ?? st.m, want = Z.sunAt(m).alt; cur ??= want; cur = Math.abs(cur - want) < 0.05 || Z.reduced ? want : lerp(cur, want, peek != null ? 0.45 : 0.1);
  const [z, mid, h] = skyAt(cur), hz = H * 0.55, k = Math.min((H * 0.27) / Math.max(38, Z.sunAt(t.Dhuhr).alt), 7), X = (x) => (x / 1440) * W, Y = (x) => hz - bend(Z.sunAt(x).alt) * k * (Z.sunAt(x).alt < 0 ? 0.8 : 1);
  let g = c.createLinearGradient(0, 0, 0, hz); g.addColorStop(0, css(z)); g.addColorStop(0.6, css(mid)); g.addColorStop(1, css(h)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const dark = clamp((-cur - 5) / 10, 0, 1); if (dark) { for (const [x, y, s, a] of STARS) { c.fillStyle = `rgb(255 255 255/${a * dark})`; c.beginPath(); c.arc(x * W, y * H, s, 0, 7); c.fill(); } moon(c, W * 0.7, H * 0.24, 38, Z.hijri().d, dark); }
  g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, css(mix(mix(h, z, 0.62), [6, 16, 48], 0.18))); g.addColorStop(0.55, css(mix(z, [4, 10, 34], 0.45))); g.addColorStop(1, css(mix(z, [4, 10, 34], 0.6))); c.fillStyle = g; c.fillRect(0, hz, W, H - hz);
  const line = (a, b, s, w) => { c.beginPath(); for (let i = a; i <= b; i += 4) c.lineTo(X(i), Y(i)); c.strokeStyle = s; c.lineWidth = w; c.lineJoin = "round"; c.stroke(); };
  line(0, 1440, "rgb(255 255 255/.34)", 2); if (m > t.Fajr) line(t.Fajr, m, "#fff", 3.5);
  for (const p of Z.PRAYERS) { c.beginPath(); c.arc(X(t[p]), Y(t[p]), 6, 0, 7); c.fillStyle = t[p] <= m ? "#fff" : css(z); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.stroke(); }
  const x = X(m), y = Y(m), up = clamp((Z.sunAt(m).alt + 3) / 4, 0, 1); if (up) { g = c.createRadialGradient(x, y, 10, x, y, 150); g.addColorStop(0, `rgb(255 236 190/${0.7 * up})`); g.addColorStop(1, "rgb(255 236 190/0)"); c.fillStyle = g; c.fillRect(x - 150, y - 150, 300, 300); }
  c.beginPath(); c.arc(x, y, 19, 0, 7); c.fillStyle = up ? "#fff6dd" : css(z); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 2.5; c.stroke();
  $("#ps").innerHTML = Z.PRAYERS.map((p, i) => { const low = p === "Isha" || p === "Fajr", yy = Y(t[p]); return `<div class="p ${t[p] < m ? "past" : ""}" style="position:fixed;left:${X(t[p]) + (p === "Maghrib" ? -44 : p === "Asr" ? 50 : p === "Isha" ? 34 : p === "Fajr" ? -34 : 0)}px;top:${p === "Dhuhr" ? yy - 62 : p === "Asr" ? yy - 28 : p === "Maghrib" ? yy + 12 : yy + 14}px">${p}<b>${Z.fmt(t[p], false)}</b></div>`; }).join("");
  if (cur !== want) kick();
}
const kick = () => (raf ||= requestAnimationFrame(paint));
function draw() { const st = Z.status(), m = peek ?? st.m, h = Z.hijri(), id = Z.autoCat(), s = Z.session(id), p = s.tapped / s.taps, q = Z.PRAYERS.filter((x) => st.t[x] <= m).pop();
  $("h1").textContent = peek != null ? Z.fmt(m) : st.next; $(".next p").textContent = peek != null ? (q ? `${Z.dur(m - st.t[q])} after ${q}` : `${Z.dur(st.t.Fajr - m)} before Fajr`) : `in ${Z.dur(st.left)}, at ${Z.fmt(st.at)}`;
  $(".now b").textContent = Z.fmt(st.m); $(".now span").innerHTML = `${Z.dfmt(Z.today(), { weekday: "long", day: "numeric", month: "long" })}<br>${h.text}${Z.fast() ? `, ${Z.fastText().replace("White", "white")}` : ""}<br>${Z.esc(Z.place().name)}`;
  $(".go b").textContent = s.cat.title; $(".go small").textContent = s.done ? "Done for today" : s.tapped ? `${s.items.length - s.doneItems} left, about ${s.minutes} min` : `${s.items.length} adhkar, about ${s.minutes} min`; $(".go svg").innerHTML = `<circle cx="24" cy="24" r="20" stroke="#dbe6f0"/><circle cx="24" cy="24" r="20" stroke="#1f78d1" pathLength="100" stroke-dasharray="${p * 100} 100" stroke-linecap="${p ? "round" : "butt"}"/>`;
  const x = duas[di]; $(".dua p").textContent = x.text; $(".dua small").textContent = x.source; kick(); }
$(".dua").onclick = () => { di = (di + 1) % duas.length; draw(); $(".dua p").animate([{ opacity: 0 }, { opacity: 1 }], 300); }; $(".go").onclick = () => { const id = Z.autoCat(); Z.hasSidebar ? Z.openSidebar(id) : (location.href = Z.url("looks/sidebar.html?set=" + id)); };
$("#cfg").onclick = () => { const l = Z.S.look; location.href = Z.url(`looks/${l === "classic" ? "daylight" : l}.html?stay&view=settings`); };
const mv = (e) => { peek = clamp((e.clientX / W) * 1440, 0, 1439); draw(); }; cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); mv(e); }; cv.onpointermove = (e) => cv.hasPointerCapture(e.pointerId) && mv(e); cv.onpointerup = cv.onpointercancel = () => { peek = null; draw(); };

addEventListener('resize', size); Z.on('tick', () => peek == null && draw()); Z.on('progress', draw); size();
});
