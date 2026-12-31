# <img src="docs/mark.svg" width="34" height="34" align="center" alt="">  Pricing Strategy Studio

See how many signups you can lose after a price increase and still match today’s revenue.

**[Try a price →](https://ugur10.github.io/pricing-strategy-studio/)** · [Offline ZIP](https://github.com/ugur10/pricing-strategy-studio/releases/download/offline-1.6.0/Pricing-Strategy-Studio.zip)

[![Dragging expected conversion below and above the 4% break-even point updates projected monthly revenue](docs/demo.gif)](https://ugur10.github.io/pricing-strategy-studio/)

<details>
<summary>Usage and local setup</summary>

Drag **Expected conversion** to 4%. At $25, 40 signups bring in as much as 50 at $20. Choose a price and discount together in the contribution heatmap under **Unit economics**. Those assumptions reset on reload.

[Worksheet](docs/pricing.png) · [Mobile](docs/mobile.png)

Use Go 1.24+, GNU Make 4+ and curl.

```sh
make build
./price-simulator
```

Open [localhost](http://127.0.0.1:8080). Run `make test` and `node analysis.test.cjs` to check the models.

For offline use, extract the ZIP and open the HTML file. The hosted and offline editions store data separately.

</details>

[MIT License](LICENSE) · [Font notices](type.css)
