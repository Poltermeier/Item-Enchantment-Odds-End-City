# End City Loot Odds

End City Loot Odds calculates the chance of finding equipment in vanilla Minecraft Java Edition End Cities and End Ships. It supports four version ranges from **1.11.1** through **26.3**. Copper Horse Armor contributes to the loot pool starting with **1.21.9**. The item picker lists enchanted equipment, including Diamond Spears starting with **1.21.11**.

- **Exact Match** requires exactly the selected enchantments and levels.
- **At Least** allows extra enchantments and still requires the selected levels to match exactly.
- The item and level menus reflect the loot table, the enchantments already selected, and the levels at which their candidates can coexist. An exact match can still have zero probability if the algorithm must continue selecting enchantments.
- Results show percentages, reciprocal odds, and a breakdown of the original and modified levels. Use **Copy link** to share a configuration.

The application runs entirely in the browser with bundled data and a cancellable Web Worker. It uses no API key or backend. An independent Minecraft community project, unaffiliated with Mojang or Microsoft. Item artwork © Mojang and Microsoft.

![Calculator showing the odds and level breakdown for a diamond sword](docs/calculator.png)

[Open the live calculator on GitHub Pages](https://poltermeier.github.io/Item-Enchantment-Odds-End-City/)

## Run locally

Requires Node.js 22+ (CI uses 24). The application itself has no runtime dependencies.

```sh
npm run build
npm start
```

Open [localhost:3000](http://localhost:3000/). Build again after editing the source. To emulate the Pages path, run `npm start -- 3000 /Item-Enchantment-Odds-End-City/` and open that path.

## Development and verification

```sh
npm ci
npm run validate
npm test
npx playwright install chromium
npm run test:ui
npm run simulate -- diamond_sword at-least unbreaking:3 100000 12108
```

The browser tests serve a fresh build under the repository subpath. On Linux, use `npx playwright install --with-deps chromium` to install browser dependencies where needed. Set `LOOT_CHROMIUM_PATH` to use an existing compatible Chromium. To regenerate the data, run `npm run import -- 1.21.8`, `npm run import -- 1.21.9`, or `npm run import -- 26.3` with `unzip` installed and then `npm run validate`. Node 24 supports `NODE_USE_ENV_PROXY=1` on proxy-based networks.

## GitHub Pages

In the repository, open **Settings → Pages**, choose **GitHub Actions** as the source, then run **Test and deploy** from the **Actions** tab on `main`. The workflow runs data, engine, integration, and Chromium tests before publishing the explicit `dist/` allowlist. GitHub Pages support for private source repositories depends on the account plan. A public Pages site exposes the deployed files.

## Model and scope

The calculator sums the probabilities of eligible enchantment paths analytically. It models the two float draws in the level modifier with continuous uniforms and treats random draws and chests as independent. It gives model probabilities for unmodified vanilla chests, without reproducing a world seed. “1 in X” is the expected number of attempts through the first success. It provides no guarantee of finding an item within that many attempts.

Additional versions can be added with their own data, validated loot rules, and a version entry in the app. Future extensions include other vanilla loot tables and German localization. Tables with new providers, nested entries, or conditions need support and fixtures before import into the calculator.

- [All supported releases and version boundaries](docs/VERSION_COVERAGE.md)
- [Algorithm and model assumptions](docs/ALGORITHM.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Data provenance](docs/DATA_SOURCES.md)
- [Validation results](docs/VALIDATION.md)
