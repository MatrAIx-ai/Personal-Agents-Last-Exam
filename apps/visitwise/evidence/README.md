# Visitwise v1 delivery evidence

This is the delivery evidence index for Visitwise v1, milestone M1 of the [approved plan](../../../proposals/environment/visitwise.md) (PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470), approved 2026-12-14 at `d7261b9`). It follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and the four sections of [`docs/review/app-implementation-checklist.md`](../../../docs/review/app-implementation-checklist.md). Every result below was produced at one App code commit, `2583312df7647090d07d58a947533badfedd836f`, from a clean clone or `git archive` of it. The evidence files under `evidence/sequences/`, `evidence/runs/` and `evidence/dependencies/` were added afterwards in one commit that changes nothing else.

## Pinned revisions and environment

| Item | Value |
| :--- | :--- |
| App code | commit `2583312df7647090d07d58a947533badfedd836f` (App 1.0.0, Core API 1.2.0, public runtime 1.6.0); package sha256 `3bfeb9ff7931dddd93fd5e8b56fa070c3c305abe95bac3113fcc3701a75d6d8a` from `app:verify` on both Nodes. `evidence/` is inside the package, so `app:verify` on the evidence commit gives a different hash; check out the code commit to reproduce this one |
| Base runtime | `upstream/main` `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, the merge base of this branch |
| Approved plan | `d7261b9` (approval 2026-12-14). The plan text is unchanged. The data-scope change we proposed in review (reviews, hours, closures and plans synthetic; no Zocdoc counts) has not been answered yet; it is recorded in the [App README](../README.md#deviations-from-the-approved-plan) |
| Dependency | Mail 1.3.0 at `examples/apps/mail`, registered with Visitwise in [`visitwise.registry.json`](../../../visitwise.registry.json) |
| Delivered seed | [`seeds/seed-1.json`](../seeds/seed-1.json), 1,590,912 B, sha256 `c9a0391fd04d679ec99e8efe6b3ce8f073ecbb8cc57fae4c5d51912f97b00e15`, clock `2026-11-18T09:00:00-08:00`, account `acct-patient-001` (the Lin household, synthetic), zone `America/Los_Angeles` |
| Node | v22.24.0 on the host; v18.20.8 in `node:18-bookworm` |
| Browser | Chromium 141.0.7390.37 (headless) with Playwright 1.56.1 in `mcr.microsoft.com/playwright:v1.56.1-noble@sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a`; details in [`runs/README.md`](runs/README.md) |
| Viewport | 1920 × 1080 for the layout pairs; 1600 × 1000 for the sequences |

## Results

| Check | Command (from the repository root unless noted) | Result |
| :--- | :--- | :--- |
| App-only business tests | `cd apps/visitwise && npm test` | 61/61 pass on Node 22 and Node 18 ([`runs/npm-test-node22.log`](runs/npm-test-node22.log), [`node18`](runs/npm-test-node18.log)) |
| Walkthrough | `cd apps/visitwise && npm run example` | passes; output byte-identical on Node 22 and Node 18 ([`runs/example-and-schemas.log`](runs/example-and-schemas.log)) |
| Tools and schemas | `cd apps/visitwise && npm run check:tools`; `npm run contracts:check` | 19 tools and three generated schemas match; contract copies match |
| Real Core verification | `npm run app:verify -- --app apps/visitwise --with examples/apps/mail --output <file>` | 53/53 checks pass on Node 22 and Node 18 ([`runs/verify-node22.json`](runs/verify-node22.json), [`runs/verify-node18.json`](runs/verify-node18.json)) |
| Real MCP tests | `node --test apps/visitwise/tests/mcp/core.test.cjs apps/visitwise/tests/mcp/mail.test.cjs` | 12/12 pass on Node 22 and Node 18, 7 of them the Mail tests ([`runs/mcp-test-node22.log`](runs/mcp-test-node22.log), [`node18`](runs/mcp-test-node18.log)) |
| Mail delivery | `node apps/visitwise/examples/deliver-to-mail.cjs <case>` | all five cases behave as recorded: `allowed` committed with one Mail message; `no_grant` `recipient_not_authorized`, `mail_absent` `recipient_unavailable` and `incompatible_contract` rejected; `unknown_ack` `receiver_unconfirmed`. Mail is unchanged and the booking stays booked in every refusal ([`dependencies/mail-booking.md`](dependencies/mail-booking.md)) |
| CI `public-runtime` equivalent | `node runtime/ci/select-apps.cjs . <base>`, then `node runtime/ci/verify-submissions.cjs . <out> <base>` | `select-apps` gives `{"full":false,"ids":["visitwise"]}`; `verify-submissions` PASS on Node 22 and Node 18 ([`runs/ci-checks.log`](runs/ci-checks.log), [`runs/ci-node22/`](runs/ci-node22/), [`runs/ci-node18/`](runs/ci-node18/)) |
| CI `base-runtime-compatibility` equivalent | `node <trusted-base>/runtime/ci/verify-submissions.cjs <candidate> <out> <base>` | PASS with the validator from base `2fab224d` ([`runs/ci-base-runtime/`](runs/ci-base-runtime/)) |
| Browser acceptance | `node --test apps/visitwise/tests/browser/gui.test.cjs` in the browser image (see [`runs/README.md`](runs/README.md)) | 19/19 pass in each of two runs (30 min 45 s each); 13 sequences, 118 steps, 108 screenshots ([`sequences/README.md`](sequences/README.md)); 0 accessibility failures; page-ready times 0.9–2.9 s ([`runs/page-load-seed-1.json`](runs/page-load-seed-1.json)) |
| Control sweep | browser test `control sweep` | 359 actions, 0 failed; 8 disabled and 14 out-of-scope controls listed; no console errors; `env.*` through `/api/call` refused with 403 ([`sequences/control-sweep/report.md`](sequences/control-sweep/report.md)) |
| Layout comparison | see [`layout/README.md`](layout/README.md) | all 5 pairs scored on seed 1; average 0.94 against the 0.50 pass mark: **pass** (home 1.00, results 0.99, provider 0.76, specialties 0.99, specialty-city 0.96) |
| Wording audit | `python3 -I apps/visitwise/evidence/layout/wording-audit.py <captures> apps/visitwise/gui [rendered.txt]` | clean: no GUI string, and no line of 357 rendered seed-1 pages, shares 4 or more consecutive words or a distinctive name with the Zocdoc captures ([`layout/wording-audit.txt`](layout/wording-audit.txt)) |
| Seed rebuild and realism | `cd apps/visitwise && node tools/generate-seeds.cjs --seed 1 --check` | all realism rules hold on the committed seed. With the contributor's raw files (`--raw`) it also rebuilds identical bytes, holds k ≥ 3 and the roster rule (smallest k 3, smallest roster k 3), recomputes k on the union of every committed file and example picture (smallest 3, no fact beyond the page), and finds 0 leak and 0 wording hits. Without them those checks are skipped and the tool says so |
| Coverage | `cd apps/visitwise && node tools/coverage.cjs --check` | 29/29 cross-checks; Core `loaded` 4,425 = seed records ([`coverage/seed-1.md`](coverage/seed-1.md)) |
| Real-data report | `cd apps/visitwise && node tools/real-data.cjs --check` | `check_real_data.py` fails only on the 5 kinds Zocdoc publishes that we did not collect (carriers, plans, weekly hours, closures, reviews), as the proposed, not yet agreed, exception requires; `real-data.cjs --check` exits 0 only when those 10 structural failures (no collection date, no local collection statistics) are the only ones. Advisory notes are explained in the report ([`data/real-data-report.md`](data/real-data-report.md), [HTML](data/real-data-report.html)) |
| Data builds | `cd apps/visitwise && node tools/build-geo.cjs --census <raw>/census --check && node tools/build-cms.cjs --cms <raw>/cms --work <raw>/visitwise-work --check` | identical bytes (needs the raw files, which stay on the contributor's machine; [`../data/PROVENANCE.md`](../data/PROVENANCE.md)) |
| Leak check | `cd apps/visitwise && node tools/leak-check.cjs --parsed <raw>/cms/parsed.jsonl .` | 0 hits over every committed text file of the package (needs the local CMS parse; pictures were checked by eye) |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Search: specialty, ZIP, plan, language and one day, one result list feeding the list and the map; sort and paging (approved success case: pediatrics, 90034, 5 miles, `cobaltcare-ppo-silver`, Mandarin, Saturday gives the same 4 providers, soonest first) | Required (M1) | [`layout/shots-ref/home.jpg`](layout/shots-ref/home.jpg) and [`results.jpg`](layout/shots-ref/results.jpg), from `zocdoc.com/` and `zocdoc.com/search?…`, 2026-12-18; pairs `home` and `results` | [`sequences/search/`](sequences/search/steps.md): steps 1–9 the search flow; 10–14 the approved example by clicks (4 providers soonest first, 4 pins, equal to an Agent `visitwise.search`; prv-0034 absent) | `tests/workflows/search.cjs` (the proposal example, list and map agree, plan dates on the visit date); coverage cross-check "proposal search example" on seed 1 | N/A (read) | [`coverage/seed-1.md`](coverage/seed-1.md) | **Pass.** Layout `home` 1.00, `results` 0.99 |
| Search refusals: a provider who stopped taking the plan last month is absent; an unknown plan is `not_found`; a range over 14 days is `invalid_date_range` (approved error cases) | Required (M1) | N/A (error states) | [`sequences/refusals/`](sequences/refusals/steps.md) steps 1–2 (unknown plan, 15-day range, by address); [`sequences/search/`](sequences/search/steps.md) step 14 (the provider who left the plan) | `tests/workflows/search.cjs`: "search: a provider who stopped taking the plan last month is absent; unknown ids are not_found", "search: invalid_date_range for reversed or longer-than-14-day ranges; 14 days is allowed" | Nothing written; run version unchanged | N/A | **Pass** |
| Specialty directory and one specialty in the metro | Required (M1) | [`layout/shots-ref/specialties.jpg`](layout/shots-ref/specialties.jpg) and [`specialty-city.jpg`](layout/shots-ref/specialty-city.jpg), from `zocdoc.com/specialty` and `zocdoc.com/pediatricians/los-angeles-…`, 2026-12-18; pairs `specialties` and `specialty-city` | [`sequences/navigation/`](sequences/navigation/steps.md); control sweep | `tests/workflows/search.cjs` (`specialties.*`) | N/A (read) | Specialty counts in [`coverage/seed-1.md`](coverage/seed-1.md#specialties) | **Pass.** Layout `specialties` 0.99, `specialty-city` 0.96 |
| Provider profile and availability: the sheet over the results, locations, plans by date, reviews, a week of slots by location; a hold made 12 minutes earlier reads `open` again (approved success case) | Required (M1) | [`layout/shots-ref/provider.jpg`](layout/shots-ref/provider.jpg), from `zocdoc.com/doctor/<clinician-slug>`, 2026-12-18; pair `provider` | [`sequences/profile-availability/`](sequences/profile-availability/steps.md): steps 1–9 the profile; 10–13 a hold, Infra moves the clock 12 minutes, the time is open again and `holds.get` reads expired | `tests/workflows/availability.cjs` | N/A (read) | Reviews by month in [`coverage/seed-1.md`](coverage/seed-1.md) | **Pass.** Layout `provider` 0.76 |
| Availability refusals: an unknown provider is `not_found`; a range over 14 days is `invalid_date_range`; nothing is written (approved error cases) | Required (M1) | N/A | [`sequences/refusals/`](sequences/refusals/steps.md) steps 3–4 (unknown clinician page; the profile keeps to 14 days). The MCP refusals are shown in step 5 and covered by tests only | `tests/workflows/availability.cjs`: "availability: not_found and invalid_date_range write nothing" | Nothing written; run version unchanged | N/A | **Pass.** `providers.availability` `not_found` and `invalid_date_range` are MCP and business tests only: a valid GUI link cannot produce them |
| Hold and book for self and for a dependent (for self: the bookings for Hui in `slot-taken`, `hold-expired` and `stale-two-tabs`; for a dependent: Mia, booked by her guardian with her plan on the visit date and intake answers; one notice to the guardian, delivered to Mail (approved success case) | Required (M1) | N/A: Zocdoc's booking step needs a real request to a practice, so it was not captured | [`sequences/book-dependent/`](sequences/book-dependent/steps.md) | `tests/workflows/booking.cjs`, `tests/workflows/notices.cjs`; `tests/mcp/core.test.cjs`, `tests/mcp/mail.test.cjs` | Appointment, notice and Mail record: [`dependencies/mail-booking.md`](dependencies/mail-booking.md); sequence steps 8–12 (Infra reads the outbox, Router receipt, the Mail message) | N/A | **Pass.** Local commit, Router receipt and Mail record are reported separately |
| Slot taken by a `slot.closed` event between hold and book: `slot_unavailable` with three alternatives, no appointment (approved error case) | Required (M1) | N/A | [`sequences/slot-taken/`](sequences/slot-taken/steps.md) | `tests/workflows/events.cjs`, `tests/mcp/core.test.cjs` | No appointment; the GUI's three times equal the App's `Alternatives`; the message and `holds.get` give `Reason: taken` | N/A | **Pass** (steps 1–6) |
| Hold expired; out of network then self-pay; other booking refusals | Required (M1) | N/A | [`sequences/hold-expired/`](sequences/hold-expired/steps.md), [`sequences/out-of-network-self-pay/`](sequences/out-of-network-self-pay/steps.md), [`sequences/error-codes/`](sequences/error-codes/steps.md) | `tests/workflows/booking.cjs` | Receipts and hold states (`holds.get`) in each `steps.md` | N/A | **Pass.** `error-codes` steps 4–7 are the App's real replies by clicks; steps 8–13 inject replies through the test bridge, as the sequence says |
| Stale form in a second tab, duplicate submit and a lost reply resent with the same `request_id` | Required (checklist) | N/A | [`sequences/stale-two-tabs/`](sequences/stale-two-tabs/steps.md), [`sequences/duplicate-retry/`](sequences/duplicate-retry/steps.md) | `tests/mcp/core.test.cjs` | `stale_version`, then the reloaded write; one appointment for repeated sends | N/A | **Pass** |
| Independent changes while a page is open: Infra events and an Agent write | Required (checklist) | N/A | [`sequences/independent-update/`](sequences/independent-update/steps.md) | `tests/workflows/events.cjs` | Receipts per event | N/A | **Pass.** An Agent write shows on the next read (tab return or reload), not pushed to an open page |
| Reload, back/forward and direct visits; unknown ids; the Mail deep link | Required (checklist) | N/A | [`sequences/navigation/`](sequences/navigation/steps.md) | browser tests | N/A | N/A | **Pass** (steps 1–19) |
| Saved providers | Required (M1) | N/A | [`sequences/saved/`](sequences/saved/steps.md) | `tests/workflows/household.cjs` | Receipts in `steps.md` | N/A | **Pass** |
| Denied requests: `env.*` through `/api/call`; Agent denied every management operation | Required (checklist) | N/A | browser test "no management access" | `tests/mcp/core.test.cjs` | Denied; version unchanged ([`sequences/control-sweep/denials.json`](sequences/control-sweep/denials.json); `app:verify`) | N/A | **Pass** |
| Every control responds; no console errors; no stray `null`/`undefined`/`NaN`; accessibility basics | Required (checklist) | N/A | [`sequences/control-sweep/report.md`](sequences/control-sweep/report.md) | browser tests | N/A | N/A | **Pass.** 359 actions, 0 failed; 0 accessibility failures |
| Seed 1 coverage, 2025-01-01..2026-12-31, and real-data provenance | Required (M1) | N/A | N/A | `generate-seeds --check`, `coverage.cjs --check`, `real-data.cjs --check` | Seed sha256 `c9a0391f…`; Core `loaded` 4,425 | [`coverage/seed-1.md`](coverage/seed-1.md), [`data/real-data-report.md`](data/real-data-report.md), [`../data/PROVENANCE.md`](../data/PROVENANCE.md) | **Pass, with an open review decision.** Coverage 29/29; k ≥ 3 on every committed fact. The real-data check fails only on the 5 published kinds we proposed not to collect; the reviewer has not answered that proposal (README Deviations) |
| Reschedule, cancellation and fees, practice-side events, reminders | Deferred (M2) | N/A | N/A | N/A | N/A | N/A | Not applicable in v1 |
| Insurance and household changes, writing reviews, ICS export, seeds 2 and 3, the optional Calendar, Contacts and Files demonstrations | Deferred (M3) | N/A | N/A | N/A | N/A | N/A | Not applicable in v1 |

## Layout pairs

The approved plan names the pairs `home`, `results`, `provider` and `specialty`, plus `reviews` and `book-step` when they qualify. [`layout/README.md`](layout/README.md) has the scores, the commands, the facts compared and a by-eye note for each pair.

| Pair | Status | Reason |
| :--- | :--- | :--- |
| `home`, `results`, `provider` | Scored | Public pages, captured signed out |
| `specialty` | Scored as two pairs: `specialties` (the directory) and `specialty-city` (pediatricians in Los Angeles) | Zocdoc has both pages, and both are in v1 |
| `reviews` | N/A, reviewed within `provider` | Signed out, Zocdoc shows reviews inside the profile, with no page of its own |
| `book-step` | N/A | Reaching it holds a real appointment at a real practice, which the plan rules out |
| Confirmation, appointment list, intake, review writing, account and household | N/A | They need a real booking, a completed visit or a signed-in patient account (approved plan) |

The workflows that have no reference page are listed in the index above with "N/A" in the reference column. Their implemented sequences are still recorded.

## Reference captures

The five reference pages are Zocdoc's public pages, saved signed out on 2026-12-18 between 01:24 and 01:52 PST as MHTML ("Save as, Webpage, Single File"). They were saved from the author's own Chrome session, as the plan's reference procedure allows.
- One search was submitted, to reach the results page: a pediatrician for a pediatric consultation near ZIP 90034 with the Aetna PPO plan.
- No slot, review or booking control was clicked, and nothing was sent to a practice.
- A device check appeared on the home page and cleared on its own, without any input.
- Nothing from these pages is in the App or its seed. They were used only to measure layout and to check that no wording was copied.

[`layout/README.md`](layout/README.md) gives each page's URL, capture time and hash.

The MHTML files are not in this repository. They are kept on the author's machine and are available to reviewers on request.

The repository holds rendered reference screenshots in [`layout/shots-ref/`](layout/shots-ref/), with every clinician's name, portrait, address, phone, review, rating and count, the insurer logos and the maps covered. Insurer names in the provider's plan list, Zocdoc's logo, its page chrome and its hero illustration stay readable. Zocdoc's Terms of Use (§12) forbid republishing its content, and the clinicians are real people, so nothing that identifies a clinician is readable. They are screenshots of zocdoc.com, © Zocdoc, Inc., included only as review evidence for the layout comparison. They are not licensed for reuse and not under the package's licences, and we will remove them on request.

## Integrations

| Connection | Kind | Evidence | Result |
| :--- | :--- | :--- | :--- |
| Mail 1.3.0, `channel.email` through the Messaging Router | Required, delivered (M1) | [`dependencies/mail-booking.md`](dependencies/mail-booking.md), [`mail-booking.traces.json`](dependencies/mail-booking.traces.json); `tests/mcp/mail.test.cjs`; sequence `book-dependent` | Allowed delivery reaches the guardian's inbox and is read back by the Mail Agent; duplicate and conflict retries; `recipient_not_authorized`, `recipient_unavailable`, `incompatible_contract` and an unconfirmed acknowledgement each leave Mail unchanged and the booking booked |
| Calendar, Contacts, Files | Optional (M3) | N/A | Not declared in v1 |

## Out-of-scope controls in v1

Controls for later milestones are visible but disabled, with `aria-disabled="true"` and the hint "Not available in this version. Coming in a later version." [`../gui/README.md`](../gui/README.md#not-in-v1) lists every one:
- Reschedule and Cancel visit (M2);
- Household and insurance (M3);
- Help, For practices, Directions and Sign out (no milestone).

Writing reviews, reminders, ICS export and practice-side events are not shown at all.

## Remaining work

See the App README's [Remaining work](../README.md#remaining-work).
