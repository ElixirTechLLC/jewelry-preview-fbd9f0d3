/* The owners' price board (docs/price-review.html, 2026-12-29): every priced piece with the photo and price its page opens on, as a
   shopper first sees them (js/pricing.js opening: 10K where that is cheaper, lab-grown, the smallest stone, the shortest length,
   ring size 7), the 14K and 18K figures, the other stone sizes and lengths, the natural version, and a note box under each piece.
   Notes save to the design API (design-api/api/price-notes.js) when the page is opened from its own link (?board=…, remembered in
   this browser); they are shared between the owners, and a note can be withdrawn from the browser that wrote it. Nothing here
   changes a price. Prices follow live gold like the shop, so they can move a little during the day. */
(function () {
  const PR = window.JW_PRICE, S = window.SITE || {}, ALL = window.CATALOG || [], IMAGES = window.IMAGES || {}, DIA = PR.DIAMONDS;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const money = (n) => (n == null ? "—" : "$" + Math.round(n).toLocaleString("en-US"));
  const fmtCt = (ct) => ({ 0.5: "½", 1.5: "1½", 2.5: "2½" })[ct] || String(ct);
  const when = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };

  /* ----- The pieces: every priced one, by department as the shop files them (js/site.js catOf) ----- */
  const catOf = (p) => (p.cat === "rings" && p.cls === "center" && !p.tags.includes("signet") && !p.tags.includes("birthstone") ? "engagement" : p.cat);
  const CAT = { engagement: "Engagement rings", wedding: "Wedding bands", rings: "Rings", earrings: "Earrings", bracelets: "Bracelets", chains: "Necklaces" };
  const ORDER = Object.keys(CAT);
  const byId = new Map(ALL.map((p) => [p.id, p]));
  const PIECES = ALL.map((p, i) => ({ p, i })).filter(({ p }) => !p.hidden && !p.inquire && CAT[catOf(p)])
    .sort((a, b) => ORDER.indexOf(catOf(a.p)) - ORDER.indexOf(catOf(b.p)) || a.i - b.i).map(({ p }) => p);

  /* ----- The photo the product page opens on: the main picture in yellow gold, the web-size copy (js/site.js small, pictured) ----- */
  const SMALL = new Set(window.IMAGES_SMALL || []), VERSION = window.IMAGES_V || {};
  const full = (src) => (S.imageBase && /^assets\/products\//.test(src) ? S.imageBase + src.replace(/^assets\/products\//, "products/") + (VERSION[src.split("/")[2]] ? `?v=${VERSION[src.split("/")[2]]}` : "") : src);
  const small = (src) => { const s = src.replace(/^assets\/products\//, "assets/products-sm/").replace(/\.[a-z]+$/i, ".webp"); return SMALL.has(s) ? s : full(src); };
  const pictured = (p) => [p, ...[p.paveOf, p.paveOf && `${p.variantOf}--pave`, p.imageOf].map((id) => id && byId.get(id))].find((x) => x && IMAGES[x.id]) || p;
  const photoOf = (p) => { const set = IMAGES[p.id] || IMAGES[pictured(p).id]; if (!set) return ""; const list = Array.isArray(set) ? set : set.Yellow || Object.values(set)[0] || []; return list[0] ? small(list[0]) : ""; };

  /* ----- The prices: what the page opens on, and the choices beside it ----- */
  function describe(p, q) { // the opening choice in the product page's words
    const parts = [`${q.karat} yellow gold`];
    if (q.diamond) {
      const d = DIA[q.diamond], G = PR.gemOf(p), isGem = G && !G.diamond;
      const origin = d.origin === "Lab" ? (isGem ? "lab created" : "lab grown") : "natural";
      parts.push(q.carat ? `${origin} ${G ? G.label.toLowerCase() : "diamond"} ${fmtCt(q.carat)} ct` : `${origin} ${G ? G.plural : "diamonds"}`);
    }
    if (p.sizes && q.size) parts.push(p.sizes.label === "Length" ? q.size : `size ${q.size}`);
    else if (p.ringSize) parts.push("size 7");
    return parts.join(" · ");
  }
  function priceOf(p) {
    const open = PR.opening(p), q = PR.quote(p, open);
    const at = (c) => PR.quote(p, Object.assign({}, open, c)).price;
    const karats = PR.KARATS.filter((k) => k !== q.karat).map((k) => [k, at({ karat: k })]);
    const carats = (p.carats || []).filter((c) => c !== open.carat).map((c) => [c, at({ carat: c })]);
    const lengths = p.sizes ? Object.keys(p.sizes.options).filter((s) => s !== open.size).map((s) => [s, at({ size: s })]) : [];
    let natural = null;
    const nat = p.diamonds.find((n) => /Select$/.test(n) && DIA[n].origin === "Natural") || p.diamonds.find((n) => DIA[n].origin === "Natural");
    if (nat && q.diamond && DIA[q.diamond].origin !== "Natural") { // what the page shows on switching to natural: the Select tier, its own grades
      const T = PR.grades(p, "Natural"), d = DIA[nat];
      natural = at({ diamond: nat, clarity: T.C[d.clarity] ? d.clarity : PR.firstGrade(T.C), color: T.K[d.color] ? d.color : PR.firstGrade(T.K) });
    }
    return { q, karats, carats, lengths, natural };
  }
  const priceHtml = (p, P) => {
    const q = P.q, lines = [];
    if (P.karats.length) lines.push(`Also ${P.karats.map(([k, v]) => `${k} ${money(v)}`).join(" · ")}`);
    if (P.carats.length) lines.push(`Other stone sizes in ${esc(q.karat)}: ${P.carats.map(([c, v]) => `${fmtCt(c)} ct ${money(v)}`).join(" · ")}`);
    if (P.lengths.length) lines.push(`Other lengths: ${P.lengths.map(([s, v]) => `${esc(s)} ${money(v)}`).join(" · ")}`);
    if (P.natural != null) lines.push(`Natural stone${p.carats ? "" : "s"}, same choice: ${money(P.natural)} <i>(sold on inquiry on the live site)</i>`);
    return { big: q.price == null ? "Inquire" : money(q.price) + (q.over ? "*" : ""), cfg: describe(p, q), lines: lines.map((l) => `<div>${l}</div>`).join("") };
  };

  /* ----- The cards ----- */
  const grid = $("#grid");
  function cardHtml(p) {
    const P = priceOf(p), h = priceHtml(p, P), dept = CAT[catOf(p)], photo = photoOf(p), shapes = PR.shapesOf(p).length, link = `product?id=${encodeURIComponent(p.id)}`;
    return `<article class="card" data-id="${esc(p.id)}" data-cat="${esc(catOf(p))}" data-price="${P.q.price || 0}" data-text="${esc(`${p.name} ${p.sku} ${dept}`.toLowerCase())}">
      <a class="photo" href="${link}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">${photo ? `<img loading="lazy" decoding="async" src="${esc(photo)}" alt="">` : ""}</a>
      <div class="body">
        <h2><a href="${link}" target="_blank" rel="noopener">${esc(p.name)}</a></h2>
        <div class="meta">${esc(p.sku)} · ${esc(dept)}${shapes > 1 ? ` · in ${shapes} shapes` : ""}</div>
        <div class="price"><b class="big">${h.big}</b><span class="cfg">opens at ${esc(h.cfg)}</span></div>
        <div class="lines">${h.lines}</div>
        <div class="notes" data-notes></div>
        <form class="add" autocomplete="off"><textarea rows="2" maxlength="1500" placeholder="A note on this price…" aria-label="Note on ${esc(p.name)}"></textarea><div class="row"><label>Suggested $<input type="number" min="1" step="1" inputmode="numeric" aria-label="Suggested price"></label><button type="submit">Save note</button><span class="msg"></span></div></form>
      </div></article>`;
  }
  // Rendered in slices so the first screen is up at once; the rest follows within a second or two
  let drawn = 0;
  function draw() {
    const end = Math.min(PIECES.length, drawn + 60);
    grid.insertAdjacentHTML("beforeend", PIECES.slice(drawn, end).map(cardHtml).join(""));
    drawn = end;
    paintAllNotes(); applyFilters();
    if (drawn < PIECES.length) setTimeout(draw, 0); // the next slice straight after the browser paints (an idle callback could wait seconds behind the photos)
  }
  function repaintPrices() { // the gold price moved: prices only, so nothing typed is lost
    for (const card of grid.children) {
      const p = byId.get(card.dataset.id); if (!p) continue;
      const P = priceOf(p), h = priceHtml(p, P);
      $(".big", card).textContent = h.big; $(".cfg", card).textContent = `opens at ${h.cfg}`; $(".lines", card).innerHTML = h.lines; card.dataset.price = P.q.price || 0;
    }
    $("#gold").textContent = PR.goldLine().replace(/^Gold at /, "gold at ");
    applyFilters();
  }

  /* ----- Filters and sorting ----- */
  const state = { q: "", cat: "", show: "", sort: "" };
  function applyFilters() {
    let shown = 0, withNotes = 0, total = 0;
    const cards = [...grid.children].filter((c) => c.classList.contains("card"));
    for (const card of cards) {
      const n = Number(card.dataset.notes || 0);
      const ok = (!state.q || card.dataset.text.includes(state.q)) && (!state.cat || card.dataset.cat === state.cat) && (state.show !== "notes" || n > 0) && (state.show !== "none" || n === 0);
      card.hidden = !ok; if (ok) shown++; if (n) withNotes++; total += n;
    }
    if (state.sort) {
      const key = state.sort === "low" ? (c) => Number(c.dataset.price) : state.sort === "high" ? (c) => -Number(c.dataset.price) : (c) => -(Date.parse(c.dataset.newest || 0) || 0);
      cards.map((c, i) => [key(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, , c]) => grid.appendChild(c));
    } else PIECES.forEach((p) => { const c = cards.find((x) => x.dataset.id === p.id); if (c) grid.appendChild(c); });
    $("#count").textContent = drawn < PIECES.length ? "Loading…" : `${shown} of ${PIECES.length} pieces · ${total} note${total === 1 ? "" : "s"} on ${withNotes} piece${withNotes === 1 ? "" : "s"}`;
    let empty = $(".empty", grid); if (!shown) { if (!empty) { empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "Nothing matches."; grid.appendChild(empty); } } else if (empty) empty.remove();
  }
  ORDER.forEach((k) => $("#cat").insertAdjacentHTML("beforeend", `<option value="${k}">${esc(CAT[k])}</option>`));
  $("#q").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); applyFilters(); });
  $("#cat").addEventListener("change", (e) => { state.cat = e.target.value; applyFilters(); });
  $("#show").addEventListener("change", (e) => { state.show = e.target.value; applyFilters(); });
  $("#sort").addEventListener("change", (e) => { state.sort = e.target.value; applyFilters(); });

  /* ----- Who is writing ----- */
  let who = localStorage.getItem("jw_price_who") || "";
  function paintWho() {
    const named = ["Joey", "Haley", "Bryan"];
    document.querySelectorAll("#who button").forEach((b) => b.classList.toggle("on", b.dataset.who === who));
    const other = $("#whoOther"); other.value = named.includes(who) ? "" : who; other.classList.toggle("on", !!who && !named.includes(who));
  }
  $("#who").addEventListener("click", (e) => { const b = e.target.closest("button[data-who]"); if (!b) return; who = b.dataset.who; localStorage.setItem("jw_price_who", who); paintWho(); });
  $("#whoOther").addEventListener("input", (e) => { who = e.target.value.trim().slice(0, 40); localStorage.setItem("jw_price_who", who); document.querySelectorAll("#who button").forEach((b) => b.classList.remove("on")); });
  paintWho();

  /* ----- The notes ----- */
  const API = (() => {
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return S.paymentsApi;
    const param = new URLSearchParams(location.search).get("api"); // local testing: ?api=http://localhost:8787 once, remembered for the tab (as js/site.js does)
    if (param && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(param)) sessionStorage.setItem("jw_api", param);
    return sessionStorage.getItem("jw_api") || S.paymentsApi;
  })();
  let BOARD = new URLSearchParams(location.search).get("board") || localStorage.getItem("jw_price_board") || "";
  if (/^[A-Za-z0-9_-]{16,64}$/.test(BOARD)) localStorage.setItem("jw_price_board", BOARD); else BOARD = "";
  let MINE = {}; try { MINE = JSON.parse(localStorage.getItem("jw_price_mine") || "{}") || {}; } catch (e) { MINE = {}; } // note id → its secret, for withdrawing
  const notes = new Map(); // piece id → notes, oldest first
  const status = $("#status");
  const setStatus = (text, warn) => { status.textContent = text; status.classList.toggle("warn", !!warn); };

  function paintNotes(card) {
    const box = $("[data-notes]", card), list = notes.get(card.dataset.id) || [];
    box.replaceChildren();
    card.classList.toggle("has", list.length > 0); card.dataset.notes = list.length; card.dataset.newest = list.length ? list[list.length - 1].at : "";
    const current = Number(card.dataset.price || 0);
    for (const n of list) {
      const el = document.createElement("div"); el.className = "note" + (n.handled ? " done" : "");
      const h = document.createElement("div"); h.className = "nh";
      const b = document.createElement("b"); b.textContent = n.who || "Owner"; h.append(b);
      const t = document.createElement("time"); t.dateTime = n.at; t.textContent = when(n.at); h.append(t);
      if (n.suggested) { const s = document.createElement("span"); s.className = "sug"; s.textContent = `suggests ${money(n.suggested)}`; h.append(s); }
      if (n.price && n.price !== current) { const w = document.createElement("span"); w.textContent = `when it was ${money(n.price)}`; h.append(w); }
      if (n.handled) { const d = document.createElement("span"); d.textContent = "handled"; h.append(d); }
      if (MINE[n.id]) { const x = document.createElement("button"); x.type = "button"; x.className = "undo"; x.dataset.undo = n.id; x.textContent = "Withdraw"; h.append(x); }
      const p = document.createElement("p"); p.textContent = n.note || ""; if (!n.note) p.hidden = true;
      el.append(h, p); box.append(el);
    }
  }
  const paintAllNotes = () => { for (const card of grid.children) if (card.classList.contains("card")) paintNotes(card); };
  const cardOf = (pid) => grid.querySelector(`.card[data-id="${CSS.escape(pid)}"]`);

  async function call(payload) {
    const r = await fetch(`${API}/api/price-notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ board: BOARD }, payload)) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || "The note could not be saved. Please try again.");
    return j;
  }
  async function load() {
    if (!BOARD) return setStatus("Prices only: to read and leave notes, open this page from the link you were sent.", true);
    if (!API) return setStatus("The notes service is not set up here.", true);
    try {
      const r = await fetch(`${API}/api/price-notes?board=${encodeURIComponent(BOARD)}`, { cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (r.status === 403) { localStorage.removeItem("jw_price_board"); return setStatus("This link no longer opens the notes. Ask Bryan for the current one; the prices still show.", true); }
      if (!r.ok) throw new Error(j.error || "no answer");
      notes.clear();
      for (const n of j.notes || []) (notes.get(n.pid) || notes.set(n.pid, []).get(n.pid)).push(n);
      paintAllNotes(); applyFilters();
      statusLine();
      addDownload();
    } catch (e) {
      setStatus("The notes service could not be reached, so notes cannot be read or saved right now. The prices still show.", true);
    }
  }
  function statusLine() { // the count of notes on the board, kept current after a save or a withdrawal
    let total = 0; notes.forEach((list) => { total += list.length; });
    setStatus(total ? `${total} note${total === 1 ? "" : "s"} so far. Your notes save as you go; you can withdraw your own.` : "No notes yet. Your notes save as you go; you can withdraw your own.");
    if ($("#dl")) status.append($("#dl"));
  }
  function addDownload() {
    if ($("#dl")) return;
    const b = document.createElement("button"); b.type = "button"; b.id = "dl"; b.textContent = "Download the notes";
    b.addEventListener("click", () => {
      const cell = (v) => { let s = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const rows = [["when", "who", "sku", "design", "opens at", "price shown", "suggested", "note", "handled"]];
      for (const p of PIECES) for (const n of notes.get(p.id) || []) rows.push([n.at, n.who, n.sku, n.name, n.config, n.price, n.suggested, n.note, n.handled ? "yes" : ""]);
      const url = URL.createObjectURL(new Blob([rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a"); a.href = url; a.download = `price-notes-${new Date().toISOString().slice(0, 10)}.csv`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    });
    status.append(b);
  }
  const say = (el, text, kind) => { el.textContent = text; el.className = "msg" + (kind ? " " + kind : ""); };

  grid.addEventListener("submit", async (e) => {
    const form = e.target.closest("form.add"); if (!form) return;
    e.preventDefault();
    const card = form.closest(".card"), p = byId.get(card.dataset.id), ta = $("textarea", form), num = $("input", form), msg = $(".msg", form), btn = $("button", form);
    const text = ta.value.trim(), suggested = num.value ? Number(num.value) : null;
    if (!text && !suggested) return say(msg, "Write a note or a suggested price.", "bad");
    if (!BOARD) return say(msg, "Open this page from the link you were sent to save notes.", "bad");
    if (!who) { say(msg, "Choose your name at the top first.", "bad"); $("#who button").focus(); return; }
    btn.disabled = true; say(msg, "Saving…");
    try {
      const q = PR.quote(p, PR.opening(p));
      const j = await call({ pid: p.id, sku: p.sku, name: p.name, who, note: text, suggested, price: q.price, karat: q.karat, config: describe(p, q), gold: Math.round(PR.gold().usdPerOz) });
      MINE[j.note.id] = j.secret; localStorage.setItem("jw_price_mine", JSON.stringify(MINE));
      (notes.get(p.id) || notes.set(p.id, []).get(p.id)).push(j.note);
      paintNotes(card); applyFilters(); statusLine(); ta.value = ""; num.value = ""; say(msg, "Saved.", "ok");
    } catch (err) { say(msg, err.message, "bad"); } finally { btn.disabled = false; }
  });
  grid.addEventListener("click", async (e) => { // withdrawing takes two clicks, so a slip does not lose a note; no dialogs
    const b = e.target.closest("button[data-undo]"); if (!b) return;
    const card = b.closest(".card"), id = b.dataset.undo;
    if (!b.dataset.armed) { b.dataset.armed = "1"; b.textContent = "Withdraw? Click again"; setTimeout(() => { delete b.dataset.armed; b.textContent = "Withdraw"; }, 5000); return; }
    b.disabled = true; b.textContent = "Withdrawing…";
    try {
      await call({ action: "withdraw", id, secret: MINE[id] });
      delete MINE[id]; localStorage.setItem("jw_price_mine", JSON.stringify(MINE));
      notes.set(card.dataset.id, (notes.get(card.dataset.id) || []).filter((n) => n.id !== id));
      paintNotes(card); applyFilters(); statusLine();
    } catch (err) { b.disabled = false; delete b.dataset.armed; b.textContent = `Withdraw (${err.message})`; }
  });

  /* ----- Go ----- */
  $("#gold").textContent = PR.goldLine().replace(/^Gold at /, "gold at ");
  PR.onGold(repaintPrices);
  draw();
  load();
})();
