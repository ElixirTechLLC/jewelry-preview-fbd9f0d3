/* Stock photography for the home page. Each key is a slot (its data-stock
   name); the value is the image file. The campaign slots use crops from the
   design blueprint's concept mockups and, for the engagement, chain and bracelet tiles, landscape
   crops of the catalog photos on velvet (Lumière Pavé Solitaire, Micro Cuban Chain, Aurora Round Tennis Bracelet) made 2026-11-23. Replace an entry with a final AI photo when it is made;
   remove an entry to show the labelled placeholder again. */
window.STOCK = {
  "hz-hero": "assets/stock/hero-model-wide.webp",
  "hz-col-engagement": "assets/stock/tile-solitaire-olive.webp", // 2026-12-03: all four collection tiles on the olive ground (tile-solitaire.webp was the stone-ledge version)
  "hz-col-wedding": "assets/stock/tile-bands.webp",
  "hz-col-rings": "assets/products-sm/nova-pave-dome-ring/3.webp", // the Rings tile is back (2026-12-07), with the pavé dome ring; the pave-macro stock photo stays in assets/stock
  "hz-col-chains": "assets/stock/tile-tennis-velvet-wide.webp", // no longer on the home page (the tile became Necklaces, 2026-12-03)
  "hz-col-tennis": "assets/stock/tile-tennis-olive-closed.webp", // 2026-12-03: emerald-cut tennis, clasp closed, on the olive ground (tile-tennis-emerald.webp is the stone-ledge version)
  "hz-col-necklaces": "assets/stock/tile-necklace-held.webp", // 2026-12-03: pear halo pendant held up by its chain over the olive ground (chosen over standing, flat and angled takes)
  "hz-col-custom": "assets/stock/custom-sketchbook.webp", // phone-only fifth tile (Create your own)
  // 2026-12-07: four more collection tiles, from the product photos (the 800px copies in assets/products-sm)
  "hz-col-earrings": "assets/products-sm/seraphine-round-halo-studs/1.webp",
  "hz-col-gemstones": "assets/products-sm/prism-rainbow-sapphire-tennis-bracelet/1.webp",
  "hz-col-birthstones": "assets/products-sm/september-sapphire-oval-halo-pendant/1.webp", // the September sapphire halo pendant (2026-12-08)
  "hz-emerald": "assets/stock/emerald-velvet.webp",
  // hz-d-*: the "Discover Wolf's" row, removed from the home page on 2026-12-03 (kept for undoing)
  "hz-d-engagement": "assets/stock/tile-engagement-velvet.webp",
  "hz-d-chains": "assets/stock/tile-chain-dark.webp",
  "hz-d-bracelets": "assets/stock/tile-tennis-dark.webp",
  "hz-tennis": "assets/stock/tennis-on-stone.webp",
};
