# Merrowby delivery evidence

This index follows [docs/submission-evidence.md](../../../docs/submission-evidence.md) and the four sections of the [implementation checklist](../../../docs/review/app-implementation-checklist.md). It links each approved workflow to its GUI sequence, its business and MCP tests, its real dependency results and the dataset coverage report. Approved scope: [the environment proposal](../../../proposals/environment/merrowby-passport-renewal.md) at commit `94acd9a395f8cc999bc1b8e1320d4dfedfb2aa6d`.

Versions: Merrowby 1.0.0, public runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, Files 1.0.0, Calendar 1.3.0 (used only through its own Agent tools, so no Calendar code runs in Merrowby), Node.js 24, Playwright 1.56.1 with Chromium 141. The [validation report](reports/validation.md) lists every command with its exit code and test counts. A reviewer reruns all of it from a clean checkout with `node apps/merrowby/scripts/validation-report.cjs`, after `npm ci` and `npx playwright install chromium` at the repository root.

## What each part shows

| Part | Files | What it establishes |
| :--- | :--- | :--- |
| Business tests | `tests/business.test.cjs` and its `suite-*.cjs` modules, 89 tests | Every tool with a success and its failures, every rule at its boundary, every event and its selection rule, seed validation, Core's contract in the App-only harness, the eight notice types, and the evaluation seeds |
| Real Core | `tests/runtime.integration.cjs` | No Infra operation on the Agent connection, versions, replay, stored files and their atomic rejection, events, rollback and reset, under the public Core |
| Mail delivery | `tests/mail.integration.cjs`, [report](reports/mail-integration.json) | Notices reach the real Mail inbox once, joined to the committed receipt; a duplicate returns the first receipt; a refused grant and an unknown recipient leave both Apps unchanged |
| File sources | `tests/files.integration.cjs`, [report](reports/file-sources.json) | A marriage certificate read with `mail.attachment.get` and a photo read with `files.read` are stored by Merrowby with the same SHA-256 and bytes; a wrong hash stores nothing; the source Apps are unchanged |
| Web Host | `tests/web.integration.cjs` | Session and CSRF, every route and asset, reads equal to MCP reads, writes read back by a separate MCP client, stale versions and retries, every Infra operation refused from the page |
| Browser | `tests/web.browser.cjs` | In Chromium: every route, link, expandable section and control on the sixteen pages; reload, back, forward and direct visits; every write by real clicks read back over MCP; Infra events applied between steps; the failure cases; a forged Infra call refused; no page errors; every page drawn for all 24 evaluation accounts |
| GUI sequences | `tests/browser.sequences.cjs`, [sequences.json](gui/sequences.json), 56 frames in [gui/](gui/) | Ordered start, action, intermediate and result screenshots at 1440 by 900, with the MCP read-back of each step |
| Page screenshots | [gui/pages/](gui/pages/) | One implementation screenshot per layout pair, for the reference comparison |
| Layout comparison | [layout/README.md](layout/README.md), [report](layout/report/index.html), [scores](layout/layout-compare.txt) | Ten scored pairs measured on the live State Department pages and the Merrowby pages at one viewport, average 0.69, pass; five pairs not applicable with reasons |
| Dataset | [coverage report](../data/evaluation/coverage.md), [dataset README](../data/evaluation/README.md), [readback](dataset/readback.json), `tests/suite-datasets.cjs`, `tests/evaluation.integration.cjs` | 24 accounts from 2025-01-01 to 2026-12-31, 1,032 dated occurrences on 337 distinct local dates, no empty month, every seed loaded into the real runtime and read back |
| Notices | [examples/notices.json](../examples/notices.json) | One notice of each type, each valid against Mail's wire schema |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1. Records and rules | Required; MCP and GUI | Pairs `home` 0.71 and `card` 0.80, [layout 0.69 -> pass](layout/report/index.html); `documents` N/A | `records` (3 frames) | `suite-renewal.cjs` records, `suite-rules.cjs` rules.get, `runtime.integration.cjs` | none | [coverage](../data/evaluation/coverage.md) | Passed |
| 2. Eligibility and fees | Required; MCP and GUI | Pairs `fees` 0.84 and `times` 0.98, [layout 0.69 -> pass](layout/report/index.html) | `eligibility` (4) | `suite-rules.cjs` boundaries, `suite-renewal.cjs` eligibility | Calendar is read by the Agent with its own tools; no App code | coverage | Passed |
| 3. Online renewal | Required; MCP and GUI | Pair `renew` 0.82, [layout 0.69 -> pass](layout/report/index.html); `renewal` N/A (needs a sign-in and a real passport) | `renewal` (8), `start` (3), `fee` (3), `ack` (2) | `suite-renewal.cjs` start to submit, `suite-core.cjs`, `runtime.integration.cjs` | [file sources](reports/file-sources.json): certificate from Mail and photo from Files stored with the same bytes | coverage | Passed |
| 4. Status, corrections and delivery | Required; MCP and GUI | Pair `status` 0.79, [layout 0.69 -> pass](layout/report/index.html) | `status` (7) | `suite-events.cjs`, deadline and hold cases in `suite-rules.cjs` | a new photo answers a correction under the real Core in `runtime.integration.cjs` | coverage | Passed |
| 5. Mailing address | Required; MCP and GUI | `account` N/A (behind a sign-in) | `address` (5), `locked` (2), `stale` (3) | `suite-renewal.cjs` update_address and profile.update, hold cases in `suite-rules.cjs` | none | coverage | Passed |
| 6. Urgent travel appointments | Required; MCP and GUI | Pairs `offices` 0.83, `office` 0.66 and `book` 0.47, [layout 0.69 -> pass](layout/report/index.html); `appointments` N/A | `appointments` (9) | `suite-appointments.cjs`, visit and collection in `suite-events.cjs` | Calendar is read by the Agent with its own tools; no App code | coverage | Passed |
| 7. Lost or stolen report | Required; MCP and GUI | Pair `report` 0.05, [layout 0.69 -> pass](layout/report/index.html) | `report` (3), `unconfirmed` (2) | report cases in `suite-appointments.cjs` | none | coverage | Passed |
| 8. Notices | Required; MCP, GUI and Mail | `notices` N/A (sent by email) | `notices` (2) | `suite-notices.cjs`, `examples/notices.json` | [Mail delivery](reports/mail-integration.json) | coverage | Passed |
| Evaluation dataset | Required | not applicable | not applicable | `suite-datasets.cjs`, `evaluation.integration.cjs` | not applicable | [coverage](../data/evaluation/coverage.md), [readback](dataset/readback.json) | Passed; shipment, scan and notice counts below the plan, with reasons in the dataset README |

Local send, receiver commit and business confirmation are kept apart: `infra/sender.cjs` reports the router's committed receipt for each notice, the Mail test then reads the delivered record in Mail, and Merrowby's own state is checked unchanged after publishing.

## Decisions a reviewer should know

- **Published values.** The plan asks that rule values follow the State Department's published facts. The values, the pages they came from and the three published rules that differ in kind from the plan are listed in the App README under "Rule values and their sources".
- **Wrong fee in the GUI.** Core checks the form's version before the App checks the fee, so a form that always sends the total it shows can never cause a fee mismatch. The review step therefore has an "Amount to authorize" field, filled in with the total shown and sent as `confirm_fee_cents`; only a changed amount reaches the App's `fee_mismatch`, which the page then shows.
- **Address change after approval.** The control stays visible after approval, with a note, so that the App's refusal appears on the page.
- **Returned mail in the dataset.** 13 of the 46 shipments are returned to the agency. That is a high rate for real mail; it gives the dataset enough second mailings to test the hold rules.

## Remaining gaps

- The layout comparison passes with an average of 0.69. It was measured on the live pages at the author's Chrome window size, 1940 by 872, rather than from saved captures at 1440 by 900; [layout/README.md](layout/README.md) records why and explains the low pairs, chiefly `report` (0.05) and `book` (0.47).
- Manual review remains for the realism of generated text, for whether each page reads as the State Department's page at a glance, and for the photos: the applicants' photos are CC0 portraits of real stock models, listed with their sources in `assets/portraits/sources.json` and used only as photos of fictional applicants, and the page photographs are CC0 photos listed in `gui/public/photos/sources.json`. Notices are tested to name no document number.
