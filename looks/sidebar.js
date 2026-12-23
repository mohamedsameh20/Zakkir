Z.start(() => {
  const { $, $$, icon } = Z, list = $("#ls");
  $("#undo").innerHTML = icon("undo", 19, 2); $("#skip").innerHTML = icon("down", 19, 2.2);
  let id = null, s = null, chosen = false, moved = 0;
  const fresh = () => { const w = Z.S.sidebarSet; return w && Date.now() - w.at < 15000 && Z.cat(w.id) ? w.id : null; };

  function head() {
    const st = Z.status(), N = s.items.length;
    $("#of").textContent = `${s.doneItems} of ${N}`;
    $("#left").textContent = `${s.done ? "All read" : `About ${s.minutes} min left`}. ${st.next} is in ${Z.dur(st.left)}.`;
    $("#pb").innerHTML = s.items.map((x) => `<i style="--p:${s.countOf(x) / x.n}"></i>`).join("");
  }
  function bar(full) {
    const x = s.item, k = s.count, f = $("footer"); f.hidden = s.done && !full; if (f.hidden) return;
    $("#tap").style.setProperty("--p", k / x.n);
    $("#tap b").textContent = k >= x.n ? "Done" : s.left === 1 ? "Count and move on" : "Count";
    $("#tap span").textContent = k ? `${k} of ${x.n}` : x.n === 1 ? "Once" : `${x.n} times`;
  }
  function draw(scroll) {
    head(); bar(); document.body.style.setProperty("--ts", Z.S.size);
    if (s.done) {
      const st = Z.status(), next = Z.CATS.filter((c) => c.id !== id && !Z.session(c.id).done).slice(0, 3);
      list.innerHTML = `<div class="done"><h2>${Z.esc(s.cat.title)} done</h2><p>All ${s.items.length} read. ${st.next} is in ${Z.dur(st.left)}.</p>${next.map((c) => `<button data-set="${c.id}">${c.title}</button>`).join("")}<button data-again>Read again</button></div>`; list.scrollTop = 0; return;
    }
    list.innerHTML = s.items.map((x, i) => {
      const ok = s.countOf(x) >= x.n;
      if (i === s.idx) return `<div class="cur" data-tap>${x.pre ? `<small lang="ar">${Z.esc(x.pre)}</small>` : ""}<p lang="ar" class="txt">${Z.esc(Z.plainText(x.text))}</p>${x.note || x.source ? `<small lang="ar">${Z.esc(x.note || x.source)}</small>` : ""}</div>`;
      return `<button class="it ${ok ? "ok" : ""}" data-i="${i}"><span class="n">${ok ? icon("check", 16, 2.8) : x.n > 1 ? "×" + x.n : ""}</span><p lang="ar" class="txt">${Z.esc(Z.plainText(x.text))}</p></button>`;
    }).join("");
    if (scroll) { const e = $(".cur"); list.scrollTo({ top: e.offsetTop - list.offsetTop - 58, behavior: scroll === "now" || Z.reduced ? "auto" : "smooth" }); }
  }
  const count = Z.counter({ session: () => s, hold: 340, draw(kind) { moved = performance.now(); if (kind === "tap" || kind === "item") { head(); bar(true); } else { const y = list.scrollTop; draw(); list.scrollTop = y; if (!s.done) draw("smooth"); } } });
  function choose(v, mine) { if (s) count.settle(); id = v; chosen = mine; s = Z.session(v).resume(); $("select").value = v; draw("now"); }

  $("select").innerHTML = Z.CATS.map((c) => `<option value="${c.id}">${c.title}</option>`).join("");
  $("select").onchange = (e) => choose(e.target.value, true);
  $("#tap").onclick = count.tap; $("#undo").onclick = count.undo; $("#skip").onclick = () => count.step(1);
  list.onclick = (e) => {
    const b = e.target.closest("[data-tap],[data-i],[data-set],[data-again]"); if (!b) return; const d = b.dataset;
    if (d.set) return choose(d.set, true); if ("again" in d) { s.restart(); return draw("now"); }
    // While someone is counting, a click that lands on a row because the list just moved is still a count.
    if ("tap" in d || performance.now() - moved < 1200) return count.tap();
    count.settle(); s.idx = +d.i; draw("smooth");
  };
  Z.keys({ Space: count.tap, ArrowDown: () => count.step(1), ArrowUp: () => count.step(-1), Backspace: count.undo });
  Z.on("progress", () => { const y = list.scrollTop; draw(); list.scrollTop = y; });
  Z.on("state", () => { const w = fresh(); if (w && w !== id) choose(w, true); else document.body.style.setProperty("--ts", Z.S.size); });
  Z.on("tick", () => { head(); if (!chosen && !s.tapped && Z.autoCat() !== id) choose(Z.autoCat(), false); });
  const asked = Z.q.get("set"); choose(fresh() || (Z.cat(asked) ? asked : Z.autoCat()), !!(fresh() || asked));
  document.fonts.ready.then(() => s.done || draw("now"));
});
