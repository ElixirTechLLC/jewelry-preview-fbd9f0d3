#!/usr/bin/env python3
"""Builds js/catalog.js from the owners' design workbook.

    python3 scripts/import-catalog.py ~/Downloads/Jewelry_100_Designs_Pricing_Catalog.xlsx

Reads the "100 PRODUCTS" and "PRICE VARIANTS" sheets. The pricing model itself
(gold multiples, diamond benchmarks, shape factors) lives in js/pricing.js, so this
script only carries over what each design needs: reference 14K gold weight,
workshop labor, accent carats, the center-stone shape, and which options the
owners offer for it (gold purity, size or length, diamond selection, center carat).
Re-run it whenever the owners send a new workbook; edit js/catalog.js by hand for
small changes (names, descriptions, featured pieces).
"""
import json, re, sys
from collections import OrderedDict, defaultdict

try:
    import openpyxl
except ImportError:
    sys.exit("openpyxl is needed: python3 -m pip install openpyxl")

src = sys.argv[1] if len(sys.argv) > 1 else None
if not src:
    sys.exit(__doc__)

wb = openpyxl.load_workbook(src, data_only=True)
ws = wb["100 PRODUCTS"]
hdr = next(ws.iter_rows(min_row=1, max_row=1, values_only=True))
products = OrderedDict((r[0], dict(zip(hdr, r))) for r in ws.iter_rows(min_row=2, values_only=True) if r[0])

ws = wb["PRICE VARIANTS"]
vh = next(ws.iter_rows(min_row=1, max_row=1, values_only=True))
variants = [dict(zip(vh, r)) for r in ws.iter_rows(min_row=2, values_only=True) if r[0]]
per = defaultdict(lambda: {"opts": OrderedDict(), "labor": set(), "sizes": OrderedDict()})
for v in variants:
    d = per[v["Parent SKU"]]
    for n, val in [(v["Option1 Name"], v["Option1 Value"]), (v["Option2 Name"], v["Option2 Value"]), (v["Option3 Name"], v["Option3 Value"])]:
        if n:
            d["opts"].setdefault(n, [])
            if val not in d["opts"][n]:
                d["opts"][n].append(val)
    if (v["Center Diamond Carat"] or 1) == 1:
        d["labor"].add(v["Estimated Setting / Labor Cost USD"])
    if v["Length / Size"] and v["Length / Size"] not in d["sizes"]:
        d["sizes"][v["Length / Size"]] = round(float(v["Length / Size Weight Factor"]), 6)

CAT = {"Bracelets": ("bracelets", "bracelet"), "Chains": ("chains", "chain"), "Rings": ("rings", "ring"), "Wedding Bands": ("wedding", "band"), "Engagement Rings": ("engagement", "ring")}
STYLE_WORDS = ["solitaire", "halo", "three-stone", "bezel", "pave", "cathedral", "split", "twist", "bypass", "vintage", "east-west", "signet", "dome", "eternity", "channel", "milgrain", "hammered", "knife-edge", "brushed", "beveled", "braided", "groove", "chevron", "baguette", "scallop", "comfort", "cuban", "curb", "paperclip", "figaro", "mariner", "rope", "herringbone", "box", "wheat", "bead", "cuff", "tennis", "station", "bangle", "cable", "trace", "franco", "byzantine", "singapore", "snake", "omega", "ribbon", "wave", "step", "compass", "arc", "scatter", "bar", "ribbed"]
# Owners' review of 2026-11-22: designs dropped from the catalog, and renamed ones (old title -> new title)
REMOVED = {"BR-007", "BR-008", "BR-009", "BR-012", "BR-013", "BR-014", "BR-015", "BR-020", "CH-008", "CH-009", "CH-010", "CH-011", "CH-012", "CH-015", "CH-016"}
RENAMES = {"BR-005": ("Atlas Cuban Bracelet", "Miami Cuban Bracelet", "miami-cuban-bracelet")}
# Owners, 2026-11-28: diamond selections no longer offered (dropped from every piece; the pricing check skips their rows)
REMOVED_DIAMONDS = {"Lab Premium"}
FEATURED = ["ER-001", "ER-004", "ER-011", "WB-012", "WB-001", "BR-005", "BR-016", "CH-004", "CH-007", "RG-003", "RG-011", "BR-011"]

def tags_for(p):
    title = p["Product Title"].lower().replace("pavé", "pave")
    t = []
    cls = p["Design Class"]
    t.append({"gold": "plain", "accent": "accent", "center": "center", "cuff": "cuff"}[cls])
    if cls in ("accent", "center"):
        t.append("diamond")
    if cls == "cuff":
        t.append("plain")
    shape = p["Center Stone Shape"]
    if shape and shape != "None":
        t.append(shape.lower())
    for w in STYLE_WORDS:
        if re.search(r"\b" + re.escape(w) + r"\b", title):
            t.append(w)
    if "hidden halo" in title or "double halo" in title:
        t.append("halo")
    return list(dict.fromkeys(t))

out = []
for sku, p in products.items():
    if sku in REMOVED:
        continue
    if sku in RENAMES:
        old, new, handle = RENAMES[sku]
        for k, v in list(p.items()):
            if isinstance(v, str): p[k] = v.replace(old, new)
        p["Handle"] = handle
    d = per[sku]
    assert len(d["labor"]) == 1, (sku, d["labor"])
    cat, typ = CAT[p["Category"]]
    opts = d["opts"]
    sizes = d["sizes"] or None
    size_label = None
    if sizes:
        size_label = "Length" if "in" in next(iter(sizes)) else "Size"
    diamonds = [d for d in opts.get("Diamond Selection", []) if d not in REMOVED_DIAMONDS]
    carats = [int(c.split()[0]) for c in opts.get("Center Carat", [])] or None
    item = OrderedDict()
    item["id"] = p["Handle"]
    item["sku"] = sku
    item["name"] = p["Product Title"]
    item["cat"] = cat
    item["type"] = typ
    item["cls"] = p["Design Class"]
    item["tags"] = tags_for(p)
    if sku in FEATURED:
        item["featured"] = True
    item["shape"] = None if p["Center Stone Shape"] in (None, "None") else p["Center Stone Shape"]
    item["goldG"] = float(p["14K Gold Weight g (EST)"])
    item["widthMm"] = float(p["Width mm (ref)"])
    item["accentCtw"] = float(p["Accent Carat Total (ref)"] or 0)
    item["labor"] = float(next(iter(d["labor"])))
    item["ringSize"] = typ in ("ring", "band")
    item["sizes"] = {"label": size_label, "options": sizes} if sizes else None
    item["diamonds"] = diamonds
    item["carats"] = carats
    item["setting"] = p["Setting / Link Details"]
    item["clasp"] = None if p["Clasp / Fit"] in (None, "N/A") else p["Clasp / Fit"]
    item["finish"] = p["Finish Notes"]
    item["blurb"] = p["Short Description"]
    item["desc"] = p["Website Description"]
    item["brief"] = p["Design & Construction Brief"]
    item["prompt"] = p["Image / CAD Brief"]
    out.append(item)

# 2026-12-01: 150 further designs (30 each of engagement rings, wedding bands, rings, tennis bracelets and necklaces) in the manner of
# beyondcarat.com, at the owners' request; names, settings and every number are site estimates until the owners review them
# (SKUs ER-021.., WB-021.., RG-021.., BR-026.., CH-014..). The records carry a "render" line that the photo script uses to describe the stones.
# Owners, 2026-11-30: five tennis bracelets added by request (oval, multi-stone, emerald-cut, marquise on 2026-11-30; heart on 2026-12-01). Not in the workbook;
# gold weight, carat total and labor are site estimates in the manner of BR-016/BR-017 until the owners supply their numbers.
ADDED = [
  {
    "id": "serena-oval-tennis-bracelet",
    "sku": "BR-021",
    "name": "Serena Oval Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "tennis"
    ],
    "shape": "Oval",
    "goldG": 12.0,
    "widthMm": 3.5,
    "accentCtw": 3.0,
    "labor": 360.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "oval diamonds set east-west, end to end, in low four-prong baskets along a flexible line",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Serena Oval Tennis Bracelet: oval diamonds set east-west, end to end, in low four-prong baskets along a flexible line, with approximately 3.00 total carats of diamonds.",
    "desc": "The Serena Oval Tennis Bracelet features oval diamonds set east-west, end to end, in low four-prong baskets along a flexible line. A reference design with approximately 3.00 total carats of oval diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "oval diamonds set east-west, end to end, in low four-prong baskets along a flexible line; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Serena Oval Tennis Bracelet; oval diamonds set east-west, end to end, in low four-prong baskets along a flexible line; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the oval diamonds to scale. Not an existing item photo."
  },
  {
    "id": "medley-multi-stone-tennis-bracelet",
    "sku": "BR-022",
    "name": "Medley Multi-Stone Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "multi-stone",
      "tennis"
    ],
    "shape": None,
    "goldG": 13.0,
    "widthMm": 4.0,
    "accentCtw": 3.5,
    "labor": 420.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a repeating sequence of round, oval, pear, marquise and emerald-cut diamonds, each in its own prong setting, in one continuous line",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Medley Multi-Stone Tennis Bracelet: a repeating sequence of round, oval, pear, marquise and emerald-cut diamonds, each in its own prong setting, in one continuous line, with approximately 3.50 total carats of diamonds.",
    "desc": "The Medley Multi-Stone Tennis Bracelet features a repeating sequence of round, oval, pear, marquise and emerald-cut diamonds, each in its own prong setting, in one continuous line. A reference design with approximately 3.50 total carats of mixed-cut diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "a repeating sequence of round, oval, pear, marquise and emerald-cut diamonds, each in its own prong setting, in one continuous line; each stone in a setting shaped to its cut; flexible hinged links; box clasp with safety catch",
    "prompt": "Product studio render brief: Medley Multi-Stone Tennis Bracelet; a repeating sequence of round, oval, pear, marquise and emerald-cut diamonds, each in its own prong setting, in one continuous line; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the mixed-cut diamonds to scale. Not an existing item photo."
  },
  {
    "id": "palais-emerald-cut-tennis-bracelet",
    "sku": "BR-023",
    "name": "Palais Emerald-Cut Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "tennis"
    ],
    "shape": "Emerald",
    "goldG": 13.5,
    "widthMm": 4.0,
    "accentCtw": 4.0,
    "labor": 390.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald-cut diamonds set side by side in four-prong settings, their step facets aligned in one straight row",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Palais Emerald-Cut Tennis Bracelet: emerald-cut diamonds set side by side in four-prong settings, their step facets aligned in one straight row, with approximately 4.00 total carats of diamonds.",
    "desc": "The Palais Emerald-Cut Tennis Bracelet features emerald-cut diamonds set side by side in four-prong settings, their step facets aligned in one straight row. A reference design with approximately 4.00 total carats of emerald-cut diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "emerald-cut diamonds set side by side in four-prong settings, their step facets aligned in one straight row; white diamonds only (emerald cut, not green emeralds); flexible hinged links; box clasp with safety catch",
    "prompt": "Product studio render brief: Palais Emerald-Cut Tennis Bracelet; emerald-cut diamonds set side by side in four-prong settings, their step facets aligned in one straight row; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the emerald-cut diamonds to scale. Not an existing item photo."
  },
  {
    "id": "flora-marquise-tennis-bracelet",
    "sku": "BR-024",
    "name": "Flora Marquise Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "tennis"
    ],
    "shape": "Marquise",
    "goldG": 11.5,
    "widthMm": 3.5,
    "accentCtw": 3.0,
    "labor": 400.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "marquise diamonds set point to point, east-west, in slim two-prong settings so the row reads as one unbroken line of leaves",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Flora Marquise Tennis Bracelet: marquise diamonds set point to point, east-west, in slim two-prong settings so the row reads as one unbroken line of leaves, with approximately 3.00 total carats of diamonds.",
    "desc": "The Flora Marquise Tennis Bracelet features marquise diamonds set point to point, east-west, in slim two-prong settings so the row reads as one unbroken line of leaves. A reference design with approximately 3.00 total carats of marquise diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "marquise diamonds set point to point, east-west, in slim two-prong settings so the row reads as one unbroken line of leaves; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Flora Marquise Tennis Bracelet; marquise diamonds set point to point, east-west, in slim two-prong settings so the row reads as one unbroken line of leaves; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the marquise diamonds to scale. Not an existing item photo."
  },
  {
    "id": "amour-heart-tennis-bracelet",
    "sku": "BR-025",
    "name": "Amour Heart Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "heart",
      "tennis"
    ],
    "shape": "Heart",
    "goldG": 12.5,
    "widthMm": 4.0,
    "accentCtw": 3.0,
    "labor": 430.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "heart-shaped diamonds in a continuous row of slim three-prong settings, each heart upright so the line reads as a string of small hearts",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Amour Heart Tennis Bracelet: heart-shaped diamonds set in a continuous row of slim three-prong settings, each heart upright so the line reads as a string of small hearts, with approximately 3.00 total carats of diamonds.",
    "desc": "The Amour Heart Tennis Bracelet features heart-shaped diamonds set in a continuous row of slim three-prong settings, each heart upright so the line reads as a string of small hearts. A reference design with approximately 3.00 total carats of heart-shaped diamonds draws a line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "heart-shaped diamonds in a continuous row of slim three-prong settings, each heart upright so the line reads as a string of small hearts; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Amour Heart Tennis Bracelet; heart-shaped diamonds in a continuous row of slim three-prong settings, each heart upright so the line reads as a string of small hearts; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the heart-shaped diamonds to scale. Not an existing item photo."
  },
  {
    "id": "ophelia-round-baguette-shoulders-ring",
    "sku": "ER-021",
    "name": "Ophelia Round Baguette Shoulders Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "round",
      "baguette",
      "side-stones",
      "tapered"
    ],
    "shape": "Round",
    "goldG": 5.1,
    "widthMm": 2.6,
    "accentCtw": 0.35,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "round center in four claw prongs with three graduated straight baguettes stepping down each wide shoulder for long mirror flashes",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ophelia Round Baguette Shoulders Ring: round center in four claw prongs with three graduated straight baguettes stepping down each wide shoulder for long mirror flashes. Choose your gold purity and a 1–5 ct round-cut center diamond.",
    "desc": "The Ophelia Round Baguette Shoulders Ring brings round center in four claw prongs with three graduated straight baguettes stepping down each wide shoulder for long mirror flashes to a distinctive fine-jewelry silhouette. The round-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "round center in four claw prongs with three graduated straight baguettes stepping down each wide shoulder for long mirror flashes",
    "prompt": "Product studio render brief: Ophelia Round Baguette Shoulders Ring; round center in four claw prongs with three graduated straight baguettes stepping down each wide shoulder for long mirror flashes; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show round diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "margaux-round-floral-ring",
    "sku": "ER-022",
    "name": "Margaux Round Floral Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "round",
      "solitaire",
      "vintage"
    ],
    "shape": "Round",
    "goldG": 4.7,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 350.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "round center in petal-shaped prongs that curl up like a crown, a sculpted flower under the collar and a raised leaf sprig on each plain shoulder",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Margaux Round Floral Ring: round center in petal-shaped prongs that curl up like a crown, a sculpted flower under the collar and a raised leaf sprig on each plain shoulder. Choose your gold purity and a 1–5 ct round-cut center diamond.",
    "desc": "The Margaux Round Floral Ring brings round center in petal-shaped prongs that curl up like a crown, a sculpted flower under the collar and a raised leaf sprig on each plain shoulder to a distinctive fine-jewelry silhouette. The round-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "round center in petal-shaped prongs that curl up like a crown, a sculpted flower under the collar and a raised leaf sprig on each plain shoulder",
    "prompt": "Product studio render brief: Margaux Round Floral Ring; round center in petal-shaped prongs that curl up like a crown, a sculpted flower under the collar and a raised leaf sprig on each plain shoulder; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show round diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "colette-round-tiara-cluster-ring",
    "sku": "ER-023",
    "name": "Colette Round Tiara Cluster Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "round",
      "cluster",
      "bypass",
      "pave",
      "split-shank"
    ],
    "shape": "Round",
    "goldG": 5.7,
    "widthMm": 2.0,
    "accentCtw": 0.55,
    "labor": 460.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "round center in claw prongs with pears and small rounds fanning above it, a pave arm rising to the fan and a plain bypass arm ending in a pear below",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Colette Round Tiara Cluster Ring: round center in claw prongs with pears and small rounds fanning above it, a pave arm rising to the fan and a plain bypass arm ending in a pear below. Choose your gold purity and a 1–5 ct round-cut center diamond.",
    "desc": "The Colette Round Tiara Cluster Ring brings round center in claw prongs with pears and small rounds fanning above it, a pave arm rising to the fan and a plain bypass arm ending in a pear below to a distinctive fine-jewelry silhouette. The round-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "round center in claw prongs with pears and small rounds fanning above it, a pave arm rising to the fan and a plain bypass arm ending in a pear below",
    "prompt": "Product studio render brief: Colette Round Tiara Cluster Ring; round center in claw prongs with pears and small rounds fanning above it, a pave arm rising to the fan and a plain bypass arm ending in a pear below; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show round diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "delphine-oval-marquise-halo-ring",
    "sku": "ER-024",
    "name": "Delphine Oval Marquise Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "halo",
      "side-stones",
      "pave"
    ],
    "shape": "Oval",
    "goldG": 5.1,
    "widthMm": 1.8,
    "accentCtw": 0.5,
    "labor": 410.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "oval center in a fine round-diamond halo with a marquise accent set at each side, then a short row of alternating rounds and tiny marquises along each shoulder",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Delphine Oval Marquise Halo Ring: oval center in a fine round-diamond halo with a marquise accent set at each side, then a short row of alternating rounds and tiny marquises along each shoulder. Choose your gold purity and a 1–5 ct oval-cut center diamond.",
    "desc": "The Delphine Oval Marquise Halo Ring brings oval center in a fine round-diamond halo with a marquise accent set at each side, then a short row of alternating rounds and tiny marquises along each shoulder to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "oval center in a fine round-diamond halo with a marquise accent set at each side, then a short row of alternating rounds and tiny marquises along each shoulder",
    "prompt": "Product studio render brief: Delphine Oval Marquise Halo Ring; oval center in a fine round-diamond halo with a marquise accent set at each side, then a short row of alternating rounds and tiny marquises along each shoulder; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "genevieve-oval-toi-et-moi-ring",
    "sku": "ER-025",
    "name": "Genevieve Oval Toi et Moi Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "toi-et-moi",
      "bezel"
    ],
    "shape": "Oval",
    "goldG": 5.3,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "oval and pear centers side by side, each in its own smooth full bezel with the bezels touching, the pear point-up, on a thin plain rounded band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Genevieve Oval Toi et Moi Ring: oval and pear centers side by side, each in its own smooth full bezel with the bezels touching, the pear point-up, on a thin plain rounded band. Choose your gold purity and a 1–5 ct oval-cut center diamond.",
    "desc": "The Genevieve Oval Toi et Moi Ring brings oval and pear centers side by side, each in its own smooth full bezel with the bezels touching, the pear point-up, on a thin plain rounded band to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "oval and pear centers side by side, each in its own smooth full bezel with the bezels touching, the pear point-up, on a thin plain rounded band",
    "prompt": "Product studio render brief: Genevieve Oval Toi et Moi Ring; oval and pear centers side by side, each in its own smooth full bezel with the bezels touching, the pear point-up, on a thin plain rounded band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": "with two white diamonds side by side at the top, a oval-cut 1 carat stone and a slightly smaller stone of a different cut, set in an open bypass, and no other stones"
  },
  {
    "id": "rosalind-oval-east-west-ring",
    "sku": "ER-026",
    "name": "Rosalind Oval East-West Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "east-west",
      "cathedral",
      "solitaire"
    ],
    "shape": "Oval",
    "goldG": 5.2,
    "widthMm": 2.2,
    "accentCtw": 0.0,
    "labor": 320.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "oval center turned sideways across the finger in four slim claws, lifted by plain cathedral arches on a flat-sided band with no accent stones",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rosalind Oval East-West Ring: oval center turned sideways across the finger in four slim claws, lifted by plain cathedral arches on a flat-sided band with no accent stones. Choose your gold purity and a 1–5 ct oval-cut center diamond.",
    "desc": "The Rosalind Oval East-West Ring brings oval center turned sideways across the finger in four slim claws, lifted by plain cathedral arches on a flat-sided band with no accent stones to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "oval center turned sideways across the finger in four slim claws, lifted by plain cathedral arches on a flat-sided band with no accent stones",
    "prompt": "Product studio render brief: Rosalind Oval East-West Ring; oval center turned sideways across the finger in four slim claws, lifted by plain cathedral arches on a flat-sided band with no accent stones; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "anneliese-emerald-toi-et-moi-ring",
    "sku": "ER-027",
    "name": "Anneliese Emerald Toi et Moi Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "toi-et-moi",
      "basket"
    ],
    "shape": "Emerald",
    "goldG": 5.3,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "two emerald-cut stones side by side, one slightly larger and turned a touch, each in four corner claws on its own open basket above a plain band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Anneliese Emerald Toi et Moi Ring: two emerald-cut stones side by side, one slightly larger and turned a touch, each in four corner claws on its own open basket above a plain band. Choose your gold purity and a 1–5 ct emerald-cut center diamond.",
    "desc": "The Anneliese Emerald Toi et Moi Ring brings two emerald-cut stones side by side, one slightly larger and turned a touch, each in four corner claws on its own open basket above a plain band to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two emerald-cut stones side by side, one slightly larger and turned a touch, each in four corner claws on its own open basket above a plain band",
    "prompt": "Product studio render brief: Anneliese Emerald Toi et Moi Ring; two emerald-cut stones side by side, one slightly larger and turned a touch, each in four corner claws on its own open basket above a plain band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": "with two white diamonds side by side at the top, a emerald-cut 1 carat stone and a slightly smaller stone of a different cut, set in an open bypass, and no other stones"
  },
  {
    "id": "beatrix-emerald-starburst-halo-ring",
    "sku": "ER-028",
    "name": "Beatrix Emerald Starburst Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "halo",
      "pave"
    ],
    "shape": "Emerald",
    "goldG": 5.1,
    "widthMm": 1.8,
    "accentCtw": 0.4,
    "labor": 410.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "emerald-cut center whose claw prongs stand proud of a round-diamond halo, giving a spiky star-like edge, with fine pave continuing down both shoulders",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Beatrix Emerald Starburst Halo Ring: emerald-cut center whose claw prongs stand proud of a round-diamond halo, giving a spiky star-like edge, with fine pave continuing down both shoulders. Choose your gold purity and a 1–5 ct emerald-cut center diamond.",
    "desc": "The Beatrix Emerald Starburst Halo Ring brings emerald-cut center whose claw prongs stand proud of a round-diamond halo, giving a spiky star-like edge, with fine pave continuing down both shoulders to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "emerald-cut center whose claw prongs stand proud of a round-diamond halo, giving a spiky star-like edge, with fine pave continuing down both shoulders",
    "prompt": "Product studio render brief: Beatrix Emerald Starburst Halo Ring; emerald-cut center whose claw prongs stand proud of a round-diamond halo, giving a spiky star-like edge, with fine pave continuing down both shoulders; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "camille-emerald-single-baguette-ring",
    "sku": "ER-029",
    "name": "Camille Emerald Single Baguette Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "baguette",
      "side-stones",
      "solitaire"
    ],
    "shape": "Emerald",
    "goldG": 4.7,
    "widthMm": 1.8,
    "accentCtw": 0.1,
    "labor": 320.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "emerald-cut center in slim claws with one tapered baguette set beside it on one side only, the rest of the rounded band left plain",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Camille Emerald Single Baguette Ring: emerald-cut center in slim claws with one tapered baguette set beside it on one side only, the rest of the rounded band left plain. Choose your gold purity and a 1–5 ct emerald-cut center diamond.",
    "desc": "The Camille Emerald Single Baguette Ring brings emerald-cut center in slim claws with one tapered baguette set beside it on one side only, the rest of the rounded band left plain to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "emerald-cut center in slim claws with one tapered baguette set beside it on one side only, the rest of the rounded band left plain",
    "prompt": "Product studio render brief: Camille Emerald Single Baguette Ring; emerald-cut center in slim claws with one tapered baguette set beside it on one side only, the rest of the rounded band left plain; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "daphne-cushion-half-bezel-ring",
    "sku": "ER-030",
    "name": "Daphne Cushion Half-Bezel Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "cushion",
      "bezel",
      "solitaire"
    ],
    "shape": "Cushion",
    "goldG": 4.7,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 320.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "cushion center gripped by two curved metal caps over its top and bottom edges, long sides left open, on a thin rounded plain band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Daphne Cushion Half-Bezel Ring: cushion center gripped by two curved metal caps over its top and bottom edges, long sides left open, on a thin rounded plain band. Choose your gold purity and a 1–5 ct cushion-cut center diamond.",
    "desc": "The Daphne Cushion Half-Bezel Ring brings cushion center gripped by two curved metal caps over its top and bottom edges, long sides left open, on a thin rounded plain band to a distinctive fine-jewelry silhouette. The cushion-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "cushion center gripped by two curved metal caps over its top and bottom edges, long sides left open, on a thin rounded plain band",
    "prompt": "Product studio render brief: Daphne Cushion Half-Bezel Ring; cushion center gripped by two curved metal caps over its top and bottom edges, long sides left open, on a thin rounded plain band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show cushion diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "elodie-cushion-milgrain-twist-ring",
    "sku": "ER-031",
    "name": "Elodie Cushion Milgrain Twist Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "cushion",
      "twist",
      "milgrain",
      "vintage",
      "side-stones"
    ],
    "shape": "Cushion",
    "goldG": 4.8,
    "widthMm": 2.2,
    "accentCtw": 0.3,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "cushion center on a band of two milgrain-edged strands twisting round each other, a small marquise set in each loop and tiny rounds between",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Elodie Cushion Milgrain Twist Ring: cushion center on a band of two milgrain-edged strands twisting round each other, a small marquise set in each loop and tiny rounds between. Choose your gold purity and a 1–5 ct cushion-cut center diamond.",
    "desc": "The Elodie Cushion Milgrain Twist Ring brings cushion center on a band of two milgrain-edged strands twisting round each other, a small marquise set in each loop and tiny rounds between to a distinctive fine-jewelry silhouette. The cushion-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "cushion center on a band of two milgrain-edged strands twisting round each other, a small marquise set in each loop and tiny rounds between",
    "prompt": "Product studio render brief: Elodie Cushion Milgrain Twist Ring; cushion center on a band of two milgrain-edged strands twisting round each other, a small marquise set in each loop and tiny rounds between; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show cushion diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "florence-cushion-scalloped-halo-ring",
    "sku": "ER-032",
    "name": "Florence Cushion Scalloped Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "cushion",
      "halo",
      "pave"
    ],
    "shape": "Cushion",
    "goldG": 5.1,
    "widthMm": 1.8,
    "accentCtw": 0.45,
    "labor": 410.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "cushion center with a scalloped halo of rounds set between its claw prongs rather than below them, and pave rounds following the shoulders",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Florence Cushion Scalloped Halo Ring: cushion center with a scalloped halo of rounds set between its claw prongs rather than below them, and pave rounds following the shoulders. Choose your gold purity and a 1–5 ct cushion-cut center diamond.",
    "desc": "The Florence Cushion Scalloped Halo Ring brings cushion center with a scalloped halo of rounds set between its claw prongs rather than below them, and pave rounds following the shoulders to a distinctive fine-jewelry silhouette. The cushion-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "cushion center with a scalloped halo of rounds set between its claw prongs rather than below them, and pave rounds following the shoulders",
    "prompt": "Product studio render brief: Florence Cushion Scalloped Halo Ring; cushion center with a scalloped halo of rounds set between its claw prongs rather than below them, and pave rounds following the shoulders; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show cushion diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "giselle-pear-toi-et-moi-ring",
    "sku": "ER-033",
    "name": "Giselle Pear Toi et Moi Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "toi-et-moi"
    ],
    "shape": "Pear",
    "goldG": 5.3,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "two pear centers side by side, points down and leaning slightly toward each other like tulip petals, each in its own claws with one at the tip, on a plain band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Giselle Pear Toi et Moi Ring: two pear centers side by side, points down and leaning slightly toward each other like tulip petals, each in its own claws with one at the tip, on a plain band. Choose your gold purity and a 1–5 ct pear-cut center diamond.",
    "desc": "The Giselle Pear Toi et Moi Ring brings two pear centers side by side, points down and leaning slightly toward each other like tulip petals, each in its own claws with one at the tip, on a plain band to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two pear centers side by side, points down and leaning slightly toward each other like tulip petals, each in its own claws with one at the tip, on a plain band",
    "prompt": "Product studio render brief: Giselle Pear Toi et Moi Ring; two pear centers side by side, points down and leaning slightly toward each other like tulip petals, each in its own claws with one at the tip, on a plain band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": "with two white diamonds side by side at the top, a pear-cut 1 carat stone and a slightly smaller stone of a different cut, set in an open bypass, and no other stones"
  },
  {
    "id": "helena-pear-split-shank-ring",
    "sku": "ER-034",
    "name": "Helena Pear Split-Shank Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "solitaire",
      "split-shank",
      "basket"
    ],
    "shape": "Pear",
    "goldG": 5.1,
    "widthMm": 1.6,
    "accentCtw": 0.0,
    "labor": 350.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "pear center in slim claws on an open basket, the plain thin band splitting into two strands just below the head on each side with no accent stones",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Helena Pear Split-Shank Ring: pear center in slim claws on an open basket, the plain thin band splitting into two strands just below the head on each side with no accent stones. Choose your gold purity and a 1–5 ct pear-cut center diamond.",
    "desc": "The Helena Pear Split-Shank Ring brings pear center in slim claws on an open basket, the plain thin band splitting into two strands just below the head on each side with no accent stones to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "pear center in slim claws on an open basket, the plain thin band splitting into two strands just below the head on each side with no accent stones",
    "prompt": "Product studio render brief: Helena Pear Split-Shank Ring; pear center in slim claws on an open basket, the plain thin band splitting into two strands just below the head on each side with no accent stones; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "imogen-pear-three-stone-ring",
    "sku": "ER-035",
    "name": "Imogen Pear Three-Stone Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "three-stone",
      "hidden-halo",
      "vintage"
    ],
    "shape": "Pear",
    "goldG": 5.5,
    "widthMm": 2.0,
    "accentCtw": 0.5,
    "labor": 510.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "pear center flanked by a smaller pear on each side, a hidden halo of rounds tucked under the crown and flowing scroll engraving along the shoulders",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Imogen Pear Three-Stone Ring: pear center flanked by a smaller pear on each side, a hidden halo of rounds tucked under the crown and flowing scroll engraving along the shoulders. Choose your gold purity and a 1–5 ct pear-cut center diamond.",
    "desc": "The Imogen Pear Three-Stone Ring brings pear center flanked by a smaller pear on each side, a hidden halo of rounds tucked under the crown and flowing scroll engraving along the shoulders to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "pear center flanked by a smaller pear on each side, a hidden halo of rounds tucked under the crown and flowing scroll engraving along the shoulders",
    "prompt": "Product studio render brief: Imogen Pear Three-Stone Ring; pear center flanked by a smaller pear on each side, a hidden halo of rounds tucked under the crown and flowing scroll engraving along the shoulders; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": "with a single pear-cut 1 carat white diamond center stone flanked by one smaller white diamond on each side (three stones in a row), and about 0.50 ct of small round accent diamonds"
  },
  {
    "id": "josephine-radiant-double-halo-ring",
    "sku": "ER-036",
    "name": "Josephine Radiant Double Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "radiant",
      "double-halo",
      "halo",
      "cluster",
      "pave",
      "vintage"
    ],
    "shape": "Radiant",
    "goldG": 5.7,
    "widthMm": 2.0,
    "accentCtw": 0.6,
    "labor": 510.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "radiant center inside two concentric round-diamond halos, an outer frame of marquise and pear stones radiating around them, pave carrying on down the band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Josephine Radiant Double Halo Ring: radiant center inside two concentric round-diamond halos, an outer frame of marquise and pear stones radiating around them, pave carrying on down the band. Choose your gold purity and a 1–5 ct radiant-cut center diamond.",
    "desc": "The Josephine Radiant Double Halo Ring brings radiant center inside two concentric round-diamond halos, an outer frame of marquise and pear stones radiating around them, pave carrying on down the band to a distinctive fine-jewelry silhouette. The radiant-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "radiant center inside two concentric round-diamond halos, an outer frame of marquise and pear stones radiating around them, pave carrying on down the band",
    "prompt": "Product studio render brief: Josephine Radiant Double Halo Ring; radiant center inside two concentric round-diamond halos, an outer frame of marquise and pear stones radiating around them, pave carrying on down the band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show radiant diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "katarina-radiant-split-shank-ring",
    "sku": "ER-037",
    "name": "Katarina Radiant Split-Shank Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "radiant",
      "split-shank",
      "pave",
      "side-stones"
    ],
    "shape": "Radiant",
    "goldG": 5.2,
    "widthMm": 2.2,
    "accentCtw": 0.35,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "radiant center in teardrop-tipped claws, each shoulder splitting into a plain strand and a pave strand that sweeps diagonally, with offset marquise leaves beside the stone",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Katarina Radiant Split-Shank Ring: radiant center in teardrop-tipped claws, each shoulder splitting into a plain strand and a pave strand that sweeps diagonally, with offset marquise leaves beside the stone. Choose your gold purity and a 1–5 ct radiant-cut center diamond.",
    "desc": "The Katarina Radiant Split-Shank Ring brings radiant center in teardrop-tipped claws, each shoulder splitting into a plain strand and a pave strand that sweeps diagonally, with offset marquise leaves beside the stone to a distinctive fine-jewelry silhouette. The radiant-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "radiant center in teardrop-tipped claws, each shoulder splitting into a plain strand and a pave strand that sweeps diagonally, with offset marquise leaves beside the stone",
    "prompt": "Product studio render brief: Katarina Radiant Split-Shank Ring; radiant center in teardrop-tipped claws, each shoulder splitting into a plain strand and a pave strand that sweeps diagonally, with offset marquise leaves beside the stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show radiant diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "lorelei-radiant-relief-cathedral-ring",
    "sku": "ER-038",
    "name": "Lorelei Radiant Relief Cathedral Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "radiant",
      "cathedral",
      "vintage",
      "pave"
    ],
    "shape": "Radiant",
    "goldG": 5.2,
    "widthMm": 2.2,
    "accentCtw": 0.15,
    "labor": 350.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "radiant center in claws above cathedral shoulders, a raised vine of leaves winding over the top and sides of the band with tiny rounds set in small round frames",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Lorelei Radiant Relief Cathedral Ring: radiant center in claws above cathedral shoulders, a raised vine of leaves winding over the top and sides of the band with tiny rounds set in small round frames. Choose your gold purity and a 1–5 ct radiant-cut center diamond.",
    "desc": "The Lorelei Radiant Relief Cathedral Ring brings radiant center in claws above cathedral shoulders, a raised vine of leaves winding over the top and sides of the band with tiny rounds set in small round frames to a distinctive fine-jewelry silhouette. The radiant-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "radiant center in claws above cathedral shoulders, a raised vine of leaves winding over the top and sides of the band with tiny rounds set in small round frames",
    "prompt": "Product studio render brief: Lorelei Radiant Relief Cathedral Ring; radiant center in claws above cathedral shoulders, a raised vine of leaves winding over the top and sides of the band with tiny rounds set in small round frames; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show radiant diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "marguerite-marquise-toi-et-moi-ring",
    "sku": "ER-039",
    "name": "Marguerite Marquise Toi et Moi Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "marquise",
      "toi-et-moi"
    ],
    "shape": "Marquise",
    "goldG": 5.3,
    "widthMm": 1.8,
    "accentCtw": 0.0,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "two marquise centers side by side running along the finger, angled very slightly apart like petals, each in claws with one at each point, on a plain band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Marguerite Marquise Toi et Moi Ring: two marquise centers side by side running along the finger, angled very slightly apart like petals, each in claws with one at each point, on a plain band. Choose your gold purity and a 1–5 ct marquise-cut center diamond.",
    "desc": "The Marguerite Marquise Toi et Moi Ring brings two marquise centers side by side running along the finger, angled very slightly apart like petals, each in claws with one at each point, on a plain band to a distinctive fine-jewelry silhouette. The marquise-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two marquise centers side by side running along the finger, angled very slightly apart like petals, each in claws with one at each point, on a plain band",
    "prompt": "Product studio render brief: Marguerite Marquise Toi et Moi Ring; two marquise centers side by side running along the finger, angled very slightly apart like petals, each in claws with one at each point, on a plain band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show marquise diamond and accurate setting. Not an existing item photo.",
    "render": "with two white diamonds side by side at the top, a marquise-cut 1 carat stone and a slightly smaller stone of a different cut, set in an open bypass, and no other stones"
  },
  {
    "id": "noelle-marquise-sculpted-flower-ring",
    "sku": "ER-040",
    "name": "Noelle Marquise Sculpted Flower Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "marquise",
      "side-stones",
      "vintage"
    ],
    "shape": "Marquise",
    "goldG": 4.7,
    "widthMm": 2.0,
    "accentCtw": 0.2,
    "labor": 350.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "marquise center in slim claws with sculpted flowers and leaves climbing each shoulder, a small round in every flower head, tapering to a slim plain shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Noelle Marquise Sculpted Flower Ring: marquise center in slim claws with sculpted flowers and leaves climbing each shoulder, a small round in every flower head, tapering to a slim plain shank. Choose your gold purity and a 1–5 ct marquise-cut center diamond.",
    "desc": "The Noelle Marquise Sculpted Flower Ring brings marquise center in slim claws with sculpted flowers and leaves climbing each shoulder, a small round in every flower head, tapering to a slim plain shank to a distinctive fine-jewelry silhouette. The marquise-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "marquise center in slim claws with sculpted flowers and leaves climbing each shoulder, a small round in every flower head, tapering to a slim plain shank",
    "prompt": "Product studio render brief: Noelle Marquise Sculpted Flower Ring; marquise center in slim claws with sculpted flowers and leaves climbing each shoulder, a small round in every flower head, tapering to a slim plain shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show marquise diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "odette-marquise-leaf-garland-ring",
    "sku": "ER-041",
    "name": "Odette Marquise Leaf Garland Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "marquise",
      "side-stones",
      "tapered"
    ],
    "shape": "Marquise",
    "goldG": 4.7,
    "widthMm": 2.0,
    "accentCtw": 0.4,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "marquise center in slim claws with small marquise diamonds set at an angle down each shoulder like leaves on a branch, tiny rounds between them, plain below",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Odette Marquise Leaf Garland Ring: marquise center in slim claws with small marquise diamonds set at an angle down each shoulder like leaves on a branch, tiny rounds between them, plain below. Choose your gold purity and a 1–5 ct marquise-cut center diamond.",
    "desc": "The Odette Marquise Leaf Garland Ring brings marquise center in slim claws with small marquise diamonds set at an angle down each shoulder like leaves on a branch, tiny rounds between them, plain below to a distinctive fine-jewelry silhouette. The marquise-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "marquise center in slim claws with small marquise diamonds set at an angle down each shoulder like leaves on a branch, tiny rounds between them, plain below",
    "prompt": "Product studio render brief: Odette Marquise Leaf Garland Ring; marquise center in slim claws with small marquise diamonds set at an angle down each shoulder like leaves on a branch, tiny rounds between them, plain below; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show marquise diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "penelope-princess-cathedral-ring",
    "sku": "ER-042",
    "name": "Penelope Princess Cathedral Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "princess",
      "cathedral",
      "pave"
    ],
    "shape": "Princess",
    "goldG": 5.1,
    "widthMm": 2.0,
    "accentCtw": 0.3,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "princess center in four corner claws with a row of shared-prong rounds along each shoulder, the band rising in a cathedral curve toward the stone",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Penelope Princess Cathedral Ring: princess center in four corner claws with a row of shared-prong rounds along each shoulder, the band rising in a cathedral curve toward the stone. Choose your gold purity and a 1–5 ct princess-cut center diamond.",
    "desc": "The Penelope Princess Cathedral Ring brings princess center in four corner claws with a row of shared-prong rounds along each shoulder, the band rising in a cathedral curve toward the stone to a distinctive fine-jewelry silhouette. The princess-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "princess center in four corner claws with a row of shared-prong rounds along each shoulder, the band rising in a cathedral curve toward the stone",
    "prompt": "Product studio render brief: Penelope Princess Cathedral Ring; princess center in four corner claws with a row of shared-prong rounds along each shoulder, the band rising in a cathedral curve toward the stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show princess diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "rosamund-princess-crossover-cluster-ring",
    "sku": "ER-043",
    "name": "Rosamund Princess Crossover Cluster Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "princess",
      "cluster",
      "twist",
      "pave",
      "side-stones"
    ],
    "shape": "Princess",
    "goldG": 5.5,
    "widthMm": 2.4,
    "accentCtw": 0.5,
    "labor": 460.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "princess center in slim claws with small rounds and marquises gathered round the gallery, each shoulder a bundle of branches winding over each other, one pave and the others leaf-set",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rosamund Princess Crossover Cluster Ring: princess center in slim claws with small rounds and marquises gathered round the gallery, each shoulder a bundle of branches winding over each other, one pave and the others leaf-set. Choose your gold purity and a 1–5 ct princess-cut center diamond.",
    "desc": "The Rosamund Princess Crossover Cluster Ring brings princess center in slim claws with small rounds and marquises gathered round the gallery, each shoulder a bundle of branches winding over each other, one pave and the others leaf-set to a distinctive fine-jewelry silhouette. The princess-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "princess center in slim claws with small rounds and marquises gathered round the gallery, each shoulder a bundle of branches winding over each other, one pave and the others leaf-set",
    "prompt": "Product studio render brief: Rosamund Princess Crossover Cluster Ring; princess center in slim claws with small rounds and marquises gathered round the gallery, each shoulder a bundle of branches winding over each other, one pave and the others leaf-set; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show princess diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "sabine-princess-half-halo-ring",
    "sku": "ER-044",
    "name": "Sabine Princess Half Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "princess",
      "cluster",
      "halo"
    ],
    "shape": "Princess",
    "goldG": 5.7,
    "widthMm": 1.8,
    "accentCtw": 0.35,
    "labor": 480.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "princess center in claws with marquise and round diamonds clustered over its top and sides only, like a half crown of leaves, on a plain polished band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Sabine Princess Half Halo Ring: princess center in claws with marquise and round diamonds clustered over its top and sides only, like a half crown of leaves, on a plain polished band. Choose your gold purity and a 1–5 ct princess-cut center diamond.",
    "desc": "The Sabine Princess Half Halo Ring brings princess center in claws with marquise and round diamonds clustered over its top and sides only, like a half crown of leaves, on a plain polished band to a distinctive fine-jewelry silhouette. The princess-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "princess center in claws with marquise and round diamonds clustered over its top and sides only, like a half crown of leaves, on a plain polished band",
    "prompt": "Product studio render brief: Sabine Princess Half Halo Ring; princess center in claws with marquise and round diamonds clustered over its top and sides only, like a half crown of leaves, on a plain polished band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show princess diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "theodora-asscher-baguette-halo-ring",
    "sku": "ER-045",
    "name": "Theodora Asscher Baguette Halo Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "asscher",
      "halo",
      "baguette",
      "tapered",
      "vintage"
    ],
    "shape": "Asscher",
    "goldG": 5.2,
    "widthMm": 2.2,
    "accentCtw": 0.5,
    "labor": 440.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "asscher center inside a round-diamond halo, with tapered baguettes stepping down each shoulder in a graduated art deco stair",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Theodora Asscher Baguette Halo Ring: asscher center inside a round-diamond halo, with tapered baguettes stepping down each shoulder in a graduated art deco stair. Choose your gold purity and a 1–5 ct asscher-cut center diamond.",
    "desc": "The Theodora Asscher Baguette Halo Ring brings asscher center inside a round-diamond halo, with tapered baguettes stepping down each shoulder in a graduated art deco stair to a distinctive fine-jewelry silhouette. The asscher-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "asscher center inside a round-diamond halo, with tapered baguettes stepping down each shoulder in a graduated art deco stair",
    "prompt": "Product studio render brief: Theodora Asscher Baguette Halo Ring; asscher center inside a round-diamond halo, with tapered baguettes stepping down each shoulder in a graduated art deco stair; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show asscher diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "valentina-asscher-overlapping-cluster-ring",
    "sku": "ER-046",
    "name": "Valentina Asscher Overlapping Cluster Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "asscher",
      "cluster",
      "side-stones"
    ],
    "shape": "Asscher",
    "goldG": 5.3,
    "widthMm": 2.0,
    "accentCtw": 0.6,
    "labor": 430.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "asscher center sitting within a wide cluster of overlapping marquise diamonds arranged like leaves, with a pear on each shoulder and an open gallery beneath",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Valentina Asscher Overlapping Cluster Ring: asscher center sitting within a wide cluster of overlapping marquise diamonds arranged like leaves, with a pear on each shoulder and an open gallery beneath. Choose your gold purity and a 1–5 ct asscher-cut center diamond.",
    "desc": "The Valentina Asscher Overlapping Cluster Ring brings asscher center sitting within a wide cluster of overlapping marquise diamonds arranged like leaves, with a pear on each shoulder and an open gallery beneath to a distinctive fine-jewelry silhouette. The asscher-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "asscher center sitting within a wide cluster of overlapping marquise diamonds arranged like leaves, with a pear on each shoulder and an open gallery beneath",
    "prompt": "Product studio render brief: Valentina Asscher Overlapping Cluster Ring; asscher center sitting within a wide cluster of overlapping marquise diamonds arranged like leaves, with a pear on each shoulder and an open gallery beneath; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show asscher diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "yvette-asscher-three-stone-ring",
    "sku": "ER-047",
    "name": "Yvette Asscher Three-Stone Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "asscher",
      "three-stone",
      "side-stones"
    ],
    "shape": "Asscher",
    "goldG": 5.4,
    "widthMm": 2.2,
    "accentCtw": 0.5,
    "labor": 430.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "three asscher-cut stones in a row, a larger center with a smaller square step-cut on each side, all in corner claws on a plain polished band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Yvette Asscher Three-Stone Ring: three asscher-cut stones in a row, a larger center with a smaller square step-cut on each side, all in corner claws on a plain polished band. Choose your gold purity and a 1–5 ct asscher-cut center diamond.",
    "desc": "The Yvette Asscher Three-Stone Ring brings three asscher-cut stones in a row, a larger center with a smaller square step-cut on each side, all in corner claws on a plain polished band to a distinctive fine-jewelry silhouette. The asscher-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "three asscher-cut stones in a row, a larger center with a smaller square step-cut on each side, all in corner claws on a plain polished band",
    "prompt": "Product studio render brief: Yvette Asscher Three-Stone Ring; three asscher-cut stones in a row, a larger center with a smaller square step-cut on each side, all in corner claws on a plain polished band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show asscher diamond and accurate setting. Not an existing item photo.",
    "render": "with a single asscher-cut 1 carat white diamond center stone flanked by one smaller white diamond on each side (three stones in a row), and about 0.50 ct of small round accent diamonds"
  },
  {
    "id": "amelie-heart-tulip-cathedral-ring",
    "sku": "ER-048",
    "name": "Amelie Heart Tulip Cathedral Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "heart",
      "cathedral",
      "basket",
      "pave",
      "side-stones"
    ],
    "shape": "Heart",
    "goldG": 5.1,
    "widthMm": 2.0,
    "accentCtw": 0.3,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "heart center in pointed claws inside a head shaped like an opening tulip, leaf petals rising from each shoulder set with graduated rounds and a slim wrapped collar below",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Amelie Heart Tulip Cathedral Ring: heart center in pointed claws inside a head shaped like an opening tulip, leaf petals rising from each shoulder set with graduated rounds and a slim wrapped collar below. Choose your gold purity and a 1–5 ct heart-cut center diamond.",
    "desc": "The Amelie Heart Tulip Cathedral Ring brings heart center in pointed claws inside a head shaped like an opening tulip, leaf petals rising from each shoulder set with graduated rounds and a slim wrapped collar below to a distinctive fine-jewelry silhouette. The heart-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "heart center in pointed claws inside a head shaped like an opening tulip, leaf petals rising from each shoulder set with graduated rounds and a slim wrapped collar below",
    "prompt": "Product studio render brief: Amelie Heart Tulip Cathedral Ring; heart center in pointed claws inside a head shaped like an opening tulip, leaf petals rising from each shoulder set with graduated rounds and a slim wrapped collar below; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show heart diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "blanche-heart-laurel-shoulders-ring",
    "sku": "ER-049",
    "name": "Blanche Heart Laurel Shoulders Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "heart",
      "side-stones",
      "vintage"
    ],
    "shape": "Heart",
    "goldG": 4.7,
    "widthMm": 1.8,
    "accentCtw": 0.15,
    "labor": 350.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "heart center in slim claws with sculpted laurel leaves lining the top of each shoulder, small rounds set between the leaves, the back half of the band slim and plain",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Blanche Heart Laurel Shoulders Ring: heart center in slim claws with sculpted laurel leaves lining the top of each shoulder, small rounds set between the leaves, the back half of the band slim and plain. Choose your gold purity and a 1–5 ct heart-cut center diamond.",
    "desc": "The Blanche Heart Laurel Shoulders Ring brings heart center in slim claws with sculpted laurel leaves lining the top of each shoulder, small rounds set between the leaves, the back half of the band slim and plain to a distinctive fine-jewelry silhouette. The heart-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "heart center in slim claws with sculpted laurel leaves lining the top of each shoulder, small rounds set between the leaves, the back half of the band slim and plain",
    "prompt": "Product studio render brief: Blanche Heart Laurel Shoulders Ring; heart center in slim claws with sculpted laurel leaves lining the top of each shoulder, small rounds set between the leaves, the back half of the band slim and plain; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show heart diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "clementine-heart-filigree-milgrain-ring",
    "sku": "ER-050",
    "name": "Clementine Heart Filigree Milgrain Ring",
    "cat": "engagement",
    "type": "ring",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "heart",
      "vintage",
      "milgrain",
      "pave",
      "side-stones"
    ],
    "shape": "Heart",
    "goldG": 4.9,
    "widthMm": 2.4,
    "accentCtw": 0.3,
    "labor": 390.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      1,
      2,
      3,
      4,
      5
    ],
    "setting": "heart center in a milgrain-edged head with leaf-shaped side settings holding a round each, graduated rounds between beaded rails on the shoulders and pierced scrollwork along the sides",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Clementine Heart Filigree Milgrain Ring: heart center in a milgrain-edged head with leaf-shaped side settings holding a round each, graduated rounds between beaded rails on the shoulders and pierced scrollwork along the sides. Choose your gold purity and a 1–5 ct heart-cut center diamond.",
    "desc": "The Clementine Heart Filigree Milgrain Ring brings heart center in a milgrain-edged head with leaf-shaped side settings holding a round each, graduated rounds between beaded rails on the shoulders and pierced scrollwork along the sides to a distinctive fine-jewelry silhouette. The heart-cut center stone is offered in 1, 2, 3, 4 and 5 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, ring fit and metal color are confirmed through a personal quote. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "heart center in a milgrain-edged head with leaf-shaped side settings holding a round each, graduated rounds between beaded rails on the shoulders and pierced scrollwork along the sides",
    "prompt": "Product studio render brief: Clementine Heart Filigree Milgrain Ring; heart center in a milgrain-edged head with leaf-shaped side settings holding a round each, graduated rounds between beaded rails on the shoulders and pierced scrollwork along the sides; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show heart diamond and accurate setting. Not an existing item photo.",
    "render": None
  },
  {
    "id": "dorothea-nested-kiss-band",
    "sku": "WB-021",
    "name": "Dorothea Nested Kiss Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "curved",
      "stacking"
    ],
    "shape": None,
    "goldG": 3.5,
    "widthMm": 2.0,
    "accentCtw": 0.4,
    "labor": 284.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a marquise and a pear meet point to point in the dip of a curved band, with graduated round accents trailing up both shoulders",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Dorothea Nested Kiss Band: a marquise and a pear meet point to point in the dip of a curved band, with graduated round accents trailing up both shoulders, accented with approximately 0.40 total carats of diamonds.",
    "desc": "The Dorothea Nested Kiss Band features a marquise and a pear meet point to point in the dip of a curved band, with graduated round accents trailing up both shoulders. A reference design with approximately 0.40 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a marquise and a pear meet point to point in the dip of a curved band, with graduated round accents trailing up both shoulders",
    "prompt": "Product studio render brief: Dorothea Nested Kiss Band; a marquise and a pear meet point to point in the dip of a curved band, with graduated round accents trailing up both shoulders; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.40 ct of round-cut colourless white diamonds"
  },
  {
    "id": "esme-oval-five-stone-band",
    "sku": "WB-022",
    "name": "Esme Oval Five-Stone Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "five-stone"
    ],
    "shape": "Oval",
    "goldG": 4.0,
    "widthMm": 2.5,
    "accentCtw": 1.25,
    "labor": 305.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "five oval diamonds stand north-south across the top in shared prongs, taller than the slim shank that tapers away behind them",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Esme Oval Five-Stone Band: five oval diamonds stand north-south across the top in shared prongs, taller than the slim shank that tapers away behind them, accented with approximately 1.25 total carats of diamonds.",
    "desc": "The Esme Oval Five-Stone Band features five oval diamonds stand north-south across the top in shared prongs, taller than the slim shank that tapers away behind them. A reference design with approximately 1.25 total carats of oval diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "five oval diamonds stand north-south across the top in shared prongs, taller than the slim shank that tapers away behind them",
    "prompt": "Product studio render brief: Esme Oval Five-Stone Band; five oval diamonds stand north-south across the top in shared prongs, taller than the slim shank that tapers away behind them; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.25 ct of oval-cut colourless white diamonds, every stone a OVAL cut, none round"
  },
  {
    "id": "fleur-alternating-eternity-band",
    "sku": "WB-023",
    "name": "Fleur Alternating Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "eternity",
      "east-west"
    ],
    "shape": None,
    "goldG": 4.9,
    "widthMm": 3.5,
    "accentCtw": 1.8,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald cuts and ovals alternate on their sides around the full circle, butted together in shared prongs so the face is nearly all diamond",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Fleur Alternating Eternity Band: emerald cuts and ovals alternate on their sides around the full circle, butted together in shared prongs so the face is nearly all diamond, accented with approximately 1.80 total carats of diamonds.",
    "desc": "The Fleur Alternating Eternity Band features emerald cuts and ovals alternate on their sides around the full circle, butted together in shared prongs so the face is nearly all diamond. A reference design with approximately 1.80 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "emerald cuts and ovals alternate on their sides around the full circle, butted together in shared prongs so the face is nearly all diamond",
    "prompt": "Product studio render brief: Fleur Alternating Eternity Band; emerald cuts and ovals alternate on their sides around the full circle, butted together in shared prongs so the face is nearly all diamond; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.80 ct of round-cut colourless white diamonds"
  },
  {
    "id": "greta-ridged-pave-band",
    "sku": "WB-024",
    "name": "Greta Ridged Pave Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "dome",
      "double-row",
      "pave",
      "half-eternity"
    ],
    "shape": "Round",
    "goldG": 6.0,
    "widthMm": 3.5,
    "accentCtw": 0.3,
    "labor": 248.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two micropave rows sit on the slopes either side of a polished center ridge on a gently domed half-eternity band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Greta Ridged Pave Band: two micropave rows sit on the slopes either side of a polished center ridge on a gently domed half-eternity band, accented with approximately 0.30 total carats of diamonds.",
    "desc": "The Greta Ridged Pave Band features two micropave rows sit on the slopes either side of a polished center ridge on a gently domed half-eternity band. A reference design with approximately 0.30 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two micropave rows sit on the slopes either side of a polished center ridge on a gently domed half-eternity band",
    "prompt": "Product studio render brief: Greta Ridged Pave Band; two micropave rows sit on the slopes either side of a polished center ridge on a gently domed half-eternity band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.30 ct of round-cut colourless white diamonds"
  },
  {
    "id": "harriet-marquise-garland-dome-band",
    "sku": "WB-025",
    "name": "Harriet Marquise Garland Dome Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "dome",
      "floral"
    ],
    "shape": "Marquise",
    "goldG": 7.0,
    "widthMm": 5.0,
    "accentCtw": 0.75,
    "labor": 305.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "six marquise diamonds lie in a shallow V across a broad domed band with small rounds filling the gaps, all set flush into the curve",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Harriet Marquise Garland Dome Band: six marquise diamonds lie in a shallow V across a broad domed band with small rounds filling the gaps, all set flush into the curve, accented with approximately 0.75 total carats of diamonds.",
    "desc": "The Harriet Marquise Garland Dome Band features six marquise diamonds lie in a shallow V across a broad domed band with small rounds filling the gaps, all set flush into the curve. A reference design with approximately 0.75 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "six marquise diamonds lie in a shallow V across a broad domed band with small rounds filling the gaps, all set flush into the curve",
    "prompt": "Product studio render brief: Harriet Marquise Garland Dome Band; six marquise diamonds lie in a shallow V across a broad domed band with small rounds filling the gaps, all set flush into the curve; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.75 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "ines-pear-drop-contour-band",
    "sku": "WB-026",
    "name": "Ines Pear Drop Contour Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "curved",
      "stacking"
    ],
    "shape": "Pear",
    "goldG": 3.3,
    "widthMm": 1.8,
    "accentCtw": 0.35,
    "labor": 281.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a pear points downward into the low point of a curved band, flanked by three graduated rounds on each shoulder",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ines Pear Drop Contour Band: a pear points downward into the low point of a curved band, flanked by three graduated rounds on each shoulder, accented with approximately 0.35 total carats of diamonds.",
    "desc": "The Ines Pear Drop Contour Band features a pear points downward into the low point of a curved band, flanked by three graduated rounds on each shoulder. A reference design with approximately 0.35 total carats of pear diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a pear points downward into the low point of a curved band, flanked by three graduated rounds on each shoulder",
    "prompt": "Product studio render brief: Ines Pear Drop Contour Band; a pear points downward into the low point of a curved band, flanked by three graduated rounds on each shoulder; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.35 ct of pear-cut colourless white diamonds, every stone a PEAR cut, none round"
  },
  {
    "id": "lavinia-marquise-milgrain-station-band",
    "sku": "WB-027",
    "name": "Lavinia Marquise Milgrain Station Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "milgrain",
      "bezel",
      "half-eternity",
      "stacking"
    ],
    "shape": "Marquise",
    "goldG": 4.0,
    "widthMm": 2.5,
    "accentCtw": 0.4,
    "labor": 284.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "marquise and round diamonds alternate in individual milgrain-edged bezels that scallop the top edge into pointed ovals and circles",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Lavinia Marquise Milgrain Station Band: marquise and round diamonds alternate in individual milgrain-edged bezels that scallop the top edge into pointed ovals and circles, accented with approximately 0.40 total carats of diamonds.",
    "desc": "The Lavinia Marquise Milgrain Station Band features marquise and round diamonds alternate in individual milgrain-edged bezels that scallop the top edge into pointed ovals and circles. A reference design with approximately 0.40 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "marquise and round diamonds alternate in individual milgrain-edged bezels that scallop the top edge into pointed ovals and circles",
    "prompt": "Product studio render brief: Lavinia Marquise Milgrain Station Band; marquise and round diamonds alternate in individual milgrain-edged bezels that scallop the top edge into pointed ovals and circles; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.40 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "mirabel-emerald-eternity-band",
    "sku": "WB-028",
    "name": "Mirabel Emerald Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "eternity"
    ],
    "shape": "Emerald",
    "goldG": 4.5,
    "widthMm": 3.0,
    "accentCtw": 2.0,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald cuts stand tall north-south around the whole band on corner-shared prongs above an open gallery, giving long flashes rather than sparkle",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Mirabel Emerald Eternity Band: emerald cuts stand tall north-south around the whole band on corner-shared prongs above an open gallery, giving long flashes rather than sparkle, accented with approximately 2.00 total carats of diamonds.",
    "desc": "The Mirabel Emerald Eternity Band features emerald cuts stand tall north-south around the whole band on corner-shared prongs above an open gallery, giving long flashes rather than sparkle. A reference design with approximately 2.00 total carats of emerald diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "emerald cuts stand tall north-south around the whole band on corner-shared prongs above an open gallery, giving long flashes rather than sparkle",
    "prompt": "Product studio render brief: Mirabel Emerald Eternity Band; emerald cuts stand tall north-south around the whole band on corner-shared prongs above an open gallery, giving long flashes rather than sparkle; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 2.00 ct of emerald-cut colourless white diamonds, every stone a EMERALD cut, none round"
  },
  {
    "id": "nadia-emerald-east-west-eternity-band",
    "sku": "WB-029",
    "name": "Nadia Emerald East-West Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "eternity",
      "east-west"
    ],
    "shape": "Emerald",
    "goldG": 4.3,
    "widthMm": 2.8,
    "accentCtw": 1.5,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald cuts lie on their sides end to end around the full circle, squared edges flush so the band reads as one continuous step-cut bar",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Nadia Emerald East-West Eternity Band: emerald cuts lie on their sides end to end around the full circle, squared edges flush so the band reads as one continuous step-cut bar, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Nadia Emerald East-West Eternity Band features emerald cuts lie on their sides end to end around the full circle, squared edges flush so the band reads as one continuous step-cut bar. A reference design with approximately 1.50 total carats of emerald diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "emerald cuts lie on their sides end to end around the full circle, squared edges flush so the band reads as one continuous step-cut bar",
    "prompt": "Product studio render brief: Nadia Emerald East-West Eternity Band; emerald cuts lie on their sides end to end around the full circle, squared edges flush so the band reads as one continuous step-cut bar; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of emerald-cut colourless white diamonds, every stone a EMERALD cut, none round"
  },
  {
    "id": "octavia-emerald-seven-stone-band",
    "sku": "WB-030",
    "name": "Octavia Emerald Seven-Stone Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "half-eternity",
      "east-west",
      "seven-stone"
    ],
    "shape": "Emerald",
    "goldG": 4.5,
    "widthMm": 3.0,
    "accentCtw": 1.0,
    "labor": 320.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "seven east-west emerald cuts sit low and flat across the top in shared prongs, leaving a level top line and a plain rounded back",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Octavia Emerald Seven-Stone Band: seven east-west emerald cuts sit low and flat across the top in shared prongs, leaving a level top line and a plain rounded back, accented with approximately 1.00 total carats of diamonds.",
    "desc": "The Octavia Emerald Seven-Stone Band features seven east-west emerald cuts sit low and flat across the top in shared prongs, leaving a level top line and a plain rounded back. A reference design with approximately 1.00 total carats of emerald diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "seven east-west emerald cuts sit low and flat across the top in shared prongs, leaving a level top line and a plain rounded back",
    "prompt": "Product studio render brief: Octavia Emerald Seven-Stone Band; seven east-west emerald cuts sit low and flat across the top in shared prongs, leaving a level top line and a plain rounded back; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.00 ct of emerald-cut colourless white diamonds, every stone a EMERALD cut, none round"
  },
  {
    "id": "primrose-pear-sideways-wave-band",
    "sku": "WB-031",
    "name": "Primrose Pear Sideways Wave Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "east-west",
      "stacking"
    ],
    "shape": "Pear",
    "goldG": 3.3,
    "widthMm": 1.8,
    "accentCtw": 0.4,
    "labor": 284.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "four pears lie sideways tip to tip in alternating directions across the top of a thin band, reading as a soft wave",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Primrose Pear Sideways Wave Band: four pears lie sideways tip to tip in alternating directions across the top of a thin band, reading as a soft wave, accented with approximately 0.40 total carats of diamonds.",
    "desc": "The Primrose Pear Sideways Wave Band features four pears lie sideways tip to tip in alternating directions across the top of a thin band, reading as a soft wave. A reference design with approximately 0.40 total carats of pear diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "four pears lie sideways tip to tip in alternating directions across the top of a thin band, reading as a soft wave",
    "prompt": "Product studio render brief: Primrose Pear Sideways Wave Band; four pears lie sideways tip to tip in alternating directions across the top of a thin band, reading as a soft wave; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.40 ct of pear-cut colourless white diamonds, every stone a PEAR cut, none round"
  },
  {
    "id": "romilly-marquise-diagonal-eternity-band",
    "sku": "WB-032",
    "name": "Romilly Marquise Diagonal Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "eternity",
      "double-row"
    ],
    "shape": "Marquise",
    "goldG": 6.4,
    "widthMm": 4.5,
    "accentCtw": 1.5,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "marquise diamonds set on the diagonal in two staggered rows around the full circle, with small rounds tucked into every gap",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Romilly Marquise Diagonal Eternity Band: marquise diamonds set on the diagonal in two staggered rows around the full circle, with small rounds tucked into every gap, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Romilly Marquise Diagonal Eternity Band features marquise diamonds set on the diagonal in two staggered rows around the full circle, with small rounds tucked into every gap. A reference design with approximately 1.50 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "marquise diamonds set on the diagonal in two staggered rows around the full circle, with small rounds tucked into every gap",
    "prompt": "Product studio render brief: Romilly Marquise Diagonal Eternity Band; marquise diamonds set on the diagonal in two staggered rows around the full circle, with small rounds tucked into every gap; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "sylvie-triple-row-pave-band",
    "sku": "WB-033",
    "name": "Sylvie Triple-Row Pave Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "dome",
      "pave",
      "eternity"
    ],
    "shape": "Round",
    "goldG": 6.0,
    "widthMm": 4.0,
    "accentCtw": 0.75,
    "labor": 315.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "three pave rows wrap a fully rounded dome edge to edge around the entire band, with no flat face and no sharp edges",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Sylvie Triple-Row Pave Band: three pave rows wrap a fully rounded dome edge to edge around the entire band, with no flat face and no sharp edges, accented with approximately 0.75 total carats of diamonds.",
    "desc": "The Sylvie Triple-Row Pave Band features three pave rows wrap a fully rounded dome edge to edge around the entire band, with no flat face and no sharp edges. A reference design with approximately 0.75 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "three pave rows wrap a fully rounded dome edge to edge around the entire band, with no flat face and no sharp edges",
    "prompt": "Product studio render brief: Sylvie Triple-Row Pave Band; three pave rows wrap a fully rounded dome edge to edge around the entire band, with no flat face and no sharp edges; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.75 ct of round-cut colourless white diamonds"
  },
  {
    "id": "tamsin-cushion-channel-band",
    "sku": "WB-034",
    "name": "Tamsin Cushion Channel Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cushion",
      "channel",
      "half-eternity"
    ],
    "shape": "Cushion",
    "goldG": 4.5,
    "widthMm": 3.0,
    "accentCtw": 0.55,
    "labor": 263.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "cushion cuts sit touching in a channel between two flat rails across the top, giving a squared profile with no prongs",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Tamsin Cushion Channel Band: cushion cuts sit touching in a channel between two flat rails across the top, giving a squared profile with no prongs, accented with approximately 0.55 total carats of diamonds.",
    "desc": "The Tamsin Cushion Channel Band features cushion cuts sit touching in a channel between two flat rails across the top, giving a squared profile with no prongs. A reference design with approximately 0.55 total carats of cushion diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "cushion cuts sit touching in a channel between two flat rails across the top, giving a squared profile with no prongs",
    "prompt": "Product studio render brief: Tamsin Cushion Channel Band; cushion cuts sit touching in a channel between two flat rails across the top, giving a squared profile with no prongs; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.55 ct of cushion-cut colourless white diamonds, every stone a CUSHION cut, none round"
  },
  {
    "id": "vera-open-enhancer-band",
    "sku": "WB-035",
    "name": "Vera Open Enhancer Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "open",
      "stacking"
    ],
    "shape": "Round",
    "goldG": 3.3,
    "widthMm": 1.8,
    "accentCtw": 0.3,
    "labor": 248.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a plain rounded wire band left open at the front, with one four-prong round diamond at each end framing a solitaire between them",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Vera Open Enhancer Band: a plain rounded wire band left open at the front, with one four-prong round diamond at each end framing a solitaire between them, accented with approximately 0.30 total carats of diamonds.",
    "desc": "The Vera Open Enhancer Band features a plain rounded wire band left open at the front, with one four-prong round diamond at each end framing a solitaire between them. A reference design with approximately 0.30 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a plain rounded wire band left open at the front, with one four-prong round diamond at each end framing a solitaire between them",
    "prompt": "Product studio render brief: Vera Open Enhancer Band; a plain rounded wire band left open at the front, with one four-prong round diamond at each end framing a solitaire between them; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.30 ct of round-cut colourless white diamonds"
  },
  {
    "id": "winifred-oval-eternity-band",
    "sku": "WB-036",
    "name": "Winifred Oval Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "eternity"
    ],
    "shape": "Oval",
    "goldG": 4.9,
    "widthMm": 3.5,
    "accentCtw": 2.0,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "ovals stand on end around the whole band in shared prongs, taller than the band is wide so the profile is almost all stone",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Winifred Oval Eternity Band: ovals stand on end around the whole band in shared prongs, taller than the band is wide so the profile is almost all stone, accented with approximately 2.00 total carats of diamonds.",
    "desc": "The Winifred Oval Eternity Band features ovals stand on end around the whole band in shared prongs, taller than the band is wide so the profile is almost all stone. A reference design with approximately 2.00 total carats of oval diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "ovals stand on end around the whole band in shared prongs, taller than the band is wide so the profile is almost all stone",
    "prompt": "Product studio render brief: Winifred Oval Eternity Band; ovals stand on end around the whole band in shared prongs, taller than the band is wide so the profile is almost all stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 2.00 ct of oval-cut colourless white diamonds, every stone a OVAL cut, none round"
  },
  {
    "id": "zara-heart-cushion-eternity-band",
    "sku": "WB-037",
    "name": "Zara Heart Cushion Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "heart",
      "eternity"
    ],
    "shape": "Heart",
    "goldG": 4.9,
    "widthMm": 3.5,
    "accentCtw": 1.5,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "heart-shaped diamonds set point down around the band with a smaller cushion tucked between each pair, all on slim shared prongs",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Zara Heart Cushion Eternity Band: heart-shaped diamonds set point down around the band with a smaller cushion tucked between each pair, all on slim shared prongs, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Zara Heart Cushion Eternity Band features heart-shaped diamonds set point down around the band with a smaller cushion tucked between each pair, all on slim shared prongs. A reference design with approximately 1.50 total carats of heart diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "heart-shaped diamonds set point down around the band with a smaller cushion tucked between each pair, all on slim shared prongs",
    "prompt": "Product studio render brief: Zara Heart Cushion Eternity Band; heart-shaped diamonds set point down around the band with a smaller cushion tucked between each pair, all on slim shared prongs; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of heart-cut colourless white diamonds, every stone a HEART cut, none round"
  },
  {
    "id": "alouette-cushion-bezel-eternity-band",
    "sku": "WB-038",
    "name": "Alouette Cushion Bezel Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cushion",
      "bezel",
      "eternity",
      "east-west"
    ],
    "shape": "Cushion",
    "goldG": 5.4,
    "widthMm": 4.0,
    "accentCtw": 1.6,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "wide cushions and east-west marquises alternate in heavy individual bezels around the full circle, the marquise rims breaking the edge into points",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Alouette Cushion Bezel Eternity Band: wide cushions and east-west marquises alternate in heavy individual bezels around the full circle, the marquise rims breaking the edge into points, accented with approximately 1.60 total carats of diamonds.",
    "desc": "The Alouette Cushion Bezel Eternity Band features wide cushions and east-west marquises alternate in heavy individual bezels around the full circle, the marquise rims breaking the edge into points. A reference design with approximately 1.60 total carats of cushion diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "wide cushions and east-west marquises alternate in heavy individual bezels around the full circle, the marquise rims breaking the edge into points",
    "prompt": "Product studio render brief: Alouette Cushion Bezel Eternity Band; wide cushions and east-west marquises alternate in heavy individual bezels around the full circle, the marquise rims breaking the edge into points; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.60 ct of cushion-cut colourless white diamonds, every stone a CUSHION cut, none round"
  },
  {
    "id": "bijou-asymmetric-chevron-band",
    "sku": "WB-039",
    "name": "Bijou Asymmetric Chevron Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "chevron",
      "baguette",
      "curved",
      "stacking"
    ],
    "shape": None,
    "goldG": 3.5,
    "widthMm": 2.0,
    "accentCtw": 0.35,
    "labor": 281.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a sharp V band with bead-set rounds down one arm and baguettes laid along the other, tapering to a plain wire behind",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Bijou Asymmetric Chevron Band: a sharp V band with bead-set rounds down one arm and baguettes laid along the other, tapering to a plain wire behind, accented with approximately 0.35 total carats of diamonds.",
    "desc": "The Bijou Asymmetric Chevron Band features a sharp V band with bead-set rounds down one arm and baguettes laid along the other, tapering to a plain wire behind. A reference design with approximately 0.35 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a sharp V band with bead-set rounds down one arm and baguettes laid along the other, tapering to a plain wire behind",
    "prompt": "Product studio render brief: Bijou Asymmetric Chevron Band; a sharp V band with bead-set rounds down one arm and baguettes laid along the other, tapering to a plain wire behind; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.35 ct of round-cut colourless white diamonds"
  },
  {
    "id": "chantal-pave-baguette-band",
    "sku": "WB-040",
    "name": "Chantal Pave Baguette Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "double-row",
      "baguette",
      "channel",
      "pave",
      "half-eternity"
    ],
    "shape": None,
    "goldG": 6.4,
    "widthMm": 4.5,
    "accentCtw": 0.6,
    "labor": 296.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a pave row of rounds along the upper edge stacked above a channel of end-to-end baguettes, divided by a fine rail",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Chantal Pave Baguette Band: a pave row of rounds along the upper edge stacked above a channel of end-to-end baguettes, divided by a fine rail, accented with approximately 0.60 total carats of diamonds.",
    "desc": "The Chantal Pave Baguette Band features a pave row of rounds along the upper edge stacked above a channel of end-to-end baguettes, divided by a fine rail. A reference design with approximately 0.60 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a pave row of rounds along the upper edge stacked above a channel of end-to-end baguettes, divided by a fine rail",
    "prompt": "Product studio render brief: Chantal Pave Baguette Band; a pave row of rounds along the upper edge stacked above a channel of end-to-end baguettes, divided by a fine rail; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.60 ct of round-cut colourless white diamonds"
  },
  {
    "id": "estelle-asscher-bezel-bar-band",
    "sku": "WB-041",
    "name": "Estelle Asscher Bezel Bar Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "asscher",
      "bezel",
      "half-eternity"
    ],
    "shape": "Asscher",
    "goldG": 4.5,
    "widthMm": 3.0,
    "accentCtw": 0.7,
    "labor": 302.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "asscher cuts sit corner to corner in flush square bezels forming a straight flat-topped bar, narrowing to a plain round shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Estelle Asscher Bezel Bar Band: asscher cuts sit corner to corner in flush square bezels forming a straight flat-topped bar, narrowing to a plain round shank, accented with approximately 0.70 total carats of diamonds.",
    "desc": "The Estelle Asscher Bezel Bar Band features asscher cuts sit corner to corner in flush square bezels forming a straight flat-topped bar, narrowing to a plain round shank. A reference design with approximately 0.70 total carats of asscher diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "asscher cuts sit corner to corner in flush square bezels forming a straight flat-topped bar, narrowing to a plain round shank",
    "prompt": "Product studio render brief: Estelle Asscher Bezel Bar Band; asscher cuts sit corner to corner in flush square bezels forming a straight flat-topped bar, narrowing to a plain round shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.70 ct of asscher-cut colourless white diamonds, every stone a ASSCHER cut, none round"
  },
  {
    "id": "fontaine-cushion-eternity-band",
    "sku": "WB-042",
    "name": "Fontaine Cushion Eternity Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cushion",
      "eternity"
    ],
    "shape": "Cushion",
    "goldG": 4.9,
    "widthMm": 3.5,
    "accentCtw": 2.0,
    "labor": 380.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "deep softly squared cushions run shoulder to shoulder around the entire band on corner-shared prongs, giving a chunky rounded outline",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Fontaine Cushion Eternity Band: deep softly squared cushions run shoulder to shoulder around the entire band on corner-shared prongs, giving a chunky rounded outline, accented with approximately 2.00 total carats of diamonds.",
    "desc": "The Fontaine Cushion Eternity Band features deep softly squared cushions run shoulder to shoulder around the entire band on corner-shared prongs, giving a chunky rounded outline. A reference design with approximately 2.00 total carats of cushion diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "deep softly squared cushions run shoulder to shoulder around the entire band on corner-shared prongs, giving a chunky rounded outline",
    "prompt": "Product studio render brief: Fontaine Cushion Eternity Band; deep softly squared cushions run shoulder to shoulder around the entire band on corner-shared prongs, giving a chunky rounded outline; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 2.00 ct of cushion-cut colourless white diamonds, every stone a CUSHION cut, none round"
  },
  {
    "id": "isolde-plain-contour-band",
    "sku": "WB-043",
    "name": "Isolde Plain Contour Band",
    "cat": "wedding",
    "type": "band",
    "cls": "gold",
    "tags": [
      "plain",
      "curved",
      "stacking"
    ],
    "shape": None,
    "goldG": 3.5,
    "widthMm": 2.0,
    "accentCtw": 0.0,
    "labor": 180.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a stoneless polished band that dips into a shallow chevron at the front, widening across the dip and tapering to a rounded shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Isolde Plain Contour Band: a stoneless polished band that dips into a shallow chevron at the front, widening across the dip and tapering to a rounded shank, designed as a versatile solid-gold essential.",
    "desc": "The Isolde Plain Contour Band is defined by a stoneless polished band that dips into a shallow chevron at the front, widening across the dip and tapering to a rounded shank. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a stoneless polished band that dips into a shallow chevron at the front, widening across the dip and tapering to a rounded shank",
    "prompt": "Product studio render brief: Isolde Plain Contour Band; a stoneless polished band that dips into a shallow chevron at the front, widening across the dip and tapering to a rounded shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "atlas-carved-scale-band",
    "sku": "WB-044",
    "name": "Atlas Carved Scale Band",
    "cat": "wedding",
    "type": "band",
    "cls": "gold",
    "tags": [
      "plain",
      "mens"
    ],
    "shape": None,
    "goldG": 8.3,
    "widthMm": 7.0,
    "accentCtw": 0.0,
    "labor": 255.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a wide flat band with a carved scale pattern recessed down the center between stepped polished rails along both edges",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Atlas Carved Scale Band: a wide flat band with a carved scale pattern recessed down the center between stepped polished rails along both edges, designed as a versatile solid-gold essential.",
    "desc": "The Atlas Carved Scale Band is defined by a wide flat band with a carved scale pattern recessed down the center between stepped polished rails along both edges. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide flat band with a carved scale pattern recessed down the center between stepped polished rails along both edges",
    "prompt": "Product studio render brief: Atlas Carved Scale Band; a wide flat band with a carved scale pattern recessed down the center between stepped polished rails along both edges; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "baron-fluted-dome-band",
    "sku": "WB-045",
    "name": "Baron Fluted Dome Band",
    "cat": "wedding",
    "type": "band",
    "cls": "gold",
    "tags": [
      "plain",
      "coin-edge",
      "dome",
      "mens"
    ],
    "shape": None,
    "goldG": 7.9,
    "widthMm": 6.0,
    "accentCtw": 0.0,
    "labor": 280.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "evenly spaced vertical grooves cut across the outer face of a wide low dome, so the surface catches light in short segments like a coin edge",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Baron Fluted Dome Band: evenly spaced vertical grooves cut across the outer face of a wide low dome, so the surface catches light in short segments like a coin edge, designed as a versatile solid-gold essential.",
    "desc": "The Baron Fluted Dome Band is defined by evenly spaced vertical grooves cut across the outer face of a wide low dome, so the surface catches light in short segments like a coin edge. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "evenly spaced vertical grooves cut across the outer face of a wide low dome, so the surface catches light in short segments like a coin edge",
    "prompt": "Product studio render brief: Baron Fluted Dome Band; evenly spaced vertical grooves cut across the outer face of a wide low dome, so the surface catches light in short segments like a coin edge; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "cobalt-double-chevron-band",
    "sku": "WB-046",
    "name": "Cobalt Double Chevron Band",
    "cat": "wedding",
    "type": "band",
    "cls": "gold",
    "tags": [
      "plain",
      "mens",
      "chevron"
    ],
    "shape": None,
    "goldG": 7.8,
    "widthMm": 6.5,
    "accentCtw": 0.0,
    "labor": 247.5,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "two rows of carved chevrons circle the band either side of a raised center rail, recessed between stepped polished rims",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Cobalt Double Chevron Band: two rows of carved chevrons circle the band either side of a raised center rail, recessed between stepped polished rims, designed as a versatile solid-gold essential.",
    "desc": "The Cobalt Double Chevron Band is defined by two rows of carved chevrons circle the band either side of a raised center rail, recessed between stepped polished rims. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two rows of carved chevrons circle the band either side of a raised center rail, recessed between stepped polished rims",
    "prompt": "Product studio render brief: Cobalt Double Chevron Band; two rows of carved chevrons circle the band either side of a raised center rail, recessed between stepped polished rims; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "jolie-beaded-stack-band",
    "sku": "WB-047",
    "name": "Jolie Beaded Stack Band",
    "cat": "wedding",
    "type": "band",
    "cls": "gold",
    "tags": [
      "plain",
      "stacking"
    ],
    "shape": None,
    "goldG": 3.5,
    "widthMm": 2.0,
    "accentCtw": 0.0,
    "labor": 180.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a thin band made of a continuous row of fully rounded polished metal beads, bumpy outside and smooth against the finger",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Jolie Beaded Stack Band: a thin band made of a continuous row of fully rounded polished metal beads, bumpy outside and smooth against the finger, designed as a versatile solid-gold essential.",
    "desc": "The Jolie Beaded Stack Band is defined by a thin band made of a continuous row of fully rounded polished metal beads, bumpy outside and smooth against the finger. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a thin band made of a continuous row of fully rounded polished metal beads, bumpy outside and smooth against the finger",
    "prompt": "Product studio render brief: Jolie Beaded Stack Band; a thin band made of a continuous row of fully rounded polished metal beads, bumpy outside and smooth against the finger; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "everett-octagon-station-band",
    "sku": "WB-048",
    "name": "Everett Octagon Station Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "mens",
      "bezel"
    ],
    "shape": "Round",
    "goldG": 7.8,
    "widthMm": 6.5,
    "accentCtw": 0.3,
    "labor": 278.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "six rounds spaced around a wide flat band, each four-prong set inside a raised octagonal plate with long runs of polished metal between",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Everett Octagon Station Band: six rounds spaced around a wide flat band, each four-prong set inside a raised octagonal plate with long runs of polished metal between, accented with approximately 0.30 total carats of diamonds.",
    "desc": "The Everett Octagon Station Band features six rounds spaced around a wide flat band, each four-prong set inside a raised octagonal plate with long runs of polished metal between. A reference design with approximately 0.30 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "six rounds spaced around a wide flat band, each four-prong set inside a raised octagonal plate with long runs of polished metal between",
    "prompt": "Product studio render brief: Everett Octagon Station Band; six rounds spaced around a wide flat band, each four-prong set inside a raised octagonal plate with long runs of polished metal between; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.30 ct of round-cut colourless white diamonds"
  },
  {
    "id": "forge-grooved-slot-band",
    "sku": "WB-049",
    "name": "Forge Grooved Slot Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "mens",
      "inlay",
      "channel"
    ],
    "shape": "Round",
    "goldG": 8.3,
    "widthMm": 7.0,
    "accentCtw": 0.05,
    "labor": 233.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "three small rounds set in one short vertical slot on a wide flat band, with a deep groove circling just below them",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Forge Grooved Slot Band: three small rounds set in one short vertical slot on a wide flat band, with a deep groove circling just below them, accented with approximately 0.05 total carats of diamonds.",
    "desc": "The Forge Grooved Slot Band features three small rounds set in one short vertical slot on a wide flat band, with a deep groove circling just below them. A reference design with approximately 0.05 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "three small rounds set in one short vertical slot on a wide flat band, with a deep groove circling just below them",
    "prompt": "Product studio render brief: Forge Grooved Slot Band; three small rounds set in one short vertical slot on a wide flat band, with a deep groove circling just below them; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.05 ct of round-cut colourless white diamonds"
  },
  {
    "id": "granite-beveled-channel-band",
    "sku": "WB-050",
    "name": "Granite Beveled Channel Band",
    "cat": "wedding",
    "type": "band",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "mens",
      "channel"
    ],
    "shape": "Round",
    "goldG": 7.3,
    "widthMm": 6.0,
    "accentCtw": 0.4,
    "labor": 254.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "eight rounds sunk flush into a narrow channel across the flat center of a wide band whose edges are beveled back to a bright polish",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Granite Beveled Channel Band: eight rounds sunk flush into a narrow channel across the flat center of a wide band whose edges are beveled back to a bright polish, accented with approximately 0.40 total carats of diamonds.",
    "desc": "The Granite Beveled Channel Band features eight rounds sunk flush into a narrow channel across the flat center of a wide band whose edges are beveled back to a bright polish. A reference design with approximately 0.40 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "eight rounds sunk flush into a narrow channel across the flat center of a wide band whose edges are beveled back to a bright polish",
    "prompt": "Product studio render brief: Granite Beveled Channel Band; eight rounds sunk flush into a narrow channel across the flat center of a wide band whose edges are beveled back to a bright polish; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.40 ct of round-cut colourless white diamonds"
  },
  {
    "id": "lune-bar-pave-ring",
    "sku": "RG-021",
    "name": "Lune Bar Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pave",
      "wide",
      "statement"
    ],
    "shape": None,
    "goldG": 7.0,
    "widthMm": 8.0,
    "accentCtw": 0.9,
    "labor": 352.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a wide band carrying three rows of pave rounds, split at the top by a single vertical polished bar like a buckle",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Lune Bar Pave Ring: a wide band carrying three rows of pave rounds, split at the top by a single vertical polished bar like a buckle, accented with approximately 0.90 total carats of diamonds.",
    "desc": "The Lune Bar Pave Ring features a wide band carrying three rows of pave rounds, split at the top by a single vertical polished bar like a buckle. A reference design with approximately 0.90 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide band carrying three rows of pave rounds, split at the top by a single vertical polished bar like a buckle",
    "prompt": "Product studio render brief: Lune Bar Pave Ring; a wide band carrying three rows of pave rounds, split at the top by a single vertical polished bar like a buckle; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.90 ct of round-cut colourless white diamonds"
  },
  {
    "id": "opaline-braided-pave-ring",
    "sku": "RG-022",
    "name": "Opaline Braided Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pave",
      "twist",
      "wide"
    ],
    "shape": None,
    "goldG": 7.0,
    "widthMm": 7.5,
    "accentCtw": 0.8,
    "labor": 314.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a wide band with a pave row along each edge and a braided rope of polished gold running down the recessed center channel",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Opaline Braided Pave Ring: a wide band with a pave row along each edge and a braided rope of polished gold running down the recessed center channel, accented with approximately 0.80 total carats of diamonds.",
    "desc": "The Opaline Braided Pave Ring features a wide band with a pave row along each edge and a braided rope of polished gold running down the recessed center channel. A reference design with approximately 0.80 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide band with a pave row along each edge and a braided rope of polished gold running down the recessed center channel",
    "prompt": "Product studio render brief: Opaline Braided Pave Ring; a wide band with a pave row along each edge and a braided rope of polished gold running down the recessed center channel; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.80 ct of round-cut colourless white diamonds"
  },
  {
    "id": "perle-marquise-wave-cluster-ring",
    "sku": "RG-023",
    "name": "Perle Marquise Wave Cluster Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "cluster",
      "stacking"
    ],
    "shape": "Marquise",
    "goldG": 3.0,
    "widthMm": 2.0,
    "accentCtw": 0.35,
    "labor": 308.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "small marquise and round stones scattered in a loose rippling wave across the top of a slim polished band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Perle Marquise Wave Cluster Ring: small marquise and round stones scattered in a loose rippling wave across the top of a slim polished band, accented with approximately 0.35 total carats of diamonds.",
    "desc": "The Perle Marquise Wave Cluster Ring features small marquise and round stones scattered in a loose rippling wave across the top of a slim polished band. A reference design with approximately 0.35 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "small marquise and round stones scattered in a loose rippling wave across the top of a slim polished band",
    "prompt": "Product studio render brief: Perle Marquise Wave Cluster Ring; small marquise and round stones scattered in a loose rippling wave across the top of a slim polished band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.35 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "reine-marquise-triple-bloom-ring",
    "sku": "RG-024",
    "name": "Reine Marquise Triple Bloom Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "cluster",
      "flower",
      "wide",
      "statement"
    ],
    "shape": "Marquise",
    "goldG": 6.5,
    "widthMm": 9.0,
    "accentCtw": 1.4,
    "labor": 392.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "three flower heads of marquise petals around round centers packed side by side across a wide band, shoulders tapering to plain gold",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Reine Marquise Triple Bloom Ring: three flower heads of marquise petals around round centers packed side by side across a wide band, shoulders tapering to plain gold, accented with approximately 1.40 total carats of diamonds.",
    "desc": "The Reine Marquise Triple Bloom Ring features three flower heads of marquise petals around round centers packed side by side across a wide band, shoulders tapering to plain gold. A reference design with approximately 1.40 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "three flower heads of marquise petals around round centers packed side by side across a wide band, shoulders tapering to plain gold",
    "prompt": "Product studio render brief: Reine Marquise Triple Bloom Ring; three flower heads of marquise petals around round centers packed side by side across a wide band, shoulders tapering to plain gold; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.40 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "soleil-marquise-plate-ring",
    "sku": "RG-025",
    "name": "Soleil Marquise Plate Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "bezel",
      "east-west",
      "stacking",
      "polished"
    ],
    "shape": "Round",
    "goldG": 2.5,
    "widthMm": 1.6,
    "accentCtw": 0.05,
    "labor": 254.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a flat marquise-shaped polished plate set east-west on a hairline band, with one tiny round flush at its center",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Soleil Marquise Plate Ring: a flat marquise-shaped polished plate set east-west on a hairline band, with one tiny round flush at its center, accented with approximately 0.05 total carats of diamonds.",
    "desc": "The Soleil Marquise Plate Ring features a flat marquise-shaped polished plate set east-west on a hairline band, with one tiny round flush at its center. A reference design with approximately 0.05 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a flat marquise-shaped polished plate set east-west on a hairline band, with one tiny round flush at its center",
    "prompt": "Product studio render brief: Soleil Marquise Plate Ring; a flat marquise-shaped polished plate set east-west on a hairline band, with one tiny round flush at its center; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.05 ct of round-cut colourless white diamonds"
  },
  {
    "id": "verity-open-teardrop-ring",
    "sku": "RG-026",
    "name": "Verity Open Teardrop Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "open",
      "crossover",
      "pave"
    ],
    "shape": None,
    "goldG": 3.0,
    "widthMm": 1.8,
    "accentCtw": 0.25,
    "labor": 300.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a slim band whose two ends sweep upward and curl into an open pave-lined teardrop loop standing on the finger",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Verity Open Teardrop Ring: a slim band whose two ends sweep upward and curl into an open pave-lined teardrop loop standing on the finger, accented with approximately 0.25 total carats of diamonds.",
    "desc": "The Verity Open Teardrop Ring features a slim band whose two ends sweep upward and curl into an open pave-lined teardrop loop standing on the finger. A reference design with approximately 0.25 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a slim band whose two ends sweep upward and curl into an open pave-lined teardrop loop standing on the finger",
    "prompt": "Product studio render brief: Verity Open Teardrop Ring; a slim band whose two ends sweep upward and curl into an open pave-lined teardrop loop standing on the finger; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.25 ct of round-cut colourless white diamonds"
  },
  {
    "id": "willa-marquise-leaf-cluster-ring",
    "sku": "RG-027",
    "name": "Willa Marquise Leaf Cluster Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "marquise",
      "cluster",
      "flower"
    ],
    "shape": "Marquise",
    "goldG": 3.5,
    "widthMm": 2.0,
    "accentCtw": 0.6,
    "labor": 328.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "marquise stones fanned like leaves around a few rounds in one asymmetric spray across the top of a thin band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Willa Marquise Leaf Cluster Ring: marquise stones fanned like leaves around a few rounds in one asymmetric spray across the top of a thin band, accented with approximately 0.60 total carats of diamonds.",
    "desc": "The Willa Marquise Leaf Cluster Ring features marquise stones fanned like leaves around a few rounds in one asymmetric spray across the top of a thin band. A reference design with approximately 0.60 total carats of marquise diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "marquise stones fanned like leaves around a few rounds in one asymmetric spray across the top of a thin band",
    "prompt": "Product studio render brief: Willa Marquise Leaf Cluster Ring; marquise stones fanned like leaves around a few rounds in one asymmetric spray across the top of a thin band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.60 ct of marquise-cut colourless white diamonds, every stone a MARQUISE cut, none round"
  },
  {
    "id": "aster-princess-mixed-flower-ring",
    "sku": "RG-028",
    "name": "Aster Princess Mixed Flower Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "princess",
      "cluster",
      "flower",
      "wide"
    ],
    "shape": "Princess",
    "goldG": 5.0,
    "widthMm": 7.0,
    "accentCtw": 1.0,
    "labor": 360.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a wide half band of alternating flower clusters, each built from marquise petals around a princess center, stones covering the front half",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Aster Princess Mixed Flower Ring: a wide half band of alternating flower clusters, each built from marquise petals around a princess center, stones covering the front half, accented with approximately 1.00 total carats of diamonds.",
    "desc": "The Aster Princess Mixed Flower Ring features a wide half band of alternating flower clusters, each built from marquise petals around a princess center, stones covering the front half. A reference design with approximately 1.00 total carats of princess diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide half band of alternating flower clusters, each built from marquise petals around a princess center, stones covering the front half",
    "prompt": "Product studio render brief: Aster Princess Mixed Flower Ring; a wide half band of alternating flower clusters, each built from marquise petals around a princess center, stones covering the front half; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.00 ct of princess-cut colourless white diamonds, every stone a PRINCESS cut, none round"
  },
  {
    "id": "dahlia-bombe-pave-ring",
    "sku": "RG-029",
    "name": "Dahlia Bombe Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "dome",
      "pave",
      "cocktail",
      "statement"
    ],
    "shape": None,
    "goldG": 9.0,
    "widthMm": 12.0,
    "accentCtw": 1.5,
    "labor": 400.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a tall rounded dome paved edge to edge with concentric rows of small rounds, swelling wide at the top and narrowing to the shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Dahlia Bombe Pave Ring: a tall rounded dome paved edge to edge with concentric rows of small rounds, swelling wide at the top and narrowing to the shank, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Dahlia Bombe Pave Ring features a tall rounded dome paved edge to edge with concentric rows of small rounds, swelling wide at the top and narrowing to the shank. A reference design with approximately 1.50 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a tall rounded dome paved edge to edge with concentric rows of small rounds, swelling wide at the top and narrowing to the shank",
    "prompt": "Product studio render brief: Dahlia Bombe Pave Ring; a tall rounded dome paved edge to edge with concentric rows of small rounds, swelling wide at the top and narrowing to the shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of round-cut colourless white diamonds"
  },
  {
    "id": "gardenia-princess-square-halo-ring",
    "sku": "RG-030",
    "name": "Gardenia Princess Square Halo Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "princess",
      "signet",
      "pave",
      "statement"
    ],
    "shape": "Princess",
    "goldG": 11.0,
    "widthMm": 12.0,
    "accentCtw": 1.2,
    "labor": 376.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a flat square signet top holding a princess stone inside a square frame of rounds, with polished stepped shoulders on each side",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Gardenia Princess Square Halo Ring: a flat square signet top holding a princess stone inside a square frame of rounds, with polished stepped shoulders on each side, accented with approximately 1.20 total carats of diamonds.",
    "desc": "The Gardenia Princess Square Halo Ring features a flat square signet top holding a princess stone inside a square frame of rounds, with polished stepped shoulders on each side. A reference design with approximately 1.20 total carats of princess diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a flat square signet top holding a princess stone inside a square frame of rounds, with polished stepped shoulders on each side",
    "prompt": "Product studio render brief: Gardenia Princess Square Halo Ring; a flat square signet top holding a princess stone inside a square frame of rounds, with polished stepped shoulders on each side; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.20 ct of princess-cut colourless white diamonds, every stone a PRINCESS cut, none round"
  },
  {
    "id": "magnolia-daisy-row-ring",
    "sku": "RG-031",
    "name": "Magnolia Daisy Row Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cluster",
      "flower"
    ],
    "shape": None,
    "goldG": 3.5,
    "widthMm": 5.0,
    "accentCtw": 0.5,
    "labor": 320.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a row of small daisy clusters, each a round center ringed by tiny rounds, set side by side across the top of a slim band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Magnolia Daisy Row Ring: a row of small daisy clusters, each a round center ringed by tiny rounds, set side by side across the top of a slim band, accented with approximately 0.50 total carats of diamonds.",
    "desc": "The Magnolia Daisy Row Ring features a row of small daisy clusters, each a round center ringed by tiny rounds, set side by side across the top of a slim band. A reference design with approximately 0.50 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a row of small daisy clusters, each a round center ringed by tiny rounds, set side by side across the top of a slim band",
    "prompt": "Product studio render brief: Magnolia Daisy Row Ring; a row of small daisy clusters, each a round center ringed by tiny rounds, set side by side across the top of a slim band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.50 ct of round-cut colourless white diamonds"
  },
  {
    "id": "peony-princess-toi-et-moi-ring",
    "sku": "RG-032",
    "name": "Peony Princess Toi et Moi Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "princess",
      "crossover",
      "open"
    ],
    "shape": "Princess",
    "goldG": 3.0,
    "widthMm": 1.8,
    "accentCtw": 0.6,
    "labor": 328.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two princess stones tilted toward each other on the ends of a split bypass shank that opens between them",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Peony Princess Toi et Moi Ring: two princess stones tilted toward each other on the ends of a split bypass shank that opens between them, accented with approximately 0.60 total carats of diamonds.",
    "desc": "The Peony Princess Toi et Moi Ring features two princess stones tilted toward each other on the ends of a split bypass shank that opens between them. A reference design with approximately 0.60 total carats of princess diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two princess stones tilted toward each other on the ends of a split bypass shank that opens between them",
    "prompt": "Product studio render brief: Peony Princess Toi et Moi Ring; two princess stones tilted toward each other on the ends of a split bypass shank that opens between them; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.60 ct of princess-cut colourless white diamonds, every stone a PRINCESS cut, none round"
  },
  {
    "id": "camellia-oval-flush-signet-ring",
    "sku": "RG-033",
    "name": "Camellia Oval Flush Signet Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "signet",
      "bezel",
      "east-west",
      "polished",
      "wide"
    ],
    "shape": "Oval",
    "goldG": 6.0,
    "widthMm": 5.0,
    "accentCtw": 0.15,
    "labor": 262.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a wide flat polished band with a small oval set east-west flush into the top and a tiny round sunk on either side",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Camellia Oval Flush Signet Ring: a wide flat polished band with a small oval set east-west flush into the top and a tiny round sunk on either side, accented with approximately 0.15 total carats of diamonds.",
    "desc": "The Camellia Oval Flush Signet Ring features a wide flat polished band with a small oval set east-west flush into the top and a tiny round sunk on either side. A reference design with approximately 0.15 total carats of oval diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide flat polished band with a small oval set east-west flush into the top and a tiny round sunk on either side",
    "prompt": "Product studio render brief: Camellia Oval Flush Signet Ring; a wide flat polished band with a small oval set east-west flush into the top and a tiny round sunk on either side; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.15 ct of oval-cut colourless white diamonds, every stone a OVAL cut, none round"
  },
  {
    "id": "freesia-emerald-spray-cocktail-ring",
    "sku": "RG-034",
    "name": "Freesia Emerald Spray Cocktail Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "cluster",
      "cocktail",
      "statement"
    ],
    "shape": "Emerald",
    "goldG": 4.5,
    "widthMm": 2.5,
    "accentCtw": 1.2,
    "labor": 376.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "an emerald-cut center with pear, marquise, baguette and princess stones tucked in at angles around it, raised unevenly above a plain shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Freesia Emerald Spray Cocktail Ring: an emerald-cut center with pear, marquise, baguette and princess stones tucked in at angles around it, raised unevenly above a plain shank, accented with approximately 1.20 total carats of diamonds.",
    "desc": "The Freesia Emerald Spray Cocktail Ring features an emerald-cut center with pear, marquise, baguette and princess stones tucked in at angles around it, raised unevenly above a plain shank. A reference design with approximately 1.20 total carats of emerald diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "an emerald-cut center with pear, marquise, baguette and princess stones tucked in at angles around it, raised unevenly above a plain shank",
    "prompt": "Product studio render brief: Freesia Emerald Spray Cocktail Ring; an emerald-cut center with pear, marquise, baguette and princess stones tucked in at angles around it, raised unevenly above a plain shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.20 ct of emerald-cut colourless white diamonds, every stone a EMERALD cut, none round"
  },
  {
    "id": "lotus-brickwork-baguette-ring",
    "sku": "RG-035",
    "name": "Lotus Brickwork Baguette Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "baguette",
      "wide",
      "pave"
    ],
    "shape": None,
    "goldG": 6.0,
    "widthMm": 7.0,
    "accentCtw": 1.3,
    "labor": 354.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two offset rows of baguettes laid like brickwork with small rounds slotted into the steps, stopping short of a plain underside",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Lotus Brickwork Baguette Ring: two offset rows of baguettes laid like brickwork with small rounds slotted into the steps, stopping short of a plain underside, accented with approximately 1.30 total carats of diamonds.",
    "desc": "The Lotus Brickwork Baguette Ring features two offset rows of baguettes laid like brickwork with small rounds slotted into the steps, stopping short of a plain underside. A reference design with approximately 1.30 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two offset rows of baguettes laid like brickwork with small rounds slotted into the steps, stopping short of a plain underside",
    "prompt": "Product studio render brief: Lotus Brickwork Baguette Ring; two offset rows of baguettes laid like brickwork with small rounds slotted into the steps, stopping short of a plain underside; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.30 ct of round-cut colourless white diamonds"
  },
  {
    "id": "marigold-railed-baguette-ring",
    "sku": "RG-036",
    "name": "Marigold Railed Baguette Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "baguette",
      "dome",
      "wide",
      "pave"
    ],
    "shape": None,
    "goldG": 6.0,
    "widthMm": 6.5,
    "accentCtw": 1.0,
    "labor": 330.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a domed band with a center channel of baguettes flanked by a pave row on each side, all sunk low between raised polished rails",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Marigold Railed Baguette Ring: a domed band with a center channel of baguettes flanked by a pave row on each side, all sunk low between raised polished rails, accented with approximately 1.00 total carats of diamonds.",
    "desc": "The Marigold Railed Baguette Ring features a domed band with a center channel of baguettes flanked by a pave row on each side, all sunk low between raised polished rails. A reference design with approximately 1.00 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a domed band with a center channel of baguettes flanked by a pave row on each side, all sunk low between raised polished rails",
    "prompt": "Product studio render brief: Marigold Railed Baguette Ring; a domed band with a center channel of baguettes flanked by a pave row on each side, all sunk low between raised polished rails; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.00 ct of round-cut colourless white diamonds"
  },
  {
    "id": "wisteria-pear-oval-bypass-ring",
    "sku": "RG-037",
    "name": "Wisteria Pear Oval Bypass Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "crossover",
      "open",
      "statement"
    ],
    "shape": "Pear",
    "goldG": 4.5,
    "widthMm": 2.0,
    "accentCtw": 1.5,
    "labor": 400.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two arms of a split shank pass each other at the top, each carrying prong-set pears and ovals nose to tail in an open asymmetric sweep",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Wisteria Pear Oval Bypass Ring: two arms of a split shank pass each other at the top, each carrying prong-set pears and ovals nose to tail in an open asymmetric sweep, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Wisteria Pear Oval Bypass Ring features two arms of a split shank pass each other at the top, each carrying prong-set pears and ovals nose to tail in an open asymmetric sweep. A reference design with approximately 1.50 total carats of pear diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two arms of a split shank pass each other at the top, each carrying prong-set pears and ovals nose to tail in an open asymmetric sweep",
    "prompt": "Product studio render brief: Wisteria Pear Oval Bypass Ring; two arms of a split shank pass each other at the top, each carrying prong-set pears and ovals nose to tail in an open asymmetric sweep; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of pear-cut colourless white diamonds, every stone a PEAR cut, none round"
  },
  {
    "id": "azalea-rope-pave-ring",
    "sku": "RG-038",
    "name": "Azalea Rope Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pave",
      "cigar",
      "wide",
      "statement"
    ],
    "shape": None,
    "goldG": 8.0,
    "widthMm": 9.0,
    "accentCtw": 1.5,
    "labor": 400.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "five rows of micropave wrapping a wide band all the way round, framed by a twisted rope edge on both sides over an open honeycomb gallery",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Azalea Rope Pave Ring: five rows of micropave wrapping a wide band all the way round, framed by a twisted rope edge on both sides over an open honeycomb gallery, accented with approximately 1.50 total carats of diamonds.",
    "desc": "The Azalea Rope Pave Ring features five rows of micropave wrapping a wide band all the way round, framed by a twisted rope edge on both sides over an open honeycomb gallery. A reference design with approximately 1.50 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "five rows of micropave wrapping a wide band all the way round, framed by a twisted rope edge on both sides over an open honeycomb gallery",
    "prompt": "Product studio render brief: Azalea Rope Pave Ring; five rows of micropave wrapping a wide band all the way round, framed by a twisted rope edge on both sides over an open honeycomb gallery; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of round-cut colourless white diamonds"
  },
  {
    "id": "celestine-tapered-pave-ring",
    "sku": "RG-039",
    "name": "Celestine Tapered Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pave",
      "cigar",
      "wide"
    ],
    "shape": None,
    "goldG": 6.0,
    "widthMm": 7.0,
    "accentCtw": 0.9,
    "labor": 322.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "three rows of bead-set rounds sheeted across the top of a wide band that tapers down into a plain polished shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Celestine Tapered Pave Ring: three rows of bead-set rounds sheeted across the top of a wide band that tapers down into a plain polished shank, accented with approximately 0.90 total carats of diamonds.",
    "desc": "The Celestine Tapered Pave Ring features three rows of bead-set rounds sheeted across the top of a wide band that tapers down into a plain polished shank. A reference design with approximately 0.90 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "three rows of bead-set rounds sheeted across the top of a wide band that tapers down into a plain polished shank",
    "prompt": "Product studio render brief: Celestine Tapered Pave Ring; three rows of bead-set rounds sheeted across the top of a wide band that tapers down into a plain polished shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.90 ct of round-cut colourless white diamonds"
  },
  {
    "id": "evangeline-crossed-wire-ring",
    "sku": "RG-040",
    "name": "Evangeline Crossed Wire Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "crossover",
      "open",
      "stacking"
    ],
    "shape": None,
    "goldG": 2.5,
    "widthMm": 1.5,
    "accentCtw": 0.2,
    "labor": 296.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two fine wires cross and part again across the front, leaving a leaf-shaped gap, with rounds of varied sizes scattered along both",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Evangeline Crossed Wire Ring: two fine wires cross and part again across the front, leaving a leaf-shaped gap, with rounds of varied sizes scattered along both, accented with approximately 0.20 total carats of diamonds.",
    "desc": "The Evangeline Crossed Wire Ring features two fine wires cross and part again across the front, leaving a leaf-shaped gap, with rounds of varied sizes scattered along both. A reference design with approximately 0.20 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "two fine wires cross and part again across the front, leaving a leaf-shaped gap, with rounds of varied sizes scattered along both",
    "prompt": "Product studio render brief: Evangeline Crossed Wire Ring; two fine wires cross and part again across the front, leaving a leaf-shaped gap, with rounds of varied sizes scattered along both; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.20 ct of round-cut colourless white diamonds"
  },
  {
    "id": "francesca-twisted-vine-ring",
    "sku": "RG-041",
    "name": "Francesca Twisted Vine Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "twist",
      "open"
    ],
    "shape": None,
    "goldG": 3.0,
    "widthMm": 2.5,
    "accentCtw": 0.2,
    "labor": 266.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a shank of slim open strands twisting around each other like a vine, dipping to a soft V where a few prong and bezel-set rounds cluster",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Francesca Twisted Vine Ring: a shank of slim open strands twisting around each other like a vine, dipping to a soft V where a few prong and bezel-set rounds cluster, accented with approximately 0.20 total carats of diamonds.",
    "desc": "The Francesca Twisted Vine Ring features a shank of slim open strands twisting around each other like a vine, dipping to a soft V where a few prong and bezel-set rounds cluster. A reference design with approximately 0.20 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a shank of slim open strands twisting around each other like a vine, dipping to a soft V where a few prong and bezel-set rounds cluster",
    "prompt": "Product studio render brief: Francesca Twisted Vine Ring; a shank of slim open strands twisting around each other like a vine, dipping to a soft V where a few prong and bezel-set rounds cluster; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.20 ct of round-cut colourless white diamonds"
  },
  {
    "id": "gwendolyn-pear-baguette-bezel-ring",
    "sku": "RG-042",
    "name": "Gwendolyn Pear Baguette Bezel Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "bezel",
      "baguette",
      "statement"
    ],
    "shape": "Pear",
    "goldG": 4.0,
    "widthMm": 4.0,
    "accentCtw": 1.2,
    "labor": 376.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "upright bezel-set pears around one half of the band meeting a flat line of bezel-set baguettes around the other",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Gwendolyn Pear Baguette Bezel Ring: upright bezel-set pears around one half of the band meeting a flat line of bezel-set baguettes around the other, accented with approximately 1.20 total carats of diamonds.",
    "desc": "The Gwendolyn Pear Baguette Bezel Ring features upright bezel-set pears around one half of the band meeting a flat line of bezel-set baguettes around the other. A reference design with approximately 1.20 total carats of pear diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "upright bezel-set pears around one half of the band meeting a flat line of bezel-set baguettes around the other",
    "prompt": "Product studio render brief: Gwendolyn Pear Baguette Bezel Ring; upright bezel-set pears around one half of the band meeting a flat line of bezel-set baguettes around the other; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 1.20 ct of pear-cut colourless white diamonds, every stone a PEAR cut, none round"
  },
  {
    "id": "henrietta-pave-signet-ring",
    "sku": "RG-043",
    "name": "Henrietta Pave Signet Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pave",
      "signet",
      "statement"
    ],
    "shape": None,
    "goldG": 8.5,
    "widthMm": 11.0,
    "accentCtw": 0.45,
    "labor": 316.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a soft-cornered square signet face carpeted edge to edge in micro-pave rounds, on a tapered polished shank",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Henrietta Pave Signet Ring: a soft-cornered square signet face carpeted edge to edge in micro-pave rounds, on a tapered polished shank, accented with approximately 0.45 total carats of diamonds.",
    "desc": "The Henrietta Pave Signet Ring features a soft-cornered square signet face carpeted edge to edge in micro-pave rounds, on a tapered polished shank. A reference design with approximately 0.45 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a soft-cornered square signet face carpeted edge to edge in micro-pave rounds, on a tapered polished shank",
    "prompt": "Product studio render brief: Henrietta Pave Signet Ring; a soft-cornered square signet face carpeted edge to edge in micro-pave rounds, on a tapered polished shank; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.45 ct of round-cut colourless white diamonds"
  },
  {
    "id": "isadora-croissant-twist-ring",
    "sku": "RG-044",
    "name": "Isadora Croissant Twist Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "croissant",
      "twist",
      "pave"
    ],
    "shape": None,
    "goldG": 7.0,
    "widthMm": 7.0,
    "accentCtw": 0.3,
    "labor": 304.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a croissant ring of three twisted polished strands, the top strand lined with pave rounds and the others left bright",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Isadora Croissant Twist Ring: a croissant ring of three twisted polished strands, the top strand lined with pave rounds and the others left bright, accented with approximately 0.30 total carats of diamonds.",
    "desc": "The Isadora Croissant Twist Ring features a croissant ring of three twisted polished strands, the top strand lined with pave rounds and the others left bright. A reference design with approximately 0.30 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a croissant ring of three twisted polished strands, the top strand lined with pave rounds and the others left bright",
    "prompt": "Product studio render brief: Isadora Croissant Twist Ring; a croissant ring of three twisted polished strands, the top strand lined with pave rounds and the others left bright; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.30 ct of round-cut colourless white diamonds"
  },
  {
    "id": "juliette-chain-link-ring",
    "sku": "RG-045",
    "name": "Juliette Chain-Link Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "chain-link",
      "pave"
    ],
    "shape": None,
    "goldG": 6.5,
    "widthMm": 5.0,
    "accentCtw": 0.2,
    "labor": 266.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "oval chain links cast solid into a ring, one link at the top set with pave rounds and the rest polished",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Juliette Chain-Link Ring: oval chain links cast solid into a ring, one link at the top set with pave rounds and the rest polished, accented with approximately 0.20 total carats of diamonds.",
    "desc": "The Juliette Chain-Link Ring features oval chain links cast solid into a ring, one link at the top set with pave rounds and the rest polished. A reference design with approximately 0.20 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "oval chain links cast solid into a ring, one link at the top set with pave rounds and the rest polished",
    "prompt": "Product studio render brief: Juliette Chain-Link Ring; oval chain links cast solid into a ring, one link at the top set with pave rounds and the rest polished; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.20 ct of round-cut colourless white diamonds"
  },
  {
    "id": "leonie-heart-pave-ring",
    "sku": "RG-046",
    "name": "Leonie Heart Pave Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "heart",
      "pave"
    ],
    "shape": "Heart",
    "goldG": 4.5,
    "widthMm": 10.0,
    "accentCtw": 0.4,
    "labor": 282.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a puffed heart face fully pave-set with rounds, sitting slightly raised on a thin polished band",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Leonie Heart Pave Ring: a puffed heart face fully pave-set with rounds, sitting slightly raised on a thin polished band, accented with approximately 0.40 total carats of diamonds.",
    "desc": "The Leonie Heart Pave Ring features a puffed heart face fully pave-set with rounds, sitting slightly raised on a thin polished band. A reference design with approximately 0.40 total carats of heart diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a puffed heart face fully pave-set with rounds, sitting slightly raised on a thin polished band",
    "prompt": "Product studio render brief: Leonie Heart Pave Ring; a puffed heart face fully pave-set with rounds, sitting slightly raised on a thin polished band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.40 ct of heart-cut colourless white diamonds, every stone a HEART cut, none round"
  },
  {
    "id": "madeleine-hammered-rail-ring",
    "sku": "RG-047",
    "name": "Madeleine Hammered Rail Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "gold",
    "tags": [
      "plain",
      "hammered",
      "wide"
    ],
    "shape": None,
    "goldG": 9.0,
    "widthMm": 7.0,
    "accentCtw": 0.0,
    "labor": 300.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a wide plain band with a slightly concave hammered center held between raised polished rails on both edges",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Madeleine Hammered Rail Ring: a wide plain band with a slightly concave hammered center held between raised polished rails on both edges, designed as a versatile solid-gold essential.",
    "desc": "The Madeleine Hammered Rail Ring is defined by a wide plain band with a slightly concave hammered center held between raised polished rails on both edges. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide plain band with a slightly concave hammered center held between raised polished rails on both edges",
    "prompt": "Product studio render brief: Madeleine Hammered Rail Ring; a wide plain band with a slightly concave hammered center held between raised polished rails on both edges; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "nicolette-engraved-scroll-ring",
    "sku": "RG-048",
    "name": "Nicolette Engraved Scroll Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "gold",
    "tags": [
      "plain",
      "wide",
      "bead"
    ],
    "shape": None,
    "goldG": 8.0,
    "widthMm": 6.0,
    "accentCtw": 0.0,
    "labor": 280.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a wide flat band carved with a continuous scroll pattern, edged on both sides with a line of milgrain beads under raised polished rims",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Nicolette Engraved Scroll Ring: a wide flat band carved with a continuous scroll pattern, edged on both sides with a line of milgrain beads under raised polished rims, designed as a versatile solid-gold essential.",
    "desc": "The Nicolette Engraved Scroll Ring is defined by a wide flat band carved with a continuous scroll pattern, edged on both sides with a line of milgrain beads under raised polished rims. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide flat band carved with a continuous scroll pattern, edged on both sides with a line of milgrain beads under raised polished rims",
    "prompt": "Product studio render brief: Nicolette Engraved Scroll Ring; a wide flat band carved with a continuous scroll pattern, edged on both sides with a line of milgrain beads under raised polished rims; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "oriana-beveled-flat-ring",
    "sku": "RG-049",
    "name": "Oriana Beveled Flat Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "gold",
    "tags": [
      "plain",
      "wide",
      "polished"
    ],
    "shape": None,
    "goldG": 9.0,
    "widthMm": 7.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a wide plain band with a flat polished face and a crisp angled bevel along each edge that throws a second line of light",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Oriana Beveled Flat Ring: a wide plain band with a flat polished face and a crisp angled bevel along each edge that throws a second line of light, designed as a versatile solid-gold essential.",
    "desc": "The Oriana Beveled Flat Ring is defined by a wide plain band with a flat polished face and a crisp angled bevel along each edge that throws a second line of light. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a wide plain band with a flat polished face and a crisp angled bevel along each edge that throws a second line of light",
    "prompt": "Product studio render brief: Oriana Beveled Flat Ring; a wide plain band with a flat polished face and a crisp angled bevel along each edge that throws a second line of light; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "philippa-milgrain-ribbon-ring",
    "sku": "RG-050",
    "name": "Philippa Milgrain Ribbon Ring",
    "cat": "rings",
    "type": "ring",
    "cls": "gold",
    "tags": [
      "plain",
      "polished",
      "bead",
      "stacking"
    ],
    "shape": None,
    "goldG": 4.0,
    "widthMm": 3.0,
    "accentCtw": 0.0,
    "labor": 280.0,
    "ringSize": True,
    "sizes": None,
    "diamonds": [],
    "carats": None,
    "setting": "a flat squared-off ribbon of polished gold edged on both sides with a fine line of milgrain beading, rounded inside",
    "clasp": None,
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Philippa Milgrain Ribbon Ring: a flat squared-off ribbon of polished gold edged on both sides with a fine line of milgrain beading, rounded inside, designed as a versatile solid-gold essential.",
    "desc": "The Philippa Milgrain Ribbon Ring is defined by a flat squared-off ribbon of polished gold edged on both sides with a fine line of milgrain beading, rounded inside. This clean, diamond-free design is conceived for everyday wear or layering, with finished edges and a polished jewelry-grade construction. Choose 10K, 14K or 18K solid gold. Final weight, dimensions, fit and production specifications are confirmed before manufacture. Ring size is collected separately; the quoted price assumes reference size 7.",
    "brief": "a flat squared-off ribbon of polished gold edged on both sides with a fine line of milgrain beading, rounded inside",
    "prompt": "Product studio render brief: Philippa Milgrain Ribbon Ring; a flat squared-off ribbon of polished gold edged on both sides with a fine line of milgrain beading, rounded inside; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; no gemstones. Not an existing item photo.",
    "render": "no gemstones at all"
  },
  {
    "id": "rosalie-cushion-tennis-bracelet",
    "sku": "BR-026",
    "name": "Rosalie Cushion Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cushion",
      "tennis",
      "bold"
    ],
    "shape": "Cushion",
    "goldG": 10.0,
    "widthMm": 3.6,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "cushion diamonds about 3.5 mm in open four-prong baskets, squared corners almost touching so the row reads as a soft pillow-edged ribbon",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rosalie Cushion Tennis Bracelet: cushion diamonds about 3.5 mm in open four-prong baskets, squared corners almost touching so the row reads as a soft pillow-edged ribbon, with approximately 5.00 total carats of diamonds.",
    "desc": "The Rosalie Cushion Tennis Bracelet features cushion diamonds about 3.5 mm in open four-prong baskets, squared corners almost touching so the row reads as a soft pillow-edged ribbon. A reference design with approximately 5.00 total carats of cushion diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "cushion diamonds about 3.5 mm in open four-prong baskets, squared corners almost touching so the row reads as a soft pillow-edged ribbon; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Rosalie Cushion Tennis Bracelet; cushion diamonds about 3.5 mm in open four-prong baskets, squared corners almost touching so the row reads as a soft pillow-edged ribbon; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the cushion diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of cushion-cut colourless white diamonds, all the same size, every stone a CUSHION cut, none round"
  },
  {
    "id": "seraphine-cushion-dainty-tennis-bracelet",
    "sku": "BR-027",
    "name": "Seraphine Cushion Dainty Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "cushion",
      "tennis",
      "dainty"
    ],
    "shape": "Cushion",
    "goldG": 6.5,
    "widthMm": 2.6,
    "accentCtw": 2.5,
    "labor": 387.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "2.5 mm cushions in low four-prong seats on tight hinged links, a whisper-thin line of pillow cuts made for stacking",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Seraphine Cushion Dainty Tennis Bracelet: 2.5 mm cushions in low four-prong seats on tight hinged links, a whisper-thin line of pillow cuts made for stacking, with approximately 2.50 total carats of diamonds.",
    "desc": "The Seraphine Cushion Dainty Tennis Bracelet features 2.5 mm cushions in low four-prong seats on tight hinged links, a whisper-thin line of pillow cuts made for stacking. A reference design with approximately 2.50 total carats of cushion diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "2.5 mm cushions in low four-prong seats on tight hinged links, a whisper-thin line of pillow cuts made for stacking; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Seraphine Cushion Dainty Tennis Bracelet; 2.5 mm cushions in low four-prong seats on tight hinged links, a whisper-thin line of pillow cuts made for stacking; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the cushion diamonds to scale. Not an existing item photo.",
    "render": "set with about 2.50 ct of cushion-cut colourless white diamonds, all the same size, every stone a CUSHION cut, none round"
  },
  {
    "id": "tatiana-princess-tennis-bracelet",
    "sku": "BR-028",
    "name": "Tatiana Princess Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "princess",
      "tennis"
    ],
    "shape": "Princess",
    "goldG": 10.0,
    "widthMm": 3.5,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "square princess diamonds gripped at the corners by four tiny prongs, laid edge to edge into a sharp unbroken square-cut band",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Tatiana Princess Tennis Bracelet: square princess diamonds gripped at the corners by four tiny prongs, laid edge to edge into a sharp unbroken square-cut band, with approximately 5.00 total carats of diamonds.",
    "desc": "The Tatiana Princess Tennis Bracelet features square princess diamonds gripped at the corners by four tiny prongs, laid edge to edge into a sharp unbroken square-cut band. A reference design with approximately 5.00 total carats of princess diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "square princess diamonds gripped at the corners by four tiny prongs, laid edge to edge into a sharp unbroken square-cut band; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Tatiana Princess Tennis Bracelet; square princess diamonds gripped at the corners by four tiny prongs, laid edge to edge into a sharp unbroken square-cut band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the princess diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of princess-cut colourless white diamonds, all the same size, every stone a PRINCESS cut, none round"
  },
  {
    "id": "vivian-pear-tennis-bracelet",
    "sku": "BR-029",
    "name": "Vivian Pear Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "tennis"
    ],
    "shape": "Pear",
    "goldG": 11.0,
    "widthMm": 4.5,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "pear diamonds all pointing one way, each in a four-prong basket with a V-guard at the tip, so the row reads like a feather",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Vivian Pear Tennis Bracelet: pear diamonds all pointing one way, each in a four-prong basket with a V-guard at the tip, so the row reads like a feather, with approximately 5.00 total carats of diamonds.",
    "desc": "The Vivian Pear Tennis Bracelet features pear diamonds all pointing one way, each in a four-prong basket with a V-guard at the tip, so the row reads like a feather. A reference design with approximately 5.00 total carats of pear diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "pear diamonds all pointing one way, each in a four-prong basket with a V-guard at the tip, so the row reads like a feather; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Vivian Pear Tennis Bracelet; pear diamonds all pointing one way, each in a four-prong basket with a V-guard at the tip, so the row reads like a feather; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "annabelle-pear-three-prong-tennis-bracelet",
    "sku": "BR-030",
    "name": "Annabelle Pear Three-Prong Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "tennis"
    ],
    "shape": "Pear",
    "goldG": 9.0,
    "widthMm": 4.0,
    "accentCtw": 4.0,
    "labor": 410.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "pears held by just three prongs, two at the rounded shoulders and one cradling the point, leaving more of each teardrop open to light",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Annabelle Pear Three-Prong Tennis Bracelet: pears held by just three prongs, two at the rounded shoulders and one cradling the point, leaving more of each teardrop open to light, with approximately 4.00 total carats of diamonds.",
    "desc": "The Annabelle Pear Three-Prong Tennis Bracelet features pears held by just three prongs, two at the rounded shoulders and one cradling the point, leaving more of each teardrop open to light. A reference design with approximately 4.00 total carats of pear diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "pears held by just three prongs, two at the rounded shoulders and one cradling the point, leaving more of each teardrop open to light; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Annabelle Pear Three-Prong Tennis Bracelet; pears held by just three prongs, two at the rounded shoulders and one cradling the point, leaving more of each teardrop open to light; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "beatrice-three-prong-tennis-bracelet",
    "sku": "BR-031",
    "name": "Beatrice Three-Prong Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis"
    ],
    "shape": "Round",
    "goldG": 8.5,
    "widthMm": 3.3,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round brilliants in triangular three-prong settings, each alternately flipped so prongs nest between neighbours and the metal nearly vanishes",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Beatrice Three-Prong Tennis Bracelet: round brilliants in triangular three-prong settings, each alternately flipped so prongs nest between neighbours and the metal nearly vanishes, with approximately 5.00 total carats of diamonds.",
    "desc": "The Beatrice Three-Prong Tennis Bracelet features round brilliants in triangular three-prong settings, each alternately flipped so prongs nest between neighbours and the metal nearly vanishes. A reference design with approximately 5.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "round brilliants in triangular three-prong settings, each alternately flipped so prongs nest between neighbours and the metal nearly vanishes; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Beatrice Three-Prong Tennis Bracelet; round brilliants in triangular three-prong settings, each alternately flipped so prongs nest between neighbours and the metal nearly vanishes; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "cordelia-ice-box-tennis-bracelet",
    "sku": "BR-032",
    "name": "Cordelia Ice-Box Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "bold"
    ],
    "shape": "Round",
    "goldG": 14.0,
    "widthMm": 4.0,
    "accentCtw": 7.0,
    "labor": 455.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round brilliants dropped into square box settings with a prong at each corner, every stone framed in its own crisp cube of gold",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Cordelia Ice-Box Tennis Bracelet: round brilliants dropped into square box settings with a prong at each corner, every stone framed in its own crisp cube of gold, with approximately 7.00 total carats of diamonds.",
    "desc": "The Cordelia Ice-Box Tennis Bracelet features round brilliants dropped into square box settings with a prong at each corner, every stone framed in its own crisp cube of gold. A reference design with approximately 7.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "round brilliants dropped into square box settings with a prong at each corner, every stone framed in its own crisp cube of gold; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Cordelia Ice-Box Tennis Bracelet; round brilliants dropped into square box settings with a prong at each corner, every stone framed in its own crisp cube of gold; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 7.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "eloise-bezel-tennis-bracelet",
    "sku": "BR-033",
    "name": "Eloise Bezel Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "bezel"
    ],
    "shape": "Round",
    "goldG": 11.0,
    "widthMm": 3.8,
    "accentCtw": 4.0,
    "labor": 410.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "each round brilliant in a full polished bezel, rims touching rim to rim like a string of tiny coins with no prongs anywhere",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Eloise Bezel Tennis Bracelet: each round brilliant in a full polished bezel, rims touching rim to rim like a string of tiny coins with no prongs anywhere, with approximately 4.00 total carats of diamonds.",
    "desc": "The Eloise Bezel Tennis Bracelet features each round brilliant in a full polished bezel, rims touching rim to rim like a string of tiny coins with no prongs anywhere. A reference design with approximately 4.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "each round brilliant in a full polished bezel, rims touching rim to rim like a string of tiny coins with no prongs anywhere; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Eloise Bezel Tennis Bracelet; each round brilliant in a full polished bezel, rims touching rim to rim like a string of tiny coins with no prongs anywhere; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "felicity-micro-bezel-tennis-bracelet",
    "sku": "BR-034",
    "name": "Felicity Micro Bezel Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "bezel",
      "dainty"
    ],
    "shape": "Round",
    "goldG": 6.0,
    "widthMm": 2.2,
    "accentCtw": 1.5,
    "labor": 372.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "2 mm rounds in hairline bezels on a flexible strip, reading as a diamond-dotted thread rather than a bracelet",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Felicity Micro Bezel Tennis Bracelet: 2 mm rounds in hairline bezels on a flexible strip, reading as a diamond-dotted thread rather than a bracelet, with approximately 1.50 total carats of diamonds.",
    "desc": "The Felicity Micro Bezel Tennis Bracelet features 2 mm rounds in hairline bezels on a flexible strip, reading as a diamond-dotted thread rather than a bracelet. A reference design with approximately 1.50 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "2 mm rounds in hairline bezels on a flexible strip, reading as a diamond-dotted thread rather than a bracelet; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Felicity Micro Bezel Tennis Bracelet; 2 mm rounds in hairline bezels on a flexible strip, reading as a diamond-dotted thread rather than a bracelet; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 1.50 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "georgiana-radiant-tennis-bracelet",
    "sku": "BR-035",
    "name": "Georgiana Radiant Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "radiant",
      "tennis"
    ],
    "shape": "Radiant",
    "goldG": 10.0,
    "widthMm": 3.8,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "radiant cuts in four-prong settings with their cropped corners aligned, step and brilliant facets mixing into a glittery rectangular line",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Georgiana Radiant Tennis Bracelet: radiant cuts in four-prong settings with their cropped corners aligned, step and brilliant facets mixing into a glittery rectangular line, with approximately 5.00 total carats of diamonds.",
    "desc": "The Georgiana Radiant Tennis Bracelet features radiant cuts in four-prong settings with their cropped corners aligned, step and brilliant facets mixing into a glittery rectangular line. A reference design with approximately 5.00 total carats of radiant diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "radiant cuts in four-prong settings with their cropped corners aligned, step and brilliant facets mixing into a glittery rectangular line; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Georgiana Radiant Tennis Bracelet; radiant cuts in four-prong settings with their cropped corners aligned, step and brilliant facets mixing into a glittery rectangular line; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the radiant diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of radiant-cut colourless white diamonds, all the same size, every stone a RADIANT cut, none round"
  },
  {
    "id": "honora-asscher-tennis-bracelet",
    "sku": "BR-036",
    "name": "Honora Asscher Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "asscher",
      "tennis"
    ],
    "shape": "Asscher",
    "goldG": 10.0,
    "widthMm": 3.6,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "asscher cuts in corner-prong settings, the stepped windmill facets all facing up, a square-on-square hall of mirrors around the wrist",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Honora Asscher Tennis Bracelet: asscher cuts in corner-prong settings, the stepped windmill facets all facing up, a square-on-square hall of mirrors around the wrist, with approximately 5.00 total carats of diamonds.",
    "desc": "The Honora Asscher Tennis Bracelet features asscher cuts in corner-prong settings, the stepped windmill facets all facing up, a square-on-square hall of mirrors around the wrist. A reference design with approximately 5.00 total carats of asscher diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "asscher cuts in corner-prong settings, the stepped windmill facets all facing up, a square-on-square hall of mirrors around the wrist; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Honora Asscher Tennis Bracelet; asscher cuts in corner-prong settings, the stepped windmill facets all facing up, a square-on-square hall of mirrors around the wrist; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the asscher diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of asscher-cut colourless white diamonds, all the same size, every stone a ASSCHER cut, none round"
  },
  {
    "id": "ivy-emerald-east-west-tennis-bracelet",
    "sku": "BR-037",
    "name": "Ivy Emerald East-West Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "tennis",
      "east-west"
    ],
    "shape": "Emerald",
    "goldG": 9.0,
    "widthMm": 3.0,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald cuts laid lengthwise along the wrist in two-prong end settings, long parallel facets forming a sleek horizontal ladder of light",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ivy Emerald East-West Tennis Bracelet: emerald cuts laid lengthwise along the wrist in two-prong end settings, long parallel facets forming a sleek horizontal ladder of light, with approximately 5.00 total carats of diamonds.",
    "desc": "The Ivy Emerald East-West Tennis Bracelet features emerald cuts laid lengthwise along the wrist in two-prong end settings, long parallel facets forming a sleek horizontal ladder of light. A reference design with approximately 5.00 total carats of emerald diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "emerald cuts laid lengthwise along the wrist in two-prong end settings, long parallel facets forming a sleek horizontal ladder of light; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Ivy Emerald East-West Tennis Bracelet; emerald cuts laid lengthwise along the wrist in two-prong end settings, long parallel facets forming a sleek horizontal ladder of light; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the emerald diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of emerald-cut colourless white diamonds, all the same size, every stone a EMERALD cut, none round"
  },
  {
    "id": "lucille-pear-east-west-tennis-bracelet",
    "sku": "BR-038",
    "name": "Lucille Pear East-West Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "tennis",
      "east-west"
    ],
    "shape": "Pear",
    "goldG": 9.0,
    "widthMm": 3.2,
    "accentCtw": 4.5,
    "labor": 417.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "pears laid on their sides, each point tucked under the next stone's round end, a line of overlapping droplets flowing one direction",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Lucille Pear East-West Tennis Bracelet: pears laid on their sides, each point tucked under the next stone's round end, a line of overlapping droplets flowing one direction, with approximately 4.50 total carats of diamonds.",
    "desc": "The Lucille Pear East-West Tennis Bracelet features pears laid on their sides, each point tucked under the next stone's round end, a line of overlapping droplets flowing one direction. A reference design with approximately 4.50 total carats of pear diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "pears laid on their sides, each point tucked under the next stone's round end, a line of overlapping droplets flowing one direction; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Lucille Pear East-West Tennis Bracelet; pears laid on their sides, each point tucked under the next stone's round end, a line of overlapping droplets flowing one direction; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.50 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "maeve-oval-bezel-sideways-tennis-bracelet",
    "sku": "BR-039",
    "name": "Maeve Oval Bezel Sideways Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "tennis",
      "bezel",
      "east-west"
    ],
    "shape": "Oval",
    "goldG": 11.0,
    "widthMm": 3.4,
    "accentCtw": 4.0,
    "labor": 410.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "east-west ovals in full bezels with a thin bright rim, the frames fused end to end into one smooth articulated band",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Maeve Oval Bezel Sideways Tennis Bracelet: east-west ovals in full bezels with a thin bright rim, the frames fused end to end into one smooth articulated band, with approximately 4.00 total carats of diamonds.",
    "desc": "The Maeve Oval Bezel Sideways Tennis Bracelet features east-west ovals in full bezels with a thin bright rim, the frames fused end to end into one smooth articulated band. A reference design with approximately 4.00 total carats of oval diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "east-west ovals in full bezels with a thin bright rim, the frames fused end to end into one smooth articulated band; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Maeve Oval Bezel Sideways Tennis Bracelet; east-west ovals in full bezels with a thin bright rim, the frames fused end to end into one smooth articulated band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the oval diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of oval-cut colourless white diamonds, all the same size, every stone a OVAL cut, none round"
  },
  {
    "id": "nerissa-round-baguette-tennis-bracelet",
    "sku": "BR-040",
    "name": "Nerissa Round Baguette Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "tennis",
      "alternating",
      "baguette"
    ],
    "shape": None,
    "goldG": 9.0,
    "widthMm": 3.2,
    "accentCtw": 4.0,
    "labor": 450.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round brilliants in four prongs alternating with single upright baguettes in channel bars, a dot-dash rhythm along the wrist",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Nerissa Round Baguette Tennis Bracelet: round brilliants in four prongs alternating with single upright baguettes in channel bars, a dot-dash rhythm along the wrist, with approximately 4.00 total carats of diamonds.",
    "desc": "The Nerissa Round Baguette Tennis Bracelet features round brilliants in four prongs alternating with single upright baguettes in channel bars, a dot-dash rhythm along the wrist. A reference design with approximately 4.00 total carats of mixed-cut diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "round brilliants in four prongs alternating with single upright baguettes in channel bars, a dot-dash rhythm along the wrist; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Nerissa Round Baguette Tennis Bracelet; round brilliants in four prongs alternating with single upright baguettes in channel bars, a dot-dash rhythm along the wrist; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the mixed-cut diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of mixed-cut-cut colourless white diamonds, all the same size"
  },
  {
    "id": "paloma-oval-alternating-tennis-bracelet",
    "sku": "BR-041",
    "name": "Paloma Oval Alternating Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "tennis",
      "alternating"
    ],
    "shape": None,
    "goldG": 9.0,
    "widthMm": 3.5,
    "accentCtw": 4.5,
    "labor": 457.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "larger ovals alternating with small round brilliants in shared prongs, a pulse of long and short sparkle around the arm",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Paloma Oval Alternating Tennis Bracelet: larger ovals alternating with small round brilliants in shared prongs, a pulse of long and short sparkle around the arm, with approximately 4.50 total carats of diamonds.",
    "desc": "The Paloma Oval Alternating Tennis Bracelet features larger ovals alternating with small round brilliants in shared prongs, a pulse of long and short sparkle around the arm. A reference design with approximately 4.50 total carats of mixed-cut diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "larger ovals alternating with small round brilliants in shared prongs, a pulse of long and short sparkle around the arm; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Paloma Oval Alternating Tennis Bracelet; larger ovals alternating with small round brilliants in shared prongs, a pulse of long and short sparkle around the arm; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the mixed-cut diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.50 ct of mixed-cut-cut colourless white diamonds, all the same size"
  },
  {
    "id": "rosetta-emerald-alternating-tennis-bracelet",
    "sku": "BR-042",
    "name": "Rosetta Emerald Alternating Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "tennis",
      "alternating"
    ],
    "shape": None,
    "goldG": 10.0,
    "widthMm": 3.8,
    "accentCtw": 5.0,
    "labor": 465.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "emerald cuts separated by north-south marquise, the soft points breaking up the straight edges in an elegant alternation",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rosetta Emerald Alternating Tennis Bracelet: emerald cuts separated by north-south marquise, the soft points breaking up the straight edges in an elegant alternation, with approximately 5.00 total carats of diamonds.",
    "desc": "The Rosetta Emerald Alternating Tennis Bracelet features emerald cuts separated by north-south marquise, the soft points breaking up the straight edges in an elegant alternation. A reference design with approximately 5.00 total carats of mixed-cut diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "emerald cuts separated by north-south marquise, the soft points breaking up the straight edges in an elegant alternation; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Rosetta Emerald Alternating Tennis Bracelet; emerald cuts separated by north-south marquise, the soft points breaking up the straight edges in an elegant alternation; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the mixed-cut diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of mixed-cut-cut colourless white diamonds, all the same size"
  },
  {
    "id": "simone-double-row-tennis-bracelet",
    "sku": "BR-043",
    "name": "Simone Double-Row Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "double-row",
      "bold"
    ],
    "shape": "Round",
    "goldG": 16.0,
    "widthMm": 5.5,
    "accentCtw": 8.0,
    "labor": 510.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two rows of round brilliants in shared prongs offset like brickwork, a wide flat band that sparkles edge to edge",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Simone Double-Row Tennis Bracelet: two rows of round brilliants in shared prongs offset like brickwork, a wide flat band that sparkles edge to edge, with approximately 8.00 total carats of diamonds.",
    "desc": "The Simone Double-Row Tennis Bracelet features two rows of round brilliants in shared prongs offset like brickwork, a wide flat band that sparkles edge to edge. A reference design with approximately 8.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "two rows of round brilliants in shared prongs offset like brickwork, a wide flat band that sparkles edge to edge; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Simone Double-Row Tennis Bracelet; two rows of round brilliants in shared prongs offset like brickwork, a wide flat band that sparkles edge to edge; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 8.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "thea-double-row-bezel-tennis-bracelet",
    "sku": "BR-044",
    "name": "Thea Double-Row Bezel Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "double-row",
      "bezel"
    ],
    "shape": "Round",
    "goldG": 17.0,
    "widthMm": 5.0,
    "accentCtw": 5.0,
    "labor": 465.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "two parallel lines of bezel-set rounds on hinged plates, the rims forming a honeycomb of polished gold between stones",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Thea Double-Row Bezel Tennis Bracelet: two parallel lines of bezel-set rounds on hinged plates, the rims forming a honeycomb of polished gold between stones, with approximately 5.00 total carats of diamonds.",
    "desc": "The Thea Double-Row Bezel Tennis Bracelet features two parallel lines of bezel-set rounds on hinged plates, the rims forming a honeycomb of polished gold between stones. A reference design with approximately 5.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "two parallel lines of bezel-set rounds on hinged plates, the rims forming a honeycomb of polished gold between stones; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Thea Double-Row Bezel Tennis Bracelet; two parallel lines of bezel-set rounds on hinged plates, the rims forming a honeycomb of polished gold between stones; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "violette-triple-row-pave-tennis-bracelet",
    "sku": "BR-045",
    "name": "Violette Triple-Row Pave Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "triple-row",
      "pave",
      "bold"
    ],
    "shape": "Round",
    "goldG": 18.0,
    "widthMm": 6.0,
    "accentCtw": 4.0,
    "labor": 450.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "three rows of tiny rounds bead-set across hinged plates, a flexible diamond strap finished with polished side rails",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Violette Triple-Row Pave Tennis Bracelet: three rows of tiny rounds bead-set across hinged plates, a flexible diamond strap finished with polished side rails, with approximately 4.00 total carats of diamonds.",
    "desc": "The Violette Triple-Row Pave Tennis Bracelet features three rows of tiny rounds bead-set across hinged plates, a flexible diamond strap finished with polished side rails. A reference design with approximately 4.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "three rows of tiny rounds bead-set across hinged plates, a flexible diamond strap finished with polished side rails; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Violette Triple-Row Pave Tennis Bracelet; three rows of tiny rounds bead-set across hinged plates, a flexible diamond strap finished with polished side rails; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "adelaide-oval-graduated-tennis-bracelet",
    "sku": "BR-046",
    "name": "Adelaide Oval Graduated Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "tennis",
      "graduated"
    ],
    "shape": "Oval",
    "goldG": 12.0,
    "widthMm": 4.5,
    "accentCtw": 6.0,
    "labor": 440.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "ovals growing from 3 mm at the clasp to 6 mm at the centre, a crescendo of elongated stones in four-prong baskets",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Adelaide Oval Graduated Tennis Bracelet: ovals growing from 3 mm at the clasp to 6 mm at the centre, a crescendo of elongated stones in four-prong baskets, with approximately 6.00 total carats of diamonds.",
    "desc": "The Adelaide Oval Graduated Tennis Bracelet features ovals growing from 3 mm at the clasp to 6 mm at the centre, a crescendo of elongated stones in four-prong baskets. A reference design with approximately 6.00 total carats of oval diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "ovals growing from 3 mm at the clasp to 6 mm at the centre, a crescendo of elongated stones in four-prong baskets; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Adelaide Oval Graduated Tennis Bracelet; ovals growing from 3 mm at the clasp to 6 mm at the centre, a crescendo of elongated stones in four-prong baskets; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the oval diamonds to scale. Not an existing item photo.",
    "render": "set with about 6.00 ct of oval-cut colourless white diamonds, all the same size, every stone a OVAL cut, none round"
  },
  {
    "id": "bettina-pear-graduated-tennis-bracelet",
    "sku": "BR-047",
    "name": "Bettina Pear Graduated Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "tennis",
      "graduated"
    ],
    "shape": "Pear",
    "goldG": 12.0,
    "widthMm": 4.8,
    "accentCtw": 6.0,
    "labor": 440.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "pears swelling in size toward the centre of the wrist and tapering to the clasp, all points facing the same way",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Bettina Pear Graduated Tennis Bracelet: pears swelling in size toward the centre of the wrist and tapering to the clasp, all points facing the same way, with approximately 6.00 total carats of diamonds.",
    "desc": "The Bettina Pear Graduated Tennis Bracelet features pears swelling in size toward the centre of the wrist and tapering to the clasp, all points facing the same way. A reference design with approximately 6.00 total carats of pear diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "pears swelling in size toward the centre of the wrist and tapering to the clasp, all points facing the same way; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Bettina Pear Graduated Tennis Bracelet; pears swelling in size toward the centre of the wrist and tapering to the clasp, all points facing the same way; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 6.00 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "claudette-baguette-channel-bracelet",
    "sku": "BR-048",
    "name": "Claudette Baguette Channel Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "baguette",
      "channel"
    ],
    "shape": None,
    "goldG": 12.0,
    "widthMm": 3.5,
    "accentCtw": 4.0,
    "labor": 410.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "straight baguettes set side by side in one continuous channel with no prongs, a flat ribbon of frosted glass edged in gold",
    "clasp": "Hidden box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Claudette Baguette Channel Bracelet: straight baguettes set side by side in one continuous channel with no prongs, a flat ribbon of frosted glass edged in gold, with approximately 4.00 total carats of diamonds.",
    "desc": "The Claudette Baguette Channel Bracelet features straight baguettes set side by side in one continuous channel with no prongs, a flat ribbon of frosted glass edged in gold. A reference design with approximately 4.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "straight baguettes set side by side in one continuous channel with no prongs, a flat ribbon of frosted glass edged in gold; flexible hinged links; stones matched for size and colour; secure clasp",
    "prompt": "Product studio render brief: Claudette Baguette Channel Bracelet; straight baguettes set side by side in one continuous channel with no prongs, a flat ribbon of frosted glass edged in gold; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 4.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "emmeline-princess-channel-tennis-bracelet",
    "sku": "BR-049",
    "name": "Emmeline Princess Channel Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "princess",
      "tennis",
      "channel"
    ],
    "shape": "Princess",
    "goldG": 12.0,
    "widthMm": 3.4,
    "accentCtw": 5.0,
    "labor": 425.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "princess cuts channel-set edge to edge with no visible prongs, an invisible mosaic of squares inside two polished rails",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Emmeline Princess Channel Tennis Bracelet: princess cuts channel-set edge to edge with no visible prongs, an invisible mosaic of squares inside two polished rails, with approximately 5.00 total carats of diamonds.",
    "desc": "The Emmeline Princess Channel Tennis Bracelet features princess cuts channel-set edge to edge with no visible prongs, an invisible mosaic of squares inside two polished rails. A reference design with approximately 5.00 total carats of princess diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "princess cuts channel-set edge to edge with no visible prongs, an invisible mosaic of squares inside two polished rails; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Emmeline Princess Channel Tennis Bracelet; princess cuts channel-set edge to edge with no visible prongs, an invisible mosaic of squares inside two polished rails; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the princess diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of princess-cut colourless white diamonds, all the same size, every stone a PRINCESS cut, none round"
  },
  {
    "id": "flavia-daisy-cluster-bracelet",
    "sku": "BR-050",
    "name": "Flavia Daisy Cluster Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "cluster",
      "flower"
    ],
    "shape": "Round",
    "goldG": 14.0,
    "widthMm": 6.5,
    "accentCtw": 3.5,
    "labor": 442.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "each link a seven-stone daisy, one round brilliant ringed by six, the blossoms touching to form a lace garland",
    "clasp": "Hidden box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Flavia Daisy Cluster Bracelet: each link a seven-stone daisy, one round brilliant ringed by six, the blossoms touching to form a lace garland, with approximately 3.50 total carats of diamonds.",
    "desc": "The Flavia Daisy Cluster Bracelet features each link a seven-stone daisy, one round brilliant ringed by six, the blossoms touching to form a lace garland. A reference design with approximately 3.50 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "each link a seven-stone daisy, one round brilliant ringed by six, the blossoms touching to form a lace garland; flexible hinged links; stones matched for size and colour; secure clasp",
    "prompt": "Product studio render brief: Flavia Daisy Cluster Bracelet; each link a seven-stone daisy, one round brilliant ringed by six, the blossoms touching to form a lace garland; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 3.50 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "gloriana-pear-petal-cluster-bracelet",
    "sku": "BR-051",
    "name": "Gloriana Pear Petal Cluster Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "cluster",
      "flower"
    ],
    "shape": "Pear",
    "goldG": 15.0,
    "widthMm": 7.0,
    "accentCtw": 5.0,
    "labor": 465.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "five pears set point-in around a small round centre make a petal flower in each link, hinged tightly for a floral band",
    "clasp": "Hidden box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Gloriana Pear Petal Cluster Bracelet: five pears set point-in around a small round centre make a petal flower in each link, hinged tightly for a floral band, with approximately 5.00 total carats of diamonds.",
    "desc": "The Gloriana Pear Petal Cluster Bracelet features five pears set point-in around a small round centre make a petal flower in each link, hinged tightly for a floral band. A reference design with approximately 5.00 total carats of pear diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "five pears set point-in around a small round centre make a petal flower in each link, hinged tightly for a floral band; flexible hinged links; stones matched for size and colour; secure clasp",
    "prompt": "Product studio render brief: Gloriana Pear Petal Cluster Bracelet; five pears set point-in around a small round centre make a petal flower in each link, hinged tightly for a floral band; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 5.00 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "hermione-s-link-tennis-bracelet",
    "sku": "BR-052",
    "name": "Hermione S-Link Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "s-link"
    ],
    "shape": "Round",
    "goldG": 11.0,
    "widthMm": 4.0,
    "accentCtw": 3.0,
    "labor": 395.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round brilliants seated in soft S-curved links that nest into one another, a wavy serpent of sparkle instead of a straight line",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Hermione S-Link Tennis Bracelet: round brilliants seated in soft S-curved links that nest into one another, a wavy serpent of sparkle instead of a straight line, with approximately 3.00 total carats of diamonds.",
    "desc": "The Hermione S-Link Tennis Bracelet features round brilliants seated in soft S-curved links that nest into one another, a wavy serpent of sparkle instead of a straight line. A reference design with approximately 3.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "round brilliants seated in soft S-curved links that nest into one another, a wavy serpent of sparkle instead of a straight line; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Hermione S-Link Tennis Bracelet; round brilliants seated in soft S-curved links that nest into one another, a wavy serpent of sparkle instead of a straight line; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 3.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "liliane-bubble-tennis-bracelet",
    "sku": "BR-053",
    "name": "Liliane Bubble Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "bubble",
      "bezel"
    ],
    "shape": "Round",
    "goldG": 13.0,
    "widthMm": 4.5,
    "accentCtw": 3.5,
    "labor": 402.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "rounds in domed round bezels of two alternating sizes, large bubble small bubble, a playful bobbly line of gold",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Liliane Bubble Tennis Bracelet: rounds in domed round bezels of two alternating sizes, large bubble small bubble, a playful bobbly line of gold, with approximately 3.50 total carats of diamonds.",
    "desc": "The Liliane Bubble Tennis Bracelet features rounds in domed round bezels of two alternating sizes, large bubble small bubble, a playful bobbly line of gold. A reference design with approximately 3.50 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "rounds in domed round bezels of two alternating sizes, large bubble small bubble, a playful bobbly line of gold; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Liliane Bubble Tennis Bracelet; rounds in domed round bezels of two alternating sizes, large bubble small bubble, a playful bobbly line of gold; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 3.50 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "mireille-buttercup-tennis-bracelet",
    "sku": "BR-054",
    "name": "Mireille Buttercup Tennis Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "flower"
    ],
    "shape": "Round",
    "goldG": 11.0,
    "widthMm": 4.0,
    "accentCtw": 3.0,
    "labor": 435.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "rounds held in scalloped buttercup cups with high petal-shaped prongs, the settings themselves catching light like tiny gold flowers",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Mireille Buttercup Tennis Bracelet: rounds held in scalloped buttercup cups with high petal-shaped prongs, the settings themselves catching light like tiny gold flowers, with approximately 3.00 total carats of diamonds.",
    "desc": "The Mireille Buttercup Tennis Bracelet features rounds held in scalloped buttercup cups with high petal-shaped prongs, the settings themselves catching light like tiny gold flowers. A reference design with approximately 3.00 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "rounds held in scalloped buttercup cups with high petal-shaped prongs, the settings themselves catching light like tiny gold flowers; flexible hinged links; stones matched for size and colour; box clasp with safety catch",
    "prompt": "Product studio render brief: Mireille Buttercup Tennis Bracelet; rounds held in scalloped buttercup cups with high petal-shaped prongs, the settings themselves catching light like tiny gold flowers; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 3.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "ottilie-half-tennis-half-chain-bracelet",
    "sku": "BR-055",
    "name": "Ottilie Half-Tennis Half-Chain Bracelet",
    "cat": "bracelets",
    "type": "bracelet",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "half-tennis",
      "tennis"
    ],
    "shape": "Round",
    "goldG": 6.5,
    "widthMm": 3.0,
    "accentCtw": 2.5,
    "labor": 387.5,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "7 in": 0.933333,
        "7.5 in": 1.0,
        "8 in": 1.066667
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "half the length a four-prong tennis line, the other half a slim cable chain, worn with the diamonds across the top of the wrist",
    "clasp": "Hidden box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ottilie Half-Tennis Half-Chain Bracelet: half the length a four-prong tennis line, the other half a slim cable chain, worn with the diamonds across the top of the wrist, with approximately 2.50 total carats of diamonds.",
    "desc": "The Ottilie Half-Tennis Half-Chain Bracelet features half the length a four-prong tennis line, the other half a slim cable chain, worn with the diamonds across the top of the wrist. A reference design with approximately 2.50 total carats of round diamonds draws a continuous line of light around the wrist. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Standard lengths: 7, 7.5 or 8 inches.",
    "brief": "half the length a four-prong tennis line, the other half a slim cable chain, worn with the diamonds across the top of the wrist; flexible hinged links; stones matched for size and colour; secure clasp",
    "prompt": "Product studio render brief: Ottilie Half-Tennis Half-Chain Bracelet; half the length a four-prong tennis line, the other half a slim cable chain, worn with the diamonds across the top of the wrist; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 2.50 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "perpetua-tennis-necklace",
    "sku": "CH-021",
    "name": "Perpetua Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis"
    ],
    "shape": "Round",
    "goldG": 18.0,
    "widthMm": 3.5,
    "accentCtw": 10.0,
    "labor": 500.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a continuous run of equal round diamonds, each in its own four-prong box link, hinged so the strand drapes flat around the collarbone",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Perpetua Tennis Necklace: a continuous run of equal round diamonds, each in its own four-prong box link, hinged so the strand drapes flat around the collarbone, with approximately 10.00 total carats of diamonds.",
    "desc": "The Perpetua Tennis Necklace features a continuous run of equal round diamonds, each in its own four-prong box link, hinged so the strand drapes flat around the collarbone. A reference design with approximately 10.00 total carats of round diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "a continuous run of equal round diamonds, each in its own four-prong box link, hinged so the strand drapes flat around the collarbone",
    "prompt": "Product studio render brief: Perpetua Tennis Necklace; a continuous run of equal round diamonds, each in its own four-prong box link, hinged so the strand drapes flat around the collarbone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 10.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "quenby-three-prong-tennis-necklace",
    "sku": "CH-022",
    "name": "Quenby Three-Prong Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis"
    ],
    "shape": "Round",
    "goldG": 16.0,
    "widthMm": 3.3,
    "accentCtw": 9.0,
    "labor": 488.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round diamonds held by three slim prongs apiece so the links read as a near-unbroken line of stones with very little visible metal",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Quenby Three-Prong Tennis Necklace: round diamonds held by three slim prongs apiece so the links read as a near-unbroken line of stones with very little visible metal, with approximately 9.00 total carats of diamonds.",
    "desc": "The Quenby Three-Prong Tennis Necklace features round diamonds held by three slim prongs apiece so the links read as a near-unbroken line of stones with very little visible metal. A reference design with approximately 9.00 total carats of round diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "round diamonds held by three slim prongs apiece so the links read as a near-unbroken line of stones with very little visible metal",
    "prompt": "Product studio render brief: Quenby Three-Prong Tennis Necklace; round diamonds held by three slim prongs apiece so the links read as a near-unbroken line of stones with very little visible metal; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 9.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "rafaela-pear-tennis-necklace",
    "sku": "CH-023",
    "name": "Rafaela Pear Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "pear",
      "tennis"
    ],
    "shape": "Pear",
    "goldG": 16.5,
    "widthMm": 4.0,
    "accentCtw": 9.0,
    "labor": 488.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "pear diamonds all pointing the same direction around the neck, each cradled in three prongs with one claw capping the tip",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rafaela Pear Tennis Necklace: pear diamonds all pointing the same direction around the neck, each cradled in three prongs with one claw capping the tip, with approximately 9.00 total carats of diamonds.",
    "desc": "The Rafaela Pear Tennis Necklace features pear diamonds all pointing the same direction around the neck, each cradled in three prongs with one claw capping the tip. A reference design with approximately 9.00 total carats of pear diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "pear diamonds all pointing the same direction around the neck, each cradled in three prongs with one claw capping the tip",
    "prompt": "Product studio render brief: Rafaela Pear Tennis Necklace; pear diamonds all pointing the same direction around the neck, each cradled in three prongs with one claw capping the tip; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the pear diamonds to scale. Not an existing item photo.",
    "render": "set with about 9.00 ct of pear-cut colourless white diamonds, all the same size, every stone a PEAR cut, none round"
  },
  {
    "id": "sidonie-emerald-tennis-necklace",
    "sku": "CH-024",
    "name": "Sidonie Emerald Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "emerald",
      "tennis"
    ],
    "shape": "Emerald",
    "goldG": 19.0,
    "widthMm": 3.8,
    "accentCtw": 10.0,
    "labor": 500.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "step-cut emerald diamonds set lengthwise end to end, four corner prongs on each, so the strand looks like a ribbon of glassy rectangles",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Sidonie Emerald Tennis Necklace: step-cut emerald diamonds set lengthwise end to end, four corner prongs on each, so the strand looks like a ribbon of glassy rectangles, with approximately 10.00 total carats of diamonds.",
    "desc": "The Sidonie Emerald Tennis Necklace features step-cut emerald diamonds set lengthwise end to end, four corner prongs on each, so the strand looks like a ribbon of glassy rectangles. A reference design with approximately 10.00 total carats of emerald diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "step-cut emerald diamonds set lengthwise end to end, four corner prongs on each, so the strand looks like a ribbon of glassy rectangles",
    "prompt": "Product studio render brief: Sidonie Emerald Tennis Necklace; step-cut emerald diamonds set lengthwise end to end, four corner prongs on each, so the strand looks like a ribbon of glassy rectangles; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the emerald diamonds to scale. Not an existing item photo.",
    "render": "set with about 10.00 ct of emerald-cut colourless white diamonds, all the same size, every stone a EMERALD cut, none round"
  },
  {
    "id": "tess-oval-tennis-necklace",
    "sku": "CH-025",
    "name": "Tess Oval Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "oval",
      "tennis"
    ],
    "shape": "Oval",
    "goldG": 17.0,
    "widthMm": 3.8,
    "accentCtw": 9.5,
    "labor": 494.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "ovals set upright and touching, four prongs each on thin rails, giving a soft scalloped edge along both sides of the strand",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Tess Oval Tennis Necklace: ovals set upright and touching, four prongs each on thin rails, giving a soft scalloped edge along both sides of the strand, with approximately 9.50 total carats of diamonds.",
    "desc": "The Tess Oval Tennis Necklace features ovals set upright and touching, four prongs each on thin rails, giving a soft scalloped edge along both sides of the strand. A reference design with approximately 9.50 total carats of oval diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "ovals set upright and touching, four prongs each on thin rails, giving a soft scalloped edge along both sides of the strand",
    "prompt": "Product studio render brief: Tess Oval Tennis Necklace; ovals set upright and touching, four prongs each on thin rails, giving a soft scalloped edge along both sides of the strand; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the oval diamonds to scale. Not an existing item photo.",
    "render": "set with about 9.50 ct of oval-cut colourless white diamonds, all the same size, every stone a OVAL cut, none round"
  },
  {
    "id": "ursuline-graduated-riviera-tennis-necklace",
    "sku": "CH-026",
    "name": "Ursuline Graduated Riviera Tennis Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "tennis",
      "riviera",
      "graduated"
    ],
    "shape": "Round",
    "goldG": 15.0,
    "widthMm": 4.0,
    "accentCtw": 8.0,
    "labor": 476.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "round diamonds that swell from tiny stones at the clasp to the largest at the centre front, each in a four-prong box link",
    "clasp": "Box clasp with safety catch",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ursuline Graduated Riviera Tennis Necklace: round diamonds that swell from tiny stones at the clasp to the largest at the centre front, each in a four-prong box link, with approximately 8.00 total carats of diamonds.",
    "desc": "The Ursuline Graduated Riviera Tennis Necklace features round diamonds that swell from tiny stones at the clasp to the largest at the centre front, each in a four-prong box link. A reference design with approximately 8.00 total carats of round diamonds draws a continuous line of light around the neck. Select lab-grown or natural diamonds and 10K, 14K or 18K solid gold. Exact carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "round diamonds that swell from tiny stones at the clasp to the largest at the centre front, each in a four-prong box link",
    "prompt": "Product studio render brief: Ursuline Graduated Riviera Tennis Necklace; round diamonds that swell from tiny stones at the clasp to the largest at the centre front, each in a four-prong box link; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show the round diamonds to scale. Not an existing item photo.",
    "render": "set with about 8.00 ct of round-cut colourless white diamonds, all the same size"
  },
  {
    "id": "vienna-cushion-jewelled-bail-pendant",
    "sku": "CH-027",
    "name": "Vienna Cushion Jewelled Bail Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "cushion",
      "pendant",
      "solitaire"
    ],
    "shape": "Cushion",
    "goldG": 3.2,
    "widthMm": 1.0,
    "accentCtw": 0.05,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a cushion in four prongs hanging from a small square bail that carries one tiny round diamond, a geometric accent above the stone",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Vienna Cushion Jewelled Bail Pendant: a cushion in four prongs hanging from a small square bail that carries one tiny round diamond, a geometric accent above the stone. Choose your gold purity and a 0.5–2 ct cushion-cut diamond.",
    "desc": "The Vienna Cushion Jewelled Bail Pendant brings a cushion in four prongs hanging from a small square bail that carries one tiny round diamond, a geometric accent above the stone to a distinctive fine-jewelry silhouette. The cushion-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a cushion in four prongs hanging from a small square bail that carries one tiny round diamond, a geometric accent above the stone",
    "prompt": "Product studio render brief: Vienna Cushion Jewelled Bail Pendant; a cushion in four prongs hanging from a small square bail that carries one tiny round diamond, a geometric accent above the stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show cushion diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single cushion-cut 0.75 carat white diamond as the featured stone, and about 0.05 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "wren-radiant-sideways-pendant",
    "sku": "CH-028",
    "name": "Wren Radiant Sideways Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "radiant",
      "pendant",
      "solitaire",
      "east-west"
    ],
    "shape": "Radiant",
    "goldG": 3.2,
    "widthMm": 1.0,
    "accentCtw": 0.05,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a radiant turned on its side in four prongs, suspended from a squared bail set with a single accent stone",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Wren Radiant Sideways Pendant: a radiant turned on its side in four prongs, suspended from a squared bail set with a single accent stone. Choose your gold purity and a 0.5–2 ct radiant-cut diamond.",
    "desc": "The Wren Radiant Sideways Pendant brings a radiant turned on its side in four prongs, suspended from a squared bail set with a single accent stone to a distinctive fine-jewelry silhouette. The radiant-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a radiant turned on its side in four prongs, suspended from a squared bail set with a single accent stone",
    "prompt": "Product studio render brief: Wren Radiant Sideways Pendant; a radiant turned on its side in four prongs, suspended from a squared bail set with a single accent stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show radiant diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single radiant-cut 0.75 carat white diamond as the featured stone, and about 0.05 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "ysolde-asscher-v-bail-pendant",
    "sku": "CH-029",
    "name": "Ysolde Asscher V Bail Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "asscher",
      "pendant",
      "solitaire"
    ],
    "shape": "Asscher",
    "goldG": 3.0,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an asscher in a classic four-prong basket with a split V bail that closes just above the stone, nothing else on show",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ysolde Asscher V Bail Pendant: an asscher in a classic four-prong basket with a split V bail that closes just above the stone, nothing else on show. Choose your gold purity and a 0.5–2 ct asscher-cut diamond.",
    "desc": "The Ysolde Asscher V Bail Pendant brings an asscher in a classic four-prong basket with a split V bail that closes just above the stone, nothing else on show to a distinctive fine-jewelry silhouette. The asscher-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an asscher in a classic four-prong basket with a split V bail that closes just above the stone, nothing else on show",
    "prompt": "Product studio render brief: Ysolde Asscher V Bail Pendant; an asscher in a classic four-prong basket with a split V bail that closes just above the stone, nothing else on show; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show asscher diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single asscher-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "zelie-princess-floating-pendant",
    "sku": "CH-030",
    "name": "Zelie Princess Floating Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "princess",
      "pendant",
      "solitaire"
    ],
    "shape": "Princess",
    "goldG": 2.8,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a princess in a four-prong basket with the chain soldered to either side, no bail, so the square floats flat against the skin",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Zelie Princess Floating Pendant: a princess in a four-prong basket with the chain soldered to either side, no bail, so the square floats flat against the skin. Choose your gold purity and a 0.5–2 ct princess-cut diamond.",
    "desc": "The Zelie Princess Floating Pendant brings a princess in a four-prong basket with the chain soldered to either side, no bail, so the square floats flat against the skin to a distinctive fine-jewelry silhouette. The princess-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a princess in a four-prong basket with the chain soldered to either side, no bail, so the square floats flat against the skin",
    "prompt": "Product studio render brief: Zelie Princess Floating Pendant; a princess in a four-prong basket with the chain soldered to either side, no bail, so the square floats flat against the skin; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show princess diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single princess-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "anouk-pear-sideways-float-pendant",
    "sku": "CH-031",
    "name": "Anouk Pear Sideways Float Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "pendant",
      "solitaire",
      "east-west"
    ],
    "shape": "Pear",
    "goldG": 2.8,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a pear laid horizontally with its point to one side, held by four prongs and strung through the basket so it sits level",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Anouk Pear Sideways Float Pendant: a pear laid horizontally with its point to one side, held by four prongs and strung through the basket so it sits level. Choose your gold purity and a 0.5–2 ct pear-cut diamond.",
    "desc": "The Anouk Pear Sideways Float Pendant brings a pear laid horizontally with its point to one side, held by four prongs and strung through the basket so it sits level to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a pear laid horizontally with its point to one side, held by four prongs and strung through the basket so it sits level",
    "prompt": "Product studio render brief: Anouk Pear Sideways Float Pendant; a pear laid horizontally with its point to one side, held by four prongs and strung through the basket so it sits level; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single pear-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "brigitte-marquise-sideways-float-pendant",
    "sku": "CH-032",
    "name": "Brigitte Marquise Sideways Float Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "marquise",
      "pendant",
      "solitaire",
      "east-west"
    ],
    "shape": "Marquise",
    "goldG": 2.8,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a marquise lying east-west on the chain with two prongs capping the points, the chain running straight out of each tip",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Brigitte Marquise Sideways Float Pendant: a marquise lying east-west on the chain with two prongs capping the points, the chain running straight out of each tip. Choose your gold purity and a 0.5–2 ct marquise-cut diamond.",
    "desc": "The Brigitte Marquise Sideways Float Pendant brings a marquise lying east-west on the chain with two prongs capping the points, the chain running straight out of each tip to a distinctive fine-jewelry silhouette. The marquise-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a marquise lying east-west on the chain with two prongs capping the points, the chain running straight out of each tip",
    "prompt": "Product studio render brief: Brigitte Marquise Sideways Float Pendant; a marquise lying east-west on the chain with two prongs capping the points, the chain running straight out of each tip; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show marquise diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single marquise-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "cecile-oval-scalloped-basket-pendant",
    "sku": "CH-033",
    "name": "Cecile Oval Scalloped Basket Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "pendant",
      "solitaire"
    ],
    "shape": "Oval",
    "goldG": 3.1,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an oval held by single prongs joined with a low, wavy scalloped basket that shows most of the stone from the side",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Cecile Oval Scalloped Basket Pendant: an oval held by single prongs joined with a low, wavy scalloped basket that shows most of the stone from the side. Choose your gold purity and a 0.5–2 ct oval-cut diamond.",
    "desc": "The Cecile Oval Scalloped Basket Pendant brings an oval held by single prongs joined with a low, wavy scalloped basket that shows most of the stone from the side to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an oval held by single prongs joined with a low, wavy scalloped basket that shows most of the stone from the side",
    "prompt": "Product studio render brief: Cecile Oval Scalloped Basket Pendant; an oval held by single prongs joined with a low, wavy scalloped basket that shows most of the stone from the side; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single oval-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "desiree-emerald-double-claw-pendant",
    "sku": "CH-034",
    "name": "Desiree Emerald Double Claw Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "pendant",
      "solitaire"
    ],
    "shape": "Emerald",
    "goldG": 3.3,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an emerald cut gripped by paired claws at each corner, the pairs tied together by a thin scalloped rail outlining the stone",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Desiree Emerald Double Claw Pendant: an emerald cut gripped by paired claws at each corner, the pairs tied together by a thin scalloped rail outlining the stone. Choose your gold purity and a 0.5–2 ct emerald-cut diamond.",
    "desc": "The Desiree Emerald Double Claw Pendant brings an emerald cut gripped by paired claws at each corner, the pairs tied together by a thin scalloped rail outlining the stone to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an emerald cut gripped by paired claws at each corner, the pairs tied together by a thin scalloped rail outlining the stone",
    "prompt": "Product studio render brief: Desiree Emerald Double Claw Pendant; an emerald cut gripped by paired claws at each corner, the pairs tied together by a thin scalloped rail outlining the stone; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single emerald-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "eugenie-heart-open-claw-pendant",
    "sku": "CH-035",
    "name": "Eugenie Heart Open Claw Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "heart",
      "pendant",
      "solitaire"
    ],
    "shape": "Heart",
    "goldG": 3.0,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a heart held only by four pairs of fine claws with completely open sides, so light enters from every angle, on a plain bail",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Eugenie Heart Open Claw Pendant: a heart held only by four pairs of fine claws with completely open sides, so light enters from every angle, on a plain bail. Choose your gold purity and a 0.5–2 ct heart-cut diamond.",
    "desc": "The Eugenie Heart Open Claw Pendant brings a heart held only by four pairs of fine claws with completely open sides, so light enters from every angle, on a plain bail to a distinctive fine-jewelry silhouette. The heart-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a heart held only by four pairs of fine claws with completely open sides, so light enters from every angle, on a plain bail",
    "prompt": "Product studio render brief: Eugenie Heart Open Claw Pendant; a heart held only by four pairs of fine claws with completely open sides, so light enters from every angle, on a plain bail; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show heart diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single heart-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "fabienne-oval-pave-bail-pendant",
    "sku": "CH-036",
    "name": "Fabienne Oval Pave Bail Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "pendant",
      "solitaire",
      "pave"
    ],
    "shape": "Oval",
    "goldG": 3.3,
    "widthMm": 1.0,
    "accentCtw": 0.1,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an oval in four prongs below a split V bail whose two arms are each lined with tiny pave diamonds leading up to the chain",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Fabienne Oval Pave Bail Pendant: an oval in four prongs below a split V bail whose two arms are each lined with tiny pave diamonds leading up to the chain. Choose your gold purity and a 0.5–2 ct oval-cut diamond.",
    "desc": "The Fabienne Oval Pave Bail Pendant brings an oval in four prongs below a split V bail whose two arms are each lined with tiny pave diamonds leading up to the chain to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an oval in four prongs below a split V bail whose two arms are each lined with tiny pave diamonds leading up to the chain",
    "prompt": "Product studio render brief: Fabienne Oval Pave Bail Pendant; an oval in four prongs below a split V bail whose two arms are each lined with tiny pave diamonds leading up to the chain; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single oval-cut 0.75 carat white diamond as the featured stone, and about 0.10 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "galatea-pear-pave-bail-pendant",
    "sku": "CH-037",
    "name": "Galatea Pear Pave Bail Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "pendant",
      "solitaire",
      "pave",
      "drop"
    ],
    "shape": "Pear",
    "goldG": 3.3,
    "widthMm": 1.0,
    "accentCtw": 0.1,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a pear hanging point-down with a diamond-lined V bail above it, the sparkle of the bail echoing the stone's narrow top",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Galatea Pear Pave Bail Pendant: a pear hanging point-down with a diamond-lined V bail above it, the sparkle of the bail echoing the stone's narrow top. Choose your gold purity and a 0.5–2 ct pear-cut diamond.",
    "desc": "The Galatea Pear Pave Bail Pendant brings a pear hanging point-down with a diamond-lined V bail above it, the sparkle of the bail echoing the stone's narrow top to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a pear hanging point-down with a diamond-lined V bail above it, the sparkle of the bail echoing the stone's narrow top",
    "prompt": "Product studio render brief: Galatea Pear Pave Bail Pendant; a pear hanging point-down with a diamond-lined V bail above it, the sparkle of the bail echoing the stone's narrow top; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single pear-cut 0.75 carat white diamond as the featured stone, and about 0.10 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "hyacinth-oval-hidden-halo-pendant",
    "sku": "CH-038",
    "name": "Hyacinth Oval Hidden Halo Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "pendant",
      "halo"
    ],
    "shape": "Oval",
    "goldG": 3.8,
    "widthMm": 1.1,
    "accentCtw": 0.25,
    "labor": 340.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an oval ringed by a single row of small rounds with the bail tucked behind the halo, so it slides on the chain showing only diamonds",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Hyacinth Oval Hidden Halo Pendant: an oval ringed by a single row of small rounds with the bail tucked behind the halo, so it slides on the chain showing only diamonds. Choose your gold purity and a 0.5–2 ct oval-cut diamond.",
    "desc": "The Hyacinth Oval Hidden Halo Pendant brings an oval ringed by a single row of small rounds with the bail tucked behind the halo, so it slides on the chain showing only diamonds to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an oval ringed by a single row of small rounds with the bail tucked behind the halo, so it slides on the chain showing only diamonds",
    "prompt": "Product studio render brief: Hyacinth Oval Hidden Halo Pendant; an oval ringed by a single row of small rounds with the bail tucked behind the halo, so it slides on the chain showing only diamonds; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single oval-cut 0.75 carat white diamond as the featured stone, and about 0.25 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "ilaria-cushion-flower-halo-pendant",
    "sku": "CH-039",
    "name": "Ilaria Cushion Flower Halo Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "cushion",
      "pendant",
      "halo",
      "cluster"
    ],
    "shape": "Cushion",
    "goldG": 3.9,
    "widthMm": 1.1,
    "accentCtw": 0.35,
    "labor": 340.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a cushion surrounded by prong-set rounds in alternating large and small sizes that give the outline a petalled, flower-like edge",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Ilaria Cushion Flower Halo Pendant: a cushion surrounded by prong-set rounds in alternating large and small sizes that give the outline a petalled, flower-like edge. Choose your gold purity and a 0.5–2 ct cushion-cut diamond.",
    "desc": "The Ilaria Cushion Flower Halo Pendant brings a cushion surrounded by prong-set rounds in alternating large and small sizes that give the outline a petalled, flower-like edge to a distinctive fine-jewelry silhouette. The cushion-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a cushion surrounded by prong-set rounds in alternating large and small sizes that give the outline a petalled, flower-like edge",
    "prompt": "Product studio render brief: Ilaria Cushion Flower Halo Pendant; a cushion surrounded by prong-set rounds in alternating large and small sizes that give the outline a petalled, flower-like edge; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show cushion diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single cushion-cut 0.75 carat white diamond as the featured stone, and about 0.35 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "jacinthe-pear-flower-halo-pendant",
    "sku": "CH-040",
    "name": "Jacinthe Pear Flower Halo Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "pear",
      "pendant",
      "halo",
      "drop"
    ],
    "shape": "Pear",
    "goldG": 3.9,
    "widthMm": 1.1,
    "accentCtw": 0.35,
    "labor": 340.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a pear traced by alternating big and small round diamonds that follow its teardrop outline, the chain fixed at both shoulders",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Jacinthe Pear Flower Halo Pendant: a pear traced by alternating big and small round diamonds that follow its teardrop outline, the chain fixed at both shoulders. Choose your gold purity and a 0.5–2 ct pear-cut diamond.",
    "desc": "The Jacinthe Pear Flower Halo Pendant brings a pear traced by alternating big and small round diamonds that follow its teardrop outline, the chain fixed at both shoulders to a distinctive fine-jewelry silhouette. The pear-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a pear traced by alternating big and small round diamonds that follow its teardrop outline, the chain fixed at both shoulders",
    "prompt": "Product studio render brief: Jacinthe Pear Flower Halo Pendant; a pear traced by alternating big and small round diamonds that follow its teardrop outline, the chain fixed at both shoulders; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show pear diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single pear-cut 0.75 carat white diamond as the featured stone, and about 0.35 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "kerensa-radiant-chain-set-halo-pendant",
    "sku": "CH-041",
    "name": "Kerensa Radiant Chain-Set Halo Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "radiant",
      "pendant",
      "halo"
    ],
    "shape": "Radiant",
    "goldG": 3.8,
    "widthMm": 1.1,
    "accentCtw": 0.3,
    "labor": 340.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a radiant inside a pave halo that has the chain soldered to each side, keeping the squared-off halo centred and perfectly flat",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Kerensa Radiant Chain-Set Halo Pendant: a radiant inside a pave halo that has the chain soldered to each side, keeping the squared-off halo centred and perfectly flat. Choose your gold purity and a 0.5–2 ct radiant-cut diamond.",
    "desc": "The Kerensa Radiant Chain-Set Halo Pendant brings a radiant inside a pave halo that has the chain soldered to each side, keeping the squared-off halo centred and perfectly flat to a distinctive fine-jewelry silhouette. The radiant-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a radiant inside a pave halo that has the chain soldered to each side, keeping the squared-off halo centred and perfectly flat",
    "prompt": "Product studio render brief: Kerensa Radiant Chain-Set Halo Pendant; a radiant inside a pave halo that has the chain soldered to each side, keeping the squared-off halo centred and perfectly flat; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show radiant diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single radiant-cut 0.75 carat white diamond as the featured stone, and about 0.30 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "leticia-heart-chain-set-halo-pendant",
    "sku": "CH-042",
    "name": "Leticia Heart Chain-Set Halo Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "heart",
      "pendant",
      "halo"
    ],
    "shape": "Heart",
    "goldG": 3.8,
    "widthMm": 1.1,
    "accentCtw": 0.3,
    "labor": 340.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a heart framed by a close pave halo that follows the lobes and point, the chain anchored to the top of each lobe",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Leticia Heart Chain-Set Halo Pendant: a heart framed by a close pave halo that follows the lobes and point, the chain anchored to the top of each lobe. Choose your gold purity and a 0.5–2 ct heart-cut diamond.",
    "desc": "The Leticia Heart Chain-Set Halo Pendant brings a heart framed by a close pave halo that follows the lobes and point, the chain anchored to the top of each lobe to a distinctive fine-jewelry silhouette. The heart-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a heart framed by a close pave halo that follows the lobes and point, the chain anchored to the top of each lobe",
    "prompt": "Product studio render brief: Leticia Heart Chain-Set Halo Pendant; a heart framed by a close pave halo that follows the lobes and point, the chain anchored to the top of each lobe; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show heart diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single heart-cut 0.75 carat white diamond as the featured stone, and about 0.30 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "melisande-emerald-bezel-float-pendant",
    "sku": "CH-043",
    "name": "Melisande Emerald Bezel Float Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "pendant",
      "bezel",
      "solitaire"
    ],
    "shape": "Emerald",
    "goldG": 3.4,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an emerald cut wrapped in a smooth full bezel of polished gold with the chain attached at each short side, clean and protective",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Melisande Emerald Bezel Float Pendant: an emerald cut wrapped in a smooth full bezel of polished gold with the chain attached at each short side, clean and protective. Choose your gold purity and a 0.5–2 ct emerald-cut diamond.",
    "desc": "The Melisande Emerald Bezel Float Pendant brings an emerald cut wrapped in a smooth full bezel of polished gold with the chain attached at each short side, clean and protective to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an emerald cut wrapped in a smooth full bezel of polished gold with the chain attached at each short side, clean and protective",
    "prompt": "Product studio render brief: Melisande Emerald Bezel Float Pendant; an emerald cut wrapped in a smooth full bezel of polished gold with the chain attached at each short side, clean and protective; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single emerald-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "natalia-marquise-bezel-float-pendant",
    "sku": "CH-044",
    "name": "Natalia Marquise Bezel Float Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "marquise",
      "pendant",
      "bezel",
      "solitaire",
      "east-west"
    ],
    "shape": "Marquise",
    "goldG": 3.3,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a marquise fully bezel-set and worn sideways, the pointed ends of the bezel flowing straight into the chain on each side",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Natalia Marquise Bezel Float Pendant: a marquise fully bezel-set and worn sideways, the pointed ends of the bezel flowing straight into the chain on each side. Choose your gold purity and a 0.5–2 ct marquise-cut diamond.",
    "desc": "The Natalia Marquise Bezel Float Pendant brings a marquise fully bezel-set and worn sideways, the pointed ends of the bezel flowing straight into the chain on each side to a distinctive fine-jewelry silhouette. The marquise-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a marquise fully bezel-set and worn sideways, the pointed ends of the bezel flowing straight into the chain on each side",
    "prompt": "Product studio render brief: Natalia Marquise Bezel Float Pendant; a marquise fully bezel-set and worn sideways, the pointed ends of the bezel flowing straight into the chain on each side; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show marquise diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single marquise-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "orla-asscher-claw-rim-pendant",
    "sku": "CH-045",
    "name": "Orla Asscher Claw Rim Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "asscher",
      "pendant",
      "solitaire"
    ],
    "shape": "Asscher",
    "goldG": 3.0,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an asscher held by slim tapered claws rising from a fine wire rim, chain fixed to the rim so the square sits level with no bail",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Orla Asscher Claw Rim Pendant: an asscher held by slim tapered claws rising from a fine wire rim, chain fixed to the rim so the square sits level with no bail. Choose your gold purity and a 0.5–2 ct asscher-cut diamond.",
    "desc": "The Orla Asscher Claw Rim Pendant brings an asscher held by slim tapered claws rising from a fine wire rim, chain fixed to the rim so the square sits level with no bail to a distinctive fine-jewelry silhouette. The asscher-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an asscher held by slim tapered claws rising from a fine wire rim, chain fixed to the rim so the square sits level with no bail",
    "prompt": "Product studio render brief: Orla Asscher Claw Rim Pendant; an asscher held by slim tapered claws rising from a fine wire rim, chain fixed to the rim so the square sits level with no bail; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show asscher diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single asscher-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "pascale-round-claw-rim-pendant",
    "sku": "CH-046",
    "name": "Pascale Round Claw Rim Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "round",
      "pendant",
      "solitaire"
    ],
    "shape": "Round",
    "goldG": 3.0,
    "widthMm": 1.0,
    "accentCtw": 0.0,
    "labor": 260.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "a round brilliant pinned by four tapered claws on a fine wire rim, the chain attached to either side so it sits level with no bail",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Pascale Round Claw Rim Pendant: a round brilliant pinned by four tapered claws on a fine wire rim, the chain attached to either side so it sits level with no bail. Choose your gold purity and a 0.5–2 ct round-cut diamond.",
    "desc": "The Pascale Round Claw Rim Pendant brings a round brilliant pinned by four tapered claws on a fine wire rim, the chain attached to either side so it sits level with no bail to a distinctive fine-jewelry silhouette. The round-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "a round brilliant pinned by four tapered claws on a fine wire rim, the chain attached to either side so it sits level with no bail",
    "prompt": "Product studio render brief: Pascale Round Claw Rim Pendant; a round brilliant pinned by four tapered claws on a fine wire rim, the chain attached to either side so it sits level with no bail; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show round diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single round-cut 0.75 carat white diamond as the featured stone, and no other stones, hanging from a fine cable chain"
  },
  {
    "id": "rosalba-emerald-three-stone-pendant",
    "sku": "CH-047",
    "name": "Rosalba Emerald Three-Stone Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "emerald",
      "pendant",
      "three-stone"
    ],
    "shape": "Emerald",
    "goldG": 3.6,
    "widthMm": 1.2,
    "accentCtw": 0.5,
    "labor": 290.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an emerald cut flanked by two pears whose points face outward, the trio set in prongs as a gentle horizontal arc on the chain",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Rosalba Emerald Three-Stone Pendant: an emerald cut flanked by two pears whose points face outward, the trio set in prongs as a gentle horizontal arc on the chain. Choose your gold purity and a 0.5–2 ct emerald-cut diamond.",
    "desc": "The Rosalba Emerald Three-Stone Pendant brings an emerald cut flanked by two pears whose points face outward, the trio set in prongs as a gentle horizontal arc on the chain to a distinctive fine-jewelry silhouette. The emerald-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an emerald cut flanked by two pears whose points face outward, the trio set in prongs as a gentle horizontal arc on the chain",
    "prompt": "Product studio render brief: Rosalba Emerald Three-Stone Pendant; an emerald cut flanked by two pears whose points face outward, the trio set in prongs as a gentle horizontal arc on the chain; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show emerald diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single emerald-cut 0.75 carat white diamond as the featured stone, and about 0.50 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "solange-oval-three-stone-pendant",
    "sku": "CH-048",
    "name": "Solange Oval Three-Stone Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "oval",
      "pendant",
      "three-stone"
    ],
    "shape": "Oval",
    "goldG": 3.6,
    "widthMm": 1.2,
    "accentCtw": 0.5,
    "labor": 290.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "an upright oval between two outward-pointing pears, prong-set in a shallow curve with the chain running from the outer tips",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Solange Oval Three-Stone Pendant: an upright oval between two outward-pointing pears, prong-set in a shallow curve with the chain running from the outer tips. Choose your gold purity and a 0.5–2 ct oval-cut diamond.",
    "desc": "The Solange Oval Three-Stone Pendant brings an upright oval between two outward-pointing pears, prong-set in a shallow curve with the chain running from the outer tips to a distinctive fine-jewelry silhouette. The oval-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "an upright oval between two outward-pointing pears, prong-set in a shallow curve with the chain running from the outer tips",
    "prompt": "Product studio render brief: Solange Oval Three-Stone Pendant; an upright oval between two outward-pointing pears, prong-set in a shallow curve with the chain running from the outer tips; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show oval diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single oval-cut 0.75 carat white diamond as the featured stone, and about 0.50 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "thomasina-round-three-stone-pendant",
    "sku": "CH-049",
    "name": "Thomasina Round Three-Stone Pendant",
    "cat": "chains",
    "type": "pendant",
    "cls": "center",
    "tags": [
      "center",
      "diamond",
      "round",
      "pendant",
      "three-stone",
      "drop"
    ],
    "shape": "Round",
    "goldG": 3.0,
    "widthMm": 1.2,
    "accentCtw": 0.5,
    "labor": 290.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Value",
      "Natural Select",
      "Natural Premium"
    ],
    "carats": [
      0.5,
      0.75,
      1,
      1.5,
      2
    ],
    "setting": "three rounds stacked in a short vertical column, each prong-set, the bail hidden behind the top stone so only diamonds show",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Thomasina Round Three-Stone Pendant: three rounds stacked in a short vertical column, each prong-set, the bail hidden behind the top stone so only diamonds show. Choose your gold purity and a 0.5–2 ct round-cut diamond.",
    "desc": "The Thomasina Round Three-Stone Pendant brings three rounds stacked in a short vertical column, each prong-set, the bail hidden behind the top stone so only diamonds show to a distinctive fine-jewelry silhouette. The round-cut center stone is offered in 0.5, 0.75, 1, 1.5 and 2 carat choices, with separate lab-grown and natural diamond quality tiers. Made to order in 10K, 14K or 18K solid gold. In-between diamond sizes, exact grading, chain length and metal color are confirmed through a personal quote. Available lengths: 16, 18 or 20 inches.",
    "brief": "three rounds stacked in a short vertical column, each prong-set, the bail hidden behind the top stone so only diamonds show",
    "prompt": "Product studio render brief: Thomasina Round Three-Stone Pendant; three rounds stacked in a short vertical column, each prong-set, the bail hidden behind the top stone so only diamonds show; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show round diamond and accurate setting. Not an existing item photo.",
    "render": "a pendant with a single round-cut 0.75 carat white diamond as the featured stone, and about 0.50 ct of small round accent diamonds, hanging from a fine cable chain"
  },
  {
    "id": "veronique-constellation-bar-necklace",
    "sku": "CH-050",
    "name": "Veronique Constellation Bar Necklace",
    "cat": "chains",
    "type": "chain",
    "cls": "accent",
    "tags": [
      "accent",
      "diamond",
      "round",
      "station",
      "star",
      "cluster"
    ],
    "shape": "Round",
    "goldG": 3.4,
    "widthMm": 1.5,
    "accentCtw": 0.45,
    "labor": 297.0,
    "ringSize": False,
    "sizes": {
      "label": "Length",
      "options": {
        "16 in": 0.94,
        "18 in": 1.0,
        "20 in": 1.06
      }
    },
    "diamonds": [
      "Lab Select",
      "Natural Select"
    ],
    "carats": None,
    "setting": "a scatter of prong-set rounds in varied sizes joined by fine straight bars into a star-map pattern that lies flat across the neckline",
    "clasp": "Lobster clasp / engineered secure closure",
    "finish": "Polished unless specified; white gold may require rhodium finish",
    "blurb": "Veronique Constellation Bar Necklace: a scatter of prong-set rounds in varied sizes joined by fine straight bars into a star-map pattern that lies flat across the neckline, accented with approximately 0.45 total carats of diamonds.",
    "desc": "The Veronique Constellation Bar Necklace features a scatter of prong-set rounds in varied sizes joined by fine straight bars into a star-map pattern that lies flat across the neckline. A reference design with approximately 0.45 total carats of round diamond accents delivers considered sparkle without a central solitaire. Select lab-grown or natural diamond accents and 10K, 14K or 18K solid gold. Exact accent carat weight, stone count and dimensions depend on the approved final size and manufacturing design. Available lengths: 16, 18 or 20 inches.",
    "brief": "a scatter of prong-set rounds in varied sizes joined by fine straight bars into a star-map pattern that lies flat across the neckline",
    "prompt": "Product studio render brief: Veronique Constellation Bar Necklace; a scatter of prong-set rounds in varied sizes joined by fine straight bars into a star-map pattern that lies flat across the neckline; 14K yellow gold hero view on neutral off-white; three-quarter front, profile, back/clasp, on-body scale, clean realistic reflections; create matching white- and rose-gold views; show accent stones to scale. Not an existing item photo.",
    "render": "set with about 0.45 ct of round-cut colourless white diamonds"
  }
]

out.extend(ADDED)

header = """/* ------------------------------------------------------------------
   PRODUCT CATALOG: the owners' 100 designs.
   GENERATED by scripts/import-catalog.py from the owners' workbook
   (Jewelry_100_Designs_Pricing_Catalog.xlsx, dated 2026-11-18).
   Hand edits are fine for names, descriptions and "featured"; re-running the
   import overwrites this file. ADDED (in the import script) holds pieces the owners
   asked for after the workbook.

   id        page address and image folder: assets/products/<id>/
   sku       the owners' parent SKU (ER-001 …); variant SKUs are built from it
   cat       engagement | wedding | rings | bracelets | chains
   type      ring | band | bracelet | chain       cls  gold | cuff | accent | center
   goldG     reference 14K gold weight in grams (10K and 18K are derived)
   labor     reference workshop labor in USD at the 1 ct / standard size
   accentCtw total carat weight of accent diamonds (0 = none)
   sizes     length or size options with the gold-weight factor each one applies
   diamonds  the diamond selections offered; carats: center-stone carat steps
   Every price on the site is computed from these fields by js/pricing.js,
   using the day's gold price. Nothing here is a price.
------------------------------------------------------------------- */
window.CATALOG = """
body = json.dumps(out, indent=2, ensure_ascii=False)
open("js/catalog.js", "w", encoding="utf-8").write(header + body + ";\n")
print(f"wrote js/catalog.js with {len(out)} designs")
