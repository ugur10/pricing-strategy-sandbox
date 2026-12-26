# Pricing Strategy Studio

[![Build and browser tests](https://github.com/ugur10/pricing-strategy-sandbox/actions/workflows/price-simulator.yml/badge.svg?branch=main)](https://github.com/ugur10/pricing-strategy-sandbox/actions/workflows/price-simulator.yml)

**If you raise the monthly price from $20 to $25, how many signups can you afford to lose?**

At 1,000 visitors a month and a 5% conversion rate, 50 new subscribers bring in $1,000 in new monthly recurring revenue. At $25, you need 40 signups to match it. That gives you room to lose **10 signups**, or **one percentage point of conversion**.

| Scenario | Monthly price | Conversion | New subscribers | New MRR |
| --- | ---: | ---: | ---: | ---: |
| Current | $20 | 5% | 50 | $1,000 |
| Break-even | $25 | 4% | 40 | $1,000 |
| Proposed | $25 | 4.5% | 45 | **$1,125** |

## Quick start

Install [Go 1.24+](https://go.dev/dl/), GNU Make 4+ and curl. On macOS, use `gmake` if the system Make is older than version 4.

```sh
git clone https://github.com/ugur10/pricing-strategy-sandbox.git pricing-strategy-studio
cd pricing-strategy-studio
make build
./price-simulator
```

Open **[Pricing Strategy Studio](http://127.0.0.1:8080)**. The executable embeds the browser assets. Set `ADDR` to change the listen address.

## Test a price change

1. Enter your current price and conversion rate.
2. Change the proposed price to see the conversion rate needed to hold new MRR steady.
3. Enter an estimated conversion rate and monthly visitor count to compare revenue. Clear the estimate to focus on break-even alone.

The calculation divides current price by proposed price and multiplies by current conversion. A result above 100% means the proposed price cannot match revenue at the same traffic level.

This model covers one monthly plan and new subscriptions. You supply the expected conversion rate. Churn, renewals, costs and taxes are outside the calculation.

## Engineering

[Go model](model.go) · [Chi server](main.go) · [templ and Datastar UI](view.templ) · [Tests](model_test.go) · [Cloud checks](.github/workflows/price-simulator.yml)

Run `make test` for model and HTTP tests. GitHub Actions also checks desktop and mobile layouts, live updates and form submission with JavaScript disabled.

## Related projects

- [Sales Forecasting Studio](https://github.com/ugur10/monte-carlo-simulator) estimates the odds of reaching a sales target across a pipeline of deals.
- [Archived Svelte version](https://github.com/ugur10/pricing-strategy-sandbox/tree/archive/svelte) contains the earlier multi-tier pricing model.
