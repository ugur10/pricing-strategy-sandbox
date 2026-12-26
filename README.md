# Price simulator

Compare two monthly prices at constant traffic. Start with the current conversion rate, then adjust the expected rate to see how new monthly recurring revenue changes. Clear the expected rate to focus on the break-even threshold.

## Run

Use Go 1.24+, GNU Make 4 and curl. From this directory run `make build` and then `./price-simulator`. Open http://127.0.0.1:8080. Set `ADDR` to change the listen address.

The build downloads the pinned Datastar browser bundle, generates templ views, resolves Go modules and runs the tests. The binary embeds all browser assets. There is no database or Node.js build step.

## Check the model

At $20 with 5% conversion, 1,000 visitors add $1,000 in monthly recurring revenue. At $25, 4% conversion matches that amount. At 4.5%, the proposed plan adds $1,125.

Break-even conversion equals current conversion times current price divided by proposed price. Results assume a single plan and equal traffic. They exclude renewals, churn, acquisition costs and taxes. The expected conversion is a user estimate.

The original multi-tier Svelte sandbox is preserved on [archive/svelte](https://github.com/ugur10/pricing-strategy-sandbox/tree/archive/svelte).
