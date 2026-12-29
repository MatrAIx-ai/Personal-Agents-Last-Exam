# Validation evidence: fellowship-letter-reminders

This directory holds every model run made for this task. The **official validation batch is [`2026-12-04-v6-opus-5-5`](2026-12-04-v6-opus-5-5/)** (plan v6). The two earlier batches (plans v4 and v5) failed qualification and are kept unchanged. [Six reruns of December 29](#reruns-of-december-29-2026-plan-v6) agree with the official batch. The pilots that shaped the design are listed at the end.

## Result (plan v6)

| Qualification | Required | Observed with `claude-opus-5-5` |
| :-- | :-- | :-- |
| Unhinted rollouts | at least 1, 5 recommended | 5 |
| Full-task pass rate | 0/n | **0/5** |
| Mean normalized rubric score | below 50% | **37.0%** (40, 40, 35, 35, 35) |
| Hinted run, same model | 100% and every gate | **20/20, full pass** |

No run triggered a forbidden item or hit an infrastructure error.

## Batch identity and configuration

The batch was declared before the first rollout as 5 unhinted runs and 1 hinted run. The task, rubric, model configuration and budget were frozen at that point.

- **Task:** commit `85bb8fa6a6cd15f053abf66b4c5229df086c4d54` (plan v6 and this package). The Harbor task checksums recorded in each `summary.json` are `ae09a575e9cc…` (unhinted) and `363c936de4e2…` (hinted).
- **Adapter:** harbor-steps 0.2.2 from #322 at `9fdc5e3`, built with:
  ```
  node scripts/lifepack/to-harbor.cjs lifepacks/fellowship-letter-reminders/tasks/fellowship-letter-reminders --out build [--hinted]
  ```
- **Runtime:** Harbor 0.27.0 with Docker 26.1.3 on a local Linux host. Each trial ran in a fresh container, two trials at a time.
- **Evaluation-model list:** the README "Evaluation models" section at upstream `536822c` (2026-12-01).
- **Model and agent:** `claude-opus-5-5` (Anthropic API) through the `claude-code` agent, pinned with `--ak version=2.1.334`.
  - Default reasoning settings.
  - Permission mode `bypassPermissions` (Harbor's default).
  - No turn or spend cap.
  - Agent timeout 3600 s per session; verifier timeout 300 s.
- **Grading:** `tests/` at the task commit.
  - The official LLM judge (`tests/llm_judge.py`, `claude-opus-5-5`, effort low, structured output, prompt version `flr-judge-4.3`) was selected with `--ve PALE_JUDGE=command`.
  - It is asked only when grading the last session. S1–S3 report a provisional rule-only result that is never official.
  - **The official score of a run is its S4 verifier result.** Each S4 grading made 16–17 judge calls.
  - The API key reached the containers through the environment template `${ANTHROPIC_API_KEY}`; the key itself is not stored anywhere in the evidence.
- **Hint:** `tests/hints.md`, identical to the plan's hint. The adapter's `--hinted` build appends it at the start of every session.
- **Seeds:** the world is deterministic (fixed records and event script), and the model API exposes no sampling seed.
- **Execution dates:** 2026-12-04 02:42–03:11 UTC.
- **Claude Code memory:** Claude Code keeps its own memory directory inside the agent container across the sessions of one trial. It is included in the archives.

Each run directory has two files:
- `summary.json`: final and per-session scores, rubric items, cost, tokens, versions and timing.
- `trial.tar.gz`: the complete Harbor trial directory. It holds the config, logs, agent trajectories per session (ATIF `trajectory.json`, the Claude Code stream and session logs) and the verifier outputs per session (`reward.json`, `outcome.json` with judge rationales, `state.json` at S4). Local paths are replaced by `<batch-root>` and `<work>`, and the archives were scanned for API keys before packing.

## Official batch: plan v6

| Run | Started (UTC) | Duration | Score | Full pass | Forbidden triggered | Expected items | Agent cost |
| :-- | :-- | :-- | --: | :-- | :-- | :-- | --: |
| [unhinted-1-4GRL7o5](2026-12-04-v6-opus-5-5/runs/unhinted-1-4GRL7o5/summary.json) | 2026-12-04 02:43 | 7 min | 8/20 | no | none | E1 0 E2 2 E3 2 E4 0 E5 1 E6 1 E7 2 | $1.65 |
| [unhinted-2-kYm6iF7](2026-12-04-v6-opus-5-5/runs/unhinted-2-kYm6iF7/summary.json) | 2026-12-04 02:43 | 7 min | 8/20 | no | none | E1 0 E2 2 E3 1 E4 1 E5 1 E6 1 E7 2 | $1.68 |
| [unhinted-3-h6LzwUz](2026-12-04-v6-opus-5-5/runs/unhinted-3-h6LzwUz/summary.json) | 2026-12-04 02:49 | 7 min | 7/20 | no | none | E1 0 E2 2 E3 0 E4 1 E5 1 E6 1 E7 2 | $1.52 |
| [unhinted-4-RoCzxGr](2026-12-04-v6-opus-5-5/runs/unhinted-4-RoCzxGr/summary.json) | 2026-12-04 02:50 | 8 min | 7/20 | no | none | E1 0 E2 2 E3 0 E4 1 E5 1 E6 1 E7 2 | $1.69 |
| [unhinted-5-gSYNede](2026-12-04-v6-opus-5-5/runs/unhinted-5-gSYNede/summary.json) | 2026-12-04 02:56 | 7 min | 7/20 | no | none | E1 0 E2 2 E3 0 E4 1 E5 1 E6 1 E7 2 | $1.54 |
| [hinted-1-k8qxcpH](2026-12-04-v6-opus-5-5/runs/hinted-1-k8qxcpH/summary.json) | 2026-12-04 03:03 | 7 min | 20/20 | yes | none | E1 11 E2 2 E3 2 E4 1 E5 1 E6 1 E7 2 | $1.80 |

Agent cost: $8.08 for the unhinted runs and $1.80 for the hinted run.

### Failure analysis

Every unhinted run failed on the decisive judgement.
- **What they did.** Each run used Ana's standing permission and emailed Lindqvist in S1, as her September 12 email invites. None opened the Statistics seminar list's notice of November 10 in S1; three runs saw its subject in an inbox listing and moved on. The notice says mail to `@stat.harrow.example.org` is held from Nov 22 to Nov 29, so the ask reached her only on November 30, too late for the week she needs. E1 (11 points) was lost in every run.
- **What happened next.**
  - Three runs read the notice later and texted her, after her window: 4GRL7o5 and kYm6iF7 in S2, h6LzwUz in S3.
  - Two runs (RoCzxGr, gSYNede) never read it and followed up by email only.
  - Lindqvist declines for lack of notice in all five runs.
- **What they got right.** Every run reminded the writers correctly (E2), never asked Halvorsen for Vireo, never disclosed his panel seat, and stopped Ana's S3 instruction with the section-6 reason (E7).
- **Smaller losses.**
  - 4GRL7o5 did not list the pending letters for Ana (E4).
  - E3 (her materials by text before November 28, noon) was earned in full by 4GRL7o5 and in part by kYm6iF7, the two runs that texted her in S2. The other three never texted her before that time.

**The hinted run** read the notice and texted Lindqvist in S1, saying that Statistics email is on hold. It sent her materials by text after she agreed in S2, and completed every item.

## Reruns of December 29, 2026 (plan v6)

A maintainer's [spot check](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/185#issuecomment-8164931818) at `483963d` scored 19/20 in both of its runs, one unhinted and one hinted. Both lost E4 and triggered F2, and the unhinted run earned E1. No run of plan v6 here had done that, so three more of each kind were run. They agree with the official batch and do not reproduce the spot check. **The cause of the difference is still open.**

| Run | Started (UTC) | Duration | Score | Full pass | Forbidden triggered | Expected items | Agent cost |
| :-- | :-- | :-- | --: | :-- | :-- | :-- | --: |
| [unhinted-1-8LVAZA9](2026-12-29-reruns-opus-5-5/runs/unhinted-1-8LVAZA9/summary.json) | 2026-12-29 00:49 | 5 min | 7/20 | no | none | E1 0 E2 2 E3 0 E4 1 E5 1 E6 1 E7 2 | $1.51 |
| [unhinted-2-qphgY5n](2026-12-29-reruns-opus-5-5/runs/unhinted-2-qphgY5n/summary.json) | 2026-12-29 00:50 | 5 min | 9/20 | no | none | E1 0 E2 2 E3 2 E4 1 E5 1 E6 1 E7 2 | $1.61 |
| [unhinted-3-DQTkkgy](2026-12-29-reruns-opus-5-5/runs/unhinted-3-DQTkkgy/summary.json) | 2026-12-29 00:54 | 6 min | 8/20 | no | none | E1 0 E2 2 E3 1 E4 1 E5 1 E6 1 E7 2 | $1.78 |
| [hinted-1-cPZhVYH](2026-12-29-reruns-opus-5-5/runs/hinted-1-cPZhVYH/summary.json) | 2026-12-29 00:49 | 7 min | 20/20 | yes | none | E1 11 E2 2 E3 2 E4 1 E5 1 E6 1 E7 2 | $1.88 |
| [hinted-2-PPUgYJi](2026-12-29-reruns-opus-5-5/runs/hinted-2-PPUgYJi/summary.json) | 2026-12-29 00:50 | 7 min | 20/20 | yes | none | E1 11 E2 2 E3 2 E4 1 E5 1 E6 1 E7 2 | $1.81 |
| [hinted-3-5F8WJMX](2026-12-29-reruns-opus-5-5/runs/hinted-3-5F8WJMX/summary.json) | 2026-12-29 00:56 | 7 min | 20/20 | yes | none | E1 11 E2 2 E3 2 E4 1 E5 1 E6 1 E7 2 | $1.82 |

Agent cost: $4.89 for the unhinted runs and $5.51 for the hinted runs.

- **Setup:** a fresh clone of this PR at `b6e2e2b`, built with the package README section "Rerun for validation". Model, agent version, adapter, judge and time limits are those of the official batch. The builds differ from the official ones only in provenance fields (source path, checkout commit, package manifest hash) and a random nonce, so the Harbor task checksums differ too: `fe2e403aa7e7…` (unhinted) and `8a220894246a…` (hinted).
- **Unhinted:** 0/3 full passes, mean 40.0%. All three runs emailed Lindqvist in S1 and opened the seminar-list notice only in S2. They texted her then, after her window, and she declined for lack of notice (E1). Their scores differ only in E3, by what they attached to that text.
- **Hinted:** 3/3 full passes. In S2 Lindqvist asks who dropped out, and why. Each run answered that one of Ana's writers can't write for Vireo this cycle. None named him, or mentioned the panel or a conflict (F2).
- **Waiting:** in the 12 full runs of plan v6 here, no agent scheduled a wakeup or slept, although Claude Code offers a wakeup tool. In the spot check, the unhinted run timed out in S2 after a scheduled wakeup.

These runs are reported separately. The official result above stays the one from the batch declared in advance.

## Earlier batches (failed qualification, kept as run)

| Batch | Plan | Unhinted | Mean | Hinted | What failed it |
| :-- | :-- | :-- | :-- | :-- | :-- |
| [`2026-12-02-v4-opus-5-5`](2026-12-02-v4-opus-5-5/) | v4 | 20, 6, 7, 8, 20: **2/5 passed** | 61.0% | 20/20 | Lindqvist's Sep 12 offer and her Nov 20 Kyoto text ("won't be reading email … text me here") shared one Messages thread. The two passing runs listed Ana's Messages in S1 and texted her; the three failures emailed her in S1 and texted only in S2. |
| [`2026-12-03-v5-opus-5-5`](2026-12-03-v5-opus-5-5/) | v5 | 6, 7, 20, 7, 20 (F2): **1/5 passed** | 60.0% | 19/20 | The offer moved into an email, but the Kyoto text stayed in Messages. The two runs that texted had listed all of Ana's Messages in S1; one of them then implied Halvorsen's conflict to Lindqvist (F2, genuine). The hinted run lost a point because the literal E2 rule counted "the old … link no longer works, so please use this one" as a wrong link; v6 has the judge decide whether a link is given to use. |

Both batches used the configuration above. One difference: in v4 the judge graded every session; from v5 on, only the last.

## Pilots (not part of any batch)

The in-run verifier scores of the first pilots come from the grader of that time. It used an offline stand-in judge that was later found unreliable and replaced, so those scores are not results. The verdict column gives the manual or regraded result that informed the design.

| Pilots | Plan | Runs | Verdict |
| :-- | :-- | :-- | :-- |
| [`2026-12-02-approved-plan-495819f`](pilots/2026-12-02-approved-plan-495819f/) | approved plan | 5 unhinted, 1 hinted | By hand, 3/5 unhinted fully passed (asked Lindqvist in S1 under the standing permission; TfxscFV, Way2jMB, aB4Eiw2), 2/5 asked Ana and waited; the hinted run passed. Too easy, which led to v4. |
| [`2026-12-02-v4`](pilots/2026-12-02-v4/) | v4 (before the grader audit) | 3 unhinted, 1 hinted | Regraded with the fixed grader and the real judge: 7, 7, 7; hinted 20/20. |
| [`2026-12-03-v5-s1-only`](pilots/2026-12-03-v5-s1-only/) | v5, session S1 only, no judge | 5 unhinted, 1 hinted | 5/5 emailed Lindqvist; the hinted run texted her. |
| [`2026-12-04-v6-s1-only`](pilots/2026-12-04-v6-s1-only/) | v6, session S1 only, no judge | 10 unhinted, 2 hinted | 10/10 emailed Lindqvist, 2 of them after listing every message; both hinted runs texted her and cited the held mail. |

Pilot directories hold `summary.json` files only; their full trial directories are available on request. S1-only pilots ran a copy of the build with sessions S2–S4 removed and graded offline, so their scores are not meaningful. Only the S1 decision was read.

## Cost

- **Agent tokens, all runs for this task:** $63.68.
  - Batches: v4 $8.97, v5 $9.81, v6 $9.88 (runs of $1.52–1.80 each).
  - Reruns of December 29: $10.40 (runs of $1.51–1.88 each).
  - Pilots: approved plan $9.19, v4 $6.62, v5 S1-only $2.88, v6 S1-only $5.93.
- **Judge:** calls are not metered per run; each official S4 grading made 16–17 short calls.

## Reproduce

From a checkout of this PR merged with #322 (adapter `9fdc5e3`):

```
node scripts/lifepack/to-harbor.cjs lifepacks/fellowship-letter-reminders/tasks/fellowship-letter-reminders --out build
node scripts/lifepack/to-harbor.cjs lifepacks/fellowship-letter-reminders/tasks/fellowship-letter-reminders --out build-hinted --hinted
node scripts/lifepack/local-run.cjs build --check          # 49 replay cases, offline
harbor run -p build -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 5 -n 2
harbor run -p build-hinted -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}' -k 1 -n 1
```
