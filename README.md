# Jewelry website

Wolf's Fine Jewelry, Tappan NY: a made-to-order storefront. Plain HTML, CSS and JavaScript, no build step. Every price is computed in the browser from the owners' pricing model and the day's gold price.

## Preview

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Where things live

| What | File |
| --- | --- |
| Brand name, phone, address, hours, **financing terms** | `js/config.js` |
| The 100 designs: reference gold weight, labor, diamonds, options, copy | `js/catalog.js` (generated, see below) |
| Pricing model: multiples, diamond benchmarks, shape factors, live quote | `js/pricing.js` |
| Today's gold price | `data/gold.js` (written daily by the gold-price workflow) |
| Header, mega menu, footer, shopping bag, search | `js/site.js` |
| Colors and layout | `css/styles.css` |
| Pages | `index.html`, `shop.html`, `product.html`, `financing.html`, `custom-design.html`, `visit.html`, `our-story.html`, `diamond-education.html`, `order.html` (Stripe return), `privacy-policy.html` (2026-12-12; a Terms of Sale page is pending the owners' answers to the questionnaire). **Addresses carry no .html** (2026-12-12): links are `shop`, `product?id=…`, `custom-design`…; GitHub Pages serves `x.html` at `/x`, and `node scripts/serve.mjs` does the same locally. `custom.html`, `story.html`, `education.html` and `privacy.html` are redirect stubs for the old names. Page detection (js/site.js `initialRoute`, js/theme.js) maps the readable names onto the page keys (`custom`, `story`, `education`, `privacy`). |
| Product photos | `assets/products/<product id>/1.webp`, `2.webp`, … (none yet for the 100 designs) |

## Design studio (Custom Design page)

Visitors sign up with an email, answer a few questions, get an AI picture of their piece (five per email), and submit the one they like. The page is in `js/design-studio.js`; the server side is a separate repo, https://github.com/ElixirTechLLC/jewelry-design-api, deployed on Vercel. Its README has the setup steps. Once it is deployed, put its address in `designApi` in `js/config.js`; until then the page shows a "coming soon" note in that spot.

## The look

One look, "Heritage", built page by page from the *Wolf's Fine Jewelry – Individual Pages* mockups (and the design blueprint's tokens): heritage-green bands with warm ivory shopping pages, brass hairlines, italic Cormorant headlines, tracked serif caps, full-bleed heroes, the dark consultation form, the 01–04 custom process and the diamond education cards. `js/theme.js` puts `data-theme="heritage"` and `data-page` on `<html>`; the colors and blocks are in `css/heritage.css`, the base layout in `css/styles.css`.

The home page is built around **stock photographs**: for now the slots use crops from the blueprint's concept mockups plus our own on-model product photos (see `js/stock-manifest.js`). Replace them with final AI photos when made: drop the files into `assets/stock/` and point the slot at them; an empty slot shows a labelled placeholder describing the shot. The tartan band is tiled from the showroom photo. Product photos keep their black backgrounds.

## Catalog and pricing

The catalog is the owners' **100-design workbook**, less the 15 designs they removed in their review of 2026-11-22 (listed as `REMOVED` in `scripts/import-catalog.py`, with the one rename), so 85 designs are live (`Jewelry_100_Designs_Pricing_Catalog.xlsx`, 2026-11-18): 20 each of engagement rings, wedding bands, rings, bracelets and chains. Nothing on the site is a stored price, apart from the figures of the held pieces below. For each design `js/catalog.js` carries the reference 14K gold weight, the workshop labor, accent diamond carats, the center-stone shape and the options the owners offer (10K / 14K / 18K; lengths or sizes; diamond selections; center carats 1–5). `js/pricing.js` turns a chosen configuration into a price with the workbook's own formulas:

- gold: estimated weight × today's gold price per gram × purity × sourcing allowance 1.15 × retail multiple 1.55
- labor: the design's workshop labor (+ $70 per carat over 1) × 1.65
- accent diamonds: carats × melee rate (lab $450, natural $2,100 per ctw) × 1.25
- center stone: the loose-diamond benchmark for that carat and origin × the quality tier (Natural Value 0.72, Select 1.0, Premium 1.6; Lab 1.0 / 1.25) × the shape factor × 1.12
- lab-grown engagement rings follow the owners' rule instead: $1,000 for the plain 14K solitaire setting + $400 per carat, plus the design's extra labor, gold and accents and the 10K/18K metal difference
- everything rounds **up** to the next $25

**Held pieces (2026-12-22; on staging, on hold for the live site).** 125 pieces ask a figure of their own: the lab-grown version of 122, and three plain gold bands. `HELD_AT` in `js/pricing.js` lists them as a price in 14K at one size, then the item numbers. Their lab-grown stones are taken at `LAB_MARKET`, what such stones sell for loose, and every other choice (gold, carats, clarity, length, another stone shape) moves by the same share as the size named, rounded up to $25. The figure holds while gold is at or under `INPUTS.heldUpToGoldUsd` ($3,840); past that these pieces rise with gold like every other, and no piece is ever raised to its figure. Natural versions keep the formula. To change one, move its item number to another row or add a row; to let one go, take it out. `PR.formula(piece, choice)` is the price without all this; the pricing sheet works the figures out again from it and shows any that drifts. The checkout runs this same file from the live site, so it needs no change of its own. While `INPUTS.heldOnLive` is false the live site keeps the formula for these pieces (its pages, the pages built for it and the checkout alike), so a release of anything else does not carry them; set it to true to let them go live with the next release. `?pricing=live` on staging shows what the live site would ask.

**Kept within 10% of the market (2026-12-22; on staging, on hold for the live site).** The owners want no piece more than 5 to 10% above the others. 234 versions of 230 pieces (167 lab-grown, 58 natural, 9 plain gold) ask no more than 10% above the middle shop, at any stone size. `LIMIT_AT` in `js/pricing.js` lists 186 of them: version, length compared, price in 14K (by carat where there is a choice), item numbers. A size's other choices (gold, clarity, length) move by its share, a carat that is not listed keeps the formula, and a piece's other shapes are never dearer than the one listed. The natural versions in `NATURAL_AT_MARKET` take their small stones at `NATURAL_MARKET`; 48 of those 54 need nothing more. All of them hold while gold is at or under `INPUTS.heldUpToGoldUsd` and stay off the live site while `INPUTS.heldOnLive` is false, exactly like the held pieces. 90 more versions are over the limit but would leave too little over our cost estimate: they keep their price until the owners give their real costs.

All of those numbers sit at the top of `js/pricing.js` under the same names as the workbook's PRICING INPUTS sheet; change one and every price on the site follows. The variant item numbers (for example `ER-001-18K-NS-2CT`) are the workbook's own, so a bag request can be matched to the owners' sheet line for line.

**Proof.** `node scripts/check-pricing.mjs <jewelry_variants_prices_REVIEW.csv>` re-prices every row of the owners' exported variants at the workbook's gold price ($3,738.20) and compares price, gold weight and SKU, by the formula alone (held pieces included, as if they were not held): 1,830 of the 1,830 rows that still apply match (2026-12-22).

**Re-importing.** When the owners send a new workbook: `python3 scripts/import-catalog.py <the .xlsx>` rewrites `js/catalog.js` (it needs `openpyxl`). Names, descriptions and the `featured` flags can also be edited by hand.

**Caveats the workbook itself states, still true here:** every price is a draft until the owners validate supplier quotes and margins; ring sizes are not priced (US 7 reference); gold colors are a request, not a price; diamond grades are targets, not certificates. The pricing inputs are visible to anyone who reads the site's source, because the repo is public and prices are computed in the browser.

### Today's gold price

- `data/gold.js` holds the last fetched spot price. The GitHub Action `.github/workflows/gold-price.yml` runs `scripts/fetch-gold.mjs` every morning at 11:15 UTC (and on demand from the Actions tab), commits the new value, and Pages redeploys. Run it by hand with `node scripts/fetch-gold.mjs`.
- On top of that, each page asks the live feed (api.gold-api.com, free, no key) when it loads and re-prices cards, the product page and the bag the moment it answers. If the feed is unreachable the daily value stands.
- Every price on the site states its basis ("Gold at $3,705/oz, Nov 18, 2026"), and the bag's purchase request quotes it, so a jeweler can honor or requote.

## Product images

Each piece shows a gold line-art placeholder until it has a photo.

The 100 designs have no photographs yet; the owners' workbook gives a studio render brief for each (the `prompt` field in `js/catalog.js`, which currently asks for an off-white background; adjust `STYLE` in the script or the briefs before a shoot so the set matches).

1. `node scripts/generate-images.mjs --prompts` writes `image-prompts.md` — one ready-to-paste prompt per piece.
2. Generate each image in the tool of your choice (portrait, 4:5) and save it to the folder named in the prompt file, e.g. `assets/products/evermore-round-solitaire/1.webp`. PNG and JPG work too. Add `2`, `3`… for more angles.
3. `node scripts/generate-images.mjs --sync` so the site picks the new files up.

Or generate them automatically with an OpenAI key. The script picks the newest image model the key can use, skips pieces that already have a photo, and tests one image before doing the rest:

```bash
OPENAI_API_KEY=sk-... node scripts/generate-images.mjs
```

To redo particular pieces (edit their `prompt` in `js/catalog.js` first if the photo was wrong):

```bash
OPENAI_API_KEY=sk-... node scripts/generate-images.mjs --only evermore-round-solitaire,micro-cuban-chain --force
```

Photos are used on the site exactly as generated — do not re-compress them. These images are mostly smooth near-black gradients, and re-saving them at ordinary WebP/JPEG settings leaves visible square blotches around the reflections.

### Stone shapes: one design, one band (2026-12-17)

On a product page the setting stays and only the stone changes (`shapesOf` in `js/pricing.js`). A design photographed in several shapes is a family of catalog pieces whose names differ by the shape word alone (Aurora Round / Oval / Pear Solitaire Studs), and its shape row moves between those. For every other white diamond ring and pendant the other shapes are made from the piece itself when the page loads: same band, gold, small stones and labor, with the shape in the name, the SKU (`ER-001-PS` is the pear Evermore) and the price factor. They are `hidden`, so the shop, search, share pages and the pricing sheet do not list them; the cart and the checkout server find them by id (`evermore-round-solitaire--pear`).

A shape without its own photo shows the piece's photo with the loose stone above it. To photograph them, the piece's main photo is made again with only the stone changed, then in white and rose:

```bash
OPENAI_API_KEY=sk-... node scripts/generate-images.mjs --shapes all --only evermore-round-solitaire
```

`--shapes Pear,Oval` makes just those, `--cat engagement` a whole department, `--dry-run` only counts (all 106 designs: 2,727 photos). `--only <id> --like <id>` photographs a family member again from another one. Afterwards run `python3 scripts/make-web-copies.py`, `node scripts/upload-originals.mjs` and `node scripts/generate-images.mjs --sync`.

### Pavé band: a choice on 26 rings (2026-12-17)

The rings in `PAVE_RINGS` (js/pricing.js) have a plain, slim, rounded band with room on both shoulders, so their page offers **Band: Plain or Pavé**. Like a shape, the pavé ring is a hidden version made at load time: `evermore-round-solitaire--pave` (SKU `ER-001-PV`), and in another shape `evermore-round-solitaire--pear--pave` (`ER-001-PS-PV`); the address is the ring's own with `?band=pave`. Price: the plain ring as configured plus a flat amount, `INPUTS.paveBandUsd` ($300 with lab-grown, $700 with natural diamonds). The cart and the checkout server find and price it by id, so they need nothing extra. Bezel rings are left out (the owners), as are bands that are split, crossing, very thin or sharp-edged; `docs/pave-options` (staging) shows them all.

Photos: `node scripts/generate-images.mjs --pave` makes the ring's main photo again with a pavé band (78 photos in three golds), into `assets/products/<id>--pave/`. Another shape with a pavé band is made from that photo, by name: `--shapes all --only <id>--pear--pave`. Until a version is photographed the page shows the closest photo and says what differs.

### Ring poses: laid down first, raised second (2026-12-17)

Every ring and band opens on a photo where it lies on the velvet (the Lumiere look); the second photo shows it slightly raised (the old Evermore look). `STANDING` in `scripts/generate-images.mjs` lists the 56 rings whose velvet photo stood or leaned.

```bash
OPENAI_API_KEY=sk-... node scripts/generate-images.mjs --pose lay   # photo 4 for the rings in STANDING: 168 photos
OPENAI_API_KEY=sk-... node scripts/generate-images.mjs --pose up    # photo 5 for the other 237: 711 photos
```

`--only <ids>` limits a run, `--force` makes a photo again, `--colors none` skips white and rose. Run `--pose lay` before `--shapes`: a shape photo is made from the laid-down one, and a standing ring is skipped until it has it.

## Review copy on GitHub Pages

The repo is https://github.com/ElixirTechLLC/jewelry-preview-fbd9f0d3 and the site is served from the `main` branch at
https://elixirtechllc.github.io/jewelry-preview-fbd9f0d3/ (same setup as the Exodus Capital review copy).

It is unlisted, not locked: the address ends in a random code and every page carries a `noindex` tag, but anyone with the link can open it and the repo is public. To take the link down, set the repo back to private.

To update it after an edit:

```bash
git add -A && git commit -m "Update site" && git push
```

GitHub rebuilds the site a minute or two after each push.

## Publishing a change

`404.html` is the branded page GitHub Pages shows for any missing address, at any depth. Its `<base>` is the staging folder in the repo; the publish workflow sets it to `/` for the live site and `scripts/serve.mjs` does the same locally. It names its own `data-page` so the scripts do not read one from the missing address.

GitHub Pages and browsers cache files for ten minutes. Before committing a change to `css/` or `js/`, run `node scripts/stamp-assets.mjs`: it adds a fresh `?v=` stamp to every stylesheet and script link in the HTML pages so a plain reload fetches the new files.
- `scripts/build-share-pages.mjs` — one page per piece for sharing, `p/<id>` (2026-12-12): product.html with the piece's own title, description and photo in the head, so a link previews with the piece's picture in iMessage, WhatsApp, Facebook or Google. Git-ignored here; the publish workflow writes them for the live site (and the sitemap lists them). The product page's Share link shares that address on the live hosts. Since 2026-12-14 (search) the page also carries the piece itself in its body (photo, name, the day's lowest price, description, facts) and Product and BreadcrumbList structured data, priced by the site's own engine run headless (`scripts/_site.mjs`); the title names the kind of piece ("… Engagement Ring"). `js/product.js` redraws the page over it.
- `scripts/build-category-pages.mjs` — a page per category listing with its own address (2026-12-14, search): `/engagement-rings`, `/oval-engagement-rings`, `/tennis-bracelets`, `/rolex-watches` … one for each entry of `js/config.js` `shopPages`. shop.html with the listing's own title, description and canonical link, `data-shop="cat=…&tag=…"` on `<html>` (which `js/site.js` reads as the listing; the address's own query adds filters on top), BreadcrumbList data, and the pieces written into the grid. On the live hosts `shopUrl()` links the menus to these addresses; staging keeps `shop?cat=`. Needs `--out` (the pages sit beside shop.html, so a build into the checkout would litter it). The publish workflow writes them; the sitemap lists them.
- Search engines (2026-12-15): Google Search Console (Domain property, verified by a TXT record at GoDaddy) and Bing Webmaster Tools (imported from it) both hold the sitemap. The 32-hex `.txt` file at the root is the IndexNow key from Bing; the publish workflow's last step posts every sitemap address to api.indexnow.org after each publish, so Bing (and DuckDuckGo, which shares its index) learn of changes the same day. Keep the file; a new key from Bing replaces it.
- Structured data for the showroom (schema.org JewelryStore: address, phone, hours) sits in the heads of index.html and visit.html. The CSP's `script-src 'self'` does not apply to these data blocks; they are not run.

## Staging and the live site (2026-12-11)

Two sites, one set of files. **Staging** is this repo's `main` on GitHub Pages (the preview address above): every price shows, including natural stones. **Live** is wolfsfinejewelry.com, served from the repo `ElixirTechLLC/wolfsfinejewelry`, which nobody edits by hand: the workflow **Publish the live site** (`.github/workflows/publish-live.yml`) builds it from this repo's `live` branch, with today's `data/gold.js` from `main`, removes the `noindex` tag (except on order.html) and adds CNAME, robots.txt and sitemap.xml. The site decides by hostname what to show (`js/config.js liveHosts`): on the live domain natural stones are "Inquire for pricing" until the owners set their figures.

To release: move `live` to the commit you want (`git push origin main:live` releases everything on main), then run the workflow from the Actions tab, or wait for the nightly run at 6:45 am New York, which also refreshes the gold price. Preview the live behaviour on staging with `?pricing=live`.

Launch day, once the GoDaddy DNS records point at GitHub Pages: in the live repo's Pages settings turn on **Enforce HTTPS** when the certificate is ready; in Vercel (project jewelry-design-api) add `https://wolfsfinejewelry.com,https://www.wolfsfinejewelry.com` to `ALLOWED_ORIGINS` and set `SITE_BASE=https://wolfsfinejewelry.com/`, then redeploy.

## Before go-live

- [x] `noindex` is removed by the publish workflow on the way to the live site (staging stays out of search)

- [x] Real phone, email, address and hours in `js/config.js` (hours confirmed 2026-12-11)
- [ ] Financing is OFF everywhere until Affirm approves the shop (`js/config.js financing.offered: false`; live since 2026-12-12, staging since 2026-12-17). When approved: real provider and terms in `js/config.js`, set `financing.offered` to `true` and `financing.isPlaceholder` to `false` (removes every "placeholder" notice) and complete the bracketed `[…]` text in `financing.html`
- [ ] Owners approve the pricing model: supplier quotes against the diamond benchmarks, the multiples in `js/pricing.js`, and whether five-carat fashion rings should be offered online at all
- [ ] Replace the estimated gold weights in `js/catalog.js` with CAD or finished weights as designs are produced
- [ ] Product images for every piece (see above)
- [x] Online checkout: Stripe Checkout through the design API (`design-api/README.md`, Card payments); the button appears once the owners add the Stripe key on Vercel

## Icon and logo (2026-12-15)

`assets/brand/logo.png` is the owners' logo with its frame cut off (master), `assets/brand/logo-1024.jpg` the copy the store's structured data names as the business logo. `assets/icons/` holds the emblem alone (the wolf in its laurel ring) at the sizes Google and browsers read: `favicon.ico` (48/32/16, also copied to the site root), `icon-192.png`, `icon-180.png` (Apple), 512 and 96 spare. Every page's head links the .ico, the 192 and the Apple icon; Google shows the favicon in search results only for a crawlable file at least 48 px square, which the earlier inline SVG was not. Regenerate from the master with Pillow if the logo changes. The pages' header keeps its text logo by the owners' decision.

## Pricing sheet (2026-12-16, internal)

`docs/pricing-sheet.html` lists every piece on one row with what its page offers (purities, sizes, shape, carats, clarity and colour grades) and every price `js/pricing.js` gives for it, so the owners can work on the formula. It is read-only, reads the catalog and engine directly, and prices at the day's committed gold; the gold box tries another figure on that page only. It is on staging (`/docs/pricing-sheet`) and never on the live site, because the publish leaves `docs/` out. If a choice is added to `js/product.js`, add it to `stonesOf`/`sizesOf`/`caratsOf` in `docs/pricing-sheet.js` too.

**The 10% limit on the sheet (2026-12-22).** No suggested price is more than 10% above the middle shop, at any stone size a piece comes in. `bySize()` in `docs/market-prices.js` compares every size, and `check()` gives the sheet's verdicts from it (“high side” and “above every shop” are therefore the pieces that wait); `docs/price-limit.js` lists what came down (`ready`) and what keeps its price until the owners' own costs are in (`waits`); `planned()` in `docs/pricing-sheet.js` applies it last. The shop charges the result since the same day (see “Kept within 10% of the market” above), so for those pieces the sheet's suggestion is the shop's own price and each row also says what it asked before. The rule and its cost estimate are kept out of the repo, in `reference/price-limit/`: after changing the shops' prices, the stone figures, the catalog or the engine, run `make.js --write` (works out `docs/price-limit.js`), `rows.js` (prints the rows for `js/pricing.js` and says how they differ from the ones there) and `check.js` (the shop, the sheet and the rule against each other). A link can open the sheet on one list: `?check=limit`, `?check=waits` or `?check=trax`.
