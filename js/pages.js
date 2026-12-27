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

  // On the normal multi-page site, run the one that belongs to this page.
  const own = ["financing", "custom", "visit", "order", "order-status"];
  if (!window.PREVIEW && own.includes(JW.route.page)) JW.pages[JW.route.page]();
})();
