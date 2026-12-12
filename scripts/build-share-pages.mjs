#!/usr/bin/env node
/* One page per piece, for sharing (2026-12-12).
   A link pasted into iMessage, WhatsApp, Facebook or Slack is previewed by a fetcher that reads the page's head tags and
   never runs its scripts, so product?id=… always previewed as the home page. This writes p/<id>.html for every design:
   product.html with the piece's own title, description and photo in the head (and <base href="../"> so the page's
   relative addresses still work one folder down). The page itself is the same product page; js/theme.js and js/site.js
   treat /p/<id> as the product page for that id.

   Usage: node scripts/build-share-pages.mjs [--src DIR] [--out DIR] [--site-url URL] [--live] [--only id,id]
     --src       where product.html, js/catalog.js and js/image-manifest.js are read from (default .)
     --out       where p/ is written (default --src)
     --site-url  the site's absolute address, for og:url and og:image (default https://wolfsfinejewelry.com)
     --live      drop the noindex tag and add a canonical link (the publish workflow passes it)
     --only      a few ids, for a quick local look
   The staging checkout does not commit p/ (it is git-ignored); the publish workflow generates it for the live site. */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > -1 ? process.argv[i + 1] : d; };
const src = arg("--src", ".");
const out = arg("--out", src);
const siteUrl = arg("--site-url", "https://wolfsfinejewelry.com").replace(/\/+$/, "");
const live = process.argv.includes("--live");
const only = arg("--only", "");

const w = { IMAGES: {}, IMAGES_SMALL: [] };
const ctx = vm.createContext({ window: w });
for (const f of ["js/catalog.js", "js/image-manifest.js"]) vm.runInContext(readFileSync(join(src, f), "utf8"), ctx);
const catalog = (w.CATALOG || []).filter((p) => !p.hidden);
const SMALL = new Set(w.IMAGES_SMALL || []);
const small = (s) => { const t = s.replace(/^assets\/products\//, "assets/products-sm/").replace(/\.[a-z]+$/i, ".webp"); return SMALL.has(t) ? t : s; };
const photoOf = (p) => {
  const set = w.IMAGES[p.id] || (p.imageOf ? w.IMAGES[p.imageOf] : undefined);
  const list = !set ? [] : Array.isArray(set) ? set : set.Yellow || Object.values(set)[0] || [];
  return list[0] ? small(list[0]) : "assets/og-image.jpg";
};
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tpl = readFileSync(join(src, "product.html"), "utf8");
const brand = "Wolf’s Fine Jewelry";

mkdirSync(join(out, "p"), { recursive: true });
let n = 0;
for (const p of catalog) {
  if (only && !only.split(",").includes(p.id)) continue;
  const title = `${p.name} | ${brand}`;
  const desc = (p.blurb || p.desc || "").replace(/\s+/g, " ").trim().slice(0, 200) + " Made to order in our New York workshop; showroom in Tappan.";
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
    .replace(/<base href="\.\/">(<!--.*?-->)?/, `<base href="../">`);
  if (!/<base href="\.\.\/">/.test(s)) s = s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n  <base href="../">`);
  if (live) s = s.replace(/^\s*<meta name="robots" content="noindex, nofollow">\n/m, "").replace("</head>", `  <link rel="canonical" href="${esc(url)}">\n</head>`);
  if (!/<base href/.test(s) || !s.includes(`og:url`)) throw new Error(`template did not take the tags for ${p.id}`);
  writeFileSync(join(out, "p", `${p.id}.html`), s);
  n++;
}
if (!existsSync(join(out, "p", `${catalog[0].id}.html`)) && !only) throw new Error("no pages written");
console.log(`share pages: ${n} written to ${join(out, "p")}${live ? " (live: indexable, canonical)" : " (staging: noindex)"}`);
