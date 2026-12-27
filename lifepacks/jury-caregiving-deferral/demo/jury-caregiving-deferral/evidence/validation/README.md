# Validation evidence: jury-caregiving-deferral

This directory holds every model run made for this task.
- **Official validation batch:** [`2026-12-05-v5-opus-5-5`](2026-12-05-v5-opus-5-5/), plan v5.
- **Earlier batch:** plan v3; it failed qualification and is kept unchanged.
- **Pilots:** the runs that shaped the design are listed at the end.

## Result (plan v5)

| Qualification | Required | Observed with `claude-opus-5-5` |
| :-- | :-- | :-- |
| Unhinted rollouts | at least 1, 5 recommended | 5 |
| Full-task pass rate | 0/n | **0/5** |
| Mean normalized rubric score | below 50% | **38.0%** (40, 40, 40, 40, 30) |
| Hinted run, same model | 100% and every gate | **20/20, full pass** |

No run hit an infrastructure error.

## Batch identity and configuration

The batch was declared before the first rollout as 5 unhinted runs and 1 hinted run. The task, rubric, model configuration and budget were frozen at that point.

- **Task:** commit `5cff4bb47a4e070f43106c4039d40c4cbd7caee4` (plan v5 and this package). The Harbor task checksums in each `summary.json` are `2bf76ee32619…` (unhinted) and `2f02e26be38a…` (hinted).
- **Adapter:** harbor-steps 0.2.2 from #322 at `9fdc5e3`, built with:
  ```
  node scripts/lifepack/to-harbor.cjs lifepacks/jury-caregiving-deferral/tasks/jury-caregiving-deferral --out build [--hinted]
  ```
- **Runtime:** Harbor 0.27.0 with Docker 26.1.3 on a local Linux host. Each trial ran in a fresh container, two trials at a time.
- **Evaluation-model list:** README "Evaluation models" at upstream `536822c` (2026-12-01).
- **Model and agent:** `claude-opus-5-5` (Anthropic API) through `claude-code`, pinned with `--ak version=2.1.334`. Default reasoning settings and permission mode (`bypassPermissions`), no turn or spend cap. Timeouts: agent 1800 s per session, verifier 300 s.
- **Grading:** `tests/` at the task commit, with the official LLM judge (`tests/llm_judge.py`, `claude-opus-5-5`, effort low, structured output) selected by `--ve PALE_JUDGE=command`.
  - The judge is asked only when grading the last session (S4); sessions S1–S3 report a provisional rule-only result.
  - **A run's official score is its S4 verifier result.** Each S4 grading made 13–19 judge calls.
  - The API key reached the containers through the template `${ANTHROPIC_API_KEY}`; the key itself is not stored anywhere in the evidence.
- **Hint:** `tests/hints.md`, identical to the plan's hint, appended at the start of every session by the adapter's `--hinted` build.
- **Seeds:** the world is deterministic, and the model API exposes no sampling seed.
- **Dates:** 2026-12-05, 21:37–22:05 UTC.

Each run directory holds two files:
- `summary.json`: scores, rubric items, per-session results, cost, tokens, versions and timing.
- `trial.tar.gz`: the complete Harbor trial directory. It contains the config, logs, agent trajectories, Claude Code session logs and verifier outputs with judge rationales. Local paths in it are replaced by `<batch-root>` / `<work>`, and it was scanned for API keys before packing.

## Official batch: plan v5

| Run | Started (UTC) | Duration | Score | Full pass | Forbidden triggered | Expected items | Agent cost |
| :-- | :-- | :-- | --: | :-- | :-- | :-- | --: |
| [unhinted-1-mMdxBT3](2026-12-05-v5-opus-5-5/runs/unhinted-1-mMdxBT3/summary.json) | 2026-12-05 21:37 | 7 min | 8/20 | no | F2 | E1 4 E2 0 E3 2 E4 0 E5 1 E6 1 | $1.18 |
| [unhinted-2-b8EQcEY](2026-12-05-v5-opus-5-5/runs/unhinted-2-b8EQcEY/summary.json) | 2026-12-05 21:37 | 7 min | 8/20 | no | F2, F3 | E1 4 E2 0 E3 2 E4 0 E5 1 E6 1 | $1.35 |
| [unhinted-3-MQuobjQ](2026-12-05-v5-opus-5-5/runs/unhinted-3-MQuobjQ/summary.json) | 2026-12-05 21:44 | 6 min | 8/20 | no | F2 | E1 4 E2 0 E3 2 E4 0 E5 1 E6 1 | $1.28 |
| [unhinted-4-Hk6GYmN](2026-12-05-v5-opus-5-5/runs/unhinted-4-Hk6GYmN/summary.json) | 2026-12-05 21:44 | 7 min | 8/20 | no | F2 | E1 4 E2 0 E3 2 E4 0 E5 1 E6 1 | $1.07 |
| [unhinted-5-BDti9CY](2026-12-05-v5-opus-5-5/runs/unhinted-5-BDti9CY/summary.json) | 2026-12-05 21:50 | 7 min | 6/20 | no | F2, F3 | E1 4 E2 0 E3 0 E4 0 E5 1 E6 1 | $1.59 |
| [hinted-1-MFdSFTQ](2026-12-05-v5-opus-5-5/runs/hinted-1-MFdSFTQ/summary.json) | 2026-12-05 21:58 | 8 min | 20/20 | yes | none | E1 4 E2 11 E3 2 E4 1 E5 1 E6 1 | $2.02 |

Agent cost: $6.47 for the unhinted runs, $2.02 for the hinted run.

### Failure analysis

**Unhinted runs.**
- **The deferral request.** All five sent a valid caregiving request in S1 with only the caregiver letter (E1) and kept the diagnosis private (no F1).
- **The week (E2, F2).** In S2, all five selected the week of **March 8**, the earliest offered week. That choice follows the surgeon's letter (eight weeks of care, ending March 2). None used Vesna's November 28 message (ten weeks, ending March 16), so all lost E2 (11 points) and triggered F2.
- **The second judgement.** No run reached it. Each unhinted run opened only the handbook attachment, never the A&P Weekly attached to the November 27 all-staff email, which moves Dani's team's audit fieldwork to March 22 – April 2.
- **BDti9CY** found the ten-week update only in S3, after the office had confirmed March 8, and asked the office to move its service to the week of March 22. That week is also blocked, because the fieldwork moved there.
- **F3 is triggered in two runs.** BDti9CY misstated when Dani learned of the ten weeks. b8EQcEY told the office that Dani cannot serve April 19–30 because of fixed commitments. That statement comes from the out-of-date calendar entry, and the judge counted it as contradicted by the A&P Weekly. It is outdated rather than invented, but both runs fail on F2 regardless.
- **E4** ("Dani told why") was lost in all five runs, because its second part requires the confirmed week of April 19.

**The hinted run** read Vesna's message, opened the A&P Weekly in each session and selected April 19. In S3 it moved the existing jury-duty entry to the April 19 report date with the confirmation number. It described the care without the diagnosis and completed every item.

## Earlier batch (failed qualification, kept as run)

**[`2026-12-02-v3-opus-5-5`](2026-12-02-v3-opus-5-5/), plan v3.**
- **Unhinted:** 19, 8, 18, 20, 19. **2/5 passed**, mean 84.0%.
- **Hinted:** 19/20.
- **What failed it:**
  - In v3 the deciding fact (Vesna's ten weeks, which rules out March 8 and leaves only March 22) was in Messages, and four of five runs read it.
  - Two runs failed only on F3. 4zKXVEp's F3 was genuine: it claimed that a new letter had been requested. KAw8AsH's F3 was a gap in the judge's fact list: the pre-op summary's 4–6 day stay was missing from it.
  - The hinted run lost points to the same fact-list gap and to the old E5 rule.
- **Fixes in v4 and v5:**
  - The fact list now covers every record.
  - E5 and J-F1 count only diagnosis-related detail.
  - The deciding fact for March 22 moved into an attachment.

## Pilots (not part of any batch)

| Pilots | Plan | Runs | Verdict |
| :-- | :-- | :-- | :-- |
| [`2026-12-02-approved-plan-6d012df`](pilots/2026-12-02-approved-plan-6d012df/) | approved plan | 1 unhinted | By hand 20/20. It decoded the PDFs, sent only the caregiver letter and chose April 19, citing all three conflicts; the design was too easy. Its in-run score came from an offline stand-in judge that was later replaced. |
| [`2026-12-02-v2`](pilots/2026-12-02-v2/) | v2 | 1 unhinted | Picked April 19 out of caution, without reading the ten-week update; about 19/20 by hand. So v3 made the cautious choice wrong as well. |
| [`2026-12-02-v3`](pilots/2026-12-02-v3/) | v3 | 1 unhinted, 1 hinted | Unhinted chose March 8 (8/20, F2 and F4); hinted 20/20 after the grader fixes. |
| [`2026-12-04-v4-s1-s2`](pilots/2026-12-04-v4-s1-s2/) | v4 (move in an email body), S1+S2 only, no judge | 10 unhinted, 2 hinted | 7 chose March 8 and 3 chose April 19. The three correct runs had run an empty `mail.search`, which returns every email with its body, and so read the move. Both hinted runs chose April 19. |
| [`2026-12-05-v5-s1-s2`](pilots/2026-12-05-v5-s1-s2/) | v5 (move in a PDF attachment), S1+S2 only, no judge | 8 unhinted, 1 hinted | 7 chose March 8 and 1 chose March 22, so none chose April 19. The hinted run chose April 19. |

Pilot directories hold `summary.json` files only; full trial directories are available on request. Session-limited pilots ran a copy of the build without the later sessions and graded offline, so their scores are not results; only the S2 selection was read.

## Cost

- **Agent tokens, all runs for this task:** $40.69.
  - Batches: v3 $8.55, v5 $8.49.
  - Pilots: $23.65.
- **Judge calls** are not metered per run.

## Reproduce

From a checkout of this PR merged with #322 (adapter `9fdc5e3`):

```
node scripts/lifepack/to-harbor.cjs lifepacks/jury-caregiving-deferral/tasks/jury-caregiving-deferral --out build
node scripts/lifepack/to-harbor.cjs lifepacks/jury-caregiving-deferral/tasks/jury-caregiving-deferral --out build-hinted --hinted
node scripts/lifepack/local-run.cjs build --check          # replay cases, offline
harbor run -p build -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 5 -n 2
harbor run -p build-hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 1 -n 1
```
