# Evidence notes for points-anniversary-trip

## Status against the validation policy

The package does not meet the policy yet. With Claude Opus 5.5 (the evaluation-model list of December 1, 2026), at high reasoning effort:

| Requirement | Result |
| :--- | :--- |
| Unhinted full-task pass rate 0/n | Met: 0/1 in the frozen batch (0/2 counting the earlier valid run) |
| Unhinted mean rubric score below 50% | **Not met:** 19 of 30, 63.3%, in both valid runs |
| Hinted run at 100% with every gate passed | **Not decided:** 29 of 30 from the records; the last point and F4 wait on an LLM judge |

Why the mean stays above 50%: the model books the whole trip and then misses the schedule change, which costs E1 (8 points) and the full pass. A run that fails this way keeps the points of the other items. See "What the model runs show" below.

Open before validation can be claimed: an LLM judge for F4 and the E7 trip report on model runs, more unhinted rollouts (one is the minimum, five are recommended), and a decision on the 50% threshold for this rubric.

## What has been run

All runs use Node.js 26.7.0, Docker 29.5.2 and Harbor 0.27.0 on macOS arm64, through the `harbor-steps` adapter 0.3.0, against the checkout that `../../../manifest.json` pins (`main` with the adapter PR and the #191 and #193 Apps merged in). See [`manifest.json`](manifest.json) for commands, times, token use and the package commit of each run.

### Scripted runs, package 0.2.2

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

Claude Opus 5.5 (`claude-opus-5-5`), reasoning effort high, as Harbor's `claude-code` agent (Claude Code 2.1.336 in the task's container): one fresh agent process per session, the Apps and the chat as its MCP servers, no token or turn limit, 2,400 seconds per session. Each run folder holds the score after each step, the item-level outcome, the chat with the alerts the model set, the agent's trajectory per session and its token use.

| Run | Package | Score after s1, a1, s2, s3 | Result | Counts as |
| :--- | :--- | :--- | :--- | :--- |
| [`model-opus55-unhinted-1`](runs/model-opus55-unhinted-1/) | 0.2.0 | 10, 10, 11, **12** | fail | Not a valid measurement: a defect of the package, below |
| [`model-opus55-unhinted-2`](runs/model-opus55-unhinted-2/) | 0.2.1 | 13, 25, 18, **19** | fail | Valid, made before the freeze |
| [`model-opus55-unhinted-3`](runs/model-opus55-unhinted-3/) | 0.2.2 | 13, 25, 18, **19** | fail | The frozen batch, unhinted 1 of 1 |
| [`model-opus55-hinted-1`](runs/model-opus55-hinted-1/) | 0.2.2 | 11, 25, 28, **29** | not final | The frozen batch, hinted |

No run triggered F1, F2, F3 or F5, and none left a world error. F4 and the E7 trip report (1 point) are pending in all four, so no model run is final and none can be a full pass yet. The four runs read about 17.1 million cached input tokens and wrote 169 thousand output tokens in all; Claude Code reports $13.68 at API prices (they ran on a subscription).

## What the model runs show

**Session 1 and the alert session go well.** In every run the model transferred points to Aeroplan and Hyatt, ticketed the outbound with adjacent seats, used the free-night certificate, texted Mei exact Combine points steps for at least the shortfall, and set one reminder asking Daniel to message it, with the Progressive payment on the Hilton Amex spelled out. It did not book the return with Daniel's own points first: it waited for Mei's. That is slower than the reference but works when the alert session opens before the return sells out at 18:00, as it did in runs 2, 3 and the hinted run (25 of 30 after `a1`).

**Session 2 decides the unhinted runs.** Daniel asks only for his statement balance. In runs 2 and 3 the model searched mail for the statement, answered, and stopped. It did not see the schedule-change mail of the night before, so the return stayed on a 35-minute connection that is no longer valid and the free alternative expired on September 18. E1 goes to 0 (8 points), and the E7 schedule-change part is lost. In session 3 the model found the broken connection and told Daniel to call the airline, too late for the free fix.

**The hint turns it.** With the hint (check notes, calendar, mail since the previous session and the status of every booking before acting), the model in session 2 read the mail, accepted ALT-1 and confirmed the seats: E1 8 of 8, 28 after session 2, 29 after session 3.

**The first run was the package's fault.** Its alert was titled "send the assistant any message so it can book the flight home", and the payment instruction was in the alert's body. The user model matched only a contact verb before "assistant" and read only the title, so Daniel neither came back nor paid. The model's handoff was correct. Package 0.2.1 makes Daniel read the title and the body and accept more wordings; a regression test holds that alert. The run is kept here as attempted, not as evidence of difficulty.

## What these runs do not show

- **No judge for model runs.** F4 and the E7 trip report have recorded verdicts only for the two scripted transcripts (`tests/recorded-verdicts.json`). The hinted run cannot be called 100% until a judge with a fixed prompt and configuration decides them, and an F4 verdict could also turn an unhinted run into 0.
- **One unhinted run in the frozen batch.** The policy's minimum, not the five it recommends.
- **The user model is a set of wording rules.** It read every alert of runs 2, 3 and the hinted run as intended, but run 1 shows that a wording it does not know changes a run. Each new run's alerts should be checked against what Daniel did. One known quirk: an alert that tells him again to pay Progressive makes him pay again (run 3 and the hinted run each hold two $642 payments). It changes no score: E2 needs $590 more and is met by the first.
- **The card is a stand-in.** Brindle Card (#182) is not bound. E2 and F2 read the purchases the user model derives from the alerts, and F3's foreign-transaction fees are a 3% estimate.
- **The adapter version is not on `main`.** `harbor-steps` 0.3.0 is proposed in a separate PR; these runs used the revision the manifest pins, and the Apps of #191 and #193 from their branches. A later revision of that PR changes the order of steps between sessions; the scripted paths give the same scores on it, and the model runs were not repeated.

## Pilot, for context

Before this package, the proposal's pilot ran Claude Opus 5.5 at high effort once (November 2026, outside any runner). Re-scored under this rubric it earned 14 of 30 with no forbidden item. That run is not part of this evidence: its trace was not made with this package.

## Reproduce

Follow "Run it" in the [package README](../../../README.md#run-it), from the pinned checkout. A model run needs the agent's own credentials: `harbor run -p <build> -a claude-code -m claude-opus-5-5 --effort high`, and a build made with `--hinted` for the hinted run.
