/* Product detail page (product?id=…)
   Prices are computed live by js/pricing.js from the chosen gold purity, size,
   diamond selection and center carat, at the day's gold price; since 2026-12-20 the
   ring size too (each full size from 8, or 9 on men's bands, adds a little; js/pricing.js ringSizeUsd; 6 before 2026-12-26).
   Every ring opens on size 7 (2026-12-26, the owners); "Not sure yet" stays a choice. */
window.JW.pages.product = function (kept = {}) { // kept: what a shape switch carries over (the picture on screen, the ring size, the engraving)
  const { $, $$, esc, money, grams, monthly, getProduct, imagesFor, small, full, placeholder, productCard, CATS, catOf, shopUrl, Bag, toast } = window.JW;
  const S = window.SITE;
  const F = S.financing;
  const FIN_ON = JW.financingOn; // no financing until Affirm approves (js/config.js financing.offered)
  const PR = window.JW_PRICE;
  const p = getProduct(JW.routeId());
  // On the live hosts the address bar shows the piece's own address, p/<id> (2026-12-12), whatever link brought the
  // visitor here, so an address copied from the bar previews with the piece's photo when pasted. Options stay in the query.
  if (p && (!p.hidden || p.variantOf) && JW.liveHost && !/\/p\/[^/]+$/.test(location.pathname)) { // a hidden piece has no p/ page to reload
    const q = new URLSearchParams(location.search); q.delete("id"); q.delete("shape"); q.delete("band");
    history.replaceState(history.state, "", new URL(JW.productUrl(p.id, q.toString()), document.baseURI).href);
  }
  // A shape switch re-runs this page in place: drop the previous run's listeners first
  if (window.__pdpUnsub) { window.__pdpUnsub(); window.__pdpUnsub = null; }
  const oldRoot = $("#pdp");
  if (oldRoot.__bound) oldRoot.replaceWith(oldRoot.cloneNode(false));
  const root = $("#pdp");
  root.__bound = true;

  if (!p) {
    root.style.display = "block";
    root.innerHTML = `<div class="empty" style="margin:40px 0"><h3>That piece was not found.</h3><p>It may no longer be available. We can make a similar piece to order.</p><p style="margin-top:22px"><a class="btn" href="shop?cat=all">Shop all jewelry</a></p></div>`;
    $("#relatedSection").remove();
    return;
  }

  const cat = CATS[catOf(p)];
  const isWatch = p.type === "watch"; // 2026-12-03: a watch has a fixed price and no gold, diamond or size choices
  const WT = S.watches || {};
  const params = window.JW.route.params;
  if (!window.JW.route.share || window.__pdpRan || p.variantOf) document.title = `${p.name} | ${S.brand}`; // a share page (p/<id>) was written with its own title, which names the kind of piece too (2026-12-14)
  window.__pdpRan = true; // from here on the page re-runs in place (another shape, Back, Forward)
  $("#crumbs").innerHTML = `<a href="./">Home</a><span>/</span><a href="${shopUrl(catOf(p))}">${esc(cat.title)}</a><span>/</span>${esc(p.name)}`;

  /* ----- The chosen configuration (a link can preset it: ?karat=18K&dia=Natural%20Select&ct=2) ----- */
  const choice = PR.opening(p); // the cheapest configuration, the card's "from" price (2026-12-26); necklaces and bracelets at their shortest length (2026-12-21)
  if (PR.KARATS.includes(params.get("karat"))) choice.karat = params.get("karat");
  if (p.diamonds.includes(params.get("dia"))) choice.diamond = params.get("dia");
  if (choice.diamond) {
    const d0 = PR.DIAMONDS[choice.diamond];
    const T = PR.grades(p, d0.origin); // the piece's own tables: diamond grades, or a coloured stone's single grade, or a fancy yellow's intensities (2026-12-07)
    choice.clarity = T.C[params.get("cl")] ? params.get("cl") : T.C[d0.clarity] ? d0.clarity : PR.firstGrade(T.C);
    choice.color = T.K[params.get("co")] ? params.get("co") : T.K[d0.color] ? d0.color : PR.firstGrade(T.K);
  }
  if (p.carats && p.carats.includes(+params.get("ct"))) choice.carat = +params.get("ct");
  if (p.sizes && p.sizes.options[params.get("size")] != null) choice.size = params.get("size");
  const DEFAULT_RING = 7; // the size every ring opens on (2026-12-26, the owners); a shape switch keeps the size chosen, "Not sure yet" included
  if (p.ringSize) choice.ring = /^\d/.test(kept.ring || "") ? Number(kept.ring) : kept.ring ? undefined : DEFAULT_RING; // ring sizes are priced (2026-12-20): see js/pricing.js ringSizeUsd
  let color = ["Yellow", "White", "Rose"].includes(params.get("color")) ? params.get("color") : "Yellow";
  let imgs = imagesFor(p.id, color);

  const ringSizes = [];
  for (let r = 4; r <= 13; r += 0.5) ringSizes.push(r);
  const ringText = (r) => (r % 1 ? `${Math.floor(r)}½` : String(r)); // 6.5 → 6½
  const DIA = PR.DIAMONDS;
  /* Diamonds are chosen in two steps: origin (lab grown or natural), then clarity; each pair maps to one of the owners' selections */
  const ORIGIN_LABEL = { Lab: "Lab grown", Natural: "Natural" };
  /* Coloured stones and fancy yellow diamonds (2026-12-07): the piece's gem names its featured stone; a coloured stone is
     "lab created" rather than "lab grown", has one clarity and colour grade (so those lists are not shown), and gets a gem
     laboratory report rather than a diamond report. */
  const G = PR.gemOf(p);
  const isGem = !!G && !G.diamond;
  const originLabel = (o) => (isGem && o === "Lab" ? "Lab created" : ORIGIN_LABEL[o]);
  const gemShare = PR.gemShare(p);
  const stoneWord = G ? G.label.toLowerCase() : "diamond";            // "blue sapphire", "fancy yellow diamond", "diamond"
  const stonesWord = G ? G.plural : "diamonds";                        // "blue sapphires", "diamonds"
  const accentsWord = G && !p.carats ? (gemShare >= 1 ? stonesWord : gemShare > 0 ? `${stonesWord} and diamonds` : "diamonds") : "diamonds";
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const ofOrigin = (o) => p.diamonds.filter((n) => DIA[n].origin === o);
  const defaultFor = (o) => ofOrigin(o).find((n) => /Select$/.test(n)) || ofOrigin(o)[0];
  const { SHAPE_ICON } = window.JW;
  /* The shapes this piece comes in (js/pricing.js shapesOf, 2026-12-17): the same design with another stone, so the band never
     changes. The row used to open the nearest design in that shape, which swapped the ring and could not find its way back. */
  const sisters = PR.shapesOf(p);
  const bands = PR.bandsOf(p); // the ring with its plain band and, for some, the same ring with a pavé one (2026-12-17)
  const versions = [...new Set(sisters.flatMap((x) => [x, ...PR.bandsOf(x)]))];
  const asChosen = () => `karat=${choice.karat}&dia=${encodeURIComponent(choice.diamond)}&cl=${encodeURIComponent(choice.clarity)}&co=${encodeURIComponent(choice.color)}&ct=${choice.carat}&color=${color}`;
  let engraving = kept.engraving || "";

  /* The choices are dropdowns, two across (2026-12-17, to save space; they were rows of tiles). The closed control shows
     the bare choice; the open list adds what each one means. One choice alone is printed, not offered as a list.
     options: [value, label, note] */
  const pick = (group, label, value, options) => {
    const face = (options.find(([v]) => String(v) === String(value)) || options[0])[1];
    return `<div class="opt" data-group="${group}">${options.length > 1
      ? `<label class="opt-label" for="opt-${group}">${esc(label)}</label><div class="pick"><span class="select" aria-hidden="true">${esc(face)}</span><select id="opt-${group}" data-pick="${group}">${options.map(([v, t, note]) => `<option value="${esc(String(v))}"${String(v) === String(value) ? " selected" : ""}>${esc(note ? `${t}: ${note.charAt(0).toLowerCase() + note.slice(1)}` : t)}</option>`).join("")}</select></div>`
      : `<div class="opt-label">${esc(label)}</div><div class="pick pick--one"><span class="select">${esc(face)}</span></div>`}</div>`;
  };
  /* Lengths (2026-12-21, the owners, as with ring sizes): the list says what a longer length adds to the shortest one, for the
     piece as chosen ("18 in: $25 more"), only where the price steps up; the box shows the bare length. */
  function lengthChoices() {
    const at = (sz) => PR.quote(p, Object.assign({}, choice, { size: sz })).price;
    const sizes = Object.keys(p.sizes.options), first = at(sizes[0]);
    let before = first;
    return sizes.map((sz) => {
      const price = at(sz), up = first != null && price != null && price > before;
      if (price != null) before = price;
      return [sz, sz, up ? `${money(price - first)} more` : ""];
    });
  }
  function pickersHTML() {
    const groups = [];
    if (isWatch) return "";
    groups.push(`<div class="opt" data-group="color"><h3>Gold color <span>${esc(color)}</span></h3><div class="swatches">${["Yellow", "White", "Rose"].map((c) => `<button type="button" id="opt-color-${c.toLowerCase()}" class="swatch-btn swatch-btn--${c.toLowerCase()}${c === color ? " on" : ""}" data-opt="color" data-value="${c}" aria-label="${c} gold" aria-pressed="${c === color}"></button>`).join("")}</div></div>`);
    // the purity as a row of small tiles beside the colours (2026-12-28, the user; a dropdown before), the chosen one's note in the label
    const KNOTE = { "10K": "Most durable", "14K": "Most popular", "18K": "Richest color" };
    groups.push(`<div class="opt" data-group="karat"><h3 id="opt-karat-label">Gold purity <span>${esc(KNOTE[choice.karat] || "")}</span></h3><div class="tiles" role="group" aria-labelledby="opt-karat-label">${PR.KARATS.map((k) => `<button type="button" id="opt-karat-${k.toLowerCase()}" class="tile${k === choice.karat ? " on" : ""}" data-opt="karat" data-value="${k}" aria-pressed="${k === choice.karat}" title="${KNOTE[k]}">${k}</button>`).join("")}</div></div>`);
    if (p.carats) {
      groups.push(sisters.length === 1 ? pick("shape", "Shape", p.shape, [[p.shape, p.shape]]) : `<div class="opt opt--wide" data-group="shape"><h3>Shape <span>${esc(p.shape)}</span></h3><div class="shapes-row">${sisters.map((x) => {
        const on = x === p;
        return `<a class="shape-tile${on ? " on" : ""}" href="${on ? "#" : JW.productUrl(x.id, asChosen())}" title="${esc(x.name)}" aria-current="${on}"><svg viewBox="0 0 32 32" aria-hidden="true">${SHAPE_ICON[x.shape]}</svg><span>${x.shape}</span></a>`;
      }).join("")}</div><p class="opt-note">The setting stays the same; only the stone changes.</p></div>`);
    }
    if (bands.length > 1) {
      const origin = DIA[choice.diamond].origin, more = PR.onInquiry(p, origin) ? "" : `, $${PR.INPUTS.paveBandUsd[origin]} more`;
      groups.push(pick("band", "Band", p.paveOf ? "pave" : "plain", [["plain", "Plain", "Polished gold"], ["pave", "Pavé", `Small diamonds along the band${p.paveOf ? "" : more}`]]));
    }
    if (p.diamonds.length) {
      const d = DIA[choice.diamond];
      const origins = ["Lab", "Natural"].filter((o) => ofOrigin(o).length);
      // the two names alone, no description (2026-12-17, the owners); the price says "Inquire for pricing" when natural stones are quoted, and the certification row in Details says what comes with a natural stone
      groups.push(pick("origin", isGem ? (stonesWord.length > 20 ? "Gemstones" : cap(stonesWord)) : "Diamonds", d.origin, origins.map((o) => [o, originLabel(o)])));
      // center stones: clarity and color chosen separately; a coloured stone has one grade of each, so no list; a fancy yellow
      // chooses an intensity instead of a colour grade (2026-12-07). Since 2026-12-26 (the owners) the color list is on every piece
      // with diamonds: on one without a centre stone it is the color of the small stones and prices them (js/pricing.js quote, smallF);
      // a piece with a set price keeps its one grade. Clarity stays a centre-stone choice.
      const { C, K } = PR.grades(p, d.origin);
      if (p.carats && Object.keys(C).length > 1) groups.push(pick("clarity", "Clarity", choice.clarity, Object.keys(C).filter((g) => !C[g].hidden || g === choice.clarity).map((g) => [g, g, C[g].note])));
      if (Object.keys(K).length > 1 && (p.carats || !p.price)) groups.push(pick("dcolor", G && G.color ? "Yellow intensity" : "Diamond color", choice.color, Object.keys(K).map((g) => [g, g, K[g].note])));
    }
    if (p.carats) groups.push(pick("carat", p.type === "pendant" ? (isGem ? "Stone carat" : "Diamond carat") : p.type === "earrings" ? "Total carat" : "Center carat", choice.carat, p.carats.map((c) => [c, `${c} ct`, p.type === "earrings" ? `two stones of ${c / 2} ct` : ""])));
    if (p.sizes) groups.push(pick("size", p.sizes.label, choice.size, lengthChoices()));
    if (p.ringSize) { // opens on the size chosen, size 7 on a fresh page (2026-12-26); no empty "Select" line any more
      const on = (v) => (String(v) === String(choice.ring != null ? choice.ring : kept.ring || "") ? " selected" : "");
      groups.push(`<div class="opt" data-group="ringsize"><label class="opt-label" for="optSize">Ring size</label><div class="pick"><span class="select" id="optSizeFace" aria-hidden="true">${choice.ring != null ? ringText(choice.ring) : "Not sure yet"}</span><select id="optSize">${ringSizes.map((r) => `<option value="${r}"${on(r)}>${ringText(r)}</option>`).join("")}<option value="Size to be confirmed"${on("Size to be confirmed")}>Not sure yet</option></select></div><p class="opt-note"><a class="text-link size-guide" href="diamond-education#sizing">Find your ring size</a></p></div>`);
    }
    groups.push(`<div class="opt opt--wide opt--engrave" data-group="engrave"><button type="button" class="engrave-toggle" id="engraveToggle" aria-expanded="${engraving ? "true" : "false"}"><span>+</span> Add engraving <small>complimentary</small></button><div class="engrave-field"${engraving ? "" : " hidden"}><label class="sr-only" for="engraving">Engraving text</label><input type="text" id="engraving" maxlength="24" placeholder="Up to 24 characters" aria-describedby="engravingNote" value="${esc(engraving)}"><small class="field-note" id="engravingNote">Inside the band, in our script. Shown on your request before we engrave.</small></div></div>`);
    return groups.join("");
  }


  // The photo keeps one size whichever shape is shown: a design with several photos keeps its strip of small ones even for a
  // shape that has a single photo. A shape not photographed yet borrows the design's photos and shows its loose stone over them.
  const strip = versions.some((x) => imagesFor(x.id, "Yellow").length > 1) || imgs.length > 1;
  const base = p.variantOf ? getProduct(p.variantOf) : p;
  const seen = JW.pictured(p), otherStone = imgs.length > 0 && seen.shape !== p.shape, otherBand = imgs.length > 0 && !!p.paveOf && !seen.paveOf; // what the photo does not show yet
  const a = (word) => `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`;
  const photoNote = !otherStone && !otherBand ? "" : `<div class="stage-stone">${otherStone ? `<img src="${(window.STOCK || {})[`shape-${p.shape.toLowerCase()}`] || ""}" alt="${esc(p.shape)} cut diamond">` : ""}<p><b>${otherStone ? `Your stone: ${esc(p.shape.toLowerCase())}` : "Your band: pavé"}</b><span>The ${p.type} is pictured with ${[otherStone && `${a(seen.shape.toLowerCase())} stone`, otherBand && "a plain band"].filter(Boolean).join(" and ")}.</span></p></div>`;

  root.innerHTML = `
    <div class="gallery">
      <div class="thumbs" id="thumbs">${strip ? imgs.map((src, i) => `<button class="${i ? "" : "is-active"}" data-i="${i}" aria-label="View image ${i + 1}"><img src="${small(src)}" alt=""></button>`).join("") : ""}</div>
      <div class="stage" id="stage">${imgs.length ? `<img src="${small(imgs[0])}" alt="${esc(p.name)}">` : placeholder(p.type) + `<div class="stage-note">Photography in production</div>`}${photoNote}</div>
    </div>

    <div class="pdp-info">
      ${isWatch ? `<div class="pdp-cat"><a href="${shopUrl(catOf(p))}">${esc(cat.title)}</a><span>/</span><a href="${shopUrl("watches", p.tags[1])}">${esc(p.brand)}</a></div>` : ""}
      <h1>${esc(p.name)}</h1>${isWatch ? `<div class="pdp-ref">Reference ${esc(p.ref)} · ${p.gender === "Men" ? "Men's" : "Women's"}</div>` : ""}
      <div class="pdp-price" aria-live="polite" aria-atomic="true"><span id="price"></span></div>
      <div class="pdp-fin"><span id="fin"></span> <a class="text-link" href="financing">Details</a></div>
      <p class="pdp-blurb">${esc(p.blurb)}</p>

      ${isWatch ? `<div class="keyspecs" id="keyspecs"></div>` : ""}

      <div class="options options--pickers" id="pickers">${pickersHTML()}</div>
      <p class="pdp-gold" id="goldLine"></p>
      <p class="pdp-gold" id="gemNote" hidden>Natural gemstone colors may vary.</p>
      <div class="pdp-actions">${isWatch
        ? `<a class="btn btn--gold btn--block" href="#" id="inquireBtn">Inquire for pricing</a>
        <a class="btn btn--block" href="visit#appointment">See it in the showroom</a>`
        : `<button class="btn btn--gold btn--block" id="addToBag">Add to cart</button>
        <button class="btn btn--block" id="morePay">More payment options</button>
        <a class="btn btn--gold btn--block" href="#" id="inquireBtn" hidden>Request a quote</a>
        <a class="btn btn--block" href="visit#appointment" id="seeBtn" hidden>See it in the showroom</a>`}
      </div>

      <p class="pdp-links">${isWatch ? "" : `<a class="text-link" href="custom-design?piece=${p.id}">Customize this piece</a><span>·</span>`}<a class="text-link" href="visit#appointment">Book an appointment</a><span>·</span><a class="text-link" href="#" id="inquire">Ask about availability</a><span>·</span><a class="text-link" href="#" id="share">Share</a></p>

      <ul class="pdp-assure">
        ${isWatch
          ? (WT.assure || []).map((t) => `<li>${esc(t)}</li>`).join("")
          : `<li>Made to order in our workshop. Final weight, dimensions and fit are confirmed before we start.</li>
        <li>${p.diamonds.length ? (isGem ? "Coloured stones are matched by eye to the colour described; natural stones come with a gem laboratory report on request." : `<span id="gradeNote"></span>`) : "Solid gold throughout; white gold is rhodium finished."}</li>`}
        <li>Questions? Call <a class="text-link" href="tel:${esc(S.contact.phone.replace(/[^\d+]/g, ""))}">${esc(S.contact.phone)}</a></li>
      </ul>

    </div>

    <div class="specs pdp-specs">
        <details class="acc">
          <summary>Details</summary>
          <div class="acc-body acc-body--specs">
            <p>${esc(p.desc)}</p>
            <table class="spec-table"><tbody id="specRows"></tbody></table>
            <p class="fine" style="margin-top:14px">${esc(isWatch ? WT.imageNote || "" : S.imageNote)}</p>
          </div>
        </details>
        ${FIN_ON ? `<details class="acc">
          <summary>Financing</summary>
          <div class="acc-body">
            <p>This piece can be financed through ${esc(F.provider)}. Example plans for the configuration shown:</p>
            <table class="spec-table"><tbody id="finRows"></tbody></table>
            <p class="fine" style="margin-top:12px">*${esc(F.disclosure)}</p>
          </div>
        </details>` : ""}
        ${isWatch
          ? `<details class="acc">
          <summary>Condition and accessories</summary>
          <div class="acc-body"><p>${esc(WT.condition || "")}</p></div>
        </details>
        <details class="acc">
          <summary>Sizing and service</summary>
          <div class="acc-body"><p>${esc(WT.service || "")}</p></div>
        </details>`
          : `<details class="acc">
          <summary>Sizing and changes</summary>
          <div class="acc-body"><p>${p.ringSize ? `The price shown is for ring sizes up to ${PR.ringSizeFrom(p)}½; each full size above takes more gold and adds a little, shown as soon as you choose it. ` : ""}Other lengths, widths, gold colors or stone qualities are made to order. ${p.carats ? "Center stones between the listed carat weights are quoted on request. " : ""}Changes can affect the gold weight, diamond weight and price; we confirm all three in writing first.</p><p><a class="text-link" href="custom-design?piece=${p.id}">Ask about changes</a></p></div>
        </details>
        <details class="acc">
          <summary>Care and service</summary>
          <div class="acc-body"><p>Bring your piece in for cleaning and a check of the settings. Sizing, polishing and repairs are done in our shop.</p></div>
        </details>`}
    </div>`;

  /* ----- Recompute everything that depends on the configuration or the gold price ----- */
  let q;
  function update() {
    q = PR.quote(p, choice);
    paintSizes();
    // a watch (2026-12-06): no figure anywhere; the shop quotes the exact piece in stock on inquiry
    $("#price").textContent = q.inquire ? "Inquire for pricing" : money(q.price);
    $(".pdp-fin").hidden = !!q.inquire || !FIN_ON;
    if (!q.inquire && FIN_ON) $("#fin").textContent = `or from ${money(Math.ceil(monthly(q.price)))}/mo* with financing.`;
    // 2026-12-12: the item number is internal; it appears only in the Details table (Item number row), not under the title
    const ask = !!q.inquire || !!q.over; // no figure (natural stones on the live site, 2026-12-11), or a figure over $10,000 (2026-12-26, the owners): a request in place of the cart
    if (!isWatch) {
      $("#addToBag").hidden = ask; $("#morePay").hidden = ask;
      $("#inquireBtn").hidden = !ask; $("#inquireBtn").textContent = q.over ? "Inquire to purchase" : "Request a quote"; $("#seeBtn").hidden = !ask;
    }
    if (FIN_ON) $("#finRows").innerHTML = q.inquire ? `<tr><th scope="row">${isWatch ? "Watches" : "This piece"}</th><td>Priced on inquiry; financing is arranged once the piece is quoted</td></tr>` : F.plans.map((pl) => `<tr><th scope="row">${esc(pl.label)}</th><td>about ${money(Math.ceil(monthly(q.price, pl.months)))}/mo* · ${esc(pl.note)}</td></tr>`).join("");
    if (isWatch) {
      // a watch: the house's figures, a fixed price
      $("#goldLine").textContent = WT.priceNote || "";
      const WICONS = ['<svg viewBox="0 0 32 32"><path d="M11 9l1-6h8l1 6M11 23l1 6h8l1-6"/><circle cx="16" cy="16" r="8"/><path d="M16 12v4l3 2"/></svg>', '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="3"/><path d="M16 6v3M16 23v3M6 16h3M23 16h3M9 9l2 2M21 21l2 2M23 9l-2 2M9 23l2-2"/></svg>', '<svg viewBox="0 0 32 32"><path d="M16 5c-4 6-8 10-8 15a8 8 0 0 0 16 0c0-5-4-9-8-15z"/></svg>'];
      const key = [[`${p.caseMm} mm`, p.material.replace(/^Stainless steel$/, "Steel")], [p.movement.split(",")[0], "Movement"], [`${p.waterM} m`, "Water resistance"]];
      $("#keyspecs").innerHTML = key.map(([v, l], i) => `<div>${WICONS[i]}<b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");
      const rows = [["House", p.brand], ["Model", p.model], ["Reference", p.ref, true], ["For", p.gender === "Men" ? "Men" : "Women"], ["Case", `${p.caseMm} mm, ${/^\d/.test(p.material) ? p.material : p.material.charAt(0).toLowerCase() + p.material.slice(1)}`, true], ["Dial", p.dial], ["Bezel", p.bezel], ["Movement", p.movement], ["Bracelet / strap", p.bracelet], ["Water resistance", `${p.waterM} m`], ["Item number", q.sku], ["Price basis", WT.priceBasis || "Fixed price for the piece described; confirmed with the piece in stock"]];
      $("#specRows").innerHTML = rows.map(([k, v, hl]) => `<tr${hl ? ' class="hl"' : ""}><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
      return;
    }
    const metal = `${q.karat} ${color} Gold`;
    $("#goldLine").textContent = q.inquire ? "Natural stones are priced for the exact stones we source for you. Request a quote and a jeweler will answer within one business day." : q.over ? `${PR.goldLine()}. Pieces over ${money(PR.INPUTS.inquireOverUsd)} are sold by inquiry: write or call and a jeweler confirms the stones, the sizing and the timing with you.` : q.fixed ? "A set price for this piece; gold purity and length do not change it." : `${PR.goldLine()}. Prices follow the gold market and are confirmed when you order.`;


    const dia = q.diamond ? DIA[q.diamond] : null;
    $("#gemNote").hidden = !(isGem && dia && dia.origin === "Natural"); // 2026-12-26 (the owners): natural gemstone colours vary
    const graded = dia ? (dia.origin === "Natural" ? " (GIA graded)" : " (IGI graded)") : ""; // 2026-12-26 (the owners): a lab-grown diamond comes with an IGI report, a natural one with GIA (the lab report was left unsaid 12-17 to 12-26)
    if ($("#gradeNote")) $("#gradeNote").textContent = p.carats && !isGem ? "Diamond grades are targets; you receive the report for the stone actually set." : "Diamond grades are targets for the stones we set.";
    const rows = [["Metal", metal], ["Gold weight (est.)", grams(q.goldG), true], ["Width", `${p.widthMm} mm`]];
    if (p.carats) {
      // a pair of earrings (2026-12-06): the carat choice is the pair's total, two matched stones of half that weight
      if (p.type === "earrings") rows.push([`${cap(stonesWord)}, the pair`, `${q.carat} ct ${p.shape} in all, two matched stones of ${q.carat / 2} ct`, true]);
      else rows.push([p.type === "pendant" ? cap(stoneWord) : `Center ${stoneWord}`, `${q.carat} ct ${p.shape}`, true]);
      if (isGem) rows.push([cap(stoneWord), `${originLabel(dia.origin)}, ${q.color.toLowerCase()} colour, ${q.clarity.toLowerCase()}`]);
      else if (G) rows.push(["Diamond", `${ORIGIN_LABEL[dia.origin]}, ${q.color} yellow, ${q.clarity} clarity${graded}`]);
      else rows.push(["Diamond", `${ORIGIN_LABEL[dia.origin]}, ${q.color} color, ${q.clarity} clarity${graded}`]);
      if (p.accentCtw) rows.push(["Accent diamonds", `about ${p.accentCtw.toFixed(2)} ctw, ${G ? "white, " : ""}round, matched to ${p.type === "earrings" ? "the pair" : "the center"}`]);
      if (p.birthstone) rows.push(["Birthstone", `${p.birthstone}'s stone, the ${stoneWord}`]); // 2026-12-07
      const certFor = p.type === "earrings" ? "each of the two stones" : "the center stone";
      if (isGem) rows.push(["Certification", dia.origin === "Lab" ? `Identified as lab created on the invoice, for ${certFor}` : `Gem laboratory report on request for ${certFor}`]);
      else rows.push(["Certification", dia.origin === "Natural" ? `GIA report for ${certFor}` : `IGI report for ${certFor}`]); // 2026-12-26 (the owners): IGI on lab grown, GIA on natural
    } else if (p.accentCtw) {
      // the grade shown is the one chosen (2026-12-26: the color list is on these pieces too), not the selection's own
      if (G) rows.push([cap(accentsWord), `about ${p.accentCtw.toFixed(2)} ctw in all${gemShare < 1 ? `, ${Math.round(gemShare * 100)}% ${stonesWord} and the rest white diamonds` : ""}, ${dia ? originLabel(dia.origin).toLowerCase() : ""}${isGem ? ", matched for colour" : dia ? `, ${q.color} yellow, ${q.clarity} clarity` : ""}`, true]);
      else rows.push(["Diamonds", `about ${p.accentCtw.toFixed(2)} ctw ${dia ? ORIGIN_LABEL[dia.origin].toLowerCase() : ""}, ${dia ? `${q.color} color, ${q.clarity} clarity` : ""}`, true]);
    }
    rows.push([p.type === "chain" || p.type === "bracelet" ? "Links" : "Setting", p.setting]);
    if (q.size) rows.push([p.sizes.label, q.size]);
    if (p.ringSize) rows.push(["Ring size", choice.ring ? `US ${String(choice.ring).replace(".5", "½")}` : `${$("#optSize") && $("#optSize").value ? "To be confirmed with you" : "Choose yours above"}; the price shown is for sizes up to ${PR.ringSizeFrom(p)}½`]);
    if (p.type === "earrings") rows.push(["Sold as", "A pair"]);
    if (p.clasp) rows.push([p.type === "earrings" ? "Backs" : "Clasp", p.clasp]);
    rows.push(["Finish", p.finish]);
    rows.push(["Item number", q.sku]);
    rows.push(["Price basis", q.inquire ? "On inquiry; quoted for the stones sourced for you" : q.fixed ? "Set price; details confirmed before manufacture" : `${PR.goldLine()}; made to order, confirmed before manufacture`]);
    $("#specRows").innerHTML = rows.map(([k, v, hl]) => `<tr${hl ? ' class="hl"' : ""}><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join("");
  }
  update();
  window.__pdpUnsub = PR.onGold(update);

  /* The ring size list (2026-12-21, the owners), drawn like the other choices: the box shows the bare size, and the list that
     opens over it says what a size adds to the piece as chosen ("7: $110 more", as the band list says "$300 more") only where
     the price steps up, which is at the full sizes: 7½ costs what 7 does, so it shows the size alone, as do the sizes at the
     listed price (2026-12-21, the owners). */
  function paintSizes() {
    const list = $("#optSize"), face = $("#optSizeFace");
    if (!list) return;
    const base = !q || q.price == null || q.fixed ? null : q.price - (q.ringUsd || 0);
    let before = 0; // what the size just below adds
    [...list.options].forEach((o) => {
      if (!/^\d/.test(o.value)) return;
      const add = base == null ? 0 : PR.ringSizeUsd(p, base, Number(o.value));
      o.textContent = ringText(Number(o.value)) + (add > before ? `: ${money(add)} more` : "");
      before = add;
    });
    if (face) face.textContent = /^\d/.test(list.value) ? ringText(Number(list.value)) : list.value ? "Not sure yet" : "Select";
  }

  /* Picking an option re-prices and re-draws the groups it changes. The list in use stays where it is (only its face is
     rewritten), as do the ring size and the engraving, so nothing typed or focused is lost. */
  function repaint(used) {
    const box = $("#pickers"), next = document.createElement("div"), focusId = document.activeElement && document.activeElement.id;
    next.innerHTML = pickersHTML();
    const old = new Map([...box.children].map((el) => [el.dataset.group, el]));
    [...next.children].forEach((el, i) => {
      const was = old.get(el.dataset.group);
      old.delete(el.dataset.group);
      const stays = was && ["ringsize", "engrave", used].includes(el.dataset.group);
      if (stays && el.dataset.group === used) $(".select", was).textContent = $(".select", el).textContent;
      if (was && !stays) was.replaceWith(el);
      const node = stays ? was : el;
      if (box.children[i] !== node) box.insertBefore(node, box.children[i] || null);
    });
    old.forEach((el) => el.remove());
    if (focusId && document.activeElement.id !== focusId && $("#" + focusId)) $("#" + focusId).focus();
    update();
  }
  function choose(g, v) {
    if (g === "color") { color = v; paintGallery(); }
    else if (g === "karat") choice.karat = v;
    else if (g === "origin") { choice.diamond = defaultFor(v); const T = PR.grades(p, v); choice.clarity = T.C[DIA[choice.diamond].clarity] ? DIA[choice.diamond].clarity : PR.firstGrade(T.C); choice.color = T.K[DIA[choice.diamond].color] ? DIA[choice.diamond].color : PR.firstGrade(T.K); }
    else if (g === "clarity") choice.clarity = v;
    else if (g === "dcolor") choice.color = v;
    else if (g === "carat") choice.carat = +v;
    else if (g === "size") choice.size = v;
  }
  root.addEventListener("change", (e) => {
    if (e.target.id === "optSize") { choice.ring = /^\d/.test(e.target.value) ? Number(e.target.value) : undefined; update(); return; }
    const s = e.target.closest("[data-pick]");
    if (s && s.dataset.pick === "band") return goTo(JW.productUrl(bands[s.value === "pave" ? 1 : 0].id, asChosen()), "#opt-band");
    if (s) { choose(s.dataset.pick, s.value); repaint(s.dataset.pick); }
  });
  /* ----- Share (2026-12-12): the piece's own address, p/<id>, which previews with the piece's photo in iMessage and the
     like (scripts/build-share-pages.mjs writes those pages for the live site; elsewhere the product?id= address is shared).
     A phone gets its share sheet; a computer gets the address on the clipboard. ----- */
  $("#share").addEventListener("click", async (e) => {
    e.preventDefault();
    const url = new URL(JW.productUrl(p.id), document.baseURI).href;
    try {
      if (navigator.share) await navigator.share({ title: p.name, text: `${p.name} at ${S.brand}`, url });
      else { await navigator.clipboard.writeText(url); toast("Link copied"); }
    } catch (err) { if (err && err.name !== "AbortError") { try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch (e2) { prompt("Copy this address", url); } } }
  });

  // Another version of this piece (a shape, a band), shown here without leaving the page or losing your place or your choices
  function goTo(href, focus) {
    const y = window.scrollY;
    const carry = { photo: photo(), src: stage.dataset.src, shown, engraving, ring: $("#optSize") && $("#optSize").value, open: $$("details", root).map((el) => el.open) };
    history.pushState({ pdp: true }, "", href);
    window.JW.route.params = new URLSearchParams(location.search);
    rerunProduct(carry, y);
    const at = $(`#pdp ${focus}`); if (at) at.focus({ preventScroll: true });
  }
  root.addEventListener("click", (e) => {
    const sh = e.target.closest(".shape-tile");
    if (sh) {
      e.preventDefault();
      if (sh.getAttribute("aria-current") !== "true") goTo(sh.getAttribute("href"), ".shape-tile.on");
      return;
    }
    const b = e.target.closest("[data-opt]"); // the gold colour swatches and the purity tiles
    if (b) { choose(b.dataset.opt, b.dataset.value); repaint(); return; }
    if (e.target.closest("#engraveToggle")) {
      const f = $(".engrave-field"); f.hidden = !f.hidden;
      $("#engraveToggle").setAttribute("aria-expanded", String(!f.hidden));
      if (!f.hidden) $("#engraving").focus();
    }
  });
  root.addEventListener("input", (e) => { if (e.target.id === "engraving") engraving = e.target.value.trim(); });

  /* ----- Gallery: the photos of the chosen gold colour, when that colour has been photographed ----- */
  let shown = Math.min(kept.shown || 0, Math.max(0, imgs.length - 1));
  const stage = $("#stage");
  const photo = () => $("#stage > img");
  // A new photo takes the place of the one on screen once it is ready, so the frame is never empty: the web copy first, then the original.
  function show(src) {
    if (!photo() || stage.dataset.src === src) return;
    stage.dataset.src = src;
    let best = -1;
    [small(src), full(src)].forEach((u, rank) => {
      const next = new Image();
      next.alt = p.name; next.src = u;
      next.decode().then(() => { if (stage.dataset.src === src && rank > best) { best = rank; photo().replaceWith(next); } }, () => {});
    });
  }
  const mark = () => $$("#thumbs button").forEach((b, i) => b.classList.toggle("is-active", i === shown));
  function paintGallery() {
    const next = imagesFor(p.id, color);
    if (!next.length || next === imgs) return;
    imgs = next;
    if (shown >= imgs.length) shown = 0;
    show(imgs[shown]); mark();
    $$("#thumbs button").forEach((b, i) => { const im = b.querySelector("img"); if (im && imgs[i]) im.src = small(imgs[i]); b.hidden = !imgs[i]; });
  }
  if (kept.photo && photo()) { // after a shape switch the picture that was on screen stays until the new one is ready
    photo().replaceWith(kept.photo);
    stage.dataset.src = kept.src;
    kept.photo.alt = p.name;
  }
  if (imgs.length) { show(imgs[shown]); mark(); }
  $("#thumbs").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    shown = +b.dataset.i;
    show(imgs[shown]); mark();
  });
  if (!strip) { $(".gallery").style.gridTemplateColumns = "1fr"; $("#thumbs").remove(); }

  if (kept.ring && $("#optSize")) { $("#optSize").value = kept.ring; paintSizes(); }
  (kept.open || []).forEach((on, i) => { const el = $$("details", root)[i]; if (el) el.open = on; });

  /* ----- The piece as configured, in words (bag line, inquiry email) ----- */
  const configured = () => {
    const size = $("#optSize");
    if (isWatch) return [`Reference ${p.ref}`, p.gender === "Men" ? "Men's" : "Women's", `${p.caseMm} mm ${p.material}`];
    const parts = [`${q.karat} ${color} Gold`];
    if (q.diamond) parts.push(G ? `${originLabel(DIA[q.diamond].origin)} ${q.carat ? `${stoneWord} ${q.carat} ct` : accentsWord}, ${q.color}${isGem ? "" : ` yellow, ${q.clarity} clarity`}` : `${ORIGIN_LABEL[DIA[q.diamond].origin]} diamond${q.carat ? ` ${q.carat} ct` : "s"}, ${q.clarity} clarity, ${q.color} color`);
    if (q.size) parts.push(q.size);
    if (size && size.value) parts.push(/^\d/.test(size.value) ? "Size " + size.value : size.value);
    if (engraving) parts.push(`Engraved “${engraving}”`);
    return parts;
  };

  /* ----- Add to cart (back on 2026-12-03): the configured piece goes into the bag, saved in the browser; the shop arranges checkout ----- */
  function addToBag() {
    if (q.inquire || q.over) { inquireMail(new Event("click")); return false; } // natural stones on the live site, or a piece over $10,000: a request instead
    const size = $("#optSize");
    if (size && !size.value) { size.focus(); toast("Please select a ring size"); return false; }
    Bag.add(p.id, configured().join(" · "), q.price, q.sku, { karat: q.karat, size: q.size, diamond: q.diamond, carat: q.carat, clarity: q.clarity, color: q.color, ring: choice.ring });
    window.JW.openBag();
    return true;
  }
  if ($("#addToBag")) $("#addToBag").addEventListener("click", addToBag); // a watch has an Inquire button instead

  /* ----- More payment options: the Ways to pay panel (js/config.js payments), Pay over time or Pay in full, priced for this configuration ----- */
  const payHTML = () => {
    const F = S.financing, PM = S.payments;
    const perMo = money(Math.ceil(monthly(q.price, F.exampleTermMonths, F.exampleApr)));
    const opt = (o) => `<div class="pay-opt">${o.logo ? `<span class="pay-logo pay-logo--${o.logo}">${esc(o.logo)}</span>` : ""}<div><small>${esc(o.name)}</small><b>${o.key === "affirm" ? `Starting at ${perMo}/mo or 0% APR` : esc(o.headline || "")}</b><p>${esc(o.detail || o.note || "")}</p></div>${o.plansUrl ? `<a class="text-link" href="${o.plansUrl}">See plans</a>` : ""}</div>`;
    return `<div class="pay-price">${money(q.price)}</div>
      ${FIN_ON ? `<div class="pay-tabs" role="tablist"><button type="button" class="on" data-paytab="time" role="tab" aria-selected="true">Pay over time</button><button type="button" data-paytab="full" role="tab" aria-selected="false">Pay in full</button></div>` : ""}
      ${FIN_ON ? `<div class="pay-pane" data-paypane="time">${PM.overTime.map(opt).join("")}<p class="pay-note">${esc(PM.note)}</p></div>` : ""}
      <div class="pay-pane" data-paypane="full" ${FIN_ON ? "hidden" : ""}>${PM.inFull.map((o) => `<div class="pay-opt pay-opt--plain"><div><b>${esc(o.name)}</b><p>${esc(o.note)}</p></div></div>`).join("")}<p class="pay-note">${esc(PM.inFullNote)}</p>
        <a class="btn btn--block" id="payReserve" href="mailto:${esc(S.contact.email)}?subject=${encodeURIComponent("Reservation request")}&body=${encodeURIComponent(Bag.reserveMail([{ p, vsku: q.sku, opts: configured().join(" · "), qty: 1, price: q.price }]))}">Reserve to pay in the showroom</a>
        <p class="pay-note pay-note--reserve">Paying by bank transfer or in person? Reserve and a jeweler sets the piece aside and writes back within one business day.</p></div>
      <button type="button" class="btn btn--gold btn--block" id="payAdd">Add to cart</button>`;
  };
  if ($("#morePay")) $("#morePay").addEventListener("click", () => window.JW.openPay(payHTML()));
  $("#payModal").addEventListener("click", (e) => {
    const tab = e.target.closest("[data-paytab]");
    if (tab) {
      $$("[data-paytab]").forEach((b) => { const on = b === tab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
      $$("[data-paypane]").forEach((pane) => { pane.hidden = pane.dataset.paypane !== tab.dataset.paytab; });
    }
    if (e.target.closest("#payAdd")) addToBag();
  });

  /* ----- Ask about availability: an email to the shop with the piece as configured ----- */
  const inquireMail = (e) => {
    e.preventDefault();
    const parts = configured();
    const body = [
      `Hello ${S.brand},`, "", isWatch ? "I would like to inquire about the price and availability of this watch:" : q.inquire ? "I would like a quote for this piece:" : q.over ? "I would like to purchase this piece:" : "I would like to know whether this piece is available:", "",
      `${p.name} (${q.sku || p.sku})`, parts.join(" · "), isWatch || q.inquire ? "Price on inquiry" : `Quoted at ${money(q.price)}, ${window.JW_PRICE.goldLine()}`,
      new URL(JW.productUrl(p.id), document.baseURI).href, "", "Name:", "Phone:", "Best time to reach me:",
    ].join("\n");
    location.href = `mailto:${S.contact.email}?subject=${encodeURIComponent((isWatch ? "Price and availability: " : q.inquire ? "Quote request: " : q.over ? "Purchase request: " : "Availability: ") + p.name)}&body=${encodeURIComponent(body)}`;
  };
  $("#inquire").addEventListener("click", inquireMail);
  if ($("#inquireBtn")) $("#inquireBtn").addEventListener("click", inquireMail); // watches (2026-12-06)

  /* ----- Related ----- */
  const related = window.CATALOG.filter((x) => !x.hidden && catOf(x) === catOf(p) && x.id !== base.id)
    .sort((a, b) => (isWatch ? ((b.brand === p.brand) + (b.gender === p.gender)) - ((a.brand === p.brand) + (a.gender === p.gender)) : (b.cls === p.cls) - (a.cls === p.cls)) || imagesFor(b.id).length - imagesFor(a.id).length)
    .slice(0, 4);
  $("#related").innerHTML = related.map(productCard).join("");
  $("#relatedLink").href = shopUrl(catOf(p));
  $("#relatedLink").textContent = `All ${cat.title}`;
};
/* The page re-run in place (another shape or band, Back, Forward) with the choices under the visitor's hand staying put:
   the name and the introduction above them may take a line more or less for the new version, so the scroll moves by
   that difference (2026-12-28). Until then the name, the trail and the introduction reserved the room their longest
   version needs, which left a blank line under most names and a gap under the introduction. */
function rerunProduct(carry, y) {
  const held = () => document.querySelector("#pdp #pickers") || document.querySelector("#pdp .pdp-actions");
  const was = held() ? held().getBoundingClientRect().top : null;
  window.JW.pages.product(carry);
  window.scrollTo(0, y);
  if (was != null && held()) window.scrollTo(0, y + Math.round(held().getBoundingClientRect().top - was));
}
if (!window.PREVIEW) {
  window.JW.pages.product();
  // Back and forward between shapes re-render in place too
  window.addEventListener("popstate", () => {
    window.JW.route.params = new URLSearchParams(location.search);
    const was = document.querySelector("#stage");
    rerunProduct(was ? { photo: was.querySelector(":scope > img"), src: was.dataset.src } : {}, window.scrollY);
  });
}
