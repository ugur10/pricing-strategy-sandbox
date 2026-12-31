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
// Always include the full-price control and the active discount.
function discounts(d) {
  return [...new Set([0, ...[-10,-5,0,5,10].map(step => step ? Number((d+step).toFixed(10)) : d)])]
    .filter(n => n >= 0 && n <= 99).sort((a,b) => a-b);
}
if (typeof module !== "undefined") module.exports.discounts = discounts;

function heatmap(points, calc, discount, price, money) {
  const rates = discounts(discount);
  const cells = points.flatMap(q => rates.map(off => ({
    price:q.price, off, ...calc(q.price,off),
  })));
  for (const cell of cells) if (Math.abs(cell.contribution) < .005) cell.contribution = 0;
  const sizes = cells.map(c => Math.abs(c.contribution));
  const peak = Math.max(...sizes), low = Math.min(...sizes);
  const short = new Intl.NumberFormat("en-US", {style:"currency",currency:"USD",notation:"compact",maximumFractionDigits:1});
  const best = cells.reduce((a,b) => b.contribution > a.contribution ? b : a);
  const rate = n => Number(n.toFixed(4))+"%";
  const cell = q => {
    const shade = Math.round(12 + 85 * (Math.abs(q.contribution) - low) / (peak - low || 1));
    const level = !q.contribution ? 0 : shade < 56 ? Math.min(40, shade) : Math.max(76, shade);
    const caption = money(q.price)+" at "+rate(q.off)+" off · "+money(q.net)+" net · "+q.units.toFixed(1)+" signups · "+money(q.contribution)+" contribution";
    return '<button type="button" class="heat-cell '+(q.contribution<0?'loss':'')+'" data-off="'+q.off+'" data-point="'+q.price+'" aria-label="'+caption+'" aria-pressed="'+(q.price===price && q.off===discount)+'" style="--heat:'+level+'%;--text:'+(level>55?'white':'#140e12')+'">'+(Math.abs(q.contribution)<1?money(q.contribution):short.format(q.contribution))+'</button>';
  };
  return '<section class="heat"><h3>Price × discount</h3><p>Monthly cohort contribution before acquisition. Green earns, red loses. Darker cells show larger amounts in this sample. Select a cell to try both assumptions.</p>'+
    '<div class="heat-scroll" tabindex="0" aria-label="Price and discount experiments"><div class="heat-grid" style="--columns:'+rates.length+'"><b>List</b>'+
    rates.map(r=>'<b>'+rate(r)+'</b>').join('')+
    points.map((q,i)=>'<b>'+money(q.price)+'</b>'+cells.slice(i*rates.length,(i+1)*rates.length).map(cell).join('')).join('')+
    '</div></div><p class="heat-caption" aria-live="polite">'+(best.contribution>0?'Best tested combination · '+money(best.price)+' at '+rate(best.off)+' off earns '+money(best.contribution)+'.':'No tested combination earns a positive contribution.')+'</p></section>';
}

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
${heatmap(points, calc, d, p, money)}
<h3>Price sensitivity</h3><p>${best.contribution <= 0 ? "No tested price generates positive contribution. Review costs." : "Test " + money(best.price) + " first. It leads this sample on monthly contribution."}</p>
<small>List price and monthly contribution · choose a row to try it</small>
${points.map((q) => `<button type=button class=strip data-point="${q.price}">${money(q.price)}<span class="signed" aria-hidden="true"><span class="${q.contribution < 0 ? "negative" : "positive"}" style="width:${(50 * Math.abs(q.contribution)) / max}%"></span></span>${money(q.contribution)}</button>`).join("")}
<small>Demand scales with net price relative to current price, capped at traffic. Gross margin excludes other variable costs. LTV divides monthly contribution by churn. Payback assumes continuous billing. Worksheet assumptions reset on reload.</small>`;
  }
  root.oninput = draw;
  function describe(event) {
    const cell = event.target.closest(".heat-cell");
    if (cell) root.querySelector(".heat-caption").textContent = cell.getAttribute("aria-label");
  }
  root.addEventListener("focusin", describe);
  root.onpointerover = describe;
  root.onclick = (event) => {
    const b = event.target.closest("[data-point]");
    if (b) {
      const experiment = b.hasAttribute("data-off");
      if (experiment) root.querySelectorAll("input")[1].value = b.dataset.off;
      inputs.proposed.value = b.dataset.point;
      update();
      if (experiment) {
        const target = root.querySelector('.heat-cell[aria-pressed="true"]');
        if (!target) return;
        const scroller = root.querySelector('.heat-scroll');
        const labelWidth = scroller.querySelector("b").offsetWidth;
        const offset = target.getBoundingClientRect().left - scroller.getBoundingClientRect().left;
        scroller.scrollLeft += offset - (scroller.clientWidth + labelWidth - target.offsetWidth) / 2;
        target.focus({preventScroll:true});
      }
    }
  };
  return draw;
}

if (typeof module !== "undefined") module.exports.parse = parseTerm;

// The hyperbola changes fastest near zero. Space samples geometrically
// and include both reference prices exactly, retaining linear screen axes.
function samplePrices(lo, hi, current, proposal) {
  const prices = [lo, current, proposal, hi];
  for (let i = 1; i < 250; i++) {
    prices.push(lo * (hi / lo) ** (i / 250));
  }
  return prices.sort((a, b) => a - b);
}
if (typeof module !== "undefined") module.exports.samplePrices = samplePrices;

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

function conversionGap(expected, required) {
  const gap = expected - required;
  const size = Math.abs(gap);
  if (size < 1e-12) return "At break-even";
  const amount = size < 0.0001 ? "<0.0001" : String(+size.toFixed(4));
  return amount + (amount === "1" ? " point" : " points") +
    (gap > 0 ? " above" : " below") + " break-even";
}
if (typeof module !== "undefined") module.exports.conversionGap = conversionGap;

function revenueAt(price, rate, visitors) {
  if (
    !Number.isFinite(rate) ||
    rate < 0 ||
    rate > 100 ||
    !(price > 0 && price <= 1e6 && visitors > 0 && visitors <= 1e7)
  )
    return null;
  return (price * rate * visitors) / 100;
}
if (typeof module !== "undefined") module.exports.revenueAt = revenueAt;

let previousCurve;
function drawQuote(old, next) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const smooth = { duration: 380, easing: "cubic-bezier(.16,1,.3,1)" };
  const line = $(".breakLine");
  if (!old) {
    line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      ...smooth,
      duration: 750,
    });
    $("#curve").animate([{ opacity: 0.25 }, { opacity: 1 }], smooth);
  } else {
    for (const key of ["selected", "demand"]) {
      const dot = $(".surface ." + key);
      if (dot && old[key] && next[key]) {
        dot.animate([old[key], next[key]], smooth);
      }
    }
    if (old.gain !== next.gain) {
      $(".delta")?.animate(
        [
          { transform: "translateY(5px)", opacity: 0.33 },
          { transform: "none", opacity: 1 },
        ],
        smooth,
      );
    }
  }
}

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
  const assumed = parseTerm(inputs.expected.value, "rate");
  const traffic = parseTerm(inputs.visitors.value, "visitors");
  const forecast = revenueAt(proposal, assumed, traffic) !== null;
  const peak = Math.max(breakEven(base, rate, lo), forecast ? assumed : 0);
  const quantum = 10 ** Math.floor(Math.log10(peak || 1));
  const ceiling = Math.ceil((peak || 1) / quantum) * quantum;
  const ordinate = (r) => 8 + 142 * (1 - r / ceiling);
  const at = (x) => lo + ((hi - lo) * x) / 500;
  const y = (price) => ordinate(breakEven(base, rate, price));
  const x = (price) => (500 * (price - lo)) / (hi - lo);
  const line = samplePrices(lo, hi, base, proposal)
    .map((p) => [x(p), y(p)].join(","))
    .join(" ");
  const dollar = (p) =>
    "$" +
    Number(p.toFixed(2)).toLocaleString("en-US", { maximumFractionDigits: 2 });
  const label = (p) => dollar(p) + " at " + rateLabel(base, rate, p);
  const mid = (hi + lo) / 2;
  const fmt = (v) =>
    Number(v.toPrecision(4)).toLocaleString("en-US", {
      notation: v >= 10000 ? "compact" : "standard",
      maximumSignificantDigits: 4,
    });
  const demandY = ordinate(assumed);
  box.innerHTML = `<div class="curveCaption"><span>Break-even curve</span><b></b></div>
  <div class="graph">
    <div class="rates">${[1, 0.75, 0.5, 0.25, 0].map((k) => `<span>${fmt(k * ceiling)}%</span>`).join("")}</div>
    <div class="surface"><svg viewBox="0 0 500 158" preserveAspectRatio="none" role="img" aria-label="Required conversion by price, from ${dollar(lo)} to ${dollar(hi)}">
      <defs>
        <linearGradient id="orangeInk" x2="0" y2="1"><stop stop-color="#fd9f5e" stop-opacity=".65"/><stop offset="1" stop-color="#ed5b16" stop-opacity=".08"/></linearGradient>
        <pattern id="copper" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#ffad7a" stroke-width=".7" opacity=".48"/></pattern>
      </defs>
      <path d="M0 8H500M0 43.5H500M0 79H500M0 114.5H500M0 150H500" stroke="#fff" stroke-opacity=".18" stroke-dasharray="3 3"/>
      <polygon points="0,150 ${line} 500,150" fill="url(#orangeInk)"/>
      <polygon points="0,150 ${line} 500,150" fill="url(#copper)"/>
      <polyline class="breakLine" stroke="#ffac70" stroke-width="3" vector-effect="non-scaling-stroke" pathLength="1" stroke-dasharray="1" fill="none" points="${line}"/>
      <path d="M${x(proposal)} 8V150" stroke="#ffe9d7" stroke-dasharray="4 4"/>
      ${forecast ? `<path stroke="#99eacb" stroke-width="1.8" stroke-dasharray="6 5" d="M0 ${demandY}H500"/>` : ""}
    </svg>
    <div class="guideGap" hidden></div><i class="original"></i><i class="selected"></i>${forecast ? '<i class="demand"></i>' : ""}<i class="cursor" hidden></i></div>
    <div class="abscissa"><span>${dollar(lo)}</span><span>${dollar(mid)}</span><span>${dollar(hi)}</span></div>
  </div>
  <div class="key"><span>Current</span><span>Required</span>${forecast ? `<span>Expected ${assumed}%</span>` : ""}</div>
  <div class="readout"></div>`;
  const surface = box.querySelector(".surface");
  const dot = box.querySelector(".cursor");
  const caption = box.querySelector("b");
  const readout = box.querySelector(".readout");
  function mark(el, p, r = breakEven(base, rate, p)) {
    const point = {
      left: x(p) / 5 + "%",
      top: (ordinate(r) * 100) / 158 + "%",
    };
    Object.assign(el.style, point);
    return point;
  }
  mark(surface.querySelector(".original"), base);
  const selected = mark(surface.querySelector(".selected"), proposal);
  const demand = forecast
    ? mark(surface.querySelector(".demand"), proposal, assumed)
    : null;
  const frame = { selected, demand, gain: $(".delta")?.textContent };
  drawQuote(previousCurve, frame);
  previousCurve = frame;
  function quote(p, testing) {
    caption.textContent = label(p);
    const guide = surface.querySelector(".guideGap");
    const needed = breakEven(base,rate,p);
    guide.hidden = !forecast;
    if (forecast) {
      const y1 = ordinate(needed);
      const y2 = ordinate(assumed);
      const side = assumed < needed ? "down" : "up";
      guide.dataset.side = side;
      readout.dataset.side = side;
      Object.assign(guide.style,{
        left:x(p)/5+"%",top:Math.min(y1,y2)*100/158+"%",height:Math.abs(y1-y2)*100/158+"%"
      });
    }
    const revenue = revenueAt(p, assumed, traffic);
    readout.textContent = revenue === null
      ? "Select a price on the curve to test it."
      : conversionGap(assumed,needed) + (testing ? " · ~" + dollar(revenue) + "/month" : "");
  }
  quote(proposal, false);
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
    quote(p, true);
  };
  surface.onpointerleave = () => {
    dot.hidden = true;
    quote(proposal, false);
  };
  surface.onclick = (e) => {
    inputs.proposed.value = priceAt(e).toFixed(2);
    update();
  };
}
