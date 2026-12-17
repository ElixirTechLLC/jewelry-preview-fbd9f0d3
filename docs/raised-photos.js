/* The raised photos on one page, each with a "Remove" tick (docs/raised-photos.html, internal, 2026-12-17).
   The first two photos of every ring come from the site's own photo list, so the page always shows what the product pages show. */
(function () {
  "use strict";
  var I = window.IMAGES, V = window.IMAGES_V || {}, base = (window.SITE && window.SITE.imageBase) || "";
  var here = /^(localhost|127\.0\.0\.1)$/.test(location.hostname); // opened through scripts/serve.mjs: ticks are kept in a file
  var KEEP = "/__keep/raised", STORE = "raised-check";
  var $ = function (id) { return document.getElementById(id); };
  var make = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var small = function (u) { return u.replace("assets/products/", "assets/products-sm/"); };
  var large = function (id, u) { return here || !base ? u : base + u.replace(/^assets\//, "") + (V[id] ? "?v=" + V[id] : ""); };

  var DEPTS = [["engagement", "Engagement rings"], ["rings", "Rings"], ["wedding", "Wedding bands"]];
  var place = function (p) { return DEPTS.findIndex(function (d) { return d[0] === p.cat; }); };
  var rings = window.CATALOG.filter(function (p) { return (p.type === "ring" || p.type === "band") && !p.hidden && place(p) > -1 && I[p.id] && I[p.id].Yellow.length > 1; })
    .sort(function (a, b) { return place(a) - place(b); }); // department by department, as on the page, so that "Next" goes to the ring beside it
  var gold = "Yellow", marks = {}, cards = {}, shown = [], at = -1;

  // ---- keeping the ticks -------------------------------------------------------------------------------------------------
  var say = function (t) { $("saved").textContent = t; };
  var helper = here;
  function localCopy() { try { localStorage.setItem(STORE, JSON.stringify(marks)); return true; } catch (e) { return false; } }
  var sending = null, again = false;
  function save() {
    var kept = localCopy();
    if (!helper) { say(kept ? "Kept in this browser" : "This browser keeps nothing: copy your list before you leave"); return; }
    if (sending) { again = true; return; }
    sending = fetch(KEEP, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ marks: marks }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); say("Saved"); })
      .catch(function () { helper = false; $("copy").hidden = false; say("Not saved on this Mac. Copy your list instead"); })
      .then(function () { sending = null; if (again) { again = false; save(); } });
  }
  function load() {
    var mine = {}; try { mine = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch (e) { /* nothing kept */ }
    if (!here) return Promise.resolve(mine);
    return fetch(KEEP).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { return d && d.marks ? d.marks : mine; })
      .catch(function () { helper = false; return mine; });
  }

  // ---- the grid ------------------------------------------------------------------------------------------------------------
  var isOut = function (id) { return !!(marks[id] && marks[id].remove); };
  function photos(p) { var l = I[p.id][gold] || I[p.id].Yellow; return l.length > 1 ? l : I[p.id].Yellow; }
  function build() {
    var list = $("list");
    DEPTS.forEach(function (d) {
      var these = rings.filter(function (p) { return p.cat === d[0]; }); if (!these.length) return;
      $("dept").add(new Option(d[1], d[0]));
      var s = make("section"); s.dataset.dept = d[0];
      var h = make("h2", "", d[1]); h.append(make("small", "", these.length + " rings")); s.append(h);
      var g = make("div", "grid"); s.append(g);
      these.forEach(function (p) {
        var c = make("div", "card"), b = make("button", "pic"), i = make("img"), n = make("span", "name", p.name), l = make("label", "rm"), x = make("input"), t = make("p", "said");
        b.type = "button"; b.setAttribute("aria-label", "Look at " + p.name + " in large"); b.onclick = function () { openBig(p.id); };
        i.loading = "lazy"; i.decoding = "async"; i.alt = ""; i.src = small(photos(p)[1]); b.append(i);
        x.type = "checkbox"; x.onchange = function () { mark(p.id, x.checked); }; l.append(x, " Remove");
        t.hidden = true; c.append(b, n, l, t); g.append(c);
        cards[p.id] = { p: p, card: c, img: i, box: x, said: t, label: l };
      });
      list.append(s);
    });
  }
  function paint(id) {
    var c = cards[id], out = isOut(id), note = (marks[id] && marks[id].note) || "";
    c.card.classList.toggle("out", out); c.box.checked = out; c.said.textContent = note; c.said.hidden = !note;
  }
  function tally() {
    var n = rings.filter(function (p) { return isOut(p.id); }).length;
    $("count").textContent = rings.length + " rings · " + (n ? n + " to remove" : "none to remove yet");
    return n;
  }
  function filter() {
    var q = $("q").value.trim().toLowerCase(), d = $("dept").value, only = $("only").checked; shown = [];
    rings.forEach(function (p) {
      var ok = (!d || p.cat === d) && (!q || (p.name + " " + p.sku).toLowerCase().indexOf(q) > -1) && (!only || isOut(p.id));
      cards[p.id].card.hidden = !ok; if (ok) shown.push(p.id);
    });
    document.querySelectorAll("#list section").forEach(function (s) { s.hidden = !s.querySelector(".card:not([hidden])"); });
    $("none").hidden = shown.length > 0;
  }
  function mark(id, remove) {
    if (remove) marks[id] = { remove: true, note: (marks[id] && marks[id].note) || "", photo: +photos(cards[id].p)[1].match(/(\d+)\.webp$/)[1], at: new Date().toISOString() };
    else delete marks[id];
    paint(id); tally(); save();
    if (at > -1 && shown[at] === id) fillBig();
  }
  function setGold(g) {
    gold = g;
    document.querySelectorAll("[data-golds] button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.textContent === g)); });
    rings.forEach(function (p) { cards[p.id].img.src = small(photos(p)[1]); });
    if (at > -1) fillBig();
  }

  // ---- one ring in large, beside its first photo -----------------------------------------------------------------------------
  function openBig(id) { at = shown.indexOf(id); if (at < 0) return; fillBig(); $("big").showModal(); }
  function fillBig() {
    var p = cards[shown[at]].p, f = photos(p);
    $("bigName").textContent = p.name; $("bigSku").textContent = p.sku + " · " + (at + 1) + " of " + shown.length;
    $("bigA").src = large(p.id, f[0]); $("bigA").alt = p.name + ", laid down"; $("bigB").src = large(p.id, f[1]); $("bigB").alt = p.name + ", raised";
    $("bigBox").checked = isOut(p.id); $("bigRm").classList.toggle("on", isOut(p.id));
    if (document.activeElement !== $("note")) $("note").value = (marks[p.id] && marks[p.id].note) || "";
    $("prev").disabled = at === 0; $("next").disabled = at === shown.length - 1;
    [at + 1, at + 2].forEach(function (k) { if (shown[k]) { var q = cards[shown[k]].p, g = photos(q); new Image().src = large(q.id, g[0]); new Image().src = large(q.id, g[1]); } });
  }
  function step(n) { if (shown[at + n]) { keepNote(); $("note").blur(); at += n; fillBig(); } }
  function keepNote() { // a note alone marks the ring as well: something is wrong with its photo
    if (at < 0) return; var id = shown[at], t = $("note").value.trim(), old = (marks[id] && marks[id].note) || "";
    if (t === old) return;
    if (!marks[id]) mark(id, true);
    marks[id].note = t; paint(id); tally(); save(); $("bigBox").checked = true; $("bigRm").classList.add("on");
  }

  function copyList() {
    var l = rings.filter(function (p) { return isOut(p.id); }), t = "Raised photos to remove (" + l.length + "):\n" + l.map(function (p) { var n = marks[p.id].note; return "- " + p.sku + " " + p.name + (n ? ": " + n : ""); }).join("\n");
    navigator.clipboard.writeText(t).then(function () { say("List copied. Paste it into the chat"); }, function () { window.prompt("Copy this list:", t); });
  }

  // ---- start ---------------------------------------------------------------------------------------------------------------
  document.querySelectorAll("[data-golds]").forEach(function (g) {
    ["Yellow", "White", "Rose"].forEach(function (n) { var b = make("button", "", n); b.type = "button"; b.setAttribute("aria-pressed", String(n === gold)); b.onclick = function () { setGold(n); }; g.append(b); });
  });
  build(); filter(); tally();
  $("q").oninput = filter; $("dept").onchange = filter; $("only").onchange = filter;
  $("copy").onclick = copyList; $("close").onclick = function () { $("big").close(); };
  $("prev").onclick = function () { step(-1); }; $("next").onclick = function () { step(1); };
  $("bigBox").onchange = function () { mark(shown[at], $("bigBox").checked); if (!$("bigBox").checked) $("note").value = ""; };
  $("note").onchange = keepNote;
  $("big").addEventListener("close", function () { keepNote(); var id = shown[at]; at = -1; filter(); if (id && !cards[id].card.hidden) { cards[id].card.scrollIntoView({ block: "nearest" }); cards[id].card.querySelector(".pic").focus({ preventScroll: true }); } });
  $("big").addEventListener("click", function (e) { if (e.target === $("big")) $("big").close(); });
  document.addEventListener("keydown", function (e) {
    if (at < 0 || e.target === $("note") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowRight") step(1); else if (e.key === "ArrowLeft") step(-1); else if (e.key === "r" || e.key === "R") mark(shown[at], !isOut(shown[at])); else return;
    e.preventDefault();
  });
  load().then(function (m) {
    marks = {}; Object.keys(m || {}).forEach(function (id) { if (cards[id] && m[id] && m[id].remove) marks[id] = m[id]; });
    Object.keys(marks).forEach(paint); tally(); if ($("only").checked) filter();
    $("copy").hidden = helper;
    var how = "Tick “Remove” under each ring whose raised photo looks wrong. Click a photo to see it large, next to the ring’s first photo; there the arrow keys go to the next ring and R ticks it. Removing covers all three golds. ";
    var end = helper ? "Your ticks are saved as you go. When you are finished, say so in the chat." : "When you are finished, press “Copy my list” and paste it into the chat.";
    $("how").textContent = how + end; $("end").textContent = "That was the last ring. " + end;
  });
})();
