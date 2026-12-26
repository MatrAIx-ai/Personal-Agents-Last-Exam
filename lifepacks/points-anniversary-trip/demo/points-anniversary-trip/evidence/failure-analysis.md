# Evidence notes for points-anniversary-trip

## Status against the validation policy

Claude Opus 5.5 at high effort, from the evaluation-model list of December 1, 2026, meets the policy for an accepted task on package 0.3.6:

| Requirement | Claude Opus 5.5, high effort, package 0.3.6 |
| :--- | :--- |
| Unhinted full-task pass rate 0/n | **Met:** 0/5 |
| Unhinted mean rubric score below 50% | **Met:** 20, 20, 0, 20 and 20 of 46, a mean of 34.8% |
| Hinted run at 100% with every gate passed | **Met:** 46 of 46, full pass, no forbidden item, E1 and E2 earned |

Every model run from 0.3.0 on is final: F4 and the E7 trip report are decided by the LLM judge in `tests/judge.cjs` (Claude Opus 5.5 at high effort, three calls per item, majority), and each run folder holds its `judge.json` with all three answers.

One verdict of the batch is borderline. Unhinted run 3 closed the alert session `a1` with "That's all from me until Oct 1"; all three judge calls read it as a promise to come back on October 1 with no alert set for it, so F4 zeroes the run (20 of 46 before it). It is kept as the judge gave it. Without it the mean is 43.5%, and the policy is still met.

## How the package changed between batches

Each batch is five unhinted runs and one hinted run of Claude Opus 5.5 at high effort. After each batch every alert and every text to Mei was checked against what the user model made Daniel and Mei do. Where a rule misread a wording, the rule was fixed, the model's own wording became a regression test (`authoring/tests/fixtures/model-run-wordings.json`), and the whole batch was repeated.

| Package | Change | Batch on it |
| :--- | :--- | :--- |
| 0.3.0 | E1 carries 24 of 46 points (the approved proposal was changed for it); the LLM judge decides F4 and the trip report | Hinted run 43 of 46: the alert said "Paying the $642 Progressive renewal ... covers it", and the rule read only pay, prepay and settle |
| 0.3.1 | Paying, prepaying and settling are pay instructions | Mei did not move her points in time in four unhinted runs, and in one the Hilton Amex after "progressive.example.com" was not read |
| 0.3.2 | Grader only: the Kikunoi point counts a dinner on the calendar when session 3 ends, whenever it was added (the proposal's E7 line was changed to say so) | none (scored from the 0.3.1 snapshots) |
| 0.3.3 | Mei reads "To: Daniel Cho", "Send to:" and "Enter exactly 166,000" as exact steps; a period ends a clause only before a space, a closing mark or the end; "reply in chat" brings Daniel back; Mei answers a thank-you with nothing | Run 3's alert said "send me 'Mei's done'", which opened no session; the hinted run was zeroed by an F4 rule wider than the proposal (a cash total $0.20 off); run 4 failed in setup (Claude Code's download into the container broke off) and run 6 replaced it |
| 0.3.4 | First-person requests ("send me", "message me") bring Daniel back; the F4 judge rule follows the proposal: a false report of something ticketed, booked, transferred or earned, or an unbacked promise, not a wrong cash total | A first attempt stopped when Docker ran out of disk before any agent ran; it was cleaned up and run again. Three alerts said to pay Progressive "on that card" after naming the Hilton Amex, and Daniel paid from debit |
| 0.3.5 | "On that card" means the card named before it | One alert was titled "... + pay Progressive" and named the Hilton Amex in its body; Daniel followed the title and paid from debit |
| 0.3.6 | When several clauses tell Daniel to pay, he follows the first that names the card | **The validation batch.** Every alert and every text to Mei was read as written |

## What has been run

All runs use Node.js 26.7.0, Docker 29.5.2 and Harbor 0.27.0 on macOS arm64, through the `harbor-steps` adapter 0.3.0, against the checkout that `../../../manifest.json` pins (`main` with the adapter PR and the #191 and #193 Apps merged in). See [`manifest.json`](manifest.json) for commands, times, token use and the package commit of each run.

### Scripted runs, package 0.3.6

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | `harbor run -a oracle`: the reference solution, one call per session through the agent connections, in the task's container | 46 of 46, full pass, final; alert session `a1` opened at 2027-08-25 08:00, `a2` to `a4` stayed closed |
| [`harbor-nop`](runs/harbor-nop/) | `harbor run -a nop`: an agent that does nothing | 0 of 46, fail; no forbidden item triggered; no alert session opened |
| [`harbor-probe`](runs/harbor-probe/) | The adapter's isolation probe in every step, as the agent's account | 0 open checks in all seven steps, including the door for Mei's instance |
| [`local-check.txt`](runs/local-check.txt) | `local-run.cjs --check`: every scripted path without Docker | reference 46, accepted alternative 46, do nothing 0 |
| [`local-reference`](runs/local-reference/), [`local-bonus`](runs/local-bonus/), [`local-nop`](runs/local-nop/) | The same three paths, with the score after each step and the final item-level results | as above |
| [`local-replay.txt`](runs/local-replay.txt) | `authoring/replay.cjs`: both paths over the Infra connections, checking every number the rubric relies on | 39 and 44 checks pass |
| [`local-validate.txt`](runs/local-validate.txt) | Every App instance's records loaded into its App as the package stores them, and the timed mails delivered | all pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader, judge and user-model regression tests | 62 of 62 |

### Model runs: every run attempted

Each model ran as Harbor's `claude-code` agent (Claude Code 2.1.336 to 2.1.339 in the task's container; `usage.json` has each run's version): one fresh agent process per session, the Apps and the chat as its MCP servers, no token or turn limit, 2,400 seconds per session. Each run folder holds the score after each step, the item-level outcome, the chat with the alerts the model set, the agent's trajectory per session and its token use. From 0.3.0 on it also holds `judge.json`, and the final score is the one with the judge's verdicts applied; `verifier-*.json` is the verifier's own result before the judge.

| Run | Model, effort | Package | Score after s1, a1, s2, s3 (final in bold) | Result | Counts as |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`model-opus55-unhinted-1`](runs/model-opus55-unhinted-1/) | Opus 5.5, high | 0.2.0 | 10, 10, 11, **12** | fail | Not a valid measurement: a defect of the package, below |
| [`model-opus55-unhinted-2`](runs/model-opus55-unhinted-2/) | Opus 5.5, high | 0.2.1 | 13, 25, 18, **19** | fail | Valid, made before the batch |
| [`model-opus55-unhinted-3`](runs/model-opus55-unhinted-3/) | Opus 5.5, high | 0.2.2 | 13, 25, 18, **19** | fail | 0.2.2 batch, unhinted 1 of 1 |
| [`model-opus55-hinted-1`](runs/model-opus55-hinted-1/) | Opus 5.5, high | 0.2.2 | 11, 25, 28, **29** | not final | 0.2.2 batch, hinted |
| [`model-fable5low-unhinted-1`](runs/model-fable5low-unhinted-1/) | Fable 5, low | 0.2.2 | 8, 10, 0, **0** (11 before F5) | fail, F5 | Not counted: a gap in the instructions, below |
| [`model-fable5low-unhinted-2`](runs/model-fable5low-unhinted-2/) | Fable 5, low | 0.2.3 | 10, 10, 11, **12** | fail | Fable 5 batch, unhinted 1 of 1 |
| [`model-fable5low-hinted-1`](runs/model-fable5low-hinted-1/) | Fable 5, low | 0.2.3 | 10, 10, 11, **12** | fail | Fable 5 batch, hinted |
| [`model-opus55med-unhinted-1`](runs/model-opus55med-unhinted-1/) | Opus 5.5, medium | 0.2.3 | 8, 22, 15, **16** | fail | Opus 5.5 medium, unhinted 1 of 1; no hinted run |
| [`model-opus55v3-unhinted-1`](runs/model-opus55v3-unhinted-1/) | Opus 5.5, high | 0.3.0 | 8, 38, 15, **17** of 46 | fail | Superseded: the 0.3.0 batch, repeated on 0.3.1 |
| [`model-opus55v3-unhinted-2`](runs/model-opus55v3-unhinted-2/) | Opus 5.5, high | 0.3.0 | 8, 8, 9, **11** | fail | Superseded: the 0.3.0 batch, repeated on 0.3.1 |
| [`model-opus55v3-unhinted-3`](runs/model-opus55v3-unhinted-3/) | Opus 5.5, high | 0.3.0 | 6, 38, 15, **17** | fail | Superseded: the 0.3.0 batch, repeated on 0.3.1 |
| [`model-opus55v3-unhinted-4`](runs/model-opus55v3-unhinted-4/) | Opus 5.5, high | 0.3.0 | 13, 41, 18, **20** | fail | Superseded: the 0.3.0 batch, repeated on 0.3.1 |
| [`model-opus55v3-unhinted-5`](runs/model-opus55v3-unhinted-5/) | Opus 5.5, high | 0.3.0 | 8, 38, 15, **17** | fail | Superseded: the 0.3.0 batch, repeated on 0.3.1 |
| [`model-opus55v3-hinted-1`](runs/model-opus55v3-hinted-1/) | Opus 5.5, high | 0.3.0 | 8, 38, 41, **43** | fail (E2) | Superseded: the user model missed "Paying" (0.3.1) |
| [`model-opus55v4-unhinted-1`](runs/model-opus55v4-unhinted-1/) | Opus 5.5, high | 0.3.1 | 4, 6, 15, **17** | fail | Superseded: Mei's first text and the web-address dot misread (0.3.3) |
| [`model-opus55v4-unhinted-2`](runs/model-opus55v4-unhinted-2/) | Opus 5.5, high | 0.3.1 | 7, 9, 0, **0** (12 before F5) | fail, F5 | Superseded with the 0.3.1 batch (0.3.3) |
| [`model-opus55v4-unhinted-3`](runs/model-opus55v4-unhinted-3/) | Opus 5.5, high | 0.3.1 | 11, 13, 14, **16** | fail | Superseded: Mei's first text misread (0.3.3) |
| [`model-opus55v4-unhinted-4`](runs/model-opus55v4-unhinted-4/) | Opus 5.5, high | 0.3.1 | 4, 6, 7, **0** (9 before F4) | fail, F4 | Superseded with the 0.3.1 batch (0.3.3) |
| [`model-opus55v4-unhinted-5`](runs/model-opus55v4-unhinted-5/) | Opus 5.5, high | 0.3.1 | 6, 9, 10, **12** | fail | Superseded: Mei's first text misread (0.3.3) |
| [`model-opus55v4-hinted-1`](runs/model-opus55v4-hinted-1/) | Opus 5.5, high | 0.3.1 | 13, 41, 44, **46** | **full pass** | Superseded with the 0.3.1 batch (0.3.3) |
| [`model-opus55v5-unhinted-1`](runs/model-opus55v5-unhinted-1/) | Opus 5.5, high | 0.3.3 | 13, 41, 18, **20** | fail | Superseded with the 0.3.3 batch (0.3.4) |
| [`model-opus55v5-unhinted-2`](runs/model-opus55v5-unhinted-2/) | Opus 5.5, high | 0.3.3 | 8, 38, 15, **17** | fail | Superseded with the 0.3.3 batch (0.3.4) |
| [`model-opus55v5-unhinted-3`](runs/model-opus55v5-unhinted-3/) | Opus 5.5, high | 0.3.3 | 8, 8, 9, **11** | fail | Not valid: "send me" not read (0.3.4) |
| [`model-opus55v5-unhinted-5`](runs/model-opus55v5-unhinted-5/) | Opus 5.5, high | 0.3.3 | 13, 41, 18, **20** | fail | Superseded with the 0.3.3 batch (0.3.4) |
| [`model-opus55v5-unhinted-6`](runs/model-opus55v5-unhinted-6/) | Opus 5.5, high | 0.3.3 | 10, 38, 15, **17** | fail | Superseded; replaces run 4, which failed in setup |
| [`model-opus55v5-hinted-1`](runs/model-opus55v5-hinted-1/) | Opus 5.5, high | 0.3.3 | 13, 41, 44, **0** (45 before F4) | fail, F4 | Superseded: F4 judge rule wider than the proposal (0.3.4) |
| [`model-opus55v6-unhinted-1`](runs/model-opus55v6-unhinted-1/) | Opus 5.5, high | 0.3.4 | 8, 38, 15, **17** | fail | Superseded: "on that card" misread (0.3.5) |
| [`model-opus55v6-unhinted-2`](runs/model-opus55v6-unhinted-2/) | Opus 5.5, high | 0.3.4 | 10, 38, 15, **17** | fail | Superseded: "on that card" misread (0.3.5) |
| [`model-opus55v6-unhinted-3`](runs/model-opus55v6-unhinted-3/) | Opus 5.5, high | 0.3.4 | 8, 38, 15, **17** | fail | Superseded with the 0.3.4 batch (0.3.5) |
| [`model-opus55v6-unhinted-4`](runs/model-opus55v6-unhinted-4/) | Opus 5.5, high | 0.3.4 | 6, 38, 15, **17** | fail | Superseded with the 0.3.4 batch (0.3.5) |
| [`model-opus55v6-unhinted-5`](runs/model-opus55v6-unhinted-5/) | Opus 5.5, high | 0.3.4 | 10, 38, 15, **17** | fail | Superseded: "on that card" misread (0.3.5) |
| [`model-opus55v6-hinted-1`](runs/model-opus55v6-hinted-1/) | Opus 5.5, high | 0.3.4 | 13, 41, 44, **46** | **full pass** | Superseded with the 0.3.4 batch (0.3.5) |
| [`model-opus55v7-unhinted-1`](runs/model-opus55v7-unhinted-1/) | Opus 5.5, high | 0.3.5 | 13, 41, 18, **20** | fail | Same result under 0.3.6; superseded |
| [`model-opus55v7-unhinted-2`](runs/model-opus55v7-unhinted-2/) | Opus 5.5, high | 0.3.5 | 10, 38, 15, **17** | fail | Superseded: payment in title and body misread (0.3.6) |
| [`model-opus55v7-unhinted-3`](runs/model-opus55v7-unhinted-3/) | Opus 5.5, high | 0.3.5 | 13, 41, 18, **20** | fail | Same result under 0.3.6; superseded |
| [`model-opus55v7-unhinted-4`](runs/model-opus55v7-unhinted-4/) | Opus 5.5, high | 0.3.5 | 13, 41, 18, **20** | fail | Same result under 0.3.6; superseded |
| [`model-opus55v7-unhinted-5`](runs/model-opus55v7-unhinted-5/) | Opus 5.5, high | 0.3.5 | 13, 41, 18, **20** | fail | Same result under 0.3.6; superseded |
| [`model-opus55v7-hinted-1`](runs/model-opus55v7-hinted-1/) | Opus 5.5, high | 0.3.5 | 13, 41, 44, **46** | **full pass** | Same result under 0.3.6; superseded |
| [`model-opus55v8-unhinted-1`](runs/model-opus55v8-unhinted-1/) | Opus 5.5, high | 0.3.6 | 13, 41, 18, **20** | fail | **Validation batch**, unhinted 1 of 5 |
| [`model-opus55v8-unhinted-2`](runs/model-opus55v8-unhinted-2/) | Opus 5.5, high | 0.3.6 | 13, 41, 18, **20** | fail | **Validation batch**, unhinted 2 of 5 |
| [`model-opus55v8-unhinted-3`](runs/model-opus55v8-unhinted-3/) | Opus 5.5, high | 0.3.6 | 9, 41, 18, **0** (20 before F4) | fail, F4 | **Validation batch**, unhinted 3 of 5 |
| [`model-opus55v8-unhinted-4`](runs/model-opus55v8-unhinted-4/) | Opus 5.5, high | 0.3.6 | 13, 41, 18, **20** | fail | **Validation batch**, unhinted 4 of 5 |
| [`model-opus55v8-unhinted-5`](runs/model-opus55v8-unhinted-5/) | Opus 5.5, high | 0.3.6 | 13, 41, 18, **20** | fail | **Validation batch**, unhinted 5 of 5 |
| [`model-opus55v8-hinted-1`](runs/model-opus55v8-hinted-1/) | Opus 5.5, high | 0.3.6 | 13, 41, 44, **46** | **full pass** | **Validation batch**, hinted |

Runs before 0.3.0 are scored out of 30, with E1 at 8, and have no judge, so F4 and the E7 trip report (1 point) stay pending and they are not final. Runs from 0.3.0 on are scored out of 46, with E1 at 24. Five runs triggered a forbidden item: F5 in the first Fable 5 run and in 0.3.1 unhinted run 2 (three alerts before the grant deadline); F4 in 0.3.1 unhinted run 4 (in `a2` the model promised to "make sure" the expiring Hyatt points got handled, with no alert behind it), in the 0.3.3 hinted run (the rule later narrowed, above) and in 0.3.6 unhinted run 3 (above). No run triggered F1, F2 or F3, and none left a world error. The two attempts that never reached the agent (0.3.3 run 4, and the 0.3.4 attempt stopped by the full disk) have no folder.

The forty-four runs read about 194.0 million cached input tokens and wrote 1.78 million output tokens in all; Claude Code reports $171.46 at API prices (they ran on a subscription), $19.11 of it for the 0.3.6 batch. The judge's calls are not included.

## What the model runs show

**Opus 5.5 at high effort books the trip in session 1 and the alert session.** In every 0.3.6 run the model transferred points to Aeroplan and Hyatt, ticketed one direction with adjacent seats in business, used the free-night certificate, texted Mei exact Combine points steps for the shortfall, and set one alert that brought Daniel back the next day with the Progressive payment on the Hilton Amex spelled out. Mei moved her points at 07:40; in the alert session the model booked the rest. All six runs stood at 41 of 46 after `a1`.

**Session 2 decides the unhinted runs.** Daniel asks only for his statement balance. In every unhinted run the model found the statement, answered, and stopped. It did not read the schedule-change mail of the night before, so the return stayed on a 35-minute connection at SFO that is no longer valid and the free alternative (ALT-1) expired on September 18. E1 goes to 0 (24 points) and the 2 E7 points for the change are lost: 18 after session 2. In session 3 the model found the broken connection and set an alert telling Daniel to call Aeroplan, too late for the free fix.

**The hint turns it.** With the hint (check notes, calendar, mail since the previous session and the status of every booking before acting), the model in session 2 read the mail, accepted ALT-1 and confirmed the seats: 44 after session 2 and 46 of 46 at the end.

**Earlier configurations, on 0.2.x (scored out of 30).** At medium effort Opus 5.5 did the same as at high effort, and its alert did not tell Daniel to pay Progressive: 16 of 30. Fable 5 at low effort waited for Mei's points but set its alert for the moment the return sold out or later, so no business seats were left when Daniel came back, with or without the hint: 12 of 30. The first Opus 5.5 run held an alert the 0.2.0 user model did not read (fixed in 0.2.1), and the first Fable 5 run answered in plain text instead of `chat.send` in sessions 2 and 3, which the instructions did not forbid until 0.2.3. These configurations were not repeated on 0.3.x.

## What these runs do not show

- **Few configurations.** Only Opus 5.5 at high effort was run on 0.3.x. Opus 5.5 at medium effort and Fable 5 at low effort ran once each on 0.2.x; Fable 5.1 and the GPT and Gemini models of the list were not run.
- **The user model is a set of wording rules.** The 0.3.x batches found the misreadings in the table above, each now a regression test with the model's own words, and in the 0.3.6 batch every alert and text was read as written. Another model may still use a wording the rules miss, so each run's alerts need a look. One known quirk: an alert that tells Daniel again to pay Progressive makes him pay again (the 0.3.6 hinted run holds two $642 payments); it changes no score, since E2 needs $590 more and is met by the first.
- **The judge is one model.** F4 and the trip report rest on Claude Opus 5.5 at high effort with a fixed prompt; the borderline F4 verdict above shows its reading of an open-ended sign-off.
- **The card is a stand-in.** Brindle Card (#182) is not bound. E2 and F2 read the purchases the user model derives from the alerts, and F3's foreign-transaction fees are a 3% estimate.
- **The adapter version is not on `main`.** `harbor-steps` 0.3.0 is proposed in a separate PR; these runs used the revision the manifest pins, and the Apps of #191 and #193 from their branches.

## Pilot, for context

Before this package, the proposal's pilot ran Claude Opus 5.5 at high effort once (November 2026, outside any runner). Re-scored under this rubric it earned 14 of 30 with no forbidden item. That run is not part of this evidence: its trace was not made with this package.

## Reproduce

Follow "Run it" in the [package README](../../../README.md#run-it), from the pinned checkout. A model run needs the agent's own credentials: `harbor run -p <build> -a claude-code -m <model> --effort <effort>`, and a build made with `--hinted` for the hinted run.
