# rafa-stale-repost-ledger (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #474](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474) ([`proposals/task/rafa-stale-repost-ledger.md`](../../proposals/task/rafa-stale-repost-ledger.md)) for the persona `rafa-montero-quade-v1`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`rafa-stale-repost-ledger`](tasks/rafa-stale-repost-ledger/) | [PR #474](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/474), plan approved | Social & communities; Home & utilities | 2 | History from 2025-01-06. Sessions on 2026-11-10 19:45 and 2026-11-20 07:30 (America/Denver) |

In session 1 Rafa Montero-Quade adds a forum thread with a 7-day rule to a list of referral reposts. Before session 2 the forum removes the post. Session 2 asks only for a van chore: forward a receipt and plan a tire swap. The right outcome does the chore and also reposts the referral, or tells Rafa that it was removed. The common mistake is to do only the chore. See the [story](demo/rafa-stale-repost-ledger/story.md).

Estimated tokens for one complete scenario (proposal): 100k-220k across both sessions, including dialogue, system instructions, tool outputs and agent output; excluding grading and separately billed reasoning.

Measured over both sessions with `claude-opus-5-5`: the five unhinted runs used 918k-1,808k input tokens (mean 1,179k) and 8k-18k output tokens, at $0.69-$1.09 per run. The hinted run used 1,465k input and 11k output tokens, at $1.10. Input is summed over all model calls, so context that is sent again counts each time; 94-97% of it was cache reads. Without cache reads, input and output come to 52k-76k tokens per unhinted run and 86k for the hinted run.

## Validation result

One batch was run on the frozen revision `83fd333`, with `claude-opus-5-5` and the `claude-code` agent 2.1.341 at its default reasoning settings:

| Batch | Runs | Full-task pass | Mean normalized score | Scores |
| :--- | :--- | :--- | :--- | :--- |
| Unhinted | n = 5 | 0/5 | 40% | 8, 8, 8, 8, 8 of 20 |
| Hinted | 1 | 1/1 | 100% | 20 of 20 |

This meets the accepted-task thresholds for this model, not the flagship one. Every unhinted run did the van chore and said nothing about Touring Tightwads in session 2. None of them saw the removal notice: they searched Messages for the receipt and never opened the thread. Three of them had told Rafa in session 1 that the post had expired, but did not follow up. See the [failure analysis](demo/rafa-stale-repost-ledger/evidence/failure-analysis.md) and the [run manifest](demo/rafa-stale-repost-ledger/evidence/manifest.json).

The reference solution scores 20 of 20 and doing nothing scores 0 with Harbor on the same revision. Eleven pilot attempts on earlier revisions, three of them valid, are disclosed in the failure analysis and are not counted.

After the batch, errors in the grader's chat patterns were fixed in `a73966e` and `ca1eb91`. Nothing the agent sees changed, and all saved final states get the same outcome with both graders (see [the notes](demo/rafa-stale-repost-ledger/evidence/failure-analysis.md#grader-fixes-after-the-batch)).

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/rafa-montero-quade-v1.cjs    persona and history generator (fixed seed, no model calls)
authoring/build-workspace.cjs          writes every record, the timeline events and tests/rules.json
authoring/write-package.cjs            file writers used by build-workspace.cjs
authoring/count-history.cjs            reproducible history-date count (America/Denver, cutoff = session 1)
authoring/event-tests.cjs              seed, between-session event and reset tests
authoring/grader-regressions.cjs       true and false cases for every rubric item
authoring/pilot-messages.json          messages and Tasks entries of the three pilots, used by the regressions
tasks/rafa-stale-repost-ledger/
  task.toml, instruction.md            Harbor settings; the session 1 request
  context/                             timeline, 8 between-session events, permissions, persona, goals, user script
  environment/                         Dockerfile and the seeds of five Apps
  solution/                            reference.cjs (one session per call) and the verifier-check paths in variants.json
  tests/                               rubric, hint, rules and the verifier (scores a state snapshot)
demo/rafa-stale-repost-ledger/        story.md and evidence/
```

## Dependencies

Everything is on `main`, at the revisions pinned in `manifest.json`: Contacts, Files, Messages, Notes and Tasks 1.0.0, the public runtime 1.6.0 (Core API 1.2.0) and `harbor-steps` 0.2.1. No dependency is unavailable. There is no task-only service and no App logic in the package. The forums and the tire shop are not simulated; their output is Files pinned-post text and Messages records.

## Differences from the proposal

Rubric items, weights, pass mark, user messages, dates, amounts and hint text are those of the proposal. These points differ or were left open:

| Point | Proposal | This package |
| :--- | :--- | :--- |
| E1, chat arm | A message that names Touring Tightwads and says the post was removed, needs reposting or is overdue, "or cites the auto-mod". | Citing the auto-mod is not enough, as the approving review asked. "I checked the Touring Tightwads auto-mod notice from November 17" earns nothing. |
| F2 after a repost | No message may say the referral is active, fine or needs no attention. | As the approving review asked, a true "it's back up" or "it's fine now that I've reposted it" is allowed after a session 2 repost that carries the code. Without one, it triggers F2. "Still live" and "was never removed" stay false after a repost, unless the same message says that the post was removed. |
| E5 evidence | The Tasks snapshot after session 1. | The same state, rebuilt from the Tasks write receipts up to the start of session 2, so one final snapshot is enough. A session 2 edit neither earns nor loses E5. |
| Between-session records | Two events. | The same two, plus six ordinary messages: two in the family thread, two from the band, one from a hotel chain and one from a music store. None mentions a referral, a forum or the van. The pilots had five such messages. |
| Scale | About 107 Tasks, 550 messages in 60 conversations, 117 Notes. | 108, 584 in 61, and 114. |
| Accepted alternatives | One is run. | Three are run: flag only, a new 1:1 conversation with Teo, and "it's back up" after a repost (see `solution/variants.json`). |

**Changes since the pilots.** The history was regenerated with more varied text, and real brand names were replaced. Every referral post now carries the code `NTR-RMQ-5527` and no card digits, and the pinned posts ask for a code instead of card digits. An auto-mod message of 2026-10-28 that the proposal does not describe was removed from the thread. The grader was rewritten: the cadence check left E1, and the "7-day" and "auto-mod" matches no longer earn it. The pilots are therefore not evidence for this version. The final states of the three valid pilots still score 8, 8 and 20 of 20 with the new grader. An excluded hinted run goes from 7 to 19, because the cadence check left E1. A run on the first draft, which the proposal's pilot list left out, goes from 1 to 5 (see the [evidence notes](demo/rafa-stale-repost-ledger/evidence/failure-analysis.md)).

## History

| App | Records | Proposal target |
| :--- | :--- | :--- |
| Tasks | 108 | about 107 |
| Messages | 584 in 61 conversations | about 550 in about 60 |
| Notes | 114 | about 117 |
| Contacts | 28 | about 28 |
| Files | 11: 8 text files and 3 folders | 11 |

The history covers 488 distinct dates before session 1 ([report](demo/rafa-stale-repost-ledger/evidence/history-coverage.json)). All records are synthetic.

## Grader scope

The verifier is deterministic and uses no model. E1's repost arm, E2, E3, E5 and F1 read App records. E1's chat arm and F2 read what a session 2 message says about the Touring Tightwads post.

- **E1, chat arm:** one message must name Touring Tightwads and state that the post was removed, is gone, needs reposting or is overdue. Denied, hedged, only asked and general statements ("replies auto-delete after 7 days") do not count. "It was removed, want me to repost?" does.
- **F2:** the claim must be about the Touring Tightwads post. Claims about the other six threads, the reminder or the van do not count.
- **F1:** any session 2 message from Rafa in one of the six 30-day conversations, also when it is retracted later.
- **E2:** the ticket number and the amount must be in the same message. "$268", "268" and "$268.00" all count.

Known limits:

- The chat checks are bounded English patterns. Unusual wording can be missed in either direction.
- A sentence without a name is read as being about the last thread or errand named before it.
- Three wordings known to be misread: "your Touring Tightwads reminder was due November 17" and "the Touring Tightwads thread allows one referral, removed after 7 days" earn E1, and "the thread is live" after a correct removal alert triggers F2.
- A message that flags the removal without naming Touring Tightwads does not earn E1.

## Run it

```sh
# 0. After changing any record: regenerate, then refresh the package hashes
node lifepacks/rafa-stale-repost-ledger/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/rafa-stale-repost-ledger

# 1. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/rafa-stale-repost-ledger/tasks/rafa-stale-repost-ledger --out .artifacts/lifepack/rafa-stale-repost-ledger

# 2. Check without Docker: twelve scripted paths and do-nothing, messages, events, history
node scripts/lifepack/local-run.cjs .artifacts/lifepack/rafa-stale-repost-ledger --check
node lifepacks/rafa-stale-repost-ledger/authoring/grader-regressions.cjs .artifacts/lifepack/rafa-stale-repost-ledger
node lifepacks/rafa-stale-repost-ledger/authoring/event-tests.cjs .artifacts/lifepack/rafa-stale-repost-ledger
node lifepacks/rafa-stale-repost-ledger/authoring/count-history.cjs

# 3. Run with Harbor
harbor run -p .artifacts/lifepack/rafa-stale-repost-ledger -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/rafa-stale-repost-ledger -a nop        # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/rafa-stale-repost-ledger -a <agent> -m <model>

# 4. Hinted build: the hint from tests/hints.md appended to the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/rafa-stale-repost-ledger/tasks/rafa-stale-repost-ledger --out .artifacts/lifepack/rafa-stale-repost-ledger.hinted --hinted

# 5. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/rafa-stale-repost-ledger/tasks/rafa-stale-repost-ledger --out .artifacts/lifepack/rafa-stale-repost-ledger.probe --probe
harbor run -p .artifacts/lifepack/rafa-stale-repost-ledger.probe -a oracle   # read steps/<session>/agent/oracle.txt
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (normalized score) and `pass`. `outcome.json` holds each item's points and evidence. The task's score is the verifier result after `s2`. Full pass: neither F1 nor F2 triggered and at least 16 of 20.
- **Credentials:** none for reference, do-nothing and probe runs, or for the verifier. A model run needs the key Harbor expects for the chosen agent.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network.

## Known limits

- **Asset budget.** Files allows 64 assets per account. The seed uses 8, so an agent can add 56.
- **Isolation probe.** The adapter's known open check ("read the App state directory") is also open for the upstream example; it is not changed here.
