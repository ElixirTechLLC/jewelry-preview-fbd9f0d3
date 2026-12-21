#!/usr/bin/env node
/* The product feed for Google Merchant Center (2026-12-15): product-feed.tsv, one line per priced piece, in Google's
   tab-separated format (https://support.google.com/merchants/answer/7052112). Merchant Center fetches it from the live site
   and lists the pieces in Google's free Shopping listings; the same file serves Meta's catalog later.
   Each line is the piece as its page first shows it: the default configuration (14K, the first diamond choice, the first carat),
   priced by the site's own engine at the day's gold (scripts/_site.mjs), so the feed price is the price on the landing page,
   which Google checks. Left out: hidden pieces, watches (on inquiry), pieces whose default configuration is on inquiry on the
   live site (natural stones), and pieces without a photo. The nightly publish rewrites the file at the day's gold price.

   Usage: node scripts/build-product-feed.mjs --out DIR [--src DIR] [--site-url URL] [--live]
     --src       where js/ and data/ are read from (default .)
     --out       where product-feed.tsv is written (required)
     --site-url  the site's absolute address, for the links (default https://wolfsfinejewelry.com)
     --live      price with the live rules (the publish workflow passes it) */
import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { loadSite } from "./_site.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const src = arg("--src", ".");
const out = arg("--out", "");
const siteUrl = arg("--site-url", "https://wolfsfinejewelry.com").replace(/\/+$/, "");
const live = process.argv.includes("--live");
if (!out) { console.error("build-product-feed: --out DIR is required"); process.exit(2); }

const { S, PR, catalog, imagesFor, small, catOf, CAT_TITLE, seoName, brand } = loadSite(src, { live });
const SLUG_OF = {};
Object.entries(S.shopPages || {}).forEach(([slug, d]) => { SLUG_OF[`${d.cat}|${d.tag || ""}`] = slug; });
const GOOGLE_CATEGORY = { ring: "Apparel & Accessories > Jewelry > Rings", band: "Apparel & Accessories > Jewelry > Rings", bracelet: "Apparel & Accessories > Jewelry > Bracelets", chain: "Apparel & Accessories > Jewelry > Necklaces", pendant: "Apparel & Accessories > Jewelry > Necklaces", earrings: "Apparel & Accessories > Jewelry > Earrings" };
const clean = (s) => String(s == null ? "" : s).replace(/[\t\r\n]+/g, " ").replace(/\s+/g, " ").trim();
const COLUMNS = ["id", "title", "description", "link", "image_link", "additional_image_link", "availability", "price", "condition", "brand", "identifier_exists", "google_product_category", "product_type", "material", "color", "custom_label_0", "custom_label_1"];

const rows = [];
const skipped = { watch: 0, inquire: 0, photo: 0, unpriced: 0 };
for (const p of catalog) {
  if (p.type === "watch") { skipped.watch++; continue; }
  const imgs = imagesFor(p).map(small).filter((s) => /^assets\/products/.test(s));
  if (!imgs.length) { skipped.photo++; continue; }
  const choice = PR.opening(p); // the price the page opens on, as Google checks the feed against it
  const q = PR.quote(p, choice);
  if (q.inquire) { skipped.inquire++; continue; }
  if (!(q.price > 0)) { skipped.unpriced++; continue; }
  const d = choice.diamond ? PR.DIAMONDS[choice.diamond] : null;
  const G = PR.gemOf(p);
  const stones = G ? G.plural : "diamonds";
  const stoneWords = p.carats
    ? `${choice.carat} ct ${d && d.origin === "Lab" ? (G ? "lab-created" : "lab-grown") : "natural"} ${G ? G.label.toLowerCase() : "diamond"}${p.type === "earrings" ? " the pair" : ""}`
    : p.accentCtw ? `${p.accentCtw.toFixed(2)} ctw ${d && d.origin === "Lab" ? "lab-grown " : ""}${stones}` : "";
  const title = clean(`${seoName(p)}, ${stoneWords ? `${stoneWords}, ` : ""}${choice.karat} Gold`).slice(0, 150);
  const desc = clean(`${p.desc || p.blurb || ""} Made to order in our New York workshop in 10K, 14K or 18K gold; the price shown is for ${choice.karat}${choice.carat ? ` with a ${choice.carat} ct ${d && d.origin === "Lab" ? "lab-grown" : "natural"} center stone` : ""}. Showroom in Tappan, NY.`).slice(0, 5000);
  const cat = catOf(p);
  const type = [CAT_TITLE[cat], p.shape || (p.tags.find((t) => SLUG_OF[`${cat}|${t}`]) ? (S.shopPages[SLUG_OF[`${cat}|${p.tags.find((t) => SLUG_OF[`${cat}|${t}`])}`]] || {}).title : null)].filter(Boolean).join(" > ");
  rows.push([
    p.id, title, desc, `${siteUrl}/p/${encodeURIComponent(p.id)}`, `${siteUrl}/${imgs[0]}`, imgs.slice(1, 11).map((s) => `${siteUrl}/${s}`).join(","),
    "in_stock", `${q.price.toFixed(2)} USD`, "new", brand, "no", GOOGLE_CATEGORY[p.type] || "Apparel & Accessories > Jewelry", type, "gold", "Yellow Gold", cat, d ? d.origin.toLowerCase() : "gold",
  ].map(clean));
}
if (!rows.length) throw new Error("no feed lines written");
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "product-feed.tsv"), [COLUMNS.join("\t"), ...rows.map((r) => r.join("\t"))].join("\n") + "\n");
console.log(`product feed: ${rows.length} pieces written to ${join(out, "product-feed.tsv")} (skipped: ${skipped.watch} watches, ${skipped.inquire} on inquiry, ${skipped.photo} without a photo, ${skipped.unpriced} unpriced); ${PR.goldLine()}`);
