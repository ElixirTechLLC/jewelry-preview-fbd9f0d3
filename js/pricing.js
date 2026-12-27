/* ------------------------------------------------------------------
   PRICING ENGINE
   Every price on the site is computed here, at the moment it is shown,
   from the piece's reference figures (js/catalog.js), the owners'
   pricing inputs below, and the day's gold price (data/gold.js, refreshed
   daily by the gold-price workflow and again live in the browser).

   The formulas are the ones in the owners' workbook
   (Jewelry_100_Designs_Pricing_Catalog.xlsx, sheet PRICE VARIANTS); the
   inputs are its PRICING INPUTS sheet, with the same names. Change a number
   here and every price on the site follows. scripts/check-pricing.mjs proves
   the engine reproduces all 2,829 workbook prices at the workbook's gold price.
------------------------------------------------------------------- */
(function () {
  const INPUTS = {
    gramsPerTroyOz: 31.1034768,
    goldSourcingAllowance: 1.15,      // waste, alloy and acquisition
    goldRetailMultiple: 1.55,
    laborRetailMultiple: 1.65,        // applied to the design's workshop labor
    centerDiamondAllowance: 1.12,     // benchmarks are already loose retail
    roundingUsd: 25,                  // prices round UP to this
    inquireOverUsd: 10000,            // 2026-12-26 (the owners): a configuration priced above this shows its price but is sold by inquiry, not through the cart (quote() over: true; the checkout API refuses it too)
    labMeleeUsdPerCtw: 450,           // small matching accent stones
    naturalMeleeUsdPerCtw: 2100,
    accentRetailFactor: 1.25,
    weightFactor10K: 0.95,            // finished weight vs the 14K reference
    weightFactor18K: 1.08,
    extraGoldGramsPerCtOver1: 0.45,   // larger head / setting strength
    extraLaborUsdPerCtOver1: 70,
    // Owner rule for lab-grown engagement rings (2026-12-03, replacing the November rule of $1,000 + $400 per carat):
    // the band at a flat 14K price set by how much diamond is on it, plus a flat rate per carat of center stone.
    labEngagementUsdPerCt: 350,
    labBandUsd: { plain: 1000, small: 1300, bigger: 1500, biggest: 1600 }, // plain band / small diamonds / bigger stones / the largest side stones
    labBandSmallMaxCtw: 0.34,   // accent total up to this counts as "small diamonds" (the owners said 1,300)
    labBandBiggerMaxCtw: 0.49,  // up to this, "bigger stones" at 1,500; above it (three-stone and the like) 1,600 — the owners said 1,500–1,600
    // A pavé band on a ring drawn with a plain one (2026-12-17): one flat amount, whatever the ring, its gold or its shape. With lab-grown
    // diamonds it is the owners' own step from a plain band to small diamonds; with natural ones the formula's figure for 0.22 ct and the setting.
    paveBandUsd: { Lab: 300, Natural: 700 },
    paveBandCtw: 0.22, // as on the Lumiere Round Pave Solitaire
    plainSolitaireBase14KUsd: 1000,   // ER-001 in 14K, plain band (kept for reference; the band tiers above are what price)
    // The pieces of HELD_AT and LIMIT_AT keep their figure while gold is at or under this, 5% above the $3,658 it stood at when they were set (2026-12-21);
    // past it they rise with gold like every other piece
    heldUpToGoldUsd: 3840,
    // On hold for the live site from 2026-12-22 (these pieces kept the formula there); switched on 2026-12-26 at the user's word, so the
    // held figures, the limits and the lab stud reductions price the live site as well as staging. False puts the live site back on the formula.
    heldOnLive: true,
    referenceBandGoldG: 4.7,
    referenceBandLaborUsd: 310,
  };

  /* Loose center-stone retail reference, USD, by carat (DIAMOND BENCHMARKS).
     1–5 ct are the owners' workbook figures; 0.5, 0.75 and 1.5 ct (2026-12-01) are site estimates for the pendant necklaces;
     0.25 ct (2026-12-06) is a site estimate for the smallest earring pair, half a carat in all. */
  const BENCHMARKS = {
    0.25: { Lab: 150, Natural: 450 },
    0.5: { Lab: 330, Natural: 1250 },
    0.75: { Lab: 510, Natural: 2300 },
    1: { Lab: 710, Natural: 3810 },
    1.5: { Lab: 1450, Natural: 9800 },
    2: { Lab: 2350, Natural: 19850 },
    3: { Lab: 4350, Natural: 46730 },
    4: { Lab: 6100, Natural: 78160 },
    5: { Lab: 7970, Natural: 128000 },
  };

  /* Price factor vs a round center stone (SHAPE FACTORS) */
  const SHAPE_FACTORS = { Round: 1, Oval: 0.94, Emerald: 0.88, Cushion: 0.9, Pear: 0.94, Marquise: 1, Radiant: 0.92, Princess: 0.89, Asscher: 0.89, Heart: 0.9 };

  /* What stones sell for loose (2026-12-17, the pricing sheet's research), for the held pieces only. LAB_MARKET, for HELD_AT: small
     lab-grown diamonds per carat, centre stones by carat; a size that is not listed keeps its benchmark. NATURAL_MARKET, for the
     natural versions of NATURAL_AT_MARKET: small stones per carat. */
  const LAB_MARKET = { small: 250, center: { 0.75: 420, 1: 500, 1.5: 675, 2: 875, 3: 1350, 4: 1600, 5: 1950 } };
  const NATURAL_MARKET = { small: { white: 1000, sapphire: 750, ruby: 850 } };

  /* Pieces held at a set figure (2026-12-22, the owners; on staging first): the lab-grown version of 122 pieces, and three plain gold
     bands. Each asks a figure of its own in 14K at one size: [USD, that size (a number is the carats, text a length, null the
     reference size), item numbers]. Its lab-grown stones are taken at LAB_MARKET, and every other choice (gold, carats, clarity,
     length) moves by the same share as the size named, rounded up as always. The share is worked out again whenever the gold
     price changes, so the figure holds while gold is at or under INPUTS.heldUpToGoldUsd. No piece is raised to its figure, a ring's
     other shapes go with it, and natural stones keep the formula. ER-005, ER-013 and ER-066 were set between two sizes, so theirs
     is not a round one. The internal pricing sheet works the figures out again (docs/pricing-sheet.js plan) and shows any that drifts. */
  const HELD_AT = [
    [1875, "7 in", "BR-016"],
    [2100, "7 in", "BR-017 BR-027 BR-055"],
    [2200, "7 in", "BR-021 BR-024 BR-025 BR-052 BR-054"],
    [2300, "7 in", "BR-022 BR-053 BR-071 BR-074"],
    [2350, "7 in", "BR-023 BR-030 BR-033 BR-039 BR-040 BR-045 BR-056 BR-062 BR-064 BR-067"],
    [2450, "7 in", "BR-026 BR-028 BR-029 BR-031 BR-035 BR-036 BR-037 BR-042 BR-044 BR-049 BR-057 BR-066"],
    [2975, "7 in", "BR-032 BR-069"],
    [1825, "7 in", "BR-034 BR-061"],
    [2400, "7 in", "BR-038 BR-041 BR-058 BR-059 BR-063 BR-068 BR-075"],
    [3150, "7 in", "BR-043"],
    [2600, "7 in", "BR-046 BR-047 BR-065"],
    [3600, "7 in", "BR-060"],
    [4975, "18 in", "CH-021 CH-024 CH-051 CH-052"],
    [4650, "18 in", "CH-022 CH-023 CH-054 CH-055"],
    [4800, "18 in", "CH-025"],
    [4300, "18 in", "CH-026 CH-053"],
    [3975, "18 in", "CH-056"],
    // The plain lab studs (2026-12-22, $875 for the 1 ct pair, just under TraxNYC). Since 2026-12-26 (the owners, Joey's wish to be
    // cheaper on studs) the ½ ct pair has its own figure, $100 under what the 1 ct share gave it ($600, $625 or $650 before).
    [{ 1: 875, 0.5: 500 }, 1, "EA-001 EA-002 EA-005 EA-007 EA-011 EA-054 EA-313"],
    [{ 1: 875, 0.5: 525 }, 1, "EA-003 EA-004 EA-006 EA-008 EA-009 EA-010 EA-012 EA-013 EA-014 EA-015 EA-052 EA-053 EA-055 EA-056"],
    [{ 1: 875, 0.5: 550 }, 1, "EA-016 EA-017 EA-018 EA-019 EA-020 EA-021 EA-022 EA-023 EA-024 EA-025"],
    // Duo toi-et-moi studs at the market line for halo and two-stone studs plus 10%, at every carat (2026-12-26 evening, the user, after
    // Blue Nile's James Allen toi-et-moi pair, 2 ctw at $1,300): these four leave LESS_AT, their figures below stand on their own.
    // 2026-12-27: the 1, 1½ and 2 ct figures read again with the pricing sheet's own size-matching (JW_MARKET.bySize sets our 2 ct pair,
    // 2.3 ctw, beside the shops' 2 ctw pairs): $25, $25 and $200 lower than the $1,025, $1,350 and $1,650 the live site had from 2026-12-26.
    [{ 0.5: 725, 1: 1000, 1.5: 1325, 2: 1450, 3: 2275 }, 1, "EA-099 EA-100 EA-101 EA-102"],
    // The other fancy lab studs the same way (2026-12-27, the user: "lower the other fancy studs the same way"): the line through the
    // halo-stud market's middle at 1 and 2 ctw total ($768, $1,335) plus 10%, at the pair's total weight, and never more than 10% over
    // the middle shop as the sheet matches sizes (JW_MARKET.bySize); the lower of the two, to $25. The Secret hidden halo studs compare
    // with the plain-stud market by centre carat (hiddenStuds), which would allow $1,075, $1,400 and $1,925 at 1, 1½ and 2 ct, more
    // than the Seraphine full halo: they are capped at the Seraphine figures, so a hidden halo never costs more than a full halo.
    // All 26 leave LESS_AT; their natural versions keep the formula. By the sheet's cost estimate (loose stones at online retail) the
    // ½ and 1 ct pairs sit 17-24% under cost; the owners' real stone costs are the open question.
    [{ 0.5: 675, 1: 975, 1.5: 1275, 2: 1450, 3: 2250 }, 1, "EA-026 EA-027 EA-029 EA-030 EA-031 EA-032 EA-033 EA-035"], // Seraphine halo, 0.24 ct halos
    [{ 0.5: 675, 1: 950, 1.5: 1275, 2: 1450, 3: 2225 }, 1, "EA-028 EA-034"], // Seraphine Emerald and Asscher, 0.22 ct halos
    [{ 0.5: 800, 1: 1100, 1.5: 1400, 2: 1725, 3: 2350 }, 1, "EA-036 EA-037 EA-038 EA-039 EA-040 EA-041"], // Imperia double halo, 0.42 ct
    [{ 0.5: 575, 1: 975, 1.5: 1275, 2: 1450, 3: 2250 }, 1, "EA-042 EA-043 EA-044 EA-045"], // Secret hidden halo, capped at Seraphine
    [{ 0.5: 625, 1: 925, 1.5: 1225, 2: 1450, 3: 2200 }, 1, "EA-046 EA-047 EA-048 EA-049 EA-050 EA-051"], // Trinity three-stone, 0.16 ct
    [1186.74, 1, "ER-005 ER-013 ER-066"],
    [1625, 2, "ER-026 ER-059 ER-061"],
    [1925, 2, "ER-004 ER-009 ER-024 ER-028 ER-032 ER-044 ER-045 ER-060 ER-063 RG-005 RG-010"],
    [1775, 2, "RG-002 RG-004 RG-008"],
    [1925, null, "ER-071 WB-036 WB-042"],
    [1025, null, "WB-012 WB-072"],
    [1250, null, "WB-060 WB-087"],
    [1475, null, "WB-071"],
    [500, null, "WB-001"],
    [725, null, "WB-004"],
    [600, null, "WB-043"],
  ];

  /* 2026-12-26 (the owners, Joey): the lab diamond studs ask $50 less at every carat, in every gold, on top of whatever else prices
     them: the plain studs (HELD_AT above) at 1 ct and up, their ½ ct pair being $100 less already, and the Soleil yellow diamond studs
     at every carat. The halo, double halo, hidden halo, three-stone and toi et moi studs took it too until they were held at the market
     line (HELD_AT above: the Duo on 2026-12-26, the rest on 2026-12-27). Lab configurations only; the natural versions are untouched.
     [usd, skus, carats left out] */
  const LESS_AT = [
    [50, "EA-001 EA-002 EA-003 EA-004 EA-005 EA-006 EA-007 EA-008 EA-009 EA-010 EA-011 EA-012 " +
      "EA-013 EA-014 EA-015 EA-016 EA-017 EA-018 EA-019 EA-020 EA-021 EA-022 EA-023 EA-024 " +
      "EA-025 EA-052 EA-053 EA-054 EA-055 EA-056 EA-313", [0.5]],
    [50, "EA-287 EA-288 EA-289 EA-290 EA-291"], // the Soleil studs only: EA-099 to EA-102 (Duo, 2026-12-26 evening) and EA-026 to EA-051 (2026-12-27) moved to HELD_AT
  ];

  /* Pieces kept within 10% of the market (2026-12-22, the owners; on staging first): 234 versions of 230 pieces that asked more than
     10% above the middle of the shops selling the same or a similar piece, at one stone size or more. LIMIT_AT: [version, the length
     compared (null: the reference size), its price in 14K, item numbers], the price by carat where a piece has a choice of them; a
     carat that is not listed keeps the formula. As with HELD_AT, the other choices of a size (gold, clarity, length) move by its
     share, the figure holds while gold is at or under INPUTS.heldUpToGoldUsd, and no piece is raised to it. A piece's other shapes go
     with it, never dearer than the shape listed: a lab-grown stone costs about the same in every shape. The natural versions of
     NATURAL_AT_MARKET take their small stones at NATURAL_MARKET; most need no figure besides. The internal pricing sheet works all of
     it out again (docs/price-limit.js) and shows any that drifts. */
  const LIMIT_AT = [
    ["Lab", null, { 1: 1775 }, "ER-011 ER-012 ER-056 ER-064"],
    ["Lab", null, { 1: 1525 }, "ER-029 ER-049"],
    ["Lab", null, { 1: 1475 }, "ER-053"],
    ["Lab", null, { 1: 1675 }, "ER-057"],
    ["Lab", null, { 1: 1575 }, "ER-062"],
    ["Lab", null, { 1: 1700 }, "ER-065"],
    ["Lab", null, { 1: 1475, 2: 2225, 3: 2825, 4: 3200, 5: 3650 }, "RG-003"],
    ["Lab", null, { 1: 1775, 2: 2550, 3: 3075, 4: 3450, 5: 3875 }, "RG-007"],
    ["Lab", null, { 1: 1700, 2: 2450, 3: 3050, 4: 3450, 5: 3875 }, "RG-009"],
    ["Gold", null, 1250, "RG-019"],
    ["Gold", null, 1000, "RG-020"],
    ["Lab", null, 800, "RG-023"],
    ["Lab", null, 1050, "RG-027"],
    ["Lab", null, 1525, "RG-028"],
    ["Lab", null, 1775, "RG-036"],
    ["Lab", null, 750, "RG-040"],
    ["Gold", null, 750, "RG-050"],
    ["Lab", null, { 1: 1525, 1.5: 2125 }, "RG-077"],
    ["Lab", null, { 1.5: 2050 }, "RG-078"],
    ["Lab", null, 1075, "WB-011 WB-021"],
    ["Lab", null, 1225, "WB-013 WB-017"],
    ["Lab", null, 1050, "WB-014 WB-015 WB-020 WB-027 WB-039 WB-066"],
    ["Lab", null, 1150, "WB-016 WB-019 WB-065"],
    ["Lab", null, 1175, "WB-018"],
    ["Lab", null, 1900, "WB-023 WB-032 WB-037 WB-054 WB-058"],
    ["Lab", null, 1750, "WB-029"],
    ["Lab", null, 1375, "WB-030"],
    ["Lab", null, 775, "WB-031"],
    ["Lab", null, 2050, "WB-038"],
    ["Gold", null, 650, "WB-047"],
    ["Lab", null, 1125, "WB-055"],
    ["Lab", null, 1475, "WB-057"],
    ["Lab", null, 1275, "WB-061"],
    ["Lab", null, 1200, "WB-064"],
    ["Gold", null, 875, "WB-069"],
    ["Gold", null, 1000, "WB-070"],
    ["Lab", null, 1450, "WB-078 WB-083"],
    ["Natural", null, 1975, "WB-082 WB-089"],
    ["Natural", null, 1875, "WB-083"],
    ["Natural", null, 2550, "WB-088"],
    ["Natural", "7 in", 8750, "BR-044"],
    ["Natural", "7 in", 7200, "BR-045"],
    ["Lab", "7 in", 4000, "BR-048"],
    ["Lab", "7 in", 2650, "BR-050"],
    ["Lab", "7 in", 3450, "BR-051"],
    ["Lab", null, 3450, "BR-093 BR-095"],
    ["Gold", null, 650, "CH-002"],
    ["Lab", null, { 1: 1525, 1.5: 1725, 2: 1975 }, "CH-027"],
    ["Lab", null, { 1: 1500, 1.5: 1725, 2: 2025 }, "CH-028"],
    ["Lab", null, { 2: 2625 }, "CH-029 CH-043"],
    ["Lab", null, { 2: 2550 }, "CH-030"],
    ["Lab", null, { 1.5: 2275, 2: 2525 }, "CH-031"],
    ["Lab", null, { 1.5: 2300, 2: 2550 }, "CH-032"],
    ["Lab", null, { 2: 2700 }, "CH-033 CH-035"],
    ["Lab", null, { 2: 2750 }, "CH-034"],
    ["Lab", null, { 1: 1625, 1.5: 1825, 2: 2125 }, "CH-036"],
    ["Lab", null, { 1: 1625, 1.5: 1850, 2: 2075 }, "CH-037"],
    ["Lab", null, { 0.75: 1675, 1: 1750, 1.5: 1950, 2: 2275 }, "CH-038"],
    ["Lab", null, { 0.5: 1500, 0.75: 1575, 1: 1650, 1.5: 1850, 2: 2125 }, "CH-039"],
    ["Lab", null, { 0.5: 1575, 0.75: 1675, 1: 1750, 1.5: 1975, 2: 2275 }, "CH-040"],
    ["Lab", null, { 0.75: 1650, 1: 1725, 1.5: 1950, 2: 2250 }, "CH-041"],
    ["Lab", null, { 0.75: 1650, 1: 1725, 1.5: 1925, 2: 2175 }, "CH-042"],
    ["Lab", null, { 1.5: 2375, 2: 2625 }, "CH-044 CH-058 CH-059"],
    ["Lab", null, { 2: 2575 }, "CH-045 CH-060"],
    ["Lab", null, { 1.5: 2500, 2: 2750 }, "CH-046 CH-061"],
    ["Lab", null, { 1.5: 2200, 2: 2425 }, "CH-047"],
    ["Lab", null, { 1: 1900, 1.5: 2125, 2: 2350 }, "CH-048"],
    ["Lab", null, { 1: 1800, 1.5: 2000, 2: 2250 }, "CH-057"],
    ["Lab", null, { 2: 2825 }, "CH-062"],
    ["Lab", null, { 1.5: 1950, 2: 2275 }, "CH-063"],
    ["Lab", null, { 0.75: 1500, 1: 1575, 1.5: 1800, 2: 2100 }, "CH-064"],
    ["Natural", null, { 0.5: 700, 0.75: 750, 1: 825, 1.5: 1200 }, "CH-071"],
    ["Natural", null, { 0.5: 750, 0.75: 800, 1: 850, 1.5: 1175 }, "CH-073"],
    ["Lab", null, { 1.5: 2050 }, "CH-078"],
    ["Natural", null, { 0.5: 675, 0.75: 725, 1: 775, 1.5: 1050 }, "CH-085"],
    ["Lab", null, { 1.5: 2400, 2: 2625 }, "CH-095"],
    ["Lab", null, { 0.5: 1150, 1: 1525, 1.5: 1700, 2: 1850, 3: 2350 }, "EA-057 EA-063"],
    ["Lab", null, { 0.5: 1200, 1: 1550, 1.5: 1700, 2: 1850, 3: 2350 }, "EA-058 EA-061"],
    ["Lab", null, { 0.5: 1250, 1: 1575, 1.5: 1725, 2: 1850, 3: 2350 }, "EA-059"],
    ["Lab", null, { 0.5: 1225, 1: 1550, 1.5: 1725, 2: 1850, 3: 2375 }, "EA-060 EA-064 EA-065 EA-066"],
    ["Lab", null, { 0.5: 1200, 1: 1550, 1.5: 1700, 2: 1850, 3: 2375 }, "EA-062"],
    ["Lab", null, { 0.5: 1250, 1: 1625, 1.5: 1800, 2: 1950, 3: 2450 }, "EA-067"],
    ["Lab", null, { 0.5: 1300, 1: 1625, 1.5: 1800, 2: 1950, 3: 2450 }, "EA-068 EA-070"],
    ["Lab", null, { 0.5: 1325, 1: 1650, 1.5: 1800, 2: 1950, 3: 2450 }, "EA-069 EA-072"],
    ["Lab", null, { 0.5: 1350, 1: 1650, 1.5: 1825, 2: 1950, 3: 2450 }, "EA-071"],
    ["Lab", null, { 1.5: 1575, 2: 1725, 3: 2275 }, "EA-073 EA-074 EA-075 EA-077"],
    ["Lab", null, { 2: 1725, 3: 2275 }, "EA-076"],
    ["Lab", null, { 1.5: 1575, 2: 1725, 3: 2300 }, "EA-078"],
    ["Lab", null, { 0.5: 1200, 1: 1575, 1.5: 1750, 2: 1900, 3: 2450 }, "EA-079 EA-085"],
    ["Lab", null, { 0.5: 1250, 1: 1600, 1.5: 1750, 2: 1900, 3: 2450 }, "EA-080 EA-083"],
    ["Lab", null, { 0.5: 1225, 1: 1550, 1.5: 1700, 2: 1850, 3: 2350 }, "EA-081"],
    ["Lab", null, { 1: 1600, 1.5: 1775, 2: 1900, 3: 2425 }, "EA-082 EA-088"],
    ["Lab", null, { 1: 1600, 1.5: 1750, 2: 1900, 3: 2425 }, "EA-084"],
    ["Lab", null, { 1: 1600, 1.5: 1775, 2: 1900, 3: 2400 }, "EA-086 EA-087"],
    ["Lab", null, { 1: 1450, 1.5: 1625, 2: 1800, 3: 2350 }, "EA-089 EA-095"],
    ["Lab", null, { 1.5: 1650, 2: 1800, 3: 2350 }, "EA-090 EA-093"],
    ["Lab", null, { 1.5: 1600, 2: 1750, 3: 2275 }, "EA-091"],
    ["Lab", null, { 1.5: 1600, 2: 1750, 3: 2250 }, "EA-092 EA-096 EA-097 EA-098"],
    ["Lab", null, { 1.5: 1650, 2: 1800, 3: 2325 }, "EA-094"],
    ["Lab", null, 650, "EA-103 EA-104"],
    ["Lab", null, 675, "EA-105 EA-137 EA-138 EA-139 EA-140 EA-141 EA-142 EA-143 EA-144"],
    ["Lab", null, 775, "EA-106 EA-107"],
    ["Lab", null, 1150, "EA-109 EA-110 EA-119 EA-126 EA-128 EA-131"],
    ["Lab", null, 1625, "EA-111"],
    ["Lab", null, 1675, "EA-112"],
    ["Lab", null, 1125, "EA-116 EA-134"],
    ["Lab", null, 1525, "EA-117 EA-132 EA-135"],
    ["Lab", null, 1600, "EA-120"],
    ["Lab", null, 1050, "EA-123 EA-125"],
    ["Lab", null, 1175, "EA-127"],
    ["Lab", null, 1475, "EA-130"],
    ["Lab", null, 1000, "EA-133"],
    ["Lab", null, 800, "EA-145 EA-147 EA-148 EA-150 EA-151 EA-152"],
    ["Lab", null, 900, "EA-146"],
    ["Gold", null, 450, "EA-230 EA-256"],
    ["Natural", null, { 0.5: 400, 1: 450, 1.5: 500 }, "EA-329"],
  ];
  const NATURAL_AT_MARKET = "BR-016 BR-017 BR-021 BR-022 BR-023 BR-024 BR-025 BR-026 BR-027 BR-028 BR-029 BR-030 BR-031 BR-033 BR-034 BR-035 BR-036 " +
    "BR-037 BR-038 BR-039 BR-040 BR-041 BR-042 BR-044 BR-045 BR-048 BR-049 BR-050 BR-051 BR-052 BR-053 BR-054 BR-055 BR-056 BR-057 BR-058 BR-059 " +
    "BR-061 BR-062 BR-063 BR-064 BR-066 BR-067 BR-068 BR-071 BR-074 BR-075 BR-081 BR-086 BR-090 WB-082 WB-083 WB-088 WB-089";

  /* Diamond selections: origin, tier multiplier, grading target, SKU code.
     "Lab Premium" (LP) was dropped by the owners on 2026-11-28; one lab tier is offered.
     The product page shows these as two choices, origin (lab grown / natural) and clarity (2026-11-30);
     the names and codes stay the owners' workbook ones. */
  const DIAMONDS = {
    "Lab Select": { origin: "Lab", mult: 1, clarity: "VS1–VS2", color: "F–H", target: "F–H color, VS1–VS2 clarity", code: "LS" },
    "Natural Value": { origin: "Natural", mult: 0.72, clarity: "SI1–SI2", color: "I–J", eyeClean: true, target: "GIA target I–J color, SI1–SI2 clarity, eye-clean", code: "NV" },
    // 2026-12-11: a commercial grade for a client's 8.5 ct tennis bracelet (I–J colour, SI3–I1 clarity). The multiplier is a site estimate
    // (between the I1–I2 and SI1–SI2 factors at I–J colour) for the owners to set; only pieces that list it offer it.
    "Natural Classic": { origin: "Natural", mult: 0.56, clarity: "SI3–I1", color: "I–J", target: "GIA target I–J color, SI3–I1 clarity", code: "NC" },
    "Natural Select": { origin: "Natural", mult: 1, clarity: "VS2–SI1", color: "G–H", target: "GIA target G–H color, VS2–SI1 clarity", code: "NS" },
    "Natural Premium": { origin: "Natural", mult: 1.6, clarity: "VS1–VVS2", color: "D–F", target: "GIA target D–F color, VS1–VVS2 clarity", code: "NP" },
  };
  /* Natural center stones are chosen by clarity and color separately (owners' request, 2026-11-30). Each grade is a
     factor on the benchmark; the pairs that are one of the owners' tiers price exactly as that tier (Value = SI1–SI2 × I–J
     = 0.72, Select = VS2–SI1 × G–H = 1, Premium = VS1–VVS2 × D–F = 1.6), so the factors are calibrated to the workbook.
     I1–I2, and the other mixed pairs, are site estimates until the owners set their own. Lab stones price from one
     workbook grade (VS1–VS2); the VVS1–VVS2 and IF–FL factors (2026-12-01) are site estimates too, lab clarity premiums being small.
     Stone color on every piece with diamonds (2026-12-26, the owners): lab stones gain a D–E grade above the workbook's F–H (its
     factor a site estimate, lab color premiums being small), and a piece without a centre stone (bands, tennis bracelets and
     necklaces, earrings, pavé rings) chooses a color for its small stones, which prices them by the grade's factor on the
     melee rate (quote(), smallF). A piece with a centre stone keeps pricing the centre by its grades, its small stones at the
     standard rate as before. */
  const CLARITY = {
    Natural: {
      "I1–I2": { f: 0.55, code: "I1", note: "Inclusions visible to the eye" },
      "SI1–SI2": { f: 0.8, code: "SI", note: "Eye-clean; inclusions under 10×" },
      "VS2–SI1": { f: 1, code: "VS", note: "Minor inclusions under 10×" },
      "VS1–VVS2": { f: 1.28, code: "VV", note: "Very slight; hard to find under 10×" },
      "SI3–I1": { f: 0.62, code: "S3", note: "Small inclusions, some visible to the eye", hidden: true }, // only on pieces whose tier names it (2026-12-11)
    },
    Lab: {
      "VS1–VS2": { f: 1, code: "VS", note: "Minor inclusions under 10×" },
      "VVS1–VVS2": { f: 1.12, code: "VV", note: "Very slight; hard to find under 10×" },
      "IF–FL": { f: 1.25, code: "IF", note: "Internally flawless to flawless" },
    },
  };
  const COLOR = {
    Natural: {
      "I–J": { f: 0.9, code: "IJ", note: "Faintly warm" },
      "G–H": { f: 1, code: "GH", note: "Near colorless" },
      "D–F": { f: 1.25, code: "DF", note: "Colorless" },
    },
    Lab: { "F–H": { f: 1, code: "FH", note: "Colorless to near colorless" }, "D–E": { f: 1.12, code: "DE", note: "Colorless" } },
  };
  /* Coloured stones and fancy yellow diamonds (2026-12-07, the owners' request: rainbow, emerald and ruby tennis bracelets, halo rings
     with other centre stones, fancy yellow pieces). A record's gem names its featured stone. A centre gem prices from the diamond
     benchmark at its carat times the gem's centre factor (natural fine sapphire near half a white diamond of the size, ruby more,
     aquamarine and morganite a tenth or less, lab-created corundum and beryl a small fraction of a lab diamond); accent gems price
     per total carat at the gem's melee rate. gemShare is the part of accentCtw that is the gem, the rest white diamonds: 1 on an
     all-gem bracelet, 0.5 alternating, 0 on a halo ring whose halo is white. Every figure is a site estimate for the owners to set.
     Coloured stones have one clarity and colour grade (fine, eye-clean); fancy yellows keep the diamond clarities and choose an
     intensity instead of a colour grade. */
  const GEM_CLARITY = { "Eye-clean": { f: 1, code: "EC", note: "Clean to the eye; the standard for fine coloured stones" } };
  const GEM_COLOR = { Fine: { f: 1, code: "FN", note: "Well saturated, medium tone, matched by our gem buyer" } };
  const YELLOW = {
    Natural: {
      "Fancy Light": { f: 0.7, code: "Y1", note: "A soft, pale yellow" },
      "Fancy": { f: 1, code: "Y2", note: "A clear, even yellow" },
      "Fancy Intense": { f: 1.5, code: "Y3", note: "A strong, saturated yellow" },
      "Fancy Vivid": { f: 2.2, code: "Y4", note: "The deepest, brightest yellow" },
    },
    Lab: { "Fancy Vivid": { f: 1, code: "Y4", note: "Lab-grown yellows are grown to a vivid, even colour" } },
  };
  const GEMS = {
    sapphire: { label: "Blue sapphire", plural: "blue sapphires", center: { Lab: 0.15, Natural: 0.45 }, accent: { Lab: 250, Natural: 900 }, code: "SA", month: "September" },
    "pink-sapphire": { label: "Pink sapphire", plural: "pink sapphires", center: { Lab: 0.15, Natural: 0.45 }, accent: { Lab: 250, Natural: 900 }, code: "PS" },
    "teal-sapphire": { label: "Teal sapphire", plural: "teal sapphires", center: { Lab: 0.15, Natural: 0.4 }, accent: { Lab: 250, Natural: 850 }, code: "TS" },
    ruby: { label: "Ruby", plural: "rubies", center: { Lab: 0.15, Natural: 0.7 }, accent: { Lab: 250, Natural: 1300 }, code: "RU", month: "July" },
    emerald: { label: "Emerald", plural: "emeralds", center: { Lab: 0.15, Natural: 0.5 }, accent: { Lab: 250, Natural: 1100 }, code: "EM", month: "May" },
    aquamarine: { label: "Aquamarine", plural: "aquamarines", center: { Natural: 0.1 }, accent: { Natural: 400 }, code: "AQ", month: "March" },
    morganite: { label: "Morganite", plural: "morganites", center: { Natural: 0.06 }, accent: { Natural: 300 }, code: "MO" },
    rainbow: { label: "Rainbow sapphire", plural: "rainbow sapphires", accent: { Lab: 250, Natural: 850 }, code: "RB" },
    multi: { label: "Sapphire, ruby and emerald", plural: "sapphires, rubies and emeralds", accent: { Lab: 250, Natural: 1100 }, code: "MG" },
    "fancy-yellow": { label: "Fancy yellow diamond", plural: "fancy yellow diamonds", diamond: true, center: { Lab: 1, Natural: 0.9 }, accent: { Lab: 550, Natural: 2600 }, color: YELLOW, code: "FY" },
    // Birthstones (2026-12-07): the months not covered above; aquamarine (March), emerald (May), ruby (July) and sapphire (September) carry a month too, April is the white diamond
    garnet: { label: "Garnet", plural: "garnets", center: { Natural: 0.05 }, accent: { Natural: 150 }, code: "GA", month: "January" },
    amethyst: { label: "Amethyst", plural: "amethysts", center: { Natural: 0.04 }, accent: { Natural: 120 }, code: "AM", month: "February" },
    alexandrite: { label: "Alexandrite", plural: "alexandrites", center: { Lab: 0.12, Natural: 1.6 }, accent: { Lab: 250, Natural: 4000 }, code: "AX", month: "June" },
    peridot: { label: "Peridot", plural: "peridots", center: { Natural: 0.04 }, accent: { Natural: 120 }, code: "PE", month: "August" },
    "pink-tourmaline": { label: "Pink tourmaline", plural: "pink tourmalines", center: { Natural: 0.08 }, accent: { Natural: 220 }, code: "PT", month: "October" },
    citrine: { label: "Citrine", plural: "citrines", center: { Natural: 0.03 }, accent: { Natural: 100 }, code: "CI", month: "November" },
    "blue-topaz": { label: "Blue topaz", plural: "blue topazes", center: { Natural: 0.03 }, accent: { Natural: 100 }, code: "BT", month: "December" },
  };
  const gemOf = (p) => (p && p.gem && GEMS[p.gem]) || null;
  /* The clarity and colour tables a piece chooses from, for an origin */
  function grades(p, origin) {
    const g = gemOf(p);
    if (!g) return { C: CLARITY[origin], K: COLOR[origin] };
    return { C: g.diamond ? CLARITY[origin] : GEM_CLARITY, K: g.color ? g.color[origin] || GEM_COLOR : g.diamond ? COLOR[origin] : GEM_COLOR };
  }
  /* The grade a gem piece starts on: the one priced at the benchmark (a natural fancy yellow opens on "Fancy", not "Fancy Light") */
  const firstGrade = (T) => Object.keys(T).find((k) => T[k].f === 1) || Object.keys(T)[0];
  /* The share of a piece's accentCtw that is its gem */
  const gemShare = (p) => (gemOf(p) ? (p.gemShare != null ? p.gemShare : p.carats ? 0 : 1) : 0);

  /* The owners' selection that a clarity + color pair is, when it is one of theirs */
  const tierFor = (origin, clarity, color) => Object.keys(DIAMONDS).find((n) => DIAMONDS[n].origin === origin && DIAMONDS[n].clarity === clarity && DIAMONDS[n].color === color) || null;
  const KARATS = ["10K", "14K", "18K"];

  /* Owners' rule (2026-12-11): on the live site, natural stones are priced on inquiry; the owners have a settled idea of what
     lab pieces cost, so those stay priced. A configuration whose stones are natural quotes price: null, inquire: true, unless
     the piece has a set price (catalog price). Staging shows every figure, so the owners can keep working on the natural
     prices; ?pricing=live (kept for the browser session) previews the live behaviour there, ?pricing=staging undoes it (on staging only).
     The checkout API switches the rule on whatever the host, so no natural piece is ever paid for at an engine price. */
  const rules = { naturalOnInquiry: false };
  (function initRules() {
    if (typeof window === "undefined" || typeof location === "undefined" || !window.SITE) return;
    let mode = null;
    try {
      const q = new URLSearchParams(location.search).get("pricing");
      if (q === "live" || q === "staging") sessionStorage.setItem("jw_pricing", q);
      mode = sessionStorage.getItem("jw_pricing");
    } catch (e) { /* storage blocked */ }
    const live = (window.SITE.liveHosts || []).includes(location.hostname);
    // The live hosts are always live (2026-12-12): ?pricing=staging used to switch the rule off there too, so anyone could
    // put the natural figures on the live site. The switch now works on staging only.
    rules.live = live || mode === "live"; // live behaviour: the live hosts, or ?pricing=live on staging
    rules.naturalOnInquiry = rules.live;
  })();
  const onInquiry = (p, origin) => !!(rules.naturalOnInquiry && origin === "Natural" && !p.price);

  /* The gold price. data/gold.js sets window.GOLD_SPOT before this file runs;
     refresh() replaces it with a live quote when the browser can reach the feed. */
  const FALLBACK = { usdPerOz: 3738.2, asOf: "2026-11-18T18:27:00Z", source: "Kitco (owners' workbook)" };
  let gold = Object.assign({}, FALLBACK, window.GOLD_SPOT || {});
  const LIVE_FEED = "https://api.gold-api.com/price/XAU";

  const karatFactor = (k) => (k === "10K" ? INPUTS.weightFactor10K : k === "18K" ? INPUTS.weightFactor18K : 1);
  const purity = (k) => parseInt(k, 10) / 24;
  const goldUsdPerGram = (usdPerOz) => (usdPerOz / INPUTS.gramsPerTroyOz) * INPUTS.goldSourcingAllowance * INPUTS.goldRetailMultiple;
  const roundUp = (x) => Math.ceil(x / INPUTS.roundingUsd - 1e-9) * INPUTS.roundingUsd;
  const round2 = (x) => Math.round(x * 100) / 100;

  /* The default configuration of a piece: 14K, reference size, first diamond choice, 1 ct */
  function defaults(p) {
    const sizes = p.sizes ? Object.keys(p.sizes.options) : [];
    const ref = sizes.find((s) => p.sizes.options[s] === 1) || sizes[0] || null;
    const d0 = p.diamonds.length ? DIAMONDS[p.diamonds[0]] : null;
    const G = d0 ? grades(p, d0.origin) : null; // a coloured stone or fancy yellow has its own grades (2026-12-07)
    return { karat: "14K", size: ref, diamond: p.diamonds.length ? p.diamonds[0] : null, carat: p.carats ? p.carats[0] : null,
      clarity: d0 ? (G.C[d0.clarity] ? d0.clarity : firstGrade(G.C)) : null, color: d0 ? (G.K[d0.color] ? d0.color : firstGrade(G.K)) : null };
  }

  /* What a piece's page opens on (2026-12-21, the owners, as with ring sizes; since 2026-12-26 the cheapest configuration, see below): the defaults, but necklaces and
     bracelets at their shortest length (S on the cuff), so the price first shown is the lowest one and the length list says what
     a longer one adds. The reference size stays the default everywhere else: the gold weights are for it, and the pricing sheet's
     market checks and suggested prices are made at it, so none of them moved. */
  function opening(p) {
    const c = defaults(p);
    if (p.sizes) c.size = Object.keys(p.sizes.options).reduce((a, b) => (p.sizes.options[b] < p.sizes.options[a] ? b : a));
    if (p.inquire || p.price) return c;
    // Since 2026-12-26 (the owners): a card's "from" price is the price its page opens at, with the choices that make it, so the page
    // opens on the cheapest priced configuration (range() finds the same figure): 10K where that is cheaper, lab-grown, the smallest
    // carat, the shortest length; 14K is kept where prices tie. The grades are the selection's own (defaults), ring size 7 adds nothing.
    const order = { "14K": 0, "10K": 1, "18K": 2 };
    let best = null, lo = Infinity;
    configurations(p).sort((a, b) => order[a.karat] - order[b.karat]).forEach((x) => { const q = quote(p, x); if (q.price != null && q.price < lo) { lo = q.price; best = x; } });
    return best ? Object.assign(c, best) : c;
  }

  const plainBand = new Map(); // id of a ring with a pavé band → the same ring with its plain one (filled below)

  /* Ring sizes (2026-12-20, the owners; on staging first): a ring's price is for the smaller sizes, and a larger one adds to it,
     by that price: under $1,000 $50 for the first step and $20 for each after it, from $1,000 $80 then $30, from $2,500 $150
     then $40, from $5,000 $170 then $50 (TraxNYC's sums). Since 2026-12-21 (the owners) a step is a full size: the first full
     size above the base adds the first sum, each full size after it the smaller one, and a half size costs what the full size
     below it does. Since 2026-12-26 (the owners) the base is 7 on women's rings: the price covers sizes up to 7½ and size 8 adds
     the first sum (men's bands keep 8: up to 8½, size 9 adds). Before that it was 5, TraxNYC's listed size.
     A set price stays as it is. The size comes as choice.ring (4 to 13); without one the price is the one for the smaller sizes. */
  const RING_SIZE_STEPS = [[1000, 50, 20], [2500, 80, 30], [5000, 150, 40], [Infinity, 170, 50]]; // price under: the first step, each after
  const ringSizeFrom = (p) => ((p.tags || []).includes("mens") ? 8 : 7); // the last full size the listed price covers (with its half)
  const ringSteps = (price) => RING_SIZE_STEPS.find(([under]) => price < under).slice(1);
  function ringSizeUsd(p, price, ring) { // what a ring size adds to a ring's price
    const r = Number(ring), from = ringSizeFrom(p), whole = Math.floor(r + 1e-9); // a half size is priced as the full size below it
    if (!p.ringSize || price == null || !Number.isFinite(r) || whole <= from || r > 13) return 0;
    const [first, each] = ringSteps(price);
    return first + (whole - from - 1) * each;
  }

  const held = new Map(); // id → { p, usd, at, the share worked out at the gold price below }
  const limits = new Map(); // "id|Lab, Natural or Gold" → { p, of, usd (one figure, or by carat), at, small (natural stones at the market), its shares }
  const less = new Map(); // id → { usd, not: [carats] }, LESS_AT (2026-12-26); on hold for the live site with the held pieces
  (function () {
    const bySku = new Map((window.CATALOG || []).map((p) => [p.sku, p])), each = (skus, fn) => skus.split(" ").forEach((sku) => { const p = bySku.get(sku); if (p) fn(p); });
    HELD_AT.forEach(([usd, at, skus]) => each(skus, (p) => held.set(p.id, { p, usd, at })));
    LESS_AT.forEach(([usd, skus, not]) => each(skus, (p) => less.set(p.id, { usd, not: not || [] })));
    LIMIT_AT.forEach(([of, at, usd, skus]) => each(skus, (p) => limits.set(`${p.id}|${of}`, { p, of, usd, at })));
    each(NATURAL_AT_MARKET, (p) => { const k = `${p.id}|Natural`; limits.set(k, Object.assign(limits.get(k) || { p, of: "Natural", usd: null, at: null }, { small: NATURAL_MARKET.small })); });
  })();
  // Another shape of a held piece is held with it. While they are on hold for the live site, none is held there: rules.naturalOnInquiry
  // is on for the live pages, for the pages built for the live site and in the checkout, so all three ask the same price.
  const onHold = () => rules.naturalOnInquiry && !INPUTS.heldOnLive;
  const heldOf = (p) => (onHold() ? null : held.get(p.variantOf || p.id) || null);
  const lessOf = (p, carat) => { const l = onHold() ? null : less.get(p.variantOf || p.id); return l && !l.not.includes(carat) ? l.usd : 0; };
  const limitOf = (p, of) => (onHold() ? null : limits.get(`${p.variantOf || p.id}|${of}`) || null);
  // A held figure is one sum at one carat or length (usd, at), or since 2026-12-26 sums by carat ({ 1: 875, 0.5: 500 }, with at the
  // carat the other carats take their share from): heldUsd gives the sum that holds a carat and the carat it is given at.
  const heldUsd = (h, carat) => (h.usd && typeof h.usd === "object" ? (carat != null && h.usd[carat] != null ? [h.usd[carat], carat] : [h.usd[h.at], h.at]) : [h.usd, h.at]);
  const heldChoice = (h, at = h.at) => Object.assign({ karat: "14K", diamond: h.p.diamonds.find((d) => DIAMONDS[d].origin === "Lab") || null }, typeof at === "number" ? { carat: at } : at ? { size: at } : {});
  function heldShare(h, carat) { // the part of its whole price that a held piece asks, at this carat
    if (h.gold !== gold.usdPerOz) { h.gold = gold.usdPerOz; h.shares = {}; }
    const [usd, at] = heldUsd(h, carat), key = String(at);
    if (h.shares[key] == null) h.shares[key] = Math.min(1, usd / quoteBase(h.p, heldChoice(h, at), "whole").price);
    return h.shares[key];
  }
  const limitUsd = (n, carat) => (n.usd && typeof n.usd === "object" ? n.usd[carat] : n.usd) || null; // its figure at this carat, if it has one
  function limitShare(n, carat) { // the part of its whole price that a piece of LIMIT_AT asks at this carat
    const usd = limitUsd(n, carat); if (!usd) return 1;
    if (n.gold !== gold.usdPerOz) { n.gold = gold.usdPerOz; n.shares = {}; }
    if (n.shares[carat] == null) {
      const own = n.p.diamonds.filter((d) => DIAMONDS[d].origin === n.of);
      n.shares[carat] = Math.min(1, usd / quoteBase(n.p, Object.assign({ karat: "14K", diamond: own.find((d) => /Select$/.test(d)) || own[0] || null }, carat && { carat }, n.at && { size: n.at }), "whole").price);
    }
    return n.shares[carat];
  }

  /* Price one configuration. Returns the breakdown as well as the price. how is for this file and the pricing sheet: "formula" prices
     a held or limited piece as if it were not one, "whole" gives its price before its share, at a gold price that holds the figure. */
  function quote(p, choice, how) {
    const q = quoteBase(p, choice, how), add = q.fixed ? 0 : ringSizeUsd(p, q.price, choice && choice.ring);
    return add ? Object.assign(q, { price: q.price + add, ringUsd: add, ring: Number(choice.ring) }) : q;
  }
  function quoteBase(p, choice, how) {
    const plain = plainBand.get(p.id);
    if (plain) { // the plain ring as configured, plus the flat amount for the pavé band
      const q = quoteBase(plain, choice, how), add = INPUTS.paveBandUsd[(DIAMONDS[q.diamond] || {}).origin] || 0;
      return Object.assign(q, { price: q.price == null ? null : q.price + add, accentUsd: q.accentUsd + add, sku: p.sku + q.sku.slice(plain.sku.length) });
    }
    // Watches (2026-12-03) have no gold, diamond or size arithmetic: one configuration, the parent SKU. Since 2026-12-06 they show no
    // figure at all (catalog inquire: true): the shop quotes the exact piece in stock on inquiry, so the price here is null.
    if (p.inquire) return { price: null, inquire: true, fixed: true, goldG: 0, goldUsd: 0, laborUsd: 0, accentUsd: 0, centerUsd: 0, karat: null, size: null, diamond: null, clarity: null, color: null, carat: null, sku: p.sku, gold };
    const c = Object.assign(defaults(p), choice || {});
    const k = KARATS.includes(c.karat) ? c.karat : "14K";
    const sizeFactor = p.sizes && c.size && p.sizes.options[c.size] != null ? p.sizes.options[c.size] : 1;
    const dia0 = c.diamond && DIAMONDS[c.diamond] ? DIAMONDS[c.diamond] : null;
    // Clarity and color: the caller's when given and valid for the origin, else the selection's own; a pair that is one
    // of the owners' tiers becomes that tier (its name, multiplier and SKU code), any other pair multiplies the grade factors.
    let clarity = null, color = null, mult = 1, code = null, sel = c.diamond, colorF = 1;
    const g = gemOf(p);
    if (dia0) {
      const { C, K } = grades(p, dia0.origin);
      const given = choice && (choice.clarity != null || choice.color != null);
      clarity = given && C[c.clarity] ? c.clarity : C[dia0.clarity] ? dia0.clarity : firstGrade(C);
      color = given && K[c.color] ? c.color : K[dia0.color] ? dia0.color : firstGrade(K);
      colorF = K[color].f; // the color grade's (or yellow intensity's) factor, for the small stones of a piece without a centre stone
      const tier = g ? null : tierFor(dia0.origin, clarity, color);
      if (tier) { sel = tier; mult = DIAMONDS[tier].mult; code = DIAMONDS[tier].code; }
      else if (g) { mult = C[clarity].f * K[color].f; code = dia0.origin[0] + g.code + (Object.keys(C).length > 1 ? C[clarity].code : "") + (Object.keys(K).length > 1 ? K[color].code : ""); }
      else { mult = C[clarity].f * K[color].f; code = dia0.origin[0] + C[clarity].code + K[color].code; }
    }
    const dia = dia0 ? Object.assign({}, dia0, { mult }) : null;
    const hold = how === "formula" || (dia && dia.origin !== "Lab") ? null : heldOf(p); // a set figure is for the lab-grown version, or for plain gold
    const near = how === "formula" || hold ? null : limitOf(p, dia ? dia.origin : "Gold"); // or kept within 10% of the market
    const perGram = goldUsdPerGram(how === "whole" ? Math.min(gold.usdPerOz, INPUTS.heldUpToGoldUsd) : gold.usdPerOz);
    const carat = p.carats && c.carat ? Number(c.carat) : 0;
    // A pair of earrings (2026-12-06, catalog stones: 2): the carat choice is the pair's total, split over two matched stones, each priced
    // from the benchmark at its own weight; the extra gold and labor per carat over 1 count per stone.
    const stones = p.stones || 1;
    const each = carat / stones;
    const over = Math.max(0, each - 1) * stones;
    const goldG = round2(p.goldG * karatFactor(k) * sizeFactor + over * INPUTS.extraGoldGramsPerCtOver1);
    const laborUsd = p.labor + over * INPUTS.extraLaborUsdPerCtOver1;
    // Small stones in the chosen color (2026-12-26, the owners): on a piece without a centre stone the color grade prices them, white
    // ones by the diamond grade's factor, fancy yellow ones by the intensity's; a coloured gem has one grade. With a centre stone the
    // choice prices the centre and the small stones are matched to it at the standard rate, as before.
    const smallF = dia && !carat ? colorF : 1;
    const diamondMelee = (dia ? (dia.origin === "Lab" ? (hold ? LAB_MARKET.small : INPUTS.labMeleeUsdPerCtw) : near && near.small ? near.small.white : INPUTS.naturalMeleeUsdPerCtw) : 0) * (g ? 1 : smallF);
    const share = dia ? gemShare(p) : 0;
    const gemMelee = (share && near && near.small && near.small[p.gem] ? near.small[p.gem] : share && g.accent && g.accent[dia.origin] != null ? g.accent[dia.origin] : diamondMelee) * (g && g.color ? smallF : 1);
    const meleeRate = share * gemMelee + (1 - share) * diamondMelee; // coloured accents at the gem's rate, white ones at the diamond rate
    const accentUsd = p.accentCtw * meleeRate * INPUTS.accentRetailFactor;
    let price, goldUsd, centerUsd = 0, laborRetail;

    if (p.cat === "engagement" && dia && dia.origin === "Lab" && carat && !(g && !g.diamond)) {
      // Owner rule (2026-12-03): the band at a flat 14K price by its diamonds (plain 1,000 / small 1,300 / bigger 1,500–1,600),
      // plus $350 per lab carat; labor and accent stones are inside the band price. The 10K/18K metal difference is applied
      // to the design's gold weight. Higher lab clarities multiply the per-carat part by their factor (the owners' VS1–VS2 is 1).
      const B = INPUTS.labBandUsd;
      const band = !p.accentCtw ? B.plain : p.accentCtw <= INPUTS.labBandSmallMaxCtw ? B.small : p.accentCtw <= INPUTS.labBandBiggerMaxCtw ? B.bigger : B.biggest;
      const metalDelta = p.goldG * perGram * (karatFactor(k) * purity(k) - purity("14K"));
      centerUsd = carat * INPUTS.labEngagementUsdPerCt * dia.mult;
      goldUsd = metalDelta;
      laborRetail = band;
      price = roundUp(band + centerUsd + metalDelta);
    } else {
      goldUsd = goldG * perGram * purity(k);
      laborRetail = laborUsd * INPUTS.laborRetailMultiple;
      if (dia && carat) {
        const bench = (hold && LAB_MARKET.center[each]) || (BENCHMARKS[each] || {})[dia.origin] || 0;
        const gemFactor = g ? (g.center && g.center[dia.origin]) || 0 : 1; // a coloured centre against the white diamond benchmark (2026-12-07)
        const shapeOf = (x) => SHAPE_FACTORS[x.shape] || 1, shape = near && limitUsd(near, carat) ? Math.min(shapeOf(p), shapeOf(near.p)) : shapeOf(p);
        centerUsd = stones * bench * dia.mult * shape * INPUTS.centerDiamondAllowance * gemFactor;
      }
      price = roundUp(goldUsd + laborRetail + accentUsd + centerUsd);
      if (p.price) price = p.price; // a set price (2026-12-11): the owners' figure for a specific piece; gold, purity and length choices do not change it
    }
    const part = how === "whole" || p.price ? 1 : hold ? heldShare(hold, carat || null) : near ? limitShare(near, carat) : 1; // gold, labor and stones below stay whole; the price asks this part of them
    if (part < 1) price = roundUp(price * part);
    const lessUsd = !how && dia && dia.origin === "Lab" && !p.price ? lessOf(p, carat || null) : 0; // LESS_AT (2026-12-26): $50 off the lab studs; not on the formula or whole figures the shares are worked out from
    if (lessUsd) price = Math.max(INPUTS.roundingUsd, price - lessUsd);
    const inquire = !!dia && onInquiry(p, dia.origin); // natural stones on the live site (2026-12-11): no figure, the configuration kept for the quote request
    return { price: inquire ? null : price, inquire, over: !inquire && price > INPUTS.inquireOverUsd, fixed: !!p.price, part, goldG, goldUsd, laborUsd: laborRetail, accentUsd, centerUsd, karat: k, size: c.size, diamond: sel, clarity, color, carat: carat || null, sku: variantSku(p, { karat: k, size: c.size, diamond: sel, carat, code }), gold };
  }

  /* The owners' variant SKU, e.g. ER-001-14K-LS-2CT, BR-001-10K-NO-7P5IN, WB-011-18K-NS-STD */
  function variantSku(p, c) {
    const d = c.code || (c.diamond && DIAMONDS[c.diamond] ? DIAMONDS[c.diamond].code : "NO");
    let s = "STD";
    if (p.carats && c.carat) s = `${String(c.carat).replace(".", "P")}CT`;
    else if (p.sizes && c.size) s = String(c.size).replace(/\s*in$/i, "IN").replace(".", "P").toUpperCase();
    return `${p.sku}-${c.karat}-${d}-${s}`;
  }

  /* Every configuration of a piece */
  function configurations(p) {
    if (p.inquire) return [{ karat: null, size: null, diamond: null, carat: null }]; // a priced-on-inquiry piece has one configuration
    const sizes = p.sizes ? Object.keys(p.sizes.options) : [null];
    const dias = p.diamonds.length ? p.diamonds : [null];
    const carats = p.carats || [null];
    const out = [];
    KARATS.forEach((karat) => sizes.forEach((size) => dias.forEach((diamond) => carats.forEach((carat) => out.push({ karat, size, diamond, carat })))));
    return out;
  }

  /* Lowest and highest price of a piece across its configurations, optionally only those
     within limits: { karats: ["14K"], origins: ["Lab"], carats: [lo, hi] }. Null when none fit. */
  function range(p, limits) {
    if (p.inquire) return { from: null, to: null, choice: null, single: true, inquire: true }; // no figure: the card and page say "Inquire for pricing"
    const L = limits || {};
    let lo = Infinity, hi = 0, loChoice = null, any = false, priced = false, someInquire = false;
    configurations(p).forEach((c) => {
      if (L.karats && L.karats.length && !L.karats.includes(c.karat)) return;
      if (L.origins && L.origins.length) {
        const d = c.diamond && DIAMONDS[c.diamond];
        if (!d || !L.origins.includes(d.origin)) return;
      }
      if (L.carats && c.carat != null && (c.carat < L.carats[0] || c.carat > L.carats[1])) return;
      any = true;
      const q = quote(p, c);
      if (q.inquire) { someInquire = true; return; } // a natural configuration on the live site: no figure
      priced = true;
      if (q.price < lo) { lo = q.price; loChoice = c; }
      if (q.price > hi) hi = q.price;
    });
    if (!any) return null;
    if (!priced) return { from: null, to: null, choice: null, single: true, inquire: true }; // every fitting configuration is on inquiry
    return { from: lo, to: hi, choice: loChoice, single: lo === hi, someInquire };
  }

  const listeners = new Set();
  function setGold(next) {
    if (!next || !(next.usdPerOz > 0)) return;
    gold = Object.assign({}, gold, next);
    listeners.forEach((fn) => { try { fn(gold); } catch (e) { /* a page handler failed; keep going */ } });
  }

  /* Live refresh from the public feed (CORS-enabled, no key). Falls back silently. */
  async function refresh() {
    try {
      const r = await fetch(LIVE_FEED, { cache: "no-store" });
      if (!r.ok) return gold;
      const j = await r.json();
      // The feed is a free, unauthenticated service: a wrong or hijacked answer may move the day's committed figure by at most
      // 8% (gold rarely moves 3% in a day), so no price on the site, nor at checkout, can be slashed by a bad feed (2026-12-11).
      const base = Number((window.GOLD_SPOT && window.GOLD_SPOT.usdPerOz) || FALLBACK.usdPerOz);
      if (j && typeof j.price === "number" && j.price > 1000 && j.price < 20000 && Math.abs(j.price - base) <= base * 0.08) setGold({ usdPerOz: j.price, asOf: String(j.updatedAt || new Date().toISOString()).slice(0, 40), source: "gold-api.com, live" });
    } catch (e) { /* offline or blocked: keep the daily value */ }
    return gold;
  }

  /* ---------- The same piece in another stone shape (2026-12-17, the owners) ----------
     On a product page the band stays and only the stone changes. shapesOf(p) lists the shapes a piece comes in, each with
     its own catalog entry:
     - a family: a design photographed in several shapes, each a catalog piece whose name differs by the shape word alone
       (Aurora Round / Oval / Pear Solitaire Studs);
     - any other white diamond ring or pendant: the other shapes are made here from the piece itself, with the same band,
       gold, small stones and labor; the name, the SKU (ER-001-PS for pear) and the shape's price factor change. They are
       hidden, so the shop, search, share pages, the feed and the pricing sheet do not list them, and they sit in
       window.CATALOG so the cart and the checkout server, which runs this file, find them by id (evermore-…--pear).
       They borrow the piece's photos (imageOf) until that shape has its own in assets/products/<id>--<shape>/.
     Toi et moi designs are drawn around their pair of stones, the two yellow three-stone rings have different side stones, and
     the birthstone and single coloured designs are drawn around theirs, so those keep their one shape. */
  const OWN_SETTING = /toi et moi|yellow diamond three-stone/i; // pieces that may share a name but not a setting
  const SHAPE_CODES = { Round: "RD", Oval: "OV", Emerald: "EM", Cushion: "CU", Pear: "PS", Radiant: "RA", Marquise: "MQ", Princess: "PR", Asscher: "AS", Heart: "HS" };
  const SHAPE_WORDS = { Round: "a round", Oval: "an oval", Emerald: "an emerald-cut", Cushion: "a cushion-cut", Pear: "a pear-shaped", Radiant: "a radiant-cut", Marquise: "a marquise", Princess: "a princess-cut", Asscher: "an Asscher-cut", Heart: "a heart-shaped" };
  const SHAPE_ORDER = Object.keys(SHAPE_CODES);
  const shapeWord = (p) => new RegExp(`\\b${p.shape}(?:-Cut)?\\b`); // "Verdant Emerald-Cut Emerald Halo Ring" loses its cut, not its stone
  const LONG_SHAPES = ["Oval", "Emerald", "Pear", "Radiant", "Marquise"]; // a stone worn east-west or sideways has to be longer than it is wide
  const suits = (p, sh) => !/east-west|sideways/i.test(p.name) || LONG_SHAPES.includes(sh);
  const reshapes = (p) => !p.gem && !p.birthstone && (p.type === "ring" || p.type === "pendant") && !OWN_SETTING.test(p.name) && shapeWord(p).test(p.name);
  function reshaped(p, shape) {
    const same = `The same ${p.type} as the ${p.name}, made with ${SHAPE_WORDS[shape]} ${p.type === "pendant" ? "stone" : "centre stone"}. The ${p.type === "pendant" ? "chain and bail do" : "band does"} not change; the setting is fitted to the new shape.`;
    const rest = (s, from) => (s.indexOf(from) > -1 ? " " + s.slice(s.indexOf(from)) : "");
    return Object.assign({}, p, {
      id: `${p.id}--${shape.toLowerCase()}`, sku: `${p.sku}-${SHAPE_CODES[shape]}`, shape, hidden: true, featured: false, variantOf: p.id, imageOf: p.id,
      name: p.name.replace(shapeWord(p), shape).replace(/\b(\w+) \1\b/, "$1"),
      blurb: same + rest(p.blurb, "Centre stone from"), desc: same + rest(p.desc, "The centre stone comes in"),
      setting: `as the ${p.name}, fitted to ${SHAPE_WORDS[shape]} stone`,
    });
  }
  /* ---------- The same ring with a pavé band (2026-12-17, the owners) ----------
     These 26 rings show a plain, slim, rounded band with room on both shoulders (docs/pave-options, sorted from their photos), so they
     also come with a pavé one, as the Lumiere has. Bezel rings are left out (the owners), and so are bands that are split, crossing,
     very thin or sharp-edged. Like a shape, the pavé ring is a hidden piece made here: evermore-round-solitaire--pave, ER-001-PV, and
     in another shape evermore-round-solitaire--pear--pave, ER-001-PS-PV. The cart and the checkout server find it by id. */
  const PAVE_RINGS = new Set(("ER-001 ER-002 ER-007 ER-008 ER-011 ER-012 ER-019 ER-026 ER-029 ER-044 ER-051 ER-058 ER-059 ER-063 ER-066 " +
    "ER-095 ER-096 ER-097 ER-098 ER-100 ER-101 ER-102 ER-103 ER-104 RG-004 RG-008").split(" "));
  function paved(p) {
    const same = `The same ring as the ${p.name}, with a pavé band: a row of small round ${p.gem ? "white " : ""}diamonds along each shoulder, about ${INPUTS.paveBandCtw} carats in all.`;
    const rest = (s, from) => (s.indexOf(from) > -1 ? " " + s.slice(s.indexOf(from)) : "");
    return Object.assign({}, p, {
      id: `${p.id}--pave`, sku: `${p.sku}-PV`, name: `${p.name}, Pavé Band`, accentCtw: round2(p.accentCtw + INPUTS.paveBandCtw), hidden: true, featured: false,
      paveOf: p.id, variantOf: p.variantOf || p.id, imageOf: p.variantOf || p.id, // until it is photographed (js/site.js pictured)
      blurb: same + rest(p.blurb, "Centre stone from"), desc: same + rest(p.desc, "The centre stone comes in"),
      setting: `as the ${p.name}, with a row of small round diamonds along each shoulder`,
    });
  }
  const bandSets = new Map(); // id → [the ring with its plain band, the same with pavé]
  const shapeSets = new Map(); // id → the pieces of its row
  (function () {
    const all = window.CATALOG || [], designs = new Map();
    all.filter((p) => !p.hidden && p.carats && SHAPE_CODES[p.shape]).forEach((p) => {
      const key = OWN_SETTING.test(p.name) ? p.id : [p.cat, p.gem || "", p.name.replace(shapeWord(p), "").replace(/\s+/g, " ").trim()].join("|");
      if (!designs.has(key)) designs.set(key, []);
      designs.get(key).push(p);
    });
    designs.forEach((set) => {
      if (set.length === 1 && reshapes(set[0])) SHAPE_ORDER.filter((sh) => sh !== set[0].shape && suits(set[0], sh)).forEach((sh) => { const v = reshaped(set[0], sh); set.push(v); all.push(v); });
      set.sort((a, b) => SHAPE_ORDER.indexOf(a.shape) - SHAPE_ORDER.indexOf(b.shape)).forEach((p) => shapeSets.set(p.id, set));
      // the pavé twins of the row, shape by shape
      const twins = set.map((p) => {
        if (!PAVE_RINGS.has(p.variantOf ? set.find((x) => x.id === p.variantOf).sku : p.sku)) return p;
        const v = paved(p); all.push(v); plainBand.set(v.id, p);
        bandSets.set(p.id, [p, v]); bandSets.set(v.id, [p, v]);
        return v;
      });
      twins.filter((v) => v.paveOf).forEach((v) => shapeSets.set(v.id, twins));
    });
  })();
  const shapesOf = (p) => shapeSets.get(p.id) || [p];
  const bandsOf = (p) => bandSets.get(p.id) || [p];

  window.JW_PRICE = {
    shapesOf, bandsOf,
    INPUTS, BENCHMARKS, SHAPE_FACTORS, DIAMONDS, CLARITY, COLOR, tierFor, KARATS, GEMS, gemOf, grades, gemShare, firstGrade,
    quote, formula: (p, choice) => quote(p, choice, "formula"), heldOf, heldChoice, heldUsd, lessOf, limitOf, limitUsd, LAB_MARKET, NATURAL_MARKET, range, defaults, opening, configurations, variantSku, rules, onInquiry, RING_SIZE_STEPS, ringSizeFrom, ringSizeUsd,
    gold: () => gold, setGold, refresh,
    onGold: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    goldLine() {
      const d = new Date(gold.asOf);
      const when = isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      return `Gold at $${Math.round(gold.usdPerOz).toLocaleString("en-US")}/oz${when ? `, ${when}` : ""}`;
    },
  };
  if (typeof window !== "undefined" && typeof document !== "undefined" && window.fetch && !window.JW_NO_LIVE_GOLD) refresh();
})();
