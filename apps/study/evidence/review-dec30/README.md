# December 30 reviewer evidence — AnkiWeb-style private language study

Prior reviewed PR head: `bc9d1c56de5950d63fbbdd566c697e547f0e1fcc`. Current public checker/runtime source: `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. This follow-up does not change application UI code, scheduler or scoring. Synthetic fixtures only; no external account sessions or copies of public decks. See [data provenance](../data/README.md).

## Browser sequence (real UI and separate public Agent readback)

Fresh Chromium 143.0.7499.0 (sandbox enabled), Playwright 1.62.1, separate desktop/mobile browser contexts and locally hosted App over real Web Host/MCP. The replay verified that answers are hidden before reveal, that the rating dock is compact with fully visible buttons, and that the previewed intervals equal committed next dates and remain in the ledger after reload; it also exercised add/save/discard/suspend, plan preview/discard/commit/stale, pause/reload, undo and observer denial.

| Stage | Desktop (1363×936) | Mobile (390×844) |
|---|---|---|
| Before reveal | [image](desktop/spanish-before.png) | [image](mobile/spanish-before.png) |
| Reveal pencil, Again 1d / Good 1d | [image](desktop/spanish-revealed.png) | [image](mobile/spanish-revealed.png) |
| Good committed Jan 9 2027, reload History | [image](desktop/spanish-history-after-reload.png) | [image](mobile/spanish-history-after-reload.png) |
| Open today, Again 1d / Good 7d | [image](desktop/different-intervals.png) | [image](mobile/different-intervals.png) |
| Again committed Jan 9 2027, reload History | [image](desktop/again-history-after-reload.png) | [image](mobile/again-history-after-reload.png) |
| Preview plan | [image](desktop/03-plan-preview.png) | [image](mobile/03-plan-preview.png) |
| Add card dialog | [image](desktop/add-card-form.png) | [image](mobile/add-card-form.png) |
| Undo (after reload) | [image](desktop/09-undo-reloaded.png) | [image](mobile/09-undo-reloaded.png) |

Structured [desktop trace](desktop/rating-proof.json) and [mobile trace](mobile/rating-proof.json) give the measured rating geometry and the independent Core result for Good and Again, including dates and prior stage. Execution logs: [desktop](logs/browser-desktop.log), [mobile](logs/browser-mobile.log).

Reference comparison: the prior checked-in [December 2 authorized desktop reference capture](../gui-dec2/live/original.jpg) is the existing matched viewport/prompt state. It is an interaction reference, not a data source. The candidate at the same desktop size shows the centered prompt/revealed answer, compact bottom rating dock and only the private scope's implemented Again/Good controls. The proposal intentionally uses its own scheduler, not Anki/FSRS. The earlier reference DOM measurement was unavailable, so no quantitative reference/candidate pixel or geometry agreement claim is made, and the mobile screenshot is not paired with a live reference. No new external account activity or capture occurred.

## Reproduce
From `apps/study`, use the public runtime above and a local Chromium/Playwright install:
```sh
export PALE_RUNTIME_ROOT=/absolute/path/to/upstream/runtime
export PALE_PLAYWRIGHT_MODULE=/absolute/path/to/playwright
export CHROMIUM_PATH=/absolute/path/to/chromium
export CHROMIUM_SANDBOX=1
PALE_WIDTH=1363 PALE_HEIGHT=936 EVIDENCE_DIR=/tmp/study-desktop node tests/dec2-replay.cjs
PALE_WIDTH=390 PALE_HEIGHT=844 EVIDENCE_DIR=/tmp/study-mobile node tests/dec2-replay.cjs
npm test
node tests/core.cjs
node tests/full-core.cjs
node tests/host.cjs
node tests/host-full.cjs
node "$PALE_RUNTIME_ROOT/cli.cjs" verify --app "$PWD" --output /tmp/study-verify.json
node data/history-v1/check.cjs "$(realpath ../..)"
```
