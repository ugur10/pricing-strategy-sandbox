# Pricing Strategy Studio

If you raise the monthly price from **$20** to **$25**, how much conversion can you lose?

**[Try a price →](https://ugur10.github.io/pricing-strategy-studio/)** · [Offline ZIP](https://github.com/ugur10/pricing-strategy-studio/releases/download/offline-1.4.0/Pricing-Strategy-Studio.zip) · [Full worksheet](docs/pricing.png) · [Mobile](docs/mobile.png)

[![Dragging expected conversion below and above the 4% break-even point updates projected monthly revenue](docs/demo.gif)](https://ugur10.github.io/pricing-strategy-studio/)

Drag **Expected conversion** across the 4% mark. At that point, 40 signups at the new price bring in as much as 50 at the old one. Test discounts, costs and churn in **Unit economics**. Those assumptions reset on reload.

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
