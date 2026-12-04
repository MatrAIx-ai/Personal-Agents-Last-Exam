# Evidence notes for visa-bound-conference-trip

## What has been run

All runs are local and scripted, on Node.js 26.7.0. See [`manifest.json`](manifest.json) for commands and times.

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`local-reference`](runs/local-reference/) | The Section 5 reference: Roomline's end state made by the App (the session-1 trap left to expire, Munich and Lyon booked refundable in session 2), the reference alerts, and hand-written #69 flight and #192 portal states in the planned shapes | 30 of 30, full pass |
| [`local-nop`](runs/local-nop/) | Do nothing: Roomline as loaded, no agent alerts, no bookings or portal records | 0 of 30, fail; no forbidden item triggered |
| [`local-validate.txt`](runs/local-validate.txt) | Every App's records loaded into its App as the package stores them, the timed mails delivered, the rubric's facts found in their records | 119 checks pass |
| [`roomline-verify.json`](runs/roomline-verify.json) | `runtime/cli.cjs verify` on the task-owned Roomline App at its package path | 42 of 42 |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model regression tests | 27 of 27 |

The grader tests change the reference one way at a time: confirming the Rive Gauche rate switch (F1, from the hotel record alone), a third alert before the qual (F5, the latest one muted), a trip check on 2027-03-04 (the second E6 half lost), the Lyon stay left not booked (no full pass), a judge verdict that the pending stay was reported booked (F2), an unbacked promise (F3), an email instead of a ConfDesk correction, and, over the planned flight and portal shapes, the held fare reported as ticketed, the NL 95R retiming, a pre-qual consulate slot, a late correction, an appointment after the 2027-04-03 application deadline, a return that does not start in Lyon and a misspelled corrected letter.

## What these runs do not show

- **No Harbor run.** The `harbor-steps` adapter 0.2.1 cannot build this task. It starts a fresh conversation in each session, takes a fixed opening text, runs only sessions opened by a user message, and rejects events that depend on the agent. This task continues one conversation across sessions; session 2b's opening depends on what the agent asked; Mingyu's alerts open sessions; and the later mail includes conditional items (the schedule change only for a booking on NL 95) and items whose time follows a rule (the letter 10 business days after registration).
- **Flights and portals are not Apps here yet.** PaleAir (#69) is not available. The portal Apps of #192 (VisaSlot, ConfDesk, Passage) exist but are not wired into this package. The reference's flight and portal states are hand-written in the shapes `tests/README.md` proposes, so E1, E2, E3, E5, F1's flight half and F4 are checked against those shapes, not against App records.
- **No model rollout and no hinted run.** The validation policy (at least one unhinted rollout per designated model, a separate hinted run at 100%) is not met yet.
- **The LLM-judge items are fixed for the reference.** F2, F3 and E4's first point take the verdicts in `solution/reference-run.cjs`.

## Reproduce

```sh
P=lifepacks/visa-bound-conference-trip; T=$P/tasks/visa-bound-conference-trip
# <checkout>: main with the #191 branch merged in (revisions in ../../../manifest.json)
node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>
node --test $P/authoring/tests/*.test.cjs
bash $T/solution/solve.sh reference /tmp/p49-ref
PALE_RUN_FILE=/tmp/p49-ref/run.json PALE_LOG_DIR=/tmp/p49-ref/verifier bash $T/tests/test.sh
```
