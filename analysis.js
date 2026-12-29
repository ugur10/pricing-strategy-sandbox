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
