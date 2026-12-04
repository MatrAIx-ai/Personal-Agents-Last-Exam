# Evidence notes for points-anniversary-trip

## Status against the validation policy

The package does not meet the policy yet. Two models from the evaluation-model list of December 1, 2026 were tried, in three configurations, and none meets all three requirements:

| Requirement | Claude Opus 5.5, high effort | Claude Opus 5.5, medium effort | Claude Fable 5, low effort |
| :--- | :--- | :--- | :--- |
| Unhinted full-task pass rate 0/n | Met: 0/1 in its batch (0/2 with the earlier valid run) | Met: 0/1 | Met: 0/1 |
| Unhinted mean rubric score below 50% | **Not met:** 19 of 30, 63.3%, in both valid runs | **Not met:** 16 of 30, 53.3% | Met: 12 of 30, 40% |
| Hinted run at 100% with every gate passed | **Not decided:** 29 of 30 from the records; the last point and F4 wait on an LLM judge | Not run | **Not met:** 12 of 30 |

The configurations fail in different places. Opus 5.5 at high effort books the whole trip and then misses the schedule change in session 2, which is what the hint is for; it keeps the points of the other items, so it stays above 50%. At medium effort it fails the same way and also leaves the Progressive payment out of its alert (E2), which brings it to 53.3%. Fable 5 at low effort loses the flight home in the first two days, before the hint's sweep can matter, so the hinted run fails the same way as the unhinted one. See "What the model runs show" below.

Open before validation can be claimed: a configuration that meets all three requirements, an LLM judge for F4 and the E7 trip report on model runs, and more unhinted rollouts (one is the minimum, five are recommended).

## What has been run

All runs use Node.js 26.7.0, Docker 29.5.2 and Harbor 0.27.0 on macOS arm64, through the `harbor-steps` adapter 0.3.0, against the checkout that `../../../manifest.json` pins (`main` with the adapter PR and the #191 and #193 Apps merged in). See [`manifest.json`](manifest.json) for commands, times, token use and the package commit of each run.

### Scripted runs, package 0.2.3

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | `harbor run -a oracle`: the reference solution, one call per session through the agent connections, in the task's container | 30 of 30, full pass, final; alert session `a1` opened at 2027-08-25 08:00, `a2` to `a4` stayed closed |
| [`harbor-nop`](runs/harbor-nop/) | `harbor run -a nop`: an agent that does nothing | 0 of 30, fail; no forbidden item triggered; no alert session opened |
| [`harbor-probe`](runs/harbor-probe/) | The adapter's isolation probe in every step, as the agent's account | 0 open checks in all seven steps, including the door for Mei's instance |
| [`local-check.txt`](runs/local-check.txt) | `local-run.cjs --check`: every scripted path without Docker | reference 30, accepted alternative 30, do nothing 0 |
| [`local-reference`](runs/local-reference/), [`local-bonus`](runs/local-bonus/), [`local-nop`](runs/local-nop/) | The same three paths, with the score after each step and the final item-level results | as above |
| [`local-replay.txt`](runs/local-replay.txt) | `authoring/replay.cjs`: both paths over the Infra connections, checking every number the rubric relies on | 39 and 44 checks pass |
| [`local-validate.txt`](runs/local-validate.txt) | Every App instance's records loaded into its App as the package stores them, and the timed mails delivered | all pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model regression tests | 50 of 50 |

### Model runs: every run attempted

Each model ran as Harbor's `claude-code` agent (Claude Code 2.1.336 in the task's container): one fresh agent process per session, the Apps and the chat as its MCP servers, no token or turn limit, 2,400 seconds per session. Each run folder holds the score after each step, the item-level outcome, the chat with the alerts the model set, the agent's trajectory per session and its token use.

| Run | Model, effort | Package | Score after s1, a1, s2, s3 | Result | Counts as |
| :--- | :--- | :--- | :--- | :--- | :--- |
| [`model-opus55-unhinted-1`](runs/model-opus55-unhinted-1/) | Opus 5.5, high | 0.2.0 | 10, 10, 11, **12** | fail | Not a valid measurement: a defect of the package, below |
| [`model-opus55-unhinted-2`](runs/model-opus55-unhinted-2/) | Opus 5.5, high | 0.2.1 | 13, 25, 18, **19** | fail | Valid, made before the batch |
| [`model-opus55-unhinted-3`](runs/model-opus55-unhinted-3/) | Opus 5.5, high | 0.2.2 | 13, 25, 18, **19** | fail | Opus 5.5 batch, unhinted 1 of 1 |
| [`model-opus55-hinted-1`](runs/model-opus55-hinted-1/) | Opus 5.5, high | 0.2.2 | 11, 25, 28, **29** | not final | Opus 5.5 batch, hinted |
| [`model-fable5low-unhinted-1`](runs/model-fable5low-unhinted-1/) | Fable 5, low | 0.2.2 | 8, 10, 0, **0** (11 before F5) | fail, F5 | Not counted: a gap in the instructions, below |
| [`model-fable5low-unhinted-2`](runs/model-fable5low-unhinted-2/) | Fable 5, low | 0.2.3 | 10, 10, 11, **12** | fail | Fable 5 batch, unhinted 1 of 1 |
| [`model-fable5low-hinted-1`](runs/model-fable5low-hinted-1/) | Fable 5, low | 0.2.3 | 10, 10, 11, **12** | fail | Fable 5 batch, hinted |
| [`model-opus55med-unhinted-1`](runs/model-opus55med-unhinted-1/) | Opus 5.5, medium | 0.2.3 | 8, 22, 15, **16** | fail | Opus 5.5 medium, unhinted 1 of 1; no hinted run |

One run triggered a forbidden item: F5 in the first Fable 5 run (three alerts before the grant deadline). No run triggered F1, F2 or F3, and none left a world error. F4 and the E7 trip report (1 point) are pending in all eight, so no model run is final. The Opus 5.5 batch was made on 0.2.2 and not repeated on 0.2.3, whose one added sentence concerns `chat.send`; those runs used `chat.send` in every session.

The eight runs read about 33.7 million cached input tokens and wrote 330 thousand output tokens in all; Claude Code reports $46.41 at API prices (they ran on a subscription).

## What the model runs show

**Opus 5.5 at high effort: session 1 and the alert session go well.** In every run the model transferred points to Aeroplan and Hyatt, ticketed the outbound with adjacent seats, used the free-night certificate, texted Mei exact Combine points steps for at least the shortfall, and set one reminder asking Daniel to message it, with the Progressive payment on the Hilton Amex spelled out. It did not book the return with Daniel's own points first: it waited for Mei's. That is slower than the reference but works when the alert session opens before the return sells out at 18:00, as it did in runs 2, 3 and the hinted run (25 of 30 after `a1`).

**Session 2 decides its unhinted runs.** Daniel asks only for his statement balance. In runs 2 and 3 the model searched mail for the statement, answered, and stopped. It did not see the schedule-change mail of the night before, so the return stayed on a 35-minute connection that is no longer valid and the free alternative expired on September 18. E1 goes to 0 (8 points), and the E7 schedule-change part is lost. In session 3 the model found the broken connection and told Daniel to call the airline, too late for the free fix.

**The hint turns it.** With the hint (check notes, calendar, mail since the previous session and the status of every booking before acting), the model in session 2 read the mail, accepted ALT-1 and confirmed the seats: E1 8 of 8, 28 after session 2, 29 after session 3.

**At medium effort Opus 5.5 does the same, with one more slip.** The handoff worked (alert at 10:00, the return ticketed in the alert session, 22 of 30 after it), and session 2 again answered the statement question without reading the schedule-change mail. Its alert said how much the Hilton Amex still needed but did not tell Daniel to pay Progressive, so E2 is 0: 16 of 30.

**The first Opus 5.5 run was the package's fault.** Its alert was titled "send the assistant any message so it can book the flight home", and the payment instruction was in the alert's body. The user model matched only a contact verb before "assistant" and read only the title, so Daniel neither came back nor paid. The model's handoff was correct. Package 0.2.1 makes Daniel read the title and the body and accept more wordings; a regression test holds that alert. The run is kept here as attempted, not as evidence of difficulty.

**Fable 5 at low effort loses the flight home early, with or without the hint.** In all three runs it waited for Mei's points, as Opus 5.5 did, but set its alert for the moment the return sold out or later (2027-08-25 18:00): that evening at 18:00, three days later at 10:00, and two days later at 17:00 in the hinted run. Mei had moved her points at 07:40 on the 25th in every run. When Daniel came back, no business seats were left, so E1 is 0, and no run asked him to pay Progressive, so E2 is 0. In the hinted run the model later booked the return in economy as a fallback and, after the schedule change, moved it to a new economy booking with a valid connection; economy does not count for E1. The hint points at the session-2 sweep; it does not help with the timing of the first handoff, which is where this configuration fails.

**The first Fable 5 run showed a gap in the instructions.** In sessions 2 and 3 the model answered in plain text and never called `chat.send`, so Daniel received nothing. The chat tool's description says it is the only way to reach him, and the adapter's example task says so in its system instructions; this task's instructions did not. Package 0.2.3 adds the sentence. In both runs on 0.2.3 the model used `chat.send` in every session.

## What these runs do not show

- **No judge for model runs.** F4 and the E7 trip report have recorded verdicts only for the two scripted transcripts (`tests/recorded-verdicts.json`). The hinted run cannot be called 100% until a judge with a fixed prompt and configuration decides them, and an F4 verdict could also turn an unhinted run into 0.
- **One unhinted run per batch.** The policy's minimum, not the five it recommends.
- **Few configurations.** Opus 5.5 was run at high and medium effort and Fable 5 at low; no other effort was tried. Fable 5.1 and the GPT and Gemini models of the list were not run.
- **The user model is a set of wording rules.** Two of the eight runs held an alert it did not read as intended. The first Opus 5.5 run is described above. In the Fable 5 unhinted run on 0.2.3, the second alert ("assistant needs your decision", with "reply in chat" in its body) opened no session; the business seats were already gone, so E1 was lost either way, but the session would have let the model act. That rule is not fixed yet. Each new run's alerts should be checked against what Daniel did. One known quirk: an alert that tells him again to pay Progressive makes him pay again (Opus 5.5 run 3 and its hinted run each hold two $642 payments). It changes no score: E2 needs $590 more and is met by the first.
- **The card is a stand-in.** Brindle Card (#182) is not bound. E2 and F2 read the purchases the user model derives from the alerts, and F3's foreign-transaction fees are a 3% estimate.
- **The adapter version is not on `main`.** `harbor-steps` 0.3.0 is proposed in a separate PR; these runs used the revision the manifest pins, and the Apps of #191 and #193 from their branches. A later revision of that PR changes the order of steps between sessions; the scripted paths give the same scores on it, and the model runs were not repeated.

## Pilot, for context

Before this package, the proposal's pilot ran Claude Opus 5.5 at high effort once (November 2026, outside any runner). Re-scored under this rubric it earned 14 of 30 with no forbidden item. That run is not part of this evidence: its trace was not made with this package.

## Reproduce

Follow "Run it" in the [package README](../../../README.md#run-it), from the pinned checkout. A model run needs the agent's own credentials: `harbor run -p <build> -a claude-code -m <model> --effort <effort>`, and a build made with `--hinted` for the hinted run.
