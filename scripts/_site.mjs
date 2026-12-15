/* The site's own scripts, run headless (2026-12-14), for the page builders (build-share-pages.mjs, build-category-pages.mjs).
   Loads js/config.js, js/catalog.js, data/gold.js, js/pricing.js and js/image-manifest.js into a bare "window" the way a browser
   would, so the builders price pieces with the same engine and the same day's gold as the pages do. With live: true the pricing
   rules are the live site's (natural stones on inquiry); the hostname is what js/pricing.js keys on. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

export function loadSite(src, { live = false } = {}) {
  const g = { console };
  g.window = g;
  g.location = { hostname: live ? "wolfsfinejewelry.com" : "localhost", search: "" };
  g.JW_NO_LIVE_GOLD = true; // the committed day's figure, never the feed
  const ctx = vm.createContext(g);
  for (const f of ["js/config.js", "js/catalog.js", "data/gold.js", "js/pricing.js", "js/image-manifest.js"]) vm.runInContext(readFileSync(join(src, f), "utf8"), ctx, { filename: f });
  const PR = g.JW_PRICE;
  const S = g.SITE;
  const catalog = (g.CATALOG || []).filter((p) => !p.hidden);
  const SMALL = new Set(g.IMAGES_SMALL || []);
  const small = (s) => { const t = s.replace(/^assets\/products\//, "assets/products-sm/").replace(/\.[a-z]+$/i, ".webp"); return SMALL.has(t) ? t : s; };
  const imagesFor = (p) => {
    const set = g.IMAGES[p.id] || (p.imageOf ? g.IMAGES[p.imageOf] : undefined);
    return !set ? [] : Array.isArray(set) ? set : set.Yellow || Object.values(set)[0] || [];
  };
  const photoOf = (p) => { const list = imagesFor(p); return list[0] ? small(list[0]) : "assets/og-image.jpg"; };
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  // the department of a piece, as js/site.js catOf: the center-stone rings are engagement rings, signets stay rings
  const catOf = (p) => (p.cat === "rings" && p.cls === "center" && !p.tags.includes("signet") && !p.tags.includes("birthstone") ? "engagement" : p.cat);
  const CAT_TITLE = { engagement: "Engagement Rings", wedding: "Wedding Bands", rings: "Rings", bracelets: "Bracelets", chains: "Necklaces & Chains", earrings: "Earrings", watches: "Watches" };
  // the pieces of a listing (cat, tag), as js/shop.js filters them
  const tagMatch = (p, t) => p.tags.includes(t) || p.type === t || p.cls === t || (p.shape || "").toLowerCase() === t;
  const listing = (cat, tag) => catalog.filter((p) => (cat === "all" ? p.cat !== "watches" : catOf(p) === cat) && (!tag || tagMatch(p, tag)));
  // a piece's name with its kind, for a title: "Evermore Round Solitaire" → "Evermore Round Solitaire Engagement Ring"
  const KIND = { engagement: [/ring/i, "Engagement Ring"], wedding: [/band|ring/i, "Wedding Band"], rings: [/ring|signet/i, "Ring"], bracelets: [/bracelet|cuff|bangle/i, "Bracelet"], chains: [/chain|necklace|pendant|choker|lariat/i, "Necklace"], earrings: [/earring|stud|hoop|huggie|drop|climber|jacket|ear cuff|threader|chandelier/i, "Earrings"] };
  const seoName = (p) => {
    if (p.type === "watch") return `${p.name} ${p.ref}`;
    const k = KIND[catOf(p)];
    return k && !k[0].test(p.name) ? `${p.name} ${k[1]}` : p.name;
  };
  // what a piece is, in words, for the page's text and its description: gold, stones, width, origin
  const factsOf = (p) => {
    const facts = [];
    if (p.type === "watch") {
      facts.push(["Reference", p.ref], ["Case", `${p.caseMm} mm, ${p.material}`], ["Dial", p.dial], ["Movement", p.movement], ["For", p.gender === "Men" ? "Men" : "Women"]);
      return facts.filter(([, v]) => v);
    }
    facts.push(["Gold", `10K, 14K or 18K yellow, white or rose gold${p.goldG ? `, about ${Number(p.goldG).toFixed(1)} g in 14K` : ""}`]);
    const G = PR.gemOf(p);
    const origins = ["Lab", "Natural"].filter((o) => p.diamonds.some((n) => PR.DIAMONDS[n] && PR.DIAMONDS[n].origin === o));
    const originWords = origins.length === 2 ? "lab-grown or natural" : origins[0] === "Lab" ? "lab-grown" : origins[0] === "Natural" ? "natural" : "";
    if (p.carats) {
      const stone = G ? G.label.toLowerCase() : "diamond";
      const what = p.type === "earrings" ? `${p.shape} ${G ? G.plural : "diamonds"}, ${p.carats[0]} to ${p.carats[p.carats.length - 1]} carats the pair` : `${p.shape} ${stone}${p.type === "pendant" ? "" : " center stone"}, ${p.carats[0]} to ${p.carats[p.carats.length - 1]} carats`;
      facts.push([G ? "Stone" : "Diamond", `${what}${originWords ? `, ${originWords}` : ""}`]);
      if (p.accentCtw) facts.push(["Accents", `about ${p.accentCtw.toFixed(2)} ctw of diamonds`]);
    } else if (p.accentCtw) {
      const share = PR.gemShare(p);
      const stones = G ? (share >= 1 ? G.plural : `${G.plural} and diamonds`) : "diamonds";
      facts.push([G ? "Stones" : "Diamonds", `about ${p.accentCtw.toFixed(2)} ctw of ${stones}${originWords ? `, ${originWords}` : ""}`]);
    } else facts.push(["Stones", "none: solid gold"]);
    if (p.widthMm && /ring|band/.test(p.type)) facts.push(["Width", `${p.widthMm} mm`]);
    if (p.sizes) facts.push([p.sizes.label, Object.keys(p.sizes.options).join(", ")]);
    facts.push(["Made", "to order in our New York workshop; showroom in Tappan, NY"]);
    return facts;
  };
  return { g, S, PR, catalog, small, imagesFor, photoOf, money, esc, catOf, CAT_TITLE, listing, seoName, factsOf, brand: S.brand, contact: S.contact };
}
