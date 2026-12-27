/* The internal pricing sheet (docs/pricing-sheet.html, 2026-12-16): one row per piece, every option the product page offers,
   and every price js/pricing.js produces for it. Read-only; nothing is saved.
   The choices mirror js/product.js: three gold purities; lab or natural where the piece lists them; on centre stones every
   visible clarity and colour grade (or yellow intensity) and every carat; every length or size. Pieces with accent stones only
   have one clarity per origin, the one the page picks, and since 2026-12-26 every colour grade (the owners: a stone colour choice
   on every piece with diamonds; it prices the small stones, js/pricing.js quote). Gold colour and engraving never change a price.
   The price check (2026-12-17) reads docs/market-prices.js: each piece beside the same or a similar one elsewhere, each stone
   beside what it sells for, and a switch that prices every piece with the suggested stone figures.
   Suggested prices (2026-12-20, the owners asked for them): a column with each piece's suggested opening price, its suggested
   ranges, sorts by the change, and the switch now shows every table with the suggested prices. How they are made: see suggest().
   The same day TraxNYC joined the price check, and the suggestion prices ring sizes its way (step 3, atSize()); that evening the
   shop itself began pricing ring sizes that way (staging; js/pricing.js ringSizeUsd), so today's ring prices step up by size too.
   2026-12-21 (the owners): the price changes only at full sizes, TraxNYC's sums taken once per full size (it takes them every half
   size), to stay cheaper than TraxNYC; a half size costs what the full size below it does.
   2026-12-22 (the owners): no piece more than 10% above the middle shop. The shop charges the lower prices since that day (staging;
   js/pricing.js LIMIT_AT), so those pieces show what they asked before; the ones that need our own cost first keep their price.
   2026-12-26 (the owners): a women's ring's price covers sizes up to 7½ and starts rising at size 8 (it rose from 6); men's bands
   keep rising from 9. The engine's ringSizeFrom says where, so the size tables and notes here follow it.
   2026-12-26 (the owners, Joey): the 31 plain lab studs' ½ ct pair is $100 less than its share of the held price gave (HELD_AT by
   carat); at that carat the suggested price is the shop's, so the tally counts it as the same. Later that day: $50 less on every
   other lab stud price (LESS_AT: the plain studs from 1 ct, the halo and fancy studs at every carat); today's price carries it. */
(function () {
  const PR = window.JW_PRICE, I = PR.INPUTS, MK = window.JW_MARKET, LIM = window.JW_LIMIT || { ready: {}, waits: {} };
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
      const { C, K, T } = gradesOf(p, origin);
      if (!p.carats) { // small stones only: the selection's clarity, and since 2026-12-26 every colour the page lists (none on a set price)
        const own = PR.DIAMONDS[diamond], clarity = T.C[own.clarity] ? own.clarity : PR.firstGrade(T.C);
        if (K.length > 1 && !p.price) K.forEach((color) => out.push({ origin, diamond, clarity, color })); else out.push({ origin, diamond });
        return;
      }
      C.forEach((clarity) => K.forEach((color) => out.push({ origin, diamond, clarity, color })));
    });
    return out;
  }
  const sizesOf = (p) => (p.sizes ? Object.keys(p.sizes.options) : [null]);
  const caratsOf = (p) => p.carats || [null];
  const choice = (karat, size, stone, carat) => {
    const c = { karat };
    if (size != null) c.size = size;
    if (carat != null) c.carat = carat;
    if (stone) { c.diamond = stone.diamond; if (stone.clarity) { c.clarity = stone.clarity; c.color = stone.color; } }
    return c;
  };
  const price = (p, c) => (state.market ? suggest : PR.quote)(p, c); // the suggested prices when the switch is on

  /* ----- Suggested prices, on this page only -----
     Lab-grown versions keep today's formula (2026-12-21, the owners: "lab pieces should somewhat keep the formula we had before...
     and if that price is higher than trax i need to review"): their suggested price is today's. Where a version costs as much as
     or more than TraxNYC's same design at the same size (MK.traxClose; a lower color of theirs is no measure), it takes the
     suggested pricing instead (the owners, the same day: "let's go with your suggested pricing for the pieces to review. and that
     should include the research of sourcing the stones and traxnyc"): steps 1 and 2 below, then step 3.
     Natural and plain gold versions keep today's formula (gold, labor, markups, rounding) with steps 1 and 2:
     1. The stones at what they sell for: the suggested stone figures of docs/market-prices.js (JW_MARKET.quote). The owners'
        lab engagement rule (band + a rate per carat) and set prices stay as they are in this step.
     2. The market: where a piece still costs more than 15% above every shop it is compared with (the price check's "Above every
        shop"), it comes down to the dearest one's price; more than 15% below every shop, up to the cheapest one's. The lab, natural
        and plain gold versions move on their own, and every choice in them (gold, carat, grade, size) moves by the same share as
        the one compared, rounded up like the shop's prices. The high and low side stay: a shop asks within 15% of them.
        A shop selling another grade is no measure: a lower color is not a price to come down to, and a better color (or ours
        being a lower grade than the shops') not one to go up to. Such a version is left as it is and says why.
     3. TraxNYC: a version that cost as much as or more than its same design at the same size before this step (lab: at today's
        formula; plain gold: after step 2) comes down to just under its price, the last $25 step below it, unless steps 1 and 2
        already bring it lower; step 2 does not lift it back above.
     The shop charges what this gives those pieces since 2026-12-22 (approved, on staging first): js/pricing.js HELD_AT carries
     each one's figure. The plan is still worked out from the formula (PR.formula), so "suggested" and "today" agree for them as
     long as the figures do; a new TraxNYC price or stone figure shows here first, as a difference.
     4. The limit (2026-12-22, the owners: "I dont want to be more than 5-10% above / on the highside"): no version more than 10% above
        the middle shop at any size it comes in (MK.bySize), after steps 1 to 3. docs/price-limit.js carries the result, set at
        LIM.gold: { ready: the sizes that come down, to 5% above the middle shop, or to 10% where 5% is too low for the piece; waits:
        still over, left as they are until the owners' own costs are in }. A size no shop sells keeps its step to the sizes beside it,
        and the other choices of a size (gold, grade, length) move by its share. Like the pieces held under TraxNYC, a figure stands
        while gold is at or under LIM.upTo.
        The shop charges these since 2026-12-22 (approved, on staging first): js/pricing.js LIMIT_AT and NATURAL_AT_MARKET, which also
        hold the natural and plain gold versions that steps 1 to 3 alone bring within 10%. For all of them the suggestion is the shop's
        own price and before() is what it asked until then. planned() works the rule out afresh: for every other version, and for
        reference/price-limit/check.js, which says when the shop's figures and the rule part. */
  let moves = new Map();
  const groupOf = (q) => { const d = q.diamond && PR.DIAMONDS[q.diamond]; return d ? d.origin : "Gold"; };
  const scaleBy = (q, m) => (q.price == null || !m || !m.f ? q : Object.assign({}, q, { price: Math.ceil((q.price * m.f) / I.roundingUsd - 1e-9) * I.roundingUsd, move: m }));
  const otherGrade = (p, g, r) => { // true when this shop's price is no measure for moving this version
    const t = MK.theirColor(r.o), o = MK.ourColor(p, g.name), known = t >= 0 && o >= 0;
    return g.move === "over" ? known && t > o : (known && t < o) || /a lower grade/.test(r.how);
  };
  // TraxNYC's same design at the same size, of no lower color than ours (MK.traxClose; not "theirs has" another size)
  const traxRow = (p, g) => (r) => r.o.shop === "TraxNYC" && MK.traxClose(p, r.K) && !/theirs has/.test(r.how) && !otherGrade(p, { name: g.name, move: "over" }, r);
  // Steps 2 and 3 for the versions named in take (Lab, Natural, Gold), step 3 only for those named in trax:
  // { Lab | Natural | Gold: { f, r, verdict, lone } to move, or { held, verdict } left as it is }
  function runMoves(p, take, trax) {
    const out = {};
    // A shop's piece of another size counts only while the size cannot explain the gap, so once ours moves it can drop out of
    // the check and leave the piece still above (or below) the shops that remain: look again, at most four times.
    for (let pass = 0; pass < 4 && !p.inquire; pass++) {
      let again = false;
      MK.compare(p, (x, c) => { const q = MK.quote(x, c); return scaleBy(q, out[groupOf(q)]); }).forEach((g) => {
        if (!take.includes(g.name)) return;
        const was = out[g.name], f0 = (was && was.f) || 1, on = g.rows.filter((r) => r.diff != null && !r.extra && !r.K.loose);
        let next = null;
        if (g.move === "over" || g.move === "under") {
          const fit = on.filter((r) => !otherGrade(p, g, r));
          if (!fit.length) { if (!was) out[g.name] = { held: on, verdict: g.move }; }
          else {
            const r = fit.reduce((a, b) => ((g.move === "over" ? b.diff < a.diff : b.diff > a.diff) ? b : a)); // the dearest or the cheapest, against ours
            next = { f: f0 / (1 + r.diff), r, verdict: g.move, lone: fit.every((x) => x.o.shop === fit[0].o.shop) };
          }
        }
        if (trax.includes(g.name)) { // 3. just under TraxNYC, the last $25 step below its price; never up to it, and step 2 does not lift it back above
          let cap = null;
          on.filter(traxRow(p, g)).forEach((r) => {
            const f = (f0 * (Math.ceil(r.theirs / I.roundingUsd - 1e-9) * I.roundingUsd - I.roundingUsd)) / r.ours;
            if (!cap || f < cap.f) cap = { f, r, verdict: "trax", lone: true };
          });
          if (cap && (next ? cap.f < next.f : cap.f < f0)) next = cap;
        }
        if (next) { out[g.name] = next; again = true; }
      });
      if (!again) break;
    }
    return out;
  }
  // The versions that cost as much as or more than TraxNYC's same design, by a pricer: [{ name, r: the row furthest above }]
  function atTrax(p, pricer) {
    const out = [];
    MK.compare(p, pricer).forEach((g) => {
      const at = g.rows.filter((r) => r.diff != null && !r.extra && !r.K.loose && traxRow(p, g)(r) && r.ours >= r.theirs);
      if (at.length) out.push({ name: g.name, r: at.reduce((a, b) => (b.diff > a.diff ? b : a)) });
    });
    return out;
  }
  // { out: the moves, trax: the versions at or above TraxNYC before step 3 (lab: at today's formula; natural and plain gold:
  // after step 2) }, kept per piece at the gold price on screen. Only those versions take step 3; a lab one takes steps 1 and 2 too.
  function plan(p) {
    if (moves.has(p.id)) return moves.get(p.id);
    const base = runMoves(p, ["Natural", "Gold"], []);
    const before = (x, c) => { const q = MK.quote(x, c), k = groupOf(q); return k === "Lab" ? PR.formula(x, c) : scaleBy(q, q.price != null && base[k]); };
    const trax = p.inquire ? [] : atTrax(p, before), names = trax.map((t) => t.name);
    const v = { out: names.length ? runMoves(p, ["Natural", "Gold"].concat(names.includes("Lab") ? ["Lab"] : []), names) : base, trax };
    moves.set(p.id, v);
    return v;
  }
  function movesOf(p) { return plan(p).out; }
  // The pieces the shop already holds under TraxNYC (js/pricing.js HELD_AT), what one is held at, and what it opened at before
  const SINCE = "since December 22 (staging)";
  const heldAt = (p) => { // "held at $1,875 (14K, 7 in)", or the stones alone where they already bring it under TraxNYC
    const h = PR.heldOf(p); if (!h) return "";
    const q = PR.quote(p, PR.heldChoice(h)), at = typeof h.at === "number" ? `${num(h.at)} ct` : h.at;
    const own = h.usd && typeof h.usd === "object" ? Object.keys(h.usd).filter((c) => Number(c) !== h.at).map((c) => `, ${money(h.usd[c])} at ${num(Number(c))} ct`).join("") : ""; // the owners' own figures at other carats (2026-12-26)
    const less = PR.lessOf(h.p, null) || PR.lessOf(h.p, 1); // LESS_AT (2026-12-26): the figure shown is before the $50 off
    return (q.part < 1 ? `held at ${money(q.price + less)} (14K${at ? `, ${at}` : ""})${own}` : "stones at market prices") + (less ? `, ${money(less)} less from 1 ct` : "");
  };
  function traxReview(p) { return plan(p).trax; } // [{ name, r }]: the versions that were at or above TraxNYC's same design
  function base(p, c) { // steps 1 to 3
    const q = MK.quote(p, c), k = groupOf(q);
    if (k === "Lab" && !traxReview(p).some((t) => t.name === "Lab")) return PR.formula(p, c); // lab versions keep today's formula (2026-12-21, the owners)
    return scaleBy(q, q.price != null && movesOf(p)[k]);
  }
  // 4. The limit: what docs/price-limit.js holds for a version, and the share of its price one size of it asks
  function limitOf(p, k) { // { ready, aim, at: [[carat or null, price before, suggested]] } or { ready: false, at: [[carat or null, price now, 10% above the middle]] }
    const r = (LIM.ready[p.sku] || {})[k], w = (LIM.waits[p.sku] || {})[k];
    return r ? { ready: true, aim: r[0], size: r[1], at: r[2], rise: r[3] === 1, own: r[3] === 2 } : w ? { ready: false, size: w[0], at: w[1] } : null; // rise: today's price is inside the limit; own: the figure stands in place of steps 1 to 3, which went too low
  }
  const limited = (p) => ["Lab", "Natural", "Gold"].map((k) => Object.assign({ name: k }, limitOf(p, k))).filter((L) => L.at);
  let shares = new Map();
  function limitShare(p, k, L, [carat, from, to]) {
    const key = `${p.id}|${k}|${carat}`; if (shares.has(key)) return shares.get(key);
    const c = { karat: "14K" }, oz = PR.gold().usdPerOz;
    if (k !== "Gold") c.diamond = defaultFor(p, k); if (carat != null) c.carat = carat; if (L.size) c.size = L.size;
    let now = base(p, c).price;
    if (oz > LIM.upTo) { const at = L.own ? now : from; now = at + ((now - at) * (LIM.upTo - LIM.gold)) / (oz - LIM.gold); } // past that gold price the figure rises with gold
    const f = L.own ? to / now : Math.min(1, to / now); shares.set(key, f);
    return f;
  }
  function planned(p, c) {
    const q = base(p, c), k = groupOf(q), L = q.price != null && limitOf(p, k);
    if (!L) return q;
    if (!L.ready) return PR.quote(p, c); // it waits for our costs: the price stays as it is today
    const row = L.at.find(([ct]) => ct === (p.carats ? q.carat : null)), f = row ? limitShare(p, k, L, row) : 1;
    return f < 1 || (row && L.own) ? Object.assign({}, q, { price: Math.ceil((q.price * f) / I.roundingUsd - 1e-9) * I.roundingUsd, limit: f }) : q;
  }
  const inShop = (p, k) => !!PR.limitOf(p, k); // a version the shop keeps within 10% of the middle shop
  const before = MK.before; // what the shop asked before it did
  function suggest(p, c) {
    const q = PR.quote(p, c), h = PR.heldOf(p);
    // a carat the owners gave its own figure (2026-12-26: the plain studs' ½ ct pair) is suggested at what the shop asks
    if (h && h.usd && typeof h.usd === "object" && q.carat != null && q.carat !== h.at && h.usd[q.carat] != null && q.diamond && PR.DIAMONDS[q.diamond].origin === "Lab") return q;
    return inShop(p, groupOf(q)) ? q : planned(p, c);
  }
  /* 3. Ring sizes, the TraxNYC way (2026-12-20, the owners asked for it). TraxNYC lists a ring at the price of its smallest size,
     5 on women's rings and 8 on men's bands; the first half size above it adds a set sum and each half size after that a smaller
     one, both by the listed price. 185 of its rings follow these four steps exactly (read on MK.TRAX_READ); its newest pieces
     keep one price at every size. The shop uses the same steps since 2026-12-20 (staging), so the rule is the engine's own:
     today's price and the suggested one are both listed prices, and the page's ring sizes (4 to 13) add to them. Since 2026-12-21
     only full sizes add (the owners): TraxNYC's first sum at the first full size above, its smaller one at each full size after,
     so a size never adds more than at TraxNYC; a half size costs what the full size below it does. */
  const SIZE_STEPS = PR.RING_SIZE_STEPS; // listed price under: first half size, each after
  const RING_SIZES = []; for (let r = 4; r <= 13; r += 0.5) RING_SIZES.push(r);
  const sizeFrom = PR.ringSizeFrom;
  const usualSize = (p) => (p.tags.includes("mens") ? 10 : 8); // a size shown beside the listed price: the first that costs more
  const stepsFor = (price) => SIZE_STEPS.find(([under]) => price < under);
  const atSize = (p, price, size) => (price == null || p.price ? price : price + PR.ringSizeUsd(p, price, size)); // a listed price at a ring size
  const half = (s) => (s % 1 ? `${Math.floor(s)}½` : String(s));

  /* Every price of a piece, today's (t) and suggested (s), computed once per gold figure and position of the switch */
  let cache = new Map();
  function pricesOf(p) {
    if (cache.has(p.id)) return cache.get(p.id);
    const rows = [];
    if (!p.inquire) for (const size of sizesOf(p)) for (const stone of stonesOf(p)) for (const carat of caratsOf(p)) for (const karat of PR.KARATS) {
      const c = choice(karat, size, stone, carat), t = PR.quote(p, c), s = suggest(p, c), w = PR.heldOf(p) || inShop(p, groupOf(t)) ? PR.formula(p, c) : t; // w: before December 22
      rows.push({ size, stone, carat, karat, t, s, w, q: state.market ? s : t });
    }
    const r = (test, k) => { let from = Infinity, to = -Infinity; rows.forEach((x) => { if (test(x) && x[k].price != null) { from = Math.min(from, x[k].price); to = Math.max(to, x[k].price); } }); return to < 0 ? null : { from, to }; };
    const lab = (x) => x.stone && x.stone.origin === "Lab", natural = (x) => x.stone && x.stone.origin === "Natural", gold = (x) => !x.stone;
    const d = p.inquire ? null : PR.opening(p); // what the piece's page opens on: the shortest length since 2026-12-21
    const out = { rows, first: d && price(p, d), today: d && PR.quote(p, d), before: d && PR.formula(p, d), sugg: d && suggest(p, d), checks: MK.check(p, price), trax: traxReview(p),
      lab: r(lab, "t"), natural: r(natural, "t"), gold: r(gold, "t"), sLab: r(lab, "s"), sNatural: r(natural, "s"), sGold: r(gold, "s"), wLab: r(lab, "w"), wNatural: r(natural, "w"), wGold: r(gold, "w") };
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
    const held = heldAt(p), natural = originsOf(p).includes("Natural") ? ". Natural: cost build-up" : "", near = ["Lab", "Natural", "Gold"].filter((k) => inShop(p, k));
    const kept = near.length ? `, ${near[0] !== "Gold" && originsOf(p).length > 1 ? `${near.map((k) => k.toLowerCase()).join(" and ")} ` : ""}kept within ${MK.HIGH * 100}% of the middle shop` : "";
    if (usesBand(p)) return `Lab: ${held || `${money(bandOf(p))} band + ${money(I.labEngagementUsdPerCt)}/ct`}${natural}${kept}`;
    if (held) return (p.diamonds.length ? `Lab: ${held}${natural}` : held[0].toUpperCase() + held.slice(1)) + kept;
    const lessNote = PR.lessOf(p, null) ? `Lab: formula less ${money(PR.lessOf(p, null))} at every carat (2026-12-26)${natural}` : ""; // LESS_AT on a piece that is not held
    if (lessNote) return lessNote + kept;
    return `Cost build-up${kept}`;
  }
  function gradesCell(p) {
    if (!p.diamonds.length) return "";
    if (!p.carats) return originsOf(p).map((o) => { // small stones: one clarity, and the colours the page lists since 2026-12-26
      const g = PR.gemOf(p), d = g && !g.diamond ? null : PR.DIAMONDS[defaultFor(p, o)], { K } = gradesOf(p, o);
      if (d && K.length > 1 && !p.price) return `<div class="g"><b>${o}</b> ${tags([d.clarity])}<i>/</i> ${tags(K)}</div>`;
      return `<small>${o} ${d ? `${esc(d.clarity)}, ${esc(d.color)}` : "fine"}${p.price ? " (set price)" : ""}</small>`;
    }).join("");
    return originsOf(p).map((o) => {
      const { C, K } = gradesOf(p, o);
      return `<div class="g"><b>${o}</b> ${tags(C)}<i>/</i> ${tags(K)}</div>`;
    }).join("");
  }
  // Rings whose page offers other stone shapes, and the 26 that also come with a pavé band (both made in js/pricing.js, not rows here)
  const SHAPES_ALL = Object.keys(PR.SHAPE_FACTORS).length;
  const otherShapes = (p) => PR.shapesOf(p).map((x) => x.shape).filter((s) => s !== p.shape);
  const bandChoice = (p) => (PR.bandsOf && PR.bandsOf(p).length > 1 ? `Pavé band +${money(I.paveBandUsd.Lab)} lab, +${money(I.paveBandUsd.Natural)} natural` : "");
  function rowHTML(p, i) {
    const P = pricesOf(p);
    const head = `<td class="n">${i + 1}</td>
      <td class="name"><a href="product?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${esc(p.name)}</a><small>${esc(p.sku)}</small></td>
      <td>${esc(CAT_TITLE[catOf(p)] || p.cat)}<small>${esc(p.type)}</small></td>`;
    if (p.inquire) return `<tr class="piece" data-id="${esc(p.id)}">${head}<td colspan="8"><small>${esc([p.brand, p.model, p.ref && `ref. ${p.ref}`, p.material, p.caseMm && `${p.caseMm} mm`, p.dial && `${p.dial} dial`].filter(Boolean).join(" · "))}</small></td><td colspan="4" class="inq">Inquire for pricing</td><td></td><td></td></tr>`;
    const same = (a, b) => !b || (a && a.from === b.from && a.to === b.to);
    const also = (a, was, b) => (same(a, was) ? "" : `<small title="Before December 22">was ${span(was)}</small>`) + (same(a, b) ? "" : `<small class="sg">suggested ${span(b)}</small>`);
    const ranges = p.diamonds.length
      ? `<td class="num">${span(P.lab)}${also(P.lab, P.wLab, P.sLab)}</td><td class="num">${span(P.natural)}${also(P.natural, P.wNatural, P.sNatural)}</td>`
      : `<td class="num" colspan="2">${span(P.gold)}<small>gold only</small>${also(P.gold, P.wGold, P.sGold)}</td>`;
    const open = isOpen(p);
    return `<tr class="piece${open ? " open" : ""}" data-id="${esc(p.id)}">${head}
      <td>${tags(PR.KARATS)}</td>
      <td class="num">${num(p.goldG)} g${p.widthMm ? `<small>${esc(p.widthMm)} mm wide</small>` : ""}</td>
      <td>${p.sizes ? `<small>${esc(p.sizes.label)}</small>${tags(Object.keys(p.sizes.options))}` : p.ringSize ? `<small class="nw" title="Ring sizes are priced the TraxNYC way, in the shop since December 20 (staging)">Ring 4 – 13</small><small title="The price shown is for sizes up to ${sizeFrom(p)}½; each full size above it adds a little">dearer from ${sizeFrom(p) + 1}</small>` : "<small>one size</small>"}</td>
      <td>${esc(p.shape && p.shape !== "None" ? p.shape : "—")}${gemName(p) ? `<small>${esc(gemName(p))}</small>` : ""}${otherShapes(p).length ? `<small title="${esc(otherShapes(p).join(", "))}">${otherShapes(p).length === SHAPES_ALL - 1 ? `or any of the other ${SHAPES_ALL - 1} shapes` : `or ${esc(otherShapes(p).join(", "))}`}</small>` : ""}</td>
      <td>${p.carats ? `${tags(p.carats)}${p.stones > 1 ? "<small>total for the pair</small>" : ""}` : "—"}</td>
      <td class="num">${p.accentCtw ? `${num(p.accentCtw)} ct` : "—"}</td>
      <td class="grades">${gradesCell(p) || "—"}</td>
      <td class="rule">${esc(ruleOf(p))}<small>labor ${money(p.labor)}</small>${bandChoice(p) ? `<small>${esc(bandChoice(p))}</small>` : ""}</td>
      <td class="num first">${money(P.today.price)}${P.before.price !== P.today.price ? `<small title="What the page opened at before December 22, by the formula">was ${money(P.before.price)}</small>` : ""}${p.ringSize && P.today.price != null ? `<small class="rs" title="Up to size ${half(sizeFrom(p) + 0.5)}: ${money(P.today.price)}">size ${usualSize(p)}: ${money(atSize(p, P.today.price, usualSize(p)))}</small>` : ""}</td>${suggestCell(p)}${ranges}
      <td class="chk">${checkCell(p)}</td>
      <td><button class="x" type="button" data-toggle="${esc(p.id)}" aria-expanded="${open}">${open ? "Hide" : `All ${P.rows.length}`}</button></td></tr>${open ? detailHTML(p) : ""}`;
  }
  /* The suggested opening price, its change from today, and why: the stones, or the shop it was brought to */
  const changeOf = (p) => { const P = pricesOf(p); return P.sugg.price / P.today.price - 1; };
  // Their price at the size it is for: ours where the sizes meet (or theirs was worked out to ours), else theirs; and their note
  const theirsAt = (r) => `${money(r.theirs)} ${/theirs has/.test(r.how) ? `for ${sizeOf(r, r.at)}` : `at ${sizeOf(r, r.x)}`}${r.o.note ? ` (${r.o.note})` : ""}`;
  // The limit in words: how far above the middle shop at the size furthest off, then each size that comes down, or what it waits for
  const BY = { w: before, t: PR.quote, s: suggest };
  function sizeGaps(p, k, key) { // how the prices before the limit (w), today's (t) or the suggested ones (s) stand against the middle shop, size by size
    const pts = MK.bySize(p, k), at = pts.find((t) => t.K.size && p.sizes && p.sizes.options[t.K.size] != null), size = at && at.K.size, stone = k === "Gold" ? {} : { diamond: defaultFor(p, k) };
    const ours = caratsOf(p).map((carat) => BY[key](p, Object.assign({ karat: "14K" }, stone, carat != null && { carat }, size && { size })).price);
    return { pts, ours, gaps: MK.gapsBySize(p, pts, ours) };
  }
  function limitLines(p, k, L, who, line) {
    if (L && L.rise) { line(`${who}stones at market prices, kept to ${L.aim}% above the middle shop`); return; }
    const was = sizeGaps(p, k, "w"), then = sizeGaps(p, k, "s"), sizes = caratsOf(p);
    const top = was.gaps.reduce((b, g, i) => (g != null && (b < 0 || g > was.gaps[b]) ? i : b), -1);
    if (top < 0) { MK.onlyLower(p, k).slice(0, 1).forEach((r) => line(`${who}was ${money(r.ours)}, ${Math.round(r.diff * 100)}% above ${r.o.shop}’s ${money(r.theirs)} for ${sizeOf(r, r.at)}, the only one to compare`)); return; }
    const far = `${Math.round(was.gaps[top] * 100)}% above the middle shop`, at = p.carats ? ` at ${ct(sizes[top])}` : "";
    if (L && !L.ready) {
      line(`${who}${far}${at}`, `${esc(who)}<b class="rv">${esc(far + at)}</b>`);
      const w = L.at.find(([c]) => c === sizes[top]);
      line(`left as it is: needs our own cost first${w ? ` (10% above would be ${money(w[2])}${at})` : ""}`);
      return;
    }
    line(`${who}was ${far}${at}, now ${pct(then.gaps[top])}`, `${esc(who)}<b class="rv">was ${esc(far)}</b>${esc(`${at}, now ${pct(then.gaps[top])}`)}`);
    if (p.carats) sizes.forEach((c, i) => { if (then.ours[i] !== was.ours[i]) line(`${ct(c)}: ${money(was.ours[i])} → ${money(then.ours[i])}`); });
    if (L && inShop(p, k)) line(`${who}in the shop ${SINCE}`);
  }
  function whyOf(p) { // [{ text, html }]: one line per version that changes, or that is left outside the shops on purpose
    const P = pricesOf(p), M = movesOf(p), groups = [...new Set(P.rows.map((x) => groupOf(x.t)))], many = groups.length > 1, out = [];
    const line = (text, html) => out.push({ text, html: html || esc(text) });
    groups.forEach((k) => {
      const who = many ? `${k}: ` : "", m = M[k], t = P.trax.find((x) => x.name === k), here = inShop(p, k), shop = here || (t && PR.heldOf(p)) ? `, in the shop ${SINCE}` : "";
      const L = limitOf(p, k);
      if (L || here) { limitLines(p, k, L, who, line); if (L && !t) return; } // without L: steps 1 to 3 alone bring it within 10%, and the lines below say which
      if (k === "Lab" && !t) { if (many) line(`${who}today’s formula`); return; }
      let first = "";
      if (t) { // it cost as much as or more than TraxNYC's same design (2026-12-21): what it was, against theirs at the same size
        const r = t.r, by = r.diff < 0.005 ? "level with" : `${Math.round(r.diff * 100)}% above`, at = `at ${sizeOf(r, r.x)}${r.K.size ? ` and ${r.K.size}` : ""}: `;
        const theirs = `${money(r.theirs)}${r.o.note ? ` (${r.o.note})` : ""}`; // the size compared first: it need not be the one the page opens at
        line(`${who}${at}was ${money(r.ours)}, ${by} TraxNYC’s ${theirs}`, `${esc(who + at)}<b class="rv">was ${money(r.ours)}, ${by}</b> ${shopLink(r)}’s ${esc(theirs)}`);
        if (k === "Lab" && P.rows.some((x) => groupOf(x.t) === k && MK.quote(p, choice(x.karat, x.size, x.stone, x.carat)).price !== PR.formula(p, choice(x.karat, x.size, x.stone, x.carat)).price)) first = "stones at market prices, then ";
      }
      if (m && m.f) {
        if (m.verdict === "trax") { line(`${who}${first}just under TraxNYC${shop}`); return; }
        const r = m.r, which = m.lone ? "" : m.verdict === "over" ? "the dearest shop, " : "the cheapest shop, ", dir = m.verdict === "over" ? "down" : "up";
        line(`${who}${first}${dir} to ${which}${r.o.shop} ${theirsAt(r)}${shop}`, `${esc(who + first)}${dir} to ${which}${shopLink(r)} ${esc(theirsAt(r) + shop)}`);
        return;
      }
      if (first || P.rows.some((x) => groupOf(x.t) === k && x.s.price !== (here ? x.w : x.t).price)) line(`${who}stones at market prices${shop}`);
      if (m && m.held) {
        const shops = [...new Set(m.held.map((r) => r.o.shop))], notes = [...new Set(m.held.map((r) => r.o.note).filter(Boolean))];
        const ours = m.verdict === "under" && m.held.some((r) => /a lower grade/.test(r.how));
        if (here) { line(`${who}${shops.join(", ")} ${shops.length > 1 ? "are" : "is"} no measure: a lower grade${notes.length ? ` (${notes.join(", ")})` : ""}`); return; }
        line(`${who}${m.verdict === "over" ? "above" : "below"} every shop, left as is: ${ours ? `ours is a lower grade than ${shops.join(", ")}` : `${shops.join(", ")} ${shops.length > 1 ? "sell" : "sells"} a ${m.verdict === "over" ? "lower" : "better"} grade${notes.length ? ` (${notes.join(", ")})` : ""}`}`);
      }
    });
    return out;
  }
  function suggestCell(p) {
    const P = pricesOf(p), d = changeOf(p), why = whyOf(p);
    const chip = Math.abs(d) < 0.005 ? "" : ` <span class="v ${d < 0 ? "down" : "up"}">${pct(d)}</span>`;
    const ring = p.ringSize ? `<small class="rs" title="Up to size ${half(sizeFrom(p) + 0.5)}: ${money(P.sugg.price)}">size ${usualSize(p)}: ${money(atSize(p, P.sugg.price, usualSize(p)))}</small>` : "";
    return `<td class="num sug"><b>${money(P.sugg.price)}</b>${chip}${ring}${why.length ? why.map((w) => `<small>${w.html}</small>`).join("") : "<small>no change</small>"}</td>`;
  }

  /* ----- The price check: ours beside the same or a similar piece elsewhere, and where each stone's price comes from ----- */
  const FRACTION = { 0.25: "¼", 0.5: "½", 0.75: "¾", 1.5: "1½" };
  const ct = (n) => `${FRACTION[n] || num(Math.round(n * 100) / 100)} ct`;
  const pct = (d) => (Math.abs(d) < 0.005 ? "0%" : `${d > 0 ? "+" : "−"}${Math.abs(Math.round(d * 100))}%`);
  const link = (url, text, title) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer"${title ? ` title="${esc(title)}"` : ""}>${esc(text)}</a>`;
  const WORD = { over: "Above every shop", high: "High side", near: "In line", low: "Low side", under: "Below every shop" };
  const sizeOf = (r, n) => (r.K.by === "gram" ? `${num(n)} g` : n ? ct(n) : "plain");
  const tip = (r) => [r.K.what, r.o.note, r.how, /\*$/.test(r.o.shop) ? "price from a search result" : ""].filter(Boolean).join("; ");
  const shopLink = (r) => link(r.page, r.o.shop, tip(r));
  const shopLinks = (rows) => { // each page once; a shop's second and third page as a number after its name
    const one = rows.filter((r, i) => rows.findIndex((x) => x.page === r.page) === i), names = [...new Set(one.map((r) => r.o.shop))];
    return names.map((s) => one.filter((r) => r.o.shop === s).map((r, i) => (i ? link(r.page, i + 1, tip(r)) : shopLink(r))).join(" ")).join(" · ");
  };
  function checkCell(p) {
    const P = pricesOf(p);
    const lines = P.checks.map((g) => {
      const who = g.name === "Gold" ? "" : `${g.name} `, fits = g.rows.filter((r) => r.diff != null && !r.extra), judged = fits.filter((r) => !r.K.loose), on = judged.length ? judged : fits;
      const at = p.carats && g.i != null ? ` at ${ct(p.carats[g.i])}` : "", against = at ? "Against the middle shop, at the size where it is furthest above" : on.length > 1 ? "Against the middle one of these prices" : "Against that price";
      if (!on.length) { const r = g.rows[0]; return `<div>${g.verdict ? `<span class="v ${g.verdict}" title="${against}">${WORD[g.verdict].replace(" every shop", "")} ${pct(g.diff)}${at}</span> ` : ""}${who}${money(r.ours)} at ${sizeOf(r, r.x)}; ${shopLink(r)} ${money(r.theirs)}${r.K.by === "gram" ? " by weight" : ` at ${sizeOf(r, r.at)}`}</div>`; }
      const low = Math.min(...on.map((r) => r.theirs)), high = Math.max(...on.map((r) => r.theirs));
      const lone = on.every((r) => r.o.shop === on[0].o.shop), word = !g.verdict ? "" : lone ? WORD[g.verdict].replace(" every shop", "") : WORD[g.verdict];
      const chip = g.other ? `<span class="v ref" title="A lower grade than ours, so no verdict">Beside a lower grade</span>` : !judged.length ? `<span class="v ref" title="No match in this color, so no verdict">Beside ${esc(p.gem === "fancy-yellow" ? "white diamonds" : "blue sapphire")}</span>` : `<span class="v ${g.verdict}" title="${against}">${word} ${pct(g.diff)}${at}</span>`;
      const other = (r) => (/theirs has/.test(r.how) ? ` for ${sizeOf(r, r.at)}` : ""); // their size, where it is not ours
      if (on.every((r) => r.x === on[0].x)) {
        const far = on.filter(other).map((r) => r.at), size = !far.length ? "" : ` (${far.length < on.length ? "some " : ""}for ${Math.min(...far) === Math.max(...far) ? "" : `${num(Math.min(...far))} – `}${ct(Math.max(...far))})`;
        return `<div>${chip}<small>${who}${sizeOf(on[0], on[0].x)}: ${low !== high ? `${money(low)} – ${money(high)}` : money(low)}${size}, ours ${on.some((r) => r.ours !== on[0].ours) ? "about " : ""}${money(on[0].ours)}</small>${shopLinks(on)}</div>`;
      }
      return `<div>${chip}${on.map((r) => `<small>${who}${sizeOf(r, r.x)}: ${shopLink(r)} ${money(r.theirs)}${other(r)}, ours ${money(r.ours)}</small>`).join("")}</div>`;
    });
    const stones = stoneLinks(p);
    return lines.join("") + (stones.length ? `<div>Stones: ${stones.map((s) => link(s.url, s.text, s.title)).join(" · ")}</div>` : "") || "—";
  }
  // Where the opening size's stone price comes from, lab and natural, or the small stones of a piece without a centre
  function stoneLinks(p) {
    if (p.inquire || !p.diamonds.length) return [];
    const each = p.carats ? (PR.defaults(p).carat || p.carats[0]) / (p.stones || 1) : 0, out = [];
    originsOf(p).forEach((o) => {
      const open = PR.quote(p, { diamond: defaultFor(p, o) });
      MK.stonesIn(p).filter((s) => s.origin === o && (p.carats ? s.kind === "centre" && (!s.color || s.color === open.color) : s.kind === "small") && s.T).forEach((s) => {
        if (s.kind === "small") { if (s.T.pages.length) out.push({ url: s.T.pages[s.T.pages.length - 1][1], text: `${s.label} ${money(s.T.mid)}/ct`, title: `We use ${money(smallUsed(p, s))} a carat` }); return; }
        const linked = s.T.rows.filter((x) => x[2] && x[5]); if (!linked.length) return; // the opening size, or the nearest size with a page
        const r = linked.reduce((a, b) => (Math.abs(b[0] - each) < Math.abs(a[0] - each) ? b : a)), page = r[5];
        out.push({ url: page[1], text: `${s.label} ${ct(r[0])} ${money(r[2])}`, title: s.rule ? `${page[0]}. Lab engagement rings add ${money(I.labEngagementUsdPerCt)} a carat` : `${page[0]}. We use ${money(centreUsed(p, s, r[0]))}` });
      });
    });
    return out;
  }
  // What a piece's stones are priced at: the shop's figure, or the market one for a piece it holds under TraxNYC (lab-grown only)
  // and for the small natural stones of one it keeps within 10% of the middle shop
  const nearSmall = (p, s) => { const n = PR.limitOf(p, s.origin); return n && n.small && n.small[s.key.split("|")[0]]; };
  const smallUsed = (p, s) => (s.origin === "Lab" && PR.heldOf(p) ? PR.LAB_MARKET.small : nearSmall(p, s) || s.ours);
  const centreUsed = (p, s, c) => (s.origin === "Lab" && !s.rule && PR.heldOf(p) && PR.LAB_MARKET.center[c]) || s.T.ours(c, p.shape);
  const state_word = (d, high = MK.NEAR) => (d > high ? "over" : d < -MK.NEAR ? "under" : "near"); // a piece turns at 10% above (MK.HIGH), a stone at 15%
  const gapCell = (d, high) => `<td><span class="v ${state_word(d, high)}">${pct(d)}</span></td>`;
  const pages = (list) => list.map(([label, url]) => link(url, label)).join("<br>");
  /* Pieces that meet the same comparison: the same page for a comparable piece, the same kind of piece for the others */
  const shareKey = (p, K) => (K.what === "comparable piece" ? MK.MATCH[p.sku][0] : `${K.origin}|${K.what}`);
  const sharers = new Map();
  CATALOG.forEach((p) => MK.comparables(p).forEach((K) => { const k = shareKey(p, K), s = sharers.get(k) || { K, list: [] }; if (K.offers.length > s.K.offers.length) s.K = K; if (!s.list.includes(p.sku)) s.list.push(p.sku); sharers.set(k, s); }));
  const sharedBy = (p, K) => { const s = sharers.get(shareKey(p, K)); return s && s.list.length > 1 ? `<small>shared by ${s.list.length} of our pieces</small>` : ""; };
  const skuRuns = (list) => { // BR-016, BR-017, BR-018 reads "BR-016 to 018"
    const a = list.slice().sort(), no = (s) => +s.split("-")[1], out = [];
    for (let i = 0, j; i < a.length; i = j + 1) {
      for (j = i; a[j + 1] && a[j + 1].slice(0, 2) === a[i].slice(0, 2) && no(a[j + 1]) === no(a[j]) + 1; j++);
      out.push(j > i + 1 ? `${a[i]} to ${a[j].split("-")[1]}` : a.slice(i, j + 1).join(", "));
    }
    return out.join(", ");
  };
  /* Size by size against the middle shop (2026-12-22, the limit), for the pieces with a choice of stone size */
  function bySizeHTML(p) {
    if (!p.carats) return "";
    const sizes = caratsOf(p), line = (label, cells, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td class="l">${label}</td>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
    const chip = (g) => (g == null ? "" : ` <span class="v ${g > MK.HIGH ? "over" : g < -MK.NEAR ? "low" : "near"}">${pct(g)}</span>`);
    const body = originsOf(p).map((k) => {
      const was = sizeGaps(p, k, "w"), now = sizeGaps(p, k, "t"), then = sizeGaps(p, k, "s"), L = limitOf(p, k), here = inShop(p, k); if (!now.gaps.some((g) => g != null)) return "";
      const at = (i) => now.pts.filter((t) => t.i === i), trax = sizes.map((_, i) => at(i).find((t) => t.o.shop === "TraxNYC" && MK.traxClose(p, t.K)));
      return line(`<b>${k}</b>, shops read`, sizes.map((_, i) => (at(i).length ? `<span title="${esc(at(i).map((t) => `${t.o.shop} ${money(t.theirs)}${Math.abs(t.at - t.x) > 0.02 ? ` (theirs is ${ct(t.at)})` : ""}`).join("; "))}">${at(i).length}</span>` : "—")), "gap")
        + line("The middle shop", now.gaps.map((g, i) => (g == null ? "—" : money(now.ours[i] / (1 + g)))))
        + (trax.some(Boolean) ? line("TraxNYC, the same design", trax.map((t) => (t ? link(t.page, money(t.theirs), t.o.note) : "—"))) : "")
        + (here ? line("Ours before December 22", was.ours.map((x, i) => money(x) + chip(was.gaps[i]))) : "")
        + line(here ? "<b>Ours today</b>" : "Ours today", now.ours.map((x, i) => (here ? `<b>${money(x)}</b>` : money(x)) + chip(now.gaps[i])))
        + (here ? "" : L && !L.ready ? line("10% above the middle", sizes.map((c) => { const w = L.at.find(([z]) => z === c); return w ? money(w[2]) : "—"; })) : line("Suggested", then.ours.map((x, i) => `<b>${money(x)}</b>${chip(then.gaps[i])}`)));
    }).join("");
    return !body ? "" : `<section><h3>Against the middle shop at every size, in 14K</h3><table class="matrix"><thead><tr><th class="l">Stones</th>${sizes.map((c) => `<th>${ct(c)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table><p class="note">Point at a number of shops to see them; where a shop’s size is not ours, its price is worked out for ours. A dash: no shop sells that size, so it follows the sizes beside it.${originsOf(p).some((k) => MK.bySize(p, k).some((t) => t.at > t.x * 1.15)) ? " Where a shop’s smallest is bigger than our biggest, its price stands as it is: ours should not cost more than a bigger one." : ""}${limited(p).some((L) => !L.ready) ? " Not lowered yet: it needs our own cost first." : ""}</p></section>`;
  }
  function checksHTML(p) {
    const P = pricesOf(p); let h = "";
    const rows = P.checks.flatMap((g) => g.rows.map((r) => [g, r]));
    if (rows.length) h += `<section><h3>The same or a similar piece elsewhere, in 14K</h3><table class="matrix"><thead><tr><th class="l">Stones</th><th class="l">Compared with</th><th class="l">Shop</th><th>At</th><th>Theirs</th><th>Ours</th><th>Ours is</th><th class="l">Note</th></tr></thead><tbody>${rows.map(([g, r]) => `<tr><td class="l">${g.name === "Gold" ? "Gold only" : g.name}</td><td class="l">${esc(r.K.what)}${sharedBy(p, r.K)}</td><td class="l">${shopLink(r)}</td><td>${sizeOf(r, r.x)}</td><td>${money(r.theirs)}</td><td>${money(r.ours)}</td>${r.diff == null ? "<td>—</td>" : gapCell(r.diff, MK.HIGH)}<td class="l">${esc([r.o.note, r.how, r.K.loose ? "another color, for reference" : ""].filter(Boolean).join("; "))}</td></tr>`).join("")}</tbody></table></section>`;
    const stones = MK.stonesIn(p).filter((s) => s.T), centre = stones.filter((s) => s.kind === "centre"), small = stones.filter((s) => s.kind === "small");
    if (centre.length) {
      const n = p.stones || 1, sizes = p.carats.map((c) => c / n);
      const line = (label, cells, cls) => `<tr${cls ? ` class="${cls}"` : ""}><td class="l">${label}</td>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
      h += `<section><h3>What ${n > 1 ? "each centre stone" : "the centre stone"} sells for elsewhere</h3><table class="matrix"><thead><tr><th class="l">${n > 1 ? "Each stone" : "Stone"}</th>${sizes.map((c) => `<th>${ct(c)}</th>`).join("")}</tr></thead><tbody>${centre.map((s) => {
        const R = sizes.map((c) => MK.rowAt(s.T, c) || []), name = s.label[0].toUpperCase() + s.label.slice(1);
        return line(`<b>${esc(name)}</b>, ${s.rule ? "your rule adds" : "we use"}`, sizes.map((c) => money(s.rule ? I.labEngagementUsdPerCt * c : centreUsed(p, s, c))), "gap")
          + line("Market, middle", R.map((r) => (!r[2] ? "—" : r[5] ? link(r[r.length - 1][1], money(r[2]), r[r.length - 1][0]) : `${money(r[2])} est.`)))
          + line("Market, range", R.map((r) => (r[1] && r[3] ? `${money(r[1])} – ${money(r[3])}` : "—")))
          + (s.rule ? "" : line("Suggested", R.map((r) => (r[4] ? `<b>${money(r[4])}</b>` : "keep"))));
      }).join("")}</tbody></table><p class="note">Stone alone, before our markup${centre.some((s) => s.key.startsWith("white|Natural")) && p.shape !== "Round" ? "; natural figures are for a round stone, ours for this shape" : ""}. “est.” is worked out from the sizes beside it.</p></section>`;
    }
    if (small.length) h += `<section><h3>What the small stones sell for, per carat</h3><table class="matrix"><thead><tr><th class="l">Stones</th><th>We use</th><th>Market, middle</th><th>Range</th><th>Suggested</th><th class="l">Pages</th></tr></thead><tbody>${small.map((s) => `<tr><td class="l">${esc(s.label[0].toUpperCase() + s.label.slice(1))}</td><td>${money(smallUsed(p, s))}</td><td>${s.T.mid ? money(s.T.mid) : "none found"}</td><td>${s.T.low ? `${money(s.T.low)} – ${money(s.T.high)}` : "—"}</td><td>${s.T.set ? `<b>${money(s.T.set)}</b>` : "keep"}</td><td class="l">${pages(s.T.pages) || "—"}</td></tr>`).join("")}</tbody></table></section>`;
    return h ? `<div class="checks">${h}</div>` : "";
  }

  /* ----- A ring's price at every ring size, today's and the suggested one, for the choice the page opens on ----- */
  const bandText = (price) => { const i = SIZE_STEPS.findIndex(([under]) => price < under), lo = i ? SIZE_STEPS[i - 1][0] : 0, hi = SIZE_STEPS[i][0];
    return !lo ? `under ${money(hi)}` : hi === Infinity ? `at ${money(lo)} or more` : `at ${money(lo)} to ${money(hi - 1)}`; };
  function ringSizesHTML(p) {
    if (!p.ringSize || p.inquire) return "";
    const P = pricesOf(p), from = sizeFrom(p), sizes = RING_SIZES.filter((r) => r >= from && r % 1 === 0); // full sizes: a half size costs what the one below it does (2026-12-21)
    const steps = (base) => { const at = PR.ringSizeUsd(p, base, from + 1), each = PR.ringSizeUsd(p, base, from + 2) - at; return `size ${from + 1} adds ${money(at)} and each full size after it ${money(each)}: TraxNYC’s sums for a ring listed ${bandText(base)}, taken once per full size where TraxNYC takes them every half size`; };
    const line = (label, base) => `<tr><td class="l">${label}</td>${sizes.map((r) => `<td>${money(atSize(p, base, r))}</td>`).join("")}</tr>`;
    const same = P.sugg.price === P.today.price, sameBand = stepsFor(P.sugg.price) === stepsFor(P.today.price);
    return `<section><h3>Ring sizes, the TraxNYC way, by full size</h3><div class="scroll"><table class="matrix"><thead><tr><th class="l">Size</th>${sizes.map((r) => `<th>${r === from ? `4 – ${half(from + 0.5)}` : r < 13 ? `${r} – ${half(r + 0.5)}` : r}</th>`).join("")}</tr></thead><tbody>${line("Today, the opening choice", P.today.price)}${same ? "" : line("Suggested", P.sugg.price)}</tbody></table></div><p class="note">Up to size ${half(from + 0.5)} the price listed${from === 8 ? " (TraxNYC lists its men’s bands at size 8)" : ""}; ${steps(P.today.price)}${same ? "" : sameBand ? " (the suggested price takes the same steps)" : `; at the suggested price, ${steps(P.sugg.price)}`}. A half size costs what the full size below it does. Every other choice steps up the same way, by its own price. The shop charges these since December 20 (staging), at full sizes only since December 21.</p></section>`;
  }

  /* ----- All the prices of one piece: grades down, carats (or sizes) across, the three golds under each ----- */
  const partsOf = (p, q, stone) => (p.price ? "Set price: choices do not change it" : (usesBand(p) && stone && stone.origin === "Lab"
    ? `band ${money(q.laborUsd)} + centre ${money(q.centerUsd)} + gold difference from 14K ${money(q.goldUsd)}`
    : `gold ${money(q.goldUsd)} (${q.goldG} g) + labor ${money(q.laborUsd)} + accents ${money(q.accentUsd)} + centre ${money(q.centerUsd)}`)
    + (q.part < 1 ? `, then ${pct(q.part - 1)} to stay ${inShop(p, groupOf(q)) ? `within ${MK.HIGH * 100}% of the middle shop` : "under TraxNYC"}` : ""));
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
        const title = partsOf(p, x.q, s) + (state.market ? `${x.s.move ? `, then ${pct(x.s.move.f - 1)} to meet the market` : ""}${x.s.limit ? `, then ${pct(x.s.limit - 1)} for the 10% limit` : ""}. Today ${money(x.t.price)}` : "") + (x.w.price !== x.t.price ? `. Before December 22: ${money(x.w.price)}` : "");
        h += `<td class="${j ? "" : "s"}${isFirst ? " on" : ""}" title="${esc(title)}">${money(x.q.price)}${state.market && x.s.price !== x.t.price ? `<small class="old">${money(x.t.price)}</small>` : ""}</td>`;
      });
      h += "</tr>";
    });
    const sizes = bySizeHTML(p); // first: how every size stands against the middle shop (2026-12-22)
    return `<tr class="detail" data-for="${esc(p.id)}"><td colspan="17">${sizes ? `<div class="checks sizes">${sizes}</div>` : ""}${h}</tbody></table></div><p class="note">${state.market ? "Suggested prices, with today’s struck through under it where it differs. " : ""}Point at a price to see what it is made of. The highlighted price is the one the page opens on.${otherShapes(p).length ? ` These are for the ${esc(p.shape)} stone; another shape ${usesBand(p) ? "costs the same with lab-grown diamonds and " : ""}changes the stone’s part by its factor under “How prices are made today”.` : ""}</p>${ringSizesHTML(p)}${checksHTML(p)}</td></tr>`;
  }
  const stonesKey = (s) => (s ? `${s.origin}|${s.clarity || ""}|${s.color || ""}` : "");

  /* ----- Filters ----- */
  // The versions more than 10% above the middle shop before the limit, at any size they come in (kept per piece at the gold price on screen)
  let overs = new Map();
  function overWas(p) {
    if (p.inquire) return [];
    if (!overs.has(p.id)) overs.set(p.id, [...new Set(MK.comparables(p).map((K) => K.origin || "Gold"))].filter((k) => (k === "Gold" ? !p.diamonds.length : originsOf(p).includes(k)) && (inShop(p, k) || sizeGaps(p, k, "w").gaps.some((g) => g != null && g > MK.HIGH + 1e-9))));
    return overs.get(p.id);
  }
  const state = { q: "", cat: "", type: "", shape: "", origin: "", sort: "", check: "", market: false, all: false, open: new Set() };
  const isOpen = (p) => !p.inquire && (state.all || state.open.has(p.id));
  const fill = (sel, list, label) => list.forEach((v) => { const o = document.createElement("option"); o.value = v; o.textContent = label ? label(v) : v; $(sel).appendChild(o); });
  fill("#cat", [...new Set(CATALOG.map(catOf))], (c) => CAT_TITLE[c] || c);
  fill("#type", [...new Set(CATALOG.map((p) => p.type))].sort());
  fill("#shape", [...new Set(CATALOG.filter((p) => p.type !== "watch").map((p) => p.shape).filter((s) => s && s !== "None"))].sort());
  const verdictsOf = (p) => pricesOf(p).checks.map((g) => g.verdict).filter(Boolean);
  const gapsOf = (p) => pricesOf(p).checks.map((g) => g.diff).filter((d) => d != null);
  function filtered() {
    const words = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = CATALOG.filter((p) => {
      if (state.cat && catOf(p) !== state.cat) return false;
      if (state.type && p.type !== state.type) return false;
      if (state.shape && (p.type === "watch" || p.shape !== state.shape)) return false;
      if (state.origin === "none" && (p.diamonds.length || p.inquire)) return false;
      if ((state.origin === "Lab" || state.origin === "Natural") && !originsOf(p).includes(state.origin)) return false;
      if (state.check === "trax") { if (!pricesOf(p).trax.length) return false; }
      else if (state.check === "limit" || state.check === "waits") { if (!overWas(p).some((k) => (state.check === "waits") === !!(limitOf(p, k) && !limitOf(p, k).ready))) return false; }
      else if (state.check) { const v = verdictsOf(p); if (state.check === "none" ? v.length || p.inquire : !v.includes(state.check)) return false; }
      const hay = `${p.name} ${p.sku} ${p.id} ${p.tags.join(" ")} ${p.brand || ""} ${p.ref || ""} ${gemName(p)}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    const by = { low: (p) => pricesOf(p).first.price, high: (p) => -pricesOf(p).first.price, gold: (p) => -p.goldG,
      above: (p) => -Math.max(-9, ...gapsOf(p)), below: (p) => Math.min(9, ...gapsOf(p)), cut: (p) => Math.min(...pricesOf(p).rows.map((x) => x.s.price / x.t.price)), rise: (p) => -Math.max(...pricesOf(p).rows.map((x) => x.s.price / x.t.price)) }[state.sort]; // the largest change at any of its choices
    if (by) list.sort((a, b) => (a.inquire ? 1 : 0) - (b.inquire ? 1 : 0) || (a.inquire ? 0 : by(a) - by(b)));
    return list;
  }
  let shown = [];
  function render() {
    shown = filtered();
    $("#rows").innerHTML = shown.map(rowHTML).join("") || `<tr><td colspan="17" class="empty">No pieces match.</td></tr>`;
    const n = shown.reduce((a, p) => a + pricesOf(p).rows.length, 0);
    $("#count").textContent = `${shown.length} of ${CATALOG.length} pieces · ${n.toLocaleString("en-US")} prices · gold $${Math.round(PR.gold().usdPerOz).toLocaleString("en-US")}/oz${state.market ? " · suggested prices" : ""}`;
    $("#expandAll").textContent = state.all ? "Hide all prices" : "Show all prices";
    $("#expandAll").disabled = !state.all && shown.length > 150;
    $("#expandAll").title = $("#expandAll").disabled ? "Filter to 150 pieces or fewer first" : "";
  }
  let timer;
  $("#q").addEventListener("input", (e) => { clearTimeout(timer); timer = setTimeout(() => { state.q = e.target.value; state.all = false; render(); }, 150); });
  ["cat", "type", "shape", "origin", "sort", "check"].forEach((k) => $("#" + k).addEventListener("change", (e) => { state[k] = e.target.value; state.all = false; render(); }));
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
  const setGold = (g) => { PR.setGold(g); cache = new Map(); moves = new Map(); shares = new Map(); overs = new Map(); $("#gold").value = Math.round(PR.gold().usdPerOz); inputs(); tally(); limitTally(); suggested(); render(); };
  $("#gold").addEventListener("change", (e) => { const v = Number(e.target.value); if (v > 0) setGold({ usdPerOz: v }); else e.target.value = Math.round(PR.gold().usdPerOz); });
  $("#goldReset").addEventListener("click", () => setGold(start));
  /* ----- Show the suggested prices everywhere on the page (this page only) ----- */
  $("#market").addEventListener("change", (e) => { state.market = e.target.checked; cache = new Map(); tally(); render(); });

  /* ----- How prices are made today: every input of the engine, read from js/pricing.js ----- */
  function inputs() {
    const kv = (title, rows) => `<section><h2>${title}</h2><table>${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</table></section>`;
    const gram = (k) => { const pure = { "10K": 10, "14K": 14, "18K": 18 }[k] / 24; return PR.gold().usdPerOz / I.gramsPerTroyOz * pure; };
    const f = (T) => Object.entries(T).filter(([, g]) => !g.hidden).map(([k, g]) => [k, `× ${g.f}`]);
    $("#inputs").innerHTML =
      kv("Gold", [["Metal value, 10K per gram", `$${gram("10K").toFixed(2)}`], ["Metal value, 14K per gram", `$${gram("14K").toFixed(2)}`], ["Metal value, 18K per gram", `$${gram("18K").toFixed(2)}`], ["Waste and sourcing", `× ${I.goldSourcingAllowance}`], ["Retail markup", `× ${I.goldRetailMultiple}`], ["10K weight against 14K", `× ${I.weightFactor10K}`], ["18K weight against 14K", `× ${I.weightFactor18K}`]])
      + kv("Labor and accents", [["Labor markup", `× ${I.laborRetailMultiple}`], ["Lab accent stones, per ct", money(I.labMeleeUsdPerCtw)], ["Natural accent stones, per ct", money(I.naturalMeleeUsdPerCtw)], ["Accent markup", `× ${I.accentRetailFactor}`], ["Each centre ct over 1, gold", `+ ${I.extraGoldGramsPerCtOver1} g`], ["Each centre ct over 1, labor", `+ ${money(I.extraLaborUsdPerCtOver1)}`], ["Prices round up to", money(I.roundingUsd)]])
      + kv("Lab engagement rings", [["Plain band", money(I.labBandUsd.plain)], [`Accents up to ${I.labBandSmallMaxCtw} ct`, money(I.labBandUsd.small)], [`Accents up to ${I.labBandBiggerMaxCtw} ct`, money(I.labBandUsd.bigger)], ["Larger accents", money(I.labBandUsd.biggest)], ["Centre, per ct", money(I.labEngagementUsdPerCt)]])
      + kv("Lab stones, pieces held under TraxNYC", [["Small stones, per ct", money(PR.LAB_MARKET.small)], ...Object.entries(PR.LAB_MARKET.center).sort((a, b) => a[0] - b[0]).map(([c, v]) => [`Centre, ${ct(+c)}`, money(v)]), ["Held while gold is at or under", money(I.heldUpToGoldUsd)]])
      + kv("Natural stones, pieces kept within 10%", [...Object.entries(PR.NATURAL_MARKET.small).map(([k, v]) => [`Small ${k === "white" ? "white diamonds" : (PR.GEMS[k] || {}).plural || k}, per ct`, money(v)]), ["In natural bracelets and bands", String(CATALOG.filter((p) => (PR.limitOf(p, "Natural") || {}).small).length)], ["Held while gold is at or under", money(I.heldUpToGoldUsd)]])
      + `<section><h2>Centre stone, by carat</h2><table><tr><th></th><th>Lab</th><th>Natural</th></tr>${Object.keys(PR.BENCHMARKS).map(Number).sort((a, b) => a - b).map((c) => `<tr><td>${c} ct</td><td>${money(PR.BENCHMARKS[c].Lab)}</td><td>${money(PR.BENCHMARKS[c].Natural)}</td></tr>`).join("")}<tr><td>Markup</td><td colspan="2">× ${I.centerDiamondAllowance}</td></tr></table></section>`
      + kv("Natural grades", [...f(PR.CLARITY.Natural), ...f(PR.COLOR.Natural)])
      + kv("Lab grades", [...f(PR.CLARITY.Lab), ...f(PR.COLOR.Lab)])
      + kv("Preset natural grades", Object.entries(PR.DIAMONDS).filter(([, d]) => d.origin === "Natural").map(([, d]) => [`${d.clarity}, ${d.color}`, `× ${d.mult}`]))
      + kv("Shape", Object.entries(PR.SHAPE_FACTORS).map(([k, v]) => [k, `× ${v}`]));
  }

  /* ----- Stone prices against the market: every stone figure the engine uses, read from docs/market-prices.js ----- */
  function tally() { // how our pieces stand against other shops, at the gold price and stone figures on screen
    const n = {}; CATALOG.forEach((p) => pricesOf(p).checks.forEach((g) => { const t = (n[g.name] = n[g.name] || { over: 0, high: 0, near: 0, low: 0, under: 0, none: 0 }); t[g.verdict || "none"] += 1; }));
    const bare = CATALOG.filter((p) => !p.inquire && !pricesOf(p).checks.length).length;
    $("#tally").innerHTML = `<table class="matrix"><thead><tr><th class="l">Our 14K prices against other shops${state.market ? ", with the suggested prices" : ", today"}</th>${Object.values(WORD).map((w) => `<th>${w}</th>`).join("")}<th>No match</th></tr></thead><tbody>${[["Lab", "Lab-grown pieces"], ["Natural", "Natural stones"], ["Gold", "Gold only"]].filter(([k]) => n[k]).map(([k, t]) => `<tr><td class="l">${t}</td>${[...Object.keys(WORD), "none"].map((v) => `<td>${n[k][v]}</td>`).join("")}</tr>`).join("")}</tbody></table><p class="note">“Above every shop” and “high side” are more than ${MK.HIGH * 100}% above the middle shop at any size the piece comes in, over all of the shops there or only some${state.market ? "" : ": since December 22, only the pieces that wait for our own cost"}. “In line” is from there down to ${MK.NEAR * 100}% below it. “Below every shop” is more than ${MK.NEAR * 100}% under the cheapest one at the size the page opens at, or near it, and “low side” that much under the middle one. ${bare} pieces had nothing close enough to compare; their stones are still checked below.</p>`;
  }
  const LIMIT_KINDS = ["Pendants", "Drop earrings", "Diamond wedding bands", "Diamond hoops", "Diamond huggies", "Engagement rings", "Bracelets and necklaces", "Cluster studs", "Cluster rings", "Fashion rings with a centre stone", "Plain gold", "Natural diamonds: bracelets and bands", "Solitaire studs", "Halo, three-stone and toi et moi studs", "Hidden-halo studs", "Natural gem rings and birthstones"];
  function limitKind(p, k) {
    const has = (re) => re.test(p.name);
    if (k === "Gold") return "Plain gold";
    if (k === "Natural") return p.carats ? "Natural gem rings and birthstones" : "Natural diamonds: bracelets and bands";
    if (p.type === "pendant") return "Pendants";
    if (p.cat === "earrings") return !p.carats ? (has(/Hugg/) ? "Diamond huggies" : has(/Hoops/) ? "Diamond hoops" : "Cluster studs") : has(/Hidden/) ? "Hidden-halo studs" : has(/Halo Studs|Toi et Moi|Three-Stone Studs/) ? "Halo, three-stone and toi et moi studs" : has(/Drop|Threader|Leverback|Charm/) ? "Drop earrings" : "Solitaire studs";
    return p.cat === "engagement" ? "Engagement rings" : p.type === "ring" ? (p.carats ? "Fashion rings with a centre stone" : "Cluster rings") : p.type === "band" ? "Diamond wedding bands" : "Bracelets and necklaces";
  }
  function limitTally() { // the pieces that were more than 10% above the middle shop, by kind: those that came down and those that wait
    const T = {}, mid = (a) => (a.length ? MK.middle(a) : null); let down = 0, waits = 0;
    CATALOG.forEach((p) => overWas(p).forEach((k) => {
      const t = (T[limitKind(p, k)] = T[limitKind(p, k)] || { n: 0, down: 0, waits: 0, a: [], b: [] }), L = limitOf(p, k), was = sizeGaps(p, k, "w").gaps, i = was.reduce((b, g, j) => (g != null && (b < 0 || g > was[b]) ? j : b), -1);
      t.n += 1; if (i >= 0) t.a.push(was[i]); // none where only a lower grade is sold elsewhere
      if (L && !L.ready) { t.waits += 1; waits += 1; } else { t.down += 1; down += 1; if (i >= 0) t.b.push(sizeGaps(p, k, "s").gaps[i]); }
    }));
    $("#limitTally").innerHTML = `<table class="matrix"><thead><tr><th class="l">More than ${MK.HIGH * 100}% above the middle shop before December 22, at any size</th><th>Pieces</th><th>Came down</th><th>Need our cost first</th><th>Above, before</th><th>Above, now</th></tr></thead><tbody>${LIMIT_KINDS.filter((k) => T[k]).map((k) => `<tr><td class="l">${k}</td><td>${T[k].n}</td><td>${T[k].down || "—"}</td><td>${T[k].waits || "—"}</td><td>${pct(mid(T[k].a))}</td><td>${T[k].b.length ? pct(mid(T[k].b)) : "—"}</td></tr>`).join("")}<tr class="gap"><td class="l"><b>All</b></td><td><b>${down + waits}</b></td><td><b>${down}</b></td><td><b>${waits}</b></td><td></td><td></td></tr></tbody></table><p class="note">“Above” is the middle piece of each kind, at the size where it is furthest above. A piece with both lab and natural stones counts once for each. Choose “Brought within 10%” or “Over 10%: needs our cost” under Price check to see them.</p>`;
  }
  function suggested() { // how the suggested prices fall against today's, at the gold price on screen
    const n = { open: { down: 0, up: 0, same: 0 }, all: { down: 0, up: 0, same: 0 } }, moved = { over: 0, under: 0, held: 0, trax: 0, traxLab: 0, just: 0, shop: 0 }, rings = { women: [], men: [] };
    const add = (t, a, b) => { t[b < a ? "down" : b > a ? "up" : "same"] += 1; };
    CATALOG.filter((p) => !p.inquire).forEach((p) => {
      const P = pricesOf(p), all = Object.entries(movesOf(p)), M = all.filter(([k]) => !P.trax.some((t) => t.name === k)).map(([, m]) => m); // M: the versions TraxNYC did not move
      add(n.open, P.today.price, P.sugg.price);
      P.rows.forEach((x) => add(n.all, x.t.price, x.s.price));
      if (M.some((m) => m.f && m.verdict === "over")) moved.over += 1;
      if (M.some((m) => m.f && m.verdict === "under")) moved.under += 1;
      if (M.some((m) => m.held)) moved.held += 1;
      if (P.trax.length) moved.trax += 1;
      if (P.trax.length && PR.heldOf(p)) moved.shop += 1;
      if (P.trax.some((t) => t.name === "Lab")) moved.traxLab += 1;
      if (all.some(([, m]) => m.f && m.verdict === "trax")) moved.just += 1;
      if (p.ringSize) (p.tags.includes("mens") ? rings.men : rings.women).push(atSize(p, P.sugg.price, usualSize(p)) / P.sugg.price - 1);
    });
    const mid = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
    const share = (d) => `${Math.round(d * 100)}%`;
    const sizesNote = `Ring sizes, the TraxNYC way (the shop charges them since December 20, on staging; at full sizes only since December 21): the ${rings.women.length} women’s rings and bands cost the listed price up to size 7½ (up to 5½ before December 26), the ${rings.men.length} men’s bands up to size 8½, and each full size above costs more. At the suggested prices a women’s size 8 costs ${share(mid(rings.women))} more than the listed price in the middle of them (from ${share(Math.min(...rings.women))} to ${share(Math.max(...rings.women))}); a men’s size 10, ${share(mid(rings.men))}. Open a ring to see every size.`;
    const row = (label, t) => `<tr><td class="l">${label}</td>${["down", "up", "same"].map((k) => `<td>${t[k].toLocaleString("en-US")}</td>`).join("")}</tr>`;
    $("#suggestTally").innerHTML = `<table class="matrix"><thead><tr><th class="l">Suggested against today</th><th>Lower</th><th>Higher</th><th>The same</th></tr></thead><tbody>${row("Opening prices", n.open)}${row("Every price", n.all)}</tbody></table><p class="note">The shop already charges the prices kept within 10% of the middle shop (the first box) ${SINCE}, so they count as “the same” here. Other lab-grown versions keep the formula, except the ${moved.traxLab} pieces where it costs as much as or more than TraxNYC’s same design: those take the suggested pricing, with their stones at market prices, and come in under TraxNYC${moved.trax > moved.traxLab ? `, as ${moved.trax - moved.traxLab === 1 ? "does 1 plain gold band" : `do ${moved.trax - moved.traxLab} plain gold bands`} against its plain band` : ""}. ${moved.just === moved.trax ? `All ${moved.trax}` : `${moved.just} of the ${moved.trax}`} sit just under TraxNYC’s price, the last $25 step below it${moved.just === moved.trax ? "" : "; the market prices bring the rest lower"}. The shop charges ${moved.shop === moved.trax ? "them" : `${moved.shop} of them`} ${SINCE}${PR.gold().usdPerOz <= I.heldUpToGoldUsd ? ", so those count as “the same” too" : `; with gold above ${money(I.heldUpToGoldUsd)} they rise with it, like every other piece`}. Choose “Brought under TraxNYC” under Price check to see them. Of the other natural and plain gold versions, ${moved.over} come down to a shop’s price and ${moved.under} go up to one.${moved.held ? ` ${moved.held} stay above or below every shop on purpose: the only shops to compare sell another grade, and the row says so.` : ""} The others change only by their stones, or not at all. Sort by “Biggest suggested cut” or “Biggest suggested rise” to go through them.</p><p class="note">${sizesNote}</p>`;
  }
  function market() {
    const day = new Date(`${MK.READ}T12:00:00`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    $("#readOn").textContent = day;
    const shared = [...sharers.values()].filter((s) => s.list.length > 1).sort((a, b) => b.list.length - a.list.length);
    $("#shared").innerHTML = `<details><summary>Which pieces share a comparison</summary><p>${Object.keys(MK.MATCH).length} of our pieces have a comparable piece of their own. The rest, and the tennis pieces, are compared with pieces of the same kind, so one comparison stands for several of ours. Open a piece to see its prices and links.</p><table class="matrix"><thead><tr><th class="l">Compared with</th><th class="l">Shops</th><th>Our pieces</th><th class="l">Item numbers</th></tr></thead><tbody>${shared.map(({ K, list }) => `<tr><td class="l">${K.what === "comparable piece" ? link(K.offers[0].at[0][2], "one comparable piece") : esc(K.what)}</td><td class="l">${esc([...new Set(K.offers.map((o) => o.shop))].join(", "))}</td><td>${list.length}</td><td class="l">${skuRuns(list)}</td></tr>`).join("")}</tbody></table></details>`;
    const head = (first) => `<thead><tr><th class="l">${first}</th><th>We use</th><th>Market, middle</th><th>Range</th><th>Ours is</th><th>Suggested</th><th class="l">See for yourself</th></tr></thead>`;
    const card = (T) => `<section class="card"><h3>${esc(T.title)}</h3><p>${esc(T.basis)}. How sure: ${esc(T.sure)}.<br>${esc(T.note)}</p><table class="matrix">${head("Carat")}<tbody>${T.rows.map(([c, low, mid, high, set, ...links]) => {
      const ours = T.ours(c);
      return `<tr><td class="l">${ct(c)}</td><td>${money(ours)}</td><td>${mid ? money(mid) : "—"}</td><td>${low && high ? `${money(low)} – ${money(high)}` : "—"}</td>${mid ? gapCell(ours / mid - 1) : "<td>—</td>"}<td${set ? "" : ' class="same"'}>${set ? `<b>${money(set)}</b>` : "keep"}</td><td class="p">${links.length ? pages(links) : mid ? "worked out from the sizes beside it" : "none found for sale"}</td></tr>`;
    }).join("")}</tbody></table></section>`;
    const of = (test) => Object.entries(MK.STONES).filter(([k, T]) => !T.same && test(k)).map(([, T]) => card(T)).join("");
    $("#stones").innerHTML = `<h2>White diamonds</h2><div class="cards">${of((k) => /^white/.test(k))}</div>
      <h2>Yellow diamonds</h2><div class="cards">${of((k) => /^fancy-yellow/.test(k))}</div>
      <h2>Natural colored stones</h2><div class="cards">${of((k) => !/^(white|fancy-yellow)/.test(k) && /Natural$/.test(k))}</div>
      <h2>Lab-created colored stones</h2><div class="cards">${of((k) => !/^(white|fancy-yellow)/.test(k) && /Lab$/.test(k))}</div>
      <h2>Small stones, grades and shapes</h2><div class="cards">
      <section class="card wide"><h3>Small stones, per carat of total weight</h3><p>The stones in halos, pavé, bands and tennis bracelets. Before our ${Math.round((I.accentRetailFactor - 1) * 100)}% markup on them.</p><table class="matrix">${head("Stones")}<tbody>${Object.entries(MK.SMALL).map(([k, s]) => { const [key, o] = k.split("|"), ours = MK.smallOurs(key === "gem" ? "sapphire" : key, o); return `<tr><td class="l">${esc(s.title)}</td><td>${money(ours)}</td><td>${s.mid ? money(s.mid) : "none found"}</td><td>${s.low ? `${money(s.low)} – ${money(s.high)}` : "—"}</td>${s.mid ? gapCell(ours / s.mid - 1) : "<td>—</td>"}<td${s.set ? "" : ' class="same"'}>${s.set ? `<b>${money(s.set)}</b>` : "keep"}</td><td class="p">${pages(s.pages)}${s.pages.length ? "<br>" : ""}<small>${esc(s.note)} ${esc(s.sure)}.</small></td></tr>`; }).join("")}</tbody></table></section>
      <section class="card"><h3>Grades and shapes</h3><p>How much a grade or a shape moves the price of a stone; 1 is VS2–SI1, G–H, round. ${pages(MK.GRADE_PAGES).replace(/<br>/g, " · ")}</p><table class="matrix"><thead><tr><th class="l">Grade or shape</th><th>We use</th><th>Market</th><th>Suggested</th></tr></thead><tbody>${MK.GRADES.map(([what, ours, low, high, set]) => `<tr><td class="l">${esc(what)}</td><td>× ${ours}</td><td>× ${low} – ${high}</td><td${set ? "" : ' class="same"'}>${set ? `<b>× ${set}</b>` : "keep"}</td></tr>`).join("")}</tbody></table></section></div>
      <p class="note">A shop marked * was read from a search result and its own page was not opened. Prices are for 14K, before tax, on ${day}; sale prices come and go.</p>`;
  }

  /* ----- Spreadsheet copies of what is on screen ----- */
  const cell = (v) => { const s = v == null ? "" : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const save = (name, rows) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const checkCells = (g) => {
    if (!g) return ["", "", "", "", "", "", ""];
    const on = g.rows.filter((r) => r.diff != null && !r.extra && !r.K.loose), all = on.length ? on : g.rows.slice(0, 1);
    return [WORD[g.verdict] || (g.other ? "Only a lower grade to compare" : "No matching size"), [...new Set(all.map((r) => sizeOf(r, r.x) + (/theirs has/.test(r.how) ? ` (theirs ${sizeOf(r, r.at)})` : "")))].join(" | "), Math.round(Math.min(...all.map((r) => r.theirs))), Math.round(Math.max(...all.map((r) => r.theirs))), [...new Set(all.map((r) => Math.round(r.ours)))].join(" | "), g.diff == null ? "" : Math.round(g.diff * 100), all.map((r) => `${r.o.shop}: ${r.page}`).join(" | ")];
  };
  $("#csvPieces").addEventListener("click", () => save("wolfs-pricing-pieces", [["SKU", "Name", "Department", "Type", "Gold grams (14K)", "Width mm", "Sizes", "Shape", "Other shapes", "Choice of band", "Gem", "Carats", "Accent carats", "Labor", "Lab clarity", "Lab color", "Natural clarity", "Natural color", "Rule today", "Opening price", "Lab from", "Lab to", "Natural from", "Natural to", "Gold only from", "Gold only to",
    "Opening price today", "Opening price by the formula", "Opening price with suggested stones", "Suggested opening price", "Suggested change %", "Why", "Suggested lab from", "Suggested lab to", "Suggested natural from", "Suggested natural to", "Suggested gold only from", "Suggested gold only to", "Today at ring size 7", "Today at ring size 10", "Suggested at ring size 7", "Suggested at ring size 10", ...["Lab or gold", "Natural"].flatMap((g) => ["price check", "compared at", "shops from", "shops to", "ours there", "against the middle %", "links"].map((c) => `${g}: ${c}`)), "Stone price links"]]
    .concat(shown.map((p) => {
      const P = pricesOf(p), g = (o, k) => { // the grades the page lists: clarity on centre stones; colour on every diamond piece since 2026-12-26 (none on a set price)
        if (!originsOf(p).includes(o)) return ""; const { C, K } = gradesOf(p, o), d = PR.DIAMONDS[defaultFor(p, o)];
        if (k === "C") return p.carats ? C.join(" | ") : d.clarity; return p.carats || (K.length > 1 && !p.price) ? K.join(" | ") : d.color;
      }, r = (x) => (x ? [x.from, x.to] : ["", ""]);
      return [p.sku, p.name, CAT_TITLE[catOf(p)] || p.cat, p.type, p.goldG || "", p.widthMm, p.sizes ? Object.keys(p.sizes.options).join(" | ") : "", p.shape, otherShapes(p).join(" | "), bandChoice(p), gemName(p), (p.carats || []).join(" | "), p.accentCtw, p.labor, g("Lab", "C"), g("Lab", "K"), g("Natural", "C"), g("Natural", "K"), ruleOf(p), P.first ? P.first.price : "", ...r(P.lab), ...r(P.natural), ...r(P.gold),
        P.today ? P.today.price : "", P.before ? P.before.price : "", p.inquire ? "" : MK.quote(p, PR.opening(p)).price, p.inquire ? "" : P.sugg.price, p.inquire ? "" : Math.round(changeOf(p) * 100), p.inquire ? "" : whyOf(p).map((w) => w.text).join(" | "), ...r(P.sLab), ...r(P.sNatural), ...r(P.sGold), ...[7, 10].map((r) => (p.ringSize && !p.inquire ? atSize(p, P.today.price, r) : "")), ...[7, 10].map((r) => (p.ringSize && !p.inquire ? atSize(p, P.sugg.price, r) : "")), ...checkCells(P.checks.find((x) => x.name !== "Natural")), ...checkCells(P.checks.find((x) => x.name === "Natural")), stoneLinks(p).map((s) => `${s.text}: ${s.url}`).join(" | ")];
    }))));
  const both = (p, x) => [x.t.price, PR.formula(p, choice(x.karat, x.size, x.stone, x.carat)).price, MK.quote(p, choice(x.karat, x.size, x.stone, x.carat)).price, x.s.price, ...[x.t.price, x.s.price].flatMap((v) => [7, 10].map((r) => (p.ringSize ? atSize(p, v, r) : "")))]; // today, by the formula, the stones alone, suggested, then today and suggested at ring sizes
  $("#csvAll").addEventListener("click", () => save("wolfs-pricing-every-price", [["SKU", "Name", "Department", "Type", "Shape", "Gem", "Purity", "Size", "Stones", "Clarity", "Color", "Carat", "Gold grams", "Gold part", "Labor or band part", "Accent part", "Centre part", "Share of the parts", "Price", "Price today", "Price by the formula", "Price with suggested stones", "Suggested price", "Today at ring size 7", "Today at ring size 10", "Suggested at ring size 7", "Suggested at ring size 10"]]
    .concat(shown.flatMap((p) => pricesOf(p).rows.map((x) => [p.sku, p.name, CAT_TITLE[catOf(p)] || p.cat, p.type, p.shape, gemName(p), x.karat, x.size, x.stone ? x.stone.origin : "", x.q.clarity, x.q.color, x.carat, x.q.goldG, Math.round(x.q.goldUsd), Math.round(x.q.laborUsd), Math.round(x.q.accentUsd), Math.round(x.q.centerUsd), Math.round((x.q.move ? x.q.move.f : x.q.part) * (x.q.limit || 1) * 1000) / 1000, x.q.price, ...both(p, x)])))));

  $("#gold").value = Math.round(PR.gold().usdPerOz);
  const bar = document.querySelector("header");
  const fit = () => document.documentElement.style.setProperty("--bar", `${bar.offsetHeight}px`);
  new ResizeObserver(fit).observe(bar);
  // A link can open the sheet on one price check, e.g. ?check=trax for the pieces brought under TraxNYC (2026-12-21) or ?check=limit for those brought within 10% of the middle shop (2026-12-22)
  const asked = new URLSearchParams(location.search).get("check");
  if (asked && [...$("#check").options].some((o) => o.value === asked)) { state.check = asked; $("#check").value = asked; }
  if (asked === "limit" || asked === "waits") $("#limitBox").open = true; // with its summary by kind of piece
  inputs(); market(); tally(); limitTally(); suggested(); render(); fit();
})();
