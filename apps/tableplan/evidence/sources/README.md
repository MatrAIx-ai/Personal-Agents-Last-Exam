# Public menu-fact provenance

The default [catalogue inventory](../data/record-kinds.md) includes a commercial menu from a public Spoonfed ordering site and sample content from the demo. The commercial catalogue supplies 378 records. The demo supplies 223 observations and the visual reference. The [dataset](../../contribution/dataset.json) also records licences for the static GUI photos.

## Earlier Lunch capture for smoke tests

The [Lunch menu of the Spoonfed Catering Demo Site](https://api.getspoonfed.com/1329/chco-demo-site/menus/?c=10682) is a public page: it opens without login. It was first observed in Chromium on **2026-12-02 at 06:44:32 UTC** while collecting the layout reference; that observation is the `menu` entry of `../layout/spoonfed/reference.json` and the picture `../layout/spoonfed/reference-menu.png`. The visible-text SHA-256 was not recorded then. It was taken on a second read on **2026-12-08 at 00:44:25 UTC** (HTTP 200), whose text shows the same package, price, selections and inclusions as the first picture. `capture.json` records both times, the hash, URL and title. The page shows no publication date, so `published_date` is `null`.

`../../data/public-facts.json` contains three short, independently identified factual paraphrases: the package and its listed price, its sandwich and beverage selections, and its included items with the menu's categories. Each carries its observation time, source ID/hash and a mapping to TablePlan fields, with the synthetic difference stated. These are observed public menu facts. They are not customer transactions, and the minimal fixture’s package names, USD prices, ingredients and allergen declarations are fictional and are not derived from them. December 2 is close to the proposal's November reference window; no November collection date is claimed.

The minimal fixture exposes these three observations as `source_facts`. The twelve history seeds use the later [catalogue collection](../data/record-kinds.md) and expose `observations` instead.

The page text and MHTML are not committed. A reviewer can repeat the read, which writes them to a local directory and reports whether the hash still matches:

```sh
node apps/tableplan/scripts/capture-public-source.cjs /tmp/tableplan-public-source
```

A changed hash requires inspecting the current page rather than silently relabeling the old facts. Original page content is not relicensed as MIT; only paraphrased facts, citations and metadata are bundled. Human source suitability and reuse review remain pending.

## Historical: ezCater

Before the reference changed to Spoonfed, three service facts from an ezCater help article were the real-source partition. They have been removed from `public-facts.json`, the minimal fixture and all twelve history seeds, and are no longer registered in `contribution/dataset.json`. `historical/ezcater-capture.json` keeps the original capture record (URL, time, hash) for traceability only. Reports recorded before this change, such as `docs/review/tableplan-implementation/model-smoke.json`, still show the ezCater facts because they are records of those earlier runs.
