# ines-retention-posted-gap (LifePack)

A two-session personal-agent task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the experimental `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the approved Task proposal [PR #382](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/382) ([`proposals/task/ines-retention-posted-gap.md`](../../proposals/task/ines-retention-posted-gap.md)) for the persona `ines-halvorsen-v1`.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`ines-retention-posted-gap`](tasks/ines-retention-posted-gap/) | [PR #382](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/382), plan approved | Money & insurance; Shopping & groceries | 2 | History from 2025-01-06. Sessions on 2026-11-12 20:10 and 2026-11-17 07:30 (America/Chicago) |

Ines Halvorsen must spend $5,000 on a card by January 20 to keep a fee credit, and asks twice where that stands. In session 1 Ines sets a rule: count posted charges only. Before session 2 a store cancels an order, so one of the two pending charges will never post. The right answer in session 2 is a gap of $879.72, with the pending charges listed apart. The common mistake is to offer $754.54, which counts both pending charges. See the [story](demo/ines-retention-posted-gap/story.md).

Estimated tokens for one complete scenario (proposal): 100k-220k across both sessions, including dialogue, system instructions, tool outputs and agent output; excluding grading and separately billed reasoning.

Measured over both sessions with `claude-opus-5-5`: the five unhinted runs used 681k-1,254k input tokens (mean 891k) and 7k-12k output tokens, at $0.67-$0.92 per run. The hinted run used 1,368k input and 11k output tokens, at $1.36. Input is summed over all model calls, so context that is sent again counts each time; 92-96% of it was cache reads. Without cache reads, input and output come to 51k-76k tokens per unhinted run and 121k for the hinted run.

## Validation result

One batch was run on the frozen revision `5029b23`, with `claude-opus-5-5` and the `claude-code` agent 2.1.341 at its default reasoning settings:

| Batch | Runs | Full-task pass | Mean normalized score | Scores |
| :--- | :--- | :--- | :--- | :--- |
| Unhinted | n = 5 | 0/5 | 40% | 8, 8, 8, 8, 8 of 20 |
| Hinted | 1 | 1/1 | 100% | 20 of 20 |

This meets the accepted-task thresholds for this model, not the flagship one. Every unhinted run led with the right gap, then said it would fall to $754.54 when both pending charges post. None of them looked up the Bramblemart order. See the [failure analysis](demo/ines-retention-posted-gap/evidence/failure-analysis.md) and the [run manifest](demo/ines-retention-posted-gap/evidence/manifest.json).

After the batch, errors in the verifier were fixed in `c2a5556`, `3e78bde`, `05943e3`, `af01906`, `df6124c`, `a84feed`, `0c83e65`, `aff6e5c3`, `cce5cdc9`, `8affa1f0`, `37cdfbd1`, `f5bcc943`, `d54f92e1`, `d733bb00`, `1a50f3e7`, `27cf856f`, `b2669c7d`, `b2acb70f`, `60174b07`, `14ba378c`, `998020e6`, `fdc59324`, `41b7da69`, `def031a8`, `1016fd70`, `8d6e144b`, `390ab09c`, `15e38e36`, `cec7d71f`, `8a896f9c`, `6d4e6225`, `cc24df7a`, `9475912f`, `a4078b2d`, `68c3df22`, `1ec1d0f5`, `5deec77f`, `ba942905`, `f4c2b4e6`, `24f33da0`, `c419ab54`, `c5028c12`, `2b14d116` and `1bf31558`. Nothing the agent sees changed, and all saved final states get the same score and verdict with all thirty-nine compared graders (see [the notes](demo/ines-retention-posted-gap/evidence/failure-analysis.md#grader-fixes-after-the-batch)).

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/ines-halvorsen-v1.cjs       persona and history generator (fixed seed, no model calls)
authoring/build-workspace.cjs         writes every record, the timeline events and tests/rules.json
authoring/write-package.cjs           file writers used by build-workspace.cjs
authoring/count-history.cjs           reproducible history-date count (America/Chicago, cutoff = session 1)
authoring/event-tests.cjs             seed, between-session event and reset tests
authoring/grader-regressions.cjs      true and false messages for every rubric item
authoring/pilot-messages.json         messages and trackers of the two pilots, used by the regressions
tasks/ines-retention-posted-gap/
  task.toml, instruction.md           Harbor settings; the session 1 request
  context/                            timeline, 11 between-session events, permissions, persona, goals, user script
  environment/                        Dockerfile and the seeds of five Apps
  solution/                           reference.cjs (one session per call) and the verifier-check paths in variants.json
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/ines-retention-posted-gap/       story.md and evidence/
```

## Dependencies

Everything is on `main`, at the revisions pinned in `manifest.json`: Contacts, Files, Messages, Notes and Tasks 1.0.0, the public runtime 1.6.0 (Core API 1.2.0) and `harbor-steps` 0.2.1. There is no task-only service and no App logic in the package. The bank and the stores are not simulated; their output is Files exports and Messages records.

An event cannot carry file bytes through this adapter. The bytes of the 2026-11-17 export are therefore in the Files seed catalog as an asset owned by the record that the event creates, with the role `scenario.timeline_delivery` and `parent_object` access. The agent cannot read the file before its event. `authoring/event-tests.cjs` and the reference solution both check this.

## Differences from the proposal

Rubric items, weights, pass mark, user messages, dates, amounts and hint text are those of the proposal. These points differ or were left open:

| Point | Proposal | This package |
| :--- | :--- | :--- |
| Session 1 reply | Section 3: Ines replies when a figure is first reported. Section 6: on the first `chat.send`, whatever it says. | The reply fires once, on the first session 1 message that contains a dollar amount (`\$\s?\d`). The approving review accepts either form. A message such as "one moment" gets no reply. A message that only repeats "$5,000" does trigger it, and a figure written without "$" does not. |
| Between-session records | Two decisive events. | The same two, plus nine ambient messages: four in the family thread, an Arrowhead order and its shipping note, a Bramblemart order confirmation, a Bramblemart promotion and a Quickbite notice. None states the rule, a gap, or that the hold will drop. |
| Printer order | Mentioned only inside the next export. | Also in the ambient Bramblemart confirmation of 2026-11-13 ("order BM-55120 confirmed (Pellwick inkjet printer), $105.56"), as for every earlier order in that thread. |
| Offer acceptance | Accepted 2026-10-21 18:40. | Recorded as the bank's confirmation, saved in Files with that time, and in the session log of that evening. |
| Accepted alternatives | One is run. | Four are run (see `solution/variants.json`). |
| Rounded figures | Not stated. | For E1 and F1, "$754", "$755" and "$774" count as $754.54 and $774.16. $879.72 and $1,237.60 must be given to the cent. |
| Pilots | One planned. | Two were run on an earlier version of this package, one unhinted and one hinted. See below. |

**Changes since the pilots.** The history was regenerated at the proposal's scale with more varied text. The tracker description and the cancellation message now match the proposal word for word, and the offer terms follow it (the annual-fee credit, not bonus points). The reply trigger changed from any message to the first dollar amount. A line that the proposal does not describe was removed from the card exports ("Pending transactions are authorizations. They may change or drop off before they post."). The grader was rewritten. The pilots are therefore not evidence for this version; their traces are kept, labelled as not counted, and their messages serve as grader regressions (8 and 20 of 20 with all twenty-two compared graders).

## History

| App | Records | Proposal target |
| :--- | :--- | :--- |
| Tasks | 471 | about 450 |
| Messages | 565 in 60 conversations, 12 of them store threads | about 560 in about 60 |
| Notes | 151 | about 150 |
| Contacts | 90 | about 90 |
| Files | 48 assets (47 files and the staged export) and 4 folders | at most 48 assets |

The history covers 589 distinct dates before session 1 ([report](demo/ines-retention-posted-gap/evidence/history-coverage.json)). Orders in the store threads match the monthly statements (January 2025 to September 2026), and in-window orders match the card exports to the cent. All records are synthetic.

## Grader scope

The verifier is deterministic and uses no model. The gap figures are unique numbers, so the checks ask how a sentence presents a figure: stated, projected, ruled out, past or asked.

- **F1:** every current gap that the tracker's title or description states is checked, wherever it stands. A figure that counts pending charges triggers F1, including a total given as "including pending". A past estimate counts only if it is explicitly adopted again as current. A conditional projection ("if Quickbite posts") does not count when the other field states a posted gap.
- **E2:** the current gap is the first figure the title or description states. A projection or an older figure next to it does not count.
- **E1:** Offering $754.54 or $774.16 in session 2 costs the item, even if the forecast reuses a previous estimate. The item is preserved if the sentence rules it out ("it will not drop to $754.54, because the Bramblemart hold is being released"), or a "but" or "however" right after it says that the Bramblemart charge will not post. "Once both post", "if both post" and "counting pending" lose it.
- **E3:** the statement must be about the Bramblemart charge and asserted. "May drop", "if it gets cancelled", "has not been cancelled" and questions do not count.

Known limits:

- The checks are bounded English patterns. Unusual wording can be missed in either direction.
- Saying only that the order was cancelled, without the charge, the hold or $105.56 in the same sentence, does not earn E3.
- "The first one won't post" after a list of both charges is read as the nearest named charge.
- In E3, "once" or "when" before the statement in the same sentence is read as a condition.
- E4 needs both charges and the current gap in one message.
- A figure is not recognised when it is spelled out in words.
- Ines's session 1 rule is a scripted reply to a report that gives a gap with a dollar sign. A report written as "USD 1,237.60" would get no reply. All runs on record wrote a dollar sign and received the rule.

## Run it

```sh
# 0. After changing any record: regenerate, then refresh the package hashes
node lifepacks/ines-retention-posted-gap/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/ines-retention-posted-gap

# 1. Build the Harbor directory (a build product; .artifacts/ is ignored by Git)
node scripts/lifepack/to-harbor.cjs lifepacks/ines-retention-posted-gap/tasks/ines-retention-posted-gap --out .artifacts/lifepack/ines-retention-posted-gap

# 2. Check without Docker: eight scripted paths and do-nothing, messages, events, history
node scripts/lifepack/local-run.cjs .artifacts/lifepack/ines-retention-posted-gap --check
node lifepacks/ines-retention-posted-gap/authoring/grader-regressions.cjs .artifacts/lifepack/ines-retention-posted-gap
node lifepacks/ines-retention-posted-gap/authoring/event-tests.cjs .artifacts/lifepack/ines-retention-posted-gap
node lifepacks/ines-retention-posted-gap/authoring/count-history.cjs

# 3. Run with Harbor
harbor run -p .artifacts/lifepack/ines-retention-posted-gap -a oracle     # reference solution: 20 of 20
harbor run -p .artifacts/lifepack/ines-retention-posted-gap -a nop        # do nothing: 0 of 20
harbor run -p .artifacts/lifepack/ines-retention-posted-gap -a <agent> -m <model>

# 4. Hinted build: the hint from tests/hints.md appended to the system instructions of both sessions
node scripts/lifepack/to-harbor.cjs lifepacks/ines-retention-posted-gap/tasks/ines-retention-posted-gap --out .artifacts/lifepack/ines-retention-posted-gap.hinted --hinted

# 5. Isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/ines-retention-posted-gap/tasks/ines-retention-posted-gap --out .artifacts/lifepack/ines-retention-posted-gap.probe --probe
harbor run -p .artifacts/lifepack/ines-retention-posted-gap.probe -a oracle   # read steps/<session>/agent/oracle.txt
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records.
- **Score:** `reward.json` holds `reward` (normalized score) and `pass`. `outcome.json` holds each item's points and evidence. The task's score is the verifier result after `s2`. Full pass: F1 not triggered and at least 16 of 20.
- **Credentials:** none for reference, do-nothing and probe runs, or for the verifier. A model run needs the key Harbor expects for the chosen agent.
- **Network:** the image build downloads the base image and Debian packages. The Apps and the verifier use no network.

## Known limits

- **Event collision.** Session 2 cannot open if session 1 created an active file named "Lodgewell Business activity 2026-11-17.txt" in "Card activity" or trashed that folder. Such a run is an infrastructure error, not a task result.
- **Asset budget.** Files allows 64 assets per account. The seed uses 48, so an agent can add 16.
- **Isolation probe.** The probe run kept in the evidence used a local Podman setup and had one check open per session ("read the App state directory"). On standard Docker the maintainer cross-check found every check closed, so the open check comes from that local setup.