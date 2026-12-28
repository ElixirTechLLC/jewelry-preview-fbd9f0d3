/* Behaviour for the Financing, Custom Design and Visit pages. */
(function () {
  const JW = window.JW;
  const { $, $$, money, monthly, esc, getProduct } = JW;
  const S = window.SITE;

  JW.pages.financing = function () {
    if (!JW.financingOn) { location.replace("./"); return; } // no financing yet (config financing.offered)
    const F = S.financing;
    const sample = 5000;
    $("#planPrice").textContent = money(sample);
    $("#plans").innerHTML = F.plans
      .map((p) => `<div class="plan"><b>${p.months}</b><span>months</span><p>${esc(p.note)}</p><div class="est">about ${money(Math.ceil(monthly(sample, p.months)))}/mo*</div></div>`)
      .join("");

    let term = F.exampleTermMonths;
    const amount = $("#estAmount");
    $("#estTerms").innerHTML = F.plans.map((p) => `<button class="pill" data-m="${p.months}">${esc(p.label)}</button>`).join("");
    function update() {
      $("#estAmountLabel").textContent = money(+amount.value);
      $("#estMonthly").textContent = money(Math.ceil(monthly(+amount.value, term)));
      $$("#estTerms .pill").forEach((b) => b.classList.toggle("is-active", +b.dataset.m === term));
    }
    amount.addEventListener("input", update);
    $("#estTerms").addEventListener("click", (e) => {
      const b = e.target.closest(".pill");
      if (b) { term = +b.dataset.m; update(); }
    });
    update();
  };

  JW.pages.custom = function () {
    const piece = getProduct(JW.route.params.get("piece"));
    if (piece) {
      $("#cRef").value = `${piece.name} (${piece.sku})`;
      $("#cIdea").placeholder = `What would you like to change about ${piece.name}?`;
    }
    $("#customForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (window.PREVIEW) {
        // The shared preview cannot open an email app, so say what the live site will do.
        $("#customNote").textContent = `Preview only: on the live site this opens an email to ${S.contact.email} with these answers filled in.`;
        return;
      }
      const v = (id) => $("#" + id).value.trim();
      const body = [
        `Name: ${v("cName")}`, `Phone: ${v("cPhone")}`, `Piece: ${v("cType")}`, `Budget: ${v("cBudget")}`, `Gold: ${v("cMetal")}`,
        v("cRef") ? `Based on: ${v("cRef")}` : "", ...(JW.financingOn ? [`Interested in financing: ${$("#cFin").checked ? "Yes" : "No"}`] : []), "", v("cIdea"),
      ].filter((l, i) => l !== "" || i > 5).join("\n");
      location.href = `mailto:${S.contact.email}?subject=${encodeURIComponent("Custom design request — " + v("cType"))}&body=${encodeURIComponent(body)}`;
    });
  };

  JW.pages.visit = function () {
    const f = $("#apptForm");
    if (f) f.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = (id) => ($("#" + id).value || "").trim();
      const body = [`Name: ${v("ap_first")} ${v("ap_last")}`, `Email: ${v("ap_email")}`, `Phone: ${v("ap_phone")}`, `Appointment: ${v("ap_type")}`, `Preferred: ${v("ap_date")} ${v("ap_time")}`, "", v("ap_msg")].join("\n");
      location.href = `mailto:${S.contact.email}?subject=${encodeURIComponent("Appointment request: " + v("ap_type"))}&body=${encodeURIComponent(body)}`;
    });
  };

  /* Order confirmation (2026-12-11): Stripe sends the customer back here with ?session=; the payments API returns the paid
     order's summary (and records it), and the bag is emptied. Nothing about the card is ever on this site. */
  JW.pages.order = async function () {
    const box = $("#orderBox");
    const sid = JW.route.params.get("session");
    const fail = (msg) => { box.innerHTML = `<div class="order-card"><div class="order-head"><p class="order-eyebrow">Order</p><h1>We could not read your order</h1><p class="order-fail">${esc(msg)}</p></div><p class="order-actions"><a class="btn btn--gold" href="shop?cat=all">Continue shopping</a></p></div>`; };
    if (!sid || !JW.paymentsApi) return fail("No order was found. If you were charged, call us and we will put it right.");
    try {
      const r = await fetch(`${JW.paymentsApi}/api/checkout?session=${encodeURIComponent(sid)}`, { cache: "no-store" });
      const o = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(o.error || "The order could not be read.");
      if (o.paymentStatus !== "paid" && o.paymentStatus !== "no_payment_required") return fail("The payment has not gone through yet. Nothing has been charged; your bag is still here.");
      JW.Bag.clear();
      try { history.replaceState(null, "", "order"); } catch (e) { /* ignore */ } // the order's id stays out of history, bookmarks and screenshots
      const amt = (n) => (Number.isInteger(Math.round(n * 100) / 100) ? money(n) : "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })); // cents only when tax makes them (money() rounds to whole dollars)
      // Each line's photo: the order SKU is the catalog SKU plus the chosen options (TEST-001-14K-NO-STD → TEST-001).
      const thumb = (sku) => {
        const p = sku && (window.CATALOG || []).filter((c) => c.sku && (sku === c.sku || sku.startsWith(c.sku + "-"))).sort((a, b) => b.sku.length - a.sku.length)[0]; // the longest match: ER-001-PS is the pear version of ER-001
        const img = p && JW.imagesFor(p.id)[0];
        return img ? `<img class="order-thumb" src="${JW.small(img)}" alt="">` : `<span class="order-thumb order-thumb--none"></span>`;
      };
      const rows = (o.items || []).map((i) => `<div class="order-line"><span>${thumb(i.sku)}<span>${esc(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ""}${i.sku ? `<small>Item ${esc(i.sku)}</small>` : ""}</span></span><b>${amt(i.amount)}</b></div>`).join("");
      const first = (o.name || "").trim().split(/\s+/)[0];
      box.innerHTML = `
        <div class="order-card">
          <div class="order-head">
            <span class="order-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
            <p class="order-eyebrow">Order confirmed</p>
            <h1>Thank you${first ? `, ${esc(first)}` : ""}</h1>
            <p class="order-lede">Your payment has been received. A jeweler will be in touch within one business day to confirm the piece before work begins.</p>
            <p class="order-no">Order ${esc(o.number)}${o.livemode ? "" : " <small>(test payment)</small>"}</p>
          </div>
          <div class="order-lines">${rows}
            ${o.delivery ? `<div class="order-line order-line--sub"><span>${esc(o.deliveryName || "Hand delivery")}</span><b>${amt(o.delivery)}</b></div>` : ""}
            ${o.tax ? `<div class="order-line order-line--sub"><span>Sales tax</span><b>${amt(o.tax)}</b></div>` : ""}
            <div class="order-line order-line--total"><span>Paid</span><b>${amt(o.total)}</b></div>
          </div>
          <dl class="order-dl order-dl--grid">
            ${o.email ? `<div><dt>Receipt</dt><dd>Your receipt from Stripe goes to ${esc(o.email)}.</dd></div>` : ""}
            ${o.shipTo ? `<div><dt>Deliver to</dt><dd>${esc(o.shipTo)}</dd></div>` : ""}
            <div class="full"><dt>What happens next</dt><dd>A jeweler will contact you within one business day to confirm sizing and timing before work begins. Made-to-order pieces take two to four weeks. Each piece is weighed, inspected and insured before it ships, with a signature required on delivery. You can follow the order on the <a href="order-status">order status page</a> with your order number and email.</dd></div>
            <div class="full"><dt>Questions</dt><dd>Call <a data-tel href="#"><span data-phone></span></a> or write to <a data-mailto href="#"><span data-email></span></a> and quote the order number.</dd></div>
          </dl>
          <p class="order-actions"><a class="btn btn--gold" href="shop?cat=all">Continue shopping</a></p>
          <p class="order-foot">Your details are used only to make and deliver your piece. <a href="privacy-policy">Privacy policy</a></p>
        </div>`;
      JW.fillTokens(box);
    } catch (e) {
      const msg = e instanceof TypeError ? "The order service could not be reached." : e.message;
      fail(`${msg} If you were charged, call us with the time of the payment and we will put it right.`);
    }
  };

  /* Order status (2026-12-27): the customer gives the order number and the email used at checkout; the payments API answers
     with the stage the piece is at and the pieces ordered, nothing more (no address, phone or card details). */
  JW.pages["order-status"] = function () {
    const form = $("#statusForm"), box = $("#statusBox");
    if (!form || !box) return;
    const q = JW.route.params;
    if (q.get("order")) $("#stNumber").value = q.get("order").toUpperCase();
    const fmtDate = (s) => { const d = new Date(s); return isNaN(d) ? "" : d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); };
    const help = `Call <a data-tel href="#"><span data-phone></span></a> or write to <a data-mailto href="#"><span data-email></span></a> with your order number and we will tell you where it is.`;
    function render(o) {
      const steps = (o.stages || []).map((s) => `<li class="${s.done ? "done" : ""}${s.current ? " current" : ""}"><b>${esc(s.label)}</b>${s.current ? `<span>${esc(o.note || s.text || "")}</span>` : ""}</li>`).join("");
      const items = (o.items || []).map((i) => `<li>${esc(i.name)}${i.qty > 1 ? ` × ${i.qty}` : ""}</li>`).join("");
      const t = o.tracking;
      box.innerHTML = `<div class="status-card">
        <p class="order-eyebrow">Order ${esc(o.number)}${o.livemode === false ? " <small>(test payment)</small>" : ""}</p>
        <h2>${esc(o.stageLabel)}</h2>
        <ol class="track" aria-label="Progress">${steps}</ol>
        ${t && t.number ? `<p><b>Tracking</b> ${esc(t.carrier || "")} ${t.url ? `<a class="text-link" href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.number)}<span class="sr-only"> (opens in a new tab)</span></a>` : esc(t.number)}</p>` : ""}
        <dl class="order-dl order-dl--grid">
          <div><dt>Pieces</dt><dd><ul class="plain">${items}</ul></dd></div>
          <div><dt>Ordered</dt><dd>${esc(fmtDate(o.created))}${o.updated ? `<br><small>Last update ${esc(fmtDate(o.updated))}</small>` : ""}</dd></div>
          ${o.deliveryName ? `<div class="full"><dt>Delivery</dt><dd>${esc(o.deliveryName)}${o.deliverTo ? ` · ${esc(o.deliverTo)}` : ""}</dd></div>` : ""}
          <div class="full"><dt>Questions</dt><dd>${help} If the stage has not moved in 14 days, please do.</dd></div>
        </dl>
      </div>`;
      JW.fillTokens(box);
    }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const number = $("#stNumber").value.trim().toUpperCase(), email = $("#stEmail").value.trim();
      if (!/^[A-Z0-9]{6,12}$/.test(number)) { box.innerHTML = `<p class="status-fail">The order number is the 8 characters shown on your confirmation email, like 7K2M9QX4.</p>`; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { box.innerHTML = `<p class="status-fail">Please enter the email address you used at checkout.</p>`; return; }
      if (!JW.paymentsApi) { box.innerHTML = `<p class="status-fail">The order service is not available here. ${help}</p>`; JW.fillTokens(box); return; }
      box.innerHTML = `<p class="muted" style="text-align:center">Looking up your order…</p>`;
      try {
        const r = await fetch(`${JW.paymentsApi}/api/order-status?number=${encodeURIComponent(number)}&email=${encodeURIComponent(email)}`, { cache: "no-store" });
        const o = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(o.error || "The order could not be found.");
        render(o);
      } catch (err) {
        const msg = err instanceof TypeError ? "The order service could not be reached." : err.message;
        box.innerHTML = `<p class="status-fail">${esc(msg)} ${help}</p>`;
        JW.fillTokens(box);
      }
    });
  };


  /* Find your ring size (2026-12-28, the user): an on-screen sizer set against a bank card or a US quarter, a millimetre
     converter for the paper-strip method, and the size chart. US sizes; the inside diameters are the standard table
     (whole sizes 0.8128 mm apart; size 7 is 17.32 mm). The printable sizer is assets/wolfs-ring-sizer.pdf (scripts/make-ring-sizer.py). */
  JW.pages["ring-size"] = function () {
    const SIZES = [[4, 14.88], [4.5, 15.29], [5, 15.70], [5.5, 16.10], [6, 16.51], [6.5, 16.92], [7, 17.32], [7.5, 17.73], [8, 18.14], [8.5, 18.54], [9, 18.95], [9.5, 19.35], [10, 19.76], [10.5, 20.17], [11, 20.57], [11.5, 20.98], [12, 21.39], [12.5, 21.79], [13, 22.20]];
    const UK = ["H", "I", "J\u00bd", "K\u00bd", "L\u00bd", "M\u00bd", "N\u00bd", "O\u00bd", "P\u00bd", "Q\u00bd", "R\u00bd", "S\u00bd", "T\u00bd", "U\u00bd", "V\u00bd", "W\u00bd", "X\u00bd", "Y\u00bd", "Z\u00bd"];
    const name = (n) => Number.isInteger(n) ? String(n) : `${Math.floor(n)}\u00bd`;
    const around = (d) => Math.PI * d;
    const C = SIZES.map((s) => around(s[1]));

    // The chart
    const chart = $("#sizeChart");
    if (chart) chart.innerHTML = SIZES.map(([n, d], i) => `<tr><td><b>${name(n)}</b></td><td>${d.toFixed(2)} mm</td><td>${C[i].toFixed(1)} mm</td><td>${UK[i]}</td><td>${Math.round(C[i])}</td></tr>`).join("");

    // The on-screen sizer: a CSS pixel is not a fixed length, so the visitor sets the scale against something of known size
    const target = $("#sizerTarget"), scale = $("#sizerScale"), ring = $("#sizerRing"), out = $("#sizerSize"), mmOut = $("#sizerMm");
    if (target && scale && ring) {
      const KEY = "jw_px_per_mm";
      const OBJECTS = { card: { w: 85.6, h: 53.98, r: 3.18, label: "85.6 \u00d7 54 mm" }, quarter: { w: 24.26, h: 24.26, r: 12.13, label: "24.3 mm" } };
      let object = "card";
      let pxPerMm = parseFloat(localStorage.getItem(KEY)) || (matchMedia("(pointer: coarse)").matches ? 6.3 : 4.2); // a phone draws a CSS pixel smaller than a desktop screen does
      let i = 6; // size 7
      const paint = () => {
        const o = OBJECTS[object], upright = object === "card" && innerWidth < 640; // a card stands on end on a phone, where it would not fit across
        target.style.width = `${((upright ? o.h : o.w) * pxPerMm).toFixed(1)}px`;
        target.style.height = `${((upright ? o.w : o.h) * pxPerMm).toFixed(1)}px`;
        target.style.borderRadius = object === "quarter" ? "50%" : `${(o.r * pxPerMm).toFixed(1)}px`;
        $("#sizerTargetLabel").textContent = o.label;
        const d = SIZES[i][1] * pxPerMm;
        ring.style.width = ring.style.height = `${d.toFixed(1)}px`;
        out.textContent = name(SIZES[i][0]);
        mmOut.textContent = `${SIZES[i][1].toFixed(1)} mm across the inside`;
        scale.value = pxPerMm;
        $("#sizerDown").disabled = i === 0;
        $("#sizerUp").disabled = i === SIZES.length - 1;
      };
      scale.addEventListener("input", () => { pxPerMm = parseFloat(scale.value); try { localStorage.setItem(KEY, String(pxPerMm)); } catch (e) { /* private mode */ } paint(); });
      $$(".sizer-targets .tile").forEach((b) => b.addEventListener("click", () => {
        object = b.dataset.target;
        $$(".sizer-targets .tile").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", String(x === b)); });
        paint();
      }));
      $("#sizerDown").addEventListener("click", () => { if (i > 0) { i--; paint(); } });
      $("#sizerUp").addEventListener("click", () => { if (i < SIZES.length - 1) { i++; paint(); } });
      window.addEventListener("resize", paint);
      paint();
    }

    // The paper strip: millimetres around the finger to the nearest size, the larger of two
    const input = $("#mmInput"), result = $("#mmResult");
    if (input && result) {
      input.addEventListener("input", () => {
        const v = parseFloat(input.value.replace(",", "."));
        if (!(v > 0)) { result.textContent = "The size appears here."; return; }
        const last = C.length - 1;
        if (v < C[0] - 2.6 || v > C[last] + 2.6) { result.textContent = `${v} mm is outside the sizes we make, 4 to 13. Write to us and we will help.`; return; }
        let k = C.findIndex((c) => c >= v); if (k < 0) k = last;
        const near = Math.abs(C[k] - v) < 0.45 ? k : k > 0 && Math.abs(C[k - 1] - v) < 0.45 ? k - 1 : -1;
        if (near >= 0) result.textContent = `${v} mm is size ${name(SIZES[near][0])} (${C[near].toFixed(1)} mm around).`;
        else if (v > C[last]) result.textContent = `${v} mm is a little over size 13, the largest we make. Size 13 will be snug; write to us before you order.`;
        else if (k === 0) result.textContent = `${v} mm is just under size 4, the smallest we make: choose 4.`;
        else result.textContent = `${v} mm sits between ${name(SIZES[k - 1][0])} and ${name(SIZES[k][0])}: choose ${name(SIZES[k][0])}, the larger.`;
      });
    }
  };

  // On the normal multi-page site, run the one that belongs to this page.
  const own = ["financing", "custom", "visit", "order", "order-status", "ring-size"];
  if (!window.PREVIEW && own.includes(JW.route.page)) JW.pages[JW.route.page]();
})();
