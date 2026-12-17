/* Pavé analysis (2026-12-17): which rings with a plain band could take a pavé one, sorted by eye from their photos. The owners took the
   first group the same day: js/pricing.js PAVE_RINGS is that list, and the prices below are the shop's own.
   The pavé is the Lumiere Round Pave Solitaire's (ER-010): 0.22 ct of small diamonds and $80 more labor than the plain Evermore. */
(function () {
  "use strict";
  const PR = window.JW_PRICE, money = (n) => (n == null ? "—" : "$" + Math.round(n).toLocaleString("en-US"));
  const PAVE = { ctw: 0.22, labor: 80, lab: PR.INPUTS.paveBandUsd.Lab, natural: PR.INPUTS.paveBandUsd.Natural };
  const GROUPS = [
    {
      title: "Offers pavé now",
      text: "A plain, slim, rounded band with room on both shoulders. Pavé runs from the stone about halfway round, like the Lumiere.",
      rings: {
        "ER-001": "Your example. With pavé it costs the same as the Lumiere; the two still differ, six prongs against four.",
        "ER-002": "Close to the Zinnia, which has pavé on raised shoulders.",
        "ER-007": "Pavé follows the rising shoulders.",
        "ER-008": "Close to the Penelope, which has pavé already.",
        "ER-019": "The band narrows toward the heart, so the diamonds get smaller toward it.",
        "ER-026": "Short shoulders that split under the stone; pavé starts below them.",
        "ER-051": "Slim round band, no obstacles.",
        "ER-058": "Slim round band, no obstacles.",
        "ER-059": "Slim round band, no obstacles.",
        "RG-004": "Slim round band, no obstacles.",
        "RG-008": "Slim round band, no obstacles.",
        "ER-063": "The halo is already pavé, so the band would match it.",
        "ER-066": "The hidden collar is already pavé, so the band would match it.",
        "ER-011": "Pavé starts after the side stones.",
        "ER-012": "Pavé starts after the side stones. Its photo also shows a second, pavé wedding band, which confuses the choice.",
        "ER-029": "Pavé starts after the baguettes.",
        "ER-044": "Pavé starts after the side stones.",
        "ER-095": "White pavé beside the yellow stone, starting after the side stones.",
        "ER-096": "White pavé beside the yellow stone, starting after the side stones.",
        "ER-097": "White pavé beside the yellow stone.",
        "ER-098": "White pavé beside the yellow stone.",
        "ER-100": "Pavé starts after the side stones.",
        "ER-101": "Pavé starts after the side stones.",
        "ER-102": "Pavé starts after the side stones.",
        "ER-103": "White pavé beside the sapphire.",
        "ER-104": "White pavé beside the emerald.",
      },
    },
    {
      title: "Works with a small change to the band",
      text: "Pavé suits these too, but the workshop should look at the band first.",
      rings: {
        "ER-034": "The band splits into two thin strands: pavé on both, and each strand a touch wider.",
        "RG-007": "Two bands cross: pavé on one of them, the other stays plain.",
        "ER-027": "Very thin band: it has to be a little wider to hold the diamonds.",
        "ER-033": "Very thin band: it has to be a little wider to hold the diamonds.",
        "ER-039": "Very thin band: it has to be a little wider to hold the diamonds.",
      },
    },
    {
      title: "The photo shows pavé, and the text now says so",
      text: "These four said plain band. The text is corrected, and they have no band choice: they are pavé rings.",
      rings: {
        "ER-047": "The text said “on a plain polished band”. Now: “on a slim band with pavé shoulders”.",
        "ER-056": "The text said “on a plain band”. Now: “on a slim band with pavé shoulders”.",
        "ER-062": "The text said “on a plain rounded band”. Now: “on a slim band with pavé shoulders”.",
        "ER-064": "The text said “on a plain band”. Now: “on a slim band with pavé shoulders”.",
      },
    },
  ];
  const LEAVE = [
    ["Bezel rings", "Adeline, Genevieve, Daphne, Amandine, Heloise, Noemie, Roxane, Luna, Beacon and the bezel birthstone and stacking rings, as you asked. Celeste (ER-006) and Marquise Compass (RG-002) also belong here: their photos show a metal frame round the stone."],
    ["Yolande (ER-052)", "Its band is a sharp ridge. Pavé needs a flat or rounded top, so it would become a different ring."],
    ["Margaux (ER-022)", "Carved leaves cover the shoulders, where the diamonds would go."],
    ["Flare signet (RG-006)", "A wide signet face with the stone set into it."],
    ["Oval birthstone rings (12)", "They are the affordable ones. Pavé would add about a third to a lab-grown price near $900."],
    ["Fashion rings and plain gold bands", "The Agathe, Leonie, Ariadne and Anastasia rings could take pavé later. The plain gold rings are sold for their gold."],
    ["Plain wedding bands", "Pavé wedding bands are already pieces of their own, such as the Forever Half Eternity and the Irene Curved Pave."],
  ];

  const lab = Object.keys(PR.DIAMONDS).find((k) => PR.DIAMONDS[k].origin === "Lab"), nat = Object.keys(PR.DIAMONDS).find((k) => PR.DIAMONDS[k].origin === "Natural");
  const bySku = (s) => window.CATALOG.find((p) => p.sku === s);
  const price = (p, diamond) => PR.quote(p, { karat: "14K", diamond, carat: 1 }).price;
  const withPave = (p) => Object.assign({}, p, { accentCtw: +(p.accentCtw + PAVE.ctw).toFixed(2), labor: p.labor + PAVE.labor });

  let first = 0, every = 0, rules = new Set();
  const cards = GROUPS.map((g, i) => {
    const list = Object.entries(g.rings).map(([sku, note]) => {
      const p = bySku(sku), pv = withPave(p), a = price(p, lab), n = price(p, nat);
      const shapes = p.gem ? 1 : PR.shapesOf(p).length;
      if (i === 0) { first += 3; every += 3 * shapes; } // the photos of the rings that offer it
      rules.add(price(pv, lab) - a);
      const img = window.IMAGES[p.id].Yellow[0].replace("assets/products/", "assets/products-sm/");
      return `<article class="ring"><img src="${img}" alt="${p.name}" loading="lazy" width="400" height="400"><div><a href="product?id=${p.id}">${p.name}</a><small>${sku}</small><p>${note}</p>` +
        `<dl><dt>Lab grown, 1 ct</dt><dd>${money(a)}${i === 2 ? "" : ` → <b>${money(a + PAVE.lab)}</b>`}</dd><dt>Natural, 1 ct</dt><dd>${money(n)}${i === 2 ? "" : ` → <b>${money(n + PAVE.natural)}</b>`}</dd></dl></div></article>`;
    });
    return `<h2>${g.title} (${list.length})</h2><p>${g.text}</p><div class="grid">${list.join("")}</div>`;
  });
  const total = GROUPS.reduce((n, g) => n + Object.keys(g.rings).length, 0);
  const r = [...rules].sort((x, y) => x - y);
  const size = (i) => Object.keys(GROUPS[i].rings).length;
  document.getElementById("main").innerHTML =
    `<div class="facts">
      <div><b>${total} rings</b>${size(0)} offer the choice now, ${size(1)} need a small change to the band first, and ${size(2)} were pavé rings all along.</div>
      <div><b>One price: +${money(PAVE.lab)}</b>With lab-grown diamonds, the step your rule already makes from a plain band to small diamonds. Left to the rule as it stands, pavé would add anything from ${money(r[0])} to ${money(r[r.length - 1])}, because rings with side stones are already in the top band.</div>
      <div><b>Natural: +${money(PAVE.natural)}</b>What the same 0.22 ct in natural diamonds and the extra setting work come to by the pricing formula, as one flat amount.</div>
      <div><b>${first} or ${every} photos</b>${first} show the new band on each ring in its own stone shape, in three golds. ${every} show it in every shape the ring offers.</div>
    </div>` +
    cards.join("") +
    `<h2>Leave plain</h2><p>Where I would not offer it, and why.</p><table class="leave">${LEAVE.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join("")}</table>`;
})();
