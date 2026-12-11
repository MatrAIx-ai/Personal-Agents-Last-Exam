# TaxFile evidence index

Approved baseline: PR #343 proposal at commit `2b473bf`. Runtime 1.6.0,
Core API 1.2.0, Mail 1.3.0.

| Workflow / requirement | Scope | Reference | Implemented sequence | Tests | Dependency result | Date report | Verdict / gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Documents, draft, file, extension/amended, notices (GUI+MCP) | Required | Sign-in-only TurboTax/IRS states: justified N/A, see layout note | GUI views in `gui/` over shared run state | `npm test` (7 business tests), `app:verify` | n/a | Coverage script | Passed locally; GUI captures in `layout/` |
| Mail notifications (accepted/rejected/refund/notice/extension/amended) | Required | Mail receive contract `urn:pale:email-payload:1` | Event → exactly one recorded wire message | Business tests assert one Mail + precondition retry sends none | Real Mail via `app:verify --with examples/apps/mail` and `examples/interaction-evidence.cjs` | n/a | Passed locally |
| Dataset 2025-01-01..2026-12-31 | Required | Nov 2026 help-page anchor, synthetic records | Per-filer seed bundles, public month reads | `node scripts/coverage.cjs` | n/a | 414 records read back, all 24 months for documents/returns | Passed locally |
| Interaction: import → draft → file → accept → Mail | Required | Shared-state example #328 | `examples/interaction-evidence.cjs`, report in `interaction-report.json` | Script asserts each step | Real Mail delivery + retry deduplication | Representative month reads from Core-loaded seed | Passed locally |

## GUI captures

`layout/` holds TaxFile-side screenshots of the document, draft, filing and
notice flows at desktop (1440x900) and narrow (390x844) viewports, captured
from the GUI served by `runtime/web/server.cjs` over Core state loaded from
`dataset/seeds/filer-001.json` plus a synthetic 2026 W-2 import and draft.
Reproduce with `node scripts/capture-gui-evidence.cjs` (set `CHROME_BIN` if
Chrome/Chromium is not discoverable); `layout/captures.json` records each
capture's viewport, size and SHA-256, and the run asserts no browser console
errors.

## Layout comparison

Pairs tf-document-list, tf-return-draft, tf-file-review, tf-extension,
tf-amended-return, tf-notice-list reference sign-in-only product states with no
authorized demo access, so each pair is a justified N/A (omitted from both
lists) per the approved proposal and #319; public help material is qualitative
only and no reference screenshots are redistributed. The TaxFile-side captures
above are the comparable-role/state/viewport evidence for the implemented GUI.

## Synthetic-history chronology

A filed return only includes documents received on or before its `filed_at`.
In each seed, document-1 arrives first and is filed in the base month;
document-2 and document-3 arrive 3 and 6 months later and enter a later
amended return (accepted, superseding the original) or a later draft.
`validateSeed` enforces this (plus amended/refund/notice ordering) and the
business tests check all 80 seeds, 24-month document/filed coverage, and a
negative control. Regenerate with `node scripts/generate-dataset.cjs`.
