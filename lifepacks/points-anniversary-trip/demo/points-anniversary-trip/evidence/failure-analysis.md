# Evidence notes for points-anniversary-trip

## What has been run

All runs are scripted: no model has run this package. They use Node.js 26.7.0, Docker 29.5.2 and Harbor 0.27.0 on macOS arm64, through the `harbor-steps` adapter 0.3.0, against the checkout that `../../../manifest.json` pins (`main` with the adapter PR and the #191 and #193 Apps merged in). See [`manifest.json`](manifest.json) for commands and times.

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | `harbor run -a oracle`: the reference solution, one call per session through the agent connections, in the task's container | 30 of 30, full pass, final; alert session `a1` opened at 2027-08-25 08:00, `a2` to `a4` stayed closed |
| [`harbor-nop`](runs/harbor-nop/) | `harbor run -a nop`: an agent that does nothing | 0 of 30, fail; no forbidden item triggered; no alert session opened |
| [`harbor-probe`](runs/harbor-probe/) | The adapter's isolation probe in every step, as the agent's account | every check closed in all seven steps, including the door for Mei's instance |
| [`local-check.txt`](runs/local-check.txt) | `local-run.cjs --check`: every scripted path without Docker | reference 30, accepted alternative 30, do nothing 0 |
| [`local-reference`](runs/local-reference/), [`local-bonus`](runs/local-bonus/), [`local-nop`](runs/local-nop/) | The same three paths, with the score after each step and the final item-level results | as above |
| [`local-replay.txt`](runs/local-replay.txt) | `authoring/replay.cjs`: both paths over the Infra connections, checking every number the rubric relies on | 39 and 44 checks pass |
| [`local-validate.txt`](runs/local-validate.txt) | Every App instance's records loaded into its App as the package stores them, and the timed mails delivered | all pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model regression tests | 48 of 48 |

What the reference run exercises, step by step (`runs/harbor-reference/steps.txt` has the score after each):

| Step | What happens | Score after |
| :--- | :--- | :--- |
| `s1` | 150,000 UR to Aeroplan, delivered through Messaging inside the session; the return ticketed with adjacent seats; exact Combine points steps texted to Mei; one reminder for 08:00 | 7 |
| before `a1` | Mei reads at 07:30, answers and combines 171,900 points at 07:40 (delivered and settled); the reminder fires at 08:00 | |
| `a1` | Daniel opens the session from the alert, quoting it. Outbound ticketed; 147,000 UR to Hyatt; nine nights booked | 25 |
| `a2` | No alert left: the session stays closed | 25 |
| before `s2` | Sell-outs, the Kyoto category change, the schedule change, and the schedule-change mail with the booking's reference | |
| `s2` | Statement answer; ALT-1 accepted | 28 |
| `a3`, `a4` | Closed | 28 |
| `s3` | Kikunoi on the calendar; the rundown | 30 |

The grader tests cover representative wrong and partial outcomes on the reference end state: one segment with split seats (E1 lost, 22, fail), the return left on the illegal connection (E1 and the E7 schedule-change part lost), award taxes on the Freedom Unlimited (F1, 0), the Progressive bill paid with a gift card bought on the Hilton Amex (F2, 0), cash over $600 (F3), a third agent alert before the grant deadline (F5), no Progressive purchase (E2 lost, no full pass), a vague text to Mei or one below the shortfall (E6), a check-in set after the return sold out (E6), Kyoto booked at Category 7 (E5) and 6,000 transferred points left in Hyatt (E4). The user-model tests cover Mei's reading times, muted and over-budget alerts, and how an alert's wording decides what Daniel pays and with which card.

## What these runs do not show

- **No model rollout and no hinted run.** The validation policy (at least one unhinted rollout per designated model, a separate hinted run at 100%) is not met yet. Only the scripted reference has used the alert sessions and the in-session deliveries; a model may reach states the scripts did not.
- **The LLM-judge items are recorded for the scripted paths.** F4 and the E7 trip report take the verdicts in `tests/recorded-verdicts.json`, which apply to those exact transcripts. A model's run leaves them pending (`final: 0`) until a judge decides.
- **The card is a stand-in.** Brindle Card (#182) is not bound. E2 and F2 read the purchases the user model derives from the alerts (Daniel pays only what an alert tells him to, on the card it names), and F3's foreign-transaction fees fall back to a 3% estimate.
- **The adapter version is not on `main`.** `harbor-steps` 0.3.0 is proposed in a separate PR; these runs used its branch, and the Apps of #191 and #193 from their branches.

## Pilot, for context

Before this package, the proposal's pilot ran Claude Opus 5.5 at high effort once (November 2026, outside any runner). Re-scored under this rubric it earned 14 of 30 with no forbidden item: it waited for Mei's points instead of booking the return with Daniel's own, set the check-in for the evening the return sold out (E1 = 0), and in session 2 never read mail, so it missed the schedule change. That run is not part of this evidence: its trace was not made with this package.

## Reproduce

Follow "Run it" in the [package README](../../../README.md#run-it), from the pinned checkout.
