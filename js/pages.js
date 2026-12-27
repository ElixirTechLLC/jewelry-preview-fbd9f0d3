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
            <div class="full"><dt>What happens next</dt><dd>A jeweler will contact you within one business day to confirm sizing and timing before work begins. Made-to-order pieces take two to four weeks. Each piece is weighed, inspected and insured before it ships, with a signature required on delivery.</dd></div>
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

  // On the normal multi-page site, run the one that belongs to this page.
  const own = ["financing", "custom", "visit", "order"];
  if (!window.PREVIEW && own.includes(JW.route.page)) JW.pages[JW.route.page]();
})();
