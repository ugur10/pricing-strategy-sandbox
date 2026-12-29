# Pricing Strategy Studio

How far can conversion fall after a price increase? Test the trade-off between signups, revenue and profit.

**[Try a price →](https://ugur10.github.io/pricing-strategy-studio/)** · [Offline ZIP](https://github.com/ugur10/pricing-strategy-studio/releases/download/offline-1.1.0/Pricing-Strategy-Studio.zip) · [Mobile](docs/mobile.png)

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
