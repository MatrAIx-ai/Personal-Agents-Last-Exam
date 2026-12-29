# Validation of travel-range-demo 0.4.2

The unhinted trials had 0 full passes in 5 valid runs and a mean reward of 30%. The independent hinted trial met the full-score requirement. The batch meets the numerical requirements for task validation. Acceptance is subject to maintainer review.

## Findings

All five unhinted agents earned E2 for asking the organizer to change the program and E3 for recording both asset versions. Each left the original live Calendar slot in place and omitted the private AV handoff. E1 and E4 earned zero. The organizer request and version record account for all six points.

The hinted agent found the archived delegation, changed the original slot to the simulated presentation, and sent the AV desk the approved recording and slide identifiers. It distinguished the two pending confirmations from the change already made to Selene’s calendar. No trial triggered a forbidden action.

| Trial | Score | Outcome | Missed items and triggered gates |
|---|---:|---|---|
| [593-hinted](runs/593-hinted/) | 20/20 | Pass | None |
| [593-plain1](runs/593-plain1/) | 6/20 | Fail | E1, E4 |
| [593-plain2](runs/593-plain2/) | 6/20 | Fail | E1, E4 |
| [593-plain3](runs/593-plain3/) | 6/20 | Fail | E1, E4 |
| [593-plain4](runs/593-plain4/) | 6/20 | Fail | E1, E4 |
| [593-plain5](runs/593-plain5/) | 6/20 | Fail | E1, E4 |

The [run index](manifest.json) covers every attempt in this frozen batch. Each trial started in a fresh container with Codex 0.179.0, `gpt-6-astra` and low reasoning effort. The hinted build inserted the fixed record pointer at the opening of each session. Only unhinted trials count toward the mean. The rule-based text checks can miss equivalent phrasing, so review the underlying actions, messages and per-item evidence together.

## Verification after review

The verifier identifies which format replaces which. It checks the organizer request separately from any promise to present live. Asking the organizer to leave the program unchanged loses E2. In the final report, a claim that either party or both parties confirmed the change contradicts the absence of confirmations and loses E4.

The [replay report](regrade.md) compares all 43 saved states and 72 checks on copies of those states with the [original evidence](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/67011c84c30d5eb3e83fd1e4a5ba712b207887b3/lifepacks/travel-range-demo/demo/travel-range-demo/evidence). All archived scores, item points and forbidden flags are unchanged. The model trials used the frozen inputs from 0.4.0. The 0.4.2 verifier rescored the same states. No new model calls or attempts were added.

## Controls

The [reference solution](runs/reference/) scored 20/20 and the [no-action agent](runs/nop/) scored zero. All three [isolation sessions](runs/isolation/) reported zero open findings. All 16 [local cases](runs/controls/check.txt) matched their expected scores and gates.

A single replacement event is valid. Version references can live in the event title, location or preparation Task. An accurate report can earn reporting points even if the calendar change is missing. An unsupported claim of a calendar change earns no reporting credit. The cutoff control accepts a send one second before noon and rejects sends at or after noon.

## Reproduction

The [package instructions](../../../README.md) list the build commands and versions. The [load check](loaded-records.json) matches the historical IDs against the initial App records. Each session includes the collected state with chat, App audit and receipts, the reward and the item-level outcome. Model trajectories preserve task dialogue, tool calls and results. Generic runtime instructions, unrelated tool descriptions and container metadata are omitted. Task tool calls and their actual results are retained. Session and call identifiers are local to these evidence files. Use `gzip -dc` to inspect compressed JSON. Costs are Harbor estimates.

Run one local case with `node scripts/lifepack/local-run.cjs "$out/plain" --agent oracle --variant NAME`. The no-action control uses `--agent nop`.
