/* MARKET CHECK for the internal pricing sheet (docs/pricing-sheet.html, 2026-12-17, the owners): what loose stones and
   finished pieces sell for elsewhere, beside what js/pricing.js charges, with a link for every figure.
   - STONES: every centre stone the engine prices, by size. Each size has the market's low, middle and high, a suggested
     figure (0 keeps ours) and the pages it was read from. Where it can be, one page is a real stone for sale near the middle.
   - SMALL: accent stones, per carat. GRADES: the color, clarity and shape factors.
   - MATCH: a comparable finished piece for 151 of ours; KINDS: a piece of the same kind for the others.
   - TRAX (2026-12-20, the owners): TraxNYC's 14K lab-grown pieces, read from its shop's product lists, added to the kinds.
   - The limit (2026-12-22, the owners: no more than 5-10% above the others): "high" starts at 10% above the middle shop, bySize()
     sets a piece against the shops at every size it comes in, and earrings, big hoops and one bracelet got closer matches (MORE_READ).
   Read by hand from public pages on READ; prices move and single stones sell, so a page may change or close. Nothing here
   changes a price in the shop: JW_MARKET.quote() reprices a piece with the suggested figures for the sheet only, from the
   formula (PR.formula). The 125 pieces the shop holds under TraxNYC since 2026-12-22 have the lab figures and their own price in
   js/pricing.js (LAB_MARKET, HELD_AT): a new figure here shows on the sheet as a suggestion until it is copied there. The 230 pieces
   it keeps within 10% of the middle shop since that day have theirs there too (LIMIT_AT, and NATURAL_MARKET for natural small stones):
   run reference/price-limit/check.js after a change here; it says which of them no longer follow. */
(function () {
  const PR = window.JW_PRICE, I = PR.INPUTS, B = PR.BENCHMARKS, SH = PR.SHAPE_FACTORS, G = PR.GEMS;
  const READ = "2026-12-17", MORE_READ = "2026-12-22";
  const cr = (size, o) => `https://caratradar.com/diamond-prices/${size}-carat-round-cut-${o === "Lab" ? "lab-grown" : "natural"}-diamond-prices/`;
  const mik = (h) => `https://mikadodiamonds.com/products/${h}`;
  const lei = (h) => `https://www.leibish.com/products/${h}`;
  const ang = (s) => `https://www.angara.com/engagement-rings/stones/${s}`;
  const fab = (h) => `https://fireandbrilliance.com/products/${h}`;
  const afr = (h) => `https://www.africagems.com/${h}.html`;

  /* ---------- Centre stones: [carat, low, middle, high, suggested (0 = keep ours), [label, page]…] ---------- */
  const yellow = (f) => (ct, shape) => B[ct].Natural * G["fancy-yellow"].center.Natural * G["fancy-yellow"].color.Natural[f].f * (SH[shape || "Cushion"] || 1);
  const gem = (key, o) => (ct, shape) => B[ct][o] * G[key].center[o] * (SH[shape] || 1);
  // lab-created gems cost the same per carat at every size (Chatham), so one figure per carat covers them
  const flat = (sizes, low, mid, high, ...pages) => sizes.map((ct) => [ct, low * ct, mid * ct, high * ct, mid * ct, ...pages]);
  const SIZES = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5];
  const STONES = {
    "white|Natural": {
      title: "White diamonds, natural", basis: "one round stone, VS2–SI1, G–H", sure: "Good up to 2 ct, fair above (4 to 7 stones a size)",
      note: "Two sources: CaratRadar’s table for these grades, and the middle price of Mikado’s stones for sale (274 at ½ ct, 195 at 1 ct, 37 at 2 ct).",
      ours: (ct) => B[ct].Natural,
      rows: [
        [0.25, 305, 350, 395, 350, ["CaratRadar, 0.3 ct", cr("0-3")]],
        [0.5, 680, 950, 1050, 950, ["CaratRadar", cr("0-5")], ["0.50 ct H SI1, $1,050", mik("0-50-ct-h-si1-round-diamond-40e7ef61")]],
        [0.75, 1030, 1800, 2070, 1800, ["CaratRadar, 0.7 ct", cr("0-7")], ["0.75 ct G SI1, $2,220", mik("0-75-ct-g-si1-round-diamond-fc3ee6ce")]],
        [1, 2750, 3700, 4030, 0, ["CaratRadar", cr("1")], ["1.00 ct H VS2, $4,000", mik("1-00-ct-h-vs2-round-diamond-9f5a9a29")]],
        [1.5, 6770, 8650, 8980, 0, ["CaratRadar", cr("1-5")], ["1.50 ct H SI1, $8,660", mik("1-50-ct-h-si1-round-diamond-5e56e239")]],
        [2, 14770, 18600, 19930, 0, ["CaratRadar", cr("2")], ["2.00 ct H VS2, $20,320", mik("2-00-ct-h-vs2-round-diamond-a759e5cd")]],
        [3, 36620, 46000, 48790, 0, ["CaratRadar", cr("3")], ["3.01 ct G SI1, $48,950", mik("3-01-ct-g-si1-round-diamond-1f21f795")]],
        [4, 65630, 82000, 87140, 0, ["CaratRadar", cr("4")], ["4.00 ct G SI1, $71,650", mik("4-00-ct-g-si1-round-diamond-f54eef79")]],
        [5, 96320, 122000, 145180, 0, ["CaratRadar", cr("5")], ["5.01 ct H VS2, $148,530", mik("5-01-ct-h-vs2-round-diamond-03bf0409")]],
      ],
    },
    "white|Lab": {
      title: "White diamonds, lab grown", basis: "one round stone, VS1–VS2, F–H", sure: "Good (nearly 300,000 stones listed); prices still drift",
      note: "CaratRadar, Mikado and Modern Jeweler’s survey. Lab engagement rings keep your own rule of $350 a carat, which this does not touch.",
      ours: (ct) => B[ct].Lab,
      rows: [
        [0.25, 110, 165, 185, 0, ["CaratRadar", cr("0-2", "Lab")]],
        [0.5, 240, 330, 490, 0, ["CaratRadar", cr("0-5", "Lab")], ["0.50 ct E VS2, $390", mik("0-50-ct-e-vs2-round-lab-grown-diamond-8bcf6232")]],
        [0.75, 305, 420, 610, 420, ["CaratRadar, 0.7 ct", cr("0-7", "Lab")], ["0.72 ct D VS1, $470", mik("0-72-ct-d-vs1-round-lab-grown-diamond-fb686670")]],
        [1, 300, 500, 710, 500, ["CaratRadar", cr("1", "Lab")], ["1.01 ct E VS2, $550", mik("1-01-ct-e-vs2-round-lab-grown-diamond-dbe3aa2d")]],
        [1.5, 430, 675, 805, 675, ["CaratRadar", cr("1-5", "Lab")], ["1.51 ct E VS1, $660", mik("1-51-ct-e-vs1-round-lab-grown-diamond-7a716db0")]],
        [2, 550, 875, 1155, 875, ["CaratRadar", cr("2", "Lab")], ["2.00 ct E VS2, $860", mik("2-00-ct-e-vs2-round-lab-grown-diamond-4bb3854d")]],
        [3, 810, 1350, 1395, 1350, ["CaratRadar", cr("3", "Lab")], ["3.01 ct E VS1, $1,370", mik("3-01-ct-e-vs1-round-lab-grown-diamond-8141f756")]],
        [4, 1050, 1600, 1765, 1600, ["CaratRadar", cr("4", "Lab")], ["4.07 ct E VS1, $1,490", mik("4-07-ct-e-vs1-round-lab-grown-diamond-4bd427aa")]],
        [5, 1350, 1950, 2050, 1950, ["CaratRadar", cr("5", "Lab")], ["5.07 ct E VS1, $1,940", mik("5-07-ct-e-vs1-round-lab-grown-diamond-e2dc0339")]],
      ],
    },
    "fancy-yellow|Natural|Fancy Light": {
      title: "Yellow diamonds, natural, Fancy Light", basis: "one stone, VS2–SI1, any shape but round (ours: cushion)", sure: "Fair at 1 to 3 ct, rough above",
      note: "Mikado and Leibish, 58 stones. ¼ ct and 4 ct are worked out from the sizes beside them: none were for sale.", ours: yellow("Fancy Light"),
      rows: [
        [0.25, 0, 450, 0, 450],
        [0.5, 1145, 1200, 1915, 1200, ["0.55 ct SI1 radiant, $1,310", lei("fancy-light-yellow-radiant-308219")]],
        [0.75, 2500, 2650, 4165, 2650, ["0.75 ct SI1 cushion, $2,710", mik("0-75-ct-fancy-light-yellow-si1-cushion-modified-diamond-4f599a6f")]],
        [1, 3530, 4300, 5700, 4300, ["1.01 ct VS2 cushion, $4,372", lei("fancy-light-yellow-cushion-610919")]],
        [1.5, 5510, 7000, 7465, 7000, ["1.41 ct SI1 cushion, $6,022", lei("fancy-light-yellow-cushion-564328")]],
        [2, 10920, 11700, 12300, 0, ["2.02 ct VS2 cushion, $11,715", lei("fancy-light-yellow-cushion-608062")]],
        [3, 17160, 22500, 28180, 22500, ["3.00 ct SI1 heart, $17,020", mik("3-00-ct-fancy-light-yellow-si1-heart-diamond-3cdcb4c5")]],
        [4, 0, 36000, 0, 36000],
        [5, 37600, 52500, 63500, 52500, ["5.10 ct SI1 cushion, $64,809", lei("fancy-light-yellow-cushion-592344")]],
      ],
    },
    "fancy-yellow|Natural|Fancy": {
      title: "Yellow diamonds, natural, Fancy", basis: "one stone, VS2–SI1, any shape but round (ours: cushion)", sure: "Good at 1 to 2 ct, fair to 3 ct, rough above",
      note: "Mikado and Leibish, 118 stones. At 5 ct the shape matters most: cushions ask $65,390 and $80,730, a radiant $107,810, a pear $137,300.", ours: yellow("Fancy"),
      rows: [
        [0.25, 0, 750, 0, 750],
        [0.5, 1165, 2000, 3250, 2000, ["0.50 ct VS2 pear, $2,170", lei("fancy-yellow-pear-643583")]],
        [0.75, 2810, 3600, 4530, 3600, ["0.71 ct VS2 cushion, $3,690", mik("0-71-ct-fancy-yellow-vs2-cushion-modified-diamond-d7be3668")]],
        [1, 4585, 5500, 8460, 5500, ["1.03 ct VS2 oval, $5,630", mik("1-03-ct-fancy-yellow-vs2-oval-diamond-1e151821")]],
        [1.5, 6665, 8350, 10600, 0, ["1.50 ct VS2 cushion, $8,350", mik("1-50-ct-fancy-yellow-vs2-cushion-modified-diamond-2345622f")]],
        [2, 12775, 14900, 18920, 0, ["2.00 ct VS2 cushion, $14,100", lei("fancy-yellow-cushion-398212")]],
        [3, 26545, 32000, 36005, 32000, ["3.03 ct SI1 heart, $30,824", lei("fancy-yellow-heart-402950")]],
        [4, 33200, 46000, 51400, 46000, ["4.04 ct SI1 cushion, $45,873", lei("fancy-yellow-cushion-629352")]],
        [5, 65000, 80000, 107500, 80000, ["5.01 ct VS2 radiant, $107,810", mik("5-01-ct-fancy-yellow-vs2-radiant-diamond-4615b2f9")]],
      ],
    },
    "fancy-yellow|Natural|Fancy Intense": {
      title: "Yellow diamonds, natural, Fancy Intense", basis: "one stone, VS2–SI1, any shape but round (ours: cushion)", sure: "Good at 1 to 2 ct, fair to 3 ct, rough above",
      note: "Mikado and Leibish, 106 stones; at 5 ct only one of this clarity, so the nine of other clarities were read too.", ours: yellow("Fancy Intense"),
      rows: [
        [0.25, 0, 975, 0, 975],
        [0.5, 2300, 2650, 3205, 2650, ["0.50 ct VS2 pear, $2,635", lei("fancy-intense-yellow-pear-625050")]],
        [0.75, 3880, 4200, 4740, 4200, ["0.75 ct SI1 radiant, $4,225", lei("fancy-intense-yellow-radiant-604157")]],
        [1, 6120, 7900, 8575, 7900, ["1.01 ct VS2 heart, $7,877", lei("fancy-intense-yellow-heart-520173")]],
        [1.5, 12380, 13900, 14860, 13900, ["1.50 ct VS2 cushion, $13,795", lei("fancy-intense-yellow-cushion-668694")]],
        [2, 16450, 23800, 30005, 0, ["2.00 ct SI1 radiant, $18,700", lei("2-00-carat-fancy-intense-yellow-radiant-diamond-si1-gia")]],
        [3, 50970, 60000, 64090, 0, ["3.01 ct VS2 cushion, $60,110", mik("3-01-ct-fancy-intense-yellow-vs2-cushion-brilliant-diamond-750c6901")]],
        [4, 73200, 92000, 108265, 0, ["4.07 ct VS2 radiant, $110,160", mik("4-07-ct-fancy-intense-yellow-vs2-radiant-diamond-3320ed52")]],
        [5, 116550, 130000, 141500, 130000, ["5.10 ct VS2 radiant, $133,380", mik("5-10-ct-fancy-intense-yellow-vs2-radiant-diamond-44e33512")]],
      ],
    },
    "fancy-yellow|Natural|Fancy Vivid": {
      title: "Yellow diamonds, natural, Fancy Vivid", basis: "one stone, VS2–SI1, any shape but round (ours: cushion)", sure: "Fair at 1 ct, rough from 2 ct (one to three stones a size)",
      note: "Mikado and Leibish, 48 stones. 4 ct is worked out from 3 and 5 ct: the only one for sale was a lower clarity.", ours: yellow("Fancy Vivid"),
      rows: [
        [0.25, 0, 1475, 0, 1475],
        [0.5, 3420, 4000, 4900, 4000, ["0.50 ct VS2 oval, $4,260", mik("0-50-ct-fancy-vivid-yellow-vs2-oval-diamond-14e99dc8")]],
        [0.75, 7075, 8000, 9690, 8000, ["0.75 ct SI1 heart, $8,973", lei("fancy-vivid-yellow-heart-687579")]],
        [1, 11930, 12600, 17100, 12600, ["1.01 ct VS2 cushion, $12,725", lei("fancy-intense-yellow-cushion-699881")]],
        [1.5, 0, 24800, 0, 24800, ["1.50 ct VS2 radiant, $24,850", mik("1-50-ct-fancy-vivid-yellow-vs2-radiant-diamond-874adfbd")]],
        [2, 39310, 48000, 48610, 48000, ["2.02 ct SI1 heart, $48,580", lei("fancy-vivid-yellow-heart-439254")]],
        [3, 101500, 118000, 135400, 118000, ["2.81 ct VS2 cushion, $95,078", lei("2-81-carat-fancy-vivid-yellow-cushion-diamond-vs2-gia")], ["3.01 ct VS2 heart, $135,820", mik("3-01-ct-fancy-vivid-yellow-vs2-heart-diamond-4de6b3f6")]],
        [4, 0, 168000, 0, 168000],
        [5, 218065, 236000, 253590, 0, ["5.27 ct SI1 cushion, $229,840", mik("5-27-ct-fancy-vivid-yellow-si1-cushion-modified-diamond-c142876e")], ["5.44 ct VS2 cushion, $275,908", lei("5-44-carat-fancy-vivid-yellow-cushion-diamond-vs2-gia")]],
      ],
    },
    "fancy-yellow|Lab|Fancy Vivid": {
      title: "Yellow diamonds, lab grown, Fancy Vivid", basis: "one stone (ours: cushion)", sure: "Good (338 stones at Mikado)",
      note: "Used by the yellow earrings. Yellow engagement rings keep your own rule of $350 a carat.", ours: (ct, shape) => B[ct].Lab * G["fancy-yellow"].center.Lab * (SH[shape || "Cushion"] || 1),
      rows: [
        [0.25, 0, 225, 0, 225],
        [0.5, 290, 450, 520, 450, ["0.50 ct VS1 pear, $390", mik("0-50-ct-fancy-vivid-yellow-vs1-pear-lab-grown-diamond-cf18c795")]],
        [0.75, 430, 500, 670, 0, ["0.74 ct VS1 round, $430", mik("0-74-ct-fancy-vivid-yellow-vs1-round-lab-grown-diamond-bb7f76f6")]],
        [1, 560, 640, 950, 0, ["1.00 ct VS2 radiant, $590", mik("1-00-ct-fancy-vivid-yellow-vs2-radiant-lab-grown-diamond-b24dd7d5")]],
        [1.5, 940, 1000, 1915, 1000, ["1.50 ct VS2 pear, $1,010", mik("1-50-ct-fancy-vivid-yellow-vs2-pear-lab-grown-diamond-eb6917d1")]],
        [2, 1370, 1575, 2410, 1575, ["2.01 ct VVS2 pear, $1,550", mik("2-01-ct-fancy-vivid-yellow-vvs2-pear-lab-grown-diamond-9e8163a8")]],
        [3, 1840, 1950, 2100, 1950, ["3.00 ct VVS2 radiant, $1,920", mik("3-00-ct-fancy-vivid-yellow-vvs2-radiant-lab-grown-diamond-fc0ab06e")]],
        [4, 2175, 2300, 2370, 2300, ["4.02 ct VVS2 radiant, $2,300", mik("4-02-ct-fancy-vivid-yellow-vvs2-radiant-lab-grown-diamond-2eb0682a")]],
        [5, 2830, 2950, 3240, 2950, ["5.00 ct VS2 radiant, $2,940", mik("5-00-ct-fancy-vivid-yellow-vs2-radiant-lab-grown-diamond-6b62b583")]],
      ],
    },
    "sapphire|Natural": {
      title: "Blue sapphire, natural", basis: "one stone, fine, eye-clean", sure: "Rough: one grade name covers a wide range",
      note: "Angara and Africa Gems (heated) at the low end, Leibish (fine Sri Lanka, 290 stones) at the high end.", ours: gem("sapphire", "Natural"),
      rows: [
        [0.25, 115, 200, 260, 0, ["Africa Gems, round AA and AAA", afr("calibrated-blue-sapphire-round-aa")]],
        [0.5, 490, 680, 940, 0, ["0.54 ct Sri Lanka round, $883", lei("blue-sri-lanka-round-sapphire-686727")], ["Africa Gems, AAA", afr("calibrated-blue-sapphire-round-aaa")]],
        [0.75, 505, 1200, 1685, 0, ["0.75 ct Sri Lanka cushion, $1,563", lei("blue-sri-lanka-cushion-sapphire-686709")], ["Africa Gems, AAA", afr("calibrated-blue-sapphire-round-aaa")]],
        [1, 590, 1550, 2890, 0, ["1.00 ct Sri Lanka cushion, $2,220", lei("blue-sri-lanka-cushion-sapphire-650690")], ["Angara", ang("blue+sapphire")]],
        [1.5, 1030, 2800, 4565, 0, ["1.49 ct Sri Lanka cushion, $3,885", lei("blue-sri-lanka-cushion-sapphire-655014")], ["Angara", ang("blue+sapphire")]],
        [2, 6000, 7300, 8560, 0, ["2.09 ct Sri Lanka round, $7,875", lei("blue-sri-lanka-round-sapphire-692272")], ["Angara", ang("blue+sapphire")]],
        [3, 7630, 13000, 14320, 13000, ["3.14 ct Sri Lanka emerald cut, $13,382", lei("3-14-carat-gemstone")], ["Angara", ang("blue+sapphire")]],
        [4, 16410, 19000, 19740, 19000, ["4.09 ct Sri Lanka cushion, $20,182", lei("4-09-carat-sri-lanka-sapphire")], ["Angara", ang("blue+sapphire")]],
        [5, 21090, 28000, 30550, 28000, ["5.03 ct Sri Lanka cushion, $27,312", lei("5-03-carat-gemstone")]],
      ],
    },
    "pink-sapphire|Natural": {
      title: "Pink sapphire, natural", basis: "one stone, fine, eye-clean", sure: "Rough: few stones from 4 ct",
      note: "Africa Gems and Angara at the low end, Leibish (Madagascar) and Fire & Brilliance at the high end.", ours: gem("pink-sapphire", "Natural"),
      rows: [
        [0.25, 80, 125, 130, 0, ["Africa Gems, round AA", afr("calibrated-pink-sapphire-round-aa")]],
        [0.5, 270, 600, 900, 0, ["Africa Gems, round AA", afr("calibrated-pink-sapphire-round-aa")], ["Fire & Brilliance, 0.65 ct $1,165", fab("round-pink-sapphire-natural-gemstones")]],
        [0.75, 535, 1050, 1710, 0, ["Africa Gems, round AA", afr("calibrated-pink-sapphire-round-aa")], ["Fire & Brilliance, 0.70 ct $1,595", fab("round-pink-sapphire-natural-gemstones")]],
        [1, 785, 2100, 2715, 0, ["1.19 ct Madagascar round, $2,825", lei("sapphire-701021")], ["Angara", ang("pink+sapphire")]],
        [1.5, 3540, 4000, 8005, 0, ["1.53 ct Madagascar pear, $4,384", lei("pink-madagascar-pear-sapphire-609549")]],
        [2, 5735, 7400, 8555, 0, ["2.03 ct Madagascar cushion, $7,652", lei("pink-madagascar-cushion-sapphire-686796")], ["Angara", ang("pink+sapphire")]],
        [3, 11355, 14500, 17345, 14500, ["3.22 ct Sri Lanka cushion, $15,363", lei("3-22-carat-gemstone")], ["Angara", ang("pink+sapphire")]],
        [4, 18185, 22000, 23780, 22000, ["4.01 ct Madagascar oval, $23,839", lei("4-01-carat-gemstone")]],
        [5, 34110, 40000, 60950, 40000, ["4.69 ct Madagascar, no heat, $35,791", lei("4-69-carat-gemstone")]],
      ],
    },
    "teal-sapphire|Natural": {
      title: "Teal sapphire, natural", basis: "one stone, fine, eye-clean", sure: "Rough: 15 stones, sold as green, from Madagascar",
      note: "Leibish. 1 and 4 ct are worked out from the sizes beside them.", ours: gem("teal-sapphire", "Natural"),
      rows: [
        [1, 0, 1500, 0, 0],
        [2, 3000, 4000, 4000, 4000, ["2.01 ct emerald cut, $4,020", lei("2-01-carat-1")]],
        [3, 6450, 6500, 6970, 6500, ["3.01 ct oval, no heat, $6,481", lei("3-01-carat-gemstone")]],
        [4, 0, 10000, 0, 10000],
        [5, 12800, 14000, 14100, 14000, ["5.01 ct oval, no heat, $14,128", lei("5-01-carat-gemstone-2")]],
      ],
    },
    "ruby|Natural": {
      title: "Ruby, natural", basis: "one stone, fine, eye-clean", sure: "Very rough: treated rubies sell for a tenth of fine ones",
      note: "Angara (heated or treated) at the low end, Leibish (fine Burma and Mozambique) at the high end. Ours sits between them at every size, so nothing is suggested until you have your gem dealer’s own quote.", ours: gem("ruby", "Natural"),
      rows: [
        [0.25, 85, 200, 335, 0, ["Africa Gems, round AA", afr("calibrated-ruby-round-a")]],
        [0.5, 660, 1250, 2540, 0, ["0.47 ct Burma emerald cut, $861", lei("red-burma-emerald-ruby-624608")], ["Angara", ang("ruby")]],
        [0.75, 1300, 2000, 3790, 0, ["0.72 ct Mozambique round, $2,361", lei("0-72-carat")]],
        [1, 1215, 3000, 8875, 0, ["1.23 ct Burma oval, $4,676", lei("1-23-carat-gemstone-grs")], ["Angara", ang("ruby")]],
        [1.5, 1405, 7000, 16595, 0, ["1.70 ct Mozambique pear, $9,450", lei("red-mozambique-pear-ruby-143319")]],
        [2, 1285, 12000, 23095, 0, ["2.01 ct Mozambique oval, $15,778", lei("red-mozambique-oval-ruby-545969")]],
        [3, 1785, 30000, 50195, 0, ["3.04 ct Burma oval, no heat, $41,201", lei("3-04-carat-gemstone-grs")]],
        [4, 2225, 50000, 211595, 0, ["4.21 ct Burma emerald cut, $31,254", lei("red-burma-emerald-ruby-491461")]],
        [5, 3090, 90000, 409925, 0, ["5.01 ct Mozambique cushion, $186,372", lei("ruby-701028")]],
      ],
    },
    "emerald|Natural": {
      title: "Emerald, natural", basis: "one stone, fine, eye-clean", sure: "Very rough: origin and clarity move the price five times over",
      note: "Angara at the low end, Leibish (Colombia and Zambia) at the high end. Under 1 ct loose stones ask more than ours, but Angara’s finished rings do not, so those sizes are left alone.", ours: gem("emerald", "Natural"),
      rows: [
        [0.25, 205, 300, 545, 0, ["Africa Gems, oval AA", afr("calibrated-emerald-oval-a")]],
        [0.5, 895, 1000, 1600, 0, ["Africa Gems, oval AA", afr("calibrated-emerald-oval-a")]],
        [0.75, 0, 1650, 0, 0, ["Africa Gems, oval AA", afr("calibrated-emerald-oval-a")]],
        [1, 1235, 3100, 9855, 0, ["1.03 ct Colombia, $3,128", lei("green-colombia-emerald-emerald-630130")], ["Angara", ang("emerald")]],
        [1.5, 1875, 5700, 11755, 0, ["1.64 ct Zambia oval, $6,480", lei("1-64-carat-green-oval-emerald")], ["Angara", ang("emerald")]],
        [2, 3760, 8000, 10430, 0, ["2.30 ct Zambia oval, $9,047", lei("2-30-carat-green-oval-emerald")], ["Angara", ang("emerald")]],
        [3, 4815, 14000, 20900, 14000, ["3.36 ct Colombia, $14,582", lei("green-colombia-emerald-emerald-645859")], ["Angara", ang("emerald")]],
        [4, 3060, 17500, 20890, 17500, ["3.69 ct Colombia, $17,591", lei("green-colombia-emerald-emerald-690422")], ["Angara", ang("emerald")]],
        [5, 6635, 20000, 21350, 20000, ["5.01 ct pear, $21,393", lei("5-01-carat-green-pear-emerald")], ["Angara", ang("emerald")]],
      ],
    },
    "aquamarine|Natural": {
      title: "Aquamarine", basis: "one stone, fine, eye-clean", sure: "Fair", note: "Angara and Fire & Brilliance.", ours: gem("aquamarine", "Natural"),
      rows: [
        [0.25, 0, 125, 0, 125],
        [0.5, 0, 300, 0, 300],
        [0.75, 495, 525, 610, 525, ["Fire & Brilliance, 0.75 ct $495", fab("oval-aquamarine-natural-gemstones")]],
        [1, 705, 725, 760, 725, ["Fire & Brilliance, 1.20 ct $845", fab("oval-aquamarine-natural-gemstones")]],
        [1.5, 1100, 1150, 1355, 0, ["Angara", ang("aquamarine")]],
        [2, 1280, 1800, 2080, 0, ["Fire & Brilliance, 2.40 ct $2,495", fab("oval-aquamarine-natural-gemstones")]],
        [3, 1455, 2400, 3170, 2400, ["Angara", ang("aquamarine")]],
        [4, 2195, 3400, 4085, 3400, ["Angara", ang("aquamarine")]],
        [5, 2635, 4000, 4215, 4000, ["Angara", ang("aquamarine")]],
      ],
    },
    "morganite|Natural": {
      title: "Morganite", basis: "one stone, fine, eye-clean", sure: "Fair", note: "Angara and Fire & Brilliance.", ours: gem("morganite", "Natural"),
      rows: [
        [1, 395, 500, 620, 500, ["Fire & Brilliance, 1.15 ct $715", fab("oval-morganite-natural-gemstones")], ["Angara", ang("morganite")]],
        [2, 790, 1150, 1520, 0, ["Fire & Brilliance, 2.10 ct $1,595", fab("round-morganite-natural-gemstones")]],
        [3, 1590, 1850, 2130, 1850, ["Fire & Brilliance, 3.25 ct $2,305", fab("round-morganite-natural-gemstones")]],
        [4, 1290, 2050, 2680, 2050, ["Angara", ang("morganite")]],
        [5, 1485, 2275, 2300, 2275, ["Angara", ang("morganite")]],
      ],
    },
    "pink-tourmaline|Natural": {
      title: "Pink tourmaline", basis: "one stone, fine, eye-clean", sure: "Fair", note: "Angara and Fire & Brilliance.", ours: gem("pink-tourmaline", "Natural"),
      rows: [
        [0.25, 0, 150, 0, 150],
        [0.5, 0, 350, 0, 350, ["Fire & Brilliance, 0.50 ct $365", fab("round-pink-tourmaline-natural-gemstones")]],
        [0.75, 570, 600, 665, 600, ["Fire & Brilliance, 0.70 ct $535", fab("round-pink-tourmaline-natural-gemstones")], ["Angara", ang("pink+tourmaline")]],
        [1, 680, 725, 745, 725, ["Fire & Brilliance, 1.00 ct $745", fab("round-pink-tourmaline-natural-gemstones")]],
        [1.5, 0, 1150, 0, 1150, ["Angara", ang("pink+tourmaline")]],
      ],
    },
    "garnet|Natural": {
      title: "Garnet", basis: "one stone, fine, eye-clean", sure: "Fair; small sums", note: "Angara. Not sold loose under 1 ct at the shops read.", ours: gem("garnet", "Natural"),
      rows: [[0.25, 0, 0, 0, 0], [0.5, 0, 0, 0, 0], [0.75, 0, 0, 0, 0], [1, 180, 270, 360, 0, ["Angara", ang("garnet")]], [1.5, 390, 400, 410, 0, ["Angara", ang("garnet")]]],
    },
    "amethyst|Natural": {
      title: "Amethyst", basis: "one stone, fine, eye-clean", sure: "Fair; small sums", note: "Angara. Not sold loose under 1 ct at the shops read.", ours: gem("amethyst", "Natural"),
      rows: [[0.25, 0, 0, 0, 0], [0.5, 0, 0, 0, 0], [0.75, 0, 0, 0, 0], [1, 205, 290, 375, 0, ["Angara", ang("amethyst")]], [1.5, 430, 435, 440, 0, ["Angara", ang("amethyst")]]],
    },
    "alexandrite|Natural": {
      title: "Alexandrite, natural", basis: "one stone, fine, eye-clean", sure: "Unknown above ⅓ ct: get a dealer’s quote before selling one",
      note: "Africa Gems asks $4,296 to $5,108 a carat at ¼ ct. No larger natural stone was found for sale.", ours: gem("alexandrite", "Natural"),
      rows: [[0.25, 1075, 1175, 1275, 0, ["Africa Gems, oval AAA", afr("calibrated-alexandrite-oval-aaa")]], [0.5, 0, 0, 0, 0], [0.75, 0, 0, 0, 0], [1, 0, 0, 0, 0], [1.5, 0, 0, 0, 0]],
    },
    "peridot|Natural": {
      title: "Peridot", basis: "one stone, fine, eye-clean", sure: "Fair; small sums", note: "Fire & Brilliance and Angara.", ours: gem("peridot", "Natural"),
      rows: [[0.25, 0, 0, 0, 0], [0.5, 0, 0, 0, 0], [0.75, 0, 245, 0, 0, ["Fire & Brilliance, 0.75 ct $245", fab("pear-green-peridot-natural-gemstones")]], [1, 245, 260, 305, 0, ["Fire & Brilliance, 1.25 ct $285", fab("round-green-peridot-natural-gemstones")]], [1.5, 365, 400, 550, 0, ["Fire & Brilliance, 1.40 ct $365", fab("round-green-peridot-natural-gemstones")], ["Angara", ang("peridot")]]],
    },
    "citrine|Natural": {
      title: "Citrine", basis: "one stone, fine, eye-clean", sure: "Fair; small sums", note: "Angara. Not sold loose under 1 ct at the shops read.", ours: gem("citrine", "Natural"),
      rows: [[0.25, 0, 0, 0, 0], [0.5, 0, 0, 0, 0], [0.75, 0, 0, 0, 0], [1, 445, 450, 450, 0, ["Angara", ang("citrine")]], [1.5, 400, 405, 760, 0, ["Angara", ang("citrine")]]],
    },
    "blue-topaz|Natural": {
      title: "Blue topaz", basis: "one stone, fine, eye-clean", sure: "Fair; small sums", note: "Fire & Brilliance (Swiss and London) and Angara (London).", ours: gem("blue-topaz", "Natural"),
      rows: [[0.25, 0, 0, 0, 0], [0.5, 0, 0, 0, 0], [0.75, 115, 125, 155, 0, ["Fire & Brilliance, 0.75 ct $115", fab("marquise-swiss-blue-topaz-natural-gemstones")]], [1, 145, 165, 315, 0, ["Fire & Brilliance, 1.10 ct $145", fab("round-swiss-blue-topaz-natural-gemstones")]], [1.5, 185, 205, 400, 0, ["Fire & Brilliance, 1.70 ct $205", fab("round-swiss-blue-topaz-natural-gemstones")], ["Angara, London blue", ang("london+blue+topaz")]]],
    },
    "sapphire|Lab": {
      title: "Sapphire, lab created (blue, pink, teal)", basis: "one stone, by the carat", sure: "Good for a named maker (Chatham)",
      note: "Chatham asks $412 a carat at every size from ¼ to 5 ct; Fire & Brilliance $242 to $331, Angara $455 to $765. Unbranded stones cost far less.", ours: gem("sapphire", "Lab"),
      rows: flat(SIZES, 245, 400, 765, ["Chatham at Africa Gems", afr("calibrated-chatham-blue-sapphire-oval")], ["Angara", ang("blue+sapphire")]),
    },
    "ruby|Lab": {
      title: "Ruby, lab created", basis: "one stone, by the carat", sure: "Good for a named maker (Chatham)",
      note: "Chatham asks $437 a carat at every size, Angara $378 to $669. Angara’s finished 6 ct ring at $3,365 works out lower, so large ones may not bear the full figure.", ours: gem("ruby", "Lab"),
      rows: flat(SIZES, 380, 420, 670, ["Chatham at Africa Gems", afr("calibrated-chatham-ruby-oval")], ["Angara", ang("ruby")]),
    },
    "emerald|Lab": {
      title: "Emerald, lab created", basis: "one stone, by the carat", sure: "Good for a named maker (Chatham)",
      note: "Chatham asks $462 a carat at every size; Fire & Brilliance $402 to $473, Angara $550 to $1,250.", ours: gem("emerald", "Lab"),
      rows: flat(SIZES, 400, 450, 1250, ["Chatham at Africa Gems", afr("calibrated-chatham-emerald-oval")], ["Fire & Brilliance, 1.20 ct $525", fab("oval-chatham-lab-grown-emerald-gems")]),
    },
    "alexandrite|Lab": {
      title: "Alexandrite, lab created", basis: "one stone, by the carat", sure: "Good for a named maker (Chatham)",
      note: "Chatham asks $412 a carat at every size, Fire & Brilliance about $495.", ours: gem("alexandrite", "Lab"),
      rows: flat([0.25, 0.5, 0.75, 1, 1.5], 410, 410, 495, ["Chatham at Africa Gems", afr("calibrated-chatham-alexandrite-round")]),
    },
  };
  ["pink-sapphire", "teal-sapphire"].forEach((k) => { STONES[`${k}|Lab`] = Object.assign({}, STONES["sapphire|Lab"], { ours: gem(k, "Lab"), same: true }); }); // one market, one table on the page

  /* ---------- Accent stones, per carat of total weight ---------- */
  const qn = (h) => `https://www.quince.com/women/${h}`;
  const bn = (h) => `https://www.bluenile.com/${h}`;
  const bc = (h) => `https://beyondcarat.com/products/${h}`;
  const an = (h) => `https://www.angara.com/p/${h}`;
  const SMALL = {
    "white|Lab": { title: "White diamonds, lab grown", low: 100, mid: 250, high: 600, set: 250, sure: "Fair: worked back from finished pieces",
      note: "Finished bracelets, bands and hoops leave $100 to $320 a carat for the stones once our gold and labor are taken off; loose by the piece they ask $360 to $600.",
      pages: [["Quince tennis bracelet, 5 ct $2,600", qn("14k-gold-lab-grown-diamond-tennis-bracelet---5ctw")], ["Africa Gems, loose", afr("calibrated-lab-grown-melee-e")]] },
    "white|Natural": { title: "White diamonds, natural", low: 500, mid: 1000, high: 2040, set: 1000, sure: "Fair: worked back from finished pieces",
      note: "Finished 5 ct bracelets leave $500 to $1,200 a carat; parcels sell at $650 to $800, single stones at $1,750 to $2,040.",
      pages: [["Leibish bracelet, 5.10 ct $6,870", lei("14k-white-gold-round-brilliant-tennis-bracelet")], ["Stachura, parcels", "https://www.stachurawholesalegemstones.com/fine-diamond-melee.html"], ["Africa Gems, loose", afr("calibrated-precision-diamond-vs-fg")]] },
    "fancy-yellow|Lab": { title: "Yellow diamonds, lab grown", low: 0, mid: 0, high: 0, set: 0, sure: "Rough: no clean source found", note: "No shop found with a lab yellow bracelet or band to check against.", pages: [] },
    "fancy-yellow|Natural": { title: "Yellow diamonds, natural", low: 2300, mid: 2700, high: 3080, set: 0, sure: "Fair", note: "Two finished bracelets of 5 ct leave $2,300 to $2,700 a carat; loose single stones start at $3,080.",
      pages: [["Bracelet, 5.25 ct in 18K $17,472", "https://www.1stdibs.com/jewelry/bracelets/tennis-bracelets/525-carat-natural-fancy-yellow-diamond-18-karat-yellow-gold-tennis-bracelet/id-j_20281672"], ["Langerman, loose", "https://www.langerman-diamonds.com/products/fancyyellow-small-diamonds-melee"]] },
    "sapphire|Natural": { title: "Blue sapphire, natural", low: 675, mid: 750, high: 835, set: 750, sure: "Fair", note: "Angara’s finished 4.50 ct bracelet leaves $674 a carat; loose stones ask $700 to $833.",
      pages: [["Angara bracelet, 4.50 ct $5,786", an("round-blue-sapphire-link-tennis-bracelet-sb0176s")], ["Africa Gems, loose", afr("calibrated-blue-sapphire-round-aaa")]] },
    "pink-sapphire|Natural": { title: "Pink sapphire, natural", low: 455, mid: 650, high: 835, set: 650, sure: "Rough", note: "Loose stones ask $457 to $526 a carat in AA; finer ones nearer blue sapphire.", pages: [["Africa Gems, loose AA", afr("calibrated-pink-sapphire-round-aa")]] },
    "ruby|Natural": { title: "Ruby, natural", low: 565, mid: 850, high: 1300, set: 850, sure: "Fair", note: "Angara’s finished 4.50 ct bracelet leaves $754 a carat; loose stones ask $567 to $1,300.",
      pages: [["Angara bracelet, 4.50 ct $6,236", an("round-ruby-link-tennis-bracelet-sb0176r")], ["Africa Gems, loose", afr("calibrated-ruby-round-a")]] },
    "emerald|Natural": { title: "Emerald, natural", low: 735, mid: 1250, high: 2250, set: 0, sure: "Rough: grade decides", note: "Loose stones ask $735 to $2,250 a carat; Angara’s finished 3.15 ct AAA bracelet leaves $1,543.",
      pages: [["Angara bracelet, 3.15 ct $8,072", an("round-emerald-link-tennis-bracelet-sb0176e")], ["Africa Gems, loose AA", afr("calibrated-emerald-oval-a")]] },
    "rainbow|Natural": { title: "Rainbow sapphires, natural", low: 390, mid: 750, high: 835, set: 0, sure: "Rough", note: "Single colors ask $390 to $833 a carat loose; matching a run of colors costs more.", pages: [["Africa Gems, green", afr("calibrated-green-sapphire-round-aaa")], ["Africa Gems, blue", afr("calibrated-blue-sapphire-round-aaa")]] },
    "multi|Natural": { title: "Sapphire, ruby and emerald mix", low: 0, mid: 900, high: 0, set: 900, sure: "Rough", note: "The average of the three figures above.", pages: [] },
    "gem|Lab": { title: "Lab-created gems", low: 190, mid: 300, high: 460, set: 0, sure: "Fair", note: "Angara’s lab sapphire and diamond bracelet leaves about $190 a carat; Chatham’s loose stones ask $414 to $461.",
      pages: [["Angara bracelet, 4.48 ct $3,284", an("oval-lab-grown-blue-sapphire-and-diamond-tennis-link-bracelet-lsb0581sd")], ["Chatham at Africa Gems", afr("calibrated-chatham-blue-sapphire-oval")]] },
  };
  const smallKey = (key, o) => (SMALL[`${key}|${o}`] ? `${key}|${o}` : key !== "white" && o === "Lab" ? "gem|Lab" : null);
  const smallOurs = (key, o) => { const white = o === "Lab" ? I.labMeleeUsdPerCtw : I.naturalMeleeUsdPerCtw, a = key !== "white" && G[key] && G[key].accent; return a && a[o] != null ? a[o] : white; }; // as js/pricing.js picks it
  const smallRate = (key, o) => { const s = SMALL[smallKey(key, o)]; return (s && s.set) || smallOurs(key, o); };

  /* ---------- Grade and shape factors: [what, ours, low, high, suggested (0 = keep)] ---------- */
  const COLOR = { "I–J": 0.75 }, SHAPE = { Princess: 0.78, Asscher: 0.75 }; // natural stones only: a lab stone costs about the same in every shape
  const shapes = { Oval: [0.9, 1.01], Emerald: [0.83, 0.87], Cushion: [0.67, 0.92], Pear: [0.83, 1.02], Marquise: [0.98, 1.27], Radiant: [0.82, 1.01], Princess: [0.68, 0.82], Asscher: [0.68, 0.76], Heart: [0.68, 0.9] };
  const CN = PR.CLARITY.Natural, KN = PR.COLOR.Natural, CL = PR.CLARITY.Lab;
  const GRADES = [
    ["Natural, I1–I2 clarity", CN["I1–I2"].f, 0.3, 0.5, 0], ["Natural, SI1–SI2 clarity", CN["SI1–SI2"].f, 0.82, 0.87, 0], ["Natural, VS1–VVS2 clarity", CN["VS1–VVS2"].f, 1.17, 1.32, 0],
    ["Natural, I–J color", KN["I–J"].f, 0.66, 0.8, COLOR["I–J"]], ["Natural, D–F color", KN["D–F"].f, 1.18, 1.32, 0],
    ["Lab, VVS1–VVS2 clarity", CL["VVS1–VVS2"].f, 1, 1.03, 0], ["Lab, IF–FL clarity", CL["IF–FL"].f, 1.1, 1.35, 0],
    ...Object.keys(shapes).map((s) => [`Natural ${s.toLowerCase()} against round`, SH[s], shapes[s][0], shapes[s][1], SHAPE[s] || 0]),
  ];
  const GRADE_PAGES = [["CaratRadar, natural shapes", "https://caratradar.com/diamond-prices/natural-diamonds/"], ["CaratRadar, 1 ct grade table", cr("1")], ["Mikado, natural stones", "https://mikadodiamonds.com/collections/loose-natural-diamonds"]];

  /* ---------- A piece repriced with the suggested figures (the sheet's switch) ----------
     Only the stones change: gold, labor, markups and rounding are the engine's. Set prices, watches and the owners' lab
     engagement rule (band + $350 a carat) come back as they are. */
  const tableKey = (p, o, color) => { const g = PR.gemOf(p); return !g ? `white|${o}` : g.color ? `${p.gem}|${o}|${color}` : `${p.gem}|${o}`; };
  const rowAt = (T, ct) => (T && T.rows.find((r) => r[0] === ct)) || null;
  const ownRule = (p, o) => { const g = PR.gemOf(p); return p.cat === "engagement" && o === "Lab" && !!p.carats && !(g && !g.diamond); };
  function stone(p, o, ct, clarity, color) { // one centre stone at the suggested figure, before our stone markup
    const g = PR.gemOf(p), T = STONES[tableKey(p, o, color)], r = rowAt(T, ct), set = r && r[4];
    const cl = (PR.grades(p, o).C[clarity] || { f: 1 }).f;
    if (g) return (set || (T ? T.ours(ct, p.shape) : B[ct][o] * ((g.center && g.center[o]) || 0) * (SH[p.shape] || 1))) * cl;
    const col = (o === "Natural" && COLOR[color]) || (PR.COLOR[o][color] || { f: 1 }).f, sh = (o === "Natural" && SHAPE[p.shape]) || SH[p.shape] || 1;
    return (set || B[ct][o]) * cl * col * sh;
  }
  function quote(p, choice) {
    const q = PR.formula(p, choice), d = q.diamond && PR.DIAMONDS[q.diamond];
    if (q.price == null || q.fixed || !d || ownRule(p, d.origin)) return q;
    const o = d.origin, share = PR.gemShare(p), n = p.stones || 1;
    // small stones in the chosen color on a piece without a centre stone (2026-12-26), by the same factor js/pricing.js quote() uses
    const g = PR.gemOf(p), colorF = q.carat ? 1 : (PR.grades(p, o).K[q.color] || { f: 1 }).f;
    const accentUsd = p.accentCtw * (share * smallRate(p.gem, o) * (g && g.color ? colorF : 1) + (1 - share) * smallRate("white", o) * (g ? 1 : colorF)) * I.accentRetailFactor;
    const centerUsd = q.carat ? n * stone(p, o, q.carat / n, q.clarity, q.color) * I.centerDiamondAllowance : 0;
    return Object.assign({}, q, { accentUsd, centerUsd, price: Math.ceil((q.goldUsd + q.laborUsd + accentUsd + centerUsd) / I.roundingUsd - 1e-9) * I.roundingUsd });
  }

  /* ---------- Finished pieces: 14K, read on READ ----------
     MATCH: our SKU → [page at Beyond Carat, its price, the carats that price is for, the price list it follows]. Their lists add the
     same sum for a size whatever the piece: r rings and pendants, b tennis bracelets, n tennis necklaces; "" is one weight only.
     KINDS: pieces of the same kind for the rest, from as many shops as were found. An offer is { shop, at: [[carats, price, page]…],
     note }; a shop marked * was read from a search result, its page not opened. */
  const LISTS = {
    r: { 1: 0, 1.5: 590, 2: 790, 2.5: 1020, 3: 1210, 3.5: 1480, 4: 1590, 5: 1970 },
    b: { 1: 290, 1.5: 540, 2: 790, 2.5: 960, 3: 1130, 3.5: 1340, 4: 1540, 5: 1890, 6: 2240, 7: 2640, 8: 2890, 9: 3090, 10: 3290, 15: 4790, 20: 8290 },
    n: { 10: 0, 15: 1030, 20: 4030 },
  };
  const MATCH = {
    "BR-026": ["four-prongs-cushion-diamond-tennis-bracelet-in-rose-gold", 2549, 5, "b"],
    "BR-027": ["four-prongs-cushion-diamond-tennis-bracelet-in-rose-gold", 2549, 5, "b"],
    "BR-028": ["four-prongs-princess-diamond-tennis-bracelet-in-yellow-gold", 2549, 5, "b"],
    "BR-029": ["four-prongs-pear-diamond-tennis-bracelet-in-white-gold", 2549, 5, "b"],
    "BR-061": ["four-prongs-cushion-diamond-tennis-bracelet-in-rose-gold", 2549, 5, "b"],
    "CH-021": ["four-prong-round-diamond-tennis-necklace-in-white-gold", 9519, 10, "n"],
    "CH-022": ["three-prong-round-diamond-tennis-necklace-in-white-gold", 9519, 10, "n"],
    "CH-023": ["three-prong-pear-diamond-tennis-necklace-in-rose-gold", 9519, 10, "n"],
    "CH-024": ["four-prong-emerald-diamond-tennis-necklace-in-yellow-gold", 9519, 10, "n"],
    "CH-025": ["four-prong-oval-diamond-tennis-necklace-in-yellow-gold", 9519, 10, "n"],
    "CH-026": ["four-prong-round-diamond-full-graduated-tennis-necklace-in-white-gold", 9519, 10, "n"],
    "CH-027": ["modern-four-prong-cushion-diamond-pendant-necklace-in-white-gold", 1749, 1.8, ""],
    "CH-028": ["east-west-modern-radiant-diamond-pendant-necklace-in-yellow-gold", 1739, 1.74, ""],
    "CH-029": ["four-prong-solitaire-asscher-diamond-pendant-necklace-in-rose-gold", 1709, 1, "r"],
    "CH-030": ["four-prong-chain-set-princess-diamond-pendant-necklace-in-white-gold", 1629, 1, "r"],
    "CH-031": ["east-west-chain-set-pear-diamond-pendant-necklace-in-yellow-gold", 1599, 1, "r"],
    "CH-032": ["east-west-chain-set-marquise-diamond-pendant-necklace-in-rose-gold", 1629, 1, "r"],
    "CH-033": ["basket-solitaire-oval-diamond-pendant-necklace-in-yellow-gold", 1759, 1, "r"],
    "CH-034": ["double-prong-basket-emerald-diamond-pendant-necklace-in-yellow-gold", 1829, 1, "r"],
    "CH-035": ["double-prong-solitaire-heart-diamond-pendant-necklace-in-white-gold", 1779, 1, "r"],
    "CH-036": ["pave-bail-oval-diamond-pendant-necklace-in-white-gold", 1829, 1.77, ""],
    "CH-037": ["pave-bail-pear-diamond-pendant-necklace-in-white-gold", 1879, 1.89, ""],
    "CH-038": ["modern-halo-oval-diamond-pendant-necklace-in-yellow-gold", 1929, 1.88, ""],
    "CH-039": ["floral-halo-cushion-diamond-pendant-necklace-in-rose-gold", 1839, 2.02, ""],
    "CH-040": ["floral-halo-pear-diamond-pendant-necklace-in-rose-gold", 1909, 1.94, ""],
    "CH-041": ["chain-set-halo-radiant-diamond-pendant-necklace-in-yellow-gold", 1949, 1.99, ""],
    "CH-042": ["chain-set-halo-heart-diamond-pendant-necklace-in-yellow-gold", 1959, 2.09, ""],
    "CH-043": ["chain-set-bezel-emerald-diamond-pendant-necklace-in-white-gold", 1709, 1, "r"],
    "CH-044": ["chain-set-bezel-marquise-diamond-pendant-necklace-in-white-gold", 1689, 1, "r"],
    "CH-045": ["claw-prong-asscher-diamond-pendant-necklace-in-yellow-gold", 1659, 1, "r"],
    "CH-046": ["chain-set-twist-marquise-diamond-pendant-necklace-in-rose-gold", 1819, 1, "r"],
    "CH-047": ["three-stone-emerald-and-pear-diamond-pendant-necklace-in-rose-gold", 2299, 3.36, ""],
    "CH-048": ["three-stone-oval-and-pear-diamond-pendant-necklace-in-white-gold", 2229, 3.08, ""],
    "CH-049": ["three-stone-round-diamond-drop-pendant-necklace-in-white-gold", 1499, 0.53, ""],
    "CH-050": ["leo-constellation-round-diamond-necklace-in-rose-gold", 2109, 1.59, ""],
    "CH-051": ["four-prong-round-diamond-ice-box-tennis-necklace-in-white-gold", 9819, 10, "n"],
    "CH-057": ["classic-halo-pear-diamond-pendant-necklace-in-white-gold", 2129, 2.54, ""],
    "CH-058": ["chain-set-bezel-oval-diamond-pendant-necklace-in-white-gold", 1689, 1, "r"],
    "CH-059": ["east-west-claw-prong-oval-diamond-pendant-necklace-in-rose-gold", 1689, 1, "r"],
    "CH-060": ["claw-prong-old-mine-cushion-diamond-pendant-necklace-in-yellow-gold", 1649, 1, "r"],
    "CH-061": ["chain-set-twist-marquise-diamond-pendant-necklace-in-rose-gold", 1819, 1, "r"],
    "CH-062": ["filigree-solitaire-cushion-diamond-pendant-necklace-in-white-gold", 1879, 1, "r"],
    "CH-063": ["east-west-pave-bail-marquise-diamond-pendant-necklace-in-yellow-gold", 1879, 1.67, ""],
    "CH-064": ["two-stone-round-diamond-drop-pendant-necklace-in-rose-gold", 1799, 1.92, ""],
    "CH-065": ["cluster-emerald-oval-and-round-diamond-pendant-necklace-in-white-gold", 2279, 2.97, ""],
    "CH-066": ["halo-pear-and-round-diamond-toi-et-moi-pendant-necklace-in-yellow-gold", 2519, 2, "r"],
    "CH-067": ["chain-set-emerald-and-pear-diamond-toi-et-moi-pendant-necklace-in-yellow-gold", 2099, 2, "r"],
    "ER-021": ["mara-sidestone-baguette-accent-round-diamond-engagement-ring-in-white-gold", 2049, 1, "r"],
    "ER-022": ["biscayne-floral-solitaire-round-diamond-engagement-ring-in-white-gold", 1509, 1, "r"],
    "ER-023": ["angelina-split-shank-cluster-round-diamond-engagement-ring-in-white-gold", 1979, 1, "r"],
    "ER-024": ["alessandra-marquise-side-halo-oval-diamond-engagement-ring-in-white-gold", 1349, 1, "r"],
    "ER-025": ["bezel-oval-pear-toi-et-moi-engagement-ring-in-white-gold", 2499, 2, "r"],
    "ER-026": ["truckee-east-west-cathedral-step-pear-diamond-engagement-ring-in-white-gold", 1569, 1, "r"],
    "ER-027": ["basket-emerald-emerald-toi-et-moi-engagement-ring-in-white-gold", 2349, 2, "r"],
    "ER-028": ["leonie-starburst-halo-emerald-diamond-engagement-ring-in-white-gold", 1579, 1, "r"],
    "ER-029": ["donatella-baguette-emerald-diamond-engagement-ring-in-white-gold", 1449, 1, "r"],
    "ER-030": ["bedford-half-bezel-solitaire-old-mine-cushion-diamond-engagement-ring-in-white-gold", 1359, 1, "r"],
    "ER-031": ["vero-vintage-twist-old-mine-cushion-diamond-engagement-ring-in-white-gold", 1599, 1, "r"],
    "ER-032": ["carlotta-scalloped-halo-cushion-diamond-engagement-ring-in-white-gold", 1559, 1, "r"],
    "ER-033": ["tulip-pear-pear-toi-et-moi-engagement-ring-in-white-gold", 2319, 2, "r"],
    "ER-034": ["melanie-solitaire-split-shank-pear-diamond-engagement-ring-in-rose-gold", 1449, 1, "r"],
    "ER-035": ["siesta-three-stone-engraved-step-pear-diamond-engagement-ring-in-white-gold", 1919, 1, "r"],
    "ER-036": ["gianna-vintage-double-halo-radiant-diamond-engagement-ring-in-white-gold", 2179, 1, "r"],
    "ER-037": ["inverness-leaf-split-shank-radiant-diamond-engagement-ring-in-white-gold", 1999, 1, "r"],
    "ER-038": ["manoa-engraved-leaf-radiant-diamond-engagement-ring-in-white-gold", 1939, 1, "r"],
    "ER-039": ["petal-marquise-marquise-toi-et-moi-engagement-ring-in-white-gold", 2499, 2, "r"],
    "ER-040": ["kiawah-floral-vine-dutch-marquise-diamond-engagement-ring-in-yellow-gold", 1989, 1, "r"],
    "ER-041": ["beulah-leaf-garland-dutch-marquise-diamond-engagement-ring-in-white-gold", 1779, 1, "r"],
    "ER-042": ["marcella-cathedral-pave-princess-diamond-engagement-ring-in-white-gold", 1559, 1, "r"],
    "ER-043": ["bodega-crossover-cluster-princess-diamond-engagement-ring-in-white-gold", 1799, 1, "r"],
    "ER-044": ["fiorella-leaf-cluster-princess-diamond-engagement-ring-in-white-gold", 1759, 1, "r"],
    "ER-045": ["antonia-baguette-halo-asscher-diamond-engagement-ring-in-white-gold", 1529, 1, "r"],
    "ER-046": ["liliana-leaf-cluster-asscher-diamond-engagement-ring-in-white-gold", 2159, 1, "r"],
    "ER-047": ["celeste-three-stone-asscher-diamond-engagement-ring-in-white-gold", 1349, 1, "r"],
    "ER-048": ["bolinas-tulip-cathedral-heart-diamond-engagement-ring-in-white-gold", 1569, 1, "r"],
    "ER-049": ["makena-laurel-leaf-heart-diamond-engagement-ring-in-white-gold", 1449, 1, "r"],
    "ER-050": ["hanalei-vintage-filigree-heart-diamond-engagement-ring-in-white-gold", 2089, 1, "r"],
    "ER-051": ["ashland-basket-solitaire-portuguese-diamond-engagement-ring-in-white-gold", 1359, 1, "r"],
    "ER-053": ["octavia-cathedral-pave-oval-diamond-engagement-ring-in-white-gold", 1349, 1, "r"],
    "ER-055": ["wailea-milgrain-swirl-emerald-diamond-engagement-ring-in-white-gold", 1599, 1, "r"],
    "ER-057": ["poipu-vine-twist-cushion-diamond-engagement-ring-in-white-gold", 1529, 1, "r"],
    "ER-059": ["solvang-east-west-solitaire-step-pear-diamond-engagement-ring-in-white-gold", 1469, 1, "r"],
    "ER-062": ["donatella-baguette-emerald-diamond-engagement-ring-in-white-gold", 1449, 1, "r"],
    "ER-069": ["kapalua-three-stone-garland-heart-diamond-engagement-ring-in-white-gold", 1849, 1, "r"],
    "ER-071": ["florence-shared-prong-emerald-diamond-eternity-band-in-white-gold", 1809, 5, ""],
    "RG-021": ["crest-round-diamond-fashion-ring-in-white-gold", 2219, 0.75, ""],
    "RG-022": ["crest-twist-round-diamond-fashion-ring-in-yellow-gold", 2409, 1.42, ""],
    "RG-023": ["wave-cluster-round-diamond-fashion-ring-in-yellow-gold", 749, 0.54, ""],
    "RG-024": ["bloom-cluster-marquise-round-diamond-fashion-ring-in-yellow-gold", 2669, 1.56, ""],
    "RG-025": ["petal-bezel-round-diamond-fashion-ring-in-white-gold", 1149, 1, "r"],
    "RG-026": ["wave-bypass-round-diamond-fashion-ring-in-yellow-gold", 429, 0.05, ""],
    "RG-027": ["petal-cluster-marquise-round-diamond-fashion-ring-in-yellow-gold", 989, 0.7, ""],
    "RG-028": ["iris-cluster-marquise-princess-diamond-fashion-ring-in-white-gold", 1429, 1.2, ""],
    "RG-029": ["grace-cluster-round-diamond-cocktail-ring-in-white-gold", 3459, 1.79, ""],
    "RG-030": ["the-bold-halo-princess-round-diamond-statement-ring-in-yellow-gold", 3909, 2.32, ""],
    "RG-031": ["iris-cluster-round-diamond-ring-in-yellow-gold", 1229, 0.93, ""],
    "RG-032": ["juno-bypass-princess-diamond-toi-et-moi-ring-in-yellow-gold", 1249, 1, "r"],
    "RG-033": ["the-sleek-oval-diamond-band-in-white-gold", 1349, 1, "r"],
    "RG-034": ["louisa-cluster-emerald-and-pear-diamond-anniversary-ring-in-yellow-gold", 1689, 1.97, ""],
    "RG-035": ["estelle-deco-baguette-and-round-diamond-anniversary-ring-in-yellow-gold", 2609, 2.1, ""],
    "RG-036": ["caroline-channel-set-baguette-and-round-diamond-anniversary-ring-in-yellow-gold", 1669, 0.4, ""],
    "RG-037": ["ines-bypass-pear-and-oval-diamond-anniversary-ring-in-yellow-gold", 2229, 4.8, ""],
    "RG-038": ["rita-micropave-round-diamond-anniversary-ring-in-yellow-gold", 2669, 1.41, ""],
    "RG-039": ["fiona-pave-round-diamond-anniversary-ring-in-yellow-gold", 2239, 0.75, ""],
    "RG-040": ["amelia-bypass-round-diamond-stackable-ring-in-white-gold", 699, 0.1, ""],
    "RG-041": ["rosina-curved-vine-round-diamond-wedding-band-in-white-gold", 1459, 0.1565, ""],
    "RG-042": ["lola-bezel-pear-and-baguette-diamond-eternity-band-in-white-gold", 2639, 2.7, ""],
    "RG-047": ["paige-hammered-step-edge-wedding-band-in-white-gold", 2399, 0, ""],
    "RG-048": ["helena-carved-milgrain-wedding-band-in-white-gold", 2929, 0, ""],
    "RG-049": ["anika-flat-beveled-wedding-band-in-white-gold", 2729, 0, ""],
    "RG-050": ["sylvie-flat-milgrain-wedding-band-in-white-gold", 1569, 0, ""],
    "RG-066": ["the-sleek-oval-diamond-band-in-white-gold", 1349, 1, "r"],
    "RG-068": ["paige-hammered-step-edge-wedding-band-in-white-gold", 2399, 0, ""],
    "WB-021": ["hadley-curved-marquise-pear-and-round-diamond-wedding-band-in-white-gold", 1009, 0.4, ""],
    "WB-022": ["estela-shared-prong-oval-diamond-wedding-band-in-white-gold", 1609, 1.82, ""],
    "WB-023": ["avery-shared-prong-emerald-and-oval-diamond-eternity-band-in-white-gold", 2099, 5.4, ""],
    "WB-024": ["claire-ridged-dome-round-diamond-half-eternity-band-in-rose-gold", 1309, 0.37, ""],
    "WB-025": ["adeline-dome-marquise-and-round-diamond-wedding-band-in-rose-gold", 1959, 0.4, ""],
    "WB-026": ["rosalind-curved-pear-and-round-diamond-wedding-band-in-white-gold", 1099, 0.24, ""],
    "WB-027": ["celina-milgrain-bezel-marquise-and-round-diamond-half-eternity-band-in-yellow-gold", 999, 0.35, ""],
    "WB-029": ["ria-east-west-emerald-diamond-eternity-band-in-white-gold", 1279, 3, ""],
    "WB-030": ["margot-shared-prong-emerald-diamond-half-eternity-band-in-white-gold", 1309, 1, ""],
    "WB-031": ["samara-petite-pear-diamond-wedding-band-in-white-gold", 719, 0.8, ""],
    "WB-032": ["romina-eternity-marquise-and-round-diamond-anniversary-ring-in-white-gold", 3269, 3.83, ""],
    "WB-033": ["candela-micropave-round-diamond-eternity-band-in-yellow-gold", 1649, 1, ""],
    "WB-034": ["oriana-channel-set-cushion-diamond-half-eternity-band-in-white-gold", 1689, 1.11, ""],
    "WB-035": ["sabine-open-round-diamond-ring-enhancer-in-yellow-gold", 1539, 0.8, ""],
    "WB-036": ["marlowe-shared-prong-oval-diamond-eternity-band-in-white-gold", 2469, 3.4, ""],
    "WB-037": ["harper-shared-prong-heart-and-cushion-diamond-eternity-band-in-white-gold", 2169, 4.6, ""],
    "WB-038": ["blanca-bezel-cushion-and-marquise-diamond-eternity-band-in-white-gold", 2829, 2.45, ""],
    "WB-039": ["noemi-contour-round-and-baguette-diamond-stackable-ring-in-white-gold", 979, 0.35, ""],
    "WB-040": ["genevieve-channel-set-round-and-baguette-diamond-anniversary-ring-in-yellow-gold", 1989, 1.15, ""],
    "WB-041": ["scarlett-bezel-asscher-diamond-half-eternity-band-in-white-gold", 1389, 1.23, ""],
    "WB-042": ["vida-shared-prong-cushion-diamond-eternity-band-in-white-gold", 4139, 10.95, ""],
    "WB-043": ["gwendolyn-curved-contour-wedding-band-in-yellow-gold", 1029, 0, ""],
    "WB-044": ["cordelia-carved-step-edge-wedding-band-in-white-gold", 2969, 0, ""],
    "WB-045": ["laurel-grooved-low-dome-wedding-band-in-white-gold", 1589, 0, ""],
    "WB-046": ["hazel-carved-step-edge-wedding-band-in-white-gold", 2319, 0, ""],
    "WB-047": ["naya-milgrain-wedding-band-in-white-gold", 759, 0, ""],
    "WB-048": ["paloma-compass-prong-round-diamond-wedding-band-in-white-gold", 2599, 0.4, ""],
    "WB-049": ["daisy-flat-grooved-round-diamond-wedding-band-in-white-gold", 4289, 0.17, ""],
    "WB-050": ["portia-channel-set-round-diamond-wedding-band-in-white-gold", 2569, 0.3, ""],
    "WB-051": ["sutton-twist-pave-round-diamond-wedding-band-in-rose-gold", 1829, 0.5, ""],
    "WB-052": ["anthea-milgrain-bezel-princess-diamond-half-eternity-band-in-white-gold", 1509, 0.2, ""],
    "WB-053": ["tosca-tapered-riviera-round-diamond-half-eternity-band-in-white-gold", 1289, 0.18, ""],
    "WB-054": ["delphine-pave-oval-diamond-eternity-band-in-white-gold", 2089, 4.5, ""],
    "WB-055": ["mina-bypass-round-diamond-wedding-band-in-white-gold", 1049, 0.5, ""],
    "WB-056": ["raelynn-filigree-round-diamond-wedding-band-in-white-gold", 1119, 0.0198, ""],
    "WB-057": ["elodie-bezel-baguette-and-princess-diamond-eternity-band-in-white-gold", 1389, 1.46, ""],
    "WB-058": ["fleur-shared-prong-pear-diamond-eternity-band-in-white-gold", 2129, 4, ""],
    "WB-059": ["lydia-channel-set-round-and-baguette-diamond-half-eternity-band-in-white-gold", 2429, 0.9, ""],
  };
  const offer = (shop, at, note) => ({ shop, at, note: note || "" });
  const one = (shop, ct, price, page, note) => offer(shop, [[ct, price, page]], note);
  const sizeOnly = (o) => Object.assign(o, { sizeOnly: true }); // counts size by size (bySize), not in the one-size check
  const theirs = (sku) => { // a matched piece's price, at every size its list covers
    const [handle, price, from, list] = MATCH[sku], page = bc(handle), L = LISTS[list];
    return offer("Beyond Carat", L ? Object.keys(L).map(Number).sort((a, b) => a - b).filter((ct) => list !== "r" || ct >= from).map((ct) => [ct, price + L[ct] - L[from], page]) : [[from, price, page]]);
  };
  const like = (what, ...skus) => ({ what, origin: "Lab", by: "centre", offers: skus.map(theirs) });
  const KINDS = { // by: which carats are compared (centre, total or small stones; gram for plain gold); refs: at which sizes; rate: what a carat more is worth
    solitaire: like("solitaire ring", "ER-051", "ER-022"), bezel: like("half-bezel ring", "ER-030"), eastwest: like("east-west ring", "ER-059", "ER-026"), split: like("split-shank ring", "ER-034", "ER-037"),
    pave: like("pavé ring", "ER-053", "ER-042", "ER-048"), halo: like("halo ring", "ER-024", "ER-045", "ER-032", "ER-028"), doubleHalo: like("double halo ring", "ER-036"),
    threeStone: like("three-stone ring", "ER-047", "ER-062", "ER-069", "ER-035"), twist: like("twist ring", "ER-057", "ER-031", "ER-055"),
    bezelPendant: like("bezel pendant", "CH-058", "CH-043", "CH-044"),
    haloPendant: Object.assign(like("halo pendant", "CH-038", "CH-040", "CH-041"), { by: "total" }),
    smallBand: { what: "diamond wedding band", origin: "Lab", by: "small", offers: [offer("Beyond Carat", ["WB-027", "WB-021", "WB-055", "WB-030"].map((s) => theirs(s).at[0])), theirs("WB-024"), theirs("WB-051"), theirs("WB-033"),
      one("Blue Nile*", 0.5, 1100, bn("wedding-rings/riviera-pave-lab-grown-diamond-ring-in-14k-yellow-gold-1-2-ct-tw-f-g-vs2-si1-item-252566"), "list price"),
      one("Blue Nile*", 0.5, 705, bn("wedding-rings/lab-grown-diamond-low-dome-seven-stone-ring-in-14k-white-gold-1-2-ct-tw-item-150587"), "on sale, list $940")] },
    wideBand: { what: "wide channel-set band", origin: "Lab", by: "small", offers: [theirs("WB-050")] },
    eternity: { what: "lab diamond eternity band", origin: "Lab", by: "small", offers: [
      offer("Quince", [[1, 698, qn("14k-gold-lab-grown-diamond-eternity-round-band---1ctw")], [2, 998, qn("14k-gold-lab-grown-diamond-eternity-round-band---2ctw")], [3, 1400, qn("14k-gold-lab-grown-diamond-round-eternity-band---3ctw")], [4, 1800, qn("14k-gold-lab-grown-diamond-round-eternity-band---4ctw")], [5, 2200, qn("14k-gold-lab-grown-diamond-round-eternity-band---5ctw")]]),
      one("Blue Nile*", 1, 833, bn("wedding-rings/luna-lab-grown-diamond-eternity-ring-in-14k-yellow-gold-1-ct-tw-f-g-vs2-si1-item-253795"), "on sale, list $1,190"),
      one("Jared*", 1, 1450, "https://www.jared.com/labgrown-diamond-eternity-band-78-to-115-ct-tw-14k-yellow-gold/p/V-394306500", "⅞ to 1⅕ ct")] },
    tennis: { what: "lab diamond tennis bracelet", origin: "Lab", by: "small", size: "7 in", offers: [
      offer("Quince", [[3, 1800], [4, 2200], [5, 2600], [7, 3200], [10, 4100], [12, 4600], [15, 5400]].map(([ct, v]) => [ct, v, qn(`14k-gold-lab-grown-diamond-tennis-bracelet---${ct}ctw`)])), theirs("BR-026"),
      one("Blue Nile*", 5, 3060, bn("jewelry/bracelets/7-four-prong-lab-grown-diamond-tennis-bracelet-in-14k-white-gold-5-ct-f-g-vs2-si1-item-148207"), "on sale, list $5,100"),
      one("James Allen*", 5, 3230, "https://jamesallen.com/bracelets/tennis-bracelets/14k-yellow-gold-7-inch-four-prong-lab-grown-tennis-bracelet-5-ctw-f-g-vs2-si1-item-287897"),
      one("Jared*", 5, 4200, "https://www.jared.com/jared-signature-labgrown-diamond-tennis-bracelet-5-ct-tw-14k-yellow-gold-725/p/V-655747006", "on sale, list $5,250"),
      one("Kay*", 5, 4700, "https://www.kay.com/labgrown-diamonds-by-kay-tennis-bracelet-5-ct-tw-14k-yellow-gold-725/p/V-622406801"),
      one("Ross-Simons*", 5, 4995, "https://www.ross-simons.com/jewelry/bracelets/986536.html")] },
    naturalTennis: { what: "natural diamond tennis bracelet", origin: "Natural", by: "small", size: "7 in", rate: 1250, offers: [
      offer("Quince", [[3, 2998, qn("14k-gold-natural-diamond-tennis-bracelet---3ctw-11127")], [4, 3598, qn("14k-gold-natural-diamond-tennis-bracelet---4ctw")], [5, 4998, qn("14k-gold-natural-diamond-tennis-bracelet---5ctw")]], "I color"),
      one("Leibish", 5.1, 6870, lei("14k-white-gold-round-brilliant-tennis-bracelet"), "G–H color"),
      one("Blue Nile*", 5, 9190, bn("jewelry/bracelets/7-two-prong-diamond-tennis-bracelet-in-14k-white-gold-5-ct-tw-h-i-si1-si2-item-252315"), "H–I color"),
      one("James Allen*", 5, 9495, bn("jewelry/bracelets/tennis-bracelet-with-5-ctw-diamonds-in-14k-white-gold-by-james-allen-item-310931"))] },
    necklace: { what: "lab diamond tennis necklace", origin: "Lab", by: "small", size: "18 in", offers: [
      offer("Quince", [[5, 3000, qn("14k-gold-lab-grown-diamond-tennis-necklace---5ctw-8796")], [7.14, 3800, qn("14k-gold-lab-grown-diamond-tennis-necklace---7ctw")], [10, 4700, qn("14k-gold-lab-grown-diamond-tennis-necklace---10ctw")], [12, 5500, qn("14k-gold-lab-grown-diamond-tennis-necklace---12ctw")]]), theirs("CH-021")] },
    studs: { what: "lab diamond studs", origin: "Lab", by: "centre", refs: [1, 2], offers: [
      offer("Quince", [[0.5, 298, qn("14k-gold-lab-grown-diamond-studs---0.50")], [1, 498, qn("14k-gold-lab-grown-diamond-studs---1ctw")], [1.5, 748, qn("14k-gold-lab-grown-diamond-four-prong-solitaire-studs---1.5ctw")], [2, 998, qn("14k-gold-lab-grown-diamond-studs---2ctw")], [3, 1500, qn("14k-gold-lab-grown-diamond-studs---3ctw")]]),
      offer("Jared*", [[1, 805, "https://www.jared.com/ovalcut-labgrown-diamond-solitaire-stud-earrings-1-ct-tw-14k-white-gold-fsi2/p/V-442548905"], [2, 1750, "https://www.jared.com/labgrown-diamond-solitaire-earrings-2-ct-tw-round-14k-white-gold-si2f/p/V-940631005"]], "on sale"),
      offer("Blue Nile*", [[0.5, 550, bn("jewelry/earrings/lab-grown-diamond-stud-earrings-14k-white-gold-1-2-ct_98927")], [1, 1100, bn("jewelry/earrings/wire-basket-lab-grown-diamond-stud-earrings-in-14k-white-gold-1-ct-tw-f-g-vs2-si1-item-251680")]]),
      offer("Zales*", [[0.5, 549, "https://www.zales.com/12-ct-tw-labgrown-diamond-solitaire-stud-earrings-14k-white-gold-fvs2/p/V-20586415"], [1, 1124, "https://www.zales.com/1-ct-tw-certified-labgrown-diamond-solitaire-stud-earrings-14k-gold-fvs2/p/V-20581699"], [2, 2003, "https://www.zales.com/2-ct-tw-certified-labgrown-diamond-miracle-solitaire-stud-earrings-14k-white-gold-fvs2/p/V-20598040"], [3, 3335, "https://www.zales.com/3-ct-tw-certified-labgrown-diamond-solitaire-stud-earrings-14k-white-gold-fsi2/p/V-20349335"]], "on sale"),
      sizeOnly(one("Zales", 0.5, 249, "https://www.zales.com/p/V-20603495", "special price to January 4, list $599")),
      offer("Kay*", [[0.5, 800, "https://www.kay.com/the-leo-legacy-labgrown-diamond-roundcut-solitaire-stud-earrings-12-ct-tw-14k-white-gold-fvs2/p/V-381072800"], [1, 1260, "https://www.kay.com/the-leo-legacy-labgrown-diamond-roundcut-solitaire-stud-earrings-1-ct-tw-14k-white-gold-fvs2/p/V-555570403"], [2, 2450, "https://www.kay.com/the-leo-legacy-labgrown-diamond-roundcut-solitaire-stud-earrings-2-ct-tw-14k-white-gold-fvs2/p/V-220622005"], [3, 3350, "https://www.kay.com/kay-labgrown-diamonds-roundcut-solitaire-stud-earrings-3-ct-tw-14k-white-gold-fsi2/p/V-200789307"]], "on sale")] },
    haloStuds: { what: "lab diamond halo studs", origin: "Lab", by: "total", refs: [1, 2], offers: [
      offer("Rare Carat", [[1, 715, "https://www.rarecarat.com/fine-jewelry/58-Round-Lab-Diamond-Halo-Studs-(1-ct.-tw.)/33852"], [2, 1335, "https://www.rarecarat.com/fine-jewelry/58-Round-Lab-Diamond-Halo-Studs-(2-ct.-tw.)/33854"]], "on sale"),
      one("Quince", 1.16, 598, qn("14k-gold-lab-grown-diamond-halo-studs---1ctw")),
      one("James Allen*", 1, 756, "https://www.jamesallen.com/earrings/diamond-stud-earrings/14k-white-gold-halo-lab-created-diamond-earrings-100-ctw-f-g-vs1-vs2-item-68022"),
      offer("Jared*", [[1, 780, "https://www.jared.com/jared-signature-labgrown-diamond-halo-stud-earrings-1-ct-tw-14k-white-gold/p/V-622741801"], [2, 1314, "https://www.jared.com/jared-signature-labgrown-diamond-halo-stud-earrings-2-ct-tw-14k-white-gold/p/V-723803108"]], "on sale"),
      one("Blue Nile*", 1, 1370, bn("jewelry/earrings/halo-lab-grown-diamond-earrings-in-14k-white-gold-1-ct-tw-f-g-vs2-si1-item-251705"), "list price"),
      offer("Blue Nile*", [[1, 1445, bn("jewelry/earrings/micro-halo-lab-grown-diamond-studs-in-14k-white-gold-1-ct-tw-item-322164")], [2.25, 2200, bn("jewelry/earrings/micro-halo-lab-grown-diamond-studs-in-14k-white-gold-2-1-4-ct-tw-item-322166")]], "micro halo")] },
    clusters: { what: "lab diamond cluster studs", origin: "Lab", by: "small", offers: [
      one("Rare Carat*", 0.5, 555, "https://shop.rarecarat.com/products/lab-grown-diamond-cluster-earrings", "on sale, list $740"),
      one("Blue Nile*", 0.5, 745, bn("jewelry/earrings/cluster-diamond-stud-flower-earrings-with-05-ctw-round-cut-lab-grown-diamonds-in-14k-white-gold-item-302673")),
      one("Rare Carat*", 0.5, 845, "https://www.rarecarat.com/fine-jewelry/58-Flower-Cluster-Lab-Diamond-Studs-(1-2-ct.-tw.)/33749", "flower")] },
    drops: { what: "lab diamond drop earrings", origin: "Lab", by: "total", refs: [1, 2.25], offers: [
      one("Ross-Simons*", 1, 676, "https://www.ross-simons.com/jewelry/earrings/989422.html", "on sale"),
      one("Jared*", 1, 1400, "https://www.jared.com/roundcut-labgrown-diamond-solitaire-drop-earrings-1-ct-tw-14k-rose-gold-si2f/p/V-701587800", "on sale"),
      one("Rare Carat*", 1, 1731, "https://www.rarecarat.com/fine-jewelry/58-Ligne-Lab-Diamond-Drop-Earrings-(1-ct.-tw.)/38651"),
      one("Blue Nile*", 2.25, 1770, bn("jewelry/earrings/pear-lab-grown-diamond-drop-earrings-in-14k-white-gold-2-1-4-ct-tw-item-322198"))] },
    huggies: { what: "lab diamond huggies", origin: "Lab", by: "small", offers: [
      one("Quince", 0.26, 358, qn("14k-gold-lab-grown-diamond-bezel-pave-huggies")),
      one("Rare Carat*", 0.25, 615, "https://shop.rarecarat.com/products/copy-of-diamond-huggie-earrings", "on sale, list $820"),
      one("Blue Nile*", 0.25, 825, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-1-2-inch-diameter-in-14k-white-gold-1-4-ct-tw-f-g-vs2-si1-item-251074"), "½ in hoops, on sale")] },
    hoops: { what: "lab diamond inside-out hoops", origin: "Lab", by: "small", offers: [
      offer("Blue Nile*", [[0.25, 825, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-1-2-inch-diameter-in-14k-white-gold-1-4-ct-tw-f-g-vs2-si1-item-251074")], [1, 1642, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-3-4-inch-diameter-in-14k-yellow-gold-1-ct-tw-f-g-vs2-si1-item-251126")]], "on sale, 1 ct list $2,190"),
      one("James Allen*", 1, 1035, "https://jamesallen.com/earrings/diamond-earrings/14k-yellow-gold-inside-out-lab-grown-diamond-round-hoops-1-2-inch-diameter-100-ctw-item-282271", "½ in"),
      one("Kay*", 1, 1050, "https://www.kay.com/kay-labgrown-diamonds-insideout-hoop-earrings-1-ct-tw-14k-white-gold/p/V-802674806", "on sale, list $1,500"),
      one("Jared*", 1, 1120, "https://www.jared.com/labgrown-diamond-insideout-hoop-earrings-1-ct-tw-14k-yellow-gold/p/V-190330807", "on sale, list $1,400")] },
    // 25 mm and wider at their own size (MORE_READ): the hoops above are ½ to ¾ in
    hoops25: { what: "lab diamond hoops, 1 in", origin: "Lab", by: "small", offers: [
      offer("Blue Nile", [[1, 1638, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-1-inch-diameter-in-14k-yellow-gold-1-ct-tw-f-g-vs2-si1-item-251132")], [1.5, 2037, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-1-inch-diameter-in-14k-yellow-gold-1-1-2-ct-tw-f-g-vs2-si1-item-251134")]], "1 in, on sale"),
      one("James Allen*", 1.5, 1288, "https://jamesallen.com/earrings/diamond-earrings/14k-white-gold-inside-out-lab-grown-diamond-round-hoops-1-inch-diameter-150-ctw-item-282258", "1 in, on sale, list $1,840")] },
    hoops38: { what: "lab diamond hoops, 1½ in", origin: "Lab", by: "small", offers: [
      offer("Blue Nile", [[0.5, 1642, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-15-inch-diameter-in-14k-yellow-gold-1-2-ct-tw-f-g-vs2-si1-item-251140")], [2, 3210, bn("jewelry/earrings/inside-out-lab-grown-diamond-round-hoops-15-inch-diameter-in-14k-yellow-gold-2-ct-tw-f-g-vs2-si1-item-251144")]], "1½ in, on sale")] },
    hoopsOval: { what: "lab diamond oval hoops", origin: "Lab", by: "small", offers: [
      one("Blue Nile", 2, 1400, bn("jewelry/earrings/ellipse-inside-out-lab-grown-diamond-hoop-earrings-in-14k-white-gold-2-ct-tw-f-g-vs2-si1-item-251160"), "1.2 in, on sale, list $2,000")] },
    baguetteBracelet: { what: "lab baguette and round bracelet", origin: "Lab", by: "small", size: "7 in", offers: [
      one("Blue Nile*", 4, 3798, bn("jewelry/bracelets/diamond-bracelet-with-4-ctw-baguette-and-round-cut-lab-grown-diamonds-in-14k-white-gold-item-306855"), "on sale, list $6,330")] },
    goldBand: { what: "plain band, by the gram", by: "gram", perGram: 176, offers: [offer("Quince", [[2.48, 428, qn("low-dome-band---3mm")], [3.3, 578, qn("low-dome-band---4mm")], [4.1, 728, qn("low-dome-band---5mm")], [4.9, 878, qn("low-dome-band---6mm")]])] },
    goldChain: { what: "curb chain, by the gram", by: "gram", perGram: 160, offers: [one("Quince", 2.5, 398, qn("14k-gold-petite-sera-curb-chain"))] },
    yellowHalo: { what: "lab yellow diamond halo ring", origin: "Lab", by: "centre", refs: [2, 3], offers: [offer("Quince", [[2, 1600, qn("yellow-lab-grown-diamond-cushion-halo-engagement-ring-9704")], [3, 2800, qn("yellow-lab-grown-diamond-cushion-halo-engagement-ring---3ct")]]), Object.assign(theirs("ER-032"), { note: "white diamond" })] },
    yellowPave: { what: "lab yellow diamond pavé ring", origin: "Lab", by: "centre", refs: [2], offers: [one("Quince", 2, 1400, qn("yellow-lab-grown-diamond-cushion-halo-engagement-ring")), Object.assign(theirs("ER-053"), { note: "white diamond" })] },
    yellowTennis: { what: "natural yellow diamond bracelet", origin: "Natural", by: "small", rate: 3250, offers: [
      one("1stDibs*", 5, 18000, "https://www.1stdibs.com/jewelry/bracelets/tennis-bracelets/5-carat-yellow-diamond-3-row-tennis-bracelet-14k-gold/id-j_26705182", "three rows"),
      one("1stDibs*", 5.25, 17472, "https://www.1stdibs.com/jewelry/bracelets/tennis-bracelets/525-carat-natural-fancy-yellow-diamond-18-karat-yellow-gold-tennis-bracelet/id-j_20281672", "18K")] },
    sapphireRing: { what: "natural blue sapphire halo ring", origin: "Natural", by: "centre", rate: 1500, offers: [
      one("Angara", 1.55, 3806, an("oval-sapphire-halo-ring-with-diamond-accents-sr0955s"), "AAA"),
      one("Blue Nile*", 1, 1465, bn("jewelry/rings/oval-sapphire-ring-with-double-sunburst-diamond-halo-in-14k-white-gold-7x5mm-item-195648"), "7 × 5 mm, about 1 ct, on sale"),
      one("The Natural Sapphire Company*", 3.98, 7692, "https://www.thenaturalsapphirecompany.com/design-your-own/review/blue-sapphire-ring-oval-3.98ct-14k-yellow-gold-js972y14-s14589")] },
    sapphireRingLab: { what: "lab sapphire halo ring", origin: "Lab", by: "centre", rate: 450, offers: [one("Angara", 3.3, 3536, an("lab-grown-oval-sapphire-halo-ring-with-diamond-accents-lsr0955s"))] },
    rubyRing: { what: "natural ruby halo ring", origin: "Natural", by: "centre", rate: 2500, offers: [one("Angara", 0.6, 2564, an("oval-ruby-and-round-diamond-halo-ring-sr0218r-n"), "AAAA")] },
    rubyRingLab: { what: "lab ruby halo ring", origin: "Lab", by: "centre", rate: 470, offers: [one("Angara", 6, 3365, an("lab-grown-oval-ruby-halo-ring-with-diamond-accents-lsr0955r"))] },
    emeraldRing: { what: "natural emerald halo ring", origin: "Natural", by: "centre", rate: 2000, offers: [one("Angara", 1.1, 2996, an("oval-emerald-halo-ring-with-diamond-accents-sr0955e"), "AAA"), one("1stDibs*", 1, 1920, "https://www.1stdibs.com/jewelry/rings/engagement-rings/1-carat-genuine-emerald-50-carat-diamond-halo-engagement-ring-yellow-gold/id-j_6966121")] },
    aquamarineRing: { what: "aquamarine halo ring", origin: "Natural", by: "centre", rate: 800, offers: [one("Angara", 1.5, 1412, an("aquamarine-and-diamond-halo-ring-sr0955aq"), "AAA")] },
    morganiteRing: { what: "morganite halo ring", origin: "Natural", by: "centre", rate: 600, offers: [one("Angara", 1.65, 2231, an("double-claw-set-oval-morganite-halo-ring-with-diamonds-sr1066mgd"), "AAAA"), one("Blue Nile*", 4, 2292, bn("cushion-cut-morganite-diamond-halo-cocktail-ring14k-rose_66026"), "10.5 mm, about 4 ct, on sale")] },
    sapphireTennis: { what: "natural blue sapphire bracelet", origin: "Natural", by: "small", rate: 950, offers: [one("Angara", 4.5, 5786, an("round-blue-sapphire-link-tennis-bracelet-sb0176s"), "AAA")] },
    sapphireTennisLab: { what: "lab sapphire and diamond bracelet", origin: "Lab", by: "small", offers: [one("Angara", 4.48, 3284, an("oval-lab-grown-blue-sapphire-and-diamond-tennis-link-bracelet-lsb0581sd"))] },
    rubyTennis: { what: "natural ruby bracelet", origin: "Natural", by: "small", rate: 1060, offers: [one("Angara", 4.5, 6236, an("round-ruby-link-tennis-bracelet-sb0176r"), "AAAA")] },
    emeraldTennis: { what: "natural emerald bracelet", origin: "Natural", by: "small", rate: 1400, offers: [one("Angara", 3.15, 8072, an("round-emerald-link-tennis-bracelet-sb0176e"), "AAA")] },
    gemBand: { what: "natural sapphire and diamond band", origin: "Natural", by: "small", offers: [
      offer("Angara", [[0.53, 1151, an("round-blue-sapphire-and-diamond-half-eternity-band-wrgd-sr0672sd?metalType=14k+yellow+gold&gemstoneQuality=best")], [1.36, 2411, an("shared-prong-square-sapphire-and-diamond-eternity-band-wregd-sr0675sd?metalType=14k+yellow+gold&gemstoneQuality=best")]], "AAA; a half band of 0.53 ct and a full one of 1.36 ct")] },
    gemBandLab: { what: "lab sapphire and diamond eternity band", origin: "Lab", by: "small", rate: 470, offers: [one("Angara", 0.92, 1376, an("lab-grown-shared-prong-blue-sapphire-and-diamond-eternity-band-lwregd-sr0673sd?metalType=14k+yellow+gold"))] },
  };

  /* TraxNYC (traxnyc.com, read on TRAX_READ from the shop's own product lists; the owners asked for it): 14K lab-grown pieces at the
     price it lists, which is its smallest ring size, a 7 in bracelet or an 18 in chain. Where it sells one design at several sizes,
     that line; its pieces are compared with ours of the same kind, those with a comparable piece of their own included. */
  const TRAX_READ = "2026-12-20";
  const tx = (h) => `https://traxnyc.com/products/${h}`;
  const trax = (at, note) => offer("TraxNYC", at.map(([ct, price, h]) => [ct, price, tx(h)]), note);
  const TRAX = {
    tennis: [trax([[1.35, 1800, "lab-diamond-tennis-bracelet-2mm"], [1.85, 1900, "lab-grown-tennis-bracelet-1-90mm"], [2.49, 2100, "lab-diamond-tennis-bracelet"], [2.9, 2200, "tennis-bracelet-2-50mm"],
      [3.35, 2300, "lab-grown-tennis-bracelet-2-85-mm"], [4.27, 2400, "7-pt-diamond-tennis-bracelet"], [5.55, 2500, "lab-grown-tennis-bracelet-3-20mm"], [6.4, 2700, "lab-grown-tennis-bracelet-3-40-mm"],
      [7.05, 3000, "lab-diamond-tennis-bracelet-3-85mm"], [8.15, 3200, "tennis-bracelet-3-95mm"], [9.2, 3700, "tennis-bracelet-4-20mm"], [10.29, 3800, "tennis-bracelet-4-10mm"],
      [12.5, 4400, "lab-grown-tennis-bracelet-3-95mm"], [13.65, 4700, "tennis-bracelet-4-60mm"], [20.46, 7300, "lab-grown-diamond-tennis-bracelet"], [29.2, 9700, "pure-fire-tennis-bracelet"],
      [45.2, 14000, "classic-infinity-tennis-bracelet"]], "E–F color, VS1")],
    necklace: [trax([[11.21, 5500, "mens-chains-14k-yellow-gold-diamond-tennis-chain-18-inches-2-9-mm-item69843"], [18.92, 5500, "3-50mm-diamond-tennis-chain"], [21.38, 5900, "3-60-mm-diamond-tennis-bracelet"],
      [23.82, 7250, "3-90mm-diamond-tennis-chain"], [28.7, 8500, "30-pointer-diamond-tennis-chain-18-inches-lab-71013"], [51.2, 10250, "5-30mm-diamond-tennis-chain"]], "E–F color, VS")],
    studs: [trax([[0.2, 350, "0-20-ctw-round-cut-diamond-studs-lab-68467"], [0.5, 500, "ladies-earrings-20-pointer-diamond-stud-earrings-lab-item68466"], [0.6, 650, "0-60-ctw-round-cut-diamond-studs-lab-68060"],
      [0.8, 800, "0-40-ct-each-round-cut-diamond-stud-earrings-68058"], [1.02, 900, "1-ctw-round-cut-diamond-studs-lab-68062"], [1.2, 950, "mens-earrings-60-pt-lab-diamond-stud-earrings-item68061"],
      [1.5, 1050, "0-75-ct-each-round-cut-lab-diamond-stud-earrings-68465"], [2, 1300, "2-ctw-round-cut-diamond-stud-earrings-lab-68464"], [3, 1400, "ladies-earrings-diamond-stud-earrings-lab-item68463"],
      [4, 2050, "4-ctw-round-cut-diamond-stud-earrings-lab-68570"], [6, 2550, "6-ctw-round-cut-diamond-stud-earrings-lab-70768"]], "round")],
    eternity: [one("TraxNYC", 1.99, 1950, tx("ladies-rings-classic-diamond-eternity-band-item70823"), "F color"), one("TraxNYC", 2.25, 1650, tx("ladies-rings-diamond-eternity-band-3mm-item70888"), "3 mm, E–F color")],
    smallBand: [one("TraxNYC", 0.65, 900, tx("3-4-coverage-lab-diamond-band-14k-gold"), "¾ eternity, F color"), one("TraxNYC", 0.6, 600, tx("14k-gold-petite-oval-lab-grown-diamond-wedding-band"), "small ovals, F color")],
    solitaire: [trax([[2, 1800, "14k-gold-2-ct-emerald-cut-solitaire-lab-grown-diamond-engagement-ring-70114"], [2.5, 2400, "14k-marquise-cut-lab-diamond-engagement-ring"]], "emerald cut, then marquise; F color")],
    pave: [trax([[1.5, 1350, "ladies-rings-solitaire-oval-diamond-engagement-ring-item70111"], [3, 3000, "14k-gold-3-ct-oval-lab-grown-diamond-engagement-ring-with-hidden-halo-70113"]], "oval, hidden halo, F color")],
    halo: [one("TraxNYC", 2, 1950, tx("oval-halo-diamond-engagement-ring-70951"), "oval, F color")],
    eastwest: [one("TraxNYC", 2, 1650, tx("east-west-marquise-floating-ring"), "marquise, E color")],
    goldBand: [Object.assign(one("TraxNYC", 4, 700, tx("14k-gold-4mm-comfort-fit-wedding-band-72036"), "4 mm comfort fit"), { perGram: 175 })],
  };
  /* Where TraxNYC sells the same design as ours (2026-12-21, the owners): a piece that costs as much as or more than it there takes
     the suggested pricing on the pricing sheet, its stones at market prices and its price under TraxNYC's (docs/pricing-sheet.js
     plan). Its diamond wedding bands are a plain ¾ eternity and a petite oval band,
     compared with ours by diamond weight alone, so they are no match for our designs; nor is its hidden-halo ring for our cathedral,
     cluster or pavé-shoulder rings, its round solitaire studs for our hidden-halo studs, or its comfort-fit band for our patterned
     ones. */
  const TRAX_CLOSE = {
    tennis: (p) => /Tennis/.test(p.name), // not our cluster or channel bracelets
    necklace: () => true, eternity: () => true, solitaire: () => true, halo: () => true, eastwest: () => true,
    studs: (p) => !/Hidden Halo/.test(p.name),
    pave: (p) => /Hidden Halo/.test(p.name),
    goldBand: (p) => p.type === "band" && /Comfort|Knife Edge|Flat|Beveled|Plain/.test(p.name),
  };
  Object.entries(TRAX).forEach(([k, offers]) => { KINDS[k].offers.push(...offers); if (TRAX_CLOSE[k]) KINDS[k].traxClose = TRAX_CLOSE[k]; });
  // hidden-halo studs meet the plain ones, and one of their own kind at 2 ct
  KINDS.hiddenStuds = Object.assign({}, KINDS.studs, { what: "lab diamond studs, one with a hidden halo", traxClose: null, offers: KINDS.studs.offers.concat(
    sizeOnly(one("Blue Nile*", 2, 2470, bn("jewelry/earrings/lever-back-hidden-halo-lab-grown-diamond-stud-earrings-in-14k-white-gold-2-ct-tw-f-g-vs2-si1-item-251760"), "hidden halo, lever back"))) });
  const traxClose = (p, K) => !!(K && K.traxClose && K.traxClose(p)); // TraxNYC sells this design (K: a kind from comparables)

  /* Simple colored-stone designs, stone by stone at Angara, in 14K yellow gold: [carats of the stone, price, page]. Their pages open on
     a larger stone, so the link carries the size the price was read at. */
  const DESIGN = { bezelPendant: ["bezel pendant", "6mm"], bezelStuds: ["bezel studs", "5mm"], ovalRing: ["oval ring with small diamonds", "7x5mm"], haloPendant: ["oval halo pendant", "7x5mm"], haloStuds: ["oval halo studs", "6x4mm"] };
  const AT = (page, best, size) => an(`${page}?metalType=14k+yellow+gold${best ? "&gemstoneQuality=best" : ""}${size ? `&stoneSize=${size}` : ""}`);
  const ANGARA = {
    Natural: {
      bezelPendant: { garnet: [1, 755, "bezel-set-round-garnet-solitaire-pendant-sp0159g"], amethyst: [0.8, 755, "bezel-set-round-amethyst-solitaire-pendant-sp0159am"], citrine: [0.7, 854, "bezel-set-round-citrine-solitaire-pendant-sp0159ct"], emerald: [0.75, 2429, "round-emerald-bezel-set-pendant-sp0159e"], peridot: [0.95, 746, "bezel-set-round-peridot-solitaire-pendant-sp0159p"], ruby: [1, 3662, "bezel-set-round-ruby-solitaire-pendant-sp0159r"], "blue-topaz": [0.95, 881, "bezel-set-round-swiss-blue-topaz-solitaire-pendant-sp0159sbt"], sapphire: [0.6, 1205, "round-sapphire-bezel-set-pendant-sp0159s"] },
      bezelStuds: { garnet: [1.2, 665, "bezel-set-garnet-solitaire-stud-earrings-se1154g"], amethyst: [0.9, 638, "bezel-set-amethyst-solitaire-stud-earrings-se1154am"], citrine: [0.9, 638, "bezel-set-citrine-solitaire-stud-earrings-se1154ct"], emerald: [0.9, 2024, "bezel-set-emerald-solitaire-stud-earrings-se1154e"], peridot: [1.1, 647, "bezel-set-peridot-solitaire-stud-earrings-se1154p"], ruby: [1.2, 3284, "bezel-set-ruby-solitaire-stud-earrings-se1154r"], sapphire: [1.2, 1691, "bezel-set-blue-sapphire-solitaire-stud-earrings-se1154s"], aquamarine: [0.8, 701, "classic-solitaire-bezel-set-aquamarine-stud-earrings-se1154aq"], "blue-topaz": [1.2, 459, "bezel-set-london-blue-topaz-solitaire-stud-earrings-se1154lbt"] },
      ovalRing: { garnet: [0.9, 1160, "solitaire-oval-garnet-ring-with-trio-diamond-accents-sr0231gd"], amethyst: [0.7, 1115, "solitaire-oval-amethyst-ring-with-trio-diamond-accents-sr0231amd"], citrine: [0.75, 1106, "solitaire-oval-citrine-ring-with-trio-diamond-accents-sr0231ctd"], emerald: [0.66, 2762, "solitaire-oval-emerald-ring-with-trio-diamond-accents-sr0231ed"], ruby: [1, 3455, "solitaire-oval-ruby-and-diamond-promise-ring-sr0231r"], "blue-topaz": [0.95, 1124, "solitaire-oval-swiss-blue-topaz-ring-with-trio-diamond-accents-sr0231sbtd"] },
      haloPendant: { emerald: [0.66, 2735, "classic-oval-emerald-and-diamond-halo-pendant-sp0829ed"] },
      haloStuds: { sapphire: [1.2, 2195, "oval-sapphire-diamond-border-earrings-se0863s"] },
    },
    Lab: {
      bezelPendant: { sapphire: [1, 1277, "lab-grown-bezel-set-round-blue-sapphire-solitaire-pendant-lsp0159s"], ruby: [1, 1331, "lab-grown-bezel-set-round-ruby-solitaire-pendant-lsp0159r"], emerald: [0.75, 1187, "lab-grown-bezel-set-round-emerald-solitaire-pendant-lsp0159e"] },
      haloStuds: { sapphire: [1.7, 1592, "lab-grown-oval-blue-sapphire-studs-with-diamond-halo-lse0127s"] },
      haloPendant: { alexandrite: [1, 1565, "vintage-style-oval-lab-grown-alexandrite-halo-pendant-lsp0540ald"] },
    },
  };
  Object.entries(ANGARA).forEach(([origin, designs]) => Object.entries(designs).forEach(([k, stones]) => Object.entries(stones).forEach(([g, [ct, price, page]]) => {
    const name = (G[g].label || g).toLowerCase(), size = g === "sapphire" && k === "bezelPendant" && origin === "Natural" ? "5mm" : origin === "Lab" && k === "haloStuds" ? "7x5mm" : DESIGN[k][1];
    KINDS[`${k}|${origin}|${g}`] = { what: `${origin === "Lab" ? "lab" : "natural"} ${name} ${DESIGN[k][0]}`, origin, by: "centre", rate: origin === "Lab" ? 450 : { sapphire: 1500, ruby: 2500, emerald: 2000, aquamarine: 800 }[g] || 350, offers: [one("Angara", ct, price, AT(page, origin === "Natural", size), origin === "Lab" ? "" : "AAA")] };
  })));

  /* The kinds a piece is checked against when no single piece matches it (tennis pieces and plain gold get them as well) */
  function kindsOf(p) {
    const has = (re) => re.test(p.name), g = p.gem;
    if (!p.diamonds.length) return [p.type === "bracelet" || p.type === "chain" ? "goldChain" : "goldBand"];
    if (g === "fancy-yellow" && p.type === "ring" && p.carats) return [has(/Halo/) ? "yellowHalo" : "yellowPave"];
    if (g === "fancy-yellow" && p.type === "bracelet") return PR.gemShare(p) === 1 ? ["yellowTennis"] : [];
    if (g && g !== "fancy-yellow") {
      const s = /sapphire/.test(g) ? "sapphire" : g, all = PR.gemShare(p) === 1;
      const design = [[/Bezel Pendant/, "bezelPendant"], [/Bezel Studs/, "bezelStuds"], [/Oval Halo Pendant/, "haloPendant"], [/Halo Studs/, "haloStuds"], [/Oval Ring$/, "ovalRing"]].find(([re]) => has(re));
      return (p.type === "ring" && p.cat === "engagement" ? [`${s}Ring`, `${s}RingLab`] : p.type === "bracelet" ? [all ? `${s}Tennis` : `${s}TennisLab`] : p.type === "band" ? ["gemBandLab", s === "sapphire" ? "gemBand" : ""]
        : design ? ["Natural", "Lab"].map((o) => `${design[1]}|${o}|${s}`) : []).filter((k) => KINDS[k]); // a pink or teal sapphire meets a blue one
    }
    if (p.type === "bracelet" && has(/Baguette Channel/)) return ["baguetteBracelet", "naturalTennis"];
    if (p.type === "bracelet") return has(/Tennis/) || (p.accentCtw >= 2.5 && !has(/Cuff/)) ? ["tennis", "naturalTennis"] : [];
    if (p.type === "chain") return has(/Tennis/) ? ["necklace"] : [];
    if (p.type === "band") return [p.accentCtw >= 0.95 ? "eternity" : p.widthMm >= 6 ? "wideBand" : "smallBand"];
    if (p.type === "pendant") return !p.carats ? [] : [has(/Halo/) ? "haloPendant" : "bezelPendant"];
    if (p.cat === "earrings") {
      if (p.carats) return [has(/Drop|Threader|Leverback|Charm/) ? "drops" : has(/Halo|Toi et Moi|Three-Stone/) && !has(/Hidden/) ? "haloStuds" : has(/Hidden/) ? "hiddenStuds" : "studs"];
      const mm = has(/Hoops \d+mm/) && !has(/Hugg/) ? +/Hoops (\d+)mm/.exec(p.name)[1] : 0;
      if (mm >= 25) return [has(/Ellipse/) ? "hoopsOval" : mm >= 35 ? "hoops38" : "hoops25"];
      return has(/Cluster Studs|Flower Studs|Petal Studs/) ? ["clusters"] : has(/Huggie/) ? ["huggies"] : has(/Hoops/) && !has(/Dangle/) ? ["hoops"] : [];
    }
    if (!p.carats) return has(/Eternity/) ? ["eternity"] : [];
    const style = [[/Signet/, ""], [/Double Halo/, "doubleHalo"], [/Hidden Halo/, "pave"], [/Halo/, "halo"], [/Three-Stone/, "threeStone"], [/East-West/, "eastwest"], [/Split/, "split"], [/Bezel/, "bezel"], [/Twist|Bypass/, "twist"], [/Pave|Cathedral|Channel|Shoulder/, "pave"]].find(([re]) => has(re));
    return style ? [style[1]].filter(Boolean) : [p.accentCtw > 0.1 ? "pave" : "solitaire"];
  }
  function comparables(p) { // its own match first, then pieces of its kind
    if (p.inquire) return [];
    const m = MATCH[p.sku], own = m && { what: "comparable piece", origin: p.diamonds.length ? "Lab" : null, by: !p.carats ? "small" : LISTS[m[3]] ? "centre" : "total", offers: [theirs(p.sku)] };
    const all = !m || !p.diamonds.length || /Tennis/.test(p.name), kinds = kindsOf(p).map((k) => KINDS[k]).filter(Boolean); // with a match of its own, only TraxNYC's same design (2026-12-22; its other pieces of the kind before)
    const another = (K) => (K.origin === "Natural" && /^(pink|teal)/.test(p.gem || "") && /sapphire/.test(K.what)) || (p.gem === "fancy-yellow" && !/yellow/.test(K.what)); // no verdict from another color
    return (own ? [own] : []).concat(kinds.map((K) => Object.assign({}, K, { loose: another(K), offers: K.offers.filter((o) => (all ? !own || o.shop !== "Beyond Carat" : o.shop === "TraxNYC" && traxClose(p, K))) })).filter((K) => K.offers.length));
  }

  /* ---------- Ours against theirs, in 14K ----------
     At a size both sell, or one read between two sizes of the other. A bracelet, necklace or band of one weight meets a shop that has
     another weight along the first shop's price list. Where the weights still do not meet, a difference is only given when a carat
     more or less cannot explain it. One price against a range of shops: "over" is more than 10% above every one of them, "high" more than 10% above the middle
     one (2026-12-22, the owners' limit; 15% before), "near" from there to 15% below it, then "low" and "under" the same way down.
     g.move is the older reading, 15% both ways, which the suggested prices of natural and plain gold pieces start from. */
  const NEAR = 0.15, HIGH = 0.1;
  const r2 = (n) => Math.round(n * 100) / 100;
  const along = (pts, x) => {
    const hit = pts.find((a) => Math.abs(a[0] - x) < 0.005); if (hit) return hit[1];
    const i = pts.findIndex((a) => a[0] > x); if (i < 1) return null;
    const a = pts[i - 1], b = pts[i]; return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]);
  };
  const closest = (pts, x) => pts.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) - 1e-9 ? b : a));
  function ourPoints(p, K, price) {
    const from = p.diamonds.filter((n) => PR.DIAMONDS[n].origin === K.origin), d = K.origin && (from.find((n) => /Select$/.test(n)) || from[0]);
    if (K.origin && !d) return null;
    const base = { karat: "14K" };
    if (d) base.diamond = d;
    if (K.size && p.sizes && p.sizes.options[K.size] != null) base.size = K.size;
    const of = (c) => price(p, Object.assign({}, base, c)).price;
    const pts = p.carats && K.by !== "small" && K.by !== "gram" ? p.carats.map((c) => [r2(c + (K.by === "total" ? p.accentCtw : 0)), of({ carat: c })]) : [[K.by === "gram" ? p.goldG : p.accentCtw, of({})]];
    if (d && !/Select$/.test(d)) pts.grade = PR.DIAMONDS[d].clarity || "";
    return pts.some((a) => a[1] == null) ? null : pts;
  }
  function meet(K, o, pts, want) { // { x: the size ours is priced at, at: the size theirs is, ours, theirs, page, diff, how }
    const row = (x, at, ours, price, how) => ({ x, at: at[0], ours, theirs: price, page: at[2], diff: ours / price - 1, how: how || "" });
    if (K.by === "gram") { const [g, ours] = pts[0], pg = o.perGram || K.perGram, r = row(g, closest(o.at, g), ours, pg * g, `at ${money(pg)} a gram`); return g >= 2.4 ? r : Object.assign(r, { diff: null, how: "too light to compare by weight" }); }
    const xs = pts.map((a) => a[0]).filter((x) => along(o.at, x) != null).concat(o.at.map((a) => a[0]).filter((x) => along(pts, x) != null));
    if (xs.length) { const x = xs.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) - 1e-9 ? b : a)); return row(x, closest(o.at, x), along(pts, x), along(o.at, x)); }
    const mine = pts.reduce((a, b) => (Math.abs(closest(o.at, b[0])[0] - b[0]) < Math.abs(closest(o.at, a[0])[0] - a[0]) ? b : a)), t = closest(o.at, mine[0]);
    const list = pts.length === 1 && K.offers.find((k) => k !== o && k.at.length > 2 && along(k.at, mine[0]) != null && along(k.at, t[0]) != null);
    if (list) return row(mine[0], t, mine[1], (t[1] * along(list.at, mine[0])) / along(list.at, t[0]), `worked out from ${money(t[1])} at ${t[0]} ct`);
    const r = row(mine[0], t, mine[1], t[1], Math.abs(mine[0] - t[0]) <= 0.03 * t[0] ? "" : `theirs has ${t[0]} ct`);
    if (Math.abs(mine[0] - t[0]) * (K.rate || 315) <= 0.12 * t[1]) return r;
    return (mine[0] < t[0] && r.diff > NEAR) || (mine[0] > t[0] && r.diff < -NEAR) ? r : Object.assign(r, { diff: null });
  }
  const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
  const middle = (list) => { const a = list.slice().sort((x, y) => x - y), i = a.length >> 1; return a.length % 2 ? a[i] : (a[i - 1] + a[i]) / 2; };
  /* A piece beside the shops at one size, the one its page opens at or near it: one group for its lab version, one for its natural one,
     one for plain gold. check() below gives the same groups with the verdict of every size. */
  function compare(p, price) {
    const ask = price || PR.quote, d = p.inquire ? {} : PR.defaults(p), groups = [];
    comparables(p).forEach((K) => {
      const pts = ourPoints(p, K, ask); if (!pts) return;
      const name = K.origin || "Gold"; let g = groups.find((x) => x.name === name); if (!g) groups.push((g = { name, rows: [] }));
      const open = d.carat ? d.carat + (K.by === "total" ? p.accentCtw : 0) : pts[0][0];
      K.offers.forEach((o) => {
        if (o.sizeOnly) return;
        const seen = [];
        (K.refs || [open]).forEach((want, i) => { const r = meet(K, o, pts, want); if (seen.includes(r.x) || (i && Math.abs(r.x - want) > 0.005)) return; seen.push(r.x); if (pts.grade) r.how = [r.how, `ours is ${pts.grade}, a lower grade`].filter(Boolean).join("; "); g.rows.push(Object.assign(r, { K, o, extra: i > 0 })); });
      });
    });
    groups.forEach((g) => {
      const on = g.rows.filter((r) => r.diff != null && !r.extra && !r.K.loose), all = on.map((r) => r.diff);
      g.diff = all.length ? middle(all) : null;
      const word = (up) => (!all.length ? "" : Math.min(...all) > up ? "over" : Math.max(...all) < -NEAR ? "under" : g.diff > up ? "high" : g.diff < -NEAR ? "low" : "near");
      g.verdict = word(HIGH); g.move = word(NEAR);
      g.low = on.length ? Math.min(...on.map((r) => r.theirs)) : null; g.high = on.length ? Math.max(...on.map((r) => r.theirs)) : null;
    });
    return groups;
  }

  /* ---------- Size by size (2026-12-22, the owners: "I dont want to be more than 5-10% above") ----------
     The shops beside one version of a piece (Lab, Natural or Gold) at every size it comes in, where the check above looks at one:
     [{ i: which of p.carats (0 where there is no choice), x: the size compared, at: the size theirs is, theirs, page, o, K }].
     A shop between two of our sizes is read against our price between them. A shop with a lower color than ours is no measure.
     A piece of one weight is read with the price it had before the shop kept it within 10% (js/pricing.js LIMIT_AT), so that it stays
     beside the shops it was brought down against: at the new price a shop of another weight can drop out of the check.
     Where no shop comes near our sizes, one whose smallest is bigger than our biggest and still costs less does count, at our biggest:
     ours is above it whatever the size is worth. */
  const before = (p, c) => { const q = PR.quote(p, c), d = q.diamond && PR.DIAMONDS[q.diamond]; return PR.limitOf(p, d ? d.origin : "Gold") ? PR.formula(p, c) : q; };
  const COLORS = "DEFGHIJKLM";
  const theirColor = (o) => { const m = /\b([D-M])(?:–[D-M])? color\b/.exec(o.note || ""); return m ? COLORS.indexOf(m[1]) : -1; }; // "G–H color" reads G
  const pickOf = (p, o) => { const a = p.diamonds.filter((n) => PR.DIAMONDS[n].origin === o); return a.find((n) => /Select$/.test(n)) || a[0]; };
  const ourColor = (p, o) => { const d = (o === "Lab" || o === "Natural") && PR.DIAMONDS[pickOf(p, o)], m = d && /^([D-M])/.exec(d.color || ""); return m ? COLORS.indexOf(m[1]) : -1; };
  const lowerColor = (p, version, o) => { const t = theirColor(o), us = ourColor(p, version); return t >= 0 && us >= 0 && t > us; };
  const totals = (p, K) => p.carats.map((c) => r2(c + (K.by === "total" ? p.accentCtw : 0)));
  function bySize(p, version) {
    const out = [], seen = new Set(), bigger = [];
    if (p.inquire) return out;
    if (!p.carats) {
      const g = compare(p, before).find((z) => z.name === version);
      const rows = !g ? [] : g.rows.filter((r) => !r.extra && !r.K.loose && !lowerColor(p, version, r.o)), near = rows.filter((r) => r.diff != null);
      (near.length ? near : rows.filter((r) => r.K.by !== "gram" && r.x < r.at && r.ours > r.theirs)).forEach((r) => out.push({ i: 0, x: r.x, at: r.at, theirs: r.theirs, page: r.page, o: r.o, K: r.K }));
      return out;
    }
    comparables(p).filter((K) => (K.origin || "Gold") === version && !K.loose && K.by !== "small" && K.by !== "gram").forEach((K) => {
      const xs = totals(p, K);
      K.offers.filter((o) => !lowerColor(p, version, o)).forEach((o) => {
        const put = (i, x, theirs, a) => { const key = [i, o.shop, theirs, o.note].join(); if (seen.has(key)) return; seen.add(key); out.push({ i, x, at: a[0], theirs, page: a[2], o, K }); };
        const near = (x, a) => Math.abs(x - a[0]) <= 0.15 * a[0]; // near enough to call it the same size
        if (o.at.length > 1) xs.forEach((x, i) => { const t = along(o.at, x), a = closest(o.at, x); if (t != null || near(x, a)) put(i, x, t ?? a[1], a); });
        else { // one size of theirs: ours is read at it, where it falls between two of our sizes
          const a = o.at[0], i = xs.reduce((b, x, k) => (Math.abs(x - a[0]) < Math.abs(xs[b] - a[0]) ? k : b), 0);
          if (a[0] >= xs[0] && a[0] <= xs[xs.length - 1]) put(i, a[0], a[1], a); else if (near(xs[i], a)) put(i, xs[i], a[1], a);
        }
        const a = o.at[0], i = xs.length - 1; if (a[0] > xs[i]) bigger.push([i, xs[i], a, o, K]);
      });
    });
    if (!out.length) bigger.forEach(([i, x, a, o, K]) => {
      const mine = before(p, Object.assign({ karat: "14K", carat: p.carats[i] }, version !== "Gold" && { diamond: pickOf(p, version) }, K.size && p.sizes && p.sizes.options[K.size] != null && { size: K.size })).price;
      if (mine > a[1]) out.push({ i, x, at: a[0], theirs: a[1], page: a[2], o, K });
    });
    return out;
  }
  // How far prices (one per size, in 14K) stand from each shop at one size, and from the middle shop at every size: [share or null]
  const gapsAt = (p, pts, prices, i) => pts.filter((t) => t.i === i).map((t) => (!p.carats ? prices[0] : along(totals(p, t.K).map((x, k) => [x, prices[k]]), t.x) ?? prices[t.i]) / t.theirs - 1);
  const gapsBySize = (p, pts, prices) => prices.map((_, i) => { const d = gapsAt(p, pts, prices, i); return d.length ? middle(d) : null; });

  // The shops of a lower color that a version was more than 10% above, where they are the only ones to compare: no price to come down to,
  // but its small stones take what they sell for (js/pricing.js NATURAL_AT_MARKET)
  const onlyLower = (p, version) => { const g = !bySize(p, version).length && compare(p, before).find((z) => z.name === version); return !g ? [] : g.rows.filter((r) => r.diff > HIGH && !r.extra && !r.K.loose && lowerColor(p, version, r.o)); };
  /* The verdict of a version, by every size it comes in (2026-12-22): "over" or "high" where it is more than 10% above the middle shop at
     some size, over every shop there or not. g.diff is then how far, at the size furthest above, and g.i which of p.carats that is. A
     version inside the limit is never on the high side, whatever one shop at one size says; the low side is read at the one size, as
     before. A shop with a lower color than ours alone gives no verdict (g.other). */
  function check(p, price) {
    const ask = price || PR.quote, groups = compare(p, ask);
    groups.forEach((g) => {
      const pts = bySize(p, g.name);
      if (!pts.length) { if (g.verdict && g.rows.every((r) => r.diff == null || r.extra || r.K.loose || lowerColor(p, g.name, r.o))) Object.assign(g, { verdict: "", diff: null, other: true }); return; }
      const K = pts.find((t) => t.K.size && p.sizes && p.sizes.options[t.K.size] != null), P = (p.carats || [null]).map((carat) => ask(p, Object.assign({ karat: "14K" }, g.name !== "Gold" && { diamond: pickOf(p, g.name) }, carat != null && { carat }, K && { size: K.K.size })).price);
      const gaps = gapsBySize(p, pts, P), i = gaps.reduce((b, x, k) => (x != null && (b < 0 || x > gaps[b]) ? k : b), -1), top = gaps[i];
      if (top > HIGH + 1e-9) Object.assign(g, { verdict: gapsAt(p, pts, P, i).every((x) => x > HIGH) ? "over" : "high", diff: top, i });
      else if (!g.verdict || g.verdict === "over" || g.verdict === "high") Object.assign(g, { verdict: top < -NEAR ? "low" : "near", diff: top, i });
    });
    return groups;
  }

  /* The stones in a piece: [{ kind: "centre" | "small", origin, key, label, T }] */
  function stonesIn(p) {
    const out = [], g = PR.gemOf(p);
    ["Lab", "Natural"].filter((o) => p.diamonds.some((n) => PR.DIAMONDS[n].origin === o)).forEach((o) => {
      const white = `${o === "Lab" ? "lab" : "natural"} diamond`;
      if (p.carats) (g && g.color ? Object.keys(g.color[o]) : [""]).forEach((color) => { const key = tableKey(p, o, color); out.push({ kind: "centre", origin: o, color, key, label: !g ? white : g.color ? `${o === "Lab" ? "lab" : "natural"} ${color.toLowerCase()} yellow` : `${o === "Lab" ? "lab" : "natural"} ${g.label.toLowerCase()}`, T: STONES[key] || null, rule: ownRule(p, o) }); });
      if (p.accentCtw && !ownRule(p, o)) { const share = PR.gemShare(p); (share === 1 ? [p.gem] : share ? [p.gem, "white"] : ["white"]).forEach((k) => { const key = smallKey(k, o); out.push({ kind: "small", origin: o, key, label: `small ${k === "white" ? white + "s" : `${o === "Lab" ? "lab" : "natural"} ${G[k].plural || k}`}`, ours: smallOurs(k, o), T: SMALL[key] || null }); }); }
    });
    return out;
  }

  window.JW_MARKET = { READ, MORE_READ, TRAX_READ, NEAR, HIGH, STONES, SMALL, smallOurs, GRADES, GRADE_PAGES, MATCH, KINDS, quote, before, comparables, compare, check, bySize, gapsBySize, onlyLower, middle, theirColor, ourColor, pickOf, stonesIn, rowAt, traxClose };
})();
