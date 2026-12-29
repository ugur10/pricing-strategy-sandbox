function parseTerm(raw, key) {
  const value = raw.trim();
  if (key === "visitors")
    return /^(?:[0-9]+|[1-9][0-9]{0,2}(?:,[0-9]{3})+)$/.test(value)
      ? Number(value.replaceAll(",", ""))
      : NaN;
  const pattern =
    key === "rate" ? /^[0-9]+([.,][0-9]{1,4})?$/ : /^[0-9]+([.,][0-9]{1,2})?$/;
  return pattern.test(value) ? Number(value.replace(",", ".")) : NaN;
}
// Constant elasticity with an optional traffic ceiling. Costs are per customer per month.
function economics(
  price,
  baseUnits,
  elasticity,
  discount,
  cost,
  variable,
  cac,
  churn,
  basePrice = price,
  traffic = Infinity,
) {
  const net = price * (1 - discount / 100);
  const units = Math.min(traffic, baseUnits * (net / basePrice) ** elasticity);
  const margin = net - cost - variable;
  return {
    units,
    net,
    gross: (net - cost) / net,
    margin,
    contribution: units * margin,
    ltv: churn ? (margin * 100) / churn : null,
    payback: margin > 0 ? cac / margin : null,
  };
}
if (typeof module !== "undefined") module.exports = economics;
function worksheet() {
  const root = $("#analysis");
  root.hidden = false;
  const assumptions = [
    ["Elasticity", -1.2, -5, 0],
    ["Discount %", 10, 0, 99],
    ["Service cost $", 4],
    ["Other variable $", 2],
    ["CAC $", 60],
    ["Monthly churn %", 4, 0, 100],
    ["Annual discount %", 20, 0, 99],
  ];
  root.innerHTML = `<h2>Unit economics</h2><p>Model one monthly cohort from current conversion. This sensitivity test uses constant elasticity independently of the conversion slider.</p><div class=gridlab>${assumptions.map(([l, v, min = 0, max = 1000000]) => `<label>${l}<input type=number min="${min}" max="${max}" step=any required value="${v}"></label>`).join("")}</div><div id=insights></div>`;
  const out = $("#insights"),
    money = (n) =>
      n.toLocaleString("en-US", { style: "currency", currency: "USD" }),
    pct = (n) => (100 * n).toFixed(1) + "%";
  function draw() {
    const fields = [...root.querySelectorAll("input")];
    const [e, d, c, v, a, h, y] = fields.map((x) => x.valueAsNumber);
    const [p, b, t, r] = ["proposed", "current", "visitors", "rate"].map((k) =>
      parseTerm(inputs[k].value, k),
    );
    if (
      fields.some((x) => !x.validity.valid) ||
      !(
        p > 0 &&
        p <= 1e6 &&
        b > 0 &&
        b <= 1e6 &&
        t > 0 &&
        t <= 1e7 &&
        r >= 0 &&
        r <= 100
      )
    ) {
      out.textContent =
        "Check prices, traffic, conversion and worksheet inputs.";
      return;
    }
    const calc = (price, off = d) =>
      economics(price, (t * r) / 100, e, off, c, v, a, h, b, t);
    const x = calc(p),
      full = calc(p, 0),
      delta = x.contribution - full.contribution;
    const annual = 12 * calc(p, y).margin - a;
    const monthly =
      x.margin * (h ? (100 * (1 - (1 - h / 100) ** 12)) / h : 12) - a;
    const points = [0.6, 0.8, 0.9, 1, 1.1, 1.2, 1.4]
      .map((k) => Math.round(p * k * 100) / 100)
      .filter((n, i, l) => n > 0 && n <= 1e6 && l.indexOf(n) === i)
      .map((price) => ({ price, ...calc(price) }));
    const best = points.reduce((a, b) =>
      a.contribution > b.contribution ? a : b,
    );
    const max = Math.max(1, ...points.map((q) => Math.abs(q.contribution)));
    out.innerHTML = `<div class=gridlab>${[
      ["Net monthly price", money(x.net)],
      ["Gross margin", pct(x.gross)],
      ["Contribution / user", money(x.margin)],
      ["Contribution margin", pct(x.margin / x.net)],
      ["Contribution LTV", x.ltv === null ? "Unbounded horizon" : money(x.ltv)],
      ["LTV / CAC", a && x.ltv !== null ? (x.ltv / a).toFixed(2) + "×" : "—"],
      ["CAC payback", x.payback === null ? "—" : x.payback.toFixed(1) + " mo"],
    ]
      .map(([l, n]) => `<div class=metric><small>${l}</small>${n}</div>`)
      .join("")}</div>
<p class=advice>${delta < 0 ? "Keep the list price. The discount costs" : "The discount adds"} ${money(Math.abs(delta))} in monthly cohort contribution before acquisition, with ${x.units.toFixed(1)} estimated signups. ${x.ltv !== null && x.ltv < a ? "Lifetime contribution falls short of acquisition cost. Revisit CAC before scaling." : ""}</p>
<h3>First year per customer · after CAC</h3><p>Monthly ${money(monthly)} versus annual ${money(annual)}. ${annual > monthly ? "Annual" : "Monthly"} leads by ${money(Math.abs(annual - monthly))}. Annual replaces the monthly discount and assumes a full year of service. Monthly includes churn after each billing.</p>
<h3>Price sensitivity</h3><p>${best.contribution <= 0 ? "No tested price generates positive contribution. Review costs." : "Test " + money(best.price) + " first. It leads this sample on monthly contribution."}</p>
<small>List price / absolute contribution / signed total · select a row to test</small>
${points.map((q) => `<button type=button class=strip data-point="${q.price}">${money(q.price)}<progress value="${Math.abs(q.contribution)}" max="${max}"></progress>${money(q.contribution)}</button>`).join("")}
<small>Demand scales with net price relative to current price, capped at traffic. Gross margin excludes other variable costs. LTV divides monthly contribution by churn. Payback assumes continuous billing. Worksheet assumptions reset on reload.</small>`;
  }
  root.oninput = draw;
  root.onclick = (event) => {
    const b = event.target.closest("[data-point]");
    if (b) {
      inputs.proposed.value = b.dataset.point;
      update();
    }
  };
  return draw;
}

if (typeof module !== "undefined") module.exports.parse = parseTerm;

function breakEven(current, rate, price) {
  return current > 0 &&
    current <= 1e6 &&
    rate >= 0 &&
    rate <= 100 &&
    price > 0 &&
    price <= 1e6
    ? (current * rate) / price
    : null;
}
if (typeof module !== "undefined") module.exports.breakEven = breakEven;

// Use the same fixed-point units as the Go result. Products fit in 10^14.
function rateLabel(current, rate, price) {
  const numerator = Math.round(current * 100) * Math.round(rate * 10000);
  const divisor = Math.round(price * 100);
  if (numerator > divisor * 1000000) return "Over 100%";
  if (numerator > 0 && numerator < divisor) return "<0.0001%";
  const scaled = Math.floor((2 * numerator + divisor) / (2 * divisor));
  return scaled / 10000 + "%";
}
if (typeof module !== "undefined") module.exports.rateLabel = rateLabel;

// A guide to the continuous rate, independent of the rounded signup count.
function drawCurve() {
  const box = document.querySelector("#curve");
  if (!box) return;
  const [base, rate, proposal] = ["current", "rate", "proposed"].map((k) =>
    parseTerm(inputs[k].value, k),
  );
  if (breakEven(base, rate, proposal) === null) return;
  const lo = Math.max(
    0.01,
    Math.floor(Math.min(base * 0.5, proposal * 0.9) * 100) / 100,
  );
  const hi = Math.min(
    1e6,
    Math.ceil(Math.max(base * 2, proposal * 1.1) * 100) / 100,
  );
  const ceiling = breakEven(base, rate, lo) || 1;
  const at = (x) => lo + ((hi - lo) * x) / 500;
  const y = (price) => 107 - (94 * breakEven(base, rate, price)) / ceiling;
  const x = (price) => (500 * (price - lo)) / (hi - lo);
  const line = Array.from({ length: 251 }, (_, i) =>
    [i * 2, y(at(i * 2))].join(","),
  ).join(" ");
  const dollar = (p) =>
    "$" +
    Number(p.toFixed(2)).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const label = (p) => dollar(p) + " at " + rateLabel(base, rate, p);
  box.innerHTML = `<div class="curveCaption"><span>Break-even curve</span><b></b></div>
    <div class="surface"><svg viewBox="0 0 500 116" preserveAspectRatio="none" role="img" aria-label="Required conversion by price, from ${dollar(lo)} to ${dollar(hi)}">
      <defs><linearGradient id="ink" x2="0" y2="1"><stop stop-color="#a6350c" stop-opacity=".44"/><stop offset="1" stop-color="#f47825" stop-opacity=".04"/></linearGradient></defs>
      <path d="M0 13H500M0 44H500M0 76H500M0 107H500" stroke="#5e290a" stroke-opacity=".25" stroke-dasharray="3 4"/>
      <polygon fill="url(#ink)" points="0,107 ${line} 500,107"/>
      <polyline stroke="#40201c" stroke-width="3" fill="none" points="${line}"/>
      <path d="M${x(proposal)} 6V107" stroke="#45231f" stroke-dasharray="4 3"/>
    </svg><i class="original" title="Current price"></i><i class="selected"></i><i class="cursor" hidden></i></div>
    <div class="curveCaption"><span>${dollar(lo)}</span><span>○ Current　● Proposed</span><span>${dollar(hi)}</span></div>`;
  const surface = box.querySelector(".surface");
  const dot = box.querySelector(".cursor");
  const caption = box.querySelector("b");
  function mark(el, p) {
    el.style.left = x(p) / 5 + "%";
    el.style.top = (y(p) * 100) / 116 + "%";
    el.title = label(p);
  }
  mark(box.querySelector(".original"), base);
  mark(box.querySelector(".selected"), proposal);
  caption.textContent = label(proposal);
  function priceAt(event) {
    const rect = surface.getBoundingClientRect();
    const t = Math.min(
      1,
      Math.max(0, (Math.floor(event.clientX) - rect.left) / rect.width),
    );
    return Math.round(at(500 * t) * 100) / 100;
  }
  surface.onpointermove = (e) => {
    const p = priceAt(e);
    dot.hidden = false;
    mark(dot, p);
    caption.textContent = label(p);
  };
  surface.onpointerleave = () => {
    dot.hidden = true;
    caption.textContent = label(proposal);
  };
  surface.onclick = (e) => {
    inputs.proposed.value = priceAt(e).toFixed(2);
    update();
  };
}
