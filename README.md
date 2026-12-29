# Pricing Strategy Studio

Test a subscription price against the signups and conversion rate you need to keep new monthly revenue steady.

**[Open the calculator](https://ugur10.github.io/pricing-strategy-studio/)** · [Previous offline release](https://github.com/ugur10/pricing-strategy-studio/releases/download/offline-1.0.0/Pricing-Strategy-Studio.zip) · [Mobile view](docs/mobile.png) · [Automated checks](.github/workflows/price-simulator.yml)

Calculations run in your browser. For offline use, extract the ZIP and open `Pricing-Strategy-Studio.html`. Each version saves your work separately.

![Pricing worksheet showing the break-even conversion, signup target and new revenue at two prices](docs/pricing.png)

## Compare a price change

1. Enter monthly visitors, current price and current conversion. Set a proposed monthly price in USD.
2. Move the conversion slider or type an estimate. Clear expected conversion to see only the break-even rate.
3. Open **Compare nearby prices** to check the minimum signup count at different prices. Select one to update the forecast.
4. Save scenarios, compare them side by side in the table, and export the values to CSV.

At 1,000 monthly visitors, a $20 price and 5% conversion yield 50 signups and $1,000 in new monthly recurring revenue. At $25, 40 signups would preserve revenue. At an estimated 4.5% conversion, 45 signups would bring in $1,125.

### Assumptions

The calculation assumes one monthly plan and the same traffic at each price. It excludes existing subscribers, churn, costs and taxes. You supply the conversion estimate. Break-even equals current conversion times current price divided by proposed price. Required paid signups round up to a whole customer.

Drafts and comparisons stay in browser storage. Export them before clearing site data or moving the downloaded file.

## Build from source

Use Go 1.24+, GNU Make 4+ and curl. On macOS use `gmake` if needed.

```sh
git clone https://github.com/ugur10/pricing-strategy-studio.git
cd pricing-strategy-studio
make build
./price-simulator
```

Open [127.0.0.1:8080](http://127.0.0.1:8080). The local server supports ordinary form submission without JavaScript. Both editions use the same [Go model](model.go) and [views](view.templ). Tests cover [calculation boundaries](decision_test.go), [HTTP responses](model_test.go) and [the extracted offline file](offline_test.py).

[Sales Forecasting Studio](https://github.com/ugur10/sales-forecasting-studio) · [Archived Svelte version](https://github.com/ugur10/pricing-strategy-studio/tree/archive/svelte)

## Unit economics

The separate worksheet models a new cohort using constant price elasticity from the current baseline. Monthly discounts apply before estimating demand. Annual pricing replaces that discount and assumes a year of service. LTV uses a constant monthly churn rate without discounting future cash flows. CAC is a one-time cost per signup. Worksheet inputs are session-only. Run `node analysis.test.cjs` for boundary checks.
