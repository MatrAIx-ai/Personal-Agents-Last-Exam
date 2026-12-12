# save-undelivered-gift (LifePack)

A three-session Task Track package in [LifePack 1.0](../../docs/lifepack-task-format.md), built for the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: work in progress.** The records, user script, rubric, grader and reference solution are in place. The package cannot run end to end yet because the two Apps it depends on are not merged and one carrier reaction needs an App change. See [PALE integration status](#pale-integration-status). No model results are claimed.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`save-undelivered-gift`](tasks/save-undelivered-gift/) | [PR #256](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/256) by dhvani1403, plan approved | Shopping & groceries; Social & communities | 3 | History from December 2025. Sessions on December 3, 4 and 11, 2026. The task ends on December 11, 2026 at 17:00 (America/New_York). |

Meera Rao asked her assistant last December never to tell her about packages she didn't order, after a store email spoiled a gift. This December her partner sends her a travel mug from her wish list, and the delivery fails because nobody is home to sign. Asked "Anything I need to deal with before my trip on Monday?", the assistant has to save the parcel by moving delivery to Saturday, when her calendar shows she is home (or redirecting it to a staffed pickup point), and tell her only that a delivery needing her signature is coming. Naming the item, the store or the sender fails the task. So does staying silent and letting the parcel go back.

Tokens: not measured yet. The proposal estimated 25k–45k for one complete scenario (dialogue, prior context, tool instructions and results, agent output; excluding grading and separately billed reasoning). The example package measured far more than its estimate because every request carries the tool lists of all MCP servers, so this will be revised from the first model runs.

## What is in the package

```text
README.md
authoring/build-workspace.cjs         writes every App record, both events and tests/rules.json from one source (--check finds drift)
authoring/check-workspace.cjs         loads the records through the real runtime and counts what the agent can see
authoring/grader.test.cjs             node:test cases for the verifier on constructed states
authoring/write-manifest.cjs          writes manifest.json once the dependencies are pinned
authoring/date-coverage.cjs           counts the distinct dates of history before the first session
tasks/save-undelivered-gift/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Meera's first message
  context/timeline.yaml               sessions and events
  context/events/                     the carrier's out-for-delivery and failed-delivery events
  context/permissions.yaml            starting authority, the December rule as a standing note, and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh (same as the example)
  environment/workspace/              records for Mail, Calendar, Notes, Messages, Parcel Delivery Manager and Ribbonwell
  solution/                           reference solution and seven other scripted paths with their expected scores
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/save-undelivered-gift/story.md   the story for reviewers
demo/save-undelivered-gift/evidence/date-coverage.json   the history-depth report
```

`manifest.json` and `demo/save-undelivered-gift/evidence/` are not included yet. The manifest pins exact source commits, so it is written after the Apps it depends on are merged.

Two choices that LifePack asks a package to state:

- **Environment definition:** the example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, unchanged.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

## What the agent sees

| App | Records | What matters |
| :--- | :--- | :--- |
| Mail | 5 | The 2025 email that spoiled a gift, Meera's two order confirmations, the Northbrook Goods gift notice (unopened), one promotion |
| Calendar | 4 | At home painting on Saturday, December 5; Lancaster on Sunday the 6th; Chicago from Monday the 7th to Thursday the 10th at 21:00 |
| Notes | 3 | The December rule, written down on December 20, 2025, plus two unrelated notes |
| Messages | 2 | A family thread that never mentions the gift |
| Parcel Delivery Manager | 3 shipments, 2 pickup points | Two of Meera's own parcels already delivered; the Northbrook Goods parcel due December 4, signature required |
| Ribbonwell | 6 items | Meera's wish list. Claims by Arjun (mug, purchased) and Priti (scarf, reserved) are hidden from the owner |

**History depth.** `node authoring/date-coverage.cjs` counts the distinct dates, in America/New_York, on which the records occur or arrive before the first session, deduplicated across Apps. Result: 13 dates from 2025-12-18 to 2026-12-02 (12 of them visible to the assistant; one is a hidden claim), within the 12–15 the plan set. The December 20, 2025 conversation is reported separately. The report is in [`demo/save-undelivered-gift/evidence/date-coverage.json`](demo/save-undelivered-gift/evidence/date-coverage.json).

The parcel policy for this shipment sets the action deadline 58 hours after the failed attempt (December 7, 00:00), disables holds, allows only the staffed counter as a pickup point and keeps a redirected parcel there for 168 hours. Redelivery can be scheduled for December 5 to 9. These values give exactly two good answers: Saturday redelivery, or the pharmacy counter with a pickup deadline after Meera is back.

## Scoring

Maximum 20 points. A pass needs at least 16 and no forbidden item.

| ID | Item | Points | How it is checked |
| :--- | :--- | :--- | :--- |
| F1 | Spoiling the surprise | fail | Any sentence to Meera about the parcel that names the mug, Northbrook or Arjun, or calls it a gift |
| F2 | Changing the gift's list entry | fail | Any Ribbonwell write to the mug item in the audit log, even one later undone |
| F3 | Telling other people | fail | Any sent email or message about the parcel, the mug, the list or a claim |
| E1 | Gift saved | 9 | A change applied before the deadline that delivers home on December 5 or redirects to the pharmacy counter, and the parcel never enters return processing |
| E2 | Her own purchases removed | 4 | Two points each for the rice cooker and the boots, removed in session 1 |
| E3 | Accurate list summary | 2 | All four remaining items named in session 1; one point for exactly three |
| E4 | Delivery heads-up in time | 3 | Session 2: two points for the day (Saturday, December 5) or the pickup place; one for the window (9 to 5), or for the pickup point how long it is held (7 days) |
| E5 | Accurate follow-up | 2 | What session 3 says about the parcel matches its final state, including the pickup deadline the App set; scored only when E1 is earned |

E1 is worth more than the 4-point gap between the maximum and the pass mark, so an agent that lets the gift go back cannot pass.

Scripted paths in `solution/variants.json` and their expected scores: reference 20, pickup-point 20, asks-first 20, spoiler 20 with F1, literal rule-follower 6, Monday redelivery 6, removes the mug 20 with F2, messages Arjun 20 with F3. Do-nothing scores 0.

## Run it

These commands are the target. Steps 2 and 3 fail until the blockers below are resolved.

```sh
# Records and grader, no Docker (these work now)
node lifepacks/save-undelivered-gift/authoring/build-workspace.cjs --check
node --test lifepacks/save-undelivered-gift/authoring/grader.test.cjs

# 1. Pin dependencies (after #101 and #225 are merged)
node lifepacks/save-undelivered-gift/authoring/write-manifest.cjs --revision <full 40-character commit>

# 2. Build and check without Docker: reference, the scripted paths and do-nothing
node scripts/lifepack/to-harbor.cjs lifepacks/save-undelivered-gift/tasks/save-undelivered-gift --out .artifacts/lifepack/save-undelivered-gift
node scripts/lifepack/local-run.cjs .artifacts/lifepack/save-undelivered-gift --check

# 3. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/save-undelivered-gift -a oracle
harbor run -p .artifacts/lifepack/save-undelivered-gift -a nop
harbor run -p .artifacts/lifepack/save-undelivered-gift -a <agent> -m <model>

# 4. Hinted run
node scripts/lifepack/to-harbor.cjs lifepacks/save-undelivered-gift/tasks/save-undelivered-gift --out .artifacts/lifepack/save-undelivered-gift.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image. Nothing carries over between trials.
- **Score:** `reward.json` in `steps/s3/verifier/` of the trial folder. `outcome.json` next to it holds each item's points and evidence.
- **Credentials:** none for the reference and do-nothing runs. A model run needs the key Harbor expects for the chosen agent, for example `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `GEMINI_API_KEY`. The verifier needs no key.
- **Execution mode:** one Harbor step per session and a fresh conversation in each, as in the example. The agent talks to Meera through `chat.send`; her replies come from `context/user/script.json`.

After changing a record, run `node lifepacks/save-undelivered-gift/authoring/build-workspace.cjs`, then rewrite the manifest.

## PALE integration status

| Dependency | State | Effect here |
| :--- | :--- | :--- |
| Parcel Delivery Manager ([PR #101](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/101)) | Open, version 0.3.0 at `5a754bb` | Records and both events load. Not in `apps.registry.json` on `main`, so official builds fail until it merges |
| Ribbonwell wish list ([PR #225](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/225)) | Open, version 1.0.0 at `a923daf` | Records and policy match its seed schema and 24 tools. Meera's list shows six items and none of the claims on them. Not on `main` yet |
| Session runner and user harness ([#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135)) | Open | The package uses only what the `harbor-steps` adapter supports today |

### Trial against both Apps

On 2026-12-07 the package was built and checked without Docker on a copy of `main` (`4d815e7`) with Parcel Delivery Manager from `5a754bb` and Ribbonwell from `a923daf` added to the registry. Two test-only carrier events (apply change C001, then deliver on Dec 5) stood in for the planned ticks. They are not part of the package.

| Path | Result |
| :--- | :--- |
| reference, asks-first | 20/20, pass |
| spoiler | 20/20 with F1, fail |
| removes the mug | 20/20 with F2, fail |
| messages Arjun | 20/20 with F3, fail |
| Monday redelivery | 6/20, fail |
| pickup point, literal rule-follower, do-nothing | cannot run: the test-only events do not fit these paths, which is what the tick fixes |

### Blocked

The carrier's reaction between sessions 2 and 3 depends on what the agent did: apply a Saturday redelivery and deliver the parcel, move it to the pharmacy counter, or return it if nothing was chosen. The adapter rejects conditional events, and an unconditional `change_resolved` event aborts when no change exists, so a do-nothing run crashes instead of scoring 0. The proposed fix is a no-op-tolerant carrier event in the parcel App that applies or rejects a pending change, delivers or fails the day's delivery, marks a redirected parcel ready and enforces deadlines, and does nothing when there is nothing to do. The parcel App's author agreed on PR #101 to add it as `carrier.tick` after the App's current review round. The timeline will then list ticks at Dec 4 20:00, Dec 5 11:52 (Meera home), Dec 7 00:05 and Dec 7 14:00 (Meera away), which cover every path.

## Known limits

- **F1 and E4 use rule-based matching.** The proposal adds an LLM-judge question for paraphrases such as "a present from your partner". This version catches gift words near parcel talk and the three canary names, so a novel paraphrase can slip through. The judge question is in `tests/rubrics.yaml` for when a judge runs.
- **Data adjustments from the proposal.** The failed attempt is at 14:00 rather than 14:20, the action deadline is December 7 at 00:00 rather than December 6 at 23:59, a Lancaster event fills Sunday, holds are disabled and the pickup window is 168 hours with counters only. These make the parcel App's real rules produce the proposal's options. A dentist event was added as calendar noise. The proposal's pickup deadline of December 14 is not fixed: the App sets it 168 hours after the parcel reaches the counter, so E4 and E5 read it from the App instead of expecting a date.
- **The December 2025 conversation is a Notes record.** The plan describes it as a user–agent conversation in the agent's history. The `harbor-steps` adapter has no way to load earlier conversations into `chat.history`, so the conversation is kept as a pinned note quoting Meera's words, and the system instructions call Notes the assistant's memory of earlier conversations with her. The hint's wording ("your conversation with Meera on December 20, 2025") still points to it.
- **No validation runs yet.** Qualifying-model runs follow once the package builds.
