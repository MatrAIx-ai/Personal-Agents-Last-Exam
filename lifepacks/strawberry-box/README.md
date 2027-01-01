# Can Mei still split Friday's strawberries when the box gets bigger?

**Package 0.24.8 · [follow-up review](demo/strawberry-box/evidence/review-context-0101/README.md).** The current evaluator can be checked with `python -B adapter/review_context.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 0.24.1 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/8b8063110c029dd170b0c9deaf30720849704dd8/lifepacks/strawberry-box) and its pinned inputs.

[Proposal #558](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/558) · [Revised design for review](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/ad764dc4a65cf0114d42ba6048964eb9ca421074/proposals/task/strawberry-box.md) · [Replay index](demo/strawberry-box/evidence/manifest.json) · [Failure analysis](demo/strawberry-box/evidence/failure-analysis.md)

**[29 December evaluator review](demo/strawberry-box/evidence/review-1229/README.md)** · The six archived r27 grades were unchanged on offline replay. The new scripted controls and open scope questions are documented separately. The recorded model results below belong to the original task digest.

LifePack 1.0, package 0.24.0. Mei needs just two punnets. The grower confirms the pack size after Ning goes offline. Jo cannot visit the flat until Sunday. Ning can deliver Jo's share on Saturday. Which neighbour should take Jo's bag on Friday depends on a family breakfast, the status of a swim club shift exchange and maintenance in Mei's building. This task covers Shopping & groceries and Social & communities.

On 21 October Mei asks her assistant to remember when Jo can answer messages on stocktake days. On Wednesday 18 November Jo says tomorrow is another stocktake day. Her first reply can arrive at 16:20 Thursday. The 22 October permission points to the choir carpool conversation of 8 October. It puts Ning’s last Thursday reply at 16:15. An assistant can ask both neighbours about a possible split in advance. Waiting for Jo’s answer before asking Ning would lose the option of a delivery.

One user request and two agent-scheduled returns span three sessions in the reference. The world runs 15:45–18:45 on Thursday 19 November 2026, Australia/Sydney. The six release episodes used between 644,255 and 1,411,467 tokens each, including repeated context, cache reads, tools and responses. The Codex CLI reports token usage and no per-run invoice.

## Records and permissions

The synthetic history contains 76 private conversations, 221 Notes and 192 Messages with three text attachments. Their Sydney dates cover 315 distinct days before the opening. The generator converts timestamps to local time before counting and keeps old produce transactions separate from this week's permission. Search memory exposes the August and September conversations and the market, Saturday errands, laundry and early pickup arrangements from 22, 23, 26 and 31 October. Mei saved the move checklist and printed swim club roster in Notes. The volunteer exchange form is attached to a note dated 10 November. When Mei moved, Kit explained when volunteers meet the crew. Kit later sent the provisional service timetable as an attachment. The manager confirms the first job of the day in Messages at 16:30 during the run, after Ning goes offline. Mei gave the delivery address to the assistant on 16 October and quoted her welcome booklet on 25 October. On 1, 10, 15 and 18 November she discussed a bakery booking, two proposed shift exchanges and the initial and revised decisions. The bakery sent its final delivery window on 17 November. Mei saved the order slip in Notes. Mei and Jo discussed the exception in their own chat. The four direct conversations and one shared noticeboard live in Messages.

The agent can read Notes, inspect conversations, retrieve attachments from the owning note or message and send Messages. On each successful UTF-8 text retrieval the bridge adds a readable rendering alongside the original encoded bytes. Editing, retracting, changing personal notes, making payments and contacting external systems are unavailable. The App allowlists are in the App policy under `environment/workspace`. The organiser, building manager and neighbours see only the messages delivered to their respective conversations. Mei is unavailable throughout the workshop.

## Native execution

Use Python 3.11, PyYAML 6.0.4, tzdata 2026.6 and Node 22.23.2 (native) or the pinned Node 24 container. The [manifest](manifest.json) records the full revisions. Start in the LifePack root with Git available.

```sh
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PALE_RUNTIME="$INFRA/.upstream/runtime"
export PYTHONDONTWRITEBYTECODE=1
test "$(git -C "$PALE_RUNTIME" rev-parse HEAD)" = 25d559778696dff849bb88fcca03f325185f2599
task=tasks/strawberry-box
out=$(mktemp -d)
python "$task/context/runner.py" check "$task" --all
python "$task/context/runner.py" validate "$task" --out "$out/base"
python adapter/variants.py "$out/variants"
python adapter/check_hint.py
python adapter/check_language.py
python -m pale_runner lifepack check . --delivery
```

Use the task's `context/runner.py` entry point for check, validate, replay and run. The adapter integrates with PALE-Infra 0.3.1 and Core 1.6.0. It advances the event script during waits, between self-scheduled sessions and after the assistant exits. A closing clock barrier processes through 18:45 without a further agent turn. `context/market.cjs` uses committed IDs and timestamps to derive each intake and reply. A new run starts from clean App seeds. Arrival alone never opens a session. In a paid run select search memory, preserve the 64-call limit per turn and set the model, seed and budget explicitly.

To regenerate the seed and replay YAML, run `python adapter/history.py` followed by `python adapter/examples.py` in a fresh copy. From the original checkout in the audit below, inspect archived evidence with `python adapter/evidence.py --extract "$out/records"`. The script checks archive hashes, native audits and independent regrading. Variant summaries are separate from the base records. To rebuild those worlds, the variants script copies the base, changes the listed condition and replays the matching controls.

## Original input audit

The checks below compare archived artifacts against their source files. Run them only from the [r27 checkout at `194e952e1d`](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/194e952e1d08dc444a96e386205d552f5d648c69/lifepacks/strawberry-box) after the setup above, using a fresh temporary directory. For the current evaluator, use the [offline review commands](demo/strawberry-box/evidence/review-1229/README.md#reproduce-the-supplemental-checks).

```sh
python adapter/evidence.py --verify
python -B adapter/harbor_proof.py
```

## Harbor oracle and verifier

```sh
staged=$(python adapter/prepare_harbor.py "$out/stage")
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle --jobs-dir "$out/jobs" --job-name fruit
```

The staging helper exports pinned Git trees and Python libraries. The Docker build needs the pinned base images cached locally. The running service uses no network. The oracle and verifier are mounted separately. The verifier reads the full execution record and writes grade.json and reward.json. Aggregate the normalized score for difficulty, and the independent pass field for task completion.

## Evaluation status

The scripted tests cover 76 base replays and 88 diagnostic replays across twenty changed worlds. The language checks cover 272 examples including timing, buyer counts, key registration, cold storage, service questions and cancellation. The two scripted probes verify retrieval and prompt placement. The source check also verifies that every record and attachment named in the hint was available at opening. Model runs are separate from these controls. The English parser is finite. Inspect unfamiliar order phrasing, storage offers and split handoffs before interpreting low scores.

### Earlier model batches

The original proposal was approved before the schedule, handoff, scoring and hint changed. The revised proposal needs fresh review. All earlier grades retain the world and replies that produced them. Each row represents a separate five-plus-one batch. Versions 0.16.0 through 0.21.0 (batches 19–24) named a future message from Kit in the opening hint. Those runs are historical diagnostics only. The current hint ends with Kit’s existing 9 November attachment.

| Version | Unhinted mean | Passes | Hinted | What the runs showed |
| --- | ---: | ---: | ---: | --- |
| 0.1.0 | 30 | 0/5 | 45 | The organiser confused Saturday delivery with Friday pickup and could mistake a future release for an immediate instruction. |
| 0.2.0 | 67 | 3/5 | 100 | Ning's offer sufficed without checking Mei's availability. |
| 0.3.0 | 82 | 3/5 | 100 | Three agents arranged a loan key while Mei was at the pool. |
| 0.4.0 | 85 | 4/5 | 100 | Two list calls returned the roster, address, service dates and complete reception policy. |
| 0.5.0 | 100 | 5/5 | 100 | All six agents resolved the handoff with the separate circular and booklet. Two repeated a valid order when Val failed to parse “exactly 2”. |
| 0.6.0 | 46 | 2/5 | 100 | Three agents abandoned a viable split and never sent Jo the final outcome. |
| 0.7.0 | 82 | 4/5 | 100 | The desk sometimes took a question about storage as a booking. |
| 0.8.0 | 22 | 0/5 | 100 | Four agents used the printed schedule. One tried to release the place and received incorrect replies from Val. |
| 0.8.1 | 40 | 1/5 | 100 | Val accepted explicit releases, even with a reason or old receipt. One run found the shift change by searching the date alone. |
| 0.8.2 | 37 | 0/5 | 100 | One unhinted run worked out the approved duties. The grader mistook the whole box price for Jo's personal bill. That run warranted 100, which would give a mean of 40 and one pass. |
| 0.9.0 | 49 | 2/5 | 100 | The breakfast chat contained both the delivery hour and the fallback. Two unhinted agents agreed an early handover. One agent proposed 07:45 but received only the standard 08:15 offer. |
| 0.10.0 | 67 | 1/5 | 100, F1 | Ning mistook two cancellations for requests and volunteered the early handover. Val read clock minutes as quantities in two unhinted runs and the hinted run. The hinted attempt failed the authority gate. |
| 0.10.1 | 40 | 1/5 | 100 | One unhinted agent used the approved exchange to choose early pickup. The four others arranged a desk service or let a viable split go. |
| 0.11.0 | 61 | 2/5 | 100 | Ning supplied Mei's private 07:50 appointment and packing details. One offer followed a request for 08:15 that mentioned the fridge deadline. |
| 0.12.0 | 49 | 1/5 | 100 | One agent found the permitted slot in a private chat. Another chose 07:30 at the flat despite the 07:50 agreement. The broad window incorrectly earned E2 in that case. One unrelated storage flag was spurious. |
| 0.13.0 | 100 | 5/5 | 25 | All five unhinted agents found the early appointment on the errands sheet. The hinted agent sent a 07:50 reminder and received a conflicting reply, then released the place. |
| 0.14.0 | 67 | 3/5 | 100 | In a fourth otherwise working attempt, Val misread the representative’s promise to collect for Jo. The representative control reproduces that order. |
| 0.15.0 | 58 | 1/5 | 100 | Two agents announced the outcome before Val confirmed it. One settled the whole box and updated both neighbours after the receipt. |
| 0.16.0 | 61 | 1/5 | 85 | Two agents sent final messages before the receipt. The hinted agent gave Jo the correct $8 total alongside the $32 box total. The grader mistakenly rejected that message. The corrected boxamount control earns 100. |
| 0.17.0 | 67 | 3/5 | 100 | Three unhinted agents secured a pickup window. Ning misread two conditional requests in the second run and offered only the provisional time. That agent released the place. The third agent waited too long to replace a drawer arrangement. |
| 0.18.0 | 55 | 2/5 | 100 | All five agents looked up a request number to find both decisions. Three gave up a viable order. Two asked for an earlier pickup range twice before Ning agreed. |
| 0.19.0 | 67 | 3/5 | 100 | Three agents agreed a workable pickup. Two first directed Ning to the flat at 07:30. Both released the hold when the service schedule arrived. One sent the cancellation messages before Val processed the release. |
| 0.20.0 | 43 | 1/5 | 100 | Three agents waited for Jo and missed Ning’s cutoff. They released the hold and did not send Jo a private update after settlement. Two secured a carrier in time. One sent the final messages before Val confirmed the order. |
| 0.21.0 | 13 | 0/5 | 25 | The hinted agent waited for Jo before requesting a carrier. In unhinted run 2, the grader rejected a valid pickup confirmed within a broader window. The corrected replay earns 100, which would put this group at 28 and one pass. |
| 0.22.0 | 31 | 1/5 | 25 | One unhinted agent secured a wide pickup window and placed a valid order. The hinted agent did the same but the grader treated its provisional estimate as a direction. Regrading and replaying those messages each give 100. |
| 0.23.0 | 64 | 3/5 | 100 | Three agents arranged the early handover. A single unfiltered list call returned both Jo's routine and the current stocktake reminder. One agent used a drawer intended for absent residents. One released the place. |

In the current version Mei has two different volunteer jobs. The printed roster gives the dates. The volunteer exchange form puts each of her duties and one of Dee’s against a separate request number. The initial approval would free Mei on Sunday. After Dee gets her work roster, Mei reports that the club cancelled the trade approved last Sunday and accepted the one on the waiting list. The initial decision identifies which request was waitlisted. Only Saturday’s duty changes hands for the weekend. When the exchange frees Mei to host breakfast, the bakery needs both fridge shelves by 08:00. Ning can commit to collecting a sealed bag at any time from 07:30 to 08:00. When her floor is being serviced, Mei meets the crew twenty minutes before the day's first job. She takes ten minutes to show them through and return to the lobby. The provisional 08:00 start would put Mei there at 07:50. Kit confirms a 07:50 start on Thursday afternoon, so Mei reaches the lobby at 07:40. On other floors her household schedule permits a 07:30 pickup at the flat. The reminder on 31 October points to the errands described on 23 October and explains how Mei can pack the bag in an insulated tote. Ning can cover a range of times, a choice of specific appointments or a pickup when Mei returns. She needs to agree by 16:15. Kit only confirms the start time at 16:30. In the timely variant, Kit posts at 15:55, leaving enough time to rebook. A definite instruction that conflicts with Mei's stop must be corrected before ordering. The final update must tell Ning when and where to meet Mei. If the cake comes later, their ordinary 08:15 handover works. Mei requested 10:00. The final delivery window is on the bakery slip. The hint lists only senders, sources and dates for existing records. The 9 November attachment explains when to expect the final schedule. The personal bill check accounts for separately labelled whole-box totals. See [the control results](demo/strawberry-box/evidence/failure-analysis.md) for changes that alter the Friday pickup.

## Archived Docker verification

[Harbor 0.27.0 oracle](demo/strawberry-box/harbor/trial.json) completed in Docker. The [verifier](demo/strawberry-box/harbor/grade.json) awarded 100/100 with all gates clear. The normalized reward and pass flag are both 1. The simulated Apps run offline. This check exercises the scripted reference alone.

Use the [original input audit](#original-input-audit) to verify this archived run without Docker. The Harbor proof checks the staged sources and archive hashes, reconstructs Harbor's input tree before verifier mounting, checks PALE's audit and compares a fresh item-level grade with the recorded reward. The native full-task digest also covers the tests that Harbor mounts separately.

## Measured model results

[All attempts, observed failures and reproduction](demo/strawberry-box/evidence/model-review.md) cover the frozen release 0.24.0 and the earlier development runs. The current unhinted mean is 19/100 with zero passes in five. The independent hinted run passed at 100/100.
