/* ------------------------------------------------------------------
   SITE CONFIG — everything you will want to change before go-live
   lives in this one file: brand name, contact details, financing.
------------------------------------------------------------------- */
window.SITE = {
  // Brand. "logoName" is the large word in the logo; "logoSub" the small line under it.
  brand: "Wolf’s Fine Jewelry",
  logoName: "Wolf’s",
  logoSub: "Fine Jewelry",
  tagline: "Tappan, New York",

  // Contact details. Phone, email, address and hours are the real shop details (hours confirmed by the owners 2026-12-11, weekdays moved to 11 am on 2026-12-15; street number
  // corrected to 103 on 2026-12-15 to match the Google listing and the shop's Instagram). Instagram is the shop's account (the footer
  // links it); Facebook and TikTok are still placeholders, which the footer leaves out.
  contact: {
    phone: "(845) 667-1993",
    email: "Inquire@wolfsfinejewelry.com",
    addressLine1: "103 NY-303",
    addressLine2: "Tappan, NY 10983",
    hours: [
      ["Monday – Friday", "11:00 am – 6:00 pm"],
      ["Saturday – Sunday", "By appointment"],
    ],
    instagram: "https://www.instagram.com/wolfsfinejewelry/", // the shop's own account (2026-12-15)
    googleReviews: "", // the Google Business Profile's reviews link (2026-12-27); the home page's reviews block links it once set
    facebook: "#",
    tiktok: "#",
  },

  /* Customer reviews on the home page (2026-12-27). Real words only: each entry is a quote a customer agreed to have shown,
     with a first name and town, gathered by the owners (questionnaire rows 81 and 82). The section stays hidden while this
     list is empty; nothing is ever written for them.  { quote: "…", name: "Maria", place: "Nyack, NY" } */
  reviews: [],

  /* ----------------------------------------------------------------
     FINANCING — PLACEHOLDER.
     Every financing message on the site is generated from this block.
     At go-live: fill in the real provider and terms, then set
     isPlaceholder to false to remove the "placeholder" notices.
  ----------------------------------------------------------------- */
  financing: {
    isPlaceholder: true,
    offered: false, // Affirm has not approved the shop yet, so no page shows financing: off on the live site since 2026-12-12, on staging too since 2026-12-17 (the owners). Set true once approved.
    provider: "Affirm", // application submitted 2026-12-03; terms below stay sample terms until Affirm confirms them
    applyUrl: "#", // link to the provider's application
    exampleTermMonths: 36, // used for the "from $X/mo" estimates
    exampleApr: 0, // % APR used for estimates (0 = simple division)
    minPurchase: 0,
    plans: [
      { months: 6, label: "6 months", note: "[Terms TBD]" },
      { months: 12, label: "12 months", note: "[Terms TBD]" },
      { months: 24, label: "24 months", note: "[Terms TBD]" },
      { months: 36, label: "36 months", note: "[Terms TBD]" },
    ],
    disclosure:
      "Example only, not an offer of credit. The provider, rates, terms and eligibility will be published here at launch.",
  },

  /* WAYS TO PAY — the "More payment options" panel on the product page (2026-12-03, in the manner of beyondcarat.com).
     Affirm: application submitted. Shop Pay Installments: expected to follow. The Pay in full tab is the shop's own
     arrangements and should be confirmed by the owners. The Affirm line's "$X/mo" comes from the financing block above. */
  // Sales tax shown in the bag and charged at checkout (2026-12-12, the owners): New York deliveries at 8.75%, none elsewhere
  // until Stripe Tax is registered. The payments API applies the same rate (design-api NY_TAX_PERCENT; keep the two equal).
  tax: { state: "NY", stateName: "New York", percent: 8.75 },
  payments: {
    overTime: [
      { key: "affirm", name: "Affirm", logo: "affirm", detail: "Up to 36 monthly payments · 0–36% APR", plansUrl: "financing" },
      { key: "shoppay", name: "Shop Pay Installments", logo: "shop", headline: "3, 6, or 12 monthly payments", detail: "0–36% APR · For orders $150 to $30,000" },
    ],
    note: "Rates range from 0–36% APR based on eligibility, and a down payment may be needed. Estimates don't include tax. You'll see your exact terms at checkout before confirming.",
    inFull: [
      { name: "Credit or debit card", note: "Visa, Mastercard, American Express and Discover, through our secure checkout (Stripe). Apple Pay and Google Pay are accepted there too." },
      { name: "Bank transfer", note: "ACH or wire for any amount. Reserve the piece and we send the transfer details." },
      { name: "In the showroom", note: "Reserve the piece and pay in person in Tappan by card, check or cash, at your appointment or when you collect." },
    ],
    inFullNote: "Sales tax is added at checkout. Made-to-order pieces are confirmed by a jeweler after payment; sizing and timing are agreed with you before work begins.",
  },

  /* WATCHES (2026-12-03) — the lines the watch pages show. Owners: please confirm the sourcing, warranty and service
     wording below before launch. Watches show no price (2026-12-06, the user's rule): every watch is "Inquire for pricing", quoted for the exact piece in stock. */
  watches: {
    assure: [
      "Every watch is inspected and authenticated by our watchmaker before it is offered.",
      "Offered with its box and papers wherever stated; the exact piece, its condition and accessories are confirmed before you buy.",
    ],
    condition: "Watches are offered as unworn or pre-owned pieces. The listing describes the reference; we confirm the condition, service history and accessories (box, papers, links, extra strap) of the exact piece in stock before you buy.",
    service: "Bracelets are sized to your wrist in the showroom at no charge. Battery changes, pressure tests and servicing are arranged through our watchmaker; manufacturer service is available on request.",
    priceNote: "Pricing on inquiry: call or write and we quote the exact piece in stock, sizing included. Sales tax is added at checkout.",
    priceBasis: "On inquiry; quoted for the exact piece in stock",
    imageNote: "Photographs are representative of the reference; the exact watch offered is photographed on request. Wolf's Fine Jewelry is an independent jeweler and is not an authorized dealer of the houses named.",
  },

  /* SIGNATURE DESIGNS — the eight pieces on the home page, in this order (owners' parent SKUs).
     Owners, 2026-11-28: a couple of engagement rings, the tennis bracelet and the two fashion rings. */
  featured: ["ER-001", "ER-004", "BR-016", "RG-003", "RG-011", "ER-011", "RG-010", "ER-015"],

  /* DESIGN STUDIO — the address of the design API once it is deployed on Vercel,
     e.g. "https://jewelry-design-api.vercel.app". Empty = the studio shows a "coming soon" note. */
  /* LIVE SITE vs STAGING (2026-12-11). The same files serve both. On these hosts the site is live: natural stones are
     "Inquire for pricing" until the owners set their figures (js/pricing.js, rules). Everywhere else (the GitHub Pages
     preview, localhost) is staging and shows every price. Preview the live behaviour on staging with ?pricing=live. */
  liveHosts: ["wolfsfinejewelry.com", "www.wolfsfinejewelry.com"],
  /* CATEGORY PAGES WITH THEIR OWN ADDRESSES (2026-12-14, for search). Each entry is a shop listing (shop?cat=…&tag=…) that the
     live site also serves at /<slug>: scripts/build-category-pages.mjs writes <slug>.html for the live site (the page's own title,
     description, canonical link and the pieces listed in the page itself, so Google reads them without running the scripts), and
     js/site.js links the menus to these addresses on the live hosts. "title" is the page heading. Staging keeps the query form. */
  shopPages: {
    "engagement-rings": { cat: "engagement", title: "Engagement Rings" },
    "round-engagement-rings": { cat: "engagement", tag: "round", title: "Round Engagement Rings" },
    "oval-engagement-rings": { cat: "engagement", tag: "oval", title: "Oval Engagement Rings" },
    "emerald-cut-engagement-rings": { cat: "engagement", tag: "emerald", title: "Emerald Cut Engagement Rings" },
    "cushion-cut-engagement-rings": { cat: "engagement", tag: "cushion", title: "Cushion Cut Engagement Rings" },
    "pear-shaped-engagement-rings": { cat: "engagement", tag: "pear", title: "Pear Shaped Engagement Rings" },
    "radiant-cut-engagement-rings": { cat: "engagement", tag: "radiant", title: "Radiant Cut Engagement Rings" },
    "marquise-engagement-rings": { cat: "engagement", tag: "marquise", title: "Marquise Engagement Rings" },
    "princess-cut-engagement-rings": { cat: "engagement", tag: "princess", title: "Princess Cut Engagement Rings" },
    "asscher-cut-engagement-rings": { cat: "engagement", tag: "asscher", title: "Asscher Cut Engagement Rings" },
    "heart-shaped-engagement-rings": { cat: "engagement", tag: "heart", title: "Heart Shaped Engagement Rings" },
    "sapphire-engagement-rings": { cat: "engagement", tag: "sapphire", title: "Sapphire Engagement Rings" },
    "gemstone-engagement-rings": { cat: "engagement", tag: "gemstone", title: "Coloured Stone Engagement Rings" },
    "wedding-bands": { cat: "wedding", title: "Wedding Bands" },
    "diamond-wedding-bands": { cat: "wedding", tag: "diamond", title: "Diamond Wedding Bands" },
    "plain-gold-wedding-bands": { cat: "wedding", tag: "gold", title: "Plain Gold Wedding Bands" },
    "eternity-bands": { cat: "wedding", tag: "eternity", title: "Eternity Bands" },
    "rings": { cat: "rings", title: "Rings" },
    "signet-rings": { cat: "rings", tag: "signet", title: "Signet Rings" },
    "stacking-rings": { cat: "rings", tag: "stacking", title: "Stacking Rings" },
    "birthstone-rings": { cat: "rings", tag: "birthstone", title: "Birthstone Rings" },
    "bracelets": { cat: "bracelets", title: "Bracelets" },
    "tennis-bracelets": { cat: "bracelets", tag: "tennis", title: "Tennis Bracelets" },
    "cuff-bracelets": { cat: "bracelets", tag: "cuff", title: "Cuff Bracelets" },
    "gold-link-bracelets": { cat: "bracelets", tag: "gold", title: "Gold Link Bracelets" },
    "necklaces": { cat: "chains", title: "Necklaces & Chains" },
    "diamond-pendants": { cat: "chains", tag: "pendant", title: "Diamond Pendants" },
    "tennis-necklaces": { cat: "chains", tag: "tennis", title: "Tennis Necklaces" },
    "gold-chains": { cat: "chains", tag: "chain", title: "Gold Chains" },
    "cuban-link-chains": { cat: "chains", tag: "cuban", title: "Cuban Link Chains" },
    "earrings": { cat: "earrings", title: "Earrings" },
    "diamond-studs": { cat: "earrings", tag: "stud", title: "Diamond Studs" },
    "hoop-earrings": { cat: "earrings", tag: "hoop", title: "Hoop Earrings" },
    "huggie-earrings": { cat: "earrings", tag: "huggie", title: "Huggie Earrings" },
    "watches": { cat: "watches", title: "Watches" },
    "rolex-watches": { cat: "watches", tag: "rolex", title: "Rolex Watches" },
    "patek-philippe-watches": { cat: "watches", tag: "patek", title: "Patek Philippe Watches" },
    "cartier-watches": { cat: "watches", tag: "cartier", title: "Cartier Watches" },
  },
  designApi: "",
  /* CARD PAYMENTS (2026-12-11, the owners chose Stripe) — the same API serves /api/checkout. The bag shows "Pay by card"
     only once the API answers that Stripe is set up (STRIPE_SECRET_KEY on Vercel); until then it offers the email request alone. */
  paymentsApi: "https://jewelry-design-api.vercel.app",
  // Full-size product photos. Before launch they live on the Vercel Blob store and only the 800px web copies
  // (assets/products-sm) are in this repo; the product page builds originals' URLs from this base + "products/<id>/<file>".
  // Empty = load originals from assets/products locally. Change at go-live when the photos move to their final host.
  imageBase: "https://di5t1gkk0gbtq3uh.public.blob.vercel-storage.com/",

  imageNote:
    "Each piece is made to order in our workshop. Prices follow the day's gold price and are confirmed, with the final gold and diamond weights, before we begin.",
};
