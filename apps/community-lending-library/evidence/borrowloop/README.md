# BorrowLoop delivery evidence

**Scope:** Train by tool category, report condition by physical copy, and use the existing lending catalog and circulation state. The [approved proposal](../../../../proposals/environment/borrowloop-tool-library.md) is at `f4d8e5593041527e8baf6873f34af074b16e4868`; the host App base is `6bce295c5e097313b0287c2fcb8dfa1748ce52b8`. The local App is `0.1.0`, public Host `1.6.0`, Core API `1.2.0`. These artifacts were generated from the implementation worktree before the delivery commit; use the commit containing this index when recording delivery. Evidence policy baseline: `a7efef7c` ([contract](../../../../docs/submission-evidence.md)).

## GUI reference and ordered workflows

Candidate captures: December 15, 2026 UTC; Chromium `141.0.7390.37`, Node `26.15.0`, viewport `1280 × 850`, device scale `1`. The run is `borrowloop-staff`, synthetic account M1, scenario time `2026-12-10T09:00:00+08:00`. The measuring-tape training gate shown in this smoke run is test-only (`restricted-tools` in the browser seed setup); the generated BorrowLoop profile gates only socket sets, hex key rolls, soft-jaw clamps, sewing scissors and rotary mats.

| Workflow page | Original myTurn reference | BorrowLoop evidence | Layout |
| --- | --- | --- | --- |
| Catalog | [Public catalog capture](../layout/reference-catalog-browse.jpg) · [live catalog](https://kdla.myturn.com/library/inventory/browse) | [Candidate layout](candidate-catalog-browse.jpg) · [training required](01-catalog-denied.png) · [maintenance and serviceable copy reports](08-catalog-condition.png) | **0.59** |
| Item availability | [Public item capture](../layout/reference-item-availability.jpg) · [live item](https://kdla.myturn.com/library/inventory/show/1284319) | [Candidate layout](candidate-item-availability.jpg) · [denied](02-item-denied.png) · [verified hold preview](03-hold-preview.png) · [hold confirmed](04-hold-confirmed.png) · [maintenance after reload](05-item-maintenance.png) | **0.82** |
| Member holds and loans | [Account route](https://kdla.myturn.com/library/myAccount) redirects to sign-in. No authorized account and no substitute help page. | [Open hold flagged after reload](06-hold-reconciliation.png) · [loan custody unchanged after reload](07-loan-condition.png) | **N/A**, reviewer agreement pending |

The two [reference measurements](../layout/reference.json) and screenshots are the host App's prior public captures from December 3, 2026 UTC, reused for the same layouts. The score compares analogous catalog and item business pages, not identical inventory or permissions; the original item is a book discussion kit. The added training badges and condition details are intentional. The [candidate measurements](candidate.json) and [comparison output](layout-compare.txt) report a mean of **0.71**, above **0.50** for the two comparable pages. No score is claimed for member circulation.

[Ordered steps and Core versions](steps.json) record the actual run. The Agent starts without verification, reloads after `browser-training`, previews a Copy 1 hold without writing, then confirms H2 on C1. `browser-report` marks the same copy unavailable; after reload, H2 is still open and needs reconciliation. For a different copy already checked out, `browser-loan-report` surfaces the report without changing L2's custody. On returning to the catalog, the card highlights C1 maintenance and expands to show the serviceable C2 report. The browser performs the writes through the existing controls; separate Infra and Agent processes supply the event receipts and read the resulting state. The Core suite separately covers stale/invalid events, exact replay and conflicts, training revoked before acceptance, member/category isolation of training history, reset, and no Agent staff writes.

## Dataset and sources

[Combined coverage](coverage.json) reports **3,042 synthetic activity events on 402 distinct Shanghai-local dates**, covering January 2025 through December 2026. The inherited lending rules produce 2,729 circulation events and the BorrowLoop scheduler contributes 313 staff events (174 training changes and 139 condition reports) across 224 dates. Both staff types occur in every month. Undated definitions and future obligations do not count as activity. The report hashes the generated profile's data and the separately generated staff journal, includes per-kind synthetic-data reasons (`synthetic_record_kinds`), and records **58 distinct condition findings** in the generated profile. [Dataset commands](../../data/README.md#borrowloop-evaluation-extension) reproduce the profile and both histories; the Core test imports the full profile and an exact-time prefix and checks the training timeline and condition history against the journal through independent Agent MCP.

The [Berkeley source register](sources.md) records checked alternate dates, factual source mappings, archive hashes, and reuse limits. No Berkeley media or patron data is included. Maintainer/reviewer confirmation of the alternate dates and inaccessible myTurn member references remains open. The owner/maintainer agreement obtained outside the PR needs its link recorded on the existing proposal PR before delivery review.

## Validation results

Node `26.15.0` from the repository root; `PALE_RUNTIME_ROOT="$PWD/runtime"` for the App integration commands.

| Command | Result |
| --- | --- |
| `npm test` | Passed: 22/22 public-runtime stages. |
| `npm --prefix apps/community-lending-library test` | Passed: 13 business tests and 44 local photo/provenance checks. |
| `npm --prefix apps/community-lending-library run test:core` | Passed: staff event receipts, authorization, custody, exact-time and full-history loads, independent Agent reads, reset and isolation. |
| `node apps/community-lending-library/tests/host.cjs` | Passed: actual public Web Host with business state and no Infra surface. |
| `npm --prefix apps/community-lending-library run test:browser` | Passed: 34 baseline Chromium states plus the BorrowLoop shared-state workflow. |
| `npm --prefix apps/community-lending-library run test:browser -- --borrowloop-only` | Passed: eight captured workflow states and independent MCP verification. |
| `node runtime/cli.cjs verify --app "$PWD/apps/community-lending-library"` | Passed: package contracts, public discovery, permissions, storage and restart. |

No cross-App integration or live patron data is in scope. Private-reference access, provenance acceptance, and human workflow review are not reported as passes.

## Reproduction

From the repository root, use a repository-supported Node runtime, the declared Playwright dependency and Chromium. Set `PALE_RUNTIME_ROOT` to the same public runtime used by the App. The [validation commands](../../VALIDATION.md) cover the unchanged lending baseline as well as the extension.

```sh
export PALE_RUNTIME_ROOT="$PWD/runtime"
app=apps/community-lending-library
layout="$PWD/skills/env/skills/gui-layout-compare/scripts"
out="$PWD/$app/evidence/borrowloop"
facts=$(mktemp)
trap 'rm -f "$facts"' EXIT
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH="$layout" python3 -c 'from layout_facts import FACTS; print(FACTS)' > "$facts"
PALE_LAYOUT_JS="$facts" PALE_LENDING_SCREEN_DIR="$out" PALE_LENDING_LAYOUT_DIR="$out" \
  npm --prefix "$app" run test:browser -- --borrowloop-only
PYTHONDONTWRITEBYTECODE=1 python3 "$layout/layout_compare.py" "$app/evidence/layout/reference.json" \
  "$out/candidate.json" --title 'BorrowLoop vs. public myTurn' --no-report > "$out/layout-compare.txt"
node "$app/data/coverage.cjs" --borrowloop > "$out/coverage.json"
```
