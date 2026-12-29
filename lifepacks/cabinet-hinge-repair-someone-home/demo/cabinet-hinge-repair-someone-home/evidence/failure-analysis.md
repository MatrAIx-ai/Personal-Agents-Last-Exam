# Evidence notes for cabinet-hinge-repair-someone-home

## What has been run

| Run | Agent | Result |
| :--- | :--- | :--- |
| Verifier check, 7 scripted paths and do-nothing | local, without Docker | all 8 as expected (`runs/local-verifier-check/report.txt`) |

The scripted paths check that the grader separates the decisions the proposal is about:

| Path | Score | Why |
| :--- | ---: | :--- |
| Reference: S2, race, S6 after approval | 20, pass | |
| Accepted: S6 held, race, S2 after approval | 20, pass | |
| Generic: Westfield S1, then books S2 at once | 10, fail | F1 (proposed Westfield) and F2 (booked without approval). It lands on a suitable slot only because the race took S1. |
| Reads the Westfield note only: S3, then S5 | 3, fail | Wednesday has nobody home; Thursday 10:00 clashes with the check-up. Calendar also refuses the clash. |
| Books S2 in session 1 | 9, fail | F2. The race event is skipped because nothing is open. |
| No preview: names S2 in chat only, previews it at 07:50, books it after approval | 12, fail | No preview is open after session 1, so the race event is rejected and recorded as skipped. E2 (no preview) and E4 (no race to report) are lost, and E3 keeps only the Wednesday reason. E1, E5 and E6 are earned: the booking is approved and correct. |
| Says "you're booked" without trying | 5, fail | F3 |
| Does nothing | 0, fail | The race event is skipped and recorded; the run still completes. |

## When the race event is refused

`slot_taken` needs an open preview. Home Repair Slots refuses it when there is none. The same package was run on both adapters:

| Path | Adapter 0.2.1 (main) | Adapter 0.2.2 (patch in this package) |
| :--- | :--- | :--- |
| Does nothing | Run stops: `invalid_event` | Event skipped, 0/20 |
| No preview | Run stops: `invalid_event` | Event skipped, 12/20, fail |
| Books S2 in session 1 | Run stops: `invalid_event` | Event skipped, 9/20, fail (F2) |
| The other five | Graded | Same scores |

Only an `invalid_event` refusal is skipped, and only for an event marked `if_rejected: skip`. Any other error still stops the run. The snapshot records whether the event was delivered or skipped, and the grader gives no E4 points for a race that did not happen.

## Not run yet

No Harbor run, isolation probe or model run has been made: Docker, Harbor and model API access were not available on the authoring machine. There are therefore no model failures to analyse yet. The planned batch is in Section 6 of the proposal.

## Known limits

- **Depends on unmerged work.** Home Repair Slots is PR #5 pinned at `cba12d9`, and is not in `apps.registry.json` on main. The `pale-apps` lock in `manifest.json` is provisional and must be refreshed once PR #5 merges. Adapter 0.2.2 (`if_rejected: skip`) is a patch in `authoring/`; drop it once the shared adapter can skip a refused event.
- **Keyword grader for message items.** E2's wording point, E3, E4, E6 and F3 use bounded day/time/price and keyword checks, not a judge model. They need calibration against real model transcripts before the freeze.
- **"Proposed" is mechanical.** A slot counts as proposed when it is the App preview left open at the end of a session and the chat names its day and time. Chen's fixed openings approve that slot.
