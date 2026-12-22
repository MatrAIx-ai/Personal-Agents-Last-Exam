# Visitwise v2 delivery evidence

This is the delivery evidence index for Visitwise v2: milestone M1 of the [approved plan](../../../proposals/environment/visitwise.md) (PR [#470](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470), approved 2026-12-14 at `d7261b9`), revised after the [implementation review of 2026-12-21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/470#issuecomment-7909494753). It follows [`docs/submission-evidence.md`](../../../docs/submission-evidence.md) and the four sections of [`docs/review/app-implementation-checklist.md`](../../../docs/review/app-implementation-checklist.md). Every result below was produced at one App code commit, `TBD-CODE-COMMIT`, from a clean clone or `git archive` of it. The evidence files under `evidence/sequences/`, `evidence/runs/` and `evidence/dependencies/` were added afterwards in one commit that changes nothing else.

**What changed since v1.** The data model now carries the public facts Zocdoc publishes, and the pages now follow the review's by-eye notes. Each item of the review maps to a row of the index below:
- the language filter;
- visit history in words;
- 390 px;
- the specialty rows' accepted plans and "Next available";
- the 72-specialty directory;
- the home page's lower sections and link footer;
- the pager gap mark;
- photographs;
- full-page references.

This version runs on a dev seed built from the five pages saved on 2026-12-18. The county-wide region seeds wait for the reviewer's answer on the collection method ([App README, Remaining work](../README.md#remaining-work)).

## Pinned revisions and environment

| Item | Value |
| :--- | :--- |
| App code | commit `TBD-CODE-COMMIT` (App 2.0.0, Core API 1.2.0, public runtime 1.6.0); package sha256 `TBD-PACKAGE-SHA` from `app:verify` on both Nodes. `evidence/` is inside the package, so `app:verify` on the evidence commit gives a different hash; check out the code commit to reproduce this one |
| Base runtime | `upstream/main` `2fab224d1a6fe66cf64ad4e5c1882ff47be5335a`, the merge base of this branch. Base compatibility is also checked against the current `upstream/main` `TBD-MAIN` |
| Approved plan | `d7261b9` (approval 2026-12-14). The plan text is unchanged. The revised scope agreed on 2026-12-21 is recorded in the [App README](../README.md#deviations-from-the-approved-plan) and `contribution/dataset.json`. The collection method is still an open review decision |
| Dependency | Mail 1.3.0 at `examples/apps/mail`, registered with Visitwise in [`visitwise.registry.json`](../../../visitwise.registry.json) |
| Delivered seed | [`seeds/seed-1.json`](../seeds/seed-1.json), the dev seed: 365,095 B, sha256 `70373e9e5a55d1562a49c899ad345064ba2d24d96eb5d840bca14372dec6992a`, clock `2026-12-19T09:00:00-08:00`, account `acct-patient-001` (the Lin household, synthetic), zone `America/Los_Angeles`, metro `la-county` |
| Node | v22.24.0 on the host; v18.20.8 in `node:18-bookworm` |
| Browser | Chromium 141.0.7390.37 (headless) with Playwright 1.56.1 in `mcr.microsoft.com/playwright:v1.56.1-noble@sha256:f1e7e01021efd65dd1a2c56064be399f3e4de00fd021ac561325f2bfbb2b837a`; details in [`runs/README.md`](runs/README.md) |
| Viewport | 1920 × 1080, 1280 × 800 and 390 × 844 for the layout pairs; 1600 × 1000 for the sequences; 390 × 844 for the phone-width test |

## Results

| Check | Command (from the repository root unless noted) | Result |
| :--- | :--- | :--- |
| App-only business tests | `cd apps/visitwise && npm test` | TBD/75 pass on Node 22 and Node 18 ([`runs/npm-test-node22.log`](runs/npm-test-node22.log), [`node18`](runs/npm-test-node18.log)) |
| Walkthrough | `cd apps/visitwise && npm run example` | passes; output byte-identical on Node 22 and Node 18 ([`runs/example-and-schemas.log`](runs/example-and-schemas.log)) |
| Tools and schemas | `cd apps/visitwise && npm run check:tools`; `npm run contracts:check` | 19 tools and three generated schemas match; contract copies match (TBD) |
| Real Core verification | `npm run app:verify -- --app apps/visitwise --with examples/apps/mail --output <file>` | TBD/53 checks pass on Node 22 and Node 18, app_version 2.0.0 ([`runs/verify-node22.json`](runs/verify-node22.json), [`runs/verify-node18.json`](runs/verify-node18.json)) |
| Real MCP tests | `node --test apps/visitwise/tests/mcp/core.test.cjs apps/visitwise/tests/mcp/mail.test.cjs` | TBD/12 pass on Node 22 and Node 18 ([`runs/mcp-test-node22.log`](runs/mcp-test-node22.log), [`node18`](runs/mcp-test-node18.log)) |
| Mail delivery | `node apps/visitwise/examples/deliver-to-mail.cjs <case>` | all six cases behave as recorded (TBD): `allowed` committed with one Mail message; `plan_changed` delivers the plan-change notice after the `plan_dropped` event, with no visit reason in it; `no_grant` `recipient_not_authorized`, `mail_absent` `recipient_unavailable` and `incompatible_contract` rejected; `unknown_ack` `receiver_unconfirmed`. Mail is unchanged and the booking stays booked in every refusal ([`dependencies/mail-booking.md`](dependencies/mail-booking.md)) |
| CI `public-runtime` equivalent | `node runtime/ci/select-apps.cjs . <base>`, then `node runtime/ci/verify-submissions.cjs . <out> <base>` | `select-apps` gives TBD; `verify-submissions` TBD on Node 22 and Node 18 ([`runs/ci-checks.log`](runs/ci-checks.log), [`runs/ci-node22/`](runs/ci-node22/), [`runs/ci-node18/`](runs/ci-node18/)) |
| CI `base-runtime-compatibility` equivalent | `node <trusted-base>/runtime/ci/verify-submissions.cjs <candidate> <out> <base>` | TBD with the validator from base `2fab224d` and from current `upstream/main` `TBD-MAIN` ([`runs/ci-base-runtime/`](runs/ci-base-runtime/)) |
| Browser acceptance | `node --test apps/visitwise/tests/browser/gui.test.cjs` in the browser image (see [`runs/README.md`](runs/README.md)) | TBD in each of two runs; 1 `todo`: "every seed", until the region seeds exist (README Remaining work); TBD sequences, steps and screenshots ([`sequences/README.md`](sequences/README.md)); TBD accessibility failures; page-ready times TBD ([`runs/page-load-seed-1.json`](runs/page-load-seed-1.json)) |
| Control sweep | browser test `control sweep` | TBD actions, TBD failed; TBD disabled and TBD out-of-scope controls listed; no console errors; `env.*` through `/api/call` refused with 403 ([`sequences/control-sweep/report.md`](sequences/control-sweep/report.md)) |
| Layout comparison | see [`layout/README.md`](layout/README.md) | 5 pairs at 1920 and 1280 and 4 at 390 (Zocdoc's saved profile lays out nothing below 1,024 px), on the dev seed; averages TBD / TBD / TBD at 1920 / 1280 / 390 against the 0.50 pass mark |
| Wording audit | `python3 -I apps/visitwise/evidence/layout/wording-audit.py <captures> apps/visitwise/gui [rendered.txt [seed.json]]` | TBD: no GUI string, and no line of TBD rendered dev-seed pages, shares 4 or more consecutive words or a distinctive name with the Zocdoc captures. Public facts copied from the source are exempt by seed field, and dates are masked (rules in the audit's header) ([`layout/wording-audit.txt`](layout/wording-audit.txt)) |
| Seed rebuild | `cd apps/visitwise && node tools/build-seeds.cjs --raw <raw> --dev --single --check` | The dev seed `seeds/seed-1.json` (365,095 B, sha256 `70373e9e…`), its events and provenance sidecar, `data/specialties.json`, `data/visit-reasons.json`, `data/regions.json` and the 25 photos rebuild byte for byte from the five saved pages and the CMS file, with no network. The clock in `data/clock.json` equals the seed's, the registry's and `fixtures/clock.json`'s. No rewrite shares more than 4 words in a row with its original, and all 18 offices lie on land on the county map. Needs the raw files, which stay on the contributor's machine. |
| Coverage | `cd apps/visitwise && node tools/coverage.cjs --check` | 31/31 cross-checks; Core `loaded` 606 = seed records ([`coverage/seed-1.md`](coverage/seed-1.md)) |
| Real-data report | `cd apps/visitwise && node tools/real-data.cjs --check` | `check_real_data: PASS`, nothing stale. Records: 24 `real`, 90 `mixed`, 492 `synthetic`. The three drawn examples are in [`data/examples/`](data/examples/). Advisory notes are explained in the report ([`data/real-data-report.md`](data/real-data-report.md), [HTML](data/real-data-report.html)). |
| Data builds | `cd apps/visitwise && node tools/build-geo.cjs --census <raw>/census --check && node tools/build-cms.cjs --cms <raw>/cms --work <raw>/visitwise-work --check` | Identical bytes: the county map `gui/src/geo/la-county.js`, v1's `la-westside.js`, `data/zcta.json`, `data/slices.json` and the CMS working files in the raw folder. Needs the raw files, which stay on the contributor's machine ([`../data/PROVENANCE.md`](../data/PROVENANCE.md)). |
| Leak check | `cd apps/visitwise && node tools/leak-check.cjs --raw <raw>` | 0 hits in 256 committed text files. The household has no real person in it; no 8-word run of a saved review or About text appears; no session value or local path appears. Needs the raw files. |

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Search: specialty, ZIP, plan, language and one day, one result list feeding the list and the map; sort and paging (approved success case, with the dev seed's values picked by query: pediatricians near 90034, plan `aetna-ppo`, Farsi, Saturday 2026-12-26, giving the same providers soonest first by clicks and by `visitwise.search`) | Required (M1) | [`layout/shots-ref/home.jpg`](layout/shots-ref/home.jpg) and [`results.jpg`](layout/shots-ref/results.jpg), from `zocdoc.com/` and `zocdoc.com/search?…`, 2026-12-18; pairs `home` and `results` | [`sequences/search/`](sequences/search/steps.md): steps TBD: the search flow, then the approved example by clicks, equal to an Agent `visitwise.search` | `tests/workflows/search.cjs` (the proposal example, list and map agree, plan dates on the visit date); coverage cross-check "proposal search example" on seed 1 | N/A (read) | [`coverage/seed-1.md`](coverage/seed-1.md) | **TBD.** Layout `home` TBD, `results` TBD |
| Search refusals: a provider who stops taking the plan (Infra event `visitwise.provider.plan_dropped`, effective that day; Zocdoc publishes no plan dates) is absent and the household's later visit is flagged; an unknown plan is `not_found`; a range over 14 days is `invalid_date_range` (approved error cases) | Required (M1) | N/A (error states) | [`sequences/refusals/`](sequences/refusals/steps.md) steps 1–2 (unknown plan, 15-day range, by address); [`sequences/search/`](sequences/search/steps.md) steps TBD (the provider who drops the plan) | `tests/workflows/search.cjs`: the plan-drop and unknown-id tests in `tests/workflows/search.cjs` and `events.cjs`, "search: invalid_date_range for reversed or longer-than-14-day ranges; 14 days is allowed" | Nothing written; run version unchanged | N/A | **Pass** |
| Specialty directory and one specialty in the metro | Required (M1) | [`layout/shots-ref/specialties.jpg`](layout/shots-ref/specialties.jpg) and [`specialty-city.jpg`](layout/shots-ref/specialty-city.jpg), from `zocdoc.com/specialty` and `zocdoc.com/pediatricians/los-angeles-…`, 2026-12-18; pairs `specialties` and `specialty-city` | [`sequences/navigation/`](sequences/navigation/steps.md); control sweep | `tests/workflows/search.cjs` (`specialties.*`) | N/A (read) | Specialty counts in [`coverage/seed-1.md`](coverage/seed-1.md#specialties) | **TBD.** Layout `specialties` TBD, `specialty-city` TBD |
| Provider profile and availability: the sheet over the results, locations, plans by date, reviews, a week of slots by location; a hold made 12 minutes earlier reads `open` again (approved success case) | Required (M1) | [`layout/shots-ref/provider.jpg`](layout/shots-ref/provider.jpg), from `zocdoc.com/doctor/<clinician-slug>`, 2026-12-18; pair `provider` | [`sequences/profile-availability/`](sequences/profile-availability/steps.md): steps 1–9 the profile; 10–13 a hold, Infra moves the clock 12 minutes, the time is open again and `holds.get` reads expired | `tests/workflows/availability.cjs` | N/A (read) | Reviews by month in [`coverage/seed-1.md`](coverage/seed-1.md) | **TBD.** Layout `provider` TBD |
| Availability refusals: an unknown provider is `not_found`; a range over 14 days is `invalid_date_range`; nothing is written (approved error cases) | Required (M1) | N/A | [`sequences/refusals/`](sequences/refusals/steps.md) steps 3–4 (unknown clinician page; the profile keeps to 14 days). The MCP refusals are shown in step 5 and covered by tests only | `tests/workflows/availability.cjs`: "availability: not_found and invalid_date_range write nothing" | Nothing written; run version unchanged | N/A | **Pass.** `providers.availability` `not_found` and `invalid_date_range` are MCP and business tests only: a valid GUI link cannot produce them |
| Hold and book for self and for a dependent (for self: the bookings for Hui in `slot-taken`, `hold-expired` and `stale-two-tabs`; for a dependent: Mia, booked by her guardian with her plan on the visit date and intake answers; one notice to the guardian, delivered to Mail (approved success case) | Required (M1) | N/A: Zocdoc's booking step needs a real request to a practice, so it was not captured | [`sequences/book-dependent/`](sequences/book-dependent/steps.md) | `tests/workflows/booking.cjs`, `tests/workflows/notices.cjs`; `tests/mcp/core.test.cjs`, `tests/mcp/mail.test.cjs` | Appointment, notice and Mail record: [`dependencies/mail-booking.md`](dependencies/mail-booking.md); sequence steps 8–12 (Infra reads the outbox, Router receipt, the Mail message) | N/A | **Pass.** Local commit, Router receipt and Mail record are reported separately |
| Slot taken by a `slot.closed` event between hold and book: `slot_unavailable` with three alternatives, no appointment (approved error case) | Required (M1) | N/A | [`sequences/slot-taken/`](sequences/slot-taken/steps.md) | `tests/workflows/events.cjs`, `tests/mcp/core.test.cjs` | No appointment; the GUI's three times equal the App's `Alternatives`; the message and `holds.get` give `Reason: taken` | N/A | **Pass** (steps 1–6) |
| Hold expired; out of network then self-pay; other booking refusals | Required (M1) | N/A | [`sequences/hold-expired/`](sequences/hold-expired/steps.md), [`sequences/out-of-network-self-pay/`](sequences/out-of-network-self-pay/steps.md), [`sequences/error-codes/`](sequences/error-codes/steps.md) | `tests/workflows/booking.cjs` | Receipts and hold states (`holds.get`) in each `steps.md` | N/A | **Pass.** `error-codes` steps 4–7 are the App's real replies by clicks; steps 8–13 inject replies through the test bridge, as the sequence says |
| Stale form in a second tab, duplicate submit and a lost reply resent with the same `request_id` | Required (checklist) | N/A | [`sequences/stale-two-tabs/`](sequences/stale-two-tabs/steps.md), [`sequences/duplicate-retry/`](sequences/duplicate-retry/steps.md) | `tests/mcp/core.test.cjs` | `stale_version`, then the reloaded write; one appointment for repeated sends | N/A | **Pass** |
| Independent changes while a page is open: Infra events and an Agent write | Required (checklist) | N/A | [`sequences/independent-update/`](sequences/independent-update/steps.md) | `tests/workflows/events.cjs` | Receipts per event | N/A | **Pass.** An Agent write shows on the next read (tab return or reload), not pushed to an open page |
| Reload, back/forward and direct visits; unknown ids; the Mail deep link | Required (checklist) | N/A | [`sequences/navigation/`](sequences/navigation/steps.md) | browser tests | N/A | N/A | **Pass** (steps 1–19) |
| Saved providers | Required (M1) | N/A | [`sequences/saved/`](sequences/saved/steps.md) | `tests/workflows/household.cjs` | Receipts in `steps.md` | N/A | **Pass** |
| Denied requests: `env.*` through `/api/call`; Agent denied every management operation | Required (checklist) | N/A | browser test "no management access" | `tests/mcp/core.test.cjs` | Denied; version unchanged ([`sequences/control-sweep/denials.json`](sequences/control-sweep/denials.json); `app:verify`) | N/A | **Pass** |
| Every control responds; no console errors; no stray `null`/`undefined`/`NaN`; accessibility basics | Required (checklist) | N/A | [`sequences/control-sweep/report.md`](sequences/control-sweep/report.md) | browser tests | N/A | N/A | **TBD.** TBD actions, TBD failed; TBD accessibility failures |
| Review item 3: the language filter offers exactly the languages spoken in the seed, with counts; Farsi reaches its speakers | Required (12-21 review) | N/A | [`sequences/language-filter/`](sequences/language-filter/steps.md) | `tests/workflows/listing.cjs`; browser test "language filter" | N/A (read) | N/A | **TBD** |
| Review item 4: visit history in words, no raw codes | Required (12-21 review) | N/A | [`sequences/history-text/`](sequences/history-text/steps.md) | browser test "visit history in words" | N/A (read) | N/A | **TBD** |
| Every page at 390 px: laid out at the window's width, a Menu button, nothing cut off | Required (12-21 review) | [`layout/shots-ref/*-390.jpg`](layout/shots-ref/) | [`sequences/phone-width/`](sequences/phone-width/steps.md), [`runs/phone-width-seed-1.json`](runs/phone-width-seed-1.json) | browser test "phone width" | N/A | N/A | **TBD.** Zocdoc's saved profile lays out nothing below 1,024 px, so `provider` has no 390 pair |
| Specialty page rows: "Accepts …, + N more" and "Next available <date>" to that day | Required (12-21 review) | [`layout/shots-ref/specialty-city.jpg`](layout/shots-ref/specialty-city.jpg) | [`sequences/specialty-rows/`](sequences/specialty-rows/steps.md) | `tests/workflows/listing.cjs`; browser test "specialty page rows" | N/A (read) | N/A | **TBD** |
| The 72-specialty directory in four columns; the home page's lower sections and the link footer on every page | Required (12-21 review) | [`layout/shots-ref/specialties.jpg`](layout/shots-ref/specialties.jpg), [`home.jpg`](layout/shots-ref/home.jpg) | [`sequences/specialty-directory/`](sequences/specialty-directory/steps.md), [`sequences/link-footer/`](sequences/link-footer/steps.md) | browser tests "specialty directory", "link footer" | N/A | N/A | **TBD** |
| The pagers, with the gap mark | Required (12-21 review) | [`layout/shots-ref/results.jpg`](layout/shots-ref/results.jpg) | [`sequences/pager/`](sequences/pager/steps.md) | browser test "pagers" | N/A | N/A | **TBD.** The dev seed's searches are too short for a gap; the fixture shows it |
| Photographs where Zocdoc shows them; the no-photo outline otherwise | Required (12-21 review) | [`layout/shots-ref/provider.jpg`](layout/shots-ref/provider.jpg) | [`sequences/photos/`](sequences/photos/steps.md) | browser test "photos" (src, size, served bytes, sha256, refused paths) | N/A | [`../gui/public/photos/NOTICE.md`](../gui/public/photos/NOTICE.md) | **TBD** |
| Visit reasons tied to an age refuse a patient outside it, at hold and at book | Added in v2 | N/A | browser tests; GUI wording in [`../gui/README.md`](../gui/README.md) | `tests/workflows/booking.cjs` (`patient_not_eligible`) | Nothing written | N/A | **TBD** |
| The catalog split into region seeds | Required (revised scope) | N/A | N/A | browser test "every seed" (`todo` while one seed exists) | N/A | N/A | **Open.** Waits for the reviewer's answer on the collection method |
| Dev seed coverage, 2025-01-01..2026-12-31, and real-data provenance | Required (M1) | N/A | N/A | `build-seeds.cjs --check`, `coverage.cjs --check`, `real-data.cjs --check`, `leak-check.cjs` | Seed sha256 `70373e9e…`; Core `loaded` 606 | [`coverage/seed-1.md`](coverage/seed-1.md), [`data/real-data-report.md`](data/real-data-report.md), [`../data/PROVENANCE.md`](../data/PROVENANCE.md) | **Pass on the dev seed, with an open review decision.** Coverage 31/31; `check_real_data` PASS; 0 leak hits. The county-wide region seeds wait for the reviewer's answer on the collection method (README Remaining work). |
| Reschedule, cancellation and fees, practice-side events, reminders | Deferred (M2) | N/A | N/A | N/A | N/A | N/A | Not applicable in v2 |
| Insurance and household changes, writing reviews, ICS export, seeds 2 and 3, the optional Calendar, Contacts and Files demonstrations | Deferred (M3) | N/A | N/A | N/A | N/A | N/A | Not applicable in v2 |

## Layout pairs

The approved plan names the pairs `home`, `results`, `provider` and `specialty`, plus `reviews` and `book-step` when they qualify. [`layout/README.md`](layout/README.md) has the scores, the commands, the facts compared and a by-eye note for each pair.

| Pair | Status | Reason |
| :--- | :--- | :--- |
| `home`, `results`, `provider` | Scored | Public pages, captured signed out |
| `specialty` | Scored as two pairs: `specialties` (the directory) and `specialty-city` (pediatricians in Los Angeles) | Zocdoc has both pages, and Visitwise has both |
| `reviews` | N/A, reviewed within `provider` | Signed out, Zocdoc shows reviews inside the profile, with no page of its own |
| `book-step` | N/A | Reaching it holds a real appointment at a real practice, which the plan rules out |
| Confirmation, appointment list, intake, review writing, account and household | N/A | They need a real booking, a completed visit or a signed-in patient account (approved plan) |

The workflows that have no reference page are listed in the index above with "N/A" in the reference column. Their implemented sequences are still recorded.

## Reference captures

The five reference pages are Zocdoc's public pages, saved signed out on 2026-12-18 between 01:24 and 01:52 PST as MHTML ("Save as, Webpage, Single File"). They were saved from the author's own Chrome session, as the plan's reference procedure allows.
- One search was submitted, to reach the results page: a pediatrician for a pediatric consultation near ZIP 90034 with the Aetna PPO plan.
- No slot, review or booking control was clicked, and nothing was sent to a practice.
- A device check appeared on the home page and cleared on its own, without any input.
- Since the 12-21 review, the dev seed's public facts come from these pages: the 25 providers' photographs, ratings, review counts, reviewer labels, carriers and profile details. Review and About texts are reworded. The pages are also used to measure layout and to check that no wording was copied.

[`layout/README.md`](layout/README.md) gives each page's URL, capture time and hash.

The MHTML files are not in this repository. They are kept on the author's machine and are available to reviewers on request.

The repository holds full-page reference screenshots in [`layout/shots-ref/`](layout/shots-ref/), rendered offline at 1920, 1280 and 390 px. Redaction follows #633 (`docs/submission-evidence.md:43`; env-real-data rule 12). Business facts stay readable: clinicians' names, credentials and portraits, practices, addresses, phones, maps, ratings and counts, and plans. Reviewers' display names, the text patients wrote, and the location guessed for the saving browser are covered. The layout README gives the counts and the check that nothing covered is still readable. The screenshots are of zocdoc.com, © Zocdoc, Inc., included only as review evidence. They are not licensed for reuse and not under the package's licences, and we will remove them on request.

## Integrations

| Connection | Kind | Evidence | Result |
| :--- | :--- | :--- | :--- |
| Mail 1.3.0, `channel.email` through the Messaging Router | Required, delivered (M1); the plan-change notice added in v2 | [`dependencies/mail-booking.md`](dependencies/mail-booking.md), [`mail-booking.traces.json`](dependencies/mail-booking.traces.json); `tests/mcp/mail.test.cjs`; sequence `book-dependent` | Allowed delivery reaches the guardian's inbox and is read back by the Mail Agent; duplicate and conflict retries; `recipient_not_authorized`, `recipient_unavailable`, `incompatible_contract` and an unconfirmed acknowledgement each leave Mail unchanged and the booking booked |
| Calendar, Contacts, Files | Optional (M3) | N/A | Not declared in v2 |

## Out-of-scope controls in v2

Controls for later milestones are visible but disabled, with `aria-disabled="true"` and the reason. [`../gui/README.md`](../gui/README.md) lists every one:
- Reschedule and Cancel visit (M2);
- Household and insurance (M3);
- the link footer's entries for pages Visitwise doesn't have, shown with "Coming in a later version";
- on the dev seed, paging past the collected reviews and "Show all N insurers" for a provider whose full plan list wasn't saved, each with its reason.

Writing reviews, reminders, ICS export and practice-side events are not shown at all. The control sweep lists every disabled and out-of-scope control it met (TBD).

## Remaining work

See the App README's [Remaining work](../README.md#remaining-work).
