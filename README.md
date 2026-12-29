# Pricing Strategy Studio

Raise the price or protect conversion? Pick a point on the break-even curve and see what changes.

**[Try a price →](https://ugur10.github.io/pricing-strategy-studio/)** · [Offline ZIP](https://github.com/ugur10/pricing-strategy-studio/releases/download/offline-1.3.0/Pricing-Strategy-Studio.zip) · [Mobile](docs/mobile.png) · [Full worksheet](docs/pricing.png)

[![Pricing worksheet showing the conversion rate needed to break even](docs/overview.png)](https://ugur10.github.io/pricing-strategy-studio/)

At **$20** and **5%** conversion, raising the price to **$25** lets conversion fall to **4%** while keeping new monthly revenue steady.

Use **Unit economics** to test discounts, costs and churn. These assumptions reset on reload.

<details>
<summary>Run locally</summary>

Use Go 1.24+, GNU Make 4+ and curl.

```sh
make build
./price-simulator
```

Open [localhost](http://127.0.0.1:8080). Run `make test` and `node analysis.test.cjs` to check the models.

For offline use, extract the ZIP and open the HTML file. The hosted and offline editions store data separately.

</details>
