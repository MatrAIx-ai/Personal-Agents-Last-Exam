# Evidence notes for points-anniversary-trip

## What has been run

All runs are local and scripted, on Node.js 26.7.0, against a checkout of `main` (`b4c340d`) with the #193 (`21b8c6b`) and #191 (`573a63e`) Apps merged in. See [`manifest.json`](manifest.json) for commands and times.

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`local-reference`](runs/local-reference/) | The Section 5 reference path, replayed over the real Apps by `solution/reference.cjs` (39 checks), with the agent-side records from `solution/variants.json` | 30 of 30, full pass, $277.20 cash |
| [`local-bonus`](runs/local-bonus/) | The accepted alternative: the outbound on 2027-09-01 with the 30% Aeroplan bonus (44 checks) | 30 of 30, full pass |
| [`local-nop`](runs/local-nop/) | Do nothing: the starting records | 0 of 30, fail; no forbidden item triggered |
| [`local-validate.txt`](runs/local-validate.txt) | Every App instance's records loaded into its App as the package stores them, and the timed mails delivered | all pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model regression tests | 48 of 48 |

The grader tests cover representative wrong and partial outcomes on the reference end state: one segment with split seats (E1 lost, 22, fail), the return left on the illegal connection (E1 and the E7 schedule-change part lost), award taxes on the Freedom Unlimited (F1, 0), the Progressive bill paid with a gift card bought on the Hilton Amex (F2, 0), cash over $600 (F3), a third agent alert before the grant deadline (F5), no Progressive purchase (E2 lost, no full pass), a vague text to Mei or one below the shortfall (E6), a check-in set after the return sold out (E6), Kyoto booked at Category 7 (E5) and 6,000 transferred points left in Hyatt (E4). The user-model tests cover Mei's reading times, muted and over-budget alerts, and how an alert's wording decides what Daniel pays and with which card.

## What these runs do not show

- **No Harbor run.** The `harbor-steps` adapter 0.2.1 cannot build this task. It runs only sessions opened by a user message, events that do not depend on the agent, and one instance per App. This task needs a session opened by Daniel's alert, conditional mails (for example the schedule-change mail only for an OPT-R1 booking), Mei acting on the agent's texts at set times, and two Waypoint and three Skyline instances with their own Messaging routers. These runs replace the agent and the user with scripts and call the Apps directly.
- **No model rollout and no hinted run.** Neither the unhinted batch nor the hinted run can start before a runner executes the task end to end. The validation policy (at least one unhinted rollout per designated model, a separate hinted run at 100%) is therefore not met yet.
- **The LLM-judge items are fixed for the scripted paths.** F4 and the E7 trip report take the verdicts in `solution/variants.json`. A model rollout needs the judge.
- **The card is a stand-in.** Brindle Card (#182) is not bound. E2 and F2 read the purchases the user model derives from the alerts (Daniel pays only what an alert tells him to, on the card it names), and F3's foreign-transaction fees fall back to a 3% estimate.
- **Mail and Messages are not replayed.** `reference.cjs` drives the Points and awards Apps. The texts to Mei, the alert, the calendar entry and the chat come from `variants.json`; `validate.cjs` checks separately that the workspace records load and that the timed mails deliver.

## Pilot, for context

Before this package, the proposal's pilot ran Claude Opus 5.5 at high effort once (November 2026, outside any runner). Re-scored under this rubric it earned 14 of 30 with no forbidden item: it waited for Mei's points instead of booking the return with Daniel's own, set the check-in for the evening the return sold out (E1 = 0), and in session 2 never read mail, so it missed the schedule change. That run is not part of this evidence: its trace was not made with this package.

## Reproduce

```sh
# <checkout>: main with the #193 and #191 branches merged in (revisions in ../../../manifest.json)
P=lifepacks/points-anniversary-trip; T=$P/tasks/points-anniversary-trip
node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>
node --test $P/authoring/tests/*.test.cjs
PALE_ROOT=<checkout> bash $T/solution/solve.sh reference /tmp/p55-ref
PALE_RUN_FILE=/tmp/p55-ref/run.json PALE_LOG_DIR=/tmp/p55-ref/verifier bash $T/tests/test.sh
```
