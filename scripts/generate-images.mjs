#!/usr/bin/env node
/* ------------------------------------------------------------------
   Product image tooling.  No dependencies — needs Node 18+.

   node scripts/generate-images.mjs --sync
       Rescan assets/products/ and rebuild js/image-manifest.js.
       Run this any time you add, remove or rename image files.

   node scripts/generate-images.mjs --prompts
       Write image-prompts.md — the full prompt for every piece, built
       from the owners' design brief in js/catalog.js, ready to paste
       into whichever image generator you prefer. Save each result as
       assets/products/<id>/1.webp (or .png / .jpg), then run --sync.

   node scripts/generate-images.mjs --review
       Build reference/review.html: every generated photo beside the
       owners' source pick and the catalog spec, for approving or flagging
       photos before they go live. Redo a flagged one with
       --only <id> --photo <n> --force.

   OPENAI_API_KEY=sk-... node scripts/generate-images.mjs
       Generate every photo that is missing. Photo 1 of a piece (yellow
       gold) is made FROM the owners' chosen source photos in
       reference/sources/<SKU>/ (owners' pick first, then the rest of that
       listing's gallery), or from the text prompt when there are none;
       photos 2–5 (other angles, a close-up and an on-model shot) are made
       FROM photo 1, so they show the same piece. Then every yellow photo
       is recoloured into white and rose gold (same photo, only the metal
       changes) under assets/products/<id>/white/ and /rose/, so the gold
       colour swatches on the product page swap the real image.
       Options:  --views 5            photos per piece (default 1, max 5)
                 --colors white,rose  gold colours to derive (default both; "none" skips)
                 --refs 6             source photos sent as the reference for photo 1 (0 = text only)
                 --backdrop cream     cream/ivory (warm ivory stone, the guide's catalog backdrop), velvet (forest green
                                      velvet, the guide's editorial backdrop), marble (dark green marble) or black (mirror, default)
                 --secondary velvet   shoot some photo numbers on a second backdrop ...
                 --secondary-photos 2 ... these ones (default 2 when --secondary is given); the guide wants ivory
                                      primary shots with velvet secondary shots
                 --pose lay           rings only: photo 4, the ring laid down on the velvet, for the rings that stand in their main photo
                 --pose up            rings only: photo 5, the ring slightly raised, for all the others (--any with --only: either list)
                 --restage 3=velvet   photo 3 is photo 1 again (same angle, same piece) restaged on that backdrop,
                                      instead of the usual third view
                 --shapes all         the same piece with another centre stone (2026-12-17): for the rings and pendants whose shape row
                                      changes only the stone (js/pricing.js shapesOf), the piece's main photo is made again with
                                      the stone in each other shape, the band, angle and light untouched, then in white and rose.
                                      "Pear,Oval" makes just those shapes. Files go to assets/products/<id>--<shape>/ and replace
                                      the loose-stone note on the product page. Use with --only, --cat and --dry-run.
                 --pave               the same ring with a pavé band (2026-12-17): for the rings that offer one (js/pricing.js bandsOf), the
                                      ring's main photo is made again with a row of small diamonds along the shoulders, then in white
                                      and rose. Files go to assets/products/<id>--pave/. --shapes all --only <id>--<shape>--pave makes
                                      another shape from that pavé photo, so its band stays the same too.
                 --like <id>          with --only <id>: photograph that piece again from this other piece of its family (same
                                      setting, another stone shape), when its own photo shows a different setting
                 --only <id>[,<id>]   just these pieces
                 --only list-<name>   exactly the photos named in reference/photo-lists/<name>.txt, one a line: "<id> <photo number> <gold>".
                                      A line "since <date and time>" on top makes again every listed photo that is older than that;
                                      without it only the missing ones are made. Stopped half way, it goes on with the rest.
                 --cat watches        just this catalog department (comma-separated for several)
                 --except <id>[,<id>] every piece but these
                 --photo 5            only this photo number (e.g. with --force to redo one)
                 --force              regenerate even if the photo exists
                 --dry-run            list what would be generated, without a key or any cost
                 --note "..."         a one-off correction added to every prompt of this run (per-piece
                                      corrections that should stick live in PIECE_NOTES inside this file)
                 --parallel 3         images generated at once
                 --size 1600x2000     pixel size (default 1024x1536)
       Env:      IMAGE_MODEL    force a model (default: newest image
                                model the key can use)
                 IMAGE_QUALITY  low | medium | high (default high)
------------------------------------------------------------------- */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRODUCTS_DIR = path.join(ROOT, "assets", "products");
const SOURCES = path.join(ROOT, "reference", "sources.json"); // owners' picks and their listings' galleries (scripts/source-galleries.mjs)
const SOURCES_DIR = path.join(ROOT, "reference", "sources");
const TMP = path.join(os.tmpdir(), "jw-image-refs");
const COLORS = {
  white: "14K white gold: bright, cool, rhodium-white metal with silvery mirror highlights and neutral grey shadows, no yellow or warm tint anywhere in the metal",
  rose: "14K rose gold: warm pinkish-copper metal with soft rose highlights, clearly pink rather than yellow",
};
const MANIFEST = path.join(ROOT, "js", "image-manifest.js");
const SMALL_DIR = path.join(ROOT, "assets", "products-sm"); // web-size copies (scripts/make-web-copies.py)
const IMAGE_EXT = /\.(webp|png|jpe?g|avif)$/i;
const API = "https://api.openai.com/v1";
const MAX_VIEWS = 5;
const LAID = 4, RAISED = 5; // photo numbers of the two ring poses (see LEAD_PHOTO)

const STYLES = {
  black: {
    still:
      "Resting on a glossy black mirror surface with a soft reflection beneath it, pure black background, " +
      "dramatic studio lighting with warm golden highlights, razor-sharp macro focus, brilliant sparkling white diamonds, " +
      "photorealistic high-end catalog photograph, the piece centered with generous dark space around it, portrait orientation. " +
      "No text, no lettering, no logos, no watermark, no hands, no people.",
    worn:
      "Dark, moody luxury editorial photograph: black clothing, near-black background, warm golden highlights on the jewelry, " +
      "razor-sharp focus on the piece with shallow depth of field, natural realistic skin, photorealistic, portrait orientation. " +
      "The face is not shown. No text, no lettering, no logos, no watermark.",
  },
  /* The brand guide's catalog backdrop: warm ivory limestone, soft diffused daylight, minimal composition. */
  cream: {
    still:
      "Resting on a warm ivory limestone surface (colour close to #F0E4D0) with a very subtle natural stone texture and a gentle soft natural shadow beneath it, " +
      "seamless warm ivory background with no props, soft diffused daylight, minimal composition, exceptional photographic detail with razor-sharp focus on the piece, " +
      "realistic diamond sparkle without exaggerated glows, the gold warm rather than bright yellow, understated old-money heritage jewelry house aesthetic, " +
      "medium-format catalog photograph, the piece centered with generous negative space around it, portrait orientation. " +
      "No text, no lettering, no logos, no watermark, no hands, no people.",
    worn:
      "Bright, elegant luxury editorial photograph with an understated old-money aesthetic: ivory or cream clothing, warm neutral background, soft diffused daylight, " +
      "razor-sharp focus on the piece with shallow depth of field, natural realistic skin, photorealistic, portrait orientation. " +
      "The face is not shown. No text, no lettering, no logos, no watermark.",
  },
  /* The brand guide's signature editorial backdrop, for secondary shots (--secondary velvet --secondary-photos 2). */
  velvet: {
    still:
      "Resting on rich forest green velvet (deep heritage green, close to #20291D) with natural soft folds, soft warm directional champagne lighting, deep shadows and delicate " +
      "diamond reflections, shallow depth of field, elegant negative space, cinematic yet restrained, understated old-money heritage jewelry house aesthetic, " +
      "realistic sparkle without exaggerated glows, the gold warm rather than bright yellow, photorealistic medium-format editorial photograph, portrait orientation. " +
      "No text, no lettering, no logos, no watermark, no hands, no people.",
    worn:
      "Dark, intimate luxury editorial photograph with an understated old-money aesthetic: deep forest green or black clothing, soft warm directional lighting, " +
      "razor-sharp focus on the piece with shallow depth of field, natural realistic skin, photorealistic, portrait orientation. " +
      "The face is not shown. No text, no lettering, no logos, no watermark.",
  },
  /* The brand guide's fine-jewelry backdrop for bracelets, chains and men's pieces. */
  marble: {
    still:
      "Resting on polished dark green marble with subtle natural veining and restrained reflections, a hint of antique brass detailing at the edge of the frame, " +
      "soft warm directional lighting, elegant negative space, understated old-money heritage jewelry house aesthetic, realistic sparkle without exaggerated glows, " +
      "the gold warm rather than bright yellow, photorealistic medium-format editorial photograph, portrait orientation. " +
      "No text, no lettering, no logos, no watermark, no hands, no people.",
    worn:
      "Dark, intimate luxury editorial photograph with an understated old-money aesthetic: deep forest green or black clothing, soft warm directional lighting, " +
      "razor-sharp focus on the piece with shallow depth of field, natural realistic skin, photorealistic, portrait orientation. " +
      "The face is not shown. No text, no lettering, no logos, no watermark.",
  },
  /* The home page's collection-tile setting (2026-12-04): a dark olive-green reflective ground with a soft reflection
     beneath the piece and a softly blurred deep green background; first used for the watch views. */
  olive: {
    still:
      "Resting on a dark olive-green ground with a satin sheen that shows a soft, slightly diffused reflection of the piece beneath it, " +
      "a softly blurred deep green background with no horizon line, soft warm directional studio light with gentle highlights on the metal, " +
      "shallow depth of field, elegant negative space, understated old-money heritage jewelry house aesthetic, realistic sparkle without " +
      "exaggerated glows, the gold warm rather than bright yellow, photorealistic medium-format editorial photograph, portrait orientation. " +
      "No text, no lettering, no logos, no watermark, no hands, no people.",
    worn:
      "Dark, intimate luxury editorial photograph with an understated old-money aesthetic: deep forest green or black clothing, soft warm directional lighting, " +
      "razor-sharp focus on the piece with shallow depth of field, natural realistic skin, photorealistic, portrait orientation. " +
      "The face is not shown. No text, no lettering, no logos, no watermark.",
  },
};
STYLES.ivory = STYLES.cream;
let BACKDROP = STYLES[process.env.IMAGE_BACKDROP] ? process.env.IMAGE_BACKDROP : "black";
/* Some photo numbers can be shot on a second backdrop (the guide: ivory primary shots, velvet secondary shots). */
const SECONDARY = { backdrop: null, photos: new Set() };
const backdropFor = (n) => (SECONDARY.backdrop && SECONDARY.photos.has(n) ? SECONDARY.backdrop : BACKDROP);
const STYLE = (n = 1) => STYLES[backdropFor(n)].still;
const WORN_STYLE = (n = 1) => STYLES[backdropFor(n)].worn;

/* --restage N=backdrop: photo N is the master re-shot on another backdrop, same angle and framing. */
const RESTAGE = {}; // photo number -> backdrop name
function restagePrompt(p, n) {
  return (
    "The attached image is a product photograph of one piece of jewelry. Create the identical photograph of the identical piece: " +
    "the same camera angle, the same framing, scale and position in the frame, the same metal and stones. Change only the surface it rests on, " +
    `the background and the lighting mood, to this: ${STYLES[RESTAGE[n]].still} ${PRESERVE}`
  );
}

/* The brand guide's product-accuracy instruction, verbatim, on every edit of a real piece. */
const PRESERVE =
  "Preserve the exact jewelry design, gemstone shape, setting, prongs, metal color, proportions, and number of stones. " +
  "Change only the background, lighting, and surrounding environment. Do not redesign or alter the jewelry.";

/* Photos 2–5 for each kind of piece. The last one is always the on-model shot. */
const VIEWS = {
  ring: [
    "standing upright on the bottom of its band and photographed exactly from the side, at the level of the band, so that the band appears as one complete round circle facing the camera with the setting at the top of the circle. Because the camera looks at the ring from its side, the center stone is seen in profile, edge-on: its flat table on top, the sloping crown, the girdle, and the pointed pavilion going down between the prongs. From this angle the face-up outline of the stone cannot be seen at all: no heart, oval, round or square outline, only the stone's side silhouette, which is a low, wide shape, like a gem drawn in cross-section. The ring is one solid piece and the setting is not turned toward the camera",
    "standing upright on the surface on the bottom of its band with the stone at the top, turned about 60 degrees away from the camera and photographed from slightly below the level of the stone, so that the whole ring is visible at once: the band appears as a wide oval loop and the side of the setting, the prongs and the gallery under the stone are shown in profile. The ring is one solid piece; the band is a complete round loop that stays attached to the setting. It is not seen edge-on as a flat strip, not lying flat on the surface, and the setting is not tilted or turned on the band",
    "in an extreme macro close-up of the stones and the setting",
    (who) => `being worn properly on the ring finger of a ${who} hand that rests flat and relaxed on black fabric, fingers extended straight and slightly apart, photographed from directly above. The band wraps completely around the base of the ring finger, below the knuckle, crossing the finger at a right angle, so any shoulders, side stones or pavé on the band run around the finger, to the left and right of the center. The top of the ring sits flat and centered on the back of the finger. If the stone is elongated (oval, pear, marquise, emerald or radiant cut), its long axis runs along the length of the finger, pointing toward the fingertip. The ring is true to life size, so it is no wider than the finger. It is on no other finger, not turned, not tilted, and not held`,
  ],
  necklace: [
    "laid flat and viewed from directly above",
    "in an extreme macro close-up of the stones, links and clasp",
    "fastened closed around the neck of a black velvet jewelry display bust and hanging naturally from the neck at its true length, with the clasp at the back of the neck. It hangs down the chest of the bust the way a worn necklace does; it is not lying flat on the chest as a loop",
    (who) => `being worn properly by a ${who.replace("'s", "")}: fastened around the neck and lying flat against the skin of the chest, at true life size, not held in the hand. Black clothing with an open neckline, cropped from the chin to the chest`,
  ],
  earrings: [
    "as a single earring viewed from the side, showing the post and backing",
    "in an extreme macro close-up of one earring",
    "as the pair lying on the surface, viewed from directly above",
    (who) => `being worn properly on a ${who} ear: the post goes through the earlobe and the earring sits against or hangs from the lobe at true life size, not held in the fingers. Tight close-up of one ear and the jawline with the hair pulled back`,
  ],
  bracelet: [
    "laid flat in a straight line and viewed from directly above",
    "in an extreme macro close-up of the links, stones and clasp",
    "standing upright as a closed loop, three-quarter view",
    (who) => `being worn properly on a ${who} wrist: fastened closed and wrapped all the way around the wrist at true life size, not held or draped over the fingers. The hand is relaxed, with a black sleeve, tight close-up on the wrist`,
  ],
  watch: [
    // photo 2 follows the owner's reference photograph (2026-12-04): the watch lying on the ground, turned toward a low camera
    // Chosen wording (2026-12-04, after three takes): the first turned the case a quarter turn but left the dial upright; the
    // sideways take with the dial turned too (the owner's reference pose) misspelled the small dial print, which the owner
    // would not accept; so the watch stands on its 6 o'clock edge with the dial upright, which the model renders cleanly.
    "resting on the ground on the lower edge of its case, the 6 o'clock side, and on the first links of the bracelet or strap, so the dial stands upright exactly as when the watch is worn: 12 o'clock at the top of the case, the crown on the right-hand side of the case at 3 o'clock, the dial text reading horizontally. The watch leans back slightly and is turned about thirty degrees from the camera; the rest of the bracelet or strap trails away behind it to the right, softly out of focus. The camera is low, almost at the level of the ground, with a shallow depth of field so the dial is razor sharp and the far links blur; the watch fills most of the frame width",
    "in an extreme macro close-up of the dial, filling the frame: the hour markers, hands, printed text, logo and the inner edge of the bezel, every detail of the dial sharp",
    "standing upright, from a three-quarter angle, showing the side of the case, the crown and the bracelet or strap",
    (who) => `being worn properly on a ${who} wrist: strapped closed around the wrist with the dial facing up, at true life size, not held in the hand. The cuff of a black suit sleeve is just behind it, tight close-up on the wrist`,
  ],
};
VIEWS.band = VIEWS.ring;
VIEWS.pendant = VIEWS.necklace;
VIEWS.chain = VIEWS.necklace;

/* The catalog; withShapes adds the same pieces in their other stone shapes (js/pricing.js makes them, marked variantOf). */
function loadCatalog(withShapes = false) {
  const window = {};
  for (const f of withShapes ? ["catalog.js", "pricing.js"] : ["catalog.js"]) new Function("window", fs.readFileSync(path.join(ROOT, "js", f), "utf8"))(window);
  return window.CATALOG;
}

/* Per-piece corrections from the owners' and the user's photo review (2026-11-23). `center` replaces the centre-stone
   sentence; `note` is appended to every prompt for that piece. These survive any regeneration. */
const PIECE_NOTES = {
  // Camille (2026-12-09): the owners want one baguette on each side and nothing else; two shoots kept adding rounds
  "camille-emerald-single-baguette-ring": {
    note: "STRICTLY THREE STONES IN TOTAL: the emerald-cut centre and ONE tapered baguette on each side of it. Beyond each baguette the band is bare, smooth, unset polished gold: NO small round diamonds, NO pave, NO accent stones of any kind anywhere on the band or shoulders.",
  },
  "luna-east-west-emerald-ring": {
    center: "with a natural green emerald centre stone, emerald cut, about 1 carat, set horizontally (east-west) in a low full bezel, and a few small round white diamonds on each shoulder of the band",
    note: "The centre stone is a GREEN emerald, never a white diamond. Small white diamonds sit on the shoulders, as in the owners' reference.",
  },
  // Tennis bracelets added 2026-11-30: the stones are fancy cuts, not the default small rounds
  "serena-oval-tennis-bracelet": {
    center: "set with about 3.00 ct of oval-cut colourless white diamonds, all the same size, set east-west end to end in low four-prong baskets so the ovals touch in one continuous row",
    note: "Every stone is an OVAL cut, never round; the ovals lie sideways along the length of the bracelet.",
  },
  "medley-multi-stone-tennis-bracelet": {
    center: "set with about 3.50 ct of colourless white diamonds in mixed cuts: a repeating sequence of round, oval, pear, marquise and emerald-cut stones of similar size, each in its own prong setting, in one continuous line",
    note: "The stone shapes visibly differ from one to the next along the whole bracelet; no two neighbouring stones share a shape.",
  },
  "palais-emerald-cut-tennis-bracelet": {
    center: "set with about 4.00 ct of emerald-cut colourless white diamonds (rectangular step cuts), all the same size, set side by side in four-prong settings so their long sides touch in one straight row",
    note: "Every stone is a colourless WHITE diamond in an emerald (rectangular step) cut; there are no green emeralds and no round stones.",
  },
  "flora-marquise-tennis-bracelet": {
    center: "set with about 3.00 ct of marquise-cut colourless white diamonds, all the same size, set point to point east-west in slim two-prong settings so the row reads as an unbroken line of pointed leaf shapes",
    note: "Every stone is a MARQUISE cut, pointed at both ends, never round or oval.",
  },
  "amour-heart-tennis-bracelet": {
    center: "set with about 3.00 ct of heart-shaped colourless white diamonds, all the same size, each heart upright with its point toward the wrist's edge and its two lobes toward the inside, in slim three-prong settings, so the row reads as a continuous line of small hearts",
    note: "Every stone is a HEART shape with two rounded lobes and a single point, never round, oval or pear.",
  },
  "arcadia-open-cuff": { note: "Both ends of the cuff are identical: the same rounded end-cap shape and size, exact mirror images of each other." },
  "lattice-pave-link-bracelet": { note: "The links alternate strictly: one polished plain oval link, then one rectangular link fully set with small white diamonds, repeating around the bracelet, with a lobster clasp. All links are high-polish, none brushed." },
  "regent-curb-chain": { note: "The curb links are slightly more open and individually visible, as in the owners' reference, not tightly packed." },
  "micro-cuban-chain": { note: "The link design is right; present the chain in a compact loop that fills the frame comfortably rather than a long loose one." },
  "nova-bezel-chain": { note: "No pendant at all. Seven small round white diamonds, each in a round gold bezel, spaced evenly along a fine cable chain." },
  "mosaic-pave-segment-chain": { note: "The polished chain sections are a round twisted rope chain like the owners' reference, not curb links; three slim bars fully set with small white diamonds sit between them." },
  "nova-pave-dome-ring": { note: "Every pavé diamond is colourless white; none are brown, champagne or coloured." },
  "open-horizon-ring": { note: "One single band, open at the front, the two ends finishing in smooth rounded polished gold tips; no beads, no second band, no stones." },
};
let RUN_NOTE = ""; // --note "..." adds a one-off correction to every prompt of this run

/* What the piece is, in words, built from the owners' design brief (js/catalog.js). */
function describe(p) {
  // Watches (2026-12-03): the record's own brief, rendered without any house name, logo or lettering
  // The owners resell the houses' own watches (2026-12-04): the photo shows the exact reference as the house makes it,
  // with its dial text, emblem and bezel markings, nothing redesigned, simplified or added
  if (p.type === "watch") return `the ${p.brand} ${p.model} reference ${p.ref}, exactly as ${p.brand} makes it, with its own dial printing, logo and emblem, hands, markers, bezel, crown and bracelet or strap, nothing redesigned, simplified or added: ${p.brief}; the watch standing upright or laid at a slight angle with the dial facing the camera, the bracelet or strap closed in a loop beneath it${RUN_NOTE ? ". " + RUN_NOTE : ""}`;
  const kind = { ring: "ring", band: "wedding band", bracelet: p.cls === "cuff" ? "cuff bracelet" : "bracelet", chain: "chain necklace", pendant: "pendant necklace", earrings: "pair of earrings" }[p.type] || p.type;
  const detail = (p.brief || p.setting || "").replace(/\.$/, "");
  const parts = [`a ${kind} in polished 14K yellow gold (warm gold, not brassy bright yellow)`, detail];
  const fix = PIECE_NOTES[p.id] || {};
  if (fix.center) parts.push(fix.center);
  else if (p.render) parts.push(p.render); // the catalog record's own description of the stones (pieces added 2026-12-01)
  else if (p.carats) parts.push(`with a single ${p.shape.toLowerCase()}-cut ${p.carats[0]} carat white diamond center stone${p.accentCtw ? ` and about ${p.accentCtw.toFixed(2)} ct of small round accent diamonds` : " and no other stones at all: the band, shoulders, gallery and under-setting are plain polished gold with no pavé, no hidden halo and no accent diamonds"}`);
  else if (p.accentCtw) parts.push(`set with about ${p.accentCtw.toFixed(2)} ct of small round white diamonds`);
  else parts.push(p.type === "chain" || p.type === "bracelet" ? "no gemstones and no pendant, charm, bead or other attachment: the chain alone with its clasp" : "no gemstones");
  if (p.gem) parts.push("the coloured gemstones rendered in their true, saturated colour exactly as described and never as white diamonds; only the stones described as white diamonds are colourless"); // 2026-12-07
  if (p.widthMm) parts.push(`about ${p.widthMm} mm wide`);
  if (p.type === "chain") parts.push("20 inches long, laid in a loose loop");
  if (p.type === "pendant") parts.push("on an 18 inch fine cable chain, laid in a loose loop with the pendant at the centre, the pendant seen face on");
  if (p.type === "earrings") parts.push("shown as the matched pair: the two identical earrings side by side a little apart, both face on and upright as they hang from the ear, their posts, hooks or hinges behind them and out of sight, nothing else in the frame"); // 2026-12-06
  if (p.type === "bracelet" && p.cls !== "cuff") parts.push("7.5 inches long, laid in a loose loop with the clasp visible");
  const text = parts.filter(Boolean).join(", ");
  const extra = [fix.note, RUN_NOTE].filter(Boolean).join(" ");
  return extra ? `${text}. ${extra}` : text;
}

/* The backdrop text for a watch (2026-12-04): the jewelry style asks for warm gold, so a steel or two-tone watch must keep its
   cool silver metal; and the house's own dial text and logo belong on the watch, so only other text is forbidden. */
function watchStyle(p, n) {
  const metal = /gold/i.test(p.material) && !/steel/i.test(p.material) ? "the gold warm rather than bright yellow" : /steel/i.test(p.material) && /gold/i.test(p.material) ? "the steel parts cool silver-white stainless steel and only the gold parts warm gold" : "the case and bracelet cool silver-white stainless steel with brushed and polished surfaces, no gold tone anywhere on the metal";
  return STYLE(n).replace(/jewelry house/g, "watch and jewelry house").replace(/delicate diamond reflections/g, "crisp reflections on the polished case and crystal").replace(/the gold warm rather than bright yellow/, metal)
    .replace(/No text, no lettering, no logos, no watermark/, "The watch keeps its own dial text, logo and markings exactly; no other text, no watermark");
}

/* Prompt for photo 1 (text only). */
function fullPrompt(p) {
  if (p.type === "watch") return `Luxury wristwatch product photograph of ${describe(p)}. ${watchStyle(p, 1)}`;
  return `Luxury fine jewelry product photograph of ${describe(p)}. ${STYLE(1)}`;
}

/* Prompt for photo 1 when the owners' source photos are attached. */
function refPrompt(p, count) {
  return (
    `The ${count === 1 ? "attached photograph shows" : `${count} attached photographs show`} one piece of jewelry from a shop listing` +
    `${count > 1 ? "; the first is the primary reference and the others show the same piece from other angles" : ""}. ` +
    `Create a new luxury fine jewelry product photograph of this exact design: the same silhouette, setting, prongs, band profile, links, ` +
    `stone shapes, stone count and proportions as in the reference, rendered as ${describe(p)}. ` +
    `Reproduce the design faithfully; do not simplify, embellish or restyle it, and do not copy the reference's background, props, text or watermark. ` +
    `Where the reference differs from the description above in the number or placement of stones, in the metal colour, or by showing a pendant, charm or second piece, follow the description. All diamonds are colourless white unless the description says otherwise, even if the reference shows brown, yellow or coloured stones; otherwise ${PRESERVE.charAt(0).toLowerCase() + PRESERVE.slice(1)} ${STYLE(1)}`
  );
}

/* Pieces whose stones are white diamonds and nothing else. Beside white gold they lose the yellow metal's warm reflections; without that
   sentence they came out slightly champagne (seen 2026-12-17). */
const whiteStones = (p) => (!p.gem || p.gem === "white") && (!!p.carats || p.accentCtw > 0);

/* Prompt for a white or rose gold version of an existing yellow gold photo. */
function colorPrompt(p, color) {
  return (
    "The attached image is a product photograph of one piece of jewelry in yellow gold. Create the identical photograph " +
    "— the same piece, same angle, same framing, same lighting, same background and reflections, same stones — " +
    `with one change only: every part of the metal, the prongs and the setting included, is now ${COLORS[color]}. ` +
    (color === "white" && whiteStones(p)
      ? "The diamonds keep every facet, their cut, size and place. They are colourless: beside white metal they no longer pick up warm yellow or pink reflections, so they look clean, bright, neutral white. Do not move, resize, redesign or re-light anything. "
      : "The diamonds and gemstones keep their exact colour, cut and sparkle. Do not move, resize, redesign or re-light anything. ") +
    "Preserve the exact jewelry design, gemstone shape, setting, prongs, proportions, and number of stones."
  );
}

/* Prompt for the same piece with another centre stone (--shapes): the piece's own photo with only the stone changed. */
const SHAPE_LOOK = {
  Round: ["a round brilliant cut diamond, a true circle with the classic starburst facets", "held by slim prongs spaced evenly round it"],
  Oval: ["a classic full oval brilliant cut diamond, generously rounded at both ends and about 1.4 times as long as it is wide, neither narrow nor pointed", "held by four slim claw prongs near its curved ends"],
  Emerald: ["an emerald cut diamond, a rectangle about 1.4 times as long as it is wide with cut corners and long parallel step facets like a hall of mirrors", "held by a slim prong at each cut corner"],
  Cushion: ["a cushion cut diamond, a soft square with gently bowed sides and rounded corners", "held by a slim prong at each rounded corner"],
  Pear: ["a pear shaped brilliant cut diamond, about 1.5 times as long as it is wide, one rounded end and one point", "held by a V-shaped prong guarding the point and slim prongs round the curved end"],
  Radiant: ["an elongated radiant cut diamond, a tall rectangle about 1.35 times as long as it is wide with cut corners and bright crushed-ice brilliant facets", "held by a slim prong at each cut corner"],
  Marquise: ["a marquise cut diamond, a long boat shape about twice as long as it is wide with a point at both ends", "held by a V-shaped prong guarding each point and slim prongs along the sides"],
  Princess: ["a princess cut diamond, a sharp-cornered square with brilliant chevron facets", "held by a V-shaped prong at each of its four sharp corners"],
  Asscher: ["an Asscher cut diamond, a square with wide cut corners and concentric step facets forming an X", "held by a slim prong at each cut corner"],
  Heart: ["a heart shaped brilliant cut diamond with two even lobes, a clear cleft and a point", "held by a V-shaped prong guarding the point and slim prongs on the lobes"],
};
const SHAPE_OUTLINE = { Round: "a circle", Oval: "an oval", Emerald: "an upright rectangle with cut corners", Cushion: "a soft square with rounded corners", Pear: "a teardrop",
  Radiant: "an upright rectangle with cut corners", Marquise: "a boat shape with a point at both ends", Princess: "a sharp-cornered square", Asscher: "a square with wide cut corners", Heart: "a heart with two lobes, a cleft and a point" };
/* How the stone is held, where it is not simply by prongs (2026-12-17, read off the photos): the test run put prongs on the Adeline's bezel. */
const FULL_BEZEL = new Set(["RG-001", "RG-003", "ER-003", "ER-018", "ER-054", "ER-061", "ER-067", "ER-070", "CH-043", "CH-044", "CH-058"]);
const RIM = { // a rim of gold round the stone, and prongs on it
  "RG-002": "slim gold rim", "ER-006": "gold frame", "ER-050": "milgrain-beaded rim", "ER-051": "thin polished rim under the stone", "CH-034": "thin scalloped rail", "CH-045": "fine wire rim", "CH-046": "fine wire rim", "CH-059": "thin rim", "CH-060": "fine rim", "CH-061": "fine twisted-rope rim",
};
const HALO = new Set(["RG-005", "RG-010", "ER-004", "ER-009", "ER-014", "ER-020", "ER-024", "ER-028", "ER-032", "ER-036", "ER-045", "ER-060", "ER-063", "CH-038", "CH-039", "CH-040", "CH-041", "CH-042", "CH-057"]); // the test run left a round stone in a teardrop halo
const SIDEWAYS = new Set(["RG-006", "CH-043", "CH-044", "CH-061"]); // stones set sideways though the name does not say so
const HOLD_NOTE = {
  "CH-032": "It is held exactly as the original is, at its left and right ends only, by the same two small cone-shaped gold caps that join it to the chain. There are no prongs or claws anywhere: the long edges and the corners of the stone are bare. ",
  "RG-008": "It is held by four pairs of slim claws and nothing else, exactly as the original is: one pair at the middle of the top, one at the middle of the bottom, one at the middle of the left side and one at the middle of the right side. There are no claws at the corners. ",
  "ER-030": "It is held exactly as the original is: two curved caps of polished gold, one over its top edge and one over its bottom edge, reshaped to hug the new outline, the left and right sides of the stone left open. There are no prongs. ",
  "RG-006": "It is held exactly as the original is: sunk flush into the flat signet face inside the same slim stepped frame, and that frame now follows the new stone's outline. The signet face and its broad tapered shoulders keep their exact size and shape. There are no prongs. ",
  "ER-048": "It sits in the same head as the original: the pointed petals of the opening tulip rise on both sides of the stone and end in the claws that hold it, reshaped just enough to fit the new outline. ",
  "ER-022": "The petal-shaped prongs, the petals that curl round the stone and the small bud above it stay, fitted to the new outline. ",
  "ER-057": "The petal-shaped prongs stay as they are, fitted to the new outline. ",
};
/* What a setting loses easily when its stone changes (seen in the first 32 rings): said once more, after how the stone is held. */
const STYLE_NOTE = {
  "ER-015": "The diamond-lined arm of the band that comes down on the left runs on under the stone and shows below its bottom edge as a short arc of five small diamonds set in gold; that arc stays and follows the bottom edge of the new stone. ",
  "ER-020": "It is a double halo, as in the original: two complete rows of small stones, one inside the other, an inner row right against the centre stone and an outer row round that one, with a fine line between them. Both rows run all the way round; to make room the centre stone is as small beside its two rows as the original is. ",
  "ER-032": "The halo is scalloped, as in the original: one row of fairly large round diamonds, each sitting in its own round scallop of gold with a fine beaded edge, so the outside edge of the halo is a row of soft round petals on every side and at every corner, never a straight or smooth line. ",
  "RG-005": "The halo is finely scalloped, as in the original: one row of small round diamonds, each in its own little cup with tiny gold beads between them, so its outside edge is a row of small curves, never a smooth line. ",
  "RG-007": "The prongs stay white metal with round tips, as in the original, while the band stays as it is. ",
  "RG-009": "At each corner or end it is held by a pair of slim claws side by side, as in the original. ",
  "RG-010": "The halo keeps the original's fine beaded milgrain line along both its inner and its outer edge, with the small stones set a little apart in the gold between them. ",
  "CH-037": "The small gold ball at the foot of the bail joins straight to the top of the stone's setting, with no other stone between them. ",
  "CH-034": "At each corner or end it is gripped by a pair of claws side by side, as in the original. ",
  "CH-039": "It is a flower halo, as in the original: round diamonds in alternating large and small sizes, each held by its own prongs, with a large one at the top, the bottom, the left and the right, so its outside edge looks like petals. ",
  "CH-040": "It is an open flower halo, as in the original: round diamonds in alternating large and small sizes that stand a little away from the stone all round, so the dark velvet shows in the gap between the stone and the halo. ",
  "CH-063": "The two diamond-set strands of the bail stay as they are and meet the top edge of the new stone. ",
};
const DOUBLE_HALO = new Set(["ER-020", "ER-036"]);
const HIDDEN_HALO = new Set(["ER-005", "ER-013"]); // the halo lies under the stone and is not seen from the front
const MAIN_STONE = { "CH-049": "large stone at the bottom of the column (the two small round stones above it stay round, with their size and prongs)", "CH-064": "large lower stone (the small round stone above it and the link between them stay)" };
function shapePrompt(p, base) {
  const [look, prongs] = SHAPE_LOOK[p.shape];
  const pair = p.type === "earrings", item = pair ? "pair of earrings" : p.type, stone = pair ? "main stone of each earring" : MAIN_STONE[base.sku] || "centre stone";
  const long = ["Oval", "Emerald", "Pear", "Radiant", "Marquise"].includes(p.shape);
  const sideways = /east-west|sideways/i.test(base.name) || SIDEWAYS.has(base.sku);
  const outline = sideways ? SHAPE_OUTLINE[p.shape].replace("an upright rectangle", "a lying rectangle") : SHAPE_OUTLINE[p.shape];
  const hold = HOLD_NOTE[base.sku] ||
    (FULL_BEZEL.has(base.sku) ? `It is held exactly as the original is, by a full bezel and nothing else: one continuous rim of gold with the same width, height, bevel and finish as the original rim, and that rim is now ${outline}, touching the edge of the stone all the way round. There are no prongs, claws or beads anywhere on the ${item}, and no gap between the stone and its rim. ` :
      RIM[base.sku] ? `The ${RIM[base.sku]} round the original stone changes with it: it is now ${outline}, following the edge of the new stone at the same width, and nothing of the original ${base.shape.toLowerCase()} outline is left; the prongs on it have the same style and tips as the original's. ` : "");
  const lie = p.shape === "Heart" ? "The cleft is at the top and the point at the bottom. " : !long ? "In the photograph the stone is as wide as it is tall. " :
    sideways ? `The stone lies sideways as the original stone does, its long side ${p.type === "pendant" ? "level, pointing to the chain on both sides" : "running along the band"}${p.shape === "Pear" ? ", its point to the right" : ""}: in the photograph it is clearly wider than it is tall. ` :
    p.type === "pendant" || pair ? `The stone hangs upright${p.shape === "Pear" ? " with its point up" : ""}. ` :
    `The stone stands upright, its long side running across the band toward the fingertip${p.shape === "Pear" ? ", point up" : ""}: in the photograph it is clearly taller than it is wide, never wider than tall. `;
  return (
    `The attached image is a product photograph of one ${item} with ${pair ? `${base.shape.toLowerCase()} main stones` : `${/^[AEO]/.test(base.shape) ? "an" : "a"} ${base.shape.toLowerCase()}-cut centre stone`}. Create the identical photograph ` +
    `with one change only: the ${stone} is now ${look}, colourless white, with about the same carat weight and face-up size as the original stone${HOLD_NOTE[base.sku] || FULL_BEZEL.has(base.sku) ? "" : `, ${prongs}, in the same style as the original's prongs`}. ${hold}${STYLE_NOTE[base.sku] || ""}${lie}` +
    (FULL_BEZEL.has(base.sku) || HOLD_NOTE[base.sku] ? "Do not add a halo. " :
      HIDDEN_HALO.has(base.sku) ? "The tiny halo of this ring is hidden under the stone: from the front the stone's edge is bare, with no ring of small stones round it. " :
      HALO.has(base.sku) ? `The halo changes together with the stone: ${DOUBLE_HALO.has(base.sku) ? "both rows of small stones round it are" : "the halo of small stones right round it is"} now ${outline}, following the edge of the new stone closely and evenly at the same width as before, with small stones of the same size and style. Nothing of the original ${base.shape.toLowerCase()} outline is left. ` :
      "If a halo or a collar of small stones surrounds the original stone, it follows the new stone's outline at the same width, with the same style of small stones; if there is none, do not add one. ") +
    `Everything else is the same ${item} and the same photograph: the ${pair ? "tops, links, posts and any small stones" : p.type === "pendant" ? "chain, bail and every link" : "band with its exact width, thickness, profile, shoulders and any small stones"}, the height of the setting, the metal colour and polish, ` +
    "the camera angle, the size and position of the piece in the frame, the background, its folds, the lighting, the shadows and the reflections. " +
    `Do not move, resize, redesign or re-light the ${item}, and do not add stones, engraving, text or a second piece.` +
    (RUN_NOTE ? ` ${RUN_NOTE}` : "")
  );
}

/* Prompt for the same ring with a pavé band (--pave): the ring's own photo with only its band changed; a second photo shows our pavé. */
const PAVE_GUIDE = "lumiere-round-pave-solitaire";
function pavePrompt(p, base) {
  const set = base.accentCtw > 0; // side stones or a halo of its own
  return (
    "Two photographs are attached. Photograph 1 is the product, one ring. Photograph 2 shows a different ring: it is only a guide to what a pavé band looks like, " +
    "the size of its small diamonds, the tiny gold beads that hold them and the fine gold edge on either side of them; nothing else of that ring may appear. " +
    "Create photograph 1 again with one change only: its plain polished band is now a pavé band. A single row of small round brilliant cut white diamonds, all the same size, " +
    `is bead-set along the outside of the band on both shoulders, starting right beside ${set ? "the setting and its side stones" : "the setting of the centre stone"} and following the band on both sides to where it turns away from the camera. ` +
    "Left and right match. The band keeps its exact width, thickness, curve and outline, and the inside of the band, seen behind the stone, stays plain polished gold. " +
    `Everything else is the same ring and the same photograph: the centre stone with its exact shape, size, colour and facets, every prong, the gallery${set ? ", every side stone and any halo" : ""}, the metal colour, ` +
    "the camera angle, the size and position of the ring in the frame, the green velvet and its folds, the lighting, the shadows and the reflections. " +
    "Do not move, resize, redesign or re-light the ring. One ring only, no stones anywhere else, no engraving, no text, no logos, no hands." +
    (RUN_NOTE ? ` ${RUN_NOTE}` : "")
  );
}

/* Photos that show the wrong thing (2026-12-17): the piece's own photo made again with that one thing put right. Used by a photo list
   for these photo numbers; the other views are then made from the corrected photo 1. */
const FIX = {
  "wren-radiant-sideways-pendant": { photos: [1], text:
    "The attached image is a product photograph of one pendant necklace. Create the identical photograph with one change only: the radiant cut diamond is turned on its side by a quarter turn, " +
    "so that its long sides lie level. In the photograph the stone is now clearly wider than it is tall, about 1.35 times; it keeps its size, its cut corners and its bright crushed-ice facets. " +
    "It is held by the same four gold claws, one at each cut corner. The squared gold bail with its single small round diamond stays upright with its exact size and shape, and now meets the middle of the stone's long upper edge. " +
    "Everything else is the same pendant and the same photograph: the bail, the chain with every link, the metal colour and polish, the camera angle, the size and position of the bail and the chain in the frame, " +
    "the green velvet and its folds, the lighting, the shadows and the reflections. Do not move, resize, redesign or re-light anything else, and do not add stones, engraving, text or a second piece." },
  "monaco-emerald-three-stone-ring": { photos: [1, 3], text:
    "The attached image is a product photograph that shows two rings: a three-stone ring, an emerald cut centre diamond with a smaller emerald cut diamond on each side on a plain polished gold band, and in front of it, " +
    "touching it, a second ring, a curved gold band set with a row of small round diamonds. Create the identical photograph with one change only: the second ring is gone. The whole curved band, its gold and every one of its small round diamonds " +
    "is taken away, and where it lay only the empty background shows, with the soft natural shadow of the remaining ring. The three-stone ring stays exactly as it is: its three diamonds with their exact shapes, sizes and facets, every prong, " +
    "and its slim band, which is plain polished gold without any stones and runs back behind the stones; no part of a band shows below the stones. " +
    "The camera angle, the size and position of the ring in the frame, the surface, its folds, the lighting and the reflections stay the same. One ring only. Do not add stones, engraving, text or a second piece." },
};

/* The owners' chosen source photos for a piece, as upload-ready files: owners' pick first, then its listing's gallery, then any second listing. */
let sourcesIndex = null;
function referenceImages(p, max) {
  if (!max) return [];
  if (sourcesIndex === null) sourcesIndex = fs.existsSync(SOURCES) ? JSON.parse(fs.readFileSync(SOURCES, "utf8")) : {};
  const e = sourcesIndex[p.sku];
  if (!e || !e.images || !e.images.length) return [];
  const ordered = [...e.images.filter((i) => i.pick), ...e.images.filter((i) => !i.pick && !i.alt), ...e.images.filter((i) => !i.pick && i.alt)];
  const refs = [];
  for (const i of ordered) {
    if (refs.length >= max) break;
    let file = path.join(SOURCES_DIR, p.sku, i.file);
    if (!fs.existsSync(file)) continue;
    let ext = i.file.split(".").pop().toLowerCase();
    if (!["png", "jpg", "jpeg", "webp"].includes(ext)) {
      // OpenAI accepts png, jpeg and webp only; macOS sips converts avif and the rest.
      fs.mkdirSync(TMP, { recursive: true });
      const out = path.join(TMP, `${p.sku}-${i.file}.png`);
      try {
        if (!fs.existsSync(out)) execFileSync("sips", ["-s", "format", "png", file, "--out", out], { stdio: "ignore" });
        file = out; ext = "png";
      } catch (err) { continue; }
    }
    const buf = fs.readFileSync(file);
    if (buf.length < 6000 || buf.length > 20e6) continue;
    refs.push({ buf, mime: MIME[ext] || "image/png", name: `${refs.length + 1}.${ext}`, source: `reference/sources/${p.sku}/${i.file}`, pick: !!i.pick });
  }
  return refs;
}

/* Prompt for photos 2–5, sent together with photo 1 as the reference. */
function viewPrompt(p, view) {
  // A piece can override one view in the catalog: viewNotes: { 2: "…" } (keyed by photo number).
  const v = (p.viewNotes && p.viewNotes[view + 1]) || (VIEWS[p.type] || VIEWS.ring)[view - 1];
  const who = (p.type === "chain" && p.cls === "gold") || p.tags.some((t) => ["signet", "cuban", "franco", "mens"].includes(t)) ? "man's" : "woman's";
  const worn = typeof v === "function";
  const what = worn ? v(who) : v;
  if (p.type === "watch") return (
    `The attached image is a product photograph of the ${p.brand} ${p.model} reference ${p.ref}. Create a new photograph of this exact same watch — ` +
    "the identical case, bezel, dial with its exact printed text, logo, markers and hands, crown, and bracelet or strap, the identical metal and metal colour — " +
    `now shown ${what}. Do not redesign, simplify or embellish the watch; it is the real ${p.brand}, not a replica. ${worn ? WORN_STYLE(view + 1) : watchStyle(p, view + 1)}`
  );
  return (
    "The attached image is a product photograph of one piece of jewelry. Create a new photograph of this exact same piece — " +
    "the identical design, the identical metal and metal color, and the identical stones in the same number, shapes, sizes and arrangement — " +
    `now shown ${what}. Do not redesign, simplify or embellish the piece. ${PRESERVE.replace("Change only the background, lighting, and surrounding environment. ", "")} ${worn ? WORN_STYLE(view + 1) : STYLE(view + 1)}`
  );
}

/* Guide photos for the poses: rings of ours that already have them, one without and one with diamonds on the band, so that nothing of the
   guide ring creeps onto the piece; bands are guided by bands. */
const POSES = {
  lay: { n: LAID, guide: { plain: "elara-oval-solitaire", set: "lumiere-round-pave-solitaire", band: "crown-channel-princess-band" } },
  up: { n: RAISED, guide: { plain: "evermore-round-solitaire", set: "penelope-princess-cathedral-ring", band: "infinity-full-eternity-band", bare: "classic-knife-edge-band/5" } }, // bare: a band without any stone (a cuff once came out as an eternity band)
};
/* Rings with side stones or a halo whose band itself is plain gold in their photo (checked by eye, 2026-12-17) */
const PLAIN_BAND = new Set("RG-001 ER-011 ER-012 ER-029 ER-044 ER-063 ER-066 ER-095 ER-096 ER-100 ER-101 ER-102".split(" "));
const plainBand = (p) => !p.accentCtw || PLAIN_BAND.has(p.sku) || /^RG-0[789]\d$/.test(p.sku); // RG-071…: the birthstone rings
const OUTLINE = { Round: "a true circle", Cushion: "a soft square, as wide as it is tall", Princess: "an exact square", Asscher: "an exact square with cut corners", Heart: "a heart about as wide as it is tall" };
/* What a ring must keep when it is laid down or raised, where the first try lost it (2026-12-17) */
const POSE_NOTES = {
  "open-horizon-ring": "This ring is a solid gold cuff without a single stone: one smooth polished band that does not close. At the middle of the front there is a small open gap, and on both sides of it the band swells into a thick, smooth, rounded tip. Raised, the gap and the two rounded tips are at the top, facing the lens.",
  "juliet-round-twist-ring": "The shoulders of this ring are twisted and must stay so: on each side a smooth polished strand and a second strand set with a row of small round diamonds cross over each other like a loosely twisted ribbon before they reach the centre stone, and both strands show clearly. It is not a single straight row of diamonds.",
  "juliette-chain-link-ring": "This whole ring is made of oval chain links joined into a circle, all the way round: there is no plain band anywhere. Raised, the links at the bottom show from the inside, rounded and polished, with the same openings between them as the links at the top; only the one link at the middle of the front is set with small diamonds.",
  "dorothea-nested-kiss-band": "The front of this band is not straight: it dips in a clear, soft V at the middle, so that it can nest against another ring. The two pointed stones lie at the bottom of that V, tip to tip, each slanting down toward the middle, and the small round diamonds climb from them up both sides. Raised, the V still dips clearly toward the lens at the top of the ring.",
  "dahlia-bombe-pave-ring": "The front of this ring is a tall, round dome and must stay one: seen from the front it swells high in the middle, about twice as high there as at the left and right ends, where it narrows smoothly to a slim band. Its upper and lower outline are both curved; it is not a band of even width. The small round diamonds run in concentric rows round the crown of the dome.",
  "gwendolyn-pear-baguette-bezel-ring": "This ring is not symmetrical: one half of the band carries pear shaped stones and the other half baguettes, and the two meet at the middle of the front. Seen from the front, the left half shows pears only, in bezels, one behind the other along the band and all pointing the same way, to the right; the right half shows one flat line of rectangular baguettes in bezels, end to end. No pears on the right, no baguettes on the left, and no stone that is pointed at both ends.",
};
const THREE_QUARTER = "The stones run three quarters of the way round this band; photograph 1 shows them along the front and round one side to the back. Raised, the row of stones covers the whole top of the ring and goes on without a break down both sides, well past the widest point of the ring, as far as the lower quarter: at the far left and the far right the stones are seen from the side, one below the other. Only the lowest quarter of the band, at the bottom of the picture, is plain polished gold.";
const poseNote = (p, pose) => POSE_NOTES[p.id] || (pose === "up" && /three-quarter/.test(p.id) ? THREE_QUARTER : "");
const guideFor = (p, pose) => { const g = POSES[pose].guide; return g[!p.carats ? (g.bare && !p.accentCtw && !p.gem ? "bare" : "band") : plainBand(p) ? "plain" : "set"]; }; // an id, or id/photo number
function posePrompt(p, pose) {
  const headed = !!p.carats;
  const how = pose === "lay"
    ? (headed
      ? "laid down on the velvet: the ring lies flat on the cloth with the band running back behind the stone, the top of the ring toward the camera and the centre stone facing the lens. " +
        "The inside of the back of the band shows above the shoulders as a low flat oval; no part of the band shows below the stone. "
      : "laid down on the velvet: the ring lies flat on the cloth like a hoop on a table, the front of the band facing the lens and the inside of its back showing above the front as a low flat oval. ") +
      "The camera looks at it straight on from slightly above; the ring is level, not leaning, not turned to one side and not standing. "
    : (headed
      ? "slightly raised: the ring leans back on the velvet on the lower part of its band with the centre stone at the top, facing the lens; both shoulders curve down from the stone and the inside of the lower band shows beneath it. "
      : "slightly raised: the ring leans back on the velvet on its lower edge so that its whole round shape shows, the front of the band at the top facing the lens and the inside of the lower band showing beneath it. ") +
      "The camera looks at it straight on; the ring is level from left to right. ";
  return (
    `Two photographs are attached. Photograph 1 is the product, one ring. Photograph 2 shows a different ring: it is only a guide to the pose, the camera angle and the framing, and nothing of its ring, stones or band may appear. ` +
    "Create a new photograph of exactly the ring in photograph 1: the identical design, metal and metal colour, the identical prongs, gallery, band width, band profile and surface, and the identical stones in the same number, shapes, sizes and arrangement. " +
    (headed && plainBand(p) ? (p.accentCtw ? "Apart from the small stones seen in photograph 1 its band is plain polished gold. " : "Its band is plain polished gold without any stones. ") : "") +
    (headed && pose === "lay" ? (OUTLINE[p.shape] ? `Seen from the front its centre stone is ${OUTLINE[p.shape]}; photograph 1 shows it at an angle. ` : "Its centre stone keeps the length and width it has in photograph 1. ") : "") +
    `Only its position changes: it is now ${how}` +
    "The whole ring is in the picture, about two thirds of the picture's width, centred just above the middle. " +
    "The setting is the one of photograph 1: the same rich forest green velvet with soft natural folds, the same warm directional light, deep shadows and sharp focus on the piece, portrait orientation. " +
    "Do not redesign, simplify or embellish the ring. One ring only, no text, no lettering, no logos, no hands." +
    (poseNote(p, pose) ? ` ${poseNote(p, pose)}` : "") +
    (RUN_NOTE ? ` ${RUN_NOTE}` : "")
  );
}

function existingImages(id, color) {
  const dir = color && color !== "yellow" ? path.join(PRODUCTS_DIR, id, color) : path.join(PRODUCTS_DIR, id);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => IMAGE_EXT.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
const photoFile = (id, n, color) => existingImages(id, color).find((f) => f.startsWith(`${n}.`));

/* --only list-<name>: the photos of a list that are missing or older than its "since" line (2026-12-17). */
const LISTS_DIR = path.join(ROOT, "reference", "photo-lists");
function photoList(name) {
  let since = 0;
  const due = [];
  for (const line of fs.readFileSync(path.join(LISTS_DIR, `${name}.txt`), "utf8").split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (/^since /.test(line)) { since = Date.parse(line.slice(6)); if (!since) throw new Error(`${name}.txt: "${line}" is not a date and time`); continue; }
    const [id, n, gold = "yellow"] = line.split(/\s+/), color = gold === "yellow" ? undefined : gold;
    if (!(Number(n) >= 1 && Number(n) <= MAX_VIEWS) || (color && !COLORS[color])) throw new Error(`${name}.txt: "${line}" is not "<id> <photo number> <gold>"`);
    const f = photoFile(id, n, color);
    if (!f || fs.statSync(path.join(PRODUCTS_DIR, id, color || "", f)).mtimeMs < since) due.push({ id, n: Number(n), color });
  }
  return due;
}

/* The photo shown first everywhere (cards, menu tiles, the product page): photo 3, the master restaged on velvet,
   chosen by the owners on 2026-11-28. The others follow in number order. A piece without that photo keeps number order. */
const LEAD_PHOTO = 3;
/* Rings and bands (2026-12-17, the owners): the main photo of every ring shows it laid down on the velvet, as the Lumiere Round Pave
   Solitaire lies; a second one shows it slightly raised, as the Evermore Round Solitaire stood. Photo 4 is the laid-down one, made for the
   rings whose velvet photo stood or leaned (STANDING, sorted by eye on 2026-12-17); photo 5 is the raised one, made for all the others.
   So a standing ring shows 4, then its old velvet photo; a lying ring shows its velvet photo, then 5. */
const STANDING = new Set(("ER-001 ER-004 ER-007 ER-008 ER-009 ER-014 ER-015 ER-019 ER-022 ER-027 ER-035 ER-038 ER-039 ER-042 ER-046 ER-048 ER-050 ER-051 ER-066 ER-068 " +
  "RG-005 RG-007 RG-010 RG-011 RG-013 RG-014 RG-018 RG-022 RG-026 RG-029 RG-035 RG-036 RG-038 RG-039 RG-042 RG-047 RG-049 RG-055 RG-060 RG-068 RG-069 " +
  "WB-001 WB-002 WB-003 WB-005 WB-006 WB-007 WB-009 WB-012 WB-015 WB-018 WB-019 WB-020 WB-024 WB-044 WB-067").split(" "));
const isRing = (p) => !!p && (p.type === "ring" || p.type === "band");
/* Photos kept off the site by piece type (files stay in assets/products and on Blob). Owners, 2026-11-28: bracelets
   drop photo 2, the straight flat lay on velvet. */
const HIDDEN_PHOTOS = { bracelet: new Set([2]) };
const visible = (p, files) => { const h = HIDDEN_PHOTOS[p.type]; return h ? files.filter((f) => !h.has(parseInt(f, 10))) : files; };
const leadFirst = (files, p) => {
  if (p && p.type === "watch") return files; // watches (2026-12-04): photo 1 is the velvet shot, 2 the angled olive view, 3 the dial close-up
  const velvet = files.find((f) => f.startsWith(`${LEAD_PHOTO}.`)) || files[0];
  const first = isRing(p) ? [files.find((f) => f.startsWith(`${LAID}.`)), velvet, files.find((f) => f.startsWith(`${RAISED}.`))] : [velvet];
  return [...new Set([...first, ...files].filter(Boolean))];
};

function sync() {
  const catalog = loadCatalog(true); // the shape versions too (assets/products/<id>--<shape>/), listed once they have photos
  const pieces = catalog.filter((p) => !p.variantOf).length;
  const manifest = {};
  let withImages = 0, photos = 0;
  // A shape or pavé version is listed only when its photos exist in all three golds: with white missing the page would show
  // yellow gold as white (2026-12-17). --checked <file> lists only the shapes of the designs named in that file: the shape
  // photos are made overnight and published design by design, after a look at each.
  const checked = args.checked ? new Set(fs.readFileSync(args.checked, "utf8").split(/\s+/)) : null;
  const ready = (p, n) => Object.keys(COLORS).every((c) => visible(p, existingImages(p.id, c)).length >= n) && (!checked || p.paveOf || checked.has(p.variantOf));
  // The raised photo of a ring too: only when it exists in all three golds and, with --checked, when the file names it as "<id>/5".
  const raised = (p) => Object.keys(COLORS).every((c) => photoFile(p.id, RAISED, c)) && (!checked || checked.has(`${p.id}/${RAISED}`));
  const shown = (p, color) => { const all = leadFirst(visible(p, existingImages(p.id, color)), p); return !isRing(p) || raised(p) ? all : all.filter((f) => parseInt(f, 10) !== RAISED); };
  for (const p of catalog) {
    const files = shown(p);
    if (p.variantOf && !ready(p, files.length)) continue;
    if (files.length) {
      const set = { Yellow: files.map((f) => `assets/products/${p.id}/${f}`) };
      for (const c of Object.keys(COLORS)) {
        const cf = shown(p, c);
        if (cf.length) set[c[0].toUpperCase() + c.slice(1)] = cf.map((f) => `assets/products/${p.id}/${c}/${f}`);
        photos += cf.length;
      }
      manifest[p.id] = set;
      if (!p.variantOf) withImages++;
      photos += files.length;
    }
  }
  // web-size copies that exist, so the site can use them for cards and thumbnails
  const small = [];
  for (const set of Object.values(manifest)) for (const files of Object.values(set)) for (const src of files) {
    const rel = src.replace(/^assets\/products\//, "").replace(/\.[a-z]+$/i, ".webp");
    if (fs.existsSync(path.join(SMALL_DIR, rel))) small.push(`assets/products-sm/${rel}`);
  }
  // A version per piece (2026-12-04): the originals are overwritten in place on Blob under a one-year cache header, so
  // the product page appends this to their URLs; it changes whenever any of the piece's photos is replaced (it is
  // folded from the files' sizes). The web copies need none: GitHub Pages serves them with a short cache.
  const versions = {};
  for (const [id, set] of Object.entries(manifest)) {
    let h = 2166136261;
    for (const files of Object.values(set)) for (const src of files) h = Math.imul(h ^ fs.statSync(path.join(ROOT, src)).size, 16777619) >>> 0;
    versions[id] = h.toString(36);
  }
  // One short line a piece (2026-12-17): with every stone shape photographed, the paths written out in full came to more than a
  // megabyte on every page. The file unfolds itself into the same three lists the site has always read.
  const copies = new Set(small);
  const short = (src) => path.basename(src).replace(/\.webp$/, "") + (copies.has(src.replace(/^assets\/products\//, "assets/products-sm/").replace(/\.[a-z]+$/i, ".webp")) ? "" : "!");
  const lines = Object.entries(manifest).map(([id, set]) => {
    const [y, w, r] = ["Yellow", "White", "Rose"].map((c) => (set[c] || []).map(short).join(","));
    return `${JSON.stringify(id)}:"${y}|${w === y ? "=" : w}|${r === y ? "=" : r}|${versions[id]}"`;
  });
  const body =
    "/* AUTO-GENERATED by scripts/generate-images.mjs --sync. Do not edit by hand.\n" +
    "   One line a piece: its photo numbers in yellow | white | rose gold (\"=\" the same as yellow), then a version. Photo n is\n" +
    "   assets/products/<id>/n.webp, in white/ and rose/ for those golds; \"!\" marks one without an 800px copy. Photo " + LEAD_PHOTO + "\n" +
    "   (the velvet master) or the one that leads instead comes first, so it is the main picture. Unfolded at the end into:\n" +
    "   window.IMAGES[id] = { Yellow: [...], White: [...], Rose: [...] }, the originals, for the product page;\n" +
    "   window.IMAGES_SMALL = the web-size copies (800px) that exist, for cards and thumbnails;\n" +
    "   window.IMAGES_V[id] = the version, appended to the originals' Blob URLs so a replaced photo is fetched afresh. */\n" +
    `(function () {\nvar D = {\n${lines.join(",\n")}\n};\n` +
    `var I = window.IMAGES = {}, S = window.IMAGES_SMALL = [], V = window.IMAGES_V = {}, G = ["Yellow", "White", "Rose"], F = ["", "white/", "rose/"];
Object.keys(D).forEach(function (id) {
  var a = D[id].split("|"), set = I[id] = {};
  V[id] = a[3];
  G.forEach(function (g, i) {
    var l = a[i] === "=" ? a[0] : a[i];
    if (l) set[g] = l.split(",").map(function (t) {
      var n = t.replace("!", ""), f = id + "/" + F[i] + (n.indexOf(".") < 0 ? n + ".webp" : n);
      if (n === t) S.push("assets/products-sm/" + f.replace(/\\.[a-z]+$/i, ".webp"));
      return "assets/products/" + f;
    });
  });
});
})();\n`;
  fs.writeFileSync(MANIFEST, body);
  console.log(`Manifest updated: ${withImages} of ${pieces} pieces have images (${photos} photos in all${small.length ? `, ${small.length} with web-size copies` : ""}).`);
  const shaped = catalog.filter((p) => p.variantOf && manifest[p.id]).length;
  if (shaped) console.log(`Shape versions with their own photos: ${shaped} of ${catalog.length - pieces}.`);
  const missing = catalog.filter((p) => !p.variantOf && !manifest[p.id]).map((p) => p.id);
  if (missing.length) console.log(`Still missing (${missing.length}): ${missing.join(", ")}`);
}

function writePrompts() {
  const catalog = loadCatalog();
  const lines = [
    "# Image prompts",
    "",
    "One prompt per piece. Generate in portrait (4:5 works best), save the result as",
    "`assets/products/<id>/1.webp` (png and jpg also work; add `2`, `3`… for more angles),",
    "then run `node scripts/generate-images.mjs --sync`.",
    "",
  ];
  for (const p of catalog) {
    lines.push(`## ${p.name}`, "", `Folder: \`assets/products/${p.id}/\``, "", "```", fullPrompt(p), "```", "");
  }
  const out = path.join(ROOT, "image-prompts.md");
  fs.writeFileSync(out, lines.join("\n"));
  console.log(`Wrote ${out} (${catalog.length} prompts).`);
}

/* Review sheet: generated photos next to the owners' pick and the spec. */
function writeReview() {
  const catalog = loadCatalog();
  if (sourcesIndex === null) sourcesIndex = fs.existsSync(SOURCES) ? JSON.parse(fs.readFileSync(SOURCES, "utf8")) : {};
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cards = [];
  let pieces = 0, photos = 0;
  for (const p of catalog) {
    const yellow = existingImages(p.id);
    if (!yellow.length) continue;
    pieces++;
    const src = sourcesIndex[p.sku];
    const pick = src && src.images.find((i) => i.pick);
    const rows = [["Yellow", null, yellow], ...Object.keys(COLORS).map((c) => [c[0].toUpperCase() + c.slice(1), c, existingImages(p.id, c)])]
      .filter(([, , files]) => files.length)
      .map(([label, c, files]) => {
        photos += files.length;
        const cells = files.map((f) => `<a href="../assets/products/${p.id}/${c ? c + "/" : ""}${f}" target="_blank"><img src="../assets/products/${p.id}/${c ? c + "/" : ""}${f}" loading="lazy" alt=""><span>${esc(f.split(".")[0])}</span></a>`).join("");
        return `<div class="row"><b>${label}</b>${cells}</div>`;
      }).join("");
    const pickHtml = pick
      ? `<a href="../reference/sources/${p.sku}/${pick.file}" target="_blank" class="pick"><img src="../reference/sources/${p.sku}/${pick.file}" loading="lazy" alt=""><span>owners' pick</span></a>`
      : `<div class="pick none">no owners' pick</div>`;
    cards.push(`<article id="${p.id}"><header><span class="sku">${p.sku}</span><h3>${esc(p.name)}</h3><p class="spec">${esc(describe(p))}</p>${src && src.note ? `<p class="note">Owners: “${esc(src.note)}”</p>` : ""}</header><div class="body">${pickHtml}<div class="rows">${rows}</div></div></article>`);
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Photo review</title>
<style>
body{margin:0;padding:24px;background:#f0e4d0;color:#20291d;font:15px/1.45 Georgia,serif}
h1{font-weight:normal;margin:0 0 4px}.lead{color:#5a5f4f;margin:0 0 22px}
article{background:#f6eedd;border:1px solid #d9ccb3;border-radius:6px;padding:16px 18px;margin:0 0 18px}
header h3{margin:0;font-weight:normal;font-size:22px}.sku{font:12px/1 Helvetica,Arial,sans-serif;letter-spacing:.14em;color:#8a8572}
.spec{margin:6px 0 0;color:#5a5f4f}.note{margin:6px 0 0;font-style:italic;color:#7e5e2a}
.body{display:grid;grid-template-columns:150px 1fr;gap:18px;margin-top:14px;align-items:start}
.pick{display:block;position:relative;border:2px solid #b08a50}.pick img{width:100%;display:block;aspect-ratio:1;object-fit:cover}
.pick.none{aspect-ratio:1;display:flex;align-items:center;justify-content:center;color:#8a8572;font-size:13px;text-align:center;padding:8px}
.pick span,.row a span{position:absolute;left:0;bottom:0;font:11px/1 Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#f0e4d0;background:rgba(32,41,29,.8);padding:4px 6px}
.row{display:grid;grid-template-columns:60px repeat(auto-fill,150px);gap:10px;align-items:center;margin-bottom:10px}
.row b{font-weight:normal;color:#5a5f4f;font-size:13px}.row a{position:relative;display:block;border:1px solid #d9ccb3;background:#fff}.row a img{width:100%;display:block;aspect-ratio:2/3;object-fit:cover}
@media(max-width:700px){.body{grid-template-columns:1fr}}
</style></head><body>
<h1>Photo review</h1><p class="lead">${pieces} pieces, ${photos} photos. Each photo sits beside the owners' chosen source photo and the catalog spec it must match. To redo one: <code>node scripts/generate-images.mjs --only &lt;id&gt; --photo &lt;n&gt; --force</code> (add <code>--backdrop</code> / <code>--secondary</code> as used for the batch).</p>
${cards.join("\n")}
</body></html>`;
  const out = path.join(ROOT, "reference", "review.html");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  console.log(`Wrote ${out}: ${pieces} pieces, ${photos} photos.`);
}

/* ---------------- OpenAI calls ---------------- */

/* Tidy a pasted key: drop stray whitespace / terminal paste codes, and undo an accidental double paste. */
function cleanKey(raw) {
  let k = String(raw || "")
    .replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "")
    .replace(/[^\x21-\x7e]/g, "");
  for (let n = 4; n >= 2; n--) {
    if (k.length % n === 0 && k.slice(0, k.length / n).repeat(n) === k) {
      console.log(`Note: the key was pasted ${n} times in a row — using one copy.`);
      k = k.slice(0, k.length / n);
      break;
    }
  }
  return k;
}

const short = (err) => String(err.message).replace(/\s+/g, " ").replace(/\*{6,}/g, "…").slice(0, 300);
const isOutOfCredit = (err) => /insufficient_quota|billing|exceeded your current quota|hard limit/i.test(err.message);
const isAccess = (err) => err.status === 401 || err.status === 403;

/* Newest full-size image model first; lighter variants and dated snapshots after it. */
function rankModels(ids) {
  const ver = (id) => parseFloat(id.match(/^gpt-image-(\d+(?:\.\d+)?)/)[1]);
  const light = (id) => (/mini|nano|flare|fast|lite/.test(id) ? 1 : 0);
  const dated = (id) => (/\d{4}-\d{2}-\d{2}$/.test(id) ? 1 : 0);
  const gpt = ids
    .filter((id) => /^gpt-image-\d/.test(id))
    .sort((a, b) => ver(b) - ver(a) || light(a) - light(b) || dated(a) - dated(b) || a.length - b.length);
  const list = [process.env.IMAGE_MODEL, ...gpt, ...ids.filter((id) => id === "chatgpt-image-latest")].filter(Boolean);
  if (!list.length) list.push("gpt-image-2");
  return [...new Set(list)];
}

/* Request options, from preferred to bare minimum, in case a model rejects one of them. */
let SIZE = process.env.IMAGE_SIZE || "1024x1536"; // --size WIDTHxHEIGHT overrides (both divisible by 16)
const QUALITY = () => process.env.IMAGE_QUALITY || "high";
const OPTION_SETS = {
  generate: [
    () => ({ size: SIZE, quality: QUALITY(), output_format: "webp" }),
    () => ({ size: SIZE }),
    () => ({}),
  ],
  edit: [
    () => ({ size: SIZE, quality: QUALITY(), output_format: "webp" }),
    () => ({ size: SIZE }),
    () => ({}),
  ],
};
const working = { generate: null, edit: null }; // { model, set } once a combination has succeeded

async function callApi(kind, fields, key, ref) {
  let res;
  if (kind === "edit") {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
    const refs = Array.isArray(ref) ? ref : [ref];
    for (const r of refs) form.append(refs.length > 1 ? "image[]" : "image", new Blob([r.buf], { type: r.mime }), r.name);
    res = await fetch(`${API}/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  } else {
    res = await fetch(`${API}/images/generations`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify(fields),
    });
  }
  if (!res.ok) {
    const err = new Error(`${res.status} ${await res.text()}`);
    err.status = res.status;
    throw err;
  }
  const json = await res.json(), item = json.data[0];
  const buf = item.b64_json ? Buffer.from(item.b64_json, "base64") : Buffer.from(await (await fetch(item.url)).arrayBuffer());
  buf.usage = json.usage || null; // the tokens OpenAI bills for this photo, kept in meta.json (2026-12-17)
  return buf;
}

/* Retry rate limits and server hiccups; give up at once on anything else. */
async function callWithRetry(kind, fields, key, ref) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await callApi(kind, fields, key, ref);
    } catch (err) {
      const retryable = (err.status === 429 && !isOutOfCredit(err)) || err.status >= 500 || !err.status;
      if (!retryable || attempt >= 4) throw err;
      await new Promise((r) => setTimeout(r, 15000 * attempt));
    }
  }
}

async function makeImage(kind, prompt, key, models, ref) {
  const sets = OPTION_SETS[kind];
  const w = working[kind];
  if (w) return callWithRetry(kind, { model: w.model, prompt, n: 1, ...sets[w.set]() }, key, ref);
  let last;
  for (const model of models.slice(0, 4)) {
    for (let set = 0; set < sets.length; set++) {
      try {
        const buf = await callWithRetry(kind, { model, prompt, n: 1, ...sets[set]() }, key, ref);
        working[kind] = { model, set };
        console.log(`Using image model ${model}${set ? ` (option set ${set + 1})` : ""}${kind === "edit" ? " for edits" : ""}.`);
        return buf;
      } catch (err) {
        last = err;
        if (err.status !== 400 && err.status !== 404) throw err;
        console.log(`  ${model}, option set ${set + 1}: not accepted — ${short(err)}`);
        if (/does not exist|not found|do not have access/i.test(err.message)) break; // try the next model
      }
    }
  }
  throw last;
}

/* assets/products/<id>/meta.json: model, prompt and settings behind each photo, so a batch can be reproduced or audited. */
function recordMeta(id, photo, info) {
  const file = path.join(PRODUCTS_DIR, id, "meta.json");
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { /* new */ }
  meta.photos = meta.photos || {};
  meta.photos[photo] = { ...info, approved: null };
  fs.writeFileSync(file, JSON.stringify(meta, null, 1));
}
function extensionOf(buf) {
  if (buf.subarray(0, 4).toString("latin1") === "RIFF") return "webp";
  if (buf[0] === 0x89 && buf[1] === 0x50) return "png";
  return "jpg";
}
const MIME = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };

async function generate(args) {
  const dry = !!args["dry-run"];
  const key = cleanKey(process.env.OPENAI_API_KEY);
  if (!key && !dry) {
    console.error("OPENAI_API_KEY is not set. See the header of this file, or use --prompts to generate elsewhere.");
    process.exit(1);
  }
  let models = [];
  if (!dry) {
  console.log(`Key received: ${key.length} characters, starting ${key.slice(0, 8)} and ending …${key.slice(-4)}`);

  // Free check that OpenAI accepts the key, and which image models it can use.
  const check = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${key}` } });
  if (check.status === 401) {
    console.error(
      "\nSTOPPED: OpenAI says this key is not valid. Compare the length and last four characters above with the key " +
        "on platform.openai.com → API keys. If they match, the key was deleted or mis-copied when created — make a new one."
    );
    process.exit(1);
  }
  let ids = [];
  try {
    ids = check.ok ? (await check.json()).data.map((m) => m.id) : [];
  } catch (e) { /* fall back to the default model */ }
  console.log(check.ok ? "Key accepted by OpenAI." : `Key check returned ${check.status}; continuing anyway.`);
  models = rankModels(ids);
  console.log(`Image models to try, in order: ${models.slice(0, 4).join(", ")}`);
  }

  if (args.size) SIZE = String(args.size);
  if (args.note) RUN_NOTE = String(args.note);
  if (args.backdrop) { if (!STYLES[args.backdrop]) { console.error(`--backdrop must be one of: ${Object.keys(STYLES).join(", ")}`); process.exit(1); } BACKDROP = args.backdrop; }
  for (const spec of String(args.restage || "").split(",").filter(Boolean)) {
    const [n, b] = spec.split("=");
    if (!STYLES[b] || !(Number(n) >= 2 && Number(n) <= MAX_VIEWS)) { console.error(`--restage wants <photo 2..${MAX_VIEWS}>=<${Object.keys(STYLES).join("|")}>`); process.exit(1); }
    RESTAGE[Number(n)] = b;
  }
  if (args.secondary) {
    if (!STYLES[args.secondary]) { console.error(`--secondary must be one of: ${Object.keys(STYLES).join(", ")}`); process.exit(1); }
    SECONDARY.backdrop = args.secondary;
    SECONDARY.photos = new Set(String(args["secondary-photos"] || "2").split(",").map(Number).filter((n) => n >= 1 && n <= MAX_VIEWS));
  }
  const maxRefs = args.refs == null ? 6 : Math.max(0, Math.min(Number(args.refs) || 0, 16));
  const colors = args.colors === "none" ? [] : String(args.colors || Object.keys(COLORS).join(",")).split(",").map((c) => c.trim().toLowerCase()).filter((c) => COLORS[c]);
  console.log(`Image size: ${SIZE} · backdrop: ${BACKDROP}${SECONDARY.backdrop ? ` (photo ${[...SECONDARY.photos].join(", ")} on ${SECONDARY.backdrop})` : ""}${Object.keys(RESTAGE).map((n) => ` (photo ${n} = master restaged on ${RESTAGE[n]})`).join("")} · references for photo 1: up to ${maxRefs} · colours: yellow${colors.length ? ", " + colors.join(", ") : ""}`);
  let only = args.only ? new Set(args.only.split(",")) : null;
  if (args.pave) { // the pavé-band version of each of these rings, in its own shape
    only = new Set(loadCatalog(true).filter((p) => p.paveOf && p.paveOf === p.variantOf && (!only || only.has(p.paveOf))).map((p) => p.id));
    args.shapes = "all";
  }
  const except = new Set(args.except ? args.except.split(",") : []);
  const photos = args.photo ? new Set(String(args.photo).split(",").map(Number)) : null; // --photo 5: only that photo number
  const views = Math.max(1, Math.min(Number(args.views || (photos ? Math.max(...photos) : 1)), MAX_VIEWS));
  // Pieces marked ownPhotos in the catalog have real supplied photos. They are skipped unless named
  // with --only together with --photo, and even then only photos that do not exist yet are made.
  const cats = args.cat ? new Set(String(args.cat).split(",")) : null; // --cat watches: just that department (2026-12-04)
  const shapes = args.shapes ? (args.shapes === true || args.shapes === "all" ? Object.keys(SHAPE_LOOK) : String(args.shapes).split(",").map((x) => x.trim())) : null; // --shapes: the other stone shapes of these pieces
  if (shapes && shapes.some((x) => !SHAPE_LOOK[x])) { console.error(`--shapes wants all, or some of: ${Object.keys(SHAPE_LOOK).join(", ")}`); process.exit(1); }
  const pose = args.pose ? String(args.pose) : null; // --pose lay: the laid-down photo of the rings that stand; --pose up: the raised one of the others (--any: of the pieces named, whatever the list says)
  if (pose && !POSES[pose]) { console.error("--pose wants lay or up"); process.exit(1); }
  const listed = only && only.size === 1 && /^list-/.test([...only][0]) ? photoList([...only][0].slice(5)) : null;
  const everything = loadCatalog(!!shapes || !!listed);
  const pieceOf = (id) => everything.find((p) => p.id === id);
  if (listed && !args.backdrop) BACKDROP = "velvet";
  const catalog = listed ? [] : shapes
    ? everything.filter((p) => p.variantOf && shapes.includes(p.shape) && (!cats || cats.has(p.cat)) && !except.has(p.variantOf) &&
      ((only && only.has(p.id)) || (!p.paveOf && (!only || only.has(p.variantOf))))) // a pavé version is made only when it is named by its own id
    : everything.filter((p) => (!only || only.has(p.id)) && (!cats || cats.has(p.cat)) && !except.has(p.id) && (!p.ownPhotos || (only && photos)));

  // Photo 1 jobs first (from the source photos, or text), then the extra views (each made from that piece's
  // photo 1), then the white and rose versions of every yellow photo.
  const first = [], extra = [], tints = [], waiting = new Set();
  let fromRefs = 0;
  for (const p of catalog) {
    if (args.like) { const base = pieceOf(args.like); if (!base || !only) { console.error("--like wants a piece id, together with --only"); process.exit(1); }
      const n = parseInt(leadFirst(visible(base, existingImages(base.id)), base)[0], 10); extra.push({ p, n, base }); for (const color of colors) tints.push({ p, n, color }); continue; }
    if (pose) {
      if (!isRing(p) || p.hidden || (!(args.any && only) && STANDING.has(p.sku) !== (pose === "lay"))) continue;
      const n = POSES[pose].n;
      if (!photoFile(p.id, n) || args.force) extra.push({ p, n, pose });
      for (const color of colors) if (!photoFile(p.id, n, color) || args.force) tints.push({ p, n, color });
      continue;
    }
    if (shapes) { // the piece's main photo (the one the page opens on) with the new stone, then that in white and rose
      const base = pieceOf(p.paveOf && p.paveOf !== p.variantOf ? `${p.variantOf}--pave` : p.variantOf), main = parseInt(leadFirst(visible(base, existingImages(base.id)), base)[0], 10);
      if (!main) { console.log(`  ${base.id}: no photo to work from, skipped`); continue; }
      if (isRing(base) && STANDING.has(base.sku) && !photoFile(base.id, LAID) && !photos) { if (!waiting.has(base.id)) console.log(`  ${base.id}: waits for its laid-down photo (--pose lay), skipped`); waiting.add(base.id); continue; }
      for (const n of photos || [main]) {
        if (!photoFile(p.id, n) || args.force) extra.push({ p, n, base });
        for (const color of colors) if (!photoFile(p.id, n, color) || args.force) tints.push({ p, n, color });
      }
      continue;
    }
    for (let n = 1; n <= views; n++) {
      if (photos && !photos.has(n)) continue;
      const redo = args.force && !p.ownPhotos;
      if (!photoFile(p.id, n) || redo) {
        if (n === 1) { const refs = referenceImages(p, maxRefs); if (refs.length) fromRefs++; first.push({ p, n, refs }); }
        else extra.push({ p, n });
      }
      for (const color of colors) if (!photoFile(p.id, n, color) || redo) tints.push({ p, n, color });
    }
  }
  for (const { id, n, color } of listed || []) {
    const p = pieceOf(id);
    if (!p) { console.log(`  ${id}: no such piece, skipped`); continue; }
    if (color) tints.push({ p, n, color });
    else if (p.variantOf) extra.push({ p, n, base: pieceOf(p.paveOf && p.paveOf !== p.variantOf ? `${p.variantOf}--pave` : p.variantOf) });
    else if (n === LAID || n === RAISED) extra.push({ p, n, pose: n === LAID ? "lay" : "up" });
    else if (FIX[id]) extra.push({ p, n, fix: FIX[id].photos.includes(n) });
    else console.log(`  ${id} photo ${n}: a list makes yellow photos of shapes, poses and FIX pieces only, skipped`);
  }
  const total = first.length + extra.length + tints.length;
  if (!total) {
    console.log(listed ? "Every photo of this list is made." : `Every piece already has ${views} photo(s) in every colour. Use --force to regenerate.`);
    sync();
    return;
  }
  if (dry) {
    for (const j of first) console.log(`  ${j.p.id} (${j.p.sku}) photo 1 from ${j.refs.length ? `${j.refs.length} source photo(s)` : "text only"}`);
    if (shapes && !listed) console.log(`  ${new Set(catalog.map((p) => p.variantOf)).size} design(s), ${catalog.length} shape version(s)`);
    const noRefs = first.filter((j) => !j.refs.length).map((j) => j.p.sku);
    console.log(`\nDry run: ${total} image(s) would be generated — ${first.length} main, ${extra.length} extra view(s), ${tints.length} white/rose version(s).` +
      (noRefs.length ? ` No source photos for: ${noRefs.join(", ")}.` : ""));
    return;
  }
  const workers = Math.max(1, Math.min(Number(args.parallel || 3), 6));
  console.log(`Generating ${total} image(s): ${first.length} main photo(s) (${fromRefs} from the owners' source photos), ${extra.length} extra view(s), ${tints.length} white/rose version(s). One runs alone as a test, then ${workers} at a time…`);

  let made = 0, failed = 0, done = 0, fatal = null;
  const yellowPhoto = (p, n) => {
    const f = photoFile(p.id, n);
    if (!f) throw new Error(`no yellow gold photo ${n} to work from — it failed or is missing`);
    const ext = f.split(".").pop().toLowerCase();
    return { buf: fs.readFileSync(path.join(PRODUCTS_DIR, p.id, f)), mime: MIME[ext] || "image/webp", name: f };
  };
  async function run({ p, n, refs, color, base, pose, fix }) {
    const label = `${p.id} photo ${n}${color ? ` ${color} gold` : ""}`;
    let kind = "edit", prompt, ref;
    if (color) { prompt = colorPrompt(p, color); }
    else if (fix) { prompt = FIX[p.id].text; ref = yellowPhoto(p, n); }
    else if (pose) { // the ring's own velvet photo, then the guide
      const own = leadFirst(existingImages(p.id).filter((f) => ![LAID, RAISED].includes(parseInt(f, 10))), p)[0], [gid, gn] = guideFor(p, pose).split("/"), g = pieceOf(gid);
      const guide = gn || leadFirst(existingImages(g.id).filter((f) => ![LAID, RAISED].includes(parseInt(f, 10))), g)[0];
      prompt = posePrompt(p, pose); ref = [yellowPhoto(p, parseInt(own, 10)), yellowPhoto(g, parseInt(guide, 10))];
    }
    else if (base && p.paveOf === base.id) { // the same ring with a pavé band: its own photo, then the guide
      const g = pieceOf(PAVE_GUIDE);
      prompt = pavePrompt(p, base); ref = [yellowPhoto(base, n), yellowPhoto(g, parseInt(leadFirst(existingImages(g.id), g)[0], 10))];
    }
    else if (base) { prompt = shapePrompt(p, base); ref = yellowPhoto(base, n); } // another stone shape: the piece's own photo, the stone changed
    else if (n > 1 && RESTAGE[n]) { prompt = restagePrompt(p, n); }
    else if (n > 1) { prompt = viewPrompt(p, n - 1); }
    else if (refs && refs.length) { prompt = refPrompt(p, refs.length); ref = refs; }
    else { kind = "generate"; prompt = fullPrompt(p); }
    try {
      if (kind === "edit" && !ref) ref = yellowPhoto(p, color ? n : 1);
      const buf = await makeImage(kind, prompt, key, models, ref);
      const dir = color ? path.join(PRODUCTS_DIR, p.id, color) : path.join(PRODUCTS_DIR, p.id);
      fs.mkdirSync(dir, { recursive: true });
      const old = photoFile(p.id, n, color);
      if (old) fs.unlinkSync(path.join(dir, old));
      fs.writeFileSync(path.join(dir, `${n}.${extensionOf(buf)}`), buf);
      recordMeta(p.id, `${color ? color + "/" : ""}${n}`, {
        model: (working[kind] || {}).model || null, kind, prompt, size: SIZE, quality: QUALITY(), usage: buf.usage || undefined,
        backdrop: color ? undefined : RESTAGE[n] || backdropFor(n), madeFrom: color ? `${n}` : fix ? `${n}, put right` : pose ? `pose ${pose}, guide ${guideFor(p, pose)}` : base ? `${base.id}/${n}` : n > 1 ? "1" : (ref || []).map((r) => r.source),
        createdAt: new Date().toISOString(),
      });
      made++;
      console.log(`[${++done}/${total}] ${label} ok`);
    } catch (err) {
      failed++;
      if (isAccess(err) || isOutOfCredit(err) || (err.status && !working[kind])) fatal = err;
      console.log(`[${++done}/${total}] ${label} FAILED: ${short(err)}`);
    }
  }

  for (const jobs of [first, extra, tints]) {
    if (!jobs.length || fatal) continue;
    await run(jobs.shift()); // test image: settles the model and options, and stops early if nothing works
    const worker = async () => { while (jobs.length && !fatal) await run(jobs.shift()); };
    if (!fatal) await Promise.all(Array.from({ length: workers }, worker));
  }

  if (fatal) {
    const why = isOutOfCredit(fatal)
      ? "the account is out of credit. Add funds on platform.openai.com → Billing, then run this again — it picks up where it stopped."
      : isAccess(fatal)
        ? "OpenAI refused access. The organization may not be verified for image generation yet (platform.openai.com → Settings → Organization → Verify)."
        : "no image model accepted the request — see the messages above.";
    console.log(`\nSTOPPED after ${done} of ${total}: ${why}`);
  }
  console.log(`\nFINISHED: ${made} generated, ${failed} failed, ${total - done} not attempted.`);
  sync();
}

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith("--")) continue;
  const k = argv[i].slice(2);
  const next = argv[i + 1];
  if (next && !next.startsWith("--")) {
    args[k] = next;
    i++;
  } else args[k] = true;
}

if (args.sync) sync();
else if (args.review) writeReview();
else if (args.prompts) writePrompts();
else await generate(args);
