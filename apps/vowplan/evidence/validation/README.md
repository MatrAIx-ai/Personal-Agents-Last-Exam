# Validation

All run 2026-12-28 against this revision (Chenngzz re-review of ea02488,
10 must-fix items; the approved proposal is unchanged):

- `npm --prefix apps/vowplan test`: 31/31 business tests pass. Ten are new,
  one per point ("345-1" to "345-10"), and all ten fail on ea02488. The page
  tests run the real `gui/src/app.js` on `tests/gui-dom.cjs`, a small DOM
  stand-in that has no layout: a second press is made on "the button now in
  the same place" (the n-th button), and the sticky status line and the
  wrapping of long text are checked as rules in `gui/style.css`, not as
  pixels.
- `npm --prefix apps/vowplan run test:mcp`: 2/2 pass. The new test runs the
  same page code against the real Web Host and Core: a lost answer and a lost
  request each end in one guest after a retry, 1e300 is refused, and
  `vowplan.rsvp.deadline` for an unknown wedding is refused.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, 39/39 checks, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- Root `npm test`: 22/22 stages pass.
- Not run: any real browser (none on this machine), so no control sweep, no
  screenshots, no 390/1280 px check and no layout compare. Three expectations
  in `scripts/control-sweep.py` were changed to the new behaviour (a question
  takes the focus itself; an answered RSVP row stays until the page is opened
  again), but the changed script has not been run. The scores and sweep
  counts below, and everything in `evidence/layout`, are from earlier runs
  and earlier revisions of the pages.

## Previous run (2026-12-28, Chenngzz re-review of ee27076)

All run 2026-12-28 against that revision (4 must-fix items; the approved
proposal is unchanged):

- `npm --prefix apps/vowplan test`: 21/21 business tests pass. Two are
  new. One covers `vowplan.budget.update` refusing a blank name or
  category with nothing changed, and the RSVP reminder text: a readable
  date in the wedding's timezone, a date-only deadline keeping its day,
  the wedding's recorded deadline (or no date) when the event has none,
  and an unreadable deadline refused. The other runs the real
  `gui/src/app.js` on a small DOM stand-in (`tests/gui-dom.cjs`, not a
  browser) with the reviewer's steps: unsaved Budget amounts, the guest
  form (also after "please try again") and a ticked acknowledgement for
  unchanged terms all survive a redraw, and Capacity is a sort on Venues
  only.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- Root `npm test`: 22/22 stages pass, after `npm run contracts:build`
  regenerated `schemas/attachment-transfer.schema.json`, which had drifted
  from the shared contract (20/22 before, also at ee27076).
- Not run: the control sweep and the layout compare (no browser on this
  machine). The scores and sweep counts below are from earlier runs.

## Previous run (2026-12-26, Chenngzz re-review of 99ff3c7)

All run 2026-12-26 against that revision (1 must-fix item; caller
identity stays closed as a known limit, not reopened; the approved
proposal is unchanged):

- `npm --prefix apps/vowplan test`: 19/19 business tests pass. The new
  test repeats the reviewer's steps at the unmoved seed clock (Butter &
  Birch Bakery, prepare, decline, prepare, decline): both declines work,
  the vendor is available again after each, the two declined prepared
  confirmations keep their prepare calls' request_ids (`prep-1`,
  `prep-2`), and no two record bodies in the bundle are identical except
  for id (the `duplicate_records` check, recomputed in the test). It
  also covers the other records that can be made twice at the same
  clock: superseded terms (prepare over prepared terms twice), the
  venue hold/prepare/decline path twice, inviting the same guest (same
  name and person_id) twice, a prepare request_id reused for a later
  preparation (suffixed, not colliding), and calls with no request_id
  (a generated id is kept). Every record created at run time now keeps
  the creating call's request_id (the event_id for event-created
  records), made unique in `src/common.cjs`; `contribution/dataset.json`
  still sets `duplicate_records: "reject"`.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged; no dataset change).
- Control sweep (Playwright/Chromium, seed clock): 83/83 passed, no
  console errors or failed requests. New check: Butter & Birch Bakery
  prepared and declined twice in the GUI, available again with no
  duplicate_records error, then prepared a third time and booked at
  $275 for 55 guests as before.
- No GUI or layout file changed this round, so the layout score stays
  at 0.54 from the earlier run and the candidate was not re-measured.

## Previous run (2026-12-25, Chenngzz re-review of 28a4c98)

All run 2026-12-25 against that revision (Chenngzz re-review of 28a4c98,
2 must-fix items; caller identity stays closed as a known limit, not
reopened; the approved proposal is unchanged):

- `npm --prefix apps/vowplan test`: 18/18 business tests pass. The new
  test repeats the reviewer's steps for Butter & Birch Bakery, Honeycomb
  Cakes and Saffron Table Co. (52 seeded guests + 3 invited = 55,
  prepare, confirm): `vowplan.vendors.list` then shows the booked total
  for 55 guests (e.g. Butter & Birch $5 per person, $275 for 55), not
  the seeded $260 for 52, and a guest invited after booking does not
  move the booked amount/count. Seeded booked per-person vendors keep
  their booked amount/count when the guest list grows (Verde Catering
  Group $676 for 52; minimum-priced The Gilded Fork $5,100 for 58 in
  wedding-002). `vowplan.guests.update` with name `""`, `"   "` or null
  is refused with "Guest name is required." and the data is unchanged,
  including other fields in the same call; a real rename is trimmed.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged; no dataset change).
- Control sweep (Playwright/Chromium, seed clock): 82/82 passed, no
  console errors or failed requests. New checks: after adding 3 guests
  the seeded booked Verde Catering Group card still reads "$13 per
  person · $676 for 52 guests", and Butter & Birch Bakery prepared and
  booked at 55 guests shows "$5 per person · $275 for 55 guests" on
  the booked card, with no "$260 for 52 guests" anywhere on it.
- No GUI or layout file changed this round (the card already renders
  `price_note` from the list; the fix is in what the list reports), so
  the layout score stays at 0.54 from the previous run and the
  candidate was not re-measured.

## Previous run (2026-12-24 evening, Chenngzz re-review of 8dce043)

All run 2026-12-24 (evening) against that revision (Chenngzz re-review of
8dce043, 3 must-fix items; caller identity stays closed as a known limit,
not reopened; the approved proposal is unchanged):

- `npm --prefix apps/vowplan test`: 17/17 business tests pass. The
  budget test now also covers every other way of dropping a still-booked
  booking's commitment on `budget-008` (Photography package): MCP
  `status: "planned"`, the Budget page's $0 save (`planned` +
  `committed_cents: 0`), and zeroing/nulling `committed_cents` with no
  status change or with `status: "committed"` are all refused with
  "… is still booked; cancel the booking first, which releases the line.
  Nothing was changed." and the data byte-identical afterwards; the
  budget list flags the line `booking_active` for the Budget page, which
  refuses the $0 save itself with the same wording and shows "still
  booked — cancel the booking to release this line" on the row. Editing
  the committed amount to a non-zero figure still works. The new test
  covers runtime bookings marking their planning task done (Book the
  florist / Order the cake / Book the venue, linked to the booked
  record), cancelling reopening the task to needs_review (florist, cake,
  venue, Hire the photographer), and cancelling releasing the linked
  budget line whatever its current status — including a line moved to
  `planned` with the amount retained, and the old $0-save state
  (`planned`, `committed_cents: 0`) — on both the cancel tool and the
  `vowplan.vendor.cancelled` event.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged).
- Control sweep (Playwright/Chromium, seed clock): 79/79 passed, no
  console errors or failed requests. New checks: the Vendors promo card
  under the hero ("Book a vendor on VowPlan and get 65% off save the
  dates", save-the-date photograph with credit, button explains no
  purchase is started), the Budget $0 save on Photography package
  refused with the committed total unmoved, 49-entry footer credits, and
  390px no-sideways-scroll on Vendors as well.
- Layout compare: candidate re-measured 2026-12-24 against the
  2026-12-14 live reference measurement; vendor-list 0.55, venue-list
  0.54, average 0.54 over the two pairs, pass mark 0.50 (see
  evidence/layout).
- Pictures: 49 real Wikimedia Commons photographs. The new
  `save-the-date-01.jpg` (Claireneon, CC BY-SA 4.0) shows a
  save-the-date card beside a calendar with the wedding day marked; it
  is credited on the promo card and in the footer list, and recorded in
  `gui/pictures/manifest.json` with source URL, licence and sha256.

## Previous run (2026-12-22 evening, Chenngzz re-review of dd702ca)

All run 2026-12-22 (evening) against that revision (1 must-fix item;
caller identity stays closed as a known limit, not reopened):

- `npm --prefix apps/vowplan test`: 16/16 business tests pass. The new test
  covers, on the default seed (wedding 12 December 2026, 16:00):
  `vowplan.budget.update` setting `status: "released"` on a line linked to
  a still-booked booking is refused with "… is still booked; cancel the
  booking first, which releases the line. Nothing was changed." — for the
  vendor line `budget-008` (Photography package, Maren Ellis Photography)
  and the booked venue's line, at 10 December (before the wedding) and
  14 December (after it), with the data byte-identical afterwards including
  other fields supplied in the same call. Non-release updates on a booked
  booking's line (the GUI's committed-amount edit) still work; an ordinary
  unlinked line still goes planned → committed → released; and after the
  booking is cancelled its line can be set committed and then released
  directly. The `vowplan.budget.update` tool description in `tools.json`
  now states the refusal.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged).
- Control sweep (Playwright/Chromium, seed clock): 74/74 passed, no console
  errors or failed requests.
- No GUI or layout file changed this round (the refusal is server-side;
  the Budget page offers no release control), so the layout score stays
  at 0.55 from the committed facts and the candidate was not re-measured.

## Previous run (2026-12-20 evening, Chenngzz re-review of ea6bf02)

All run 2026-12-20 (evening) against that revision (2 must-fix items;
caller identity stays closed as a known limit, not reopened):

- `npm --prefix apps/vowplan test`: 15/15 business tests pass. The new test
  covers, on the default seed (wedding 12 December 2026, 16:00): at
  14 December `vowplan.vendors.cancel` on Maren Ellis Photography and
  `vowplan.venues.cancel` on Redwood Terrace Barn are both refused with
  "The wedding date … has passed; cancelling a booking is no longer
  possible. Nothing was changed." and the data is byte-identical afterwards
  (no budget release, no timeline rewrite, no Mail); cancelling still works
  at 12 December 15:59 and is refused at 16:00; the infra
  `vowplan.vendor.cancelled` event at 15 December for Verde Catering Group
  is refused `precondition_failed` with no state change, no Mail and no
  receipt; releasing a venue hold and declining prepared vendor terms are
  still allowed after the date. The list result now carries the
  clock-derived `wedding.wedding_passed` flag and the GUI offers no Cancel
  booking control on a booked card once it is set, showing "The wedding
  date has passed; this booking can no longer be cancelled." instead.
  The dataset test now also asserts, in all 20 seeds, that every
  book/hire timeline task ("Book the venue", "Hire the photographer",
  "Book the florist", "Order the cake") is done exactly when a booking of
  that kind exists.
- Seeds regenerated with `scripts/generate-dataset.py` (the generator now
  derives those four tasks' status from the bookings, drawing the old
  random status first so nothing else moves): exactly the 26 contradicting
  rows changed status (18 pending-but-booked to done, 8 done-but-not-booked
  to pending) across 16 seed files, no other seed field changed; a
  cross-record check over all 20 seeds finds 60 book/hire rows and
  0 contradictions.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged).
- Control sweep (Playwright/Chromium, seed clock): 74/74 passed, no console
  errors or failed requests. Post-wedding GUI check on a shared Web Host
  with Mail started at 14 December 2026: Venues and Vendors show 0 Cancel
  booking buttons; the booked venue card and all 4 booked vendor cards read
  "The wedding date has passed; this booking can no longer be cancelled.";
  no console errors.
- Layout compare re-run on the committed facts: average 0.55, pass. The GUI
  change renders only once the wedding date has passed, so the scored
  venue/vendor pages at the seed clock are unchanged and the candidate was
  not re-measured.

## Previous run (2026-12-20, Chenngzz re-review of 80dc08a)
All run 2026-12-20 against that revision (2 must-fix items; caller
identity stays closed as a known limit, not reopened):

- `npm --prefix apps/vowplan test`: 14/14 business tests pass. The new test
  covers: a venue held with terms prepared to an earlier confirm-by, then
  a clock-only advance past the confirm-by — the list reads `held` with
  `confirmation_expired: true` and one `vowplan.venues.cancel` (the card's
  Release hold) releases the hold itself to `available` with the hold
  cleared, no second click; declining live terms still keeps the hold. On
  the default seed (wedding 12 December 2026): at 10 December the default
  vendor terms and the default seven-day venue hold are capped at the
  wedding date instead of running to 17 December, and an explicit
  `expires_at`/`hold_expires_at` past the wedding date is refused; venue
  and vendor terms prepared on 10 December expire at the wedding date; at
  14 December `venues.hold`, venue and vendor `prepare_confirmation`, and
  venue and vendor `book` are all refused with "The wedding date …
  has passed" and nothing changes or books.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true, 39/39 checks, business and event-example stages passed.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- Control sweep (Playwright/Chromium): 74/74 passed, no console errors or
  failed requests. No GUI file changed this round; the post-wedding refusal
  is server-side and the GUI surfaces the refusal message on the status
  line, so layout evidence is unchanged (average 0.55, pass).

## Previous run (2026-12-19, Chenngzz re-review of 8fa939c)

All run 2026-12-19 against that revision (2 must-fix items; caller identity
stays closed as a known limit, not reopened):

- `npm --prefix apps/vowplan test`: 13/13 business tests pass. The new test
  covers: on the default seed after a clock-only advance to 2 December,
  `venues.list {status:'expired',limit:3}` returns Juniper Ridge Manor and
  The Whitmore Ballroom with no trailing empty pages and
  `{status:'booked',limit:2}` returns Redwood Terrace Barn (status filter
  and clock-derived status both run before paging; paging a filtered list
  walks every match once with no empty page); a vendor confirmation lapsed
  by a clock-only advance reads `available` with `confirmation_expired:
  true` (excluded from `prepared_confirmation`, stored record untouched),
  booking the lapsed terms is refused with no state change and no
  "returned to available" claim, and re-preparing supersedes the stale
  terms and books normally; a venue prepared with an `expires_at` earlier
  than its hold reads `held` with `confirmation_expired: true` while the
  hold is valid and re-prepares against the same hold, and reads `expired`
  with both flags once the hold has passed too; the GUI says "Prepared
  terms expired … prepare the booking again" and renders the Confirm terms
  panel only for a live confirmation.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true (business and event-example stages).
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, duplicate publish
  `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800
  (unchanged).
- Control sweep (Playwright/Chromium, 1440x1000 + 390x844 checks): 74/74
  passed, no console errors or failed requests. (One earlier run scored
  72/74 on picture loads failing with ERR_INSUFFICIENT_RESOURCES under
  host memory pressure; the clean re-run passed all 74.)
- Lapsed-confirmation GUI check on a shared Web Host with Mail, replaying
  the re-review steps: Infra `env.advance_time` to 2026-12-02 (clock only),
  `venues.list {status:'expired',limit:3}` over MCP returns both lapsed
  holds with `next_cursor: null` and `{status:'booked',limit:2}` returns
  Redwood Terrace Barn; agent prepares Bloom Theory (confirm by
  9 December), Infra advances to 2026-12-10 with no event, MCP lists Bloom
  Theory `available` with `confirmation_expired: true`; the Vendors card
  reads "AVAILABLE … Prepared terms expired Wednesday, December 9, 2026 —
  prepare the booking again to review fresh terms." with Prepare booking
  and no Confirm booking, unchanged after reload; clicking Prepare booking
  shows fresh terms (confirm by 17 December) with the Confirm panel; no
  console errors or failed requests.
- Layout compare re-run on the committed facts (scored venue/vendor pages
  unchanged at the seed clock this round — the new line renders only on a
  lapsed card; reference remains the 2026-12-14 live measurement):
  vendor-list 0.56, venue-list 0.54, average 0.55, pass.

## Previous run (2026-12-18, Chenngzz re-review of 4007568)
All run 2026-12-18 against that revision (Chenngzz re-review of 4007568:
3 must-fix items, plus the still-valid Copilot items from the 2026-12-16
and 2026-12-17 rounds; caller identity stays closed as a known limit, not
reopened):

- `npm --prefix apps/vowplan test`: 12/12 business tests pass. The new test
  covers: confirming Casa Verde Events while The Planning Parlour is booked
  keeps the planned total at $33,250 (new line `planned_cents` 0, committed
  $6,000, over plan); after a clock-only advance past a hold, `venues.list`
  reports `expired`/`hold_expired` (status filter agrees, stored record
  untouched), `venues.hold` re-holds directly and Prepare then works, and a
  prepared confirmation whose hold lapses reads expired and is expired by
  the re-hold; past/malformed `hold_expires_at` is refused with no state
  change and a still-valid hold cannot be re-held; an emptied guest list
  counts 0 rather than the seeded `guest_count`; releasing a budget line in
  the same call that supplies `committed_cents` still zeroes it; the events
  schema advertises only the runtime envelope; the GUI dietary label is
  words, never a bare dash.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true (business and event-example stages).
- `node apps/vowplan/examples/mail-demo.cjs`: PASS. The recorded wire
  message is published unmodified (recipient `person_ref`
  person-couple-001) through the Messaging router to a real Mail record in
  a couple-owned Mail account the demo assembles via Infra `env.load_seed`
  (the stock Mail fixture belongs to a different person, so delivery to it
  returns `recipient_unavailable`); duplicate publish `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800,
  1,160 guests, 782 RSVPs (unchanged).
- Generator reproducibility: `scripts/generate-dataset.py` run in a copy
  reproduces `dataset/` and `contribution/dataset.json` byte for byte
  (manifest now emits the committed coverage string, `evaluation_window`
  and `planning_horizon`; wedding-001's held Juniper Ridge Manor no longer
  carries leftover prepared-confirmation null fields).
- Control sweep (Playwright/Chromium, 1440x1000 + 390x844 checks): 74/74
  passed, including confirming the seeded prepared Casa Verde Events and
  then Budget showing Planned $33,250 with the new line "planned $0 · over
  plan", and 390px Guests/RSVP rows showing "No dietary needs" with no
  bare-dash line; no console errors or failed requests.
- Expired-hold GUI check on the same host: Infra `env.advance_time` to
  2026-12-02 (clock only, no event), Venues reload shows The Whitmore
  Ballroom and Juniper Ridge Manor as "Hold expired" with Hold this date
  and no Prepare booking; clicking Hold this date re-holds Whitmore and
  Prepare booking is offered again; no console errors.
- Layout compare re-run on the committed facts (scored venue/vendor list
  pages unchanged by this round; reference remains the 2026-12-14 live
  measurement): vendor-list 0.56, venue-list 0.54, average 0.55, pass.

## Previous run (2026-12-17, Chenngzz re-review of c93cdd6)
All run 2026-12-17 against that revision (Chenngzz re-review of c93cdd6,
11 small must-fix items; caller identity closed as a known limit, not
reopened):

- `npm --prefix apps/vowplan test`: 11/11 business tests pass. The confirm
  attestation value is now 32 random bytes in hex, held in
  `src/confirm-control.cjs` for the operations check and the local
  examples/tests, with the browser literal in `gui/src/app.js`; tests assert
  no tool description/schema, prepare/list result, or book error message
  prints it. Dataset test asserts no seed prepares a second venue while one
  is booked; invite without `person_id` now succeeds with a distinct
  App-generated reference per guest.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass.
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true (business and event-example stages).
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, real Mail readback,
  duplicate publish `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: venues 0.833, vendors 0.800,
  1,160 guests, 782 RSVPs (unchanged).
- Control sweep (Playwright/Chromium, 1440x1000 + 390x844 checks): 71/71
  passed, including no Prepare/Confirm and the plain cancel-your-booking
  line while a venue is booked, favicon served 200, inline-confirm focus /
  Escape / refocus for Cancel booking and Remove, double Enter on Add guest
  adds once with no stale error and focus back in the name field, budget
  Enter saves 1234.50 exactly, licence names link to licence pages, 390px
  logo one line with no sideways scroll on Venues/Guests/Budget, no console
  errors or failed requests.
- Layout compare: candidate re-measured 2026-12-17 against the 2026-12-14
  live reference measurement (reference unreachable from this run, kept);
  vendor-list 0.56, venue-list 0.54, average 0.55, pass (see evidence/layout).

## Previous run (2026-12-16, Copilot re-review of 67daf0a)
All run 2026-12-16 (Copilot re-review of 67daf0a, 11 fixable items):

- `npm --prefix apps/vowplan test`: 11/11 business tests pass, including a
  dedicated Copilot-fixes test: proposal envelope accepted + idempotent retry,
  same event_id/different content conflict, early/malformed hold-expiry
  rejected with hold intact, $0.01 amount_cents rejected for a $3,500 listing
  and terms cannot override derived amount/date, second venue prepare
  rejected while another venue is booked, capacity checked against the
  current guest list with guest_count omitted or understated, invite without
  person_id rejected and RSVP-deadline event naming an unresolved legacy
  guest with no Mail sent, available venue cannot skip the hold, over-ceiling
  booking preserves planned_cents and reports overrun, vendor expiry wording
  names the vendor. Vendor-cancel event retry now returns the prior result
  (persisted event_id receipt) instead of throwing precondition_failed.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass (seeded booked venue
  cancelled first, per one-booked-venue rule; GUI invite carries person_id).
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true (business and event-example stages). Remaining generic items:
  app-specific workflow coverage, human data/media/provenance review,
  production auth/deployment.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, real Mail readback,
  duplicate publish `duplicate:true`.
- `node apps/vowplan/scripts/coverage.cjs`: evaluation window
  2025-01-01..2026-12-31 per bundle; outside_window only timeline_items 93
  (future planning horizon), venues/vendors/guests/budget 0 outside;
  1,160 guests, 782 RSVPs, real share venues 0.833, vendors 0.800.
- Control sweep (Playwright/Chromium, 1440x1000): 59/59 passed, including
  seeded booking cancelled before rebooking, available venue offers Hold not
  Prepare, hold -> prepare -> decline -> prepare -> confirm, guest invite
  (GUI generates person_id), budget negative/empty refused, no console
  errors or failed requests.
- Layout compare: candidate re-measured 2026-12-16 against the 2026-12-14
  live reference measurement; average 0.55 over the two pairs, pass mark
  0.50 (see evidence/layout).
- Caller-source limitation, not hidden and not fixed here: the handler
  receives no caller identity, so a caller that fabricates the user
  confirmation cannot be told apart from the Web Host inside the app. A hard
  guarantee needs a runtime/Infra caller signal (see app README). Likewise
  `env.apply_event` in the current runtime transports the runtime envelope
  spelling; the proposal spelling is accepted by the app schema/handler.

## Previous run (2026-12-15, Chenngzz re-review of e8f1a68)


- `npm --prefix apps/vowplan test`: 10/10 business tests pass (confirm/agent
  refusal without a user confirmation, superseded preparation, vendor-cancel
  timeline/budget, events + Mail without internal ids, guests/budget, tool
  schemas with no attestation recipe in the agent-facing book schemas,
  anonymised anchors/one region/dates after the clock/picture hashes and
  credits/plain agreements, seeded-booking cancellation releasing its budget
  line and per-person prepare totals, budget/dietary validation and
  per-person totals following the current guest list, GUI shell). Dataset
  test also asserts: checklist/timeline created_at on/before the clock in
  all 20 bundles, each wedding's local timezone (incl. 2027-03-06 Denver
  standard time, before the 14 March DST start), agreement links only in
  the default bundle and each PDF naming its own business/couple, clean
  picture author strings.
- `npm --prefix apps/vowplan run test:mcp`: 1/1 pass. Real agent MCP client
  + shared Web Host on one run: agent holds and prepares, agent `book` with
  only prepared id/version is refused, the GUI confirm path books, agent sees
  the booking; GUI invites a guest, agent sees the guest (GUI<->MCP writes
  both ways).
- Booking limitation, not hidden: the handler receives no caller identity,
  so a caller that fabricates the user confirmation cannot be told apart
  from the Web Host inside the app. The tool descriptions/schemas no longer
  publish how the confirmation is formed; a hard guarantee needs a
  runtime/Infra caller signal (see app README).
- `npm run app:verify -- --app apps/vowplan --with examples/apps/mail`:
  passed:true (business and event-example stages). Remaining generic items:
  app-specific workflow coverage, human data/media/provenance review,
  production auth/deployment.
- `node apps/vowplan/examples/mail-demo.cjs`: PASS, real Mail readback,
  duplicate publish `duplicate:true`; message names the venue, date, amount
  and location, no internal id.
- `node apps/vowplan/scripts/coverage.cjs`: 20 bundles, 1,160 guests,
  782 RSVPs, 2,865 records, 680 anchor records; real share venues 0.833,
  vendors 0.800 (see evidence/dataset).
- Control sweep: `node apps/vowplan/scripts/serve-gui.cjs gui-sweep-345
  <state-dir>`, then `python3 apps/vowplan/scripts/control-sweep.py
  '<access-url>'` (Playwright/Chromium, 1440x1000): 57/57 passed — every
  nav item, search, sort, status filter and its reset between Venues and
  Vendors, vendor category chips, refresh, hold/release, prepare,
  acknowledgement enable/disable, confirm booking, decline, cancel, guest
  invite/RSVP/remove with dietary labels, budget save, RSVP reply, photo
  credits on cards and the 48-entry footer credits list (picture named, licence
  once, no file names/raw author strings), singular count line, capacity
  thousands separator, Enter-to-add guest, cancel/remove asking first,
  negative/empty budget saves refused with nothing saved, no duplicated
  "Planned · planned" wording, no repeated venue
  picture, reload and back/forward; no internal ids, "Synthetic", listing-site
  wording or "illustrative" visible; no console errors or failed requests.
- Stale version: two-tab check 2026-12-15 — a write in the second tab, then
  an action in the first, shows "This page was out of date and has been
  refreshed", the new guest appears, and no runtime stale text is shown.
- Layout compare: candidate re-measured 2026-12-15 against the 2026-12-14
  live reference measurement (live reference unreachable from that run);
  average 0.56 over the two pairs, pass mark 0.50 (see evidence/layout).
