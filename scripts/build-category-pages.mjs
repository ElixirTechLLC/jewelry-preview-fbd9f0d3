#!/usr/bin/env node
/* Category pages with their own addresses (2026-12-14, for search): /engagement-rings, /tennis-bracelets, /rolex-watches …
   The shop lists a category at shop?cat=…&tag=…, one address with a query, which search engines rank poorly and which carries
   nothing until the scripts run. This writes <slug>.html for every entry of js/config.js shopPages: shop.html with the listing's
   own title, description and canonical link in the head, data-page="shop" and data-shop="cat=…&tag=…" on <html> (js/site.js
   reads the listing from it), BreadcrumbList structured data, and the listing's pieces written into the results grid with
   their photo, name and the day's lowest price (scripts/_site.mjs prices them with the site's engine). js/shop.js redraws the
   grid over it. On the live hosts js/site.js links the menus to these addresses; the publish workflow lists them in the sitemap.

   Usage: node scripts/build-category-pages.mjs --out DIR [--src DIR] [--site-url URL] [--live]
     --src       where shop.html, js/ and data/ are read from (default .)
     --out       where the pages are written (required: the pages sit beside shop.html, so a build into the checkout itself would litter it)
     --site-url  the site's absolute address, for the canonical link and the structured data (default https://wolfsfinejewelry.com)
     --live      drop the noindex tag and add the canonical link; price with the live rules (the publish workflow passes it) */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { loadSite } from "./_site.mjs";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const src = arg("--src", ".");
const out = arg("--out", "");
const siteUrl = arg("--site-url", "https://wolfsfinejewelry.com").replace(/\/+$/, "");
const live = process.argv.includes("--live");
if (!out) { console.error("build-category-pages: --out DIR is required"); process.exit(2); }

const site = loadSite(src, { live });
const { S, PR, catalog, photoOf, money, esc, catOf, CAT_TITLE, listing, brand } = site;
const PAGES = S.shopPages || {};
const SLUG_OF = {};
Object.entries(PAGES).forEach(([slug, d]) => { SLUG_OF[`${d.cat}|${d.tag || ""}`] = slug; });
const catUrl = (cat) => SLUG_OF[`${cat}|`] || `shop?cat=${cat}`;
const pieceUrl = (p) => (live ? `p/${encodeURIComponent(p.id)}` : `product?id=${encodeURIComponent(p.id)}`);
const tpl = readFileSync(join(src, "shop.html"), "utf8");
if (!/<html lang="en">/.test(tpl) || !/<div class="grid grid--3" id="results"><\/div>/.test(tpl) || !/<h1 id="shopTitle"><\/h1>/.test(tpl)) throw new Error("shop.html changed shape; update this builder");

const INTRO = {
  engagement: "Each ring is made to order in our New York workshop in 10K, 14K or 18K gold, with a lab-grown or natural center stone from one to five carats, and can be seen in our Tappan, NY showroom.",
  wedding: "Each band is made to order in our New York workshop in 10K, 14K or 18K yellow, white or rose gold, and can be tried on in our Tappan, NY showroom.",
  rings: "Each ring is made to order in our New York workshop in 10K, 14K or 18K gold, and can be seen in our Tappan, NY showroom.",
  bracelets: "Each bracelet is made to order in our New York workshop in 10K, 14K or 18K gold, in 7, 7.5 or 8 inches, and can be seen in our Tappan, NY showroom.",
  chains: "Each necklace and chain is solid gold, never hollow, made to order in our New York workshop in 10K, 14K or 18K, and can be seen in our Tappan, NY showroom.",
  earrings: "Each pair is made to order in our New York workshop in 10K, 14K or 18K gold, and can be seen in our Tappan, NY showroom.",
  watches: "Pre-owned Rolex, Patek Philippe and Cartier watches, each checked by our watchmaker before it is offered; priced on inquiry, and shown by appointment in our Tappan, NY showroom.",
};

mkdirSync(out, { recursive: true });
let n = 0, empty = [];
for (const [slug, d] of Object.entries(PAGES)) {
  const items = listing(d.cat, d.tag);
  if (!items.length) { empty.push(slug); continue; }
  const priced = items.map((p) => (p.type === "watch" ? null : PR.range(p))).filter((r) => r && !r.inquire && r.from);
  const lowest = priced.length ? Math.min(...priced.map((r) => r.from)) : null;
  const noun = d.cat === "watches" ? (items.length === 1 ? "watch" : "watches") : items.length === 1 ? "design" : "designs";
  const title = `${d.title}${d.cat === "watches" ? "" : ", Made to Order in New York"} | ${brand}`;
  const desc = `${d.title.toLowerCase().replace(/^./, (c) => c.toUpperCase())}: ${items.length} ${noun}${lowest ? `, from ${money(lowest)} at today's gold` : ""}. ${INTRO[d.cat]}`;
  const url = `${siteUrl}/${slug}`;
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
    { "@type": "ListItem", position: 2, name: CAT_TITLE[d.cat], item: `${siteUrl}/${catUrl(d.cat)}` },
    ...(d.tag ? [{ "@type": "ListItem", position: 3, name: d.title, item: url }] : []),
  ] };
  const cards = items.map((p) => {
    const r = p.type === "watch" ? null : PR.range(p);
    const price = !r || r.inquire ? "Inquire for pricing" : r.single ? money(r.from) : `From ${money(r.from)}`;
    return `<a class="card" href="${pieceUrl(p)}"><div class="card-media"><img src="${esc(photoOf(p))}" alt="${esc(p.name)}" loading="lazy"></div><div class="card-body"><div class="card-name">${esc(p.name)}</div><div class="card-price"><span>${esc(price)}</span></div></div></a>`;
  }).join("\n      ");
  let s = tpl
    .replace('<html lang="en">', `<html lang="en" data-page="shop" data-shop="${esc(`cat=${d.cat}${d.tag ? `&tag=${d.tag}` : ""}`)}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(d.title)}">\n  <meta property="og:url" content="${esc(url)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`)
    .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(`${siteUrl}/${photoOf(items[0])}`)}">`)
    .replace('<nav class="crumbs" id="crumbs" aria-label="Breadcrumb"></nav>', `<nav class="crumbs" id="crumbs" aria-label="Breadcrumb"><a href="./">Home</a><span>/</span>${d.tag ? `<a href="${esc(catUrl(d.cat))}">${esc(CAT_TITLE[d.cat])}</a><span>/</span>${esc(d.title)}` : esc(d.title)}</nav>`)
    .replace('<h1 id="shopTitle"></h1>', `<h1 id="shopTitle">${esc(d.title)}</h1>`)
    .replace('<p id="shopIntro" hidden></p>', `<p id="shopIntro" hidden>${esc(desc)}</p>`)
    .replace('<div class="grid grid--3" id="results"></div>', `<div class="grid grid--3" id="results">\n      ${cards}\n    </div>`)
    .replace("</head>", `  <script type="application/ld+json">${JSON.stringify(crumbs).replace(/</g, "\\u003c")}</script>\n</head>`);
  if (live) s = s.replace(/^\s*<meta name="robots" content="noindex, nofollow">\n/m, "").replace("</head>", `  <link rel="canonical" href="${esc(url)}">\n</head>`);
  if (!s.includes("data-shop=") || !s.includes(`<h1 id="shopTitle">${esc(d.title)}</h1>`) || !s.includes('class="card"')) throw new Error(`shop.html did not take the page for ${slug}`);
  writeFileSync(join(out, `${slug}.html`), s);
  n++;
}
if (!n) throw new Error("no category pages written");
console.log(`category pages: ${n} written to ${out}${live ? " (live: indexable, canonical, live prices)" : " (staging: noindex)"}${empty.length ? `; empty, skipped: ${empty.join(", ")}` : ""}`);
