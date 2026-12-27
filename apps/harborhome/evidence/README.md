# Delivery evidence index — HarborHome (PR #342)

Approved proposal `proposals/environment/harborhome-maintenance.md` at
`ca87c11`; revised scope agreed in the PR before collection and recorded in
`../README.md` and `../contribution/dataset.json`. Runtime 1.6.0, Core API
1.2.0, contract revision 0.4.0, Mail 1.3.0 pinned in every assembly. Clock
`2026-11-15T09:00:00-08:00`.

| Requirement / workflow | Evidence | Result |
| --- | --- | --- |
| Submit / edit before dispatch / withdraw | `../tests/business.test.cjs` (10 tests), `browser-flow-report.json` steps submit_new_request, add_update_before_dispatch, withdraw_cancels_visit | PASS |
| Triage / assign vendor / propose / confirm-decline access / complete / reopen | business tests; browser flow manager_triage_assign_propose, confirm_access_scheduled | PASS |
| SLA breach → rent credit (HarborHome-only), issued once | business test "SLA breach gates the rent credit" | PASS |
| Events: reminder_due, request.escalated, vendor.cancelled; precondition failure = no state/no Mail; retry deduplicated | business tests; `interaction-report.json` reminder_event_retry_deduplicated | PASS |
| Mail 1.3.0: channel.email, urn:pale:email-payload:1, asset_ids empty, one Mail per transition | business tests; `../examples/mail-demo.cjs`; interaction mail_delivery_retry_deduplicated | PASS |
| Mail demonstration starting from a GUI control | browser flow gui_escalate_notification → mail_from_gui_control (real Mail record, retry duplicate) | PASS |
| Dataset: 8 bundles, 224 requests, 10/full month 2025-01..2026-10, 4 Nov 2026 to clock, visits only late Nov/Dec | `coverage-report.json` (573 records read back through public month-filtered list reads; Dec 2026: 0 requests, 16 visits); business dataset test | PASS |
| Real anonymised records primary for public kinds; real share by kind/month; local collection + selection | `data/record-kinds.md`, `data/real-data.json`, `data/labels.json`, `data/page-hashes.json`, `data/real-data-report.md`/`.html` (checker PASS, leak scan 0/147), `data/examples/*.png` (3 drawn side-by-sides) | PASS: properties 8/8 mixed, units 48/48 mixed; private kinds synthetic with reasons |
| GUI routes + control sweep (tabs/search/sort/show-more/nav/dialogs/photo picker, reload/back/forward/direct route, console clean, isolation) | `browser-flow-report.json` (13 steps, 19 controls), `layout/captures.json` (12 captures, phone+desktop) | PASS |
| Layout by eye vs FolioSpace App Store pictures, differences/reasons; no fabricated score | `layout/README.md` | By-eye match for resident list/detail/new; access/manager/property N/A with reasons; scored-pair floor unmet (no demo account) — deferred |
| Pictures licensed | `../gui/public/photos/manifest.json` (48 CC0-1.0 procedural illustrations), `../assets/README.md` (24-asset catalog sample, ~107 KB) | PASS; catalog byte reads `not_available` until Infra registration — deferred (owner: Infra) |
| Core seed load + agent workflow + separate-connection read-back | `interaction-report.json` | PASS |
| Package verification | `npm run app:verify -- --app apps/harborhome --with examples/apps/mail` (40 checks, business + event-example stages) | PASS |

Commands (from repo root unless noted):

```sh
cd apps/harborhome && npm test && npm run example && node scripts/coverage.cjs
node examples/mail-demo.cjs
node examples/interaction-evidence.cjs evidence/interaction-report.json
node scripts/capture-gui-evidence.cjs
node scripts/browser-flow-evidence.cjs
python3 <env-real-data>/check_real_data.py --app apps/harborhome --html apps/harborhome/evidence/data/real-data-report.html
npm run app:verify -- --app apps/harborhome --with examples/apps/mail --output .artifacts/harborhome.json
node runtime/build-contracts.cjs --check
```

Remaining/deferred: Infra `runtime/registrations/harborhome.json` (catalog
asset bytes); live AppFolio demo/sandbox layout pairs and scored floor;
archived listing pages for earlier months (catalogue is the collected
snapshot labelled mixed, no filled snapshots claimed); manager originals
behind sign-in. Calendar/Contacts/Files/Tasks are agent-side only, not
delivered connections, per the approved proposal.
