# Public service-fact provenance

Spoonfed is now the primary interaction/layout reference. The ezCater facts below remain supplementary historical sources with unchanged attribution; they are not Spoonfed observations or policy evidence.

The official ezCater article [How to add special food instructions?](https://help.ezcater.io/en/articles/10305730-how-to-add-special-food-instructions) was read in Chromium on **2026-12-02 at 04:46:49 UTC**, returning HTTP 200. The article displayed October 1, 2026 as its publication date. See `capture.json` for the visible-text SHA-256, URL and title.

`../../data/public-facts.json` contains three short, independently identified factual paraphrases: item-level special instructions, allergy/preparation requests, and support coordination for other requests. Each includes its observation time, source ID/hash and mapping to TablePlan fields, with the synthetic policy differences stated explicitly. These are actual observed service facts, not real customer transactions or observed historical menu prices. December 2 is close to the proposal's November reference window; no November collection date is claimed.

`catalog.get` exposes these facts separately as `source_facts`. They do not override executable fictional menu declarations, quote prices, acceptance policy or dietary guarantees. Historical selection omits facts not yet observed at the first session. Coverage counts each fact once globally even though it is available in multiple customer seeds.

The original source text and authorized live-session MHTML remain outside Git at `/tmp/tableplan-reference/instructions.txt` and `/tmp/tableplan-reference/instructions.mhtml` on the capture host. Temporary files are not durable public evidence. A reviewer can repeat the capture with:

```sh
node apps/tableplan/scripts/capture-public-source.cjs /tmp/tableplan-public-source
```

A changed hash requires inspecting the current source rather than silently relabeling the old facts. Original page content is not relicensed as MIT; only paraphrased facts, citations and metadata are bundled. Human source suitability and reuse review remain pending. This help article is **not** used as a surrogate order screen for GUI layout scoring.
