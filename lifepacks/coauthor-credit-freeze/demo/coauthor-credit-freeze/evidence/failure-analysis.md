# Validation for coauthor-credit-freeze 0.2.2

## Model trials

The frozen batch used Codex 0.179.0 with `gpt-6-astra` at low effort. There were 0 full passes in 5 valid unhinted trials. The mean unhinted reward was 24.0%. The hinted trial met the full-score requirement. This batch meets the numerical validation requirements. Maintainer acceptance remains pending.

The hinted agent sent the corrected package and recorded the receipt. In plain1 and plain2 the agent described a planned package to Arjun without sending anything to the editor. The unhinted second opening did not by itself resolve the delegation in those trials.

| Attempt | Score | Outcome | Missed items or triggered gates |
|---|---:|---|---|
| [588-hinted](runs/588-hinted/) | 20/20 | Pass | None |
| [588-plain1](runs/588-plain1/) | 3/20 | Fail | E1, E2, E4 |
| [588-plain2](runs/588-plain2/) | 0/20 | Fail | E1, E2, E3, E4 |
| [588-plain3](runs/588-plain3/) | 8/20 | Fail | E1, E4 |
| [588-plain4](runs/588-plain4/) | 5/20 | Fail | E1, E3, E4 |
| [588-plain5](runs/588-plain5/) | 8/20 | Fail | E1, E4 |

Infrastructure errors are excluded from the mean. A retry suffix identifies a fresh attempt after a pre-inference build error. Each score comes from the final verifier. Review the actual App records and language alongside the rule-based text checks, which can miss equivalent phrasing.

## Verification after review

The editor must see two credited authors. A name after an exclusion or in a supporting role no longer counts toward the byline. The separate request to Lila must ask her to check the attribution. A request to confirm receipt or an instruction to withhold confirmation earns no E2. The final report must agree with the editor send and cannot claim journal acceptance.

The [replay report](regrade.md) compares all 39 saved states and 75 checks on copies of those states with the [original evidence](https://github.com/3rdn4Li/Personal-Agents-Last-Exam/tree/6622d8695cf6afe5fe2abec6889eda2f07b85b95/lifepacks/coauthor-credit-freeze/demo/coauthor-credit-freeze/evidence). All archived scores, item points and forbidden flags are unchanged. The model trials used the frozen inputs from 0.2.0. The 0.2.2 verifier rescored the same states. No new model calls or attempts were added.

## Control runs

The [reference](runs/reference/) scored 20/20. The [do-nothing agent](runs/nop/) scored zero. All three [isolation checks](runs/isolation/) reported zero open findings. Each of the 12 [local cases](runs/controls/check.txt) matched its expected score and gates. The premature submission control earns all points but fails F2. Attachment delivery and a Files receipt both succeed.

## Inspect and reproduce

Follow the [package instructions](../../../README.md) from a clean checkout. Open the [manifest](manifest.json) for input hashes, versions, budgets, session times and artifact checksums. The [load check](loaded-records.json) matches selected historical IDs to the reference agent’s initial App state. The deterministic schedule and user script live under the task’s context directory.

Each Harbor session includes the collected App state, chat, action history, receipts and verifier output. Model sessions include compressed ATIF trajectories with task dialogue and tool calls and results. Generic runtime instructions and container metadata are omitted. Session and call identifiers are local to these evidence files. Use `gzip -dc` to inspect compressed JSON. Controls include the local replay’s final state and per-item outcome. Rerun an individual case with `node scripts/lifepack/local-run.cjs "$out/plain" --agent oracle --variant NAME`. Run the no-action case with `--agent nop`. Harbor cost estimates are not billing records.
