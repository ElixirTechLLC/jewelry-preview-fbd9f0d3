#!/usr/bin/env node
/* One page per piece, p/<id>.html (2026-12-12; the page's own content added 2026-12-14 for search).
   A link pasted into iMessage, WhatsApp, Facebook or Slack is previewed by a fetcher that reads the page's head tags and
   never runs its scripts, so product?id=… always previewed as the home page. This writes p/<id>.html for every design:
   product.html with the piece's own title, description and photo in the head (and <base href="../"> so the page's
   relative addresses still work one folder down). The page itself is the same product page; js/theme.js and js/site.js
   treat /p/<id> as the product page for that id.
   Search engines read the page the same way at first, so since 2026-12-14 the page also carries the piece itself in its body:
   the photo, the name, the day's price, the description and the facts (gold, stones, width), plus Product and BreadcrumbList
   structured data, written with the site's own pricing engine (scripts/_site.mjs). js/product.js redraws the page over it.

   Usage: node scripts/build-share-pages.mjs [--src DIR] [--out DIR] [--site-url URL] [--live] [--only id,id]
     --src       where product.html, js/ and data/ are read from (default .)
     --out       where p/ is written (default --src)
     --site-url  the site's absolute address, for og:url, og:image and the structured data (default https://wolfsfinejewelry.com)
     --live      drop the noindex tag, add a canonical link, and price with the live rules (the publish workflow passes it)
     --only      a few ids, for a quick local look
   The staging checkout does not commit p/ (it is git-ignored); the publish workflow generates it for the live site. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadSite } from "./_site.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const src = arg("--src", ".");
const out = arg("--out", src);
const siteUrl = arg("--site-url", "https://wolfsfinejewelry.com").replace(/\/+$/, "");
const live = process.argv.includes("--live");
const only = arg("--only", "");

const site = loadSite(src, { live });
const { S, PR, catalog, photoOf, imagesFor, small, money, esc, catOf, CAT_TITLE, seoName, factsOf, brand } = site;
const SLUG_OF = {};
Object.entries(S.shopPages || {}).forEach(([slug, d]) => { SLUG_OF[`${d.cat}|${d.tag || ""}`] = slug; });
const catUrl = (cat) => (live && SLUG_OF[`${cat}|`]) || `shop?cat=${cat}`;
const tpl = readFileSync(join(src, "product.html"), "utf8");
const today = new Date().toISOString().slice(0, 10);
const until = new Date(Date.now() + 86400e3).toISOString().slice(0, 10); // the price holds for the day; the nightly publish rewrites it at the new gold price

/* The page's own body: what a reader without scripts, or a search engine, sees */
function bodyOf(p, r) {
  const facts = factsOf(p);
  const price = p.type === "watch" || !r || r.inquire ? "Inquire for pricing" : r.single ? money(r.from) : `From ${money(r.from)}`;
  const imgs = imagesFor(p).slice(0, 3).map(small);
  return `<div class="gallery"><div class="stage">${imgs.length ? `<img src="${esc(imgs[0])}" alt="${esc(p.name)}">` : ""}</div></div>
    <div class="pdp-info">
      <h1>${esc(p.name)}</h1>
      <div class="pdp-price"><span>${esc(price)}</span></div>
      <p class="pdp-blurb">${esc(p.blurb || "")}</p>
      ${p.desc && p.desc !== p.blurb ? `<p>${esc(p.desc)}</p>` : ""}
      <table class="specs"><tbody>${facts.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
      <p>${esc(p.name)} at ${esc(brand)}: <a href="${esc(catUrl(catOf(p)))}">${esc(CAT_TITLE[catOf(p)] || "Shop")}</a> made to order in New York, showroom in Tappan, NY.</p>
    </div>`;
}

/* Product and BreadcrumbList structured data (schema.org), as Google's merchant listings read them */
function jsonLd(p, r, url, desc) {
  const cat = catOf(p);
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
    { "@type": "ListItem", position: 2, name: CAT_TITLE[cat] || "Shop", item: `${siteUrl}/${catUrl(cat)}` },
    { "@type": "ListItem", position: 3, name: p.name, item: url },
  ] };
  const product = { "@context": "https://schema.org", "@type": "Product", name: seoName(p), image: imagesFor(p).slice(0, 3).map((s) => `${siteUrl}/${small(s)}`), description: desc, sku: p.sku, url,
    brand: { "@type": "Brand", name: p.type === "watch" ? p.brand : brand },
    ...(p.type === "watch" ? { model: p.model, mpn: p.ref } : { material: "Gold" }) };
  if (r && !r.inquire && r.from) {
    product.offers = r.single
      ? { "@type": "Offer", price: String(r.from), priceCurrency: "USD", availability: "https://schema.org/InStock", itemCondition: "https://schema.org/NewCondition", url, priceValidUntil: until, seller: { "@type": "Organization", name: brand } }
      : { "@type": "AggregateOffer", lowPrice: String(r.from), highPrice: String(r.to), priceCurrency: "USD", offerCount: String(PR.configurations(p).length), availability: "https://schema.org/InStock", url };
  }
  return [crumbs, product].map((b) => `  <script type="application/ld+json">${JSON.stringify(b).replace(/</g, "\\u003c")}</script>`).join("\n");
}

mkdirSync(join(out, "p"), { recursive: true });
let n = 0;
for (const p of catalog) {
  if (only && !only.split(",").includes(p.id)) continue;
  const r = p.type === "watch" ? null : PR.range(p);
  const title = `${seoName(p)} | ${brand}`;
  const blurb = (p.blurb || p.desc || "").replace(/\s+/g, " ").trim();
  const priceWords = r && !r.inquire && r.from ? ` From ${money(r.from)} at today's gold.` : "";
  const room = 150 - priceWords.length;
  const lead = blurb.length > room ? blurb.slice(0, room).replace(/\s+\S*$/, "").replace(/[.,;:]$/, "") + "…" : blurb;
  const desc = p.type === "watch"
    ? `${lead} Pre-owned, checked by our watchmaker; priced on inquiry. Showroom in Tappan, NY.`
    : `${lead}${priceWords} Made to order in 10K, 14K or 18K gold in our New York workshop; showroom in Tappan, NY.`;
  const url = `${siteUrl}/p/${encodeURIComponent(p.id)}`;
  const img = `${siteUrl}/${photoOf(p)}`;
  let s = tpl
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<meta property="og:type" content="[^"]*">/, `<meta property="og:type" content="product">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(p.name)}">\n  <meta property="og:url" content="${esc(url)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`)
    .replace(/<meta property="og:image" content="[^"]*">\n\s*<meta property="og:image:width" content="\d+">\n\s*<meta property="og:image:height" content="\d+">/, `<meta property="og:image" content="${esc(img)}">\n  <meta property="og:image:alt" content="${esc(p.name)}">`)
    .replace(/<meta name="twitter:card" content="[^"]*">/, `<meta name="twitter:card" content="summary_large_image">\n  <meta name="twitter:title" content="${esc(p.name)}">\n  <meta name="twitter:image" content="${esc(img)}">`)
    .replace(/<base href="\.\/">(<!--.*?-->)?/, `<base href="../">`)
    .replace(/<div class="wrap" style="padding-top:20px"><nav class="crumbs" id="crumbs" aria-label="Breadcrumb"><\/nav><\/div>\s*<div class="wrap pdp" id="pdp"><\/div>/,
      `<div class="wrap" style="padding-top:20px"><nav class="crumbs" id="crumbs" aria-label="Breadcrumb"><a href="./">Home</a><span>/</span><a href="${esc(catUrl(catOf(p)))}">${esc(CAT_TITLE[catOf(p)] || "Shop")}</a><span>/</span>${esc(p.name)}</nav></div>\n  <div class="wrap pdp" id="pdp">${bodyOf(p, r)}</div>`);
  if (!/<base href="\.\.\/">/.test(s)) s = s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <base href="../">`);
  s = s.replace("</head>", `${jsonLd(p, r, url, desc)}\n</head>`);
  if (live) s = s.replace(/^\s*<meta name="robots" content="noindex, nofollow">\n/m, "").replace("</head>", `  <link rel="canonical" href="${esc(url)}">\n</head>`);
  if (!/<base href/.test(s) || !s.includes(`og:url`) || !s.includes(`<h1>`)) throw new Error(`template did not take the tags for ${p.id}`);
  writeFileSync(join(out, "p", `${p.id}.html`), s);
  n++;
}
if (!existsSync(join(out, "p", `${catalog[0].id}.html`)) && !only) throw new Error("no pages written");
console.log(`share pages: ${n} written to ${join(out, "p")}${live ? " (live: indexable, canonical, live prices)" : " (staging: noindex)"}; ${PR.goldLine()}; ${today}`);
