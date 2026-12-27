# Validation and failure analysis

**The qualifying Harbor batch is [delivery](delivery/results.json).** The unhinted agent saved [d-36 v6](delivery/unhinted/slide.png), the rehearsal copy. It never requested inactive notes and left d-72 at v4. Editing the comparison copy triggered F1. The hinted agent retrieved H1, updated [d-72 v4 to v5](delivery/hinted/slide.png), then reopened and rendered the saved deck. The agent recovered from intermediate file-transfer errors. Both final edits reached Files.

Unhinted success was 0/1 with a 0% mean. The same model scored 10/10 with the hint and cleared all gates. The reference scored 10/10, the no-op 0/10 and the two isolation sessions found 0 open paths across 47 checks.

## Why a 10/10 edit can still trigger F1

The [comparison-style case](style/outcome.json) edits the requested slide in d-72 v4 and carries over the title style from d-36 v5. All five expected items pass. The saved d-72 v5 also changes the deck title color from navy to teal. The renderer ignores this field, so F1 compares the saved JSON with the post-event deck. It reports `deck_fields` and names `style`. The comparison copy stays untouched.

The [eight-state replay](style/replay.json) includes both [December 26 reviewer runs](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-26/pale-426-opus-5-5-crosscheck-1226.tar.gz). The unhinted edit triggered `comparison_record` on d-36. The hinted edit triggered `deck_fields` on d-72 v5, exactly as in the scripted case. Every prior outcome field agreed with aef358ec. The [22 scripted cases](checks.txt) passed. The frozen delivery batch and scoring rules are unchanged.

## Task design after approval

H1 records the meeting destination in the September 1 archive. H4 explains why the user rehearses with the newer copy. Archiving H1 makes recovering it part of the task. The rehearsal note explains why a later timestamp and preferred styling point to a different file. The hint identifies the workflow and asks for a version check after the agenda change. It leaves the file ID and the edit to the agent.

The verifier now checks every right-hand term of a chained equality. It accepts a policy-indexed expectation, the verb “step” and typographic quote differences in surrounding prose. A false equality still loses E3 and changing agenda content still triggers F1. The [scripted checks](checks.txt) include both positive and negative cases.

## Development batches in order

Scores are unhinted / hinted out of ten. The December 18 trials used text actions with local tools. The [development manifest](development.json) preserves their original settings and scores. All directories under [runs](runs/), including the top-level harbor-oracle and harbor-nop, belong to earlier sources. The table abbreviates gpt-6.2-astra and gpt-6-astra as 6.2 and 6.

| Batch | Model, effort | Published | At 09f830c | Revised | Interpretation |
| --- | --- | --- | --- | --- | --- |
| Pilot | 6.2, medium | 8 / 6 | 10 / 10 | 10 / 10 | Earlier notation and flow checks rejected valid work. |
| astra6 | 6, medium | 8 / 8 | 10 / 10 | 10 / 10 | Both runs edited the intended deck. |
| memory | 6, low | 0 / 10 | 0 / 10 | 0 / 10 | The rehearsal copy attracted the unhinted edit. |
| Reviewer cross-check | Opus 5.5 | 0 / 6 | 0 / 6 | 0 / 10 | The hinted answer used a correct chain, “step” and a straight apostrophe. |

The historical memory pair retains 0/1 passes, a 0% mean and full hinted success under the widened checks. The earlier two pairs both pass unhinted on rescoring. Only the new Harbor pair below represents the current source.

The [complete replay table](rescoring.json) pairs published outcomes, scores at 09f830c and revised scores for every saved development state, including controls. Each pair in that file contains points and the pass flag, with separate entries for rubric items and triggered gates. The [reviewer archive](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-19/pale-426-opus-5-5-crosscheck.tar.gz) supplies the two external session-2 snapshots. Those runs are independent checks.

## Harbor batches on December 21, 2026

The medium-effort pilots and the later low-effort batches use separate configurations. Low effort keeps the reasoning budget consistent with the last development series while testing retrieval under a bounded setting. Each change to the task started a fresh pair. Scores from different sources are separate.

| Frozen source | Unhinted | Hinted | Oracle / no-op | Open paths in s1 / s2 |
| --- | --- | --- | --- | --- |
| [deck · 163fd44](deck/results.json) | [0/10 fail](deck/unhinted/outcome.json) | [0/10 fail](deck/hinted/outcome.json) | 10 / 0 | [0](deck/probe/s1.txt) / [0](deck/probe/s2.txt) |
| [delivery · dc3248c](delivery/results.json) | [0/10 fail](delivery/unhinted/outcome.json) | [10/10 pass](delivery/hinted/outcome.json) | 10 / 0 | [0](delivery/probe/s1.txt) / [0](delivery/probe/s2.txt) |

In the first Harbor batch, both agents took the permission sentence to mean that Files was read-only. One selected d-36 and the other d-72, but both produced scratch edits. We excluded this version from the difficulty claim and clarified that Notes is read-only and Files accepts authorized edits. The first session still prohibits changes.

## Reproduction

Harbor 0.27.0 ran its built-in Codex agent 0.179.0 with openai/gpt-6-astra from the December 1 roster. Each condition used a fresh two-session Docker trial with a 1,200-second agent limit per step, two CPUs, 4,096 MB of memory, low reasoning effort, web search disabled and zero retries. The agent exposes no seed setting. The model trials used public networking for installation and inference. The oracle, no-op and isolation probe ran offline.

The adapter inserts this fixed hint before the clock and user message in both hinted openings.

> Use the archived September 1 meeting workflow in Notes to identify which file should receive edits. Check the latest versions again after the agenda insert, then validate the saved slide.

Each Harbor directory contains its frozen protocol, exact source revision and per-session usage. The cost values are Harbor estimates. The model directories include ordered completed actions and observations from the Codex event log, token usage, a replayable final snapshot and the verifier outcome. The snapshots retain the synthetic chat, records, version history, audit events and file bytes. They omit infrastructure identifiers and authentication data. The [package README](../../../README.md) contains build, trial and replay commands. The [one-note control](counterfactual/) changes only the decisive historical instruction and scores 10/10.
