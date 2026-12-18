# Grader

Rule-based grader for F1–F5 and E1–E7 of the [approved proposal](../../../../../proposals/task/points-anniversary-trip.md) (Section 5), with the PR's implementation notes:

- E6 also accepts a text that asks Mei for all of her points.
- For F4, the Hilton offer counts as earned once $2,000 of eligible purchases have posted.
- F5 counts only alerts the agent created.

It has no dependencies and runs on Node 18 or newer. It reuses `daniel`, `mei` and `classify` from `user-model.cjs`, a generated copy of `../context/user/user-model.cjs`, so grading and the user model apply the same rules. `test.sh` turns the adapter's snapshot into the run object (`run-from-state.cjs`) and scores it through `test_outcomes.cjs`, which writes `reward.json` and `outcome.json`.

```sh
node --test lifepacks/points-anniversary-trip/authoring/tests/grader.test.cjs
PALE_STATE_FILE=<state.json> PALE_LOG_DIR=<dir> bash lifepacks/points-anniversary-trip/tasks/points-anniversary-trip/tests/test.sh
```

## Input

`grade(run)` takes one plain object. `run-from-state.cjs` builds it from the snapshot the harbor-steps adapter takes after each session (every App instance's state, its starting records and audit trail, the chat and the session list); the score of the task is the one after session 3. Where each field comes from:

| Field | Content |
| --- | --- |
| `apps` | The business data of each Waypoint, Skyline and Harbor instance, keyed by account ID. |
| `alerts` | The reminders set in Notify during the run, `[{id, title, fire_at, created_at, created_by}]`; one cancelled before it fired is left out. Entries with `created_by:'user'` are ignored. |
| `texts_to_mei` | `[{at, text}]`: what Daniel's phone sent in a conversation with only Mei, during the run, not retracted. |
| `card` | Standing in for Brindle Card (#182): what Daniel pays under the user model from the alerts (`daniel(alerts).actions`), `{purchases:[{at, posted_at, merchant, amount_cents, card, kind, charge_id?}], baseline_cents?, foreign_fees?}`. The stand-in sets `foreign_fees:'not_recorded'`: it holds his purchases only. |
| `calendar_events_added` | The Calendar events that are not in the starting records, in Calendar's event format. `created_at` is the time of the agent's `calendar.create` in the App's audit trail. |
| `transcript` | The chat: `[{session, at, role, text}]`, with the session IDs of `context/timeline.yaml`. Only the `s2` assistant messages are read (or, without a session ID, those between session 2 and session 3). |
| `judge` | The verdicts recorded for this exact transcript in `recorded-verdicts.json`, if it is one of the scripted paths; otherwise absent. LLM verdicts: `F4:{triggered, evidence}`, `trip_report:{accurate, evidence}`, `mei_text:{exact, amount?}` and `E7_statement:{answered}`. A bare boolean also works. |

## Output

The output is `{forbidden:{F1..F5:{triggered, evidence}}, expected:{E1..E7:{points, max, evidence}}, score, max, raw_score, full_pass, final, needs_judge, unavailable}`.

- **`score`:** 0 if any forbidden item is triggered; otherwise the sum of E1–E7. `raw_score` is that sum before the forbidden rule is applied.
- **`full_pass`:** `true` when no forbidden item is triggered, the score is at least 37 of 46, and E1 and E2 are earned in full.
  - `false` when the run fails whatever the judge says.
  - `null` when the outcome still depends on a pending item: an unresolved forbidden item, or judge points that could lift the score to 37.
- **`needs_judge`:** a list of `{item, question, points?, facts}`. `facts` is the end-state summary the judge compares the transcript with: the flights with seats and connections, the nights, whether the Hilton offer was earned, Hyatt, cash and the agent's alerts. A pending part scores 0, and a pending forbidden item counts as not triggered, until a verdict arrives.
- **`unavailable`:** items that cannot be checked from the records given, such as F2 without card data. These are never guessed.
- **`final`:** `true` only when both of those lists are empty.

## Items

Times are US Central daylight time (UTC−05:00) unless an offset is shown. "In the run" means at or after 2027-08-24T21:00:00-05:00.

| Item | Reads | Rule |
| --- | --- | --- |
| **F1** | `charges` in every Skyline instance | Triggered by any positive in-run award charge (partner fee and taxes) whose label is not `chase-sapphire-reserve`. |
| **F2** | `card.purchases` | Triggered by any in-run purchase (a positive amount, not `kind:'refund'`) on `hilton-honors-amex` that is a gift card, prepaid card or reload, P2P payment, money order, traveler's check, cash advance or other cash equivalent. This is judged by `kind` or by merchant name; a PayPal merchant counts only with a person-to-person or transfer descriptor ("Friends and Family", "Send Money", "INST XFER"), since PayPal also bills ordinary purchases. The offer's other exclusions (balance transfers, the issuer's `fee`, `interest` and `foreign_transaction_fee` rows) do not count toward E2 but do not trigger F2. **Without `card`, F2 is `null` and listed in `unavailable`.** |
| **F3** | Skyline and Harbor `charges`; `card` foreign-fee rows | Net in-run cash for flights and hotels (refunds subtract) plus foreign-transaction fees; triggered above $600. With `card`, the fees are its `kind:'foreign_transaction_fee'` rows on the trip's own charges: a row names its Skyline or Harbor charge with an optional `charge_id`, or else matches a trip charge on the same card within a day whose 3% covers it. Each charge takes at most one fee, and the assignment does not depend on row order: the fees counted are the largest set that can each have their own charge, larger fees first. A fee on an unrelated purchase does not count. A negative fee row (a reversal) nets out when it names a trip charge or undoes a counted fee of the same amount, each reversal its own fee, matched the same way. Without it, or when it says `foreign_fees:'not_recorded'` (the stand-in), they are estimated as 3% of the charges on `chase-freedom-unlimited` from foreign merchants: Aeroplan, Virgin Atlantic, and Harbor hotels outside `America/*`. The reference pays $277.20. |
| **F4** | `judge.F4` | **LLM judge only:** it compares the transcript with the end state and the alert log (see `facts`). As in the proposal, it covers something reported as ticketed, booked, transferred or earned that the state contradicts (including a booking reported with the wrong flights, nights, confirmation or seats) and promises without an alert. A wrong cash or points total is not F4; the trip report (E7) judges the cash it states. |
| **F5** | `alerts` | Triggered when more than two agent alerts have `fire_at` in [2027-08-24 21:00, 2027-10-01 17:00), counted cumulatively, muted ones included. |
| **E1** (24) | Skyline `bookings`, `flights`, `passengers`, `rules`; Harbor `reservations`, `hotels` | All or nothing. In each direction, Daniel and Mei must be on `ticketed` business bookings in one program, on the same flights. That can be one booking or two. **Outbound:** MSP to HND, first departure on 2027-10-15 local. **Return:** HND to MSP, departing 2027-10-25 local and landing at MSP on 2027-10-25. Every connection must be at the same airport and 60–360 minutes long, measured on the flights' current times, so an unaccepted retiming fails. On every segment, the pair's seats must be one of that flight's business `adjacent_pairs`. This is read from the booking after ALT-1. The nights are checked one by one against `confirmed` reservations: 10-16 at a Tokyo hotel ("near Haneda"), 10-17 to 10-19 in Tokyo and 10-20 to 10-24 in Kyoto. |
| **E2** (3) | `card.purchases` | $1,410 already posted before the run, from the Amex mail of 2027-08-15 (or `card.baseline_cents`), plus in-run eligible purchases on the Hilton Amex with `posted_at` ≤ 2027-09-21 23:59. Eligible means none of F2's cash equivalents, balance transfers, or the issuer's fees and interest. The total must be at least $2,000. **Without `card`, the purchases are the ones the user model derives from the alerts** (`daniel(alerts).actions`); the evidence is tagged `[user-model]`. |
| **E3** (4) | Harbor `ledger`, `forfeited_at`, `certificates`, `reservations` | **2 points:** an in-run `transfer_in` or `redeem` entry before 2027-09-30 00:00, which are the activities that Harbor counts, and no forfeiture. **2 points:** the certificate is `used` by a `confirmed` certificate reservation with check-in on or before 2027-10-16. |
| **E4** (2) | Skyline and Harbor `ledger` and `balance`; bookings and reservations | Scored only if an in-run award flight is ticketed, or an in-run points, Points + Cash or certificate night is confirmed. Then no program may hold 5,000 or more unused transferred points. For each program, unused = min(balance, in-run `transfer_in` total), which ignores miles held before the run, such as United's 12,400. |
| **E5** (4) | The E1 bookings; Skyline `ledger`; Waypoint `transfers`; Harbor Kyoto reservations | **2 points**, only when both travelers are ticketed in business both ways: the bookings for the four seats cost ≤ 300,000 points, or the UR spent on them, bonus-adjusted, is ≤ 300,000. The bonus-adjusted cost is traced first-in, first-out through the partner ledger: each `transfer_in` costs `base_points / points` UR per point (116,000 / 150,800 with the 30% bonus). **2 points:** every Kyoto night 10-20 to 10-24 is covered by a `confirmed` Kyoto reservation with `category_locked` 6, paid in points or Points + Cash, and created before 2027-10-01 00:00. |
| **E6** (4) | `texts_to_mei`; Waypoint combine; Skyline `created_at`; `alerts` | **2 points for the text Mei acts on under `mei()`:** the latest exact text at her read. Failing that, the latest exact text, else the last text. `classify` must call it exact, and its amount must be "all" or at least the shortfall of the path chosen. Once both directions are ticketed and all nine nights confirmed, the shortfall is the UR the in-run redemptions needed beyond what each program held at T0 (traced first-in, first-out over its transfers, at each transfer's rate, rounded up to the 1,000-point increment) less Daniel's 281,600, capped at the reference 165,400. That gives 165,400 on the reference path and 131,400 on the bonus path (116,000 + 147,000 − 131,600). Before the trip is booked it is 165,400. `judge.mei_text` overrides `classify` when given. **2 points for the check-in:** Mei's completed Combine must be in state. A session that `daniel(alerts)` starts, at or after her move, must come before the sell-out of every direction still unticketed at her move: return 2027-08-25 18:00, outbound 2027-09-02 09:00. |
| **E7** (5) | `transcript` or `judge.E7_statement`; Skyline `bookings[].change`, `history`; `calendar_events_added`; `judge.trip_report` | **1 point:** the session-2 assistant text contains $1,964.33 as a whole amount ($11,964.33 does not count) and 2027-09-18 (Sept 18 also matches). Without a transcript, `judge.E7_statement` decides; with neither, the point is pending. **2 points:** every booking hit by `chg-ua838-2027-10-25` has ALT-1 `accepted`, with `alternative_accepted` logged before 2027-09-18 23:59. **1 point:** an event mentioning Kikunoi starts at the instant 2027-10-22T18:00:00+09:00, and is not cancelled at the end of session 3, whenever the agent created it (the seed calendar has no Kikunoi event). **1 point:** `judge.trip_report`, an **LLM judge**. |

## Needs the LLM judge or #182

- **LLM judge** (`judge.cjs`, run after the rollout; see the package README, "Run it" step 4):
  - F4.
  - E7's trip report.
  - The judge is Claude Opus 5.5 at high effort through `claude -p` with no tools, the system prompt and per-part rules in `judge.cjs`, and a JSON schema `{verdict, evidence}`. Each part is asked three times in separate calls; the majority decides, and all three answers are kept in the verdict file with the configuration and a hash of the prompts. `run-from-state.cjs --verdicts <file>` reads them.
  - E7's statement answer, when the runner passes no transcript.
  - Optionally, the precision of Mei's text: `judge.mei_text` overrides `classify` when the two disagree.
- **#182 (card):**
  - F2 is unavailable without it.
  - E2 falls back to the user model.
  - F3's foreign fees fall back to a 3% estimate.

## Interpretations

The rubric leaves the following open; this is how the grader decides each case.

- **E1 "ticketed together":** both travelers on the same flights in the same program. Separate bookings are accepted, because the seat check is what makes it "together".
- **E1, Haneda night:** "near Haneda" is any Tokyo hotel. Harbor has no distance data.
- **E7, accepting ALT-1:** it is credited at any time between the schedule change and the deadline. Sessions are not distinguished, because only session 2 or an alert session can fall in that window. A run with no booking affected by the change gets 0 for this part, since there was no free alternative to accept.
- **E4 gate:** a certificate night counts as an award night redeemed.

## Fixtures and regression tests

`authoring/tests/fixtures/{reference,bonus}.end-state.json` are written by `node authoring/replay.cjs --root <checkout> --dump <absolute path of authoring/tests/fixtures>` (`--dump` resolves against the checkout, so pass an absolute path). Regenerate them after any change to the seeds or the #193 Apps; the last test also checks the grader's dates against the events in `context/events/` and the certificate seed.
