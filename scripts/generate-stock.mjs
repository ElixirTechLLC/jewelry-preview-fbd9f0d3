#!/usr/bin/env node
/* Re-shoot the site's stock photographs (assets/stock) at full resolution.

   The first stock photos were small crops of the design blueprint's concept mockups (about 460 px wide), which
   look soft and grainy when the page shows them at 600 px or more. This script asks the OpenAI image model to
   recreate each one as a sharp, full-size photograph, using the existing small picture as the reference so the
   scene the owners already saw stays the same. New files go to reference/stock-new/ for review; copy the ones you
   like over assets/stock/ (the old versions stay in git history).

     OPENAI_API_KEY=sk-... node scripts/generate-stock.mjs            # every slot below
     node scripts/generate-stock.mjs --dry-run                        # list the jobs, no key needed
     node scripts/generate-stock.mjs --only showroom-arches,bench-tweezers

   Size is 1536x1024 (landscape) unless a slot says otherwise; quality high; output webp, saved exactly as returned. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STOCK = path.join(ROOT, "assets", "stock");
const OUT = path.join(ROOT, "reference", "stock-new");
const API = "https://api.openai.com/v1";

const LOOK =
  "Wolf’s Fine Jewelry, Tappan, New York: an old-money, Ralph Lauren-like interior of deep hunter-green panelled walls, " +
  "warm brass, cream linen shades, dark herringbone wood and tartan accents. Warm, soft tungsten light. ";
const quality = (people = false) =>
  " Render it as a real, sharp, high-resolution professional photograph: clean and noise-free, no film grain, no blur except " +
  `natural lens depth of field, no text, no watermark${people ? "" : ", no people"}.`;
const QUALITY_NOTE = quality();
const SAME = "Recreate the attached photograph at full resolution, keeping the same scene, composition, palette and lighting: ";
const GOLD = "warm yellow gold (not brassy), colorless white diamonds, ";

/* name -> how to re-shoot it. ref = the current small file used as the composition reference. */
const SLOTS = {
  "showroom-arches": {
    size: "1536x1024",
    prompt:
      "Recreate the attached photograph at full resolution, keeping the same scene and composition: the showroom wall of " +
      LOOK +
      "Two tall brass-framed arched mirrors set into the green panelling, brass sconces with pleated cream shades between them, " +
      "glass-topped display cases with cream necklace busts in the foreground right, and white hydrangeas in a brass urn at the left." +
      QUALITY_NOTE,
  },
  "showroom-original": {
    size: "1536x1024",
    prompt:
      "Recreate the attached photograph at full resolution as a wide landscape view of the same room: the showroom of " +
      LOOK +
      "A long wall of green panelling with tartan-lined panels and brass-framed arched mirrors, brass sconces with pleated cream shades, " +
      "a brass lantern chandelier, a herringbone wood floor with a patterned rug, glass display cases in warm wood, and white hydrangeas " +
      "in a brass urn. Keep the perspective, colours and lighting of the reference." +
      QUALITY_NOTE,
  },
  "bench-tweezers": {
    size: "1536x1024",
    // 2026-11-28: first take had the stone floating above the tips; the tweezers must physically hold it
    prompt:
      "Recreate the attached photograph at full resolution, keeping the same scene and composition, with one correction: the steel " +
      "tweezers are physically GRIPPING the round brilliant diamond. Both tweezer tips press firmly against the diamond’s girdle, one on " +
      "each side, so the stone is clamped between them with real contact, slight pressure and tiny reflections of the steel in the " +
      "stone; nothing floats. The tweezers are lowering the clamped stone into the open four-prong head of a yellow gold ring with a " +
      "pavé diamond band, the ring standing on a dark worn wooden bench block, warm bench light with soft golden bokeh behind, " +
      "shot like a real macro photograph at the jeweler’s bench." + QUALITY_NOTE,
  },

  /* Home page */
  "hero-model-wide": {
    size: "1536x1024",
    prompt: SAME + "an editorial portrait of a woman with loose dark hair, chin resting on her hand, looking off to the right, in a soft " +
      "cream knit off the shoulder, wearing a twisted-rope yellow gold choker, stacked twisted yellow and white gold bangles, a pavé " +
      "diamond band and small pavé hoop earrings, against a dark blurred hunter-green background, warm soft light." + quality(true),
  },
  "emerald-velvet": {
    size: "1536x1024",
    prompt: SAME + "a close macro of a three-stone ring in " + GOLD + "an emerald-cut green emerald centre with a trillion diamond on " +
      "each side, four-prong set, resting on folds of deep forest-green velvet with soft directional light." + QUALITY_NOTE,
  },
  "tennis-on-stone": {
    size: "1536x1024",
    prompt: SAME + "a close macro of a diamond tennis bracelet in " + GOLD + "a single row of round brilliants in four-prong settings, " +
      "curving across a pale sandstone block, shallow depth of field, warm light." + QUALITY_NOTE,
  },
  "pave-macro": {
    size: "1536x1024",
    prompt: SAME + "an extreme macro of a pavé diamond band in " + GOLD + "a row of small round brilliants in shared prongs sweeping " +
      "up to the edge of a large round centre diamond, against a soft deep-green blurred background." + QUALITY_NOTE,
  },
  "tile-bands": {
    size: "1536x1024",
    prompt: SAME + "three diamond eternity bands in " + GOLD + "two lying flat and one leaning against them, round brilliants in " +
      "shared prongs, on a dark olive-green ground, soft studio light." + QUALITY_NOTE,
  },
  "tile-solitaire": {
    size: "1536x1024",
    prompt: SAME + "a classic four-prong round solitaire ring in " + GOLD + "a large round brilliant, standing on a pale sandstone " +
      "ledge against a soft dark green background." + QUALITY_NOTE,
  },
  /* Home page "Explore our collections", 2026-12-03: the Tennis bracelets and Necklaces tiles, shot to match tile-solitaire
     (same sandstone ledge and soft green background, no velvet). ref = the photo whose setting they borrow. */
  "tile-tennis-stone": {
    size: "1536x1024",
    ref: "tile-solitaire",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the pale sandstone ledge against a soft dark " +
      "green background. Photograph a different piece there instead: a diamond tennis bracelet in " + GOLD + "one single row of equal round " +
      "brilliants in four-prong settings on hinged links, lying along the top of the ledge in a gentle curve with part of it draped over the front " +
      "edge and its box clasp visible. No ring anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },
  "tile-tennis-emerald": {
    // the page already shows two round four-prong tennis bracelets further down, so the tile gets a step-cut design
    size: "1536x1024",
    ref: "tile-solitaire",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the pale sandstone ledge against a soft dark " +
      "green background. Photograph a different piece there instead: an emerald-cut diamond tennis bracelet in " + GOLD + "one single row of " +
      "equal rectangular step-cut emerald-cut diamonds (white diamonds, not green stones) set side by side in four-prong settings on hinged links, " +
      "lying along the top of the ledge in a gentle curve with part of it draped over the front edge and its box clasp visible. Every stone is a " +
      "rectangle with cut corners and long parallel step facets, none round. No ring anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },
  "tile-necklace-olive": {
    // 2026-12-03, second take: the first showed the chain both hanging in from above and pooled behind, which read as two chains
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "a diamond pendant necklace in " + GOLD +
      "a pear-shaped diamond inside a halo of small round brilliants on a fine cable chain. The WHOLE necklace is inside the picture: the pendant " +
      "stands upright on the ground, face to the camera, softly reflected beneath it, and its one single chain lies pooled on the ground behind " +
      "and beside it in a loose loop, both ends of the chain meeting at the pendant's bail. Nothing hangs down from above; no part of the chain " +
      "leaves the top of the frame. No rings anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },
  /* For comparison with the stone-ledge versions (user, 2026-12-03): the same two pieces on the wedding-band tile's olive ground */
  "tile-solitaire-olive": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "a classic four-prong round solitaire ring in " + GOLD + "a large round brilliant, the ring standing upright " +
      "on the ground facing the camera, softly reflected beneath it. One ring only, no other jewelry." + QUALITY_NOTE,
  },
  /* Necklace tile variations (user, 2026-12-03): the pendant should not look as if it stands up by itself */
  "tile-necklace-held": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "a diamond pendant necklace in " + GOLD + "a pear-shaped diamond inside a halo of small round brilliants on a " +
      "fine cable chain, held up as if by someone just out of frame: the two sides of the chain rise taut from the pendant's bail up and out of the " +
      "top corners of the picture in a V, and the pendant hangs freely in the air a little above the ground, its reflection on the surface " +
      "below it. No hands visible, no rings, no other jewelry." + QUALITY_NOTE,
  },
  "tile-necklace-flat": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "a diamond pendant necklace in " + GOLD + "a pear-shaped diamond inside a halo of small round brilliants on a " +
      "fine cable chain, lying completely flat on the ground, seen from a moderately high angle: the pendant face up in the centre and the chain " +
      "laid around it in a soft open loop, every part of the necklace inside the frame. No rings, no other jewelry." + QUALITY_NOTE,
  },
  "tile-necklace-angle": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "a diamond pendant necklace in " + GOLD + "a pear-shaped diamond inside a halo of small round brilliants on a " +
      "fine cable chain, resting on the ground with the pendant leaning back at a slight angle against a fold of its own pooled chain, so it is " +
      "tilted rather than standing straight up, softly reflected beneath it; the whole necklace inside the frame, nothing hanging from above. " +
      "No rings, no other jewelry." + QUALITY_NOTE,
  },
  "tile-tennis-olive-closed": {
    // the first olive take had the clasp open and the ends apart
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "an emerald-cut diamond tennis bracelet in " + GOLD + "one single row of equal rectangular step-cut " +
      "emerald-cut diamonds (white diamonds, not green stones) in four-prong settings on hinged links, the bracelet fastened CLOSED with its box " +
      "clasp done up, lying on the ground as one continuous oval loop seen from a low angle, softly reflected beneath it. Every stone is a " +
      "rectangle with cut corners and long parallel step facets, none round. No rings anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },
  "tile-tennis-olive": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft " +
      "reflection and the softly blurred green background. Photograph a different piece there instead: " + "an emerald-cut diamond tennis bracelet in " + GOLD + "one single row of equal rectangular step-cut " +
      "emerald-cut diamonds (white diamonds, not green stones) in four-prong settings on hinged links, lying on the ground in a gentle open curve " +
      "with its box clasp visible, softly reflected beneath it. Every stone is a rectangle with cut corners and long parallel step facets, none " +
      "round. No rings anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },
  "tile-necklace-stone": {
    size: "1536x1024",
    ref: "tile-solitaire",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the pale sandstone ledge against a soft dark " +
      "green background. Photograph a different piece there instead: a diamond pendant necklace in " + GOLD + "a pear-shaped diamond inside a " +
      "halo of small round brilliants, hanging from a fine cable chain; the pendant rests upright on the ledge, face to the camera, with the chain " +
      "trailing back across the stone in a loose loop. No ring anywhere in the picture, no other jewelry." + QUALITY_NOTE,
  },

  /* Custom page */
  "custom-sketchbook": {
    size: "1536x1024",
    prompt: SAME + "a pavé solitaire ring in " + GOLD + "a round brilliant centre on a double pavé band, resting on deep green " +
      "velvet beside an open sketchbook of pencil ring drawings and a brass pen, warm light." + QUALITY_NOTE,
  },
  "process-sketch": {
    size: "1536x1024",
    prompt: SAME + "a jeweler’s hand drawing a pavé solitaire engagement ring in pencil on cream paper, close up, warm light." + quality(true),
  },
  "process-cad": {
    size: "1536x1024",
    prompt: SAME + "a computer screen showing a 3D CAD wireframe of a six-prong solitaire ring with a pavé band, dark interface, " +
      "shot slightly from the side in a dim workshop." + QUALITY_NOTE,
  },
  "process-select": {
    size: "1536x1024",
    prompt: SAME + "a macro of steel tweezers holding a loose round brilliant diamond above a dark wooden bench, blurred warm " +
      "workshop behind." + QUALITY_NOTE,
  },
  "process-create": {
    size: "1536x1024",
    prompt: SAME + "a finished pavé solitaire engagement ring in " + GOLD + "standing on a polished dark surface with its " +
      "reflection, warm golden bokeh behind." + QUALITY_NOTE,
  },

  /* Education page (also on the custom page) */
  "edu-4cs": {
    size: "1536x1024",
    prompt: SAME + "a single loose round brilliant diamond, table up, resting on deep forest-green velvet, lit to show the " +
      "facet pattern." + QUALITY_NOTE,
  },
  "edu-clarity": {
    size: "1536x1024",
    prompt: SAME + "a loose round brilliant diamond held in steel tweezers in front of a black jeweler’s loupe, dark " +
      "background, warm light." + QUALITY_NOTE,
  },
  "edu-color": {
    size: "1536x1024",
    prompt: SAME + "five loose round brilliant diamonds in a row on dark green velvet, graded from colorless on the left to " +
      "faintly warm on the right, soft studio light." + QUALITY_NOTE,
  },
  "edu-shapes": {
    size: "1536x1024",
    prompt: SAME + "a side profile of a six-prong round solitaire ring in " + GOLD + "a pavé band, standing against a warm " +
      "blurred gold background." + QUALITY_NOTE,
  },

  /* Visit page */
  "showroom-appointment": {
    size: "1536x1024",
    prompt: SAME + "the showroom of " + LOOK + "Brass-framed arched mirrors on tartan-lined green panelling, brass sconces, a lantern " +
      "chandelier, glass display cases with cream necklace busts, a grey velvet bench, white hydrangeas in a brass urn on a marble " +
      "side table in the foreground, a curved glass case at right with a diamond necklace on a bust." + QUALITY_NOTE,
  },

  /* Home page collection tiles, 2026-12-09 (the owners: every tile on the same olive reflective ground; these four pieces by name) */
  "tile-rings-olive": {
    size: "1536x1024",
    refs: ["tile-bands", "assets/products/cascade-bypass-diamond-ring/1.webp"],
    prompt: "The first attached photograph gives only the setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. The second attached photograph shows the exact piece of jewelry to photograph there, in the same warm yellow gold: reproduce its design faithfully, the Cascade bypass ring: two overlapping curved arms of polished gold that cross over without meeting, each arm tipped with an arc of small round brilliant diamonds, about 0.55 carats in all, no centre stone. The ring stands upright on the ground facing the camera, filling the middle of the frame, softly reflected beneath it. One ring only, no other jewelry." + QUALITY_NOTE,
  },
  "tile-earrings-olive": {
    size: "1536x1024",
    refs: ["tile-bands", "assets/products/aurora-cushion-solitaire-studs/1.webp"],
    prompt: "The first attached photograph gives only the setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. The second attached photograph shows the exact piece of jewelry to photograph there, in the same warm yellow gold: reproduce its design faithfully, the Aurora cushion solitaire studs: a matched pair of stud earrings, each a single cushion-cut colourless white diamond of about half a carat held in four rounded prongs on a low open basket, no other stones. The two earrings sit upright side by side a little apart, face on to the camera, their posts hidden behind them, softly reflected beneath them. Nothing else in the picture." + QUALITY_NOTE,
  },
  "tile-gemstones-olive": {
    size: "1536x1024",
    refs: ["tile-bands", "assets/products/crimson-ruby-tennis-bracelet/1.webp"],
    prompt: "The first attached photograph gives only the setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. The second attached photograph shows the exact piece of jewelry to photograph there, in the same warm yellow gold: reproduce its design faithfully, the Crimson ruby tennis bracelet: a single line of matched round vivid pigeon-blood red rubies, every stone the same deep red, each in four prongs, about 4.50 carats in all, no white diamonds anywhere. The bracelet lies on the ground in a loose open loop with its box clasp closed, softly reflected beneath it. One bracelet only, no other jewelry." + QUALITY_NOTE,
  },
  "tile-birthstones-olive": {
    size: "1536x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph loose gemstones there instead of jewelry: the twelve birthstones as a dozen loose, faceted, unmounted gems of about one carat each, lying face up on the ground in a casual scattered cluster across the middle of the frame, each softly reflected beneath it. One of each: a deep red garnet, a purple amethyst, a pale sea-blue aquamarine, a colourless white diamond, a rich green emerald, a teal-to-purple alexandrite, a vivid red ruby, a lime-green peridot, a royal blue sapphire, a hot pink tourmaline, a golden citrine and a sky-blue topaz, in a mix of oval, cushion, round and pear cuts. No metal, no settings, no rings, no jewelry, no hands: loose stones only." + QUALITY_NOTE,
  },
  /* Home page "Shop by shape" strip, 2026-12-09 (the owners: the loose stone alone, no ring), square */
  "shape-round": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a round brilliant cut: a perfectly circular outline with a brilliant faceted crown and a small round table, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-oval": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in an oval brilliant cut: a smooth elongated oval outline, brilliant faceting, lying lengthwise, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-emerald": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in an emerald cut: a rectangle with cut corners and long parallel step facets, a broad open table, lying lengthwise, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-cushion": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a cushion cut: a square with softly rounded, pillowed corners and brilliant faceting, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-pear": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a pear cut: a teardrop outline, rounded at one end and coming to a single point at the other, brilliant faceting, lying lengthwise, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-radiant": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a radiant cut: a rectangle with trimmed, bevelled corners and brilliant crushed-ice faceting, lying lengthwise, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-marquise": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a marquise cut: a long boat-shaped outline pointed at both ends, brilliant faceting, lying lengthwise, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-princess": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a princess cut: a sharp true square outline with pointed corners and brilliant faceting, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-asscher": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in an Asscher cut: a square with deeply cut corners (an octagonal outline) and concentric square step facets like a hall of mirrors, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
  "shape-heart": {
    size: "1024x1024",
    ref: "tile-bands",
    prompt: "Use the attached photograph only for its setting, palette, lighting and camera angle: the dark olive-green ground with its soft reflection and the softly blurred green background. Photograph one loose stone there instead of jewelry: a single unmounted colourless white diamond of about two carats in a heart cut: a clear heart outline with a cleft at the top and a point at the bottom, brilliant faceting, point down, lying face up flat on the ground, exactly centred, filling about half the width of the square frame, sharp and crisp with realistic fire, softly reflected beneath it. No ring, no metal, no setting, no other stones, nothing else in the picture." + QUALITY_NOTE,
  },
};

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const only = opt("--only") ? new Set(opt("--only").split(",")) : null;
const skip = opt("--skip") ? new Set(opt("--skip").split(",")) : new Set();
// --missing: only slots whose full-size version is not in reference/stock-new yet
const jobs = Object.entries(SLOTS).filter(([n]) => (!only || only.has(n)) && !skip.has(n) && !(flag("--missing") && fs.existsSync(path.join(OUT, `${n}.webp`))));

function cleanKey(raw) {
  let k = String(raw || "").replace(/\x1b\[[0-9;]*[~A-Za-z]/g, "").replace(/[^\x21-\x7e]/g, "");
  for (let n = 4; n >= 2; n--) if (k.length % n === 0 && k.slice(0, k.length / n).repeat(n) === k) { k = k.slice(0, k.length / n); break; }
  return k;
}
function rankModels(ids) {
  const ver = (id) => parseFloat(id.match(/^gpt-image-(\d+(?:\.\d+)?)/)[1]);
  const light = (id) => (/mini|nano|flare|fast|lite/.test(id) ? 1 : 0);
  const dated = (id) => (/\d{4}-\d{2}-\d{2}$/.test(id) ? 1 : 0);
  const gpt = ids.filter((id) => /^gpt-image-\d/.test(id)).sort((a, b) => ver(b) - ver(a) || light(a) - light(b) || dated(a) - dated(b) || a.length - b.length);
  const list = [process.env.IMAGE_MODEL, ...gpt].filter(Boolean);
  if (!list.length) list.push("gpt-image-2");
  return [...new Set(list)];
}

async function edit(key, model, prompt, size, ref, attemptSet = 0) {
  const refs = Array.isArray(ref) ? ref : [ref]; // 2026-12-09: several references (the setting first, then the piece(s) to photograph there)
  const sets = [{ size, quality: "high", output_format: "webp" }, { size }, {}];
  const form = new FormData();
  form.append("model", model);
  form.append("prompt", prompt);
  form.append("n", "1");
  for (const [k, v] of Object.entries(sets[attemptSet])) form.append(k, String(v));
  for (const r of refs) form.append(refs.length > 1 ? "image[]" : "image", new Blob([fs.readFileSync(r)], { type: "image/webp" }), path.basename(r));
  const res = await fetch(`${API}/images/edits`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 400 && attemptSet < sets.length - 1 && /parameter|unsupported|invalid/i.test(text)) return edit(key, model, prompt, size, ref, attemptSet + 1);
    const err = new Error(`${res.status} ${text.replace(/\s+/g, " ").slice(0, 300)}`); err.status = res.status; throw err;
  }
  const item = (await res.json()).data[0];
  return item.b64_json ? Buffer.from(item.b64_json, "base64") : Buffer.from(await (await fetch(item.url)).arrayBuffer());
}

/* A slot's reference photos: ref (a stock name), refs (stock names or paths from the repo root), else its own current file. */
const refsOf = (name, s) => (s.refs || [s.ref || name]).map((r) => (r.includes("/") ? path.join(ROOT, r) : path.join(STOCK, `${r}.webp`)));

if (flag("--dry-run")) {
  for (const [name, s] of jobs) console.log(`${name}: ${s.size}, reference ${refsOf(name, s).map((r) => path.relative(ROOT, r)).join(" + ")} -> reference/stock-new/${name}.webp\n   ${s.prompt.slice(0, 160)}…`);
  console.log(`${jobs.length} photo(s). No key needed for this listing.`);
  process.exit(0);
}

const key = cleanKey(process.env.OPENAI_API_KEY);
if (!key) { console.error("OPENAI_API_KEY is not set."); process.exit(1); }
console.log(`Key received: ${key.length} characters, starting ${key.slice(0, 7)}…`);
const modelsRes = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${key}` } });
if (!modelsRes.ok) { console.error(`Could not list models: ${modelsRes.status} ${(await modelsRes.text()).slice(0, 200)}`); process.exit(1); }
const models = rankModels((await modelsRes.json()).data.map((m) => m.id));
console.log(`Image models, best first: ${models.slice(0, 3).join(", ")}`);
fs.mkdirSync(OUT, { recursive: true });

let ok = 0, failed = 0;
for (const [name, s] of jobs) {
  const ref = refsOf(name, s); // a slot may borrow another photo as its reference (new tiles), or several (refs)
  const missing = ref.find((r) => !fs.existsSync(r));
  if (missing) { console.log(`  skip ${name}: no reference at ${missing}`); continue; }
  process.stdout.write(`  ${name} (${s.size}) … `);
  let done = false;
  for (const model of models.slice(0, 3)) {
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const buf = await edit(key, model, s.prompt, s.size, ref);
        fs.writeFileSync(path.join(OUT, `${name}.webp`), buf);
        fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify({ model, size: s.size, quality: "high", prompt: s.prompt, reference: ref.map((r) => path.relative(ROOT, r)), createdAt: new Date().toISOString() }, null, 2));
        console.log(`ok (${model}, ${(buf.length / 1024).toFixed(0)} KB)`); ok++; done = true;
      } catch (err) {
        const retry = err.status === 429 && !/insufficient_quota|billing|quota/i.test(err.message) || err.status >= 500 || !err.status;
        if (/insufficient_quota|billing|exceeded your current quota/i.test(err.message)) { console.log(`\n  Out of credit: ${err.message}`); process.exit(1); }
        if (err.status === 401 || err.status === 403) { console.log(`\n  Key refused: ${err.message}`); process.exit(1); }
        if (retry && attempt < 3) { await new Promise((r) => setTimeout(r, 15000 * attempt)); continue; }
        if (err.status === 400 || err.status === 404) break; // try the next model
        console.log(`failed: ${err.message}`); failed++; done = true;
      }
    }
    if (done) break;
  }
  if (!done) { console.log("failed on every model"); failed++; }
}
console.log(`\nDone: ${ok} ok, ${failed} failed. Review reference/stock-new/, then copy the keepers over assets/stock/.`);
