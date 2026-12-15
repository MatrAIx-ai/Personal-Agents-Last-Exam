# Delivery evidence: CivicDesk public comments (environment PR #16)

Evidence index for the runnable version built on real rulemaking records, following `docs/submission-evidence.md`. Every artifact here is produced by a command a reviewer can rerun from the repository root; the commands, versions and expected outcomes are listed with each one. Review evidence is separate from runtime assets and is not part of the App's media bundle.

Versions: runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, civicdesk 2.0.0, Node v24.16.0 (business tests need Node 18+; the GUI capture needs Node 22+ and a local Chrome).

## 1. Business tests and the public verifier

| Artifact | Command | Expected |
| --- | --- | --- |
| App-only business tests | `node --test apps/civicdesk/tests/business.test.cjs` | 10 pass: reads and deadlines in the agency's time zone, seed validation, validation and drafting, the acknowledged submit with its refusals, the real extension event and the other two events, period closing by the clock at 11:59:59 PM Eastern, notices, generated contracts, renderer escaping |
| The three fixtures | `node --test apps/civicdesk/tests/fixtures.test.cjs` | 6 pass: each fixture regenerates byte for byte from the anchor and its profile, validates, stays within 64 assets and 1 MiB, fits with its binding and bundle in one MCP request, and reads and writes as its member |
| Public verifier report (`app-verify.json`) | `npm run app:verify -- --app apps/civicdesk --with examples/apps/mail --output apps/civicdesk/evidence/app-verify.json` | `"passed": true`, 43 checks: discovery and restrictions, history loading, event application and dedup, reset, restart, with Mail co-loaded |
| Event example | `node apps/civicdesk/examples/run.cjs [dana\|marcus\|priya]` | the verifier event plus the schedule apply on the App-only harness; for the delivered fixture the two real December 7 extensions move APHIS-2026-0067 to December 31 and EPA-HQ-OAR-2025-0163 to December 18 |

## 2. Declared App dependency: Mail 1.3.0 (send-only notices)

`mail-notice-trace.json` is written by `node apps/civicdesk/examples/mail-notice.cjs apps/civicdesk/evidence/mail-notice-trace.json` and records 17 checks over real MCP processes (CivicDesk and Mail instances in one run; the Messaging service as a separate publishing process):

- CivicDesk and Mail clocks advanced to the session time with `env.advance_time`; the agent reads the target docket `EPA-HQ-OAR-2025-0163` with its Eastern deadline, drafts an anonymous comment, is refused without the acknowledgment, and submits with it; the comment ID continues the docket's numbering and the tracking number has the platform's form.
- The host-run publisher reads the committed comment over the Agent connection and publishes the receipt notice through Messaging; Mail's record holds the notice unread with the same tracking number (the IDs are in the trace). Publishing itself changes nothing in CivicDesk.
- The receipt returns to the publisher's caller; `comments.status` shows the comment unchanged, with no delivery fields: CivicDesk stores no delivery outcome.
- A publisher configured without a recipient grant is rejected with `recipient_not_authorized`; Mail and CivicDesk are byte-identical before and after, and the comment stays submitted.
- A replay of the same `request_id` returns the first receipt with `duplicate: true`; a new request ID for the same notice deduplicates on the CloudEvents `(source, id)`; Mail's message count does not change.

The Messaging configuration is `examples/router.json` (publisher `civicdesk`, account `acct-dana`, one grant to Mail account `mail-dana` on `channel.email`). The wire schema copy `schemas/router-message.schema.json` is byte-identical to Mail's; `tests/business.test.cjs` validates both notice kinds against it and against `email-payload.schema.json`. Calendar and Files are reached only by the agent's own tools; CivicDesk sends nothing to them.

## 3. Evaluation data coverage (2025-01-01 through 2026-12-31)

`coverage.json` and `coverage.md` (delivered fixture) and `coverage-marcus.*`, `coverage-priya.*` (the further fixtures) are written by `node apps/civicdesk/scripts/coverage-report.cjs [dana|marcus|priya]`. Dates are normalized in `America/New_York`, the zone of every federal deadline. Each record is counted once, in the month of the date it represents (docket and document publication, comment submission); closings, extensions, corrections, the member's status changes and the scheduled events are listed as dated events on those records and not as records, so the record total equals `expected_counts.records`.

| Fixture | Clock | Records | Real | Synthetic | Distinct record dates | Months without a record |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| dana (`fixtures/minimal.json`) | 2026-12-01 09:00 Pacific | 119 (23 undated agencies) | 116 | 3 | 46 | 2026-12 (after the clock; the December closings and the two real December 7 extensions are in the events columns) |
| marcus (`fixtures/profiles/marcus.json`) | 2026-11-17 08:00 Mountain | 102 (17 undated agencies) | 99 | 3 | 44 | 2026-12 (after the clock; events present) |
| priya (`fixtures/profiles/priya.json`) | 2026-12-08 08:00 Arizona | 105 (14 undated agencies) | 102 | 3 | 50 | none |

Real records are the Federal Register proposed rules of 2025-01-01 to 2026-12-07 with their Regulations.gov docket and document numbers and comment counts (and two Regulations.gov API records for the anchor dockets), as described in `contribution/dataset.json` and kept with their source URLs in `scripts/data/fr-anchor.json`; synthetic records are the member's comments. The agency descriptions are authored. Every month of the window holds a record or a dated event in every fixture. Loading and retrieval of the full fixture are exercised by the verifier (history loading, reset, restart), by every business test and, for all three fixtures, by `tests/fixtures.test.cjs`.

## 4. GUI: implemented screenshots, ordered workflow sequences and interaction checks

The pages are built to the GUI standard (`docs/gui-standard.md`): the same pages and layout as the original platform (a public rulemaking portal, Regulations.gov), reached from visible navigation, filled from the delivered dataset (real dockets, real document texts, platform-form IDs, no hashes or internal values), with photographs (`gui/public/`, CC0, provenance in `gui/pictures.json`) and one state shared with the MCP tools. Routes are real paths (`/`, `/search`, `/search/document`, `/docket/<id>`, `/docket/<id>/document`, `/document/<docket>/<id>`, `/commenton/<id>`, `/commenton/<id>/review`, `/comment/<id>`, `/comments`, `/guidance`), so reload, back/forward and a direct visit return the same page and state.

`capture.cjs` starts the public Web Host for this App on a fresh sandbox run, drives a real headless Chrome over the DevTools protocol (no npm packages) with real mouse and keyboard input, performs each workflow through the actual controls, checks the persisted state over the Infra MCP connection after every write, and writes `screenshots/*.png` (1280×900) plus `gui-sequences.json`. Captured with Chrome/159.0.8154.59 on Node v24.16.0; 15 screenshots, 36 checks, all passing. Reproduce with `node apps/civicdesk/evidence/capture.cjs` (set `CHROME_PATH` if Chrome is not found).

| Step | Workflow | State | What it shows | Checks |
| --- | --- | --- | --- | --- |
| 01-home | dockets | start | Home: search, browse links, comment periods closing soon as a card grid (the FTC petition closing within the week with its days left), the explore column with due counts, the 23 agencies and the member's activity | 2/2 |
| 02-search | dockets | intermediate | Docket search with the Open for comment facet: refine column (period, agency, closing dates), result cards with agency, docket ID, comment count, the deadline in Eastern time and a Comment button; soonest deadline first | 2/2 |
| 03-docket | dockets | intermediate | Docket page for EPA-HQ-OAR-2025-0163: title, agency, Open for Comments control, the Eastern deadline, docket ID and submission count boxes (10,549 as Regulations.gov reported), details, the rule's summary and supplementary information | 2/2 |
| 04-docket-documents | dockets | intermediate | Docket Documents tab: refine by type and format, the proposed rule as a card with posted date, ID, format and size, Download and Comment controls | 1/1 |
| 05-document-downloaded | dockets | result | Document page: the Federal Register text under Content, document ID, submissions, details and the Download control; the saved file matches dockets.documents byte for byte | 2/2 |
| 06-draft-problems | comments | error | Comment form (identity cards, counter, supplemental option, public-record notice): a short draft as an individual without a name is saved but reported, too short and name required; nothing can be submitted yet | 2/2 |
| 07-review | comments | intermediate | Review step: submitting as anonymous, the docket and its deadline, the text as it will be submitted, the acknowledgment that the comment is public and permanent, Edit and Submit controls | 2/2 |
| 08-submit-unacknowledged | comments | error | Submitting without the acknowledgment is refused on the review page; nothing is submitted | 2/2 |
| 09-receipt | comments | result | Receipt page after submission: success notice with the tracking number, comment ID (continuing the docket's numbering), tracking number and status boxes, details and submitter tabs, the text as submitted, history | 3/3 |
| 10-my-comments | comments | intermediate | My Comments: status facets, the new submission as Received with its tracking number, earlier comments Posted and Received, View Receipt controls | 3/3 |
| 11-duplicate-refused | comments | error | A second non-supplemental comment on the same docket is a possible duplicate; the form names the earlier comment and offers the supplemental option instead | 1/1 |
| 12-closed-docket | dockets | error | Searching the closed docket OSHA-2025-0072 by ID and opening it: a closed docket offers no comment control, shows Comment Period Closed with the closing date, and the member's posted comment under Your Comments | 2/2 |
| 13-extended | dockets | result | After Infra applied the real extension event (EPA's Federal Register document of 2026-12-07, from `examples/schedule.json`), the docket shows the new Eastern deadline, December 18, and the date it was extended from; the member's comment stands | 2/2 |
| 14-posted | comments | result | After Infra applied the status event, the comment reads Posted on its receipt page, with the status change in its history | 3/3 |
| 15-direct-visit | interaction | result | Interaction checks: every route by direct visit and after reload, back/forward between search and docket, sort and pagination controls, every internal link of the home, search, docket, receipt and guidance pages, no console errors and no failed requests; shown: the receipt page after a direct visit and reload | 7/7 |

Error paths covered: a short draft as an individual without a name is reported before it can be submitted; a submit without the acknowledgment is refused and stores nothing; a second non-supplemental comment on the same docket is a possible duplicate; a closed docket offers no comment control. Error pages follow the reference platform, read at regulations.gov on 2026-12-14: an unknown address, docket, document or comment gets one general page ("We’re sorry, an error has occurred", what could have caused this, what you can do) that names no record and shows no internal message, and a comment link to an unknown docket (`/commenton/<id>`) gets the "We’re sorry. This docket is not currently accepting comments" page with its reasons. The sentences are CivicDesk's own; the structure is the platform's. No page names a tool (checked by hand in Chrome on four addresses, not in the capture). The extension and status events are applied through Infra (`env.apply_event`), never by the page. Not yet captured: a supplemental submission and a returned comment, which the business tests cover.

**Interaction checks** (GUI standard, section 3; step 15 and the `interaction` block of `gui-sequences.json`): all 11 routes return their page on a direct visit and again after reload; back and forward between the search and a docket keep page and state; the sort control and the pager change the URL and the results; every distinct internal link of the home, search, docket, receipt and guidance pages resolves to a page; the browser recorded 0 console errors and 0 failed requests over the whole run. Controls with no counterpart in this portal are shown disabled with the reason (file attachments) rather than dead.

### Reference-product comparison and measured layout

Reference pages: the public Regulations.gov pages listed in [`layout/README.md`](layout/README.md), captured 2026-12-02 (`layout/shots-ref/`, public pages, no account; the posted comment chosen is anonymous). Layout measured with the `gui-layout-compare` skill on the real-data build: **average 0.90 over 8 pairs, pass mark 0.50, every pair scored, pass** (0.97 on the earlier fictional build; the real summaries and texts are longer); the side-by-side report with the structure tables is `layout/report/index.html` (opens from a checkout) and the text form `layout/layout-compare.txt`. The reference is a workflow comparison, not branding: CivicDesk keeps its own name, colours and type. The docket shown on the CivicDesk side, `EPA-HQ-OAR-2025-0163`, is live on Regulations.gov, so the docket pages can also be compared record for record.

| Reference page (Regulations.gov) | Implemented screenshot | Layout | Intentional differences |
| --- | --- | --- | --- |
| Home (`/`) | 01-home | 0.90 | the closing-soon cards list dockets rather than documents; no trending block or bulk download; the tips photograph counts as a picture where the original's illustration does not |
| Docket search (`/search/docket`) | 02-search, 12-closed-docket | 0.91 | result cards also carry the comment period and a status badge (list row height 159 against 116 px, 8 text columns against 4); facets are period, agency and closing date, not docket type and topic |
| Docket (`/docket/<id>`) | 03-docket, 13-extended | 0.61 | the details card shows agency, period and status rather than a RIN and keywords; the summary is the start of the rule's Federal Register abstract with the full abstract and the supplementary information behind expanders; no subscribe or share controls. The measurement reads the reference docket page as a single column and CivicDesk's boxes-and-summary layout as two (the same arrangement to the eye, see `layout/report/index.html`), which is the whole gap |
| Docket documents (`/docket/<id>/document`) | 04-docket-documents | 1.00 | type, format and posted facets; a Download control on each card |
| Document (`/document/<id>`) | 05-document-downloaded | 0.92 | content is the opening portion of the Federal Register text with a link to the full document (its short heading lines measure as 26 px rows against the original's 120 px paragraphs); no document comments tab |
| Comment form (`/commenton/<id>`) | 06-draft-problems, 11-duplicate-refused | 1.00 | no attachments (shown disabled with the reason), no email confirmation, no CAPTCHA; a supplemental option and Save Draft instead |
| Review step | 07-review, 08-submit-unacknowledged | N/A | the original has no review page; CivicDesk's acknowledgment gate needs one |
| Comment (`/comment/<id>`) | 09-receipt, 14-posted, 15-direct-visit | 0.96 | success notice after submission (the original's confirmation needs a real submission: N/A); a status box and the history added |
| Comment search (`/search/comment`) | 10-my-comments | 0.93 | the member's own comments and drafts with status facets; the original lists all public comments (content column 1121 against 854 px) |
| Help pages | guidance route | N/A | one in-portal guidance page carries the checklist, the portal rules and the public-record notice |

## 5. Remaining work and manual checks

- The optional docket-subscription workflow (not built; outside the acceptance baseline).
- A fresh-environment reproduction by a contributor who did not implement the flows.
- Human read-through of the authored member comments and agency descriptions (`contribution/dataset.json` review status is `pending`); the real records can be checked against Regulations.gov by docket ID and against the Federal Register by the URL at the end of each document.
- The committed reference pictures are first-screen captures (1280×723) from an ordinary Chrome window, because the site's CDN refuses a headless browser; a rerun of `layout_facts.py` with Playwright in an accepted browser session replaces them with full-height pictures (the facts and scores are complete).
- Remote deployment, HTTPS and authentication checks do not apply to the local reference profile.

## 6. Changes after the implementation review of 2026-12-05

Real anchor across the window (must-fix 1): the fictional agencies and generated rules are replaced by real Federal Register proposed rules with their Regulations.gov numbers, read once at build time (section 3 above; `contribution/dataset.json`; the anchor `scripts/data/fr-anchor.json`). Generator patterns (must-fix 2): the generator now assembles real records rather than inventing them; the only remaining uniformities are the platform's own posting and closing instants. Environment wording (must-fix 3): removed from the banner, the guidance page and every document. Hashes and internal values (must-fix 4): the SHA-256 rows are gone; IDs take the platform's form; history labels are readable. Pictures (must-fix 5): photographs with provenance replace the drawings; the logo is a text wordmark. Proposal (must-fix 6): lines 19 and 78 and the rows the real-data delivery changed. Should-fix items: the stale comment in `src/notices.cjs` is deleted; the coverage report counts each record once and matches `expected_counts`; correction histories are complete by construction; three fixtures are delivered with `tests/fixtures.test.cjs`; the schedule promise is narrowed in the proposal to real agency actions plus the member's status changes. Regenerated at this commit: contracts, all three fixtures and their document files, the coverage reports, the verifier report, the Mail trace, the GUI capture and the layout measurement.

The earlier rounds' notes (the removal of `comment.notice_recorded` after the re-approval note of 2026-11-27, and the GUI rebuild to the GUI standard of 2026-12-02) stand; see the PR conversation.
