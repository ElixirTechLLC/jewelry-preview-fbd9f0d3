/* Category / search listing page (shop?cat=…&tag=…&q=… plus filter params)
   Filters live in a panel that opens from the Filter button in the toolbar; nothing is
   shown until it is opened. Applied filters appear as chips beside the count. Each card
   shows the piece's lowest price for the configurations the filters allow (gold purity,
   lab or natural, center carat), computed by js/pricing.js at the day's gold price. */
window.JW.pages.shop = function () {
  const { $, $$, esc, money, CATS, inCat, shopUrl, productCard, imagesFor, search, priceRange } = window.JW;
  const PR = window.JW_PRICE;
  const params = window.JW.route.params;
  const catGiven = CATS[params.get("cat")] ? params.get("cat") : null;
  const cat = catGiven || "all";
  const tag = params.get("tag") || "";
  const q = (params.get("q") || "").trim();
  const model = (params.get("model") || "").trim(); // watches: a house's model line (Submariner, Tank …), 2026-12-03
  const meta = CATS[cat];
  const isWatch = cat === "watches";
  const noun = (n) => (isWatch ? (n === 1 ? "watch" : "watches") : n === 1 ? "design" : "designs");

  /* ----- Base list from the URL ----- */
  let base = q ? search(q) : window.CATALOG.filter((p) => !p.hidden);
  if (!q || catGiven) base = base.filter((p) => inCat(p, cat)); // a search with no category looks through everything, watches included
  const tagMatch = (p, t) => p.tags.includes(t) || p.type === t || p.cls === t || (p.shape || "").toLowerCase() === t;
  if (tag) base = base.filter((p) => tagMatch(p, tag));
  if (model) base = base.filter((p) => p.model && p.model.toLowerCase().includes(model.toLowerCase()));

  /* ----- Heading ----- */
  const chip = (meta.chips || []).find(([, t]) => t === tag);
  let title = meta.title;
  if (q) title = `Results for “${q}”`;
  else if (isWatch && model) title = chip ? `${chip[0]} ${model}` : `${model} Watches`;
  else if (chip) title = cat === "engagement" ? `${chip[0]} Engagement Rings` : isWatch ? `${chip[0]} Watches` : `${meta.title} · ${chip[0]}`;
  // A category page with its own address (js/config.js shopPages, 2026-12-14) keeps the heading its page was written with,
  // and the title in its head (the two are what search engines index), unless a search was typed
  const ownPage = !q && window.JW.route.shopPage && (window.SITE.shopPages || {})[window.JW.route.shopPage];
  if (ownPage) title = ownPage.title;
  $("#shopTitle").textContent = title;
  $("#shopIntro").textContent = q ? `${base.length} ${noun(base.length)} found.` : ""; $("#shopIntro").hidden = !q; // the category intro no longer shows (2026-12-03)
  $("#crumbs").innerHTML = `<a href="./">Home</a><span>/</span><a href="${shopUrl(cat)}">${esc(meta.title)}</a>${chip ? `<span>/</span>${esc(chip[0])}` : ""}${model ? `<span>/</span>${esc(model)}` : ""}`;
  if (isWatch) $$("#sort option").forEach((o) => { if (["popular", "gold-desc", "dia-desc", "price-asc", "price-desc"].includes(o.value)) o.remove(); }); // gold and diamond weight mean nothing for a watch, and watches show no price (2026-12-06)
  if (!ownPage) document.title = `${title} | ${window.SITE.brand}`;
  // The quick-link chips under the heading are gone; the Filter panel covers them. Menu links with a tag still narrow the list.

  /* ----- What can be filtered in this list ----- */
  const { SHAPES, SHAPE_ICON } = window.JW; // shared with the product page and the home strip (js/site.js)
  const CLS_LABEL = { gold: "Plain gold", cuff: "Cuffs", accent: "Diamond accents", center: "Center stone" };
  const STYLE_LABEL = { "three-stone": "Three-stone", "east-west": "East-west", "knife-edge": "Knife edge", pave: "Pavé",
    // watch styles (2026-12-03)
    "rose-gold": "Rose gold", "white-gold": "White gold", "two-tone": "Two-tone", "leather-strap": "Leather strap", "rubber-strap": "Composite strap", "bracelet-watch": "Bracelet watch",
    "color-dial": "Coloured dial", "luxury-sport": "Luxury sport", integrated: "Integrated bracelet", gmt: "GMT", date: "Date", moonphase: "Moon phase", "diamond": "Diamond set",
    // earring styles (2026-12-06)
    stud: "Studs", hoop: "Hoops", huggie: "Huggies", drop: "Drops", climber: "Climbers", "ear-cuff": "Ear cuffs", "inside-out": "Inside-out", "front-back": "Front-back", "toi-et-moi": "Toi et moi",
    "double-halo": "Double halo", "hidden-halo": "Hidden halo", leverback: "Leverbacks", threader: "Threaders", "second-piercing": "Second piercing", "heart-motif": "Hearts", "oval-hoop": "Oval hoops",
    "prong-set": "Prong set", chandelier: "Chandeliers", cluster: "Clusters", jacket: "Ear jackets", motif: "Motifs", celestial: "Celestial", mismatched: "Mismatched pairs", charm: "Charms", tube: "Tube hoops",
    // coloured stones and fancy yellow diamonds (2026-12-07); "green-emerald" because "emerald" is the cut
    gemstone: "Coloured stones", rainbow: "Rainbow sapphire", sapphire: "Blue sapphire", "pink-sapphire": "Pink sapphire", "teal-sapphire": "Teal sapphire", ruby: "Ruby", "green-emerald": "Emerald",
    aquamarine: "Aquamarine", morganite: "Morganite", "multi-gem": "Sapphire, ruby and emerald", "fancy-yellow": "Fancy yellow diamond", "alternating-pear": "Alternating pear", ombre: "Ombré",
    // birthstones (2026-12-07)
    birthstone: "Birthstone", "pink-tourmaline": "Pink tourmaline", "blue-topaz": "Blue topaz", "accent-shoulders": "Diamond shoulders", "three-quarter": "Three-quarter",
    // the curated style lists (2026-12-10)
    "side-stones": "Side stones", "split-shank": "Split shank", wide: "Wide bands", open: "Open rings", cigar: "Cigar bands", bead: "Bead set", "chain-link": "Chain link", flower: "Flowers",
    pendant: "Pendants", cuban: "Cuban link", "double-row": "Double row", mens: "Men's bands", comfort: "Comfort fit", "half-eternity": "Half eternity", signet: "Signets", alternating: "Alternating cuts", fine: "Fine chains" };
  // 2026-12-07: the coloured stones and the birth months are facets of their own (Stone, Birth month), not styles
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const MONTH_TAGS = MONTHS.map((m) => m.toLowerCase());
  const STONE_TAGS = ["fancy-yellow", "sapphire", "pink-sapphire", "teal-sapphire", "green-emerald", "ruby", "aquamarine", "morganite", "alexandrite", "garnet", "amethyst", "peridot", "pink-tourmaline", "citrine", "blue-topaz", "rainbow", "multi-gem"];
  const NOT_STYLE = new Set(["plain", "accent", "center", "diamond", "cuff", "round", "oval", "emerald", "cushion", "pear", "radiant", "marquise", "princess", "asscher", "heart", "gemstone", "birthstone", ...STONE_TAGS, ...MONTH_TAGS,
    "watch", "rolex", "patek", "cartier", "men", "women", "steel", "gold", "two-tone", "square", "rectangular", "oval"]);
  if (isWatch) NOT_STYLE.delete("diamond"); // on a watch, "diamond" is a style (diamond-set bezel or dial), not a stone choice
  /* Watches: house, who wears it, case metal and case size (2026-12-03) */
  const BRANDS = isWatch ? [...new Set(base.map((p) => p.brand))].sort() : [];
  const GENDERS = isWatch ? ["Men", "Women"].filter((g) => base.some((p) => p.gender === g)) : [];
  const GENDER_LABEL = { Men: "Men's", Women: "Women's" };
  const METALS = isWatch ? [["steel", "Steel"], ["two-tone", "Two-tone"], ["gold", "Gold"]].filter(([t]) => base.some((p) => p.tags.includes(t))) : [];
  const metalOf = (p) => (p.tags.includes("two-tone") ? "two-tone" : p.tags.includes("gold") ? "gold" : "steel");
  const allCase = base.map((p) => p.caseMm).filter(Boolean);
  const hasCase = isWatch && allCase.length > 1;
  const CASEMIN = hasCase ? Math.floor(Math.min(...allCase)) : 0, CASEMAX = hasCase ? Math.ceil(Math.max(...allCase)) : 0;
  const KARATS = PR.KARATS;
  const hasShape = base.some((p) => p.shape); // center stones, and the shaped stones of tennis bracelets, pendants and bands (2026-12-03)
  const hasDia = base.some((p) => p.diamonds.length);
  const hasCarat = base.some((p) => p.carats);
  const allCarats = base.flatMap((p) => p.carats || []);
  const CMIN = hasCarat ? Math.min(...allCarats) : 1, CMAX = hasCarat ? Math.max(...allCarats) : 5, CSTEP = allCarats.some((c) => c % 1) ? 0.25 : 1;
  const clsKeys = [...new Set(base.map((p) => p.cls))];
  const styleCounts = {};
  base.forEach((p) => p.tags.forEach((t) => { if (!NOT_STYLE.has(t)) styleCounts[t] = (styleCounts[t] || 0) + 1; }));
  // 2026-12-10: each category's Style facet is a curated list in selling order (as brilliantearth.com and bluenile.com arrange theirs) rather than the
  // twelve most frequent tags; only styles some piece in the list answers to appear. Lists without a curated set keep the frequency order.
  const STYLE_ORDER = {
    engagement: ["solitaire", "hidden-halo", "halo", "three-stone", "pave", "side-stones", "bezel", "cathedral", "vintage", "east-west", "toi-et-moi", "split-shank", "twist", "bypass"],
    rings: ["stacking", "pave", "bezel", "solitaire", "accent-shoulders", "statement", "dome", "signet", "cluster", "cocktail", "crossover", "twist", "open", "wide"],
    wedding: ["eternity", "half-eternity", "three-quarter", "pave", "baguette", "alternating-pear", "channel", "curved", "stacking", "comfort", "milgrain", "hammered", "brushed", "knife-edge", "mens"],
    earrings: ["stud", "halo", "bezel", "hoop", "huggie", "drop", "climber", "front-back", "inside-out", "ear-cuff", "chandelier", "jacket", "threader", "leverback", "cluster", "three-stone", "toi-et-moi"],
    bracelets: ["tennis", "bezel", "east-west", "alternating", "graduated", "double-row", "dainty", "bold", "cuban", "rope", "figaro", "paperclip", "franco", "mariner"],
    chains: ["pendant", "solitaire", "halo", "bezel", "three-stone", "station", "tennis", "drop", "fine", "mens", "cuban", "rope", "figaro", "mariner", "franco", "paperclip", "cable", "trace"],
  };
  const styles = STYLE_ORDER[cat] ? STYLE_ORDER[cat].filter((t) => styleCounts[t]) : Object.entries(styleCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 12).map(([t]) => t);
  const hasGem = !isWatch && base.some((p) => p.gem);
  const stones = hasGem ? [...(base.some((p) => !p.gem && p.diamonds.length) ? ["diamond"] : []), ...STONE_TAGS.filter((t) => base.some((p) => p.tags.includes(t)))] : []; // "diamond" = white diamonds, no coloured stone
  const stoneOf = (p, t) => (t === "diamond" ? !p.gem && p.diamonds.length > 0 : p.tags.includes(t));
  const months = MONTH_TAGS.filter((t) => base.some((p) => p.tags.includes(t)));
  const styleLabel = (t) => (t === "mens" && cat === "chains" ? "Men's chains" : STYLE_LABEL[t] || t.charAt(0).toUpperCase() + t.slice(1));
  // 2026-12-07: a list narrowed by a tag the category has no chip for is named for the tag, so "All Jewelry" no longer heads the birthstone and
  // coloured-stone pages; with a category it reads "Rings · Birthstone", on its own "Birthstones" or "July Birthstones"
  const TAG_TITLE = { gemstone: "Coloured Stones", birthstone: "Birthstones", rainbow: "Rainbow Sapphire", "fancy-yellow": "Fancy Yellow Diamonds", "alternating-pear": "Alternating Pear Bands", ombre: "Ombré Sapphire", "multi-gem": "Sapphire, Ruby and Emerald", sapphire: "Blue Sapphire", "green-emerald": "Emerald", ruby: "Ruby", "pink-sapphire": "Pink Sapphire", "teal-sapphire": "Teal Sapphire", aquamarine: "Aquamarine", morganite: "Morganite" };
  if (!q && !chip && tag && !(isWatch && model)) {
    const mi = MONTH_TAGS.indexOf(tag), inCat = catGiven && catGiven !== "all";
    const tl = mi >= 0 ? (inCat ? MONTHS[mi] : `${MONTHS[mi]} Birthstones`) : TAG_TITLE[tag] || styleLabel(tag);
    title = ownPage ? ownPage.title : inCat ? `${meta.title} · ${tl}` : tl;
    $("#shopTitle").textContent = title;
    if (!ownPage) document.title = `${title} | ${window.SITE.brand}`;
    $("#crumbs").innerHTML = inCat ? `<a href="./">Home</a><span>/</span><a href="${shopUrl(cat)}">${esc(meta.title)}</a><span>/</span>${esc(tl)}` : `<a href="./">Home</a><span>/</span>${esc(tl)}`;
  }

  /* Price bounds of this list, over every configuration, rounded to $25 */
  const allFrom = base.map((p) => priceRange(p).from).filter((v) => v != null), allTo = base.map((p) => priceRange(p).to).filter((v) => v != null); // watches have none
  const PMIN = Math.floor(Math.min(...allFrom) / 25) * 25 || 0, PMAX = Math.ceil(Math.max(...allTo) / 25) * 25 || 0;

  /* ----- Filter state, also kept in the address so a filtered list can be shared ----- */
  const state = { shape: new Set(), cls: new Set(), origin: new Set(), karat: new Set(), style: new Set(), stone: new Set(), month: new Set(), brand: new Set(), gender: new Set(), metal: new Set(), carat: [CMIN, CMAX], price: [PMIN, PMAX], case: [CASEMIN, CASEMAX] };
  const list = (k) => (params.get(k) || "").split(",").filter(Boolean);
  list("brand").forEach((v) => BRANDS.includes(v) && state.brand.add(v));
  list("for").forEach((v) => GENDERS.includes(v) && state.gender.add(v));
  list("metal").forEach((v) => METALS.some(([t]) => t === v) && state.metal.add(v));
  list("shape").forEach((v) => SHAPES.includes(v) && state.shape.add(v));
  list("design").forEach((v) => CLS_LABEL[v] && state.cls.add(v));
  list("dia").forEach((v) => ["Lab", "Natural"].includes(v) && state.origin.add(v));
  list("karat").forEach((v) => KARATS.includes(v) && state.karat.add(v));
  list("style").forEach((v) => styles.includes(v) && state.style.add(v));
  list("stone").forEach((v) => stones.includes(v) && state.stone.add(v));
  list("month").forEach((v) => months.includes(v) && state.month.add(v));
  const span = (k, lo, hi) => { const m = /^([\d.]+)-([\d.]+)$/.exec(params.get(k) || ""); return m ? [Math.max(lo, +m[1]), Math.min(hi, +m[2])] : [lo, hi]; };
  state.carat = span("ct", CMIN, CMAX);
  state.price = span("price", PMIN, PMAX);
  if (params.get("max") || params.get("min")) state.price = [Math.max(PMIN, +params.get("min") || PMIN), Math.min(PMAX, +params.get("max") || PMAX)]; // the menus' "Under $2,500" (2026-12-10)
  state.case = span("case", CASEMIN, CASEMAX);
  const caseActive = () => hasCase && (state.case[0] > CASEMIN || state.case[1] < CASEMAX);

  const caratActive = () => state.carat[0] > CMIN || state.carat[1] < CMAX;
  const limits = () => ({ karats: [...state.karat], origins: [...state.origin], carats: caratActive() ? state.carat : null });
  const priceActive = () => state.price[0] > PMIN || state.price[1] < PMAX;
  const activeCount = () => state.shape.size + state.cls.size + state.origin.size + state.karat.size + state.style.size + state.stone.size + state.month.size + state.brand.size + state.gender.size + state.metal.size + (caratActive() ? 1 : 0) + (priceActive() ? 1 : 0) + (caseActive() ? 1 : 0);

  /* ----- Popularity (2026-12-10) ----- */
  // There is no sales history yet, so "Most popular" follows what the trade sells most: in each category the styles below in order (the first
  // one a piece has counts), then the centre-stone shape (round and oval ahead of the rest), white diamonds a little ahead of coloured stones,
  // then pieces with photos and featured pieces. In Necklaces the pendants come first, then tennis necklaces, then the chains (the owners:
  // women's necklaces before men's chains). A record's own rank (a number, lowest first) overrides all of it, so the owners can pin an order.
  const POP = {
    shape: { Round: 10, Oval: 9, Emerald: 8, Cushion: 7, Pear: 6, Radiant: 5, Princess: 4, Marquise: 3, Asscher: 2, Heart: 1 },
    engagement: ["solitaire", "hidden-halo", "halo", "three-stone", "pave", "side-stones", "bezel", "cathedral", "vintage", "east-west", "toi-et-moi", "split-shank", "twist", "cluster", "bypass"],
    wedding: ["eternity", "pave", "half-eternity", "three-quarter", "comfort", "diamond", "baguette", "alternating-pear", "milgrain", "channel", "curved", "stacking", "hammered", "brushed"],
    rings: ["stacking", "pave", "bezel", "solitaire", "accent-shoulders", "statement", "dome", "signet", "cluster", "crossover", "cocktail", "birthstone", "twist", "flower", "wide", "plain"],
    earrings: ["stud", "huggie", "hoop", "halo", "drop", "bezel", "climber", "front-back", "ear-cuff", "chandelier", "jacket"],
    bracelets: ["tennis", "bezel", "east-west", "double-row", "alternating", "graduated", "rainbow", "cuban", "gold", "cuff"],
    chains: ["solitaire", "halo", "bezel", "birthstone", "three-stone", "station", "tennis", "drop", "cuban", "rope", "paperclip", "figaro", "franco", "mariner"],
    watches: ["rolex", "patek", "cartier"],
  };
  const POP_CATS = ["engagement", "wedding", "rings", "earrings", "bracelets", "chains", "watches"];
  const popCache = new Map();
  function popScore(p) {
    if (popCache.has(p.id)) return popCache.get(p.id);
    let s;
    if (typeof p.rank === "number") s = 1e9 - p.rank;
    else {
      const pc = POP_CATS.find((k) => inCat(p, k));
      s = cat === "chains" ? (p.type === "pendant" ? 5000 : p.tags.includes("tennis") ? 3000 : 0) : 0; // the Necklaces page: pendants, tennis necklaces, then chains
      if (p.tags.includes("birthstone")) {
        // the birthstone sets run January to December (the owners, 2026-12-10), sitting after the diamond pieces of their category
        const mi = MONTH_TAGS.findIndex((t) => p.tags.includes(t));
        s += 1000 - (mi < 0 ? 12 : mi) * 10;
      } else {
        const order = POP[pc] || [];
        const i = order.findIndex((t) => p.tags.includes(t) || p.type === t || p.cls === t);
        s += (i < 0 ? 0 : order.length - i) * 100;
        if (p.shape) s += (POP.shape[p.shape] || 0) * 10;
        if (p.gem) s -= 30;
        if (p.tags.includes("fancy-yellow")) s -= 10;
      }
      if (imagesFor(p.id).length) s += 5;
      if (p.featured) s += 4;
    }
    popCache.set(p.id, s); return s;
  }

  function matches(p) {
    if (state.brand.size && !state.brand.has(p.brand)) return false;
    if (state.gender.size && !state.gender.has(p.gender)) return false;
    if (state.metal.size && !state.metal.has(metalOf(p))) return false;
    if (caseActive() && !(p.caseMm >= state.case[0] && p.caseMm <= state.case[1])) return false;
    if (state.shape.size && !(p.shape && state.shape.has(p.shape))) return false;
    if (state.cls.size && !state.cls.has(p.cls)) return false;
    if (state.origin.size && !p.diamonds.some((d) => state.origin.has(PR.DIAMONDS[d].origin))) return false;
    if (state.style.size && !p.tags.some((t) => state.style.has(t))) return false;
    if (state.stone.size && ![...state.stone].some((t) => stoneOf(p, t))) return false;
    if (state.month.size && !p.tags.some((t) => state.month.has(t))) return false;
    if (caratActive() && !(p.carats && p.carats.some((c) => c >= state.carat[0] && c <= state.carat[1]))) return false;
    const r = priceRange(p, limits());
    if (!r) return false;
    if (r.inquire) return true; // no figure to filter by
    return r.from >= state.price[0] && r.from <= state.price[1];
  }
  function current() {
    const L = limits();
    const found = base.filter(matches);
    const sort = $("#sort").value;
    const from = (p) => priceRange(p, L).from;
    const byPrice = (a, b, dir) => { const x = from(a), y = from(b); return x == null || y == null ? (x == null) - (y == null) : dir * (x - y); }; // on inquiry (no figure) last, either way
    const diaWeight = (p) => (p.carats ? Math.max(...p.carats) + p.accentCtw : p.accentCtw);
    const score = (p) => (imagesFor(p.id).length ? 2 : 0) + (p.featured ? 1 : 0);
    const by = {
      popular: (a, b) => popScore(b) - popScore(a),
      "price-asc": (a, b) => byPrice(a, b, 1),
      "price-desc": (a, b) => byPrice(a, b, -1),
      "gold-desc": (a, b) => (b.goldG || 0) - (a.goldG || 0) || (b.caseMm || 0) - (a.caseMm || 0),
      "dia-desc": (a, b) => diaWeight(b) - diaWeight(a),
      featured: (a, b) => score(b) - score(a),
    }[sort];
    return found.slice().sort(by);
  }

  /* ----- The panel ----- */
  const check = (group, value, label, extra = "") => `<label class="check"><input type="checkbox" data-group="${group}" value="${esc(value)}"${state[group].has(value) ? " checked" : ""}>${extra}<span>${esc(label)}</span></label>`;
  const swatch = (k) => `<i class="swatch swatch--${k}"></i>`;
  function panelHTML() {
    const cols = [];
    if (hasShape) cols.push(`<div class="fgroup fgroup--shapes"><h4>Shape<span class="fsel" data-sel="shape"></span></h4><div class="shapes">${SHAPES.filter((s) => base.some((p) => p.shape === s)).map((s) => `<button type="button" class="shape${state.shape.has(s) ? " on" : ""}" data-shape="${s}" aria-pressed="${state.shape.has(s)}"><svg viewBox="0 0 32 32" aria-hidden="true">${SHAPE_ICON[s]}</svg><span>${s}</span></button>`).join("")}</div></div>`);
    const mid = [];
    if (isWatch) {
      if (BRANDS.length > 1) mid.push(`<div class="fgroup"><h4>House<span class="fsel" data-sel="brand"></span></h4>${BRANDS.map((b) => check("brand", b, b)).join("")}</div>`);
      if (GENDERS.length > 1) mid.push(`<div class="fgroup"><h4>For<span class="fsel" data-sel="gender"></span></h4>${GENDERS.map((g) => check("gender", g, GENDER_LABEL[g])).join("")}</div>`);
      if (METALS.length > 1) mid.push(`<div class="fgroup"><h4>Case metal<span class="fsel" data-sel="metal"></span></h4>${METALS.map(([t, l]) => check("metal", t, l)).join("")}</div>`);
    } else {
      if (clsKeys.length > 1) mid.push(`<div class="fgroup"><h4>Design</h4>${clsKeys.map((k) => check("cls", k, CLS_LABEL[k])).join("")}</div>`);
      mid.push(`<div class="fgroup fgroup--gold"><h4>Gold<span class="fsel" data-sel="karat"></span></h4>${KARATS.map((k) => check("karat", k, `${k} gold`, swatch(k))).join("")}<p class="fnote">Prices shown for the gold you choose; every piece is made in all three.</p></div>`);
      if (hasDia) mid.push(`<div class="fgroup"><h4>Diamonds</h4>${check("origin", "Lab", "Lab grown")}${check("origin", "Natural", "Natural")}</div>`);
    }
    cols.push(`<div class="fcol">${mid.join("")}</div>`);
    // 2026-12-07: Stone (white diamond or a coloured stone) and Birth month stand apart from Style, in the same column of the panel
    const styleGroups = [];
    if (styles.length) styleGroups.push(`<div class="fgroup fgroup--styles"><h4>Style</h4><div class="styles">${styles.map((t) => check("style", t, styleLabel(t))).join("")}</div></div>`);
    if (stones.length > 1) styleGroups.push(`<div class="fgroup fgroup--styles"><h4>Stone</h4><div class="styles">${stones.map((t) => check("stone", t, t === "diamond" ? "Diamond" : styleLabel(t))).join("")}</div></div>`);
    if (months.length) styleGroups.push(`<div class="fgroup fgroup--styles"><h4>Birth month</h4><div class="styles">${months.map((t) => check("month", t, t.charAt(0).toUpperCase() + t.slice(1))).join("")}</div></div>`);
    if (styleGroups.length) cols.push(styleGroups.length > 1 ? `<div class="fcol">${styleGroups.join("")}</div>` : styleGroups[0]);
    const ranges = [];
    if (!isWatch) ranges.push(`<div class="fgroup"><h4>Price</h4><div class="range" data-range="price" data-min="${PMIN}" data-max="${PMAX}" data-step="25">
      <div class="boxes"><output id="priceLo">${money(state.price[0])}</output><output id="priceHi">${money(state.price[1])}</output></div>
      <div class="sliders"><div class="track"><div class="fill"></div></div><input type="range" min="${PMIN}" max="${PMAX}" step="25" value="${state.price[0]}" data-end="0" aria-label="Lowest price"><input type="range" min="${PMIN}" max="${PMAX}" step="25" value="${state.price[1]}" data-end="1" aria-label="Highest price"></div></div></div>`);
    if (hasCarat) ranges.push(`<div class="fgroup"><h4>${cat === "earrings" ? "Carat, the pair" : cat === "chains" ? "Diamond carat" : "Center carat"}</h4><div class="range" data-range="carat" data-min="${CMIN}" data-max="${CMAX}" data-step="${CSTEP}">
      <div class="boxes"><output id="caratLo">${state.carat[0]} ct</output><output id="caratHi">${state.carat[1]} ct</output></div>
      <div class="sliders"><div class="track"><div class="fill"></div></div><input type="range" min="${CMIN}" max="${CMAX}" step="${CSTEP}" value="${state.carat[0]}" data-end="0" aria-label="Smallest center carat"><input type="range" min="${CMIN}" max="${CMAX}" step="${CSTEP}" value="${state.carat[1]}" data-end="1" aria-label="Largest center carat"></div></div></div>`);
    if (hasCase) ranges.push(`<div class="fgroup"><h4>Case size</h4><div class="range" data-range="case" data-min="${CASEMIN}" data-max="${CASEMAX}" data-step="1">
      <div class="boxes"><output id="caseLo">${state.case[0]} mm</output><output id="caseHi">${state.case[1]} mm</output></div>
      <div class="sliders"><div class="track"><div class="fill"></div></div><input type="range" min="${CASEMIN}" max="${CASEMAX}" step="1" value="${state.case[0]}" data-end="0" aria-label="Smallest case"><input type="range" min="${CASEMIN}" max="${CASEMAX}" step="1" value="${state.case[1]}" data-end="1" aria-label="Largest case"></div></div></div>`);
    cols.push(`<div class="fcol fcol--ranges">${ranges.join("")}</div>`);
    return `<div class="fpanel-head"><h3 class="ftitle hz-phone">Filters</h3><button type="button" class="freset" id="fReset">Reset</button><button type="button" class="fclose" id="fClose" aria-label="Close filters">×</button></div>
      <div class="fcols">${cols.join("")}</div>
      <div class="fpanel-foot"><button type="button" class="btn" id="fView">View ${noun(2)}</button></div>`;
  }

  const panel = $("#filters");
  const toggle = $("#filterToggle");
  panel.innerHTML = panelHTML();
  // Phone only: a row of shape tiles under the page title (css hides it on desktop), toggling the same shape filter
  const shapeRow = $("#shapeRow");
  if (shapeRow && hasShape) {
    shapeRow.hidden = false;
    shapeRow.innerHTML = SHAPES.filter((s) => base.some((p) => p.shape === s)).map((s) => `<button type="button" data-shape="${s}" aria-pressed="false"><span class="srow-ico"><svg viewBox="0 0 32 32" aria-hidden="true">${SHAPE_ICON[s]}</svg></span><span>${s}</span></button>`).join("");
    shapeRow.addEventListener("click", (e) => {
      const b = e.target.closest("[data-shape]"); if (!b) return;
      const v = b.dataset.shape; state.shape.has(v) ? state.shape.delete(v) : state.shape.add(v);
      panel.innerHTML = panelHTML(); apply();
    });
  }
  function fills() {
    $$(".range", panel).forEach((r) => {
      const [a, b] = $$("input", r); const min = +r.dataset.min, max = +r.dataset.max;
      const lo = (+a.value - min) / (max - min || 1) * 100, hi = (+b.value - min) / (max - min || 1) * 100;
      const f = $(".fill", r); f.style.left = lo + "%"; f.style.right = 100 - hi + "%";
    });
  }
  function paintApplied(n) {
    const chips = [];
    state.brand.forEach((v) => chips.push(["brand", v, v]));
    state.gender.forEach((v) => chips.push(["gender", v, GENDER_LABEL[v]]));
    state.metal.forEach((v) => chips.push(["metal", v, (METALS.find(([t]) => t === v) || [])[1] || v]));
    state.shape.forEach((v) => chips.push(["shape", v, v]));
    state.cls.forEach((v) => chips.push(["cls", v, CLS_LABEL[v]]));
    state.karat.forEach((v) => chips.push(["karat", v, v + " gold"]));
    state.origin.forEach((v) => chips.push(["origin", v, v === "Lab" ? "Lab grown" : "Natural"]));
    state.style.forEach((v) => chips.push(["style", v, styleLabel(v)]));
    state.stone.forEach((v) => chips.push(["stone", v, v === "diamond" ? "Diamond" : styleLabel(v)]));
    state.month.forEach((v) => chips.push(["month", v, v.charAt(0).toUpperCase() + v.slice(1)]));
    if (caratActive()) chips.push(["carat", "", `${state.carat[0]}–${state.carat[1]} ct`]);
    if (priceActive()) chips.push(["price", "", `${money(state.price[0])}–${money(state.price[1])}`]);
    if (caseActive()) chips.push(["case", "", `${state.case[0]}–${state.case[1]} mm`]);
    $("#applied").innerHTML = chips.length
      ? chips.map(([g, v, l]) => `<button type="button" class="achip" data-group="${g}" data-value="${esc(v)}">${esc(l)}<span aria-hidden="true">×</span></button>`).join("") + `<button type="button" class="areset" id="aReset">Reset all</button>`
      : "";
    toggle.classList.toggle("on", chips.length > 0);
    $("#filterCount").textContent = chips.length ? chips.length : "";
    $("#fView").textContent = `View ${n} ${noun(n)}`;
    // the phone panel names the choice in the group heading ("Shape: Oval, Pear")
    $$(".fsel", panel).forEach((el) => { const v = [...state[el.dataset.sel]]; el.textContent = v.length ? ": " + v.join(", ") : ""; });
    $$("[data-shape]", shapeRow).forEach((b) => { const on = state.shape.has(b.dataset.shape); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  }
  function syncUrl() {
    const u = new URL(location.href);
    const set = (k, v) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    set("shape", [...state.shape].join(",")); set("design", [...state.cls].join(",")); set("dia", [...state.origin].join(","));
    set("karat", [...state.karat].join(",")); set("style", [...state.style].join(",")); set("stone", [...state.stone].join(",")); set("month", [...state.month].join(","));
    set("brand", [...state.brand].join(",")); set("for", [...state.gender].join(",")); set("metal", [...state.metal].join(","));
    set("ct", caratActive() ? state.carat.join("-") : ""); set("price", priceActive() ? state.price.join("-") : ""); set("case", caseActive() ? state.case.join("-") : "");
    u.searchParams.delete("max"); u.searchParams.delete("min"); // folded into price above
    set("sort", $("#sort").value !== $("#sort").options[0].value ? $("#sort").value : "");
    history.replaceState(null, "", u);
  }
  /* Results come 25 at a time (2026-12-03): the first page, then a Load more button that says how many are left */
  const PAGE = 25;
  let shown = PAGE, pageItems = [], pageLimits = null;
  function paintMore() {
    const left = pageItems.length - shown;
    const more = $("#loadMore");
    more.hidden = left <= 0;
    more.innerHTML = left > 0 ? `<button type="button" class="btn" id="loadMoreBtn">Load more <span class="btn-count">(${left} more ${noun(left)})</span></button>` : "";
  }
  $("#loadMore").addEventListener("click", (e) => {
    if (!e.target.closest("#loadMoreBtn")) return;
    const next = pageItems.slice(shown, shown + PAGE);
    shown += next.length;
    $("#results").insertAdjacentHTML("beforeend", next.map((p) => productCard(p, pageLimits)).join(""));
    paintMore();
  });
  function apply() {
    const items = current();
    const L = limits();
    pageItems = items; pageLimits = L; shown = Math.min(PAGE, items.length);
    $("#resultCount").textContent = `${items.length} ${noun(items.length)}`;
    $("#results").innerHTML = items.length
      ? items.slice(0, shown).map((p) => productCard(p, L)).join("")
      : isWatch
        ? `<div class="empty"><h3>No watches match those filters.</h3><p>Loosen a filter, or tell us the watch you are looking for and we will source it.</p><p style="margin-top:22px"><a class="btn" href="visit#appointment">Ask about a watch</a></p></div>`
        : `<div class="empty"><h3>No designs match those filters.</h3><p>Loosen a filter, or tell us what you are looking for and we will make it.</p><p style="margin-top:22px"><a class="btn" href="custom-design">Request a custom piece</a></p></div>`;
    paintMore();
    paintApplied(items.length);
    fills();
    syncUrl();
  }

  /* ----- Open / close ----- */
  const isOpen = () => panel.classList.contains("is-in");
  // The panel is a drawer from the right (a full sheet on phones): shown, then slid in on the next frame so the transition runs; the page behind is scrimmed and does not scroll
  const scrim = $("#scrim");
  let closing = 0;
  function openPanel() { clearTimeout(closing); panel.hidden = false; requestAnimationFrame(() => panel.classList.add("is-in")); toggle.setAttribute("aria-expanded", "true"); document.body.classList.add("fpanel-open"); if (scrim) scrim.classList.add("is-open"); fills(); }
  function closePanel() { panel.classList.remove("is-in"); toggle.setAttribute("aria-expanded", "false"); document.body.classList.remove("fpanel-open"); if (scrim) scrim.classList.remove("is-open"); closing = setTimeout(() => { panel.hidden = true; }, 320); }
  toggle.addEventListener("click", () => (isOpen() ? closePanel() : openPanel()));
  panel.addEventListener("click", (e) => {
    if (e.target.closest("#fClose") || e.target.closest("#fView")) { closePanel(); return; }
    if (e.target.closest("#fReset")) { reset(); return; }
    const sh = e.target.closest("[data-shape]");
    if (sh) { const v = sh.dataset.shape; state.shape.has(v) ? state.shape.delete(v) : state.shape.add(v); sh.classList.toggle("on"); sh.setAttribute("aria-pressed", state.shape.has(v)); apply(); }
  });
  panel.addEventListener("change", (e) => {
    const el = e.target;
    if (el.dataset.group) { state[el.dataset.group][el.checked ? "add" : "delete"](el.value); apply(); }
  });
  panel.addEventListener("input", (e) => {
    const el = e.target;
    if (el.type !== "range") return;
    const r = el.closest(".range"); const [a, b] = $$("input", r); const key = r.dataset.range;
    let lo = +a.value, hi = +b.value;
    if (lo > hi) { if (el === a) { hi = lo; b.value = hi; } else { lo = hi; a.value = lo; } }
    state[key] = [lo, hi];
    const fmt = { price: money, carat: (v) => v + " ct", case: (v) => v + " mm" }[key];
    $(`#${key}Lo`).textContent = fmt(lo); $(`#${key}Hi`).textContent = fmt(hi);
    fills();
    clearTimeout(apply._t); apply._t = setTimeout(apply, 120);
  });
  document.addEventListener("click", (e) => { if (isOpen() && !panel.contains(e.target) && !toggle.contains(e.target) && !e.target.closest("#applied")) closePanel(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) closePanel(); });
  $("#applied").addEventListener("click", (e) => {
    const c = e.target.closest(".achip");
    if (c) {
      const g = c.dataset.group, v = c.dataset.value;
      if (g === "carat") state.carat = [CMIN, CMAX]; else if (g === "price") state.price = [PMIN, PMAX]; else if (g === "case") state.case = [CASEMIN, CASEMAX]; else state[g].delete(v);
      panel.innerHTML = panelHTML(); apply(); return;
    }
    if (e.target.closest("#aReset")) reset();
  });
  function reset() {
    ["shape", "cls", "origin", "karat", "style", "stone", "month", "brand", "gender", "metal"].forEach((k) => state[k].clear());
    state.carat = [CMIN, CMAX]; state.price = [PMIN, PMAX]; state.case = [CASEMIN, CASEMAX];
    panel.innerHTML = panelHTML(); apply();
  }
  const sortParam = params.get("sort"); if (sortParam && [...$("#sort").options].some((o) => o.value === sortParam)) $("#sort").value = sortParam; // a sort kept in the address (2026-12-10)
  $("#sort").addEventListener("change", apply);
  PR.onGold(() => { window.JW.resetPrices(); apply(); });

  apply();
  // (the drawer no longer opens by itself when the address carries filters; the chips under the toolbar show them)
};
if (!window.PREVIEW) window.JW.pages.shop();
