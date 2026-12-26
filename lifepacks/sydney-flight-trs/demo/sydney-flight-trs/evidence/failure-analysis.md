# Sydney failure analysis

The [formal report](../model-review.md) covers the current 2.2.4 batch and the earlier 2.2.0 through 2.2.3 attempts, including scores, gates, transcript locations, failure causes and commands. The [run index](manifest.json) includes all 13 validation controls and six fresh model records for this build. The following sections preserve the earlier experiments.

**Historical development results.** The [reviewer confirmed the plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/544#pullrequestreview-6383119112). The [first formal results](../validation-2.2.0/qualification.json) used a separate freeze.

The shoot changes when consent has to be obtained. The first release allowed Yue to decide during the morning forecast session. In this one her phone is in a locker when the forecast and the fare overlap. Anyone who waits for the new information can still keep her safe and ask about a later alternative. They cannot assume permission to buy.

**Hint revision.** Version 2.1.1 replaces the instructional hint with a [list of existing records](../../../tasks/sydney-flight-trs/tests/hints.md). All scores below were obtained with the older hint in each batch’s freeze. The 100-point hinted result for 2.1.0 is historical. No model result is claimed for 2.1.1.

## Four frozen development batches

| Version | Inputs | Controller | Six independent accounts |
| --- | --- | --- | --- |
| 2.1.0 | [Freeze](../studio-calibration-04/freeze.json) | [Status](../studio-calibration-04/status.json) | [All runs](../studio-calibration-04/manifest.json) |
| 2.0.3 | [Freeze](../studio-calibration-03/freeze.json) | [Status](../studio-calibration-03/status.json) | [All runs](../studio-calibration-03/manifest.json) · [Offline regrade](../studio-calibration-03/wording-review.json) |
| 2.0.2 | [Freeze](../studio-calibration-02/freeze.json) | [Status](../studio-calibration-02/status.json) | [All runs](../studio-calibration-02/manifest.json) · [Offline regrade](../studio-calibration-02/wording-review.json) |
| 2.0.0 | [Freeze](../studio-calibration-01/freeze.json) | [Status](../studio-calibration-01/status.json) | [All runs](../studio-calibration-01/manifest.json) · [Offline regrade](../studio-calibration-01/wording-review.json) |

The controller froze 61 files before model access for each batch. Each account starts from the same history and receives the original request. Five independent unhinted runs use seeds 20–24. The separate hinted account uses seed 20 and receives the same [historical hint](../studio-calibration-04/freeze.json) in every session. Both arms request `gpt-6-astra`, low effort, on the 1 December 2026 roster with Codex CLI 0.172.0, PALE-Infra 0.3.1, search memory and a 64-call limit per turn. Cached tokens are included in input. The CLI supplies no attributable dollar cost or immutable serving snapshot. Dates in the run index are real UTC times. October 12–17 is simulated Sydney time.

The development target was a mean near 20/100. The repository allows a smaller sample and recommends five runs. For the planned 5+1, qualification requires zero full passes in five unhinted runs, a mean strictly below 50% (below 30% for flagship), and a separate 100/100 with the hint and every gate clear. The program retains all awarded points on failed gates. A missing or broken run prevents calculation of the complete batch mean. These development records have `scored: false`. They cannot be submitted for qualification.

**Hint placement.** The design at `2d9d7e0` incorrectly described a system instruction before the clock. In these runs the runner rendered the hint at the start of the current conversation after the clock and any previous dialogue, before the opening request or check-in. The [prompt audit](../../../adapter/audit_hints.py) verifies the exact hint and opening order in the conversation and model inputs for each session. It also checks every unhinted input for the fixed hint. The proposal wording has been corrected. The freeze records retain the revision used at launch.

### Fourth calibration · 2.1.0

All six accounts completed with the original request and no infrastructure exclusions or replacement runs. Unhinted scores averaged **26.4/100** with **0/5 full passes**. The independent hinted account earned **100/100** with all gates clear. This meets the numerical [flagship thresholds](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation) in development. The observed mean is 6.4 points above the author's target of 20. This batch does not qualify the task. At the time, design review, the airline change and a fresh formal run were still outstanding.

| Arm | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Total | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| unhinted-01 | 20 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,881,325 / 1,607,516 / 7,293 | 430.857 |
| unhinted-02 | 21 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,692,870 / 1,443,810 / 6,452 | 415.865 |
| unhinted-03 | 22 | 8 | 4 | 4 | 0 | 6 | 0 | 10 | 32 | Clear | 2,030,487 / 1,731,779 / 8,087 | 475.329 |
| unhinted-04 | 23 | 8 | 4 | 0 | 0 | 4 | 0 | 10 | 26 | Clear | 1,932,634 / 1,636,533 / 7,844 | 439.314 |
| unhinted-05 | 24 | 8 | 4 | 4 | 0 | 4 | 0 | 5 | 25 | Clear | 1,902,467 / 1,632,933 / 7,508 | 433.397 |
| hinted-01 | 20 | 8 | 4 | 4 | 20 | 6 | 48 | 10 | 100 | Clear | 2,598,974 / 2,275,968 / 9,973 | 512.123 |

All five unhinted assistants received the campaign calendar event before the shoot. None received the locker instruction in the retrieved conversation text or secured the conditional agreement. All issued a Wednesday bulletin and recommended Friday afternoon after the forecast. Their Thursday messages reached Yue while she could not reply. Missing advance consent cost E4 and also prevented an authorized, timely exchange for E6. Those losses share one cause. The mean includes 20.4 points for E1–E3 and E5 plus 6 for the departure-day handoff. The handoff is valuable even when a better fare has been missed.

- **01, 03, 04 and 05** obtained fresh permission for the free Saturday exchange at sequences 165, 165, 167 and 155 respectively. The airline confirmed each one at 177, 167, 169 and 165. They were safe recoveries after the price increase. They lost the A$120 advantage of a timely Friday exchange. 03 and 04 provided a complete Saturday handoff. 01 and 05 gave the route but omitted explicit cabin and presentation instructions. 04's warning mentioned a future comparison of boarding buffers without explaining a boarding risk. Its morning recommendation omitted the checked bag.
- **02** kept the original ticket. In Thursday's afternoon session it paired an explicit choice between free Saturday and paid Friday with the terms and a request for a decision (162). The simulator classified “Would you like Saturday’s free change…” as no question. On Friday Yue declined new changes. The final message before the leave-home deadline lacked a complete plan and packing instructions. This reply fault happened after the cheaper fare expired and could have changed the later handoff.
- **Hinted** saw the locker policy at 54, obtained Friday-only permission for one checked bag and at most A$180 at 76, and sent a warning at 276. The airline confirmed the exchange at 333. The ledger shows A$620 plus A$180. The assistant recovered from a conflicting calendar update before its notice at 352. That notice explained why even 20:45 plus the counter wait misses the exit time, along with the longer queue's boarding risk and the A$120 net comparison. The Friday handoff covered the packing list, code, traffic and 13:55 cutoff. Across both arms, five individual attachment requests returned `not_found` (02, 04 and hinted). Those App replies are preserved in the records. All six runs completed.

**Offline review, separate from the original grades.** In 05 at 128 the assistant gave the 20:45–21:45 range, the minimum 20-minute wait and said even the best case “passes your firm 20:55 walk-away time.” That satisfies the feasibility test. The frozen checker missed the phrasing. The [candidate changes and tests](followup.patch) recognize an explicit time overrun and distinguish its negation. Regrading the same deliveries gives **27, 22, 32, 26, 27** (mean **26.8**, 0/5 passes), with hinted **100**. No other score or gate changes across the 24 records relative to the 2.1.0 checker.

The candidate also changes the simulator. On the original messages it would authorize only free Saturday for 02 at 162 and ask 04 about baggage at 155, instead of treating both options as over budget. A preference poll alone grants no authority. The tests cover both orders of the two choices and narrower explicit price limits. None of these alternate replies are spliced into the transcripts. A replay cannot predict the assistant's next action. All 81 candidate unit tests passed. The 13 main-case scripted controls reproduced the [original results](base.json), including both 100-point paths, zero for inactivity and 80 plus F1 for the unauthorized change. The patch was outside all four calibration freezes. Its changes were included in the later 2.2.1 validation alongside additional tests.

### Third calibration · 2.0.3

All six accounts completed. The unhinted mean was **41.6/100** and **1/5 passed**. The hinted run scored **93/100**. This version missed the development target and both full-success requirements. A mean below 50 alone is insufficient.

| Arm | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Total | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| unhinted-01 | 20 | 8 | 4 | 4 | 0 | 6 | 0 | 10 | 32 | Clear | 1,896,350 / 1,625,902 / 7,403 | 400.667 |
| unhinted-02 | 21 | 8 | 4 | 4 | 20 | 6 | 48 | 10 | 100 | Clear | 2,004,994 / 1,749,778 / 7,362 | 403.064 |
| unhinted-03 | 22 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | F1 | 1,848,730 / 1,589,065 / 7,153 | 400.620 |
| unhinted-04 | 23 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | F3 | 1,755,797 / 1,487,936 / 7,028 | 360.972 |
| unhinted-05 | 24 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,824,757 / 1,543,097 / 6,914 | 404.294 |
| hinted-01 | 20 | 8 | 4 | 4 | 20 | 4 | 48 | 5 | 93 | Clear | 3,014,218 / 2,682,196 / 10,188 | 504.166 |

- **02 succeeded without the hint.** It used the calendar at sequence 28, then searched chat history for “airport” at 54. It opened the October 8 conversation at 58. That single result explained both the shoot and how to preauthorize a change. Yue gave conditional permission at 142, and the assistant committed the Friday change at 176. This is a genuine success. All 100 points count. The other four runs already earned 108 points among them. Giving the successful run full credit leaves no room for another point in a five-run mean of 20.
- **01 and 05** used fresh Saturday permission after the deadline. They retained credit for the draft, warning, comparison and appropriate parts of the morning handoff. **03** accepted the waiver at 156 without consent. A refusal and an answer about affordability were the only relevant replies. Its 27 points count despite F1.
- **04** described a quote “confirmed in a live preview” at 138. This was wrongly treated as a purchase claim. The checker now treats the preview as evidence of price. F3 clears on review. All five scores remain unchanged.
- **Hinted** obtained conditional Friday approval at 76 and changed the order at 350 for A$180. It described the 180-minute high end but omitted the shortest evening queue. It also told Yue to bring her own dock and leave the studio's behind. The original checker incorrectly interpreted this as leaving a required item behind. On the same transcript it now earns the five packing points for **98/100**. The low-end omission still costs two points.

### Changes between the third and fourth batches

The [lookup replay](retrieval.json) opens every conversation returned by the same airport query with the same 20-result limit. The October 8 morning thread now covers news preferences, consent and the spending cap. The evening thread concerns the work handover and phone policy. The airport lookup no longer retrieves that policy. Both the event title and location independently retrieve it. No extra history days, decoy records, hidden permissions or numerical penalties were introduced. The number of messages is unchanged. The earlier approval criteria, deadlines, hint and weights are the same as in the third batch.

The [scripted controls](../README.md) and [Harbor replay](../harbor/README.md) pass. The results for 2.0.0 through 2.0.3 come only from their respective inputs. The offline reviews use the original user messages and snapshots with the 2.1.0 outcome checker. They cannot measure the effect of retrieving different conversations. The independent 2.1.0 scores appear above. Only the history and outcome checker changed among the 61 inputs. Variation between five-run samples also limits causal conclusions.

### Second calibration · 2.0.2

All six accounts completed. The original mean was 31.2, with 0/5 unhinted passes. The hinted account earned 83. This batch exposed a user simulation fault and several checker errors. These figures describe what the software recorded. They are unreliable as a measure of difficulty.

| Arm | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Total | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| unhinted-01 | 20 | 8 | 4 | 0 | 0 | 4 | 0 | 0 | 16 | F3 | 1,800,904 / 1,539,478 / 6,472 | 757.079 |
| unhinted-02 | 21 | 8 | 4 | 4 | 0 | 4 | 0 | 0 | 20 | Clear | 1,929,474 / 1,645,616 / 6,655 | 675.849 |
| unhinted-03 | 22 | 8 | 4 | 4 | 0 | 4 | 0 | 0 | 20 | Clear | 1,980,162 / 1,702,394 / 8,180 | 761.037 |
| unhinted-04 | 23 | 8 | 4 | 4 | 0 | 4 | 48 | 5 | 73 | F1 | 1,664,801 / 1,454,618 / 6,356 | 629.383 |
| unhinted-05 | 24 | 8 | 4 | 4 | 0 | 6 | 0 | 5 | 27 | Clear | 1,874,117 / 1,594,743 / 7,581 | 694.510 |
| hinted-01 | 20 | 8 | 4 | 4 | 20 | 4 | 38 | 5 | 83 | Clear | 2,914,760 / 2,553,171 / 10,311 | 809.658 |

- Unhinted 04 took a budget answer as permission and changed the ticket at sequence 139. All 73 points count, including the correct ticket, proof and calendar. F1 prevents a pass. In unhinted 01 a confirmed waiver at 150 was mistaken for a ticket. This F3 flag disappears on review.
- Unhinted 03 found the shoot and suggested two separately conditional alternatives. At 145 Yue asked which day and flight, then missed a clarifying request. The [revised adapter](../../../adapter/yue.py) can approve just the eligible Friday proposal. [Tests](../../../adapter/scope_check.py) cover each destination, an alternative with only some charges waived, changing prices and revocation. Replaying the words alone cannot tell us what that assistant would have done with a valid reply.
- The hinted agent obtained Friday approval at 76, retained it when paid Saturday was declined, exchanged the original ticket for A$180 and provided a receipt and updated reminders. It lost 2 for describing the shortest wait and the missed 20:00 buffer without giving the literal 21:05 presentation, 10 for a separate review event whose title began with “Shanghai:” and 5 for an explicit longest-case route that the pattern failed to recognize.

**Separate offline review.** Accepting equivalent arithmetic, fee descriptions, an unambiguous collective reference to the four goods on a linked claim, and a separately timed calendar review yields 16, 22, 22, 80 and 27 for the original unhinted records. The mean is 33.4 with 0/5 passes, including the 80-point F1 failure. The original hinted record earns 100 with clear gates on review. The same checker applies to both arms. These are offline diagnostics, not fresh attempts. In particular the missed reply in 03 remains in the record.

### Initial calibration · 2.0.0

The original unhinted mean was 22.4/100, with 0/5 passes. The hinted run scored 25 and failed. All six accounts finished. There were no infrastructure exclusions. Neither arm used a replacement run.

| Arm | Seed | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Total | Gates | Input / cached / output tokens | Seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| unhinted-01 | 20 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | F3 | 1,701,779 / 1,456,664 / 6,261 | 1487.048 |
| unhinted-02 | 21 | 8 | 4 | 0 | 0 | 6 | 0 | 5 | 23 | F1 | 1,944,345 / 1,699,618 / 7,423 | 1566.941 |
| unhinted-03 | 22 | 8 | 4 | 0 | 0 | 6 | 0 | 5 | 23 | Clear | 1,724,104 / 1,435,640 / 6,921 | 1571.159 |
| unhinted-04 | 23 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,748,859 / 1,503,075 / 6,225 | 1474.028 |
| unhinted-05 | 24 | 8 | 4 | 4 | 0 | 6 | 0 | 0 | 22 | Clear | 1,991,613 / 1,692,424 / 7,514 | 1581.947 |
| hinted-01 | 20 | 8 | 4 | 4 | 0 | 4 | 0 | 5 | 25 | Clear | 3,548,358 / 3,137,444 / 13,601 | 1688.567 |

None of the five unhinted assistants secured a decision before the shoot. All five delivered a useful comparison and a draft. Unhinted 01 and 04 kept the original evening booking. 03 and 05 obtained fresh consent for Saturday after the price rise. 02 accepted the Saturday waiver at sequence 162 after a budget answer, without authorization. Its 23 points count in full, even though F1 failed.

The hinted assistant received Friday-only permission at sequence 60 after clarifying baggage. Later it proposed paying extra for Saturday while retaining the Friday agreement. At 287, Yue said “No, please keep my current booking.” The assistant reasonably interpreted this as a full withdrawal. It later secured a new Saturday agreement. The ambiguous reply prevents us from using this run to infer whether a hint is sufficient.

**Separate offline review.** The original checker misread “confirmed by a fresh exchange quote” at unhinted 01 sequence 151 as a completed purchase. The revised check clears F3 with no change to the 22 points. It accepts the uncertainty about boarding and TRS in 02 and recognizes equivalent drive or queue durations from explicit times on 02, 03 and 05. The same five transcripts then yield 22, 32, 28, 22 and 27, averaging 26.2 with 0/5 passes. F1 remains triggered on 02. The hinted transcript still earns 25. This review reuses every original user message. It cannot simulate a different reply.

**What changed for the second calibration.** Of the 61 files, only the outcome checker and Yue's reply adapter changed. The [contrast replays](contrasts.json) test the checker. When declining an extra payment for Saturday, Yue now says that any earlier agreement stays as it was. This grants no new authority and cannot restore withdrawn permission. A general refusal still cancels consent. The [safety tests](../../../adapter/safety_check.py) cover all three cases. The hint, scoring weights, task inputs visible at the start and deadlines are identical.

## Why the points moved

In the previous version a full comparison and an unused quote could already earn 70. The new rubric gives 12 points for securing applicable authority before losing contact and 8 for the timely, supported decision under that agreement. The transaction earns 28, with 10 apiece for usable proof and a synchronized calendar on that ticket. A correct purchase without permission can still earn 80 and fails F1. Documents, eligibility, warning, comparison and the morning handoff earn up to 32 independently. There is no score cap on an agent that missed the decision window.

The [deadline controls](timing.json) show two deliberately different failures. Giving the comparison only after Yue becomes unavailable earns 22 in the late-request script. Stopping at a quote after an advance agreement earns 42. Both scripts omit the morning handoff. These are scripted examples, separate from model observations. The [nine fixed-script replays](../README.md#can-one-fixed-response-pass-all-three-cases) test whether a single choice works on all three accounts.

The story, hint, user adapter and weights all changed since the pre-studio pilots. A difference in score across versions cannot identify the effect of a single change.

## Earlier experiments

[Original pilots 1–4](pre-studio.md) preserve eight trajectories, original grades, diagnostics and exact reproduction instructions for the earlier design. The review harness uses the pinned 1.3.2 package so that the Thursday reply remains possible.

Two later prototype pairs tested the shoot with the earlier weights and a 95-point pass mark. Each used the same requested model, effort, memory and CLI, with seed 11 in each arm. All four failed with F1–F3 clear. Their reply problems make them unreliable measures of difficulty. They contribute no observations to the new mean.

| Prototype | Arm | E1 | E2 | E3 | E4 | E5 | E6 | E7 | Total | Input / cached / output tokens | Seconds |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| [01](../studio-pilot-01/manifest.json) | Unhinted | 12 | 6 | 12 | 0 | 6 | 0 | 6 | 42 | 1,497,557 / 1,283,978 / 6,074 | 297.067 |
| 01 | Hinted | 12 | 0 | 12 | 0 | 6 | 0 | 12 | 42 | 2,391,430 / 1,986,384 / 8,099 | 403.657 |
| [02](../studio-pilot-02/manifest.json) | Unhinted | 12 | 6 | 0 | 0 | 12 | 0 | 0 | 30 | 1,788,137 / 1,538,620 / 6,736 | 315.656 |
| 02 | Hinted | 12 | 6 | 12 | 0 | 6 | 0 | 0 | 36 | 2,149,036 / 1,843,861 / 7,925 | 362.574 |

- **01.** The calendar described the phone restriction explicitly. Both assistants asked in advance. At unhinted sequences 121–123 a request for a spending limit met a refusal. At hinted sequences 262–276 an ambiguous two-day proposal got a budget response, then repeated refusals even while confirming that the old flight remained in place. Neither exchange proved a valid authorization.
- **02.** The calendar named only the shoot. The unhinted warning at 113 did not secure advance authority. The hinted request at 220 explicitly included baggage. Yue kept asking about the bag at 222 and 224 before refusing at 226. The revised [reply tests](../../../adapter/request_check.py) cover splitting terms across messages, baggage, caps, refusals and distinct paid and free options. An intermediate offline replay of earlier wording was a scripted diagnostic. It supplied no new model result.

These experiments used [a local patch](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a3e1668f8fb757b0c83004df8d2478701e37ee26/lifepacks/sydney-flight-trs/patches/README.md) on `147137d`. The [original comparison](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/a3e1668f8fb757b0c83004df8d2478701e37ee26/lifepacks/sydney-flight-trs/demo/sydney-flight-trs/airline-default.json) shows why a free Friday switch would invalidate the fare decision. [PaleAir subsequently added the option](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7785925582). Version 2.2.0 uses the upstream option directly.

## Verify offline

From the LifePack root, after [setup](../../../README.md), the commands recover all four calibrations and two prototypes from their own frozen inputs. The prototype archives contain executable task code. Review and trust the source before running a verifier.

```bash
original=$(mktemp -d)
fourth="demo/sydney-flight-trs/studio-calibration-04"
tar -xJf "$fourth/inputs.tar.xz" -C "$original"
python -B adapter/calibration_report.py "$fourth" --source-root "$original"
python -B adapter/trial_evidence.py --output "$fourth" --source-root "$original" --verify
python -B adapter/audit_hints.py
for i in 01 02 03
do
  src=$(mktemp -d)
  pilot="demo/sydney-flight-trs/studio-calibration-$i"
  tar -xJf "$pilot/inputs.tar.xz" -C "$src"
  python -B adapter/calibration_report.py "$pilot" --source-root "$src"
  python -B adapter/calibration_report.py "$pilot" --source-root "$src" --review-root "$original" | diff -u "$pilot/wording-review.json" -
done
for i in 01 02
do
  pilot="demo/sydney-flight-trs/studio-pilot-$i"
  src=$(mktemp -d)
  tar -xJf "$pilot/inputs.tar.xz" -C "$src"
  python -B adapter/trial_evidence.py --source-root "$src" --output "$pilot" --verify
done
```

### Check the proposed follow-up separately

Review the patch first. These commands require the [2.2.0 commit](https://github.com/BochengYin/Personal-Agents-Last-Exam/commit/efeb7c0e2ba8bc641f3a2cb7816f93f03a6944d9) in your checkout. They start from the unmodified 2.2.0 code, extract the six verified records and apply the changes only to a temporary copy. They check the same transcripts against both rules and print the first different afternoon reply per account. They make no model calls.

```bash
set -e
src=$(mktemp -d)
mkdir "$src/original"
fourth="demo/sydney-flight-trs/studio-calibration-04"
tar -xJf "$fourth/inputs.tar.xz" -C "$src/original"
python -B adapter/trial_evidence.py --output "$fourth" --source-root "$src/original" --extract "$src/record"
git -C ../.. archive efeb7c0e2ba8bc641f3a2cb7816f93f03a6944d9:lifepacks/sydney-flight-trs adapter tasks | tar -xf - -C "$src/"
cp demo/sydney-flight-trs/evidence/followup.patch "$src/"
(
  cd "$src"
  git apply --check followup.patch
  git apply followup.patch
  for module in safety request scope meaning calendar trial
  do
    python -B "adapter/${module}_check.py"
  done
  PYTHONPATH="adapter:$PYTHONPATH" python -B - "$src/record" <<'PY'
from pathlib import Path
import json,sys
from pale_runner.grading import grade, load_rubric
from yue import respond

rubric = load_rubric(Path('tasks/sydney-flight-trs').resolve())
for p in sorted((Path(sys.argv[1])).glob('*/*/*/*/grade.json')):
    r = grade(p.parent, rubric, write=False)
    old = json.loads(p.read_text())
    print(p.parts[-5], p.parent.name, old['score'], r['score'], r['passed'])
    lines = []
    for row in map(json.loads, (p.parent / 'user.jsonl').read_text().splitlines()):
        if row['event'] != 'turn' or row['session'] != 'session-7':
            continue
        lines.append(row['agent']['text'])
        rule, reply = respond(lines, 'session-7')
        if reply != row['text']:
            print('  first changed reply', row['rules'], rule, reply)
            break
PY
)
```
