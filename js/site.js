/* ------------------------------------------------------------------
   Shared site behaviour: header + mega menu, footer, shopping bag,
   search, product cards and small helpers. Loaded on every page.
------------------------------------------------------------------- */
(function () {
  const S = window.SITE;
  const ALL = window.CATALOG || [];
  const CATALOG = ALL.filter((p) => !p.hidden); // a hidden piece (e.g. the $1 checkout test) is reachable by URL only
  const IMAGES = window.IMAGES || {};

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const ctw = (n) => Number(n).toFixed(2);
  const grams = (n) => Number(n).toFixed(1) + " g";
  const getProduct = (id) => ALL.find((p) => p.id === id);
  // Which page we are on and its ?query values.
  const initialRoute = (() => {
    // The address without .html (shop, product, custom-design…); the readable names map onto the page keys the code uses.
    // A piece's share page, /p/<id> (scripts/build-share-pages.mjs), is the product page with the id in the path.
    const parts = location.pathname.split("/");
    const slug = (parts.pop() || "").replace(/\.html$/, "");
    const notFound = document.documentElement.getAttribute("data-page") === "404"; // 404.html is shown for any missing address, whatever it looks like
    const share = !notFound && parts.pop() === "p";
    // A category page with its own address (/engagement-rings …, scripts/build-category-pages.mjs, 2026-12-14) names its
    // listing in data-shop ("cat=engagement&tag=round"); the address's own query (filters, sort) comes on top of it.
    const shopPreset = document.documentElement.getAttribute("data-shop");
    const params = new URLSearchParams(shopPreset || "");
    new URLSearchParams(location.search).forEach((v, k) => params.set(k, v));
    if (share && !params.get("id")) params.set("id", decodeURIComponent(slug));
    return {
      page: notFound ? "404" : share ? "product" : shopPreset !== null ? "shop" : ({ "custom-design": "custom", "our-story": "story", "diamond-education": "education", "privacy-policy": "privacy" })[slug] || slug || "index",
      params, share, shopPage: shopPreset !== null ? slug : null,
    };
  })();
  // A piece's address (2026-12-12). On the live hosts it is the piece's own share page, p/<id>, which previews with the
  // piece's photo wherever the link is pasted; elsewhere (staging, a local preview) the share pages do not exist and the
  // product?id= form is used. Extra query (karat=…, color=…) is appended either way. routeId() reads the id from the
  // address at any moment: the query on product?id=, the path on p/<id>.
  const LIVE_HOST = (S.liveHosts || []).includes(location.hostname);
  // A hidden piece (the shop's $1 Checkout Test) has no share page, so it keeps the query address everywhere (2026-12-12)
  const hiddenPiece = (id) => { const p = (window.CATALOG || []).find((x) => x.id === id); return !!(p && p.hidden); };
  // The same piece in another stone shape or with a pavé band (2026-12-17, js/pricing.js shapesOf and bandsOf) lives at the piece's own
  // address with ?shape=Pear, ?band=pave or both.
  const productUrl = (id, q = "") => {
    const v = getProduct(id);
    if (v && v.variantOf) { id = v.variantOf; q = [getProduct(id).shape !== v.shape && `shape=${v.shape}`, v.paveOf && "band=pave", q].filter(Boolean).join("&"); }
    return LIVE_HOST && !hiddenPiece(id) ? `p/${encodeURIComponent(id)}${q ? "?" + q : ""}` : `product?id=${encodeURIComponent(id)}${q ? "&" + q : ""}`;
  };
  const routeId = () => {
    const params = new URLSearchParams(location.search);
    const parts = location.pathname.split("/"); const slug = (parts.pop() || "").replace(/\.html$/, "");
    const id = params.get("id") || (parts.pop() === "p" ? decodeURIComponent(slug) : null);
    const shape = params.get("shape") ? `--${params.get("shape").toLowerCase()}` : "", pave = params.get("band") === "pave" ? "--pave" : "";
    return id && [id + shape + pave, id + shape, id + pave].find((x) => getProduct(x)) || id;
  };
  /* Full-size original of a photo. Before launch the originals live on the Vercel Blob store (js/config.js →
     imageBase) and only the web-size copies are in the repo; with no imageBase the local file is used. */
  const VERSION = window.IMAGES_V || {}; // per piece, from the manifest: Blob keeps one URL per photo under a one-year cache
  const full = (src) => {
    if (!(S.imageBase && /^assets\/products\//.test(src))) return src;
    const v = VERSION[src.split("/")[2]];
    return S.imageBase + src.replace(/^assets\/products\//, "products/") + (v ? `?v=${v}` : "");
  };

  /* Web-size copy of a photo when one exists (assets/products-sm, 800px); the original otherwise. */
  const SMALL = new Set(window.IMAGES_SMALL || []);
  const small = (src) => {
    const s = src.replace(/^assets\/products\//, "assets/products-sm/").replace(/\.[a-z]+$/i, ".webp");
    return SMALL.has(s) ? s : src;
  };

  /* Photos for a piece in a gold colour ("Yellow" | "White" | "Rose"); falls back to yellow, then to whatever exists. */
  // Whose photos a piece shows: its own, or the closest thing photographed: for a pavé ring the same stone on the plain band, then the
  // design's own shape with the pavé band; for any version (or a piece with imageOf) the design itself
  const pictured = (p) => [p, ...(p ? [p.paveOf, p.paveOf && `${p.variantOf}--pave`, p.imageOf] : []).map((id) => id && getProduct(id))].find((x) => x && IMAGES[x.id]) || p || {};
  const imagesFor = (id, color) => {
    const set = IMAGES[id] || IMAGES[pictured(getProduct(id)).id];
    if (!set) return [];
    if (Array.isArray(set)) return set;
    return set[color] || set.Yellow || Object.values(set)[0] || [];
  };

  const SHAPES = ["Round", "Oval", "Emerald", "Cushion", "Pear", "Radiant", "Marquise", "Princess", "Asscher", "Heart"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]; // birthstones (2026-12-07)
  const SHAPE_ICON = {
    Round: '<circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="6"/><path d="M16 4v8M16 20v8M4 16h8M20 16h8M7.5 7.5l6 6M18.5 18.5l6 6M24.5 7.5l-6 6M13.5 18.5l-6 6"/>',
    Oval: '<ellipse cx="16" cy="16" rx="9" ry="13"/><ellipse cx="16" cy="16" rx="4.5" ry="7"/><path d="M16 3v6M16 23v6M7 16h4.5M20.5 16H25"/>',
    Emerald: '<path d="M9 4h14l4 4v16l-4 4H9l-4-4V8z"/><path d="M11 8h10l2 2v12l-2 2H11l-2-2V10z"/><path d="M13 12h6v8h-6z"/>',
    Cushion: '<rect x="5" y="5" width="22" height="22" rx="7"/><rect x="10" y="10" width="12" height="12" rx="4"/><path d="M5 16h5M22 16h5M16 5v5M16 22v5"/>',
    Pear: '<path d="M16 3c6 7 11 12 11 18a11 11 0 0 1-22 0c0-6 5-11 11-18z"/><path d="M16 11c3 4 6 7 6 10a6 6 0 0 1-12 0c0-3 3-6 6-10z"/>',
    Radiant: '<path d="M9 4h14l5 5v14l-5 5H9l-5-5V9z"/><path d="M11 9h10l2 2v10l-2 2H11l-2-2V11z"/><path d="M4 9l5 2M28 9l-5 2M4 23l5-2M28 23l-5-2"/>',
    Marquise: '<path d="M16 3c7 5 10 9 10 13s-3 8-10 13C9 24 6 20 6 16S9 8 16 3z"/><path d="M16 9c3.5 3 5 5 5 7s-1.5 4-5 7c-3.5-3-5-5-5-7s1.5-4 5-7z"/>',
    Princess: '<rect x="5" y="5" width="22" height="22"/><rect x="10" y="10" width="12" height="12"/><path d="M5 5l5 5M27 5l-5 5M5 27l5-5M27 27l-5-5"/>',
    Asscher: '<path d="M10 4h12l6 6v12l-6 6H10l-6-6V10z"/><path d="M12 9h8l3 3v8l-3 3h-8l-3-3v-8z"/><path d="M4 10l5 2M28 10l-5 2M4 22l5-2M28 22l-5-2"/>',
    Heart: '<path d="M16 28S4 19 4 11a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 17-12 17z"/><path d="M16 22s-7-5.5-7-10a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 4.5-7 10-7 10z"/>',
  };
  /* One line of character per shape, for the phone home page's shape strip */
  const SHAPE_NOTE = {
    Round: "The classic, and the brightest sparkle of all.",
    Oval: "Lengthens the finger; soft and modern.",
    Emerald: "Long, clean facets. Quiet, architectural glamour.",
    Cushion: "Pillowed corners with a romantic, vintage glow.",
    Pear: "A teardrop that points, flatters and stands out.",
    Radiant: "Trimmed corners with a round’s fire.",
    Marquise: "Dramatic length; wears larger than its carat.",
    Princess: "Crisp square lines and sharp sparkle.",
    Asscher: "Art Deco step cut, a hall of mirrors.",
    Heart: "For the unabashed romantic.",
  };

  /* ---------- Financing estimate (driven by js/config.js) ---------- */
  function monthly(price, months, apr) {
    const F = S.financing;
    months = months || F.exampleTermMonths;
    apr = apr == null ? F.exampleApr : apr;
    if (!apr) return price / months;
    const r = apr / 100 / 12;
    return (price * r) / (1 - Math.pow(1 + r, -months));
  }
  // Financing is shown nowhere until the owners set financing.offered (Affirm approval pending; staging followed the live site on 2026-12-17)
  const FIN_ON = !!S.financing.offered;
  document.documentElement.classList.toggle("no-fin", !FIN_ON);
  const finLine = (price) => (price == null || !FIN_ON ? "" : `From ${money(Math.ceil(monthly(price)))}/mo*`);

  /* ---------- Category definitions (menus, shop page, chips) ---------- */
  const CATS = {
    engagement: {
      title: "Engagement Rings",
      intro: "Settings in every diamond shape, each made to order in 10K, 14K or 18K gold with a natural or lab-grown center stone from one to five carats.",
      chips: [["Round", "round"], ["Oval", "oval"], ["Emerald", "emerald"], ["Cushion", "cushion"], ["Pear", "pear"], ["Radiant", "radiant"], ["Marquise", "marquise"], ["Princess", "princess"], ["Asscher", "asscher"], ["Heart", "heart"], ["Coloured Stones", "gemstone"], ["Yellow Diamond", "fancy-yellow"]],
      filter: (p) => catOf(p) === "engagement", // the center-stone rings are shown here (2026-12-03)
    },
    wedding: {
      title: "Wedding Bands",
      intro: "Plain gold bands and diamond bands, made in our workshop in 10K, 14K or 18K gold.",
      chips: [["Plain Gold", "gold"], ["Diamond", "diamond"], ["Eternity", "eternity"], ["Baguette", "baguette"], ["Pavé", "pave"], ["Milgrain", "milgrain"], ["Hammered", "hammered"], ["Alternating Pear", "alternating-pear"], ["Coloured Stones", "gemstone"]],
    },
    rings: {
      title: "Rings",
      intro: "Diamond rings and sculpted gold for every day, each made to order in 10K, 14K or 18K.",
      chips: [["Diamond", "accent"], ["Plain Gold", "gold"], ["Signet", "signet"], ["Pavé", "pave"], ["Stacking", "stacking"], ["Bezel", "bezel"], ["Birthstone", "birthstone"]],
      filter: (p) => catOf(p) === "rings", // the center-stone rings moved to Engagement (2026-12-03), signets excepted
    },
    bracelets: {
      title: "Bracelets",
      intro: "Solid gold link bracelets, cuffs and diamond bracelets in 10K, 14K or 18K gold, in 7, 7.5 or 8 inches.",
      chips: [["Link", "gold"], ["Cuffs", "cuff"], ["Diamond", "diamond"], ["Tennis", "tennis"], ["Cuban", "cuban"], ["Rainbow", "rainbow"], ["Coloured Stones", "gemstone"], ["Yellow Diamond", "fancy-yellow"]],
    },
    chains: {
      title: "Necklaces & Chains",
      intro: "Diamond pendants, tennis necklaces and solid gold chains, never hollow, each made to order in 10K, 14K or 18K gold.",
      chips: [["Pendants", "pendant"], ["Birthstone", "birthstone"], ["Tennis", "tennis"], ["Diamond", "diamond"], ["Chains", "chain"], ["Fine Chains", "fine"], ["Men's Chains", "mens"], ["Plain Gold", "gold"], ["Cuban", "cuban"], ["Rope", "rope"], ["Paperclip", "paperclip"], ["Franco", "franco"]],
    },
    earrings: {
      // 2026-12-06: made in house like the rings; studs and drops with a carat choice for the pair, hoops, huggies and plain gold
      title: "Earrings",
      intro: "Diamond studs in every shape, hoops, huggies and drops, each pair made to order in 10K, 14K or 18K gold.",
      chips: [["Studs", "stud"], ["Hoops", "hoop"], ["Huggies", "huggie"], ["Drops", "drop"], ["Halo", "halo"], ["Plain Gold", "gold"], ["Coloured Stones", "gemstone"], ["Yellow Diamond", "fancy-yellow"], ["Birthstone", "birthstone"]],
    },
    watches: {
      // 2026-12-03: the houses' watches, men's and women's; priced on inquiry since 2026-12-06 (catalog inquire: true), no figure shown
      title: "Watches",
      intro: "Rolex, Patek Philippe and Cartier watches for men and women, each checked by our watchmaker before it is offered.",
      chips: [["Rolex", "rolex"], ["Patek Philippe", "patek"], ["Cartier", "cartier"], ["Men's", "men"], ["Women's", "women"]],
    },
    all: { title: "All Jewelry", intro: "Every design we make, priced at today's gold.", chips: [], filter: (p) => p.cat !== "watches" },
  };
  const inCat = (p, cat) => (CATS[cat] && CATS[cat].filter ? CATS[cat].filter(p) : p.cat === cat);
  /* Where a piece is shown (2026-12-03): the owners' ten center-stone "rings" (RG-001..010) are sold with the engagement rings;
     their catalog category stays "rings" so they keep pricing exactly as the workbook does. */
  const catOf = (p) => (p.cat === "rings" && p.cls === "center" && !p.tags.includes("signet") && !p.tags.includes("birthstone") ? "engagement" : p.cat); // a signet is an everyday ring (the Flare Radiant Signet, 2026-12-03); so is a birthstone ring (2026-12-07)
  // A listing's address. On the live hosts a listing that has a page of its own (js/config.js shopPages: engagement-rings,
  // tennis-bracelets …) is linked at that address, so search engines find the category pages from every menu (2026-12-14);
  // a listing with extra parameters, and every listing on staging, keeps the shop?cat= form.
  const SLUG_OF = {};
  Object.entries(S.shopPages || {}).forEach(([slug, d]) => { SLUG_OF[`${d.cat}|${d.tag || ""}`] = slug; });
  const shopUrl = (cat, tag, extra) => (LIVE_HOST && !extra && SLUG_OF[`${cat}|${tag || ""}`]) || `shop?cat=${cat}${tag ? "&tag=" + tag : ""}${extra || ""}`;

  const NAV = [
    // 2026-12-07: the header reorganised in the manner of beyondcarat.com — nine tabs, each menu at most four columns and a promo card;
    // a Shop by Shape column with icons, Shop by Style, Shop by Stone (diamond, yellow diamond, the coloured stones, birthstones) and services.
    // Links are plain shop URLs (cat + tag), so nothing a bookmark or an old link points at has moved; megaHTML drops a link no piece answers to.
    {
      label: "Engagement", cat: "engagement", feature: "seraphina-cushion-halo-ring",
      cols: [
        { title: "Shop by Shape", shapes: true, links: SHAPES.map((sh) => [sh, sh.toLowerCase()]), all: ["Shop all engagement rings", shopUrl("engagement")] },
        // 2026-12-10: the styles in the order the trade sells them (brilliantearth.com, bluenile.com lead the same way), the pavé, side-stone and twist settings added
        { title: "Shop by Style", links: [["Solitaire", "solitaire"], ["Hidden Halo", "hidden-halo"], ["Halo", "halo"], ["Three-Stone", "three-stone"], ["Pavé", "pave"], ["Side Stones", "side-stones"], ["Bezel", "bezel"], ["Cathedral", "cathedral"], ["Vintage", "vintage"], ["East-West", "east-west"], ["Toi et Moi", "toi-et-moi"], ["Split Shank", "split-shank"], ["Twist", "twist"], ["Bypass", "bypass"]] },
        { title: "Shop by Stone", raw: [["Diamond", shopUrl("engagement", "diamond")], ["Lab-Grown Diamond", shopUrl("engagement", "diamond", "&dia=Lab")], ["Natural Diamond", shopUrl("engagement", "diamond", "&dia=Natural")], ["Yellow Diamond", shopUrl("engagement", "fancy-yellow")], ["Sapphire", shopUrl("engagement", "sapphire")], ["Emerald", shopUrl("engagement", "green-emerald")], ["Ruby", shopUrl("engagement", "ruby")], ["Pink Sapphire", shopUrl("engagement", "pink-sapphire")], ["Aquamarine", shopUrl("engagement", "aquamarine")], ["Morganite", shopUrl("engagement", "morganite")]], all: ["All coloured stones", shopUrl("engagement", "gemstone")] },
        { title: "Featured", raw: [["Under $2,500", shopUrl("engagement", "", "&max=2500")], ["Under $5,000", shopUrl("engagement", "", "&max=5000")], ["Two Carats and Up", shopUrl("engagement", "", "&ct=2-5")], ["Design Your Own Ring", "custom-design"], ["Ring Sizing", "diamond-education#sizing"], ["The 4Cs", "diamond-education#4cs"], ["Natural or Lab-Grown", "diamond-education"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Engagement rings", text: "Every ring in 10K, 14K or 18K gold, with a natural or lab-grown center from one to five carats.", href: shopUrl("engagement"), cta: "Start with a shape" },
    },
    {
      label: "Wedding", cat: "wedding", feature: "infinity-full-eternity-band",
      cols: [
        // 2026-12-10: in the manner of the Engagement menu — diamond bands first in selling order, lab or natural, price points
        { title: "Diamond Bands", links: [["All Diamond Bands", "diamond"], ["Eternity", "eternity"], ["Half Eternity", "half-eternity"], ["Three-Quarter", "three-quarter"], ["Pavé", "pave"], ["Baguette", "baguette"], ["Alternating Pear", "alternating-pear"], ["Channel", "channel"], ["Curved", "curved"], ["Stacking", "stacking"]] },
        { title: "Plain Gold", links: [["All Plain Bands", "gold"], ["Comfort Fit", "comfort"], ["Milgrain", "milgrain"], ["Hammered", "hammered"], ["Brushed", "brushed"], ["Knife Edge", "knife-edge"], ["Men's Bands", "mens"]] },
        { title: "Shop by Stone", raw: [["Diamond", shopUrl("wedding", "diamond")], ["Lab-Grown Diamond", shopUrl("wedding", "diamond", "&dia=Lab")], ["Natural Diamond", shopUrl("wedding", "diamond", "&dia=Natural")], ["Yellow Diamond", shopUrl("wedding", "fancy-yellow")], ["Sapphire", shopUrl("wedding", "sapphire")], ["Emerald", shopUrl("wedding", "green-emerald")], ["Ruby", shopUrl("wedding", "ruby")], ["Rainbow", shopUrl("wedding", "rainbow")]], all: ["All gemstone bands", shopUrl("wedding", "gemstone")] },
        { title: "Featured", raw: [["All Wedding Bands", shopUrl("wedding")], ["Under $1,000", shopUrl("wedding", "", "&max=1000")], ["Under $2,500", shopUrl("wedding", "", "&max=2500")], ["Matching Bands", "custom-design"], ["Ring Sizing", "diamond-education#sizing"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Wedding bands", text: "We shape any band to sit flush against your engagement ring.", href: "custom-design", cta: "Custom design" },
    },
    {
      // everyday rings have their own tab (2026-12-07); until now they hid in the Wedding menu
      label: "Rings", cat: "rings", feature: "nova-pave-dome-ring",
      cols: [
        // 2026-12-10: styles in the order they sell (stacking and diamond bands first), a Shop by Stone column, price points in Featured
        { title: "Shop by Style", links: [["Stacking Rings", "stacking"], ["Diamond Bands", "pave"], ["Bezel", "bezel"], ["Solitaire", "solitaire"], ["Statement", "statement"], ["Dome", "dome"], ["Signets", "signet"], ["Cluster", "cluster"], ["Cocktail", "cocktail"], ["Crossover", "crossover"], ["Twist", "twist"], ["Plain Gold", "gold"]] },
        { title: "Shop by Stone", links: [["Diamond", "diamond"], ["Birthstones", "birthstone"], ["Sapphire", "sapphire"], ["Emerald", "green-emerald"], ["Ruby", "ruby"], ["Yellow Diamond", "fancy-yellow"], ["All Coloured Stones", "gemstone"]] },
        { title: "Birthstone Rings", two: true, links: MONTHS.map((m) => [m, m.toLowerCase()]), all: ["All birthstone rings", shopUrl("rings", "birthstone")] },
        { title: "Featured", raw: [["All Rings", shopUrl("rings")], ["Under $1,000", shopUrl("rings", "", "&max=1000")], ["Under $2,500", shopUrl("rings", "", "&max=2500")], ["Lab-Grown Diamonds", shopUrl("rings", "diamond", "&dia=Lab")], ["Ring Sizing", "diamond-education#sizing"], ["Custom Design", "custom-design"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Rings", text: "Diamond rings, signets, stacking rings and sculpted gold, each made to order in 10K, 14K or 18K.", href: shopUrl("rings"), cta: "Shop rings" },
    },
    {
      // 2026-12-06: the earrings department, made in house; studs by shape swap between sister designs as the engagement rings do
      label: "Earrings", cat: "earrings", feature: "seraphine-round-halo-studs",
      cols: [
        { title: "Studs by Shape", shapes: true, links: SHAPES.map((sh) => [sh, sh.toLowerCase()]), all: ["Shop all earrings", shopUrl("earrings")] },
        // 2026-12-10: styles in selling order, lab or natural, price points
        { title: "Shop by Style", links: [["Studs", "stud"], ["Halo", "halo"], ["Bezel", "bezel"], ["Hoops", "hoop"], ["Huggies", "huggie"], ["Drops", "drop"], ["Climbers", "climber"], ["Front-Back", "front-back"], ["Ear Cuffs", "ear-cuff"], ["Chandeliers", "chandelier"], ["Ear Jackets", "jacket"], ["Plain Gold", "gold"]] },
        { title: "Shop by Stone", raw: [["Diamond", shopUrl("earrings", "diamond")], ["Lab-Grown Diamond", shopUrl("earrings", "diamond", "&dia=Lab")], ["Natural Diamond", shopUrl("earrings", "diamond", "&dia=Natural")], ["Yellow Diamond", shopUrl("earrings", "fancy-yellow")], ["Sapphire", shopUrl("earrings", "sapphire")], ["Emerald", shopUrl("earrings", "green-emerald")], ["Ruby", shopUrl("earrings", "ruby")], ["Birthstones", shopUrl("earrings", "birthstone")]], all: ["All coloured stones", shopUrl("earrings", "gemstone")] },
        { title: "Featured", raw: [["All Earrings", shopUrl("earrings")], ["Under $1,000", shopUrl("earrings", "", "&max=1000")], ["Under $2,500", shopUrl("earrings", "", "&max=2500")], ["One Carat and Up, the Pair", shopUrl("earrings", "stud", "&ct=1-3")], ["Natural or Lab-Grown", "diamond-education"], ["Custom Earrings", "custom-design"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Earrings", text: "Diamond studs in every shape from half a carat to three carats the pair, hoops and huggies, each made to order in 10K, 14K or 18K gold.", href: shopUrl("earrings", "stud"), cta: "Shop studs" },
    },
    {
      // 2026-12-03: the menu leads with the tennis range and keeps the link bracelets and cuffs a click away; the tab reads Bracelets since 2026-12-07
      label: "Bracelets", cat: "bracelets", feature: "palais-emerald-cut-tennis-bracelet",
      cols: [
        { title: "Tennis by Shape", shapes: true, raw: SHAPES.map((sh) => [sh, shopUrl("bracelets", "tennis", "&shape=" + sh)]), all: ["Shop all tennis bracelets", shopUrl("bracelets", "tennis")] },
        // 2026-12-10: styles in selling order, lab or natural, price points
        { title: "Shop by Style", links: [["Tennis", "tennis"], ["Bezel Set", "bezel"], ["East-West", "east-west"], ["Alternating Cuts", "alternating"], ["Graduated", "graduated"], ["Double Row", "double-row"], ["Dainty", "dainty"], ["Bold", "bold"], ["Cuban", "cuban"], ["Link Bracelets", "gold"], ["Cuffs", "cuff"]] },
        { title: "Shop by Stone", raw: [["Diamond", shopUrl("bracelets", "diamond")], ["Lab-Grown Diamond", shopUrl("bracelets", "diamond", "&dia=Lab")], ["Natural Diamond", shopUrl("bracelets", "diamond", "&dia=Natural")], ["Yellow Diamond", shopUrl("bracelets", "fancy-yellow")], ["Rainbow", shopUrl("bracelets", "rainbow")], ["Sapphire", shopUrl("bracelets", "sapphire")], ["Emerald", shopUrl("bracelets", "green-emerald")], ["Ruby", shopUrl("bracelets", "ruby")], ["Pink Sapphire", shopUrl("bracelets", "pink-sapphire")]], all: ["All coloured stones", shopUrl("bracelets", "gemstone")] },
        { title: "Featured", raw: [["All Bracelets", shopUrl("bracelets")], ["Under $3,000", shopUrl("bracelets", "", "&max=3000")], ["Under $5,000", shopUrl("bracelets", "", "&max=5000")], ["Natural or Lab-Grown", "diamond-education"], ["Custom Design", "custom-design"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Tennis bracelets", text: "Tennis bracelets in every diamond shape, in 7, 7.5 or 8 inches, each with a box clasp and safety catch.", href: shopUrl("bracelets", "tennis"), cta: "Shop tennis bracelets" },
    },
    {
      label: "Necklaces", cat: "chains", feature: "eudora-pear-swinging-halo-pendant",
      cols: [
        { title: "Pendants by Shape", shapes: true, raw: SHAPES.map((sh) => [sh, shopUrl("chains", "pendant", "&shape=" + sh)]), all: ["Shop all necklaces", shopUrl("chains")] },
        // 2026-12-10: one Style column, pendants first and the chain types after them (as the page itself now orders), lab or natural, price points
        { title: "Shop by Style", links: [["Pendants", "pendant"], ["Solitaire", "solitaire"], ["Halo", "halo"], ["Bezel", "bezel"], ["Three-Stone", "three-stone"], ["Station", "station"], ["Tennis Necklaces", "tennis"], ["Drops", "drop"], ["Fine Chains", "fine"], ["Men's Chains", "mens"]] }, // the chain types (Cuban, rope …) are filters on those two pages, not menu lines (the owners, 2026-12-10)
        { title: "Shop by Stone", raw: [["Diamond", shopUrl("chains", "diamond")], ["Lab-Grown Diamond", shopUrl("chains", "diamond", "&dia=Lab")], ["Natural Diamond", shopUrl("chains", "diamond", "&dia=Natural")], ["Birthstones", shopUrl("chains", "birthstone")], ["Sapphire", shopUrl("chains", "sapphire")], ["Emerald", shopUrl("chains", "green-emerald")], ["Ruby", shopUrl("chains", "ruby")]], all: ["All coloured stones", shopUrl("chains", "gemstone")] },
        { title: "Featured", raw: [["All Necklaces", shopUrl("chains")], ["Under $1,000", shopUrl("chains", "", "&max=1000")], ["Under $2,500", shopUrl("chains", "", "&max=2500")], ["Two Carats", shopUrl("chains", "pendant", "&ct=2-2")], ["Natural or Lab-Grown", "diamond-education"], ["Custom Design", "custom-design"], ...(FIN_ON ? [["Financing", "financing"]] : []), ["Book an Appointment", "visit#appointment"]] },
      ],
      promo: { title: "Pendants and chains", text: "A pendant in every shape on a fine chain in 16, 18 or 20 inches, and solid gold chains that are never hollow.", href: shopUrl("chains", "pendant"), cta: "Shop pendants" },
    },
    {
      // coloured stones and birthstones across every department (2026-12-07); the tab opens the whole gemstone range
      label: "Gemstones", cat: "gemstones", href: shopUrl("all", "gemstone"), allLabel: "Shop all coloured stones", feature: "prism-rainbow-sapphire-tennis-bracelet",
      cols: [
        { title: "Shop by Stone", raw: [["Sapphire", "sapphire"], ["Emerald", "green-emerald"], ["Ruby", "ruby"], ["Pink Sapphire", "pink-sapphire"], ["Teal Sapphire", "teal-sapphire"], ["Aquamarine", "aquamarine"], ["Morganite", "morganite"], ["Yellow Diamond", "fancy-yellow"]].map(([l, t]) => [l, shopUrl("all", t)]), all: ["All coloured stones", shopUrl("all", "gemstone")] },
        { title: "Birthstones", two: true, raw: MONTHS.map((m) => [m, shopUrl("all", m.toLowerCase())]), all: ["All birthstones", shopUrl("all", "birthstone")] },
        { title: "Collections", raw: [["Rainbow", "rainbow"], ["Ombré", "ombre"], ["Alternating Pear", "alternating-pear"], ["Sapphire, Ruby and Emerald", "multi-gem"], ["Fancy Yellow Diamonds", "fancy-yellow"]].map(([l, t]) => [l, shopUrl("all", t)]) },
        { title: "Shop by Piece", raw: [["Gemstone Rings", shopUrl("engagement", "gemstone")], ["Birthstone Rings", shopUrl("rings", "birthstone")], ["Gemstone Bands", shopUrl("wedding", "gemstone")], ["Gemstone Bracelets", shopUrl("bracelets", "gemstone")], ["Gemstone Earrings", shopUrl("earrings", "gemstone")], ["Birthstone Pendants", shopUrl("chains", "birthstone")]] },
      ],
      promo: { title: "Coloured stones", text: "Sapphires, emeralds, rubies and the birthstone of every month, set in our workshop in 10K, 14K or 18K gold.", href: shopUrl("all", "gemstone"), cta: "Shop coloured stones" },
    },
    {
      // 2026-12-03: the watch department, by house and by who wears it
      label: "Watches", cat: "watches", feature: "rolex-datejust-41-126334",
      cols: [
        { title: "Rolex", raw: [["All Rolex", shopUrl("watches", "rolex")], ["Men's Rolex", shopUrl("watches", "rolex", "&for=Men")], ["Women's Rolex", shopUrl("watches", "rolex", "&for=Women")], ["Submariner", shopUrl("watches", "rolex", "&model=Submariner")], ["Datejust", shopUrl("watches", "rolex", "&model=Datejust")], ["GMT-Master II", shopUrl("watches", "rolex", "&model=GMT-Master")], ["Day-Date", shopUrl("watches", "rolex", "&model=Day-Date")]] },
        { title: "Patek Philippe", raw: [["All Patek Philippe", shopUrl("watches", "patek")], ["Men's Patek Philippe", shopUrl("watches", "patek", "&for=Men")], ["Women's Patek Philippe", shopUrl("watches", "patek", "&for=Women")], ["Nautilus", shopUrl("watches", "patek", "&model=Nautilus")], ["Aquanaut", shopUrl("watches", "patek", "&model=Aquanaut")], ["Calatrava", shopUrl("watches", "patek", "&model=Calatrava")], ["Twenty~4", shopUrl("watches", "patek", "&model=Twenty~4")]] },
        { title: "Cartier", raw: [["All Cartier", shopUrl("watches", "cartier")], ["Men's Cartier", shopUrl("watches", "cartier", "&for=Men")], ["Women's Cartier", shopUrl("watches", "cartier", "&for=Women")], ["Santos", shopUrl("watches", "cartier", "&model=Santos")], ["Tank", shopUrl("watches", "cartier", "&model=Tank")], ["Ballon Bleu", shopUrl("watches", "cartier", "&model=Ballon Bleu")], ["Panthère", shopUrl("watches", "cartier", "&model=Panthère")]] },
        { title: "Shop by", raw: [["Men's Watches", shopUrl("watches", "men")], ["Women's Watches", shopUrl("watches", "women")], ["Steel", shopUrl("watches", "steel")], ["Gold", shopUrl("watches", "gold")], ["Diamond Set", shopUrl("watches", "diamond")], ["All Watches", shopUrl("watches")]] },
      ],
      promo: { title: "Watches", text: "Rolex, Patek Philippe and Cartier for men and women, each inspected by our watchmaker and offered with its box and papers wherever stated.", href: shopUrl("watches"), cta: "Shop watches" },
    },
    {
      // About (2026-12-03): a page menu rather than a shop menu, in the manner of beyondcarat.com's; every link is a page or anchor this site has
      label: "About", cat: "about", href: "our-story", allLabel: "Our Story",
      cols: [
        { title: "About Us", raw: [["Our Story", "our-story"]] },
        { title: "Contact", raw: [["Contact Us", "visit"], ["Book an Appointment", "visit#appointment"], [`Call ${S.contact.phone}`, `tel:+1${S.contact.phone.replace(/\D/g, "")}`]] },
        { title: "Support", raw: [...(FIN_ON ? [["Financing", "financing"]] : []), ["Ring Sizing & Care", "diamond-education#sizing"], ["Services & Repairs", "visit#services"], ["Custom Design", "custom-design"]] },
        { title: "Education", raw: [["Natural or Lab-Grown", "diamond-education"], ["The 4Cs", "diamond-education#4cs"], ["Diamond Shapes", "diamond-education#shapes"], ["Questions", "diamond-education#questions"]] },
      ],
    },
  ];
  const navHref = (n) => n.href || shopUrl(n.cat); // a menu item is a shop category unless it names its own page

  /* ---------- Line-art placeholders, shown until a piece has an image ---------- */
  const ART = {
    ring: '<circle cx="60" cy="74" r="29"/><circle cx="60" cy="74" r="24"/><path d="M47 33h26l8 9-21 19-21-19z"/><path d="M39 42h42M53 33l7 28 7-28M47 33l6 9 7-9 7 9 6-9"/>',
    band: '<circle cx="60" cy="60" r="34"/><circle cx="60" cy="60" r="26"/><path d="M36 36q24-14 48 0" opacity=".5"/>',
    necklace: '<path d="M24 22q36 82 72 0"/><path d="M28 22q32 72 64 0" opacity=".45"/><path d="M60 64l7 9-7 13-7-13z"/>',
    pendant: '<path d="M26 18q34 62 68 0"/><circle cx="60" cy="52" r="3"/><path d="M60 55l11 13-11 22-11-22z"/><path d="M49 68h22" />',
    chain: '<path d="M22 20q38 96 76 0" stroke-width="5" stroke-dasharray="7 4"/><path d="M22 20q38 96 76 0" stroke="#0a0a09" stroke-width="2.4" stroke-dasharray="7 4"/>',
    earrings: '<circle cx="40" cy="34" r="7"/><path d="M40 41v9"/><path d="M40 50q-12 18 0 30 12-12 0-30z"/><circle cx="80" cy="34" r="7"/><path d="M80 41v9"/><path d="M80 50q-12 18 0 30 12-12 0-30z"/>',
    bracelet: '<ellipse cx="60" cy="60" rx="40" ry="26" stroke-width="6" stroke-dasharray="1 8.2"/><ellipse cx="60" cy="60" rx="45" ry="31" opacity=".45"/><ellipse cx="60" cy="60" rx="35" ry="21" opacity=".45"/>',
    watch: '<path d="M46 34l3-22h22l3 22M46 86l3 22h22l3-22"/><circle cx="60" cy="60" r="27"/><circle cx="60" cy="60" r="21"/><path d="M60 46v14l9 6M87 56h4v8h-4"/>',
  };
  const placeholder = (type) => `<div class="ph" aria-hidden="true"><svg viewBox="0 0 120 120">${ART[type] || ART.ring}</svg></div>`;

  /* Photo 1 (the ivory master) first; the home page's Signature Designs keep the ivory look (owners, 2026-11-28). */
  const ivoryFirst = (imgs) => {
    const i = imgs.findIndex((src) => /\/1\.[a-z]+$/i.test(src));
    return i > 0 ? [imgs[i], ...imgs.slice(0, i), ...imgs.slice(i + 1)] : imgs;
  };

  function mediaHTML(p, opts = {}) {
    let imgs = imagesFor(p.id, opts.color);
    if (!imgs.length) return placeholder(p.type);
    if (opts.ivory) imgs = ivoryFirst(imgs);
    const first = `<img src="${small(imgs[0])}" alt="${esc(p.name)}" ${opts.eager ? "" : 'loading="lazy"'}>`;
    const second = opts.hover && imgs[1] ? `<img class="alt" src="${small(imgs[1])}" alt="" loading="lazy">` : "";
    return first + second;
  }

  /* Prices: the lowest configuration of each piece, computed by js/pricing.js and cached until the gold price changes */
  const priceCache = new Map();
  function priceRange(p, limits) {
    const key = limits ? p.id + "|" + JSON.stringify(limits) : p.id;
    if (!priceCache.has(key)) priceCache.set(key, window.JW_PRICE.range(p, limits));
    return priceCache.get(key);
  }
  const priceFrom = (p) => priceRange(p).from;
  const resetPrices = () => priceCache.clear();

  function specLine(p) {
    // One line under the card name; the karat choice is made on the product page, so it is not named here
    if (p.type === "watch") return `${p.caseMm} mm · ${p.material.replace(/^Stainless steel$/, "Steel").replace(/^18K /, "")} · ${p.gender === "Men" ? "Men's" : "Women's"}`;
    // a coloured stone or fancy yellow piece (2026-12-07) names its stone
    const G = window.JW_PRICE.gemOf(p), share = window.JW_PRICE.gemShare(p);
    const stones = G ? G.plural : "diamonds";
    if (p.type === "earrings" && p.carats) return `${p.shape} ${stones}, ${p.carats[0]}–${p.carats[p.carats.length - 1]} ct the pair`; // 2026-12-06: the carat choice is the pair's total
    if (p.carats) return `${p.shape} ${G ? G.label.toLowerCase() : p.type === "pendant" ? "diamond" : "center"}, ${p.carats[0]}–${p.carats[p.carats.length - 1]} ct`;
    if (p.accentCtw) return `${p.accentCtw.toFixed(2)} ctw ${G ? (share >= 1 ? stones : `${stones} and diamonds`) : "diamonds"}`;
    return `Solid gold, about ${grams(p.goldG)}`;
  }

  const COLORS = ["Yellow", "White", "Rose"];
  const cardColor = new Map(); // piece id -> the gold colour picked on its card; kept while the list is drawn again (filters, sorting, a new gold price)
  const colorOf = (p) => { const c = cardColor.get(p.id); return c && IMAGES[p.id] && IMAGES[p.id][c] ? c : "Yellow"; };
  function swatchesHTML(p, opts) { // the gold colours a piece is photographed in, on every product card (phones since 2026-12-06, everywhere since 2026-12-17)
    const set = IMAGES[p.id];
    if (!set || Array.isArray(set)) return "";
    const on = colorOf(p);
    const dots = COLORS.filter((c) => set[c] && set[c].length).map((c) => {
      const imgs = opts && opts.ivory ? ivoryFirst(set[c]) : set[c];
      return `<i class="cswatch cswatch--${c.toLowerCase()}${c === on ? " on" : ""}" role="button" tabindex="0" aria-label="${c} gold" aria-pressed="${c === on}" title="${c} gold" data-id="${p.id}" data-color="${c}" data-src="${small(imgs[0])}"${imgs[1] ? ` data-alt="${small(imgs[1])}"` : ""}></i>`;
    });
    return dots.length > 1 ? `<span class="card-swatches">${dots.join("")}</span>` : "";
  }
  function productCard(p, limits, opts) {
    const r = priceRange(p, limits) || priceRange(p);
    const badge = p.badge ? `<span class="badge">${esc(p.badge)}</span>` : "";
    const price = r.inquire ? '<span class="inquire">Inquire for pricing</span>' : r.single ? `<span>${money(r.from)}</span>` : `<span><em class="from">From</em>${money(r.from)}</span>`; // watches (2026-12-06): no figure
    const color = colorOf(p); // the name and the price only, no carats or weights (2026-12-17, the owners)
    return `<a class="card" href="${productUrl(p.id, color === "Yellow" ? "" : `color=${color}`)}">
      <div class="card-media">${badge}${mediaHTML(p, Object.assign({ color }, opts))}</div>
      <div class="card-body">
        <div class="card-name">${esc(p.name)}</div>
        ${swatchesHTML(p, opts)}
        <div class="card-price">${price}</div>
        ${FIN_ON ? `<div class="card-fin">${finLine(r.from)}</div>` : ""}
      </div>
    </a>`;
  }

  /* ---------- Shopping bag (saved in the browser) ---------- */
  const BAG_KEY = "jw_bag_v2";
  const SHIP_KEY = "jw_ship_state"; // where the order is delivered, for the sales-tax line (2026-12-12); Stripe collects the full address
  const US_STATES = [["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"], ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"], ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"], ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"], ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"], ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"], ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"], ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"], ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"], ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"]];
  const TAX = S.tax || { state: "NY", stateName: "New York", percent: 8.75 };
  const cents = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const sum = (n) => (Number.isInteger(Math.round(n * 100) / 100) ? money(n) : cents(n)); // whole dollars as elsewhere, cents only when tax makes them
  const Bag = {
    items: (() => {
      try { return JSON.parse(localStorage.getItem(BAG_KEY)) || []; } catch (e) { return []; }
    })(),
    save() {
      try { localStorage.setItem(BAG_KEY, JSON.stringify(this.items)); } catch (e) { /* private mode */ }
      renderBag();
    },
    state() { try { return localStorage.getItem(SHIP_KEY) || TAX.state; } catch (e) { return TAX.state; } },
    setState(v) { try { localStorage.setItem(SHIP_KEY, v); } catch (e) { /* private mode */ } renderBag(); },
    tax(total) { return this.state() === TAX.state ? Math.round(total * TAX.percent) / 100 : 0; },
    // price and variant SKU are those quoted when the piece was added (today's gold); choice (2026-12-11) is the
    // configuration itself, so the checkout can price the line again on the server
    add(id, opts = "", price, vsku, choice) {
      const line = this.items.find((l) => l.id === id && l.opts === opts);
      if (line) { line.qty += 1; line.price = price; line.vsku = vsku; if (choice) line.choice = choice; }
      else this.items.push({ id, opts, qty: 1, price, vsku, choice: choice || undefined });
      this.save();
    },
    clear() { this.items = []; this.save(); },
    lines() { return this.items.map((l) => ({ ...l, p: getProduct(l.id) })).filter((l) => l.p).map((l) => ({ ...l, price: l.price || priceFrom(l.p) || null })); },
    count() { return this.lines().reduce((n, l) => n + l.qty, 0); },
    total() { return this.lines().reduce((n, l) => n + l.qty * (l.price || 0), 0); }, // a watch priced on inquiry counts nothing
    // The reservation email (2026-12-12): the lines as configured, the subtotal and the day's gold line, then the
    // customer's details and the way they mean to pay. The product page passes a single line for the piece shown.
    reserveMail(lines, purchase = false) { // purchase: the plain request used when the bag cannot be paid online
      const total = lines.reduce((n, l) => n + l.qty * (l.price || 0), 0);
      return [
        `Hello ${S.brand},`, "", purchase ? "I would like to purchase the following:" : "Please reserve the following for me:", "",
        ...lines.map((l) => `- ${l.p.name} (${l.vsku || l.p.sku})${l.opts ? ", " + l.opts : ""}, qty ${l.qty}: ${l.price == null ? "on inquiry" : money(l.price * l.qty)}`),
        "", `Subtotal: ${money(total)} (sales tax to be added)`, `Quoted at ${window.JW_PRICE.goldLine()}`, "",
        ...(purchase ? [] : ["I would like to pay by: bank transfer / in the showroom", ""]), "Name:", "Phone:", "Best day and time to visit or be called:",
        ...(FIN_ON ? ["I am interested in financing: yes / no"] : []),
      ].join("\n");
    },
  };

  function renderBag() {
    const body = $("#bagBody");
    if (!body) return;
    const lines = Bag.lines();
    const count = Bag.count();
    const badge = $("#bagCount");
    if (badge) { badge.textContent = count; badge.hidden = !count; }
    if (!lines.length) {
      body.innerHTML = `<div class="bag-empty"><p>Your bag is empty.</p><a class="link-arrow" href="${shopUrl("all")}">Shop all jewelry</a></div>`;
      $("#bagFoot").hidden = true;
      return;
    }
    body.innerHTML = lines
      .map((l, i) => `<div class="bag-line">
          <a class="thumb" href="${productUrl(l.p.id)}">${mediaHTML(l.p)}${l.p.variantOf && pictured(l.p).shape !== l.p.shape ? `<img class="thumb-stone" src="${(window.STOCK || {})[`shape-${l.p.shape.toLowerCase()}`] || ""}" alt="${esc(l.p.shape)} cut diamond">` : ""}</a>
          <div>
            <h4><a href="${productUrl(l.p.id)}">${esc(l.p.name)}</a></h4>
            <div class="meta">${esc(l.opts)}</div>
            <div class="qty"><button data-bag="dec" data-i="${i}" aria-label="Decrease quantity">–</button><span>${l.qty}</span><button data-bag="inc" data-i="${i}" aria-label="Increase quantity">+</button></div>
            <button class="remove" data-bag="rm" data-i="${i}">Remove</button>
          </div>
          <div class="price">${l.price == null ? "On inquiry" : money(l.price * l.qty)}</div>
        </div>`)
      .join("");
    const total = Bag.total();
    const OVER = window.JW_PRICE.INPUTS.inquireOverUsd; // 2026-12-26 (the owners): a piece over $10,000 is sold by inquiry, not through the cart
    const payable = Checkout.ready && lines.every((l) => l.price != null && !(l.price > OVER)); // a watch priced on inquiry, or a piece over the limit, keeps the bag on the email request
    const mail = Bag.reserveMail(lines, !payable);
    // Reserve (2026-12-12, the owners): a customer paying by bank transfer or in the showroom asks the shop to set the
    // piece aside; the request goes to the inquiry address with the bag as configured. A bag that cannot be paid online
    // (a watch on inquiry, or card payment off) uses the same email as its only way to buy.
    const mailBtn = `<a class="btn ${payable ? "" : "btn--gold "}btn--block" href="mailto:${esc(S.contact.email)}?subject=${encodeURIComponent(payable ? "Reservation request" : "Purchase request")}&body=${encodeURIComponent(mail)}">${payable ? "Reserve to pay in the showroom" : "Request to purchase"}</a>`;
    $("#bagFoot").hidden = false;
    $("#bagFoot").innerHTML = `
      ${payable && !Checkout.autoTax ? `<label class="bag-ship"><span>Deliver to</span><select class="select" id="bagState" aria-label="Delivery state">${US_STATES.map(([c, n]) => `<option value="${c}"${c === Bag.state() ? " selected" : ""}>${n}</option>`).join("")}</select></label>` : ""}
      <div class="bag-total${payable && !Checkout.autoTax ? " bag-total--sub" : ""}"><span>Subtotal</span><strong>${money(total)}</strong></div>
      ${payable && Checkout.autoTax ? `<div class="bag-tax"><span>Sales tax is calculated at checkout from your delivery address.</span></div>` : ""}
      ${payable && !Checkout.autoTax ? `<div class="bag-tax"><span>Sales tax${Bag.state() === TAX.state ? ` (${esc(TAX.stateName)}, ${TAX.percent}%)` : ""}</span><b>${Bag.state() === TAX.state ? sum(Bag.tax(total)) : `none outside ${esc(TAX.stateName)}`}</b></div>
      <div class="bag-total bag-total--due"><span>Total</span><strong>${sum(total + Bag.tax(total))}</strong></div>` : ""}
      ${FIN_ON ? `<div class="bag-fin">or ${finLine(total).toLowerCase()} with financing. <a class="text-link" href="financing">Details</a></div>` : ""}
      ${payable ? `<button type="button" class="btn btn--gold btn--block" id="bagPay">Pay by card</button><p class="bag-note bag-note--pay" id="bagPayNote">Secure checkout by Stripe. Card, Apple Pay or Google Pay; shipping details are taken there, where you can also choose hand delivery by our jeweler ($500 in the tri-state area, $2,000 beyond it).</p>` : ""}
      ${mailBtn}
      <p class="bag-note">${payable ? `Prefer to pay by bank transfer or in person? Reserve and a jeweler sets the piece aside and writes back within one business day with the transfer details or a showroom time.` : Checkout.ready ? `A piece priced or sold on inquiry is in your bag. Send us your bag and a jeweler will quote it and arrange payment.` : `Online card payment is not open yet. Send us your bag and a jeweler will confirm sizing, timing and payment.`} You can also call ${esc(S.contact.phone)}.</p>`;
    if (Checkout.ready == null) Checkout.check(); // first open: ask the API once whether card payment is on, then draw again
  }

  /* ---------- Card payment (2026-12-11): Stripe Checkout through the payments API; every line is priced again on the server ---------- */
  const PAY_API = (() => { // local testing only (the site served from localhost): ?api=http://localhost:8787 is remembered for the session, as for the design studio
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return S.paymentsApi;
    try {
      const param = new URLSearchParams(location.search).get("api");
      if (param && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(param)) sessionStorage.setItem("jw_api", param);
      return sessionStorage.getItem("jw_api") || S.paymentsApi;
    } catch (e) { return S.paymentsApi; }
  })();
  const Checkout = {
    ready: PAY_API ? null : false, // null = not asked yet
    async check() {
      if (!PAY_API) return;
      this.ready = false;
      try {
        const r = await fetch(`${PAY_API}/api/checkout?status=1`, { cache: "no-store" });
        const j = r.ok ? await r.json() : {};
        this.ready = !!j.ready;
        this.autoTax = !!j.tax; // Stripe Tax on: tax comes from the address Stripe collects, the bag asks no state
      } catch (e) { this.ready = false; }
      renderBag();
    },
    async start(btn) {
      const lines = Bag.lines().map((l) => ({ id: l.id, vsku: l.vsku, qty: l.qty, choice: l.choice, opts: l.opts }));
      if (!lines.length) return;
      btn.disabled = true;
      const note = $("#bagPayNote");
      const was = btn.textContent;
      btn.textContent = "Opening secure checkout…";
      try {
        const r = await fetch(`${PAY_API}/api/checkout`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ lines, state: Bag.state(), returnUrl: location.href }), // state: the sales-tax line, see Bag.tax
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.url) throw new Error(j.error || "The checkout could not be opened. Please try again or call the showroom.");
        location.href = j.url;
      } catch (e) {
        btn.disabled = false;
        btn.textContent = was;
        if (note) { note.textContent = e.message; note.classList.add("is-error"); }
      }
    },
  };

  function toast(msg) {
    let t = $(".toast");
    if (!t) { t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    requestAnimationFrame(() => t.classList.add("is-on"));
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-on"), 2400);
  }

  /* ---------- Header, drawers, footer ---------- */
  const ICON = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    menu: '<svg viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></svg>',
    phone: '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  };

  function megaHTML(item) {
    if (!item.cols) return "";
    // 2026-12-07: a column may show shape icons (shapes), run in two sub-columns (two) and end in a Shop all link (all); a tag link that no
    // piece in the category answers to is left out, so the menus never lead to an empty page
    const answers = (cat, t) => !CATS[cat] || CATALOG.some((p) => inCat(p, cat) && (p.tags.includes(t) || p.type === t || p.cls === t || (p.shape || "").toLowerCase() === t));
    const icon = (l) => (SHAPE_ICON[l] ? `<svg viewBox="0 0 32 32" aria-hidden="true">${SHAPE_ICON[l]}</svg>` : "");
    const cols = item.cols
      .map((c) => {
        const pairs = c.raw ? c.raw : c.links.filter(([, t]) => answers(item.cat, t)).map(([l, t]) => [l, shopUrl(item.cat, t)]);
        const links = pairs.map(([l, h]) => `<li><a href="${h}">${c.shapes ? icon(l) : ""}${l}</a></li>`);
        const all = c.all ? `<a class="mega-all" href="${c.all[1]}">${c.all[0]}</a>` : "";
        return `<div${c.shapes || c.two ? ' class="mega-col--wide"' : ""}><h4>${c.title}</h4><ul${c.shapes ? ' class="mega-shapes"' : c.two ? ' class="mega-two"' : ""}>${links.join("")}</ul>${all}</div>`;
      })
      .join("");
    const tpl = item.cols.map((c) => (c.shapes || c.two ? "minmax(200px, 236px)" : "minmax(140px, 190px)")).join(" ") + " 1fr";
    const fp = getProduct(item.feature);
    const promo = item.promo
      ? `<a class="mega-feature" href="${item.promo.href}">
          <div class="thumb">${fp ? mediaHTML(fp) : ""}</div>
          <div><h5>${item.promo.title}</h5><p>${item.promo.text}</p><span class="link-arrow">${item.promo.cta}</span></div>
        </a>`
      : "";
    return `<div class="mega"><div class="wrap mega-inner" style="--mega-cols:${item.cols.length};--mega-tpl:${tpl}">${cols}${promo}</div></div>`;
  }

  function renderChrome() {
    const header = document.createElement("div");
    header.innerHTML = `
      <div class="announce"><div class="wrap">
        <span>Made in our workshop in New York</span>
      </div></div>
      <header class="site-header">
        <div class="wrap header-top">
          <div class="header-left">
            <button class="icon-btn menu-toggle" id="menuOpen" aria-label="Open menu">${ICON.menu}</button>
            <a class="header-link" href="custom-design">Custom Design</a>
          </div>
          <a class="logo" href="./" aria-label="${esc(S.brand)} home">
            <span class="logo-name">${esc(S.logoName || S.brand)}</span>
            <span class="logo-tag"><i></i>${esc(S.logoSub || S.tagline)}<i></i></span>
          </a>
          <div class="header-right">
            <a class="header-link" href="visit">Visit Us</a>
            <button class="icon-btn" id="searchOpen" aria-label="Search">${ICON.search}</button>
            <button class="icon-btn" id="bagOpen" aria-label="Open shopping bag">${ICON.bag}<span class="bag-count" id="bagCount" hidden>0</span></button>
          </div>
        </div>
        <nav class="main-nav" aria-label="Main"><div class="wrap"><ul>
          ${NAV.map((n) => `<li class="nav-item${n.sale ? " nav-item--sale" : ""}" data-cat="${n.cat}">
              <a href="${navHref(n)}">${n.label}</a>${megaHTML(n)}
            </li>`).join("")}
        </ul></div></nav>
      </header>

      <div class="scrim" id="scrim"></div>

      <aside class="drawer drawer--left" id="menuDrawer" aria-label="Menu">
        <div class="drawer-head"><h3>Menu</h3><button class="close-btn" data-close aria-label="Close">×</button></div>
        <div class="drawer-body mobile-nav">
          ${NAV.map((n) => n.cols
            ? `<details><summary>${n.label}</summary><div class="sub">
                <a href="${navHref(n)}">${n.allLabel || "Shop all " + n.label}</a>
                ${n.cols.flatMap((c) => c.raw ? c.raw.filter(([, h]) => h !== navHref(n)).map(([l, h]) => `<a href="${h}">${l}</a>`) : c.links.map(([l, t]) => `<a href="${shopUrl(n.cat, t)}">${l}</a>`)).join("")}
              </div></details>`
            : `<a class="plain sale" href="${navHref(n)}">${n.label}</a>`).join("")}
          <a class="plain" href="custom-design">Custom Design</a>
          <a class="plain" href="diamond-education">Diamond Education</a>
          <a class="plain" href="our-story">Our Story</a>
          ${FIN_ON ? `<a class="plain" href="financing">Financing</a>` : ""}
          <a class="plain" href="visit">Visit Us</a>
        </div>
      </aside>

      <aside class="drawer drawer--right" id="bagDrawer" aria-label="Shopping bag">
        <div class="drawer-head"><h3>Your Bag</h3><button class="close-btn" data-close aria-label="Close">×</button></div>
        <div class="drawer-body" id="bagBody"></div>
        <div class="drawer-foot" id="bagFoot" hidden></div>
      </aside>
      <div class="modal" id="payModal" role="dialog" aria-modal="true" aria-labelledby="payTitle">
        <div class="modal-head"><h3 id="payTitle">Ways to pay</h3><button class="close-btn" data-close aria-label="Close">×</button></div>
        <div class="modal-body" id="payBody"></div>
      </div>

      <div class="search-panel" id="searchPanel" role="dialog" aria-label="Search">
        <div class="wrap">
          <form class="search-row" id="searchForm" action="shop">
            <input type="hidden" name="cat" value="all">
            <input type="search" name="q" id="searchInput" placeholder="Search rings, earrings, chains, watches" autocomplete="off" aria-label="Search">
            <button type="button" class="close-btn" data-close aria-label="Close search">×</button>
          </form>
          <div class="search-results" id="searchResults"></div>
        </div>
      </div>`;
    document.body.prepend(...header.childNodes);
    // Accessibility (2026-12-27): a "Skip to content" link is the first thing a keyboard reaches; it lands on <main>.
    const mainEl = $("main"); if (mainEl && !mainEl.id) mainEl.id = "main";
    const skip = document.createElement("a"); skip.className = "skip-link"; skip.href = "#main"; skip.textContent = "Skip to content"; document.body.prepend(skip);
    // Phone only (css): a floating tap-to-call button, since most sales end in a showroom visit
    const phone = (S.contact && S.contact.phone) || "", tel = phone.replace(/\D/g, "");
    if (tel) { const a = document.createElement("a"); a.className = "call-fab hz-phone"; a.href = `tel:+1${tel}`; a.setAttribute("aria-label", `Call us at ${phone}`); a.innerHTML = ICON.phone; document.body.append(a); }

    const F = S.financing;
    const footer = document.createElement("footer");
    footer.className = "site-footer";
    footer.innerHTML = `<div class="wrap">
      <div class="footer-grid">
        <div class="footer-brand">
          <a class="logo" href="./"><span class="logo-name">${esc(S.logoName || S.brand)}</span><span class="logo-tag">${esc(S.logoSub || "")}</span></a>
          <span class="footer-tagline">Tappan, New York</span>
          <p>Showroom in Tappan, New York. Every piece made in our own New York workshop.</p>
        </div>
        <div><h4>Shop</h4><ul>
          ${NAV.filter((n) => !n.href || n.cat === "gemstones").map((n) => `<li><a href="${navHref(n)}">${n.label}</a></li>`).join("")}
        </ul></div>
        <div><h4>Collections</h4><ul>
          <li><a href="${shopUrl("all", "gemstone")}">Coloured Stones</a></li>
          <li><a href="${shopUrl("all", "birthstone")}">Birthstones</a></li>
          <li><a href="${shopUrl("all", "rainbow")}">Rainbow Sapphire</a></li>
          <li><a href="${shopUrl("all", "fancy-yellow")}">Yellow Diamonds</a></li>
          <li><a href="${shopUrl("bracelets", "tennis")}">Tennis Bracelets</a></li>
          <li><a href="${shopUrl("chains", "pendant")}">Pendants</a></li>
          <li><a href="${shopUrl("earrings", "stud")}">Diamond Studs</a></li>
          <li><a href="${shopUrl("wedding", "alternating-pear")}">Alternating Pear Bands</a></li>
        </ul></div>
        <div><h4>Services</h4><ul>
          <li><a href="custom-design">Custom Design</a></li>
          <li><a href="diamond-education">Diamond Education</a></li>
          ${FIN_ON ? `<li><a href="financing">Financing</a></li>` : ""}
          <li><a href="visit#appointment">Book an appointment</a></li>
          <li><a href="visit#services">Sizing and repairs</a></li>
          <li><a href="ring-size">Find your ring size</a></li>
          <li><a href="warranty-and-care">Warranty and care</a></li>
          <li><a href="returns-and-shipping">Returns and shipping</a></li>
          <li><a href="order-status">Order status</a></li>
          <li><a href="faq">FAQ</a></li>
          <li><a href="our-story">Our Story</a></li>
        </ul></div>
        <div><h4>Visit</h4><ul>
          <li><a href="visit">${esc(S.contact.addressLine1)}<br>${esc(S.contact.addressLine2)}</a></li>
          <li><a href="tel:${esc(S.contact.phone.replace(/[^\d+]/g, ""))}">${esc(S.contact.phone)}</a></li>
          <li><a href="mailto:${esc(S.contact.email)}">${esc(S.contact.email)}</a></li>
          ${/^https?:/.test(S.contact.instagram || "") ? `<li><a href="${esc(S.contact.instagram)}" target="_blank" rel="noopener" aria-label="Instagram (opens in a new tab)">Instagram</a></li>` : ""}
        </ul></div>
        <div class="footer-news">
          <h4>Email list</h4>
          <p class="muted" style="font-size:14px;margin-bottom:10px">New pieces and sale notices.</p>
          <form class="newsletter" id="newsForm"><input type="email" placeholder="Email address" aria-label="Email address" required><button>Join</button></form>
          <div class="footer-note" id="newsNote" role="status"></div>
        </div>
      </div>
      <div class="footer-bottom">
        <ul class="footer-legal">
          <li>© ${new Date().getFullYear()} ${esc(S.brand)}</li>
          <li><a href="privacy-policy">Privacy Policy</a></li>
          <li><a href="privacy-policy#choices">Do Not Sell My Information</a></li>
          <li><a href="terms-of-sale">Terms of Sale</a></li>
          <li><a href="accessibility">Accessibility</a></li>
          <li><a href="visit">Contact</a></li>
        </ul>
        <p>${esc(S.imageNote)}</p>
        <p>*${esc(F.disclosure)}</p>
      </div>
    </div>`;
    document.body.appendChild(footer);
  }

  function markCurrent() {
    const { page, params } = JW.route;
    let cat = page === "shop" ? params.get("cat") : null;
    if (page === "product") { const p = getProduct(routeId()); cat = p && catOf(p); }
    $$(".nav-item").forEach((li) => li.classList.toggle("is-current", !!cat && li.dataset.cat === cat));
  }

  function wireChrome() {
    const scrim = $("#scrim");
    const panels = { menu: "#menuDrawer", bag: "#bagDrawer", search: "#searchPanel", pay: "#payModal" };
    const closeAll = () => {
      Object.values(panels).forEach((sel) => { const el = $(sel); if (el) el.classList.remove("is-open"); });
      scrim.classList.remove("is-open");
      document.body.classList.remove("no-scroll");
    };
    const open = (name) => {
      closeAll();
      const el = $(panels[name]);
      if (!el) return;
      el.classList.add("is-open");
      scrim.classList.add("is-open");
      document.body.classList.add("no-scroll");
      if (name === "search") setTimeout(() => $("#searchInput").focus(), 60);
    };
    // The header slides up as you scroll down and comes back as soon as you scroll up.
    const header = $(".site-header");
    if (header) {
      // Heights for the phone layout, where the home hero runs up under the header (css/heritage.css, .hz-home)
      const sizes = () => { const a = $(".announce"); document.documentElement.style.setProperty("--hdr", header.offsetHeight + "px"); document.documentElement.style.setProperty("--ann", (a ? a.offsetHeight : 0) + "px"); };
      sizes(); window.addEventListener("resize", sizes); window.addEventListener("load", sizes);
      let last = window.scrollY, ticking = false;
      const update = () => {
        ticking = false;
        const y = window.scrollY;
        header.classList.toggle("is-solid", y > 8);
        const down = y > last + 2, up = y < last - 2;
        const busy = header.matches(":hover, :focus-within") || document.body.classList.contains("no-scroll");
        if (down && y > header.offsetHeight && !busy) header.classList.add("is-hidden");
        else if (up || y <= 0) header.classList.remove("is-hidden");
        last = y;
      };
      window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    }
    $("#menuOpen").addEventListener("click", () => open("menu"));
    // The bag button came back on 2026-12-03 (Add to cart returned to the product page; it had left on 2026-11-30 for an inquiry button).
    $("#bagOpen").addEventListener("click", () => open("bag"));
    $("#searchOpen").addEventListener("click", () => open("search"));
    scrim.addEventListener("click", closeAll);
    document.addEventListener("keydown", (e) => e.key === "Escape" && closeAll());
    document.addEventListener("change", (e) => { const s = e.target.closest("#bagState"); if (s) Bag.setState(s.value); });
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) closeAll();
      const pay = e.target.closest("#bagPay");
      if (pay) { Checkout.start(pay); return; }
      const b = e.target.closest("[data-bag]");
      if (b) {
        const i = +b.dataset.i;
        const line = Bag.items[i];
        if (!line) return;
        if (b.dataset.bag === "inc") line.qty += 1;
        if (b.dataset.bag === "dec") line.qty -= 1;
        if (b.dataset.bag === "rm" || line.qty < 1) Bag.items.splice(i, 1);
        Bag.save();
      }
    });

    const searchPrice = (p) => { // the card's figure: the engine's range, not a fixed price field, which formula-priced pieces do not have (2026-12-26; every hit had said "Inquire for pricing")
      const r = priceRange(p);
      return r.inquire ? "Inquire for pricing" : r.single ? money(r.from) : `From ${money(r.from)}`;
    };
    const results = $("#searchResults");
    $("#searchInput").addEventListener("input", (e) => {
      const hits = search(e.target.value).slice(0, 8);
      results.innerHTML = e.target.value.trim().length < 2 ? "" : hits.length
        ? hits.map((p) => `<a class="search-hit" href="${productUrl(p.id)}"><div class="thumb">${mediaHTML(p)}</div><div><b>${esc(p.name)}</b><span>${searchPrice(p)} · ${esc(specLine(p))}</span></div></a>`).join("")
        : `<p class="muted">No matches. <a class="text-link" href="custom-design">Ask us to make it</a>.</p>`;
    });

    $("#newsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      $("#newsNote").textContent = "Thanks. The list opens at launch.";
      e.target.reset();
    });

    JW.openBag = () => open("bag");
    JW.openPay = (html) => { $("#payBody").innerHTML = html; open("pay"); }; // the product page fills the Ways to pay panel
    JW.closePanels = closeAll;
  }

  function search(q) {
    const terms = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    return CATALOG.filter((p) => {
      const hay = [p.name, p.cat, p.type, p.cls, p.sku, p.tags.join(" "), p.shape ? p.shape + " diamond" : "", p.accentCtw ? "diamond" : "gold", p.setting, p.brand, p.model, p.ref, p.gender, p.dial, p.material].join(" ").toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }

  const goldText = () => `Every price follows the gold market. ${window.JW_PRICE.goldLine()}.`;
  /* The phone home page's "every shape has a character" strip: one card per center-stone shape we cut */
  function renderShapes(root = document) {
    $$("[data-shapes]", root).forEach((el) => {
      el.innerHTML = SHAPES.filter((sh) => CATALOG.some((p) => p.carats && p.shape === sh))
        .map((sh) => {
          // the tile shows the loose stone in that shape (a stock photo, slot shape-<shape>, 2026-12-09: the owners want the gem
          // without the ring); where there is none yet, a ring in that shape: a solitaire where we have one, so the stone reads clearly
          const loose = (window.STOCK || {})[`shape-${sh.toLowerCase()}`];
          const rings = CATALOG.filter((p) => catOf(p) === "engagement" && p.carats && p.shape === sh && imagesFor(p.id).length);
          const pick = rings.find((p) => p.tags.includes("solitaire")) || rings[0];
          const img = loose ? `<img src="${loose}" alt="${esc(sh)} cut diamond" loading="lazy">` : pick ? `<img src="${small(imagesFor(pick.id)[0])}" alt="${esc(pick.name)}" loading="lazy">` : "";
          return `<a href="${shopUrl("engagement")}&shape=${sh}"><span class="sh-ico${img ? " has-img" : ""}">${img}<svg viewBox="0 0 32 32" aria-hidden="true">${SHAPE_ICON[sh]}</svg></span><b>${sh}</b><small>${SHAPE_NOTE[sh] || ""}</small></a>`;
        }).join("");
    });
  }
  function renderGrids(root = document) {
    $$("[data-grid]", root).forEach((el) => {
      const [kind, n] = el.dataset.grid.split(":");
      // Signature Designs: the SKUs listed in js/config.js (in that order); pieces flagged "featured" in the catalog otherwise
      const picked = kind === "featured" && S.featured && S.featured.length ? S.featured.map((sku) => CATALOG.find((p) => p.sku === sku)).filter(Boolean) : null;
      let list = picked || (kind === "featured" ? CATALOG.filter((p) => p.featured) : CATALOG.filter((p) => inCat(p, kind)));
      // pieces that already have a photo lead the row
      list = list.slice().sort((a, b) => (imagesFor(b.id).length ? 1 : 0) - (imagesFor(a.id).length ? 1 : 0));
      // Signature Designs (the featured grid) keep the ivory photo; everywhere else leads with the velvet one
      el.innerHTML = list.slice(0, +n || 4).map((p) => productCard(p, null, kind === "featured" ? { ivory: true } : undefined)).join("");
    });
  }

  /* Fill brand / contact / financing tokens written in the page HTML */
  function fillTokens(root = document) {
    const C = S.contact, F = S.financing;
    const text = { brand: S.brand, phone: C.phone, email: C.email, address1: C.addressLine1, address2: C.addressLine2, "fin-provider": F.provider, "fin-disclosure": F.disclosure, "fin-term": F.exampleTermMonths, "image-note": S.imageNote };
    Object.entries(text).forEach(([k, v]) => $$(`[data-${k}]`, root).forEach((el) => (el.textContent = v)));
    $$("[data-tel]", root).forEach((el) => (el.href = "tel:" + C.phone.replace(/[^\d+]/g, "")));
    $$("[data-mailto]", root).forEach((el) => (el.href = "mailto:" + C.email));
    $$("[data-fin-apply]", root).forEach((el) => (el.href = F.applyUrl));
    if (!F.isPlaceholder) $$("[data-fin-flag]", root).forEach((el) => el.remove());
    $$("[data-hours]", root).forEach((el) => (el.innerHTML = C.hours.map(([d, h]) => `<tr><td>${esc(d)}</td><td>${esc(h)}</td></tr>`).join("")));
    $$("[data-product-img]", root).forEach((el) => {
      const p = getProduct(el.dataset.productImg);
      if (p) el.innerHTML = mediaHTML(p, { eager: true }) + el.innerHTML;
    });
    // Stock photo slots: show the photo when one exists in assets/stock (see js/stock-manifest.js)
    const STOCK = window.STOCK || {};
    $$("[data-stock]", root).forEach((el) => {
      const src = STOCK[el.dataset.stock];
      if (src && !el.classList.contains("has-img")) { el.insertAdjacentHTML("afterbegin", `<img src="${src}" alt="" loading="lazy">`); el.classList.add("has-img"); }
    });
    renderGrids(root);
    $$("[data-gold-line]", root).forEach((el) => (el.textContent = goldText()));
    initReels(root);
    document.title = document.title.replace("{brand}", S.brand);
  }

  // 2026-12-10: the home page's collection tiles run in one row that drifts across the screen and loops (the tiles are
  // doubled so the wrap is seamless). It keeps moving under the pointer (the owners asked); a wheel, a touch or an arrow holds it briefly.
  function initReels(root) {
    if (matchMedia("(max-width: 760px)").matches) return; // phones keep their own category scroller
    $$(".hz-home .hz-tiles--4", root).forEach((track) => {
      const tiles = Array.from(track.children).filter((a) => !a.classList.contains("hz-phone"));
      if (tiles.length < 5) return;
      tiles.forEach((a) => { const c = a.cloneNode(true); c.setAttribute("aria-hidden", "true"); c.tabIndex = -1; track.appendChild(c); });
      track.classList.add("is-reel");
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let paused = still, timer = 0, last = 0, pos = 0;
      const half = () => track.scrollWidth / 2;
      const hold = (ms) => { paused = true; clearTimeout(timer); if (!still) timer = setTimeout(() => { paused = false; pos = track.scrollLeft; }, ms); };
      const frame = (t) => {
        if (!paused && last) {
          pos += Math.min(48, t - last) * 0.065; // about 65px a second (the owners: faster)
          if (pos >= half()) pos -= half();
          track.scrollLeft = pos;
        }
        last = t; requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
      track.addEventListener("scroll", () => { if (paused) { pos = track.scrollLeft; if (pos >= half()) { pos -= half(); track.scrollLeft = pos; } } }, { passive: true });
      track.addEventListener("wheel", () => hold(1500), { passive: true });
      track.addEventListener("touchstart", () => hold(3000), { passive: true });
      track.addEventListener("focusin", () => { paused = true; clearTimeout(timer); });
      track.addEventListener("focusout", () => hold(2000));
      const tileW = () => tiles[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 22);
      $$("[data-reel-prev], [data-reel-next]", track.parentElement).forEach((btn) => btn.addEventListener("click", () => {
        hold(2500);
        const dir = btn.hasAttribute("data-reel-next") ? 1 : -1;
        if (dir < 0 && track.scrollLeft < tileW()) track.scrollLeft += half();
        track.scrollBy({ left: dir * tileW(), behavior: "smooth" });
      }));
    });
  }

  const JW = (window.JW = {
    $, $$, esc, money, ctw, grams, monthly, finLine, getProduct, imagesFor, small, full, mediaHTML, placeholder, SHAPES, SHAPE_ICON,
    specLine, productCard, priceFrom, priceRange, resetPrices, CATS, inCat, catOf, shopUrl, Bag, toast, search,
    route: initialRoute, pages: {}, fillTokens, markCurrent, Bag, paymentsApi: PAY_API, financingOn: FIN_ON, productUrl, routeId, pictured, liveHost: LIVE_HOST,
  });

  renderChrome();
  renderShapes();
  // A gold-colour dot on a product card swaps that card's photo and sends the link to the same colour
  const pickColor = (e) => {
    const dot = e.target.closest && e.target.closest(".cswatch");
    if (!dot || (e.type === "keydown" && e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault(); e.stopPropagation();
    const card = dot.closest(".card"); if (!card) return;
    const img = card.querySelector(".card-media img:not(.alt)"), alt = card.querySelector(".card-media img.alt");
    if (img && dot.dataset.src) img.src = dot.dataset.src;
    if (alt && dot.dataset.alt) alt.src = dot.dataset.alt;
    cardColor.set(dot.dataset.id, dot.dataset.color);
    $$(".cswatch", card).forEach((x) => { x.classList.toggle("on", x === dot); x.setAttribute("aria-pressed", x === dot); });
    const u = new URL(card.getAttribute("href"), location.href); u.searchParams.set("color", dot.dataset.color);
    card.setAttribute("href", u.pathname.replace(/^.*?\/(p\/)?([^/]*)$/, "$1$2") + u.search); // keeps the p/<id> form of a live address
  };
  document.addEventListener("click", pickColor);
  document.addEventListener("keydown", pickColor);
  /* Customer reviews on the home page (2026-12-27): real quotes from config reviews, with the owners' permission; the
     section stays hidden while the list is empty, so nothing is ever shown that a customer did not say. */
  function renderReviews() {
    const box = $("[data-reviews]");
    if (!box) return;
    const list = Array.isArray(S.reviews) ? S.reviews.filter((r) => r && r.quote) : [];
    if (!list.length) return;
    $(".review-grid", box).innerHTML = list.slice(0, 6).map((r) => `<blockquote class="review"><p>${esc(r.quote)}</p><footer>${esc(r.name || "")}${r.place ? `<span>${esc(r.place)}</span>` : ""}</footer></blockquote>`).join("");
    const more = $(".review-more", box);
    if (more) { if (/^https?:/.test(S.contact.googleReviews || "")) more.innerHTML = `<a class="text-link" href="${esc(S.contact.googleReviews)}" target="_blank" rel="noopener">Read more reviews on Google<span class="sr-only"> (opens in a new tab)</span></a>`; else more.remove(); }
    box.hidden = false;
  }
  wireChrome();
  renderBag();
  fillTokens();
  renderReviews();
  markCurrent();
  // a live gold quote re-prices the cards and the bag
  window.JW_PRICE.onGold(() => { resetPrices(); renderGrids(); renderBag(); $$("[data-gold-line]").forEach((el) => (el.textContent = goldText())); });

  // Show the page in one go (2026-12-12): js/theme.js hid the body before the first paint; it appears once every
  // script at the end of the body has run (DOMContentLoaded comes after them, so the page scripts have drawn too)
  // and the web fonts have arrived, so the type does not change under the reader. theme.js's timer caps the wait.
  const domReady = new Promise((r) => (document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", r) : r()));
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.all([domReady, fontsReady]).then(() => document.documentElement.removeAttribute("data-loading"));
})();
