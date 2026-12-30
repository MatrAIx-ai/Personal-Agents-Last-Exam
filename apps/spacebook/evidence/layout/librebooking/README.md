# SpaceBook / LibreBooking measured comparison

**Proposed alternative reference; reviewer acceptance pending.** Historical Envoy evidence remains in the parent directory. This comparison changes neither the approved proposal nor business semantics.

| Run | Viewport | Coverage | Average | Tool result |
| --- | --- | --- | --- | --- |
| [Desktop HTML](desktop/report/index.html) | 1360 × 900 | 5 / 5 planned pairs scored | 0.1400 | **Fail** |
| [Mobile HTML](mobile/report/index.html) | 390 × 844 | 1 / 1 planned pair scored | 0.6243 | **Pass for this one pair only** |

No combined cross-viewport score or overall layout/GUI acceptance is claimed. Threshold 0.5 and ceiling 0.97 are unchanged. All six planned pairs, including the zero-score empty list, are retained. [Full state coverage and tool hashes](coverage.json). Open HTML from a full checkout; GitHub shows source.

## Pairs and observed structural differences

| Pair | Score | Intentional differences / worst measured structures |
| --- | --- | --- |
| Empty own-booking list | 0.0000 | Candidate sidebar and two-column shell differ from reference dashboard announcements, availability and empty reservation sections. The metric's zero does not mean the candidate screenshot is blank. |
| Availability results | 0.1799 | Candidate 215 px side rail, two columns and resource cards; reference wide form rows, no detected side rail. Content width is close (758 vs 766 px), but structures differ. |
| Create parameters | 0.1379 | Candidate compact hold-input dialog; reference full-page reservation input with participants, recurrence and custom fields. Compare parameter entry only; hold and direct-create allocation semantics differ. |
| Edit parameters | 0.1910 | Candidate dialog over two-column booking detail; reference full-page editable reservation. Sidebar/columns/row structure differ. |
| Cancel confirmation | 0.1910 | Both ask before removing an active allocation; background layouts differ and measured content widths are 666 vs 1227 px. Reference deletes; candidate retains cancelled history, so post-cancel screens are not scored as equivalent. |
| Mobile edit parameters | 0.6243 | Same 390 × 844 viewport and editing stage. Content widths 261 vs 291 px; measured candidate top band 256 px has no reference counterpart. This metric result does not establish mobile usability or all mobile workflow coverage. |

The tool flags some candidate pages as structurally closer to another reference page. We inspected the screenshots and retained their **workflow-based** mapping; we did not remap them to maximize scores. FACTS does not recognize every visually apparent navigation band and does not score labels, semantics or interaction quality. Raw observations are unchanged.

## Provenance and reproduction

[Full workflow evidence, source URLs, versions, ordinary-user identity, timestamps and reproduction script](../../../../../docs/evidence/spacebook/librebooking/README.md). Reference: live official demo `https://librebooking-demo.fly.dev/Web/`, reported version `v7.2.0-242-ge40635d55 (custom)`; no self-hosted-release claim. Candidate source: `5de9df793baf25d5031558ea1a3bd7e621169dfc`, public Host 1.6.0 / Core API 1.2.0. Browser: Chromium 141.0.7390.37, Playwright 1.56.1, Node 22.16.0. Reference waits for initialization and assertions, then fonts and 1200 ms; candidate waits for Host/App ready. Both capture real live DOM with FACTS v9, and full-page PNGs. Dates are recorded in the JSON in UTC (December 3 UTC / December 2 America/Los_Angeles).

The reference script asserts search, creation, persistent list/detail, update and deletion. The candidate's 48 browser checks retain independent Agent MCP readbacks. MHTML captures are uncommitted in `/tmp/spacebook-libre/verified-mhtml`; they are not distributed with the App. Product screenshots are attributed review evidence, not MIT-licensed runtime assets.

Rebuild the report from its real captured facts:

```sh
python3 docs/evidence/spacebook/librebooking/build-layout.py
```

The builder invokes the unchanged upstream `skills/env/skills/gui-layout-compare/scripts/layout_compare.py` on each viewport's `reference.json` and `candidate.json`, producing `layout-compare.txt`, `result.json` and `report/index.html`. Tool revision: `a53babc328865678d04ca6d971ae7e4e0a3273ca`; exact hashes are in `coverage.json`.

The full candidate sequence has 29 states. Holds, expiry, fault/stale/replacement semantics and notices remain without established reference counterparts. Read-only result screens also differ from the reference's editable detail/success overlays. They remain visible in the evidence and coverage list; the six-pair measurement is not a claim of full product equivalence. A reviewer should decide whether this alternative and the documented layout differences are appropriate for the approved standalone scope.
