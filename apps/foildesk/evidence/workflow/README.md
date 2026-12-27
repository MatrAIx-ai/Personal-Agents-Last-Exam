# Ordered Web Host GUI Workflow Sequences (W1–W6)

Generated reproducibly via [`scripts/workflow_browser.py`](../../scripts/workflow_browser.py) against the public PALE Web Host (`runtime/web/server.cjs`) and full 24-month evaluation dataset (`fixtures/evaluation.json`) at `1280×800` in headless Google Chrome. Every frame correlates to the persisted Core `state.audit` and MCP readback recorded in [`browser-trace.json`](browser-trace.json).

| Step | Screenshot | Route | Action & verified outcome |
| --- | --- | --- | --- |
| W1.1 | [`W1-01-home.jpg`](W1-01-home.jpg) | `#/` | Authenticated portal overview showing 18 federal components, Reading Room archive count, and requester account status. |
| W1.2 | [`W1-02-agencies-routing.jpg`](W1-02-agencies-routing.jpg) | `#/agencies` | Filtered EPA components and opened `EPA HQ` routing/fee schedule drawer showing `accepts_direct_requests: false` and sibling offices (`epa-r5`, `epa-oeca`). |
| W1.3 | [`W1-03-routing-denied.jpg`](W1-03-routing-denied.jpg) | `#/requests/new?component=epa-hq` | Attempted direct statutory submission to non-record-holding `epa-hq`; backend returned `[component_routing_required]` while preserving draft. |
| W1.4 | [`W1-04-statutory-data.jpg`](W1-04-statutory-data.jpg) | `#/data` | Queried quarterly/fiscal FOIA metrics for `doi-blm` and verified route/state persistence across full browser reload. |
| W2.1 | [`W2-01-waiver-required.jpg`](W2-01-waiver-required.jpg) | `#/requests/new?component=dhs-uscis` | Attempted first-party personal-file submission without privacy waiver; rejected with `[waiver_attachment_required]`. |
| W2.2 | [`W2-02-submitted-reload.jpg`](W2-02-submitted-reload.jpg) | `#/requests/:id` | Uploaded signed PDF privacy waiver (`<= 32 KiB`, SHA-256 verified), submitted request, reloaded page, and verified byte/state parity via independent MCP `foildesk.request.get`. |
| W3.1 | [`W3-01-clarification-tolled.jpg`](W3-01-clarification-tolled.jpg) | `#/requests/:id` | Injected `foildesk.agency.clarification_requested` event; refreshed UI to observe paused statutory clock and open prompt. |
| W3.2 | [`W3-02-clarification-resumed.jpg`](W3-02-clarification-resumed.jpg) | `#/requests/:id` | Answered clarification via GUI form; verified clock resumed in `acknowledged` state. |
| W3.3 | [`W3-03-stale-conflict.jpg`](W3-03-stale-conflict.jpg) | `#/requests/:id` | Injected concurrent `fee_estimated` event behind open form and submitted stale edit; verified `[stale_version]` rejection with zero silent overwrite. |
| W3.4 | [`W3-04-fee-exceeds-auth.jpg`](W3-04-fee-exceeds-auth.jpg) | `#/requests/:id` | Attempted `approve_fee` with `$90.00` ceiling against `$165.00` estimate; rejected with `[fee_exceeds_authorization]`. |
| W3.5 | [`W3-05-waiver-approved.jpg`](W3-05-waiver-approved.jpg) | `#/requests/:id` | Filed public-interest fee waiver petition, injected `fee_waiver_decided` (`approved`, `$0.00`), and refreshed UI to confirm clock resumption. |
| W4.1 | [`W4-01-asset-withheld.jpg`](W4-01-asset-withheld.jpg) | `#/requests/:id` | Injected rolling Batch 1 (`released_redacted` + `withheld_full`); inspecting `withheld_full` item returned `[asset_withheld]`. |
| W4.2 | [`W4-02-disclosure-preview.jpg`](W4-02-disclosure-preview.jpg) | `#/requests/:id` | Inspected `released_redacted` item bytes & SHA-256 while `requester_hold` embargo kept batch hidden from `reading_room.search`. |
| W4.3 | [`W4-03-already-public.jpg`](W4-03-already-public.jpg) | `#/requests/:id` | Lifted embargo (`release_to_reading_room`), then attempted to re-impose `requester_hold`; rejected with `[already_public]`. |
| W4.4 | [`W4-04-reading-room-list.jpg`](W4-04-reading-room-list.jpg) | `#/reading-room` | Filtered Electronic Reading Room to `Account Unembargoed Releases` showing newly public disclosure. |
| W4.5 | [`W4-05-reading-room-viewer.jpg`](W4-05-reading-room-viewer.jpg) | `#/reading-room/:item_id` | Opened Reading Room item detail and downloaded original disclosure file, verifying byte equality against MCP `foildesk.release.asset_get`. |
| W5.1 | [`W5-01-requests-ledger.jpg`](W5-01-requests-ledger.jpg) | `#/requests` | Viewed requester FOIA filing ledger across status tabs, clocks, fees, and embargoes. |
| W5.2 | [`W5-02-withdrawn.jpg`](W5-02-withdrawn.jpg) | `#/requests/:id` | Voluntarily withdrew open request via `#withdraw-request-form`, closing pending fees and appeal rights. |
| W5.3 | [`W5-03-appeal-submitted.jpg`](W5-03-appeal-submitted.jpg) | `#/appeals/:appeal_id` | Filed administrative appeal from `#/appeals` against an eligible request and navigated to the new appeal thread. |
| W5.4 | [`W5-04-appeal-decided.jpg`](W5-04-appeal-decided.jpg) | `#/appeals/:appeal_id` | Injected `foildesk.agency.appeal_decided` (`remanded_partial`) and refreshed UI to confirm remand ruling. |
| W6.1 | [`W6-01-filed.jpg`](W6-01-filed.jpg) | `#/requests/:id` | W6 dynamic acceptance Step 1: filed new request to `doi-blm` (runtime `request_id` unknown prior to run). |
| W6.2 | [`W6-02-fee-tolled.jpg`](W6-02-fee-tolled.jpg) | `#/requests/:id` | W6 Step 2: selector-matched `fee_estimated` (`$240.00` via `match: {account_id, component_id: "doi-blm", state: "submitted"}`) tolled the runtime request. |
| W6.3 | [`W6-03-scope-narrowed.jpg`](W6-03-scope-narrowed.jpg) | `#/requests/:id` | W6 Step 3: narrowed date window & record types in GUI, dropping recalculated fee `<= $35.00`, moving to `simple` track, and resuming clock in `acknowledged`. |
| W6.4 | [`W6-04-final-release.jpg`](W6-04-final-release.jpg) | `#/requests/:id` | W6 Step 4: selector-matched final `release_issued` completed request (`completed_with_withholdings`) and served verified PDF disclosure preview. |
| W6.5 | [`W6-05-mail-inbox.jpg`](W6-05-mail-inbox.jpg) | Mail 1.3.0 Web Host | Published FoilDesk CloudEvent notice via `router.publish` to real `Mail 1.3.0` and opened delivered message in Mail's Web Host UI; confirmed HTTP 403 on browser `env.snapshot` attempt and `0` console errors. |
