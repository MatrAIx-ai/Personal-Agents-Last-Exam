# NYC311 Watch public layout evidence

[Open the HTML report](report/index.html) or view the [raw #319 output](report.json)
and [per-feature text](layout-compare.txt). Both matched comparisons exceed 0.50:
**lookup 0.6652** and **closed detail 0.9625** (mean 0.8138).

- **Lookup:** initial, signed-out [official NYC311 reference](https://portal.311.nyc.gov/check-status/)
  and [interactive App](../implementation/lookup-1363x936.png), with 429
  Core-visible evaluation cases at November 28, 2026 12:00 New York time. The original
  screenshot and v9 DOM facts were taken in the same loaded-map pass at
  1363 × 936 CSS pixels, 2026-12-03 02:55:18 UTC. The map was visible with
  aggregate circles and no loading spinner; nothing was opened at a case
  location. The App counts all matching records per borough, over the offline licensed
  OpenStreetMap street image. The larger App map and richer result rows make
  the v9 column/row metrics differ; individual case coordinates are not shown.
- **Closed detail:** read-only Street Condition/Cave-in at 1280 × 850 CSS
  pixels. Reused the prior signed-out [original detail capture](../original/nyc-closed-cave-in-masked.png)
  and same-pass original DOM facts; case numbers, addresses, notes and
  individual maps were masked after measurement. The new [App capture](../implementation/18-matched-closed-cave-in-detail.png)
  uses a different closed Street Condition/Cave-in record in the same state.
  Screenshots illustrate the same workflow stage, not the same road or ID.
- [Visual walkthrough](pairs.html) also shows the no-result and subscribe
  settings. No-result is an unscored diagnostic (the original has one
  warning), while city contact setup / local watch settings are qualitative.

The interactive App screenshots were recaptured in Chromium 156.0.8078.149 on
this branch with main `40393ae0b3678ed39435542f184b6b4c48c08ea4` merged (runtime 1.6.0 /
Core API 1.2.0); [the browser test](../../tests/browser.cjs) includes same-run
independent Agent and Infra Core observations. No remote assets or requests
are used by the App. Nothing was reported or subscribed on the city site.

## Reproduce

Use the upstream comparator (v9 facts), with this directory as the cwd.
The inputs contain unmodified collector geometry for the two matching pairs;
case-specific source text and URLs are not included.

```sh
python3 "$LAYOUT_TOOL" reference-facts.json candidate-facts.json --title "NYC311 Watch: public workflow layout comparison"
python3 "$LAYOUT_TOOL" reference-facts.json candidate-facts.json --no-report --json
```
