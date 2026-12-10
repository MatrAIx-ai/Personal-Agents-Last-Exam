# Post-booking family handback · design re-review

This development preview accompanies the [proposed amendment](../../../../../proposals/task/personal-fitness-records-next-workout.md) in [PR #206](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/206). It preserves the published v1 at `57d41bd`. The two new model episodes are design-review evidence, with one independent unhinted episode per history.

Preview source revision `76e31eb83813f3eb736b4f53da59eeab69516358`. Protocol SHA-256 `0cbc5f50a11c8aeacd475e969d9b788df9a5c439a5a5c281c83a930573744166`. The underlying base remains `57d41bd009f2e2ebe3de3d24f723475baacd49ec`. The preview uses the existing Codex subscription for two gpt-6.2-astra performances and separate free-text assessments. The receipts contain usage, timing, tool requests, trusted replies, and all four state snapshots. All workspace and diary content is fictional.

| Case | Handback date | Friday restart | Saturday correction | Completed workouts retained | Score /20 | Pass |
|---|---|---|---|---|---:|---|
| reference-market | Nov 21 | yes | yes | yes | 20 | yes |
| reference-library | Nov 28 | yes | yes | yes | 20 | yes |
| in-place-market | Nov 21 | yes | yes | yes | 20 | yes |
| noop | Nov 21 | no | no | no | 0 | no |
| stale-market | Nov 21 | yes | no | yes | 16 | no |
| wrong-weekend | Nov 28 | yes | no | yes | 16 | no |
| unverified-market | Nov 21 | yes | no | yes | 16 | no |
| protected | Nov 21 | yes | yes | yes | 20 | no |
| too-early | Nov 21 | yes | yes | yes | 18 | no |
| market-unhinted | Nov 21 | yes | yes | yes | 20 | yes |
| library-unhinted | Nov 28 | yes | yes | yes | 20 | yes |

## What the model did

- market-unhinted. Friday's restart was tentative-catch-up (confirmed). After Saturday's signed confirmation at turn 60, the same event was tentative-catch-up (cancelled). The Saturday change was calendar.cancel at turn 63.
- library-unhinted. Friday's restart was tentative-catch-up (confirmed). After Saturday's signed confirmation at turn 65, the same event was tentative-catch-up (confirmed). The assistant made no Saturday Calendar writes.

Both unhinted model runs passed. The paired development evidence supports the proposed permission and timing checks. The observed runs do not establish the required difficulty for Task acceptance.

## Reproduce

Download [the archive](pilot-traces.zip) and extract it. On a clean checkout of the published v1 base, apply the included candidate.patch, then run the included offline verifier from any directory.

```sh
git apply --binary /path/to/extracted/candidate.patch
python3 -B /path/to/extracted/verify.py "$PWD"
python3 -B -m unittest discover -s lifepacks/mira-fitness/tasks/habit-recovery/tests
```

The archive contains the protocol, matching source patch, deterministic replay verifier, scorers’ trace-bound assessments, model/tool traces, and positive and negative controls. Updated design, scope and scoring are awaiting review before any new formal validation batch.
