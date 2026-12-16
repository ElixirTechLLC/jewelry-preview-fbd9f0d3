/* The internal pricing sheet (docs/pricing-sheet.html, 2026-12-16): one row per piece, every option the product page offers,
   and every price js/pricing.js produces for it. Read-only; nothing is saved.
   The choices mirror js/product.js: three gold purities; lab or natural where the piece lists them; on centre stones every
   visible clarity and colour grade (or yellow intensity) and every carat; every length or size. Pieces with accent stones only
   have one grade per origin, the one the page picks. Gold colour, ring size and engraving never change a price. */
(function () {
  const PR = window.JW_PRICE, I = PR.INPUTS;
  const CATALOG = (window.CATALOG || []).filter((p) => !p.hidden);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const money = (n) => (n == null ? "—" : (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US"));
  const span = (r) => (!r ? "—" : r.from === r.to ? money(r.from) : `${money(r.from)} – ${money(r.to)}`);
  const num = (n) => String(Math.round(n * 1000) / 1000);
  const CAT_TITLE = { engagement: "Engagement", wedding: "Wedding", rings: "Rings", bracelets: "Bracelets", chains: "Necklaces", earrings: "Earrings", watches: "Watches" };
  // the department as the shop files it (js/site.js catOf)
  const catOf = (p) => (p.cat === "rings" && p.cls === "center" && !p.tags.includes("signet") && !p.tags.includes("birthstone") ? "engagement" : p.cat);
  const NAME = {}; CATALOG.forEach((p) => { NAME[p.id] = p; });

  /* ----- The choices on a piece's page ----- */
  const ofOrigin = (p, o) => p.diamonds.filter((n) => PR.DIAMONDS[n].origin === o);
  const defaultFor = (p, o) => ofOrigin(p, o).find((n) => /Select$/.test(n)) || ofOrigin(p, o)[0];
  const originsOf = (p) => ["Lab", "Natural"].filter((o) => ofOrigin(p, o).length);
  const gradesOf = (p, o) => { const T = PR.grades(p, o); return { C: Object.keys(T.C).filter((k) => !T.C[k].hidden), K: Object.keys(T.K), T }; };
  function stonesOf(p) {
    if (!p.diamonds.length) return [null];
    const out = [];
    originsOf(p).forEach((origin) => {
      const diamond = defaultFor(p, origin);
      if (!p.carats) { out.push({ origin, diamond }); return; }
      const { C, K } = gradesOf(p, origin);
      C.forEach((clarity) => K.forEach((color) => out.push({ origin, diamond, clarity, color })));
    });
    return out;
  }
  const sizesOf = (p) => (p.sizes ? Object.keys(p.sizes.options) : [null]);
  const caratsOf = (p) => p.carats || [null];
  const ask = (p, karat, size, stone, carat) => {
    const c = { karat };
    if (size != null) c.size = size;
    if (carat != null) c.carat = carat;
    if (stone) { c.diamond = stone.diamond; if (stone.clarity) { c.clarity = stone.clarity; c.color = stone.color; } }
    return PR.quote(p, c);
  };

  /* Every price of a piece, computed once per gold figure */
  let cache = new Map();
  function pricesOf(p) {
    if (cache.has(p.id)) return cache.get(p.id);
    const rows = [];
    if (!p.inquire) for (const size of sizesOf(p)) for (const stone of stonesOf(p)) for (const carat of caratsOf(p)) for (const karat of PR.KARATS) rows.push({ size, stone, carat, karat, q: ask(p, karat, size, stone, carat) });
    const r = (test) => { let from = Infinity, to = -Infinity; rows.forEach((x) => { if (test(x) && x.q.price != null) { from = Math.min(from, x.q.price); to = Math.max(to, x.q.price); } }); return to < 0 ? null : { from, to }; };
    const out = { rows, first: p.inquire ? null : PR.quote(p, PR.defaults(p)), lab: r((x) => x.stone && x.stone.origin === "Lab"), natural: r((x) => x.stone && x.stone.origin === "Natural"), gold: r((x) => !x.stone) };
    cache.set(p.id, out);
    return out;
  }

  /* ----- The row's cells ----- */
  const tags = (list) => list.map((t) => `<span class="tag">${esc(t)}</span>`).join("");
  const gemName = (p) => (PR.gemOf(p) || {}).label || "";
  const bandOf = (p) => (!p.accentCtw ? I.labBandUsd.plain : p.accentCtw <= I.labBandSmallMaxCtw ? I.labBandUsd.small : p.accentCtw <= I.labBandBiggerMaxCtw ? I.labBandUsd.bigger : I.labBandUsd.biggest);
  const usesBand = (p) => { const g = PR.gemOf(p); return p.cat === "engagement" && !!p.carats && originsOf(p).includes("Lab") && !(g && !g.diamond); };
  function ruleOf(p) {
    if (p.inquire) return "Inquire only";
    if (p.price) return `Set price ${money(p.price)}`;
    if (usesBand(p)) return `Lab: ${money(bandOf(p))} band + ${money(I.labEngagementUsdPerCt)}/ct` + (originsOf(p).includes("Natural") ? ". Natural: cost build-up" : "");
    return "Cost build-up";
  }
  function gradesCell(p) {
    if (!p.diamonds.length) return "";
    if (!p.carats) return `<small>one grade each: ${originsOf(p).map((o) => { const d = PR.gemOf(p) && !PR.gemOf(p).diamond ? null : PR.DIAMONDS[defaultFor(p, o)]; return d ? `${o} ${esc(d.clarity)}, ${esc(d.color)}` : `${o} fine`; }).join("<br>")}</small>`;
    return originsOf(p).map((o) => {
      const { C, K } = gradesOf(p, o);
      return `<div class="g"><b>${o}</b> ${tags(C)}<i>/</i> ${tags(K)}</div>`;
    }).join("");
  }
  function rowHTML(p, i) {
    const P = pricesOf(p);
    const head = `<td class="n">${i + 1}</td>
      <td class="name"><a href="product?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${esc(p.name)}</a><small>${esc(p.sku)}</small></td>
      <td>${esc(CAT_TITLE[catOf(p)] || p.cat)}<small>${esc(p.type)}</small></td>`;
    if (p.inquire) return `<tr class="piece" data-id="${esc(p.id)}">${head}<td colspan="8"><small>${esc([p.brand, p.model, p.ref && `ref. ${p.ref}`, p.material, p.caseMm && `${p.caseMm} mm`, p.dial && `${p.dial} dial`].filter(Boolean).join(" · "))}</small></td><td colspan="3" class="inq">Inquire for pricing</td><td></td></tr>`;
    const ranges = p.diamonds.length
      ? `<td class="num">${span(P.lab)}</td><td class="num">${span(P.natural)}</td>`
      : `<td class="num" colspan="2">${span(P.gold)}<small>gold only</small></td>`;
    const open = isOpen(p);
    return `<tr class="piece${open ? " open" : ""}" data-id="${esc(p.id)}">${head}
      <td>${tags(PR.KARATS)}</td>
      <td class="num">${num(p.goldG)} g${p.widthMm ? `<small>${esc(p.widthMm)} mm wide</small>` : ""}</td>
      <td>${p.sizes ? `<small>${esc(p.sizes.label)}</small>${tags(Object.keys(p.sizes.options))}` : p.ringSize ? `<small class="nw" title="Ring size never changes the price">Ring 4 – 13</small>` : "<small>one size</small>"}</td>
      <td>${esc(p.shape && p.shape !== "None" ? p.shape : "—")}${gemName(p) ? `<small>${esc(gemName(p))}</small>` : ""}</td>
      <td>${p.carats ? `${tags(p.carats)}${p.stones > 1 ? "<small>total for the pair</small>" : ""}` : "—"}</td>
      <td class="num">${p.accentCtw ? `${num(p.accentCtw)} ct` : "—"}</td>
      <td class="grades">${gradesCell(p) || "—"}</td>
      <td class="rule">${esc(ruleOf(p))}<small>labor ${money(p.labor)}</small></td>
      <td class="num first">${money(P.first.price)}</td>${ranges}
      <td><button class="x" type="button" data-toggle="${esc(p.id)}" aria-expanded="${open}">${open ? "Hide" : `All ${P.rows.length}`}</button></td></tr>${open ? detailHTML(p) : ""}`;
  }

  /* ----- All the prices of one piece: grades down, carats (or sizes) across, the three golds under each ----- */
  const partsOf = (p, q, stone) => (p.price ? "Set price: choices do not change it" : usesBand(p) && stone && stone.origin === "Lab"
    ? `band ${money(q.laborUsd)} + centre ${money(q.centerUsd)} + gold difference from 14K ${money(q.goldUsd)}`
    : `gold ${money(q.goldUsd)} (${q.goldG} g) + labor ${money(q.laborUsd)} + accents ${money(q.accentUsd)} + centre ${money(q.centerUsd)}`);
  function detailHTML(p) {
    const P = pricesOf(p);
    const byCarat = !!p.carats;
    const across = byCarat ? p.carats : sizesOf(p);
    const sizeRows = byCarat ? sizesOf(p) : [null];
    const at = new Map(P.rows.map((x) => [`${x.size}|${x.carat}|${x.karat}|${stonesKey(x.stone)}`, x]));
    const stones = stonesOf(p).filter((s) => !state.origin || state.origin === "none" || !s || s.origin === state.origin);
    const graded = byCarat && stones[0];
    let h = `<div class="scroll"><table class="matrix"><thead><tr>${sizeRows[0] != null ? `<th class="l" rowspan="2">${esc(p.sizes.label)}</th>` : ""}${p.diamonds.length ? `<th class="l" rowspan="2">Stones</th>` : ""}${graded ? `<th class="l" rowspan="2">Clarity</th><th class="l" rowspan="2">${(PR.gemOf(p) || {}).color ? "Intensity" : "Color"}</th>` : ""}${across.map((a) => `<th colspan="3" class="s">${a == null ? "One size" : byCarat ? `${a} ct` : esc(a)}</th>`).join("")}</tr><tr>${across.map(() => PR.KARATS.map((k, j) => `<th${j ? "" : ' class="s"'}>${k}</th>`).join("")).join("")}</tr></thead><tbody>`;
    for (const size of sizeRows) stones.forEach((s, si) => {
      const newOrigin = si > 0 && s && stones[si - 1].origin !== s.origin;
      h += `<tr${newOrigin || (si === 0 && size !== sizeRows[0]) ? ' class="cut"' : ""}>${size != null ? `<td class="l">${esc(size)}</td>` : ""}${s ? `<td class="l">${s.origin}</td>` : ""}${graded ? `<td class="l">${esc(s.clarity)}</td><td class="l">${esc(s.color)}</td>` : ""}`;
      for (const a of across) PR.KARATS.forEach((k, j) => {
        const x = at.get(`${byCarat ? size : a}|${byCarat ? a : null}|${k}|${stonesKey(s)}`);
        const isFirst = ["karat", "size", "carat", "diamond", "clarity", "color"].every((f) => x.q[f] === P.first[f]);
        h += `<td class="${j ? "" : "s"}${isFirst ? " on" : ""}" title="${esc(partsOf(p, x.q, s))}">${money(x.q.price)}</td>`;
      });
      h += "</tr>";
    });
    return `<tr class="detail" data-for="${esc(p.id)}"><td colspan="15">${h}</tbody></table></div><p class="note">Point at a price to see what it is made of. The highlighted price is the one the page opens on.</p></td></tr>`;
  }
  const stonesKey = (s) => (s ? `${s.origin}|${s.clarity || ""}|${s.color || ""}` : "");

  /* ----- Filters ----- */
  const state = { q: "", cat: "", type: "", shape: "", origin: "", sort: "", all: false, open: new Set() };
  const isOpen = (p) => !p.inquire && (state.all || state.open.has(p.id));
  const fill = (sel, list, label) => list.forEach((v) => { const o = document.createElement("option"); o.value = v; o.textContent = label ? label(v) : v; $(sel).appendChild(o); });
  fill("#cat", [...new Set(CATALOG.map(catOf))], (c) => CAT_TITLE[c] || c);
  fill("#type", [...new Set(CATALOG.map((p) => p.type))].sort());
  fill("#shape", [...new Set(CATALOG.filter((p) => p.type !== "watch").map((p) => p.shape).filter((s) => s && s !== "None"))].sort());
  function filtered() {
    const words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = CATALOG.filter((p) => {
      if (state.cat && catOf(p) !== state.cat) return false;
      if (state.type && p.type !== state.type) return false;
      if (state.shape && (p.type === "watch" || p.shape !== state.shape)) return false;
      if (state.origin === "none" && (p.diamonds.length || p.inquire)) return false;
      if ((state.origin === "Lab" || state.origin === "Natural") && !originsOf(p).includes(state.origin)) return false;
      const hay = `${p.name} ${p.sku} ${p.id} ${p.tags.join(" ")} ${p.brand || ""} ${p.ref || ""} ${gemName(p)}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const by = { low: (p) => pricesOf(p).first.price, high: (p) => -pricesOf(p).first.price, gold: (p) => -p.goldG }[state.sort];
    if (by) list.sort((a, b) => (a.inquire ? 1 : 0) - (b.inquire ? 1 : 0) || (a.inquire ? 0 : by(a) - by(b)));
    return list;
  }
  let shown = [];
  function render() {
    shown = filtered();
    $("#rows").innerHTML = shown.map(rowHTML).join("") || `<tr><td colspan="15" class="empty">No pieces match.</td></tr>`;
    const n = shown.reduce((a, p) => a + pricesOf(p).rows.length, 0);
    $("#count").textContent = `${shown.length} of ${CATALOG.length} pieces · ${n.toLocaleString("en-US")} prices · gold $${Math.round(PR.gold().usdPerOz).toLocaleString("en-US")}/oz`;
    $("#expandAll").textContent = state.all ? "Hide all prices" : "Show all prices";
    $("#expandAll").disabled = !state.all && shown.length > 150;
    $("#expandAll").title = $("#expandAll").disabled ? "Filter to 150 pieces or fewer first" : "";
  }
  let timer;
  $("#q").addEventListener("input", (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.all = false; render(); }, 150); });
  ["cat", "type", "shape", "origin", "sort"].forEach((k) => $("#" + k).addEventListener("change", (e) => { state[k] = e.target.value; state.all = false; render(); }));
  $("#expandAll").addEventListener("click", () => { state.all = !state.all; if (!state.all) state.open.clear(); render(); });
  $("#rows").addEventListener("click", (e) => {
    const b = e.target.closest("[data-toggle]"); if (!b) return;
    const p = NAME[b.getAttribute("data-toggle")];
    if (state.all) { state.all = false; shown.forEach((x) => state.open.add(x.id)); $("#expandAll").textContent = "Show all prices"; }
    if (state.open.has(p.id)) state.open.delete(p.id); else state.open.add(p.id);
    const tr = b.closest("tr"); // only this piece's rows are redrawn
    if (tr.nextElementSibling && tr.nextElementSibling.matches(".detail")) tr.nextElementSibling.remove();
    tr.outerHTML = rowHTML(p, shown.indexOf(p));
    const again = $(`[data-toggle="${CSS.escape(p.id)}"]`); if (again) again.focus({ preventScroll: true });
  });

  /* ----- Try another gold price (this page only) ----- */
  const start = Object.assign({}, PR.gold());
  const setGold = (g) => { PR.setGold(g); cache = new Map(); $("#gold").value = Math.round(PR.gold().usdPerOz); inputs(); render(); };
  $("#gold").addEventListener("change", (e) => { const v = Number(e.target.value); if (v > 0) setGold({ usdPerOz: v }); else e.target.value = Math.round(PR.gold().usdPerOz); });
  $("#goldReset").addEventListener("click", () => setGold(start));

  /* ----- How prices are made today: every input of the engine, read from js/pricing.js ----- */
  function inputs() {
    const kv = (title, rows) => `<section><h2>${title}</h2><table>${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</table></section>`;
    const gram = (k) => { const pure = { "10K": 10, "14K": 14, "18K": 18 }[k] / 24; return PR.gold().usdPerOz / I.gramsPerTroyOz * pure; };
    const f = (T) => Object.entries(T).filter(([, g]) => !g.hidden).map(([k, g]) => [k, `× ${g.f}`]);
    $("#inputs").innerHTML =
      kv("Gold", [["Metal value, 10K per gram", `$${gram("10K").toFixed(2)}`], ["Metal value, 14K per gram", `$${gram("14K").toFixed(2)}`], ["Metal value, 18K per gram", `$${gram("18K").toFixed(2)}`], ["Waste and sourcing", `× ${I.goldSourcingAllowance}`], ["Retail markup", `× ${I.goldRetailMultiple}`], ["10K weight against 14K", `× ${I.weightFactor10K}`], ["18K weight against 14K", `× ${I.weightFactor18K}`]])
      + kv("Labor and accents", [["Labor markup", `× ${I.laborRetailMultiple}`], ["Lab accent stones, per ct", money(I.labMeleeUsdPerCtw)], ["Natural accent stones, per ct", money(I.naturalMeleeUsdPerCtw)], ["Accent markup", `× ${I.accentRetailFactor}`], ["Each centre ct over 1, gold", `+ ${I.extraGoldGramsPerCtOver1} g`], ["Each centre ct over 1, labor", `+ ${money(I.extraLaborUsdPerCtOver1)}`], ["Prices round up to", money(I.roundingUsd)]])
      + kv("Lab engagement rings", [["Plain band", money(I.labBandUsd.plain)], [`Accents up to ${I.labBandSmallMaxCtw} ct`, money(I.labBandUsd.small)], [`Accents up to ${I.labBandBiggerMaxCtw} ct`, money(I.labBandUsd.bigger)], ["Larger accents", money(I.labBandUsd.biggest)], ["Centre, per ct", money(I.labEngagementUsdPerCt)]])
      + `<section><h2>Centre stone, by carat</h2><table><tr><th></th><th>Lab</th><th>Natural</th></tr>${Object.keys(PR.BENCHMARKS).map(Number).sort((a, b) => a - b).map((c) => `<tr><td>${c} ct</td><td>${money(PR.BENCHMARKS[c].Lab)}</td><td>${money(PR.BENCHMARKS[c].Natural)}</td></tr>`).join("")}<tr><td>Markup</td><td colspan="2">× ${I.centerDiamondAllowance}</td></tr></table></section>`
      + kv("Natural grades", [...f(PR.CLARITY.Natural), ...f(PR.COLOR.Natural)])
      + kv("Lab grades", [...f(PR.CLARITY.Lab), ...f(PR.COLOR.Lab)])
      + kv("Preset natural grades", Object.entries(PR.DIAMONDS).filter(([, d]) => d.origin === "Natural").map(([, d]) => [`${d.clarity}, ${d.color}`, `× ${d.mult}`]))
      + kv("Shape", Object.entries(PR.SHAPE_FACTORS).map(([k, v]) => [k, `× ${v}`]));
  }

  /* ----- Spreadsheet copies of what is on screen ----- */
  const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const save = (name, rows) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#csvPieces").addEventListener("click", () => save("wolfs-pricing-pieces", [["SKU", "Name", "Department", "Type", "Gold grams (14K)", "Width mm", "Sizes", "Shape", "Gem", "Carats", "Accent carats", "Labor", "Lab clarity", "Lab color", "Natural clarity", "Natural color", "Rule today", "Opening price", "Lab from", "Lab to", "Natural from", "Natural to", "Gold only from", "Gold only to"]]
    .concat(shown.map((p) => {
      const P = pricesOf(p), g = (o, k) => (p.carats && originsOf(p).includes(o) ? gradesOf(p, o)[k].join(" | ") : ""), r = (x) => (x ? [x.from, x.to] : ["", ""]);
      return [p.sku, p.name, CAT_TITLE[catOf(p)] || p.cat, p.type, p.goldG || "", p.widthMm, p.sizes ? Object.keys(p.sizes.options).join(" | ") : "", p.shape, gemName(p), (p.carats || []).join(" | "), p.accentCtw, p.labor, g("Lab", "C"), g("Lab", "K"), g("Natural", "C"), g("Natural", "K"), ruleOf(p), P.first ? P.first.price : "", ...r(P.lab), ...r(P.natural), ...r(P.gold)];
    }))));
  $("#csvAll").addEventListener("click", () => save("wolfs-pricing-every-price", [["SKU", "Name", "Department", "Type", "Shape", "Gem", "Purity", "Size", "Stones", "Clarity", "Color", "Carat", "Gold grams", "Gold part", "Labor or band part", "Accent part", "Centre part", "Price"]]
    .concat(shown.flatMap((p) => pricesOf(p).rows.map((x) => [p.sku, p.name, CAT_TITLE[catOf(p)] || p.cat, p.type, p.shape, gemName(p), x.karat, x.size, x.stone ? x.stone.origin : "", x.q.clarity, x.q.color, x.carat, x.q.goldG, Math.round(x.q.goldUsd), Math.round(x.q.laborUsd), Math.round(x.q.accentUsd), Math.round(x.q.centerUsd), x.q.price])))));

  $("#gold").value = Math.round(PR.gold().usdPerOz);
  const bar = document.querySelector("header");
  const fit = () => document.documentElement.style.setProperty("--bar", `${bar.offsetHeight}px`);
  new ResizeObserver(fit).observe(bar);
  inputs(); render(); fit();
})();
