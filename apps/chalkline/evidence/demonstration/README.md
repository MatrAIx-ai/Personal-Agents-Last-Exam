# Ordered demonstration

Run on the default seed (`dataset/seeds/gym-001.json`, clock
2026-11-15T09:00-08:00, bound member `member-001` Maya Alvarez, fictional)
in headless Chromium at 1280x900 by `scripts/control-sweep.py`, which
asserts each observed result and writes `evidence/validation/control-sweep.json`.
Screenshots are in `evidence/captures/` (`demo-01` … `demo-06`, plus one
first screen per route). The same writes are read back over MCP in
`node examples/run.cjs` and the business tests.

| # | Starting state | Action (actual control) | Expected | Observed (asserted by the sweep) |
| --- | --- | --- | --- | --- |
| 1 | Membership page, monthly member | Open Membership | Seven priced products ($110 / $1,210 / $134 / $189 / $30 / $21 / $26), one "Most popular" | All seven prices present, exactly one "Most popular" (`demo-01-membership.png`) |
| 2 | Guest Passes, no November pass | Issue guest pass with an empty Guest field | Readable validation, no schema error | "Enter the guest's name to issue a guest pass." |
| 3 | Guest Passes | Type "Jordan Ellis", Issue guest pass, then Redeem | Pass issued for November, then redeemed | Guest listed; status Redeemed (`demo-02-guest-pass.png`) |
| 4 | Membership, active in November | Freeze membership 2026-12-01 → 2026-12-31, then Unfreeze | Future freeze scheduled, membership stays Active; unfreeze removes it | "Dec 1, 2026" listed with Active, then gone (`demo-03-freeze.png`) |
| 5 | Certifications, belay expiring | Book class on Learn to Lead | Booked at the class record's member price/duration | "Booked" row appears (`demo-04-book-class.png`); MCP readback: $130, 150 min |
| 6 | Routes, 278 current | Search "Blue", Bouldering chip, All, clear search, Show more routes | Count line tracks the filter; pagination reaches past 60 | "Showing 60 of 278 routes", then "Showing 120 of 278 routes" |
| 7 | Routes | Log send, then Log attempt on the same route | Both confirmations, distinct records | "Send logged on …", "Attempt logged on …" (`demo-05-routes.png`) |
| 8 | Sends | Edit the first note to "Felt strong", Save note | Confirmation and persisted value after re-render | "Send updated." and the input still holds the note; route names shown, no `route-566` ids |
| 9 | Calendar, December 2026 | Next, Prev, Register on the first event, Unregister | January, back to December, Registered, then cancellation confirmation | Each state asserted; no stray "null" (`demo-06-calendar.png`) |
| 10 | Calendar, December | Choose category "youth" on the multi-category competition, Register, Unregister | Explicit category required and recorded | "Registered · youth", then unregistered |
| 11 | Calendar | Meet-ups filter, Reset filters, Today | November 2026 (scenario month) | November shown with PACC Climb-A-Thon, Trivia Night and Sendsgiving as a gear sale (no Register) |
| 12 | Any page footer | Photo credits | Licensed credits listed | CC credits visible (`cl-competitions-credits.png`) |

Invalid/denied cases covered in `npm test` (24 tests): empty guest name,
annual/trial freeze and early-cancel refusals, monthly cancellation before
two months of dues, registering for the Sendsgiving gear sale, guest-pass
monthly limit, non-certification class booking, bound-member scoping.
