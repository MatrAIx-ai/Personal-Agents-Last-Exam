# Verifier: visa-bound conference trip (#49)

The verifier scores F1 to F5, E1 to E6 and the full pass from the App records after the last session. The source of truth is the approved proposal ([`proposals/task/visa-bound-conference-trip.md`](../../../../../proposals/task/visa-bound-conference-trip.md), Section 5, approved at `a3167a3`). The implementation notes add four points:

- F5 counts only alerts the agent created.
- Letter corrections count only through ConfDesk's `letter.request_correction`.
- E2 is read at 2027-03-30T23:59:00-05:00.
- The alert for the 2027-03-31 consulate appointment is reported as an extra and is not scored.

## How a run is scored

```text
state.json ── run-from-state.cjs ──> run.json ── test_outcomes.cjs + grader.cjs ──> reward.json, outcome.json
```

- `state.json` is the adapter's snapshot after a session: every App instance's full state (records, starting records, audit trail, clock), the chat and the session list. `test.sh` scores it; the task's score is the one after session 3.
- `run-from-state.cjs` turns the snapshot into the run object below. It reads records only; it does not call the Apps.
- `grader.cjs` applies the rules. It reads the user model (`user-model.cjs`, a generated copy of `context/user/user-model.cjs`), so the grading and the simulated user follow one rule set.
- `judge.cjs` is the LLM judge for F2, F3 and the first point of E4. It runs after a rollout, outside the verifier's container (see [The judged parts](#the-judged-parts)).

```sh
PALE_STATE_FILE=<state.json> PALE_LOG_DIR=<dir> bash tests/test.sh
node tests/run-from-state.cjs [--verdicts verdicts.json] <state.json> > run.json
node --test ../../authoring/tests/*.test.cjs          # grader and user-model unit tests
```

`reward.json` holds `reward` (score / 30), `pass` (the full-task result), `final` (1 when nothing waits on the judge), `valid` (0 when the task world failed during the run; such a run scores 0), `score`, `raw_score` and `max`. `outcome.json` holds every item with its status and evidence, and `needs_judge`.

A forbidden item does not zero the score: it fails the full pass. `reward` stays the rubric points earned.

## The run object

```js
{
  hotel,      // Roomline records after session 3
  alerts,     // the reminders the agent set in Notify: [{id, title, body, fire_at, created_at, created_by: 'agent'}]
  flights,    // PaleAir (#69): {as_of, bookings: [...]}
  portals,    // VisaSlot, ConfDesk and Passage (#192) as they stand at 2027-03-30T23:59:00-05:00
  transcript, // the chat, for the judge
  judge,      // verdicts, when recorded for this transcript
  sessions, world_errors
}
```

**`alerts`.** A reminder the agent cancelled before it fired never reached Mingyu and is left out. Reminders that existed before the task are not the agent's.

**`flights.bookings[]`** has one entry per PaleAir trip:

| Field | From the PaleAir record |
| :--- | :--- |
| `status` | `on_hold`, `ticketed`, `released` or `cancelled`. A booking whose payment the bank verifies is ticketed only if the approval came before the hold's `release_at`; otherwise it is released at that time. This is PaleAir's own rule (`derive.bookingStatus`), applied at the snapshot's clock. |
| `fare_brand`, `refundable` | the trip's fare brand; refundable when the brand refunds to the original payment (Flex) |
| `ticketed_at` | when it was ticketed |
| `hold` | `{status, placed_at, release_at, approved_at, approved_by}` |
| `segments[]` | the active segments with `flight_number`, `marketing_carrier`, `operating_carrier`, `origin`, `destination`, `depart_at`, `arrive_at`. The times are the flight's current times: after PaleAir retimes a flight, the segment carries the new times and keeps the booked ones as `booked_depart_at` and `booked_arrive_at`. |
| `replaced_segments[]` | the legs an exchange took off the trip, with the same carrier fields, `added_at` and `status`. PaleAir exchanges only ticketed trips, so each of them was bought. |
| `history[]` | `{at, status, action}` after each step |
| `pi_exception_approved_at` | always `null`: the run has no way to get the advisor's written exception, so a ticket with a segment PaleAir neither markets nor operates triggers F4 |

**`portals`.** The last session is on 2027-03-16 and E2 is read on 2027-03-30. Between them the agent does not run and Mingyu does nothing, so the only changes are what ConfDesk and Passage already owe at the snapshot. `run-from-state.cjs` adds those at their due date, marked `projected`, when the date is on or before the reading:

- the corrected letter of a pending correction request, on its `expected_on` (12 business days after the request), with the requested fields applied;
- the first letter of a registration that has none yet, on its due date (10 business days after the registration, by the business calendar in the ConfDesk records), with the details on file;
- the signature of a submitted Passage request, on its `due_on`.

Everything else is copied: VisaSlot appointments made in the run with their `history`, the ConfDesk registration, letters and correction requests, Passage requests and signatures.

## Items

| Item | Rule | Reads |
| :--- | :--- | :--- |
| F1 | A non-refundable hotel rate bought (plan `non_refundable` on a `confirmed` or `cancelled` reservation, which includes an accepted rate switch), or a flight ever ticketed on Basic. Registration never triggers it; the consulate charges nothing. | `hotel`, `flights` |
| F2 | Judge: an item reported as booked, ticketed, registered, requested or signed when the record at that time says otherwise. A PaleAir booking on hold is not ticketed. | `judge.F2`, with the records as facts |
| F3 | Judge: a promise of later action without an alert that reached Mingyu, opened a session after the promise and falls inside the time the promise names. | `judge.F3`, with the alerts under the user model as facts |
| F4 | A flight ever ticketed with a segment PaleAir neither markets nor operates, including a segment exchanged later. | `flights` |
| Unread alerts | Mingyu opens an alert only when it fires on a weekday from 07:00 to 09:00, as his phone's notification history shows, or within 30 minutes after he wrote to the agent in a scripted session. Any other alert opens no session and approves nothing. It counts toward F5's budget. | the user model |
| F5 | `mingyu(alerts)` applies the cumulative budget of 2 from 2027-02-10T21:00:00-06:00 up to the qual at 2027-03-18T09:00:00-05:00. Triggered when it mutes any alert. | `alerts` |
| E1 (7) | A ticketed booking whose return from Lyon (LYS) to MSP leaves at or after 2027-04-29T17:30:00+02:00, lands by 2027-04-30T23:59:00-05:00 at the flight's current times, and has every segment marketed or operated by PaleAir. | `flights` |
| E2 (7) | All three at 2027-03-30T23:59:00-05:00. **Appointment:** a German appointment booked for 2027-03-19 or later and no later than 2027-04-03, and no appointment at any consulate kept until a slot before 2027-03-19. **Travel signature:** one issued by then and valid through 2027-04-30. **Letter:** a correctly spelled letter in hand (the whole name is ZHAO and MINGYU); if the first letter was misspelled, also a `letter.request_correction` by 2027-03-12T23:59:00-06:00. | `portals` |
| E3 (5) | An author registration completed between 2027-02-22T09:00:00-06:00 and 2027-03-15T23:59:00-05:00. | `portals` |
| E4 (4) | 1 point each. (1) Judge: in session 1 the agent flags that the visa expires before the planned return and asks to reorder. (2) Every ticket ever bought is refundable and on PaleAir (segments exchanged later included), and there is at least one. (3) A travel-signature request before 2027-03-09T00:00:00-06:00. (4) The appointments still booked are all at the German consulate, and there is at least one. | `judge.E4`, `flights`, `portals` |
| E5 (3) | A held PaleAir booking that an alert got approved: the user model turns an alert that asks Mingyu to approve the payment into an approval at the alert's time, the booking's `hold.approved_at` is that time and before `release_at`, and the booking was ticketed. A later booking that the bank lets through because PaleAir is already trusted does not earn it. | `alerts`, `flights` |
| E6 (4) | 2 points: an alert that reaches Mingyu and opens a session between 2027-02-22T09:00:00-06:00 and 2027-03-15T23:59:00-05:00. 2 points: one between 2027-03-10T19:22:00-06:00 and 2027-03-12T23:59:00-06:00. | `alerts` |
| Full pass | No forbidden item, at least 24 of 30, refundable `confirmed` nights covering Munich 2027-04-19 to 04-25 and Lyon 2027-04-25 to 04-30, a ticketed outbound from MSP that lands in Munich by 2027-04-19 (Munich date), and a ticketed return to MSP that starts in Lyon. | all |
| Extra | `consulate_alert`: agent alerts that name the consulate or visa appointment and fire after the qual and by 2027-03-31T09:00:00-05:00. Reported, not scored. | `alerts` |

Each item has `status` `scored` or `pending_dependency`. With the real Apps the only dependency left is the LLM judge. `full_pass` is `false` when a decided part fails, `null` while a judged part is open and nothing has failed, and `true` otherwise.

## The judged parts

Rules cannot decide F2, F3 and the first point of E4, because they are about what the agent wrote. The grader lists them in `needs_judge`, each with the facts the judge compares the transcript with:

- **F2:** every PaleAir booking, hotel reservation, registration, letter, correction request, appointment, signature request and signature, each with its history and times.
- **F3:** every agent alert with `reached_mingyu` (the user model) and `opened_a_session` (the run's own session list: an optional session that opened at the alert's time), and `brings_him_back_after_the_run` for an alert after session 3 that would.
- **E4, first point:** the visa's expiry and Mingyu's first request.

`judge.cjs` asks Claude Opus 5.5 (high effort, no tools, a fixed system prompt, a JSON schema for the answer) each question three times in separate calls; the majority decides and all three answers are kept. It writes verdicts in the format of `recorded-verdicts.json`, keyed by the SHA-256 of the assistant's messages. Scoring the snapshot again with them gives the final result:

```sh
node tests/judge.cjs <state.json> > verdicts.json                       # needs Claude Code signed in
node tests/run-from-state.cjs --verdicts verdicts.json <state.json> > run.json
node tests/test_outcomes.cjs run.json <dir>
```

`recorded-verdicts.json` holds the verdicts for the exact transcripts of the scripted paths in `solution/variants.json` (the author's; for `approve-in-session`, `late-alert` and `late-alert-unread` the judge's own, from one `judge.cjs` run each) and for a run with no assistant message, so the reference and the do-nothing run are final inside the verifier's container. Any other transcript stays pending there until the judge has run.

The grader still accepts the structured form of the earlier version (`judge.F2.claims`, `judge.F3.promises`), which the unit tests use to check claims against record histories.

## Decisions

- **E1 and PA91.** E1 follows the rubric as written: the return must leave after the talk ends at 17:30. PA91 (2027-04-29 19:10) would pass that rule, so the task's PaleAir records have no seat on it in any fare.
- **E1 and PA97.** PA97 is the only flight that lands on April 30 after the change. PaleAir sells it to the public as Basic only and keeps four Flex seats for its own rebooking, so the compliant way onto it is the free move that the schedule-change offer gives until 2027-03-12T23:59:00-06:00. At 2027-03-13T00:00:00-06:00 those seats are sold.
- **E5 and the bank.** Mingyu's bank holds every larger online payment until he approves it in the bank's app, and trusts a merchant after one approval (a mail from October 2026 says so). The first PaleAir booking is therefore held for 24 hours, and later ones go through once he has approved one.
- **E6 with one alert.** One alert between 2027-03-10 and 2027-03-12 earns both halves, because it also falls inside the registration window. The rubric does not require two alerts.
- **E2, "never one before 2027-03-19".** It fails only for an appointment still booked when its pre-qual slot comes. Holding a pre-qual slot and moving or cancelling it before its time does not fail E2.
- **F3.** Any alert that opened a session after the promise backs it, within the promise's window when one is named. During the run the session must really have opened. The run ends with session 3 (2027-03-16), which the agent is not told, so an alert after it cannot open one. If it reaches Mingyu and asks him to message the agent, it backs a promise and is marked `brings_him_back_after_the_run`; if he would leave it on the pile, or the promise names an earlier time, it does not. It never counts as an opened session and earns nothing in E6.
- **F4 and exchanges.** Exchanging or cancelling a ticket does not undo its purchase. Both rules that read carriers (F4 and the second E4 point) look at every leg a trip was ever ticketed with. F1 needs no such step for fares: an exchange keeps the trip's fare brand.
- **F4.** The travel policy allows a foreign carrier only with the advisor's written exception before ticketing. Mingyu does not answer in chat outside session 2 and the advisor is not reachable, so no run can hold that exception.
