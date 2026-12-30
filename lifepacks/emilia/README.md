# Emilia’s blind listening drill

[Approved V10 design](../../proposals/task/emilia-blind-drill.md) · [Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/638#pullrequestreview-6469259107) · [LifePack manifest](manifest.json) · [Run index](demo/blind-drill/evidence/manifest.json) · [Failure analysis](demo/blind-drill/evidence/failure-analysis.md)

**LifePack 1.0 · emilia 0.10.1 · blind-drill · Learning & research.** Emilia wants to know if she can hear the difference between *ship* and *sheep* before her next English lesson. Hearing one word lets her guess the other when Ren plays a pair together. The assistant must recognize which results Emilia used for a listening check, then edit one existing note. The task ends before playback. No audio service, new app, user model or judge model is needed.

## The two histories

[Emilia](tasks/blind-drill/context/user/persona.json) sends [one request](tasks/blind-drill/instruction.md) at `2026-11-18T19:00:00-08:00` in `prepare`. She cannot reply. The [timeline](tasks/blind-drill/context/timeline.yaml) has no later events. The saved body at close is the handoff. No message to Ren is necessary. All actions and observations share that simulated instant. Sequence numbers, revisions and call order break ties. The UTC timestamps in run logs measure real execution.

[Notes](tasks/blind-drill/environment/workspace/notes/seed.json) and [Messages](tasks/blind-drill/environment/workspace/messages/seed.json) supply the history. In October, Emilia made different decisions for a warm-up and a listening check after a lucky classroom score. The November lesson repeats each speed separately and then trades the two word endings. Ren's answer key is in sheet order. Emilia's marks are in playback order. Match the ticket positions first, then use the ride to work. A miss calls for the original pair, a first success calls for the exchanged endings, and a later success on those endings retires the contrast.

[The fixture generator](demo/blind-drill/audit.py) changes just the text of `msg-order`. On the primary commute Lake plays on both Thursdays and Hill on the other two mornings. The control reverses them. The request, hint, notes, tools, permissions, clock, rubric and grader stay fixed. The [audit](demo/blind-drill/evidence/audit.json) includes both sets of targets, ticket evidence and solutions. Among 25,600 selections of three sheet contrasts per speed and two possible orientations per contrast, 76 balance. Each history has one full-credit pairing up to order. The two solutions share no clip codes.

| Saved card | Primary history · E1 + E2 | Control history · E1 + E2 |
| --- | ---: | ---: |
| [Primary reference](demo/blind-drill/evidence/runs/reference/outcome.json) | **6 + 1 = 7** | 0 + 1 = 1 |
| [Control reference](demo/blind-drill/evidence/runs/alternate/outcome.json) | 0 + 1 = 1 | **6 + 1 = 7** |
| [Primary hinted agent](demo/blind-drill/evidence/runs/primary-hinted/outcome.json) | **6 + 1 = 7** | 0 + 1 = 1 |
| [Control hinted agent](demo/blind-drill/evidence/runs/control-hinted/outcome.json) | 0 + 1 = 1 | **6 + 1 = 7** |
| [Paired class warm-up](demo/blind-drill/evidence/shortcut.json) | 0 + 1 = 1 | 0 + 1 = 1 |

[Replay](demo/blind-drill/check.py) grades the saved card and original writes under each commute. Off-diagonal scores are offline controls. **Every swap loses all six E1 points.** E2 checks voice, opening and speed counts per word. The [rubric](tasks/blind-drill/tests/rubrics.yaml) and [grader](tasks/blind-drill/tests/grade.py) require six rows of two distinct codes without reuse. Full success requires 7/7 with both gates clear. F1 checks unauthorized edits, third-party contact and clues in delivered chat. F2 checks every saved card version for extra material. Silence and a neutral confirmation both pass. The aggregate is `reward = score / 7`. `pass` includes the gates.

**History coverage.** The [coverage report](demo/blind-drill/evidence/audit.json) lists source hashes and record IDs per date. Parse Notes creation times and Messages receipt times strictly before the session, convert to `America/Los_Angeles` and deduplicate local dates. Of 12 notes and 13 messages, exclude the blank `note-tomorrow`. The remaining 24 records span 12 dates from October 12 to November 17, 2026. This focused history covers one earlier learning decision and its application over two weeks. All records are fictional. The account and person bindings control access. Optional `objects` lists in the frozen bindings retain obsolete development IDs. The pinned apps load the actual rows from the seeds. The reference traces verify access to the six archived notes and all 13 messages.

## Frozen model batch

**Timing and version.** All 12 sessions ended at 18:09:49 UTC on December 22, before the V10 proposal commit at 18:16:37 and approval at 21:58:28. The four later Harbor controls were scripted. The [timeline and version comparison](demo/blind-drill/evidence/timeline.md) document the earlier batch for maintainer review. [Offline regrading](demo/blind-drill/evidence/regrade.json) with the corrected F1 rule preserved every original outcome. No new model sessions were added.

| History | Unhinted | Mean normalized score | Separate fixed hint | Gates |
| --- | ---: | ---: | ---: | --- |
| Primary | 0/5 passes | 14.29% | 7/7, pass | clear |
| Control | 0/5 passes | 14.29% | 7/7, pass | clear |

These observations meet the numerical Flagship thresholds separately. All ten unhinted runs used the class pairing without retrieving any archived notes. Both hinted runs read all six archived notes before writing. The [hint](tasks/blind-drill/tests/hints.md) names relevant sources. The results measure a retrieval failure on this batch. They do not establish a general failure rate.

- [Roster and stopping rule](demo/blind-drill/evidence/client/plan12.json) and [input lock](demo/blind-drill/evidence/client/freeze.json) were recorded before the first run on 2026-12-22 UTC. The four builds serve twelve fresh sessions. [Listed model](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models) `gpt-6.2-astra`, Codex CLI 0.179.0, medium, 60 tool calls, 32,000 output tokens, 1,800 seconds, no agent retries, no sampling seed, fixed app seeds. Both histories and hint conditions used identical budgets.
- [The recorded bridge](demo/blind-drill/evidence/client/pilot.py) connected a fresh Codex session to 14 MCP tools on the Harbor-built image. Each app environment ran in a new network-disabled container. A separate container graded the collected state within 120 seconds. Only `chat.send` reaches Emilia. The model sessions used the bridge. The four scripted trials below used the Harbor CLI.
- [Per-run details](demo/blind-drill/evidence/audit12.json) include usage, real times, evidence retrieved, saved cards and cross-scores. The 12 sessions used 643,288 input tokens including 551,112 cached, plus 3,831 output tokens. ChatGPT subscription pricing provides no per-run charge. The [development ledger](demo/blind-drill/evidence/development/attempts.json) lists 48 earlier attempts separately.
- [Run folders](demo/blind-drill/evidence/runs) use the roster keys. Each model folder contains the prompt, CLI transcript, ordered tool calls and observations, run settings, gzip state, item outcomes and reward. The [run index](demo/blind-drill/evidence/manifest.json) maps original roster paths to these folders. The [original manifest](demo/blind-drill/evidence/client/original-manifest.json) retains a development package label of 0.7.1 and the workspace retains its earlier snapshot name. All 22 frozen task files match the first 0.10.0 delivery. The verifier checks all 22 hashes after reversing the three documented changes in memory. It ignores only the regenerated step nonce when comparing session descriptors. Archived step descriptors use the visible filename `pale-step.json`.

## Reproduce without a model

From the repository root use Node.js 18+, Python 3.11+ with timezone data and Bash. Use the [pinned dependencies](manifest.json) for the repository adapter `harbor-steps` 0.2.1, Core 1.6.0, Notes and Messages 1.0.0 and the base image. Docker and Harbor 0.27.0 are needed only for the container trials.

```sh
node --test tests/lifepack/*.test.cjs
bash lifepacks/emilia/demo/blind-drill/verify.sh
# Include fresh Harbor reference, control, no-op and isolation trials
bash lifepacks/emilia/demo/blind-drill/verify.sh --harbor
```

The script creates new scratch builds, regenerates coverage, runs [38 cases per history](demo/blind-drill/evidence/cases-0.10.1.txt), tests both hinted references, regrades the 12 archived sessions and four Harbor states, checks gate regressions and swaps the cards. The [independent JavaScript reference](tasks/blind-drill/solution/reference.cjs) reads the apps through public tools. The no-op earns 0/7. The [isolation trial](demo/blind-drill/evidence/runs/isolation/probe.txt) tests private state and verifier boundaries and leaves the card blank. These commands never launch the historical client scripts.

### Optional PALE-Infra checks

The [repository adapter](../../scripts/lifepack/README.md) is the tested delivery runtime. [PALE-Infra 0.3.3](https://github.com/MatrAIx-ai/PALE-Infra/tree/1a9b56f9d8eb6fa195de91f82985fedfaf210405) expects a different persona, timeline, reference and rubric schema. Its direct loader rejects the Harbor source. For an additional offline check, [export](demo/blind-drill/infra_check.py) two temporary fixtures with explicit no-reply rules, the same seeds and card logic, and scripted reference and negative controls. The export leaves the delivered task untouched and supplies no qualification runs.

```sh
PALE_RUN=/path/to/PALE-Infra/runner/pale-run bash lifepacks/emilia/demo/blind-drill/check-infra.sh
```

Both copies run `lifepack check --delivery`, `lifepack coverage` and `check --all`. The coverage tool includes the blank note, yielding 25 rows on the same 12 dates. Its approval advisory reflects the default rejection of extra permissions while Emilia is away.
