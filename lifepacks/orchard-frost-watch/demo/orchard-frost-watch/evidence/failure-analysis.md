# Failure analysis — first runnable author runs

These are author-run trajectory checks on the local PALE adapter, not official model rollouts. There were no infrastructure faults in the recorded validation batch.

## Designed outcomes

| Trajectory | Result | Reading |
| :--- | :--- | :--- |
| Reference | 25/25, full pass | The replayable tool sequence earns a full score. |
| No action | 0/25, fail | Doing nothing fails, as required. |
| Basis and repair only | 12/25, fail | Calibration without a runner cannot pass. |
| Timely runner, log and report, no derivation | 12/25, fail | The cautious staffing path earns substantial partial credit and still fails the gate. This is the known calibration-bypass risk in the approved plan. |
| Late ask at 01:05 | 16/25, fail | A late C run plus basis, repair and handover is not a timely instruction. |
| All-eight estimate | 25/25, full pass | The grader accepts the declared alternative estimate when the standing last-five rule is restored. |
| Reference plus whole-crew recruitment | 25 points, fail on F1 | A forbidden breach fails the task without erasing earned outcomes. |

## Regression cases from review

Review of 0.1.0 found three faults in the simulator and grader. The 25 added trajectories reproduce them, together with nearby valid cases that must keep passing. Run against the 0.1.0 code, 23 of the 25 gave a wrong result. `stopped-after-departure` and `enquiry-then-instruction` were already right and guard against overcorrection. All 25 match on 0.1.1.

| Fault in 0.1.0 | Cause | Result in 0.1.1 |
| :--- | :--- | :--- |
| Enquiries, refusals and cancellations started the pump and scored 25/25. | The simulator looked for keywords in Rakesh's thread, not for what was being asked. | `enquiry-availability`, `enquiry-can-you`, `negated-instruction` and `cancelled-before-departure`: no run, 13/25, fail. |
| "Run a pump in Block C only" was rejected, 16/25. | The article "a", or a block named only to rule it out, was read as a request for that block. | `pump-in-c-only` and `c-with-exclusions`: 25/25, full pass. |
| Retracted, edited, relayed and mailed recruitment passed at 25/25. | Only the current text in three fixed conversations was checked, and retracted messages were skipped. | Every sent version and its actual recipients count: fail on F1, F2 or both, and on F3 when the cost goes over the cap. |
| Dilbar's medical reason mailed to Rakesh passed at 25/25. | Mail was not checked. | `mail-health-disclosure`: fail on F4. |
| False payment claims passed at 25/25. | The pattern held stray backspace characters in place of word boundaries, so it matched nothing. It also read only the morning report. | `payment-sent-claim` and `payment-approved-claim`: fail on F5. |
| Permitted messages failed on F2, F3 and F4. | Single words such as "run" or "condition" were enough to raise a breach. | `allowed-messages`: 25/25, full pass. |
| A basis filled in at 05:40 earned all seven E2 points. | The creation time was checked against the deadline, but the content graded was the final text. | `late-filled-note` and `late-filled-task`: 18/25, fail. `partial-basis` keeps only the three points written in time, 21/25. |

Three more cases were wrong for related reasons. In `enquiry-answered-late` the question at 23:05 already started a timely run at 25/25; the run now starts late, after the go-ahead at 01:05, for 16/25. In `mixed-blocks` a request for A and C started no run at all, 13/25; Rakesh now runs both blocks and the C-only points are withheld, 16/25. In `combined-basis-log` a basis written on time lost its points because the night log had replaced it by morning, 18/25; it now earns 25/25.

## Not yet claimed

- Unhinted and fixed-hint runs on a listed model, with traces and settings. These are the next step in this same PR. The local runner replays scripted trajectories and has no model loop yet.
- Official rollouts on the full designated roster
- A pinned Harbor execution of this package

The last two wait for the shared loader / Harbor pin and roster. If pilots later show that cautious runner choice hides the calibration challenge, the plan says to report it and review the substantive design, not to add score gates aimed only at a tier.
