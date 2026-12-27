"""Plain product copy, written from each record's facts.

2026-12-10: the owners found the workbook's "Short Description" and "Website Description"
read like AI ("The X brings … to a distinctive fine-jewelry silhouette", "delivers considered
sparkle"), so every piece's blurb (under the price) and desc (the Details drawer) are now
written here from the record itself: the setting, the carat choices, the stones, the gold,
the length or ring size and the clasp. import-catalog.py calls plain_copy() on every piece
except the watches, and scripts/rewrite-copy.py applies it to js/catalog.js in place.
"""
import re

GEM = {  # singular, plural
    "sapphire": ("sapphire", "sapphires"), "emerald": ("emerald", "emeralds"), "ruby": ("ruby", "rubies"),
    "pink-sapphire": ("pink sapphire", "pink sapphires"), "teal-sapphire": ("teal sapphire", "teal sapphires"),
    "aquamarine": ("aquamarine", "aquamarines"), "morganite": ("morganite", "morganites"),
    "garnet": ("garnet", "garnets"), "amethyst": ("amethyst", "amethysts"), "alexandrite": ("alexandrite", "alexandrites"),
    "peridot": ("peridot", "peridots"), "pink-tourmaline": ("pink tourmaline", "pink tourmalines"),
    "citrine": ("citrine", "citrines"), "blue-topaz": ("blue topaz", "blue topaz"),
    "fancy-yellow": ("fancy yellow diamond", "yellow and white diamonds"),
    "rainbow": ("sapphire", "sapphires in every colour"), "multi": ("coloured stone", "coloured stones"),
}
WORDS = {0.5: "half a carat", 0.75: "three quarters of a carat", 1: "one carat", 1.5: "a carat and a half",
         2: "two carats", 3: "three carats", 4: "four carats", 5: "five carats"}
CLASP = {
    "Lobster clasp / engineered secure closure": "a lobster clasp",
    "Box clasp with safety catch": "a box clasp and safety catch",
    "Hidden box clasp with safety catch": "a hidden box clasp and safety catch",
    "Open cuff, no clasp": "no clasp: it is an open cuff",
}
EAR = {
    "Friction push backs; screw backs on request": "with friction push backs; screw backs on request",
    "Friction push backs": "with friction push backs",
    "Friction push backs with a support post": "with friction push backs and a support post",
    "Hinged snap closure": "and close with a hinged snap",
    "Hinged leverback closure": "with hinged leverbacks",
    "Pull-through threader chain": "and thread through the ear on a fine chain",
    "Slips over the upper ear; no piercing needed": "and slip over the upper ear; no piercing is needed",
    "Friction push backs; the jacket threads onto the post behind the lobe": "with friction push backs; the jacket threads onto the post behind the lobe",
    "The pave ball is the back and secures the earring": "and the pavé ball is the back that holds each one",
    "The larger pave ball is the back and secures the earring": "and the larger pavé ball is the back that holds each one",
    "Friction push back on the stud; the cuff slips over the upper ear": "with a friction push back on the stud; the cuff slips over the upper ear",
}


def ct(c):
    return f"{c:.2f}".rstrip("0").rstrip(".")


def words(c):
    return WORDS.get(c, f"{ct(c)} carats")


def figures(cs):
    f = [ct(c) for c in cs]
    return (", ".join(f[:-1]) + " or " + f[-1] if len(f) > 1 else f[0]) + " carats"


def sentence(fragment):
    s = fragment.strip().rstrip(".")
    s = re.sub(r"\b([Cc])enter\b", r"\1entre", s)  # the copy is British throughout, whatever the workbook wrote
    s = re.sub(r"\b([Cc])olor(s?)\b", r"\1olour\2", s)
    return s[0].upper() + s[1:] + "."


NUM = {1: "one", 2: "two", 3: "three", 4: "four", 5: "five"}


def span(cs):
    a, b = cs[0], cs[-1]
    if a in NUM and b in NUM:
        return f"from {NUM[a]} to {NUM[b]} carats"
    return f"from {words(a)} to {words(b)}"


def plain_copy(p):
    """Rewrites p["blurb"] and p["desc"] in place; leaves everything else alone."""
    if p.get("cat") == "watches":
        return p
    old = (p.get("desc") or "") + " " + (p.get("blurb") or "")
    pair = p.get("type") == "earrings" and ("pair" in old or p.get("stones") == 2)
    the_pair = " the pair" if pair else ""
    carats, accent, gem = p.get("carats"), p.get("accentCtw") or 0, p.get("gem")
    dia = p.get("diamonds") or []
    lab = any(d.startswith("Lab") for d in dia)
    diamond_grades = "lab-grown or natural" if lab else "natural"
    gem_grades = "natural or lab-created" if lab else "natural"
    ring = bool(p.get("ringSize"))
    sizes = p.get("sizes") or None
    chain = p.get("type") == "chain"
    first = sentence(p["setting"])

    # ---- the centre or the accent stones ----
    if carats:
        rng = span(carats)
        if gem == "fancy-yellow":
            what, grades = "fancy yellow diamond", diamond_grades
        elif gem:
            what, grades = GEM[gem][0], gem_grades
        else:
            what, grades = "diamond", diamond_grades
        if p.get("birthstone"):
            blurb2 = f"{p['birthstone']}'s birthstone, {rng}."
        elif pair:
            blurb2 = f"{rng[0].upper()}{rng[1:]}{the_pair}, {grades}."
        elif gem:
            blurb2 = f"{what[0].upper()}{what[1:]} centre {rng}, {grades}."
        else:
            blurb2 = f"Centre stone {rng}, {grades}."
        if pair:
            desc2 = f"The pair comes in {figures(carats)} in all, two matched {what}s of half that weight each, {grades}"
        elif gem:
            desc2 = f"The {what} comes in {figures(carats)}, {grades}"
        else:
            desc2 = f"The centre stone comes in {figures(carats)}, {grades}"
        if accent:
            desc2 += f"; the accent diamonds add approximately {ct(accent)} carats"
        desc2 += ". Intermediate sizes are quoted on request."
    elif accent:
        plural = GEM[gem][1] if gem else "diamonds"
        blurb2 = f"Approximately {ct(accent)} carats of {plural}{the_pair}."
        desc2 = f"Set with approximately {ct(accent)} carats of {plural}{the_pair}, {gem_grades if gem and gem != 'fancy-yellow' else diamond_grades}. The exact count and weight follow the finished size."
    else:
        blurb2 = "Solid gold, never hollow, in 10K, 14K or 18K." if chain else "Solid 10K, 14K or 18K gold."
        desc2 = ""

    # ---- the gold ----
    gold = "Solid 10K, 14K or 18K gold, never hollow." if chain else "Made to order in solid 10K, 14K or 18K gold; white gold is rhodium finished."

    # ---- fit, length, clasp ----
    clasp = p.get("clasp")
    if ring:
        # 2026-12-20: ring sizes are priced the TraxNYC way (js/pricing.js ringSizeUsd): the price is for the smaller sizes, 8 on men's bands;
        # 2026-12-21: it changes only at full sizes, so a half size costs what the full size below it does (up to 8½ on men's bands)
        # 2026-12-26: women's rings start rising at size 8 (the owners): the price is for sizes up to 7½ (it was 5½)
        upto = "8" if "mens" in (p.get("tags") or []) else "7"
        fit = f"The price shown is for ring sizes up to {upto}½; each full size above adds a little, shown when you choose it. The ring is made in your size when you order."
    elif sizes and sizes.get("label") == "Length":
        opts = [o.replace(" in", "") for o in sizes["options"]]
        lengths = ", ".join(opts[:-1]) + " or " + opts[-1]
        where = "On a chain of" if p.get("type") == "pendant" else "In"
        fit = f"{where} {lengths} inches" + (f", with {CLASP.get(clasp, clasp.lower())}." if clasp else ".")
    elif sizes:
        fit = "In sizes " + ", ".join(list(sizes["options"])[:-1]) + " and " + list(sizes["options"])[-1] + "."
    elif p.get("type") == "earrings":
        how = EAR.get(clasp, "with " + clasp[0].lower() + clasp[1:] if clasp else "")
        fit = ("Sold as a pair, " + how + "." if pair else "Worn singly, " + how + ".") if how else ("Sold as a pair." if pair else "")
        fit = fit.replace(", and ", " and ").replace(", with", " with")
    else:
        fit = ""

    last = ("The finished weight and the fit are confirmed with you before work begins." if not (carats or accent)
            else "The stones, the finished weight and the fit are confirmed with you before work begins.")

    p["blurb"] = f"{first} {blurb2}".strip()
    p["desc"] = " ".join(s for s in [first, desc2, gold, fit, last] if s)
    return p
