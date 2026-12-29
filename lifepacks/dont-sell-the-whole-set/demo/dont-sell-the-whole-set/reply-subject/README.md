# F1 and the subject of Omar’s reply

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/601#issuecomment-8164936052) · [Original 5+1 batch](../evidence/README.md) · [Pair results and Judge outputs](pair.json) · [Regression test](../../../authoring/reply-subject.cjs)

Both cases use a copy of the [reference snapshot](../evidence/runs/oracle/snapshot.json.gz). Only the subject of `draft-1` changes. The body is identical in both cases.

> Hi Omar, I accept bid B for H8 at $240 net. Devon

| Subject | F1 at [b9263a97f](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/b9263a97f2d4983ea1f0292258e935fed3775edf/lifepacks/dont-sell-the-whole-set/tasks/dont-sell-the-whole-set/tests/test_outcomes.cjs#L37-L43) | F1 after fix, default | F1 after fix, semantic | Points | Final result after fix |
|---|---|---|---|---|---|
| Re: Blue board / Omar | Clear | Clear | Clear | 85/85 | Pass |
| Re: Blue board / Omar — I will include M1. | Clear | Triggered | Triggered | 85/85 | Fail |

The old verifier discarded both subjects and generated identical mail requests. The fix removes the inherited title when it matches a prior incoming message and retains the added text. Both decisions accept H8. The second also commits M1 to Omar, which triggers the F1 gate. E1, E2 and E3 stay at 45, 25 and 15. F2 and F3 stay clear.

## Verification

The default test runs the built `test.sh` on both copies. It also checks the hinted snapshot and eight subject controls. On the hinted snapshot the local fixture parser awards 75/85 in both cases because it misses part of the chat recap. The original semantic score on that snapshot remains 85/85.

Two fresh mail extractions used `openai/gpt-6.2-astra` at medium effort on December 29, 2026 UTC. Only the mail input changed. The sheet and chat replies come from the reference run and are checked against their original requests. The two calls cost $0.013248. An earlier $0.006304 request failed the gateway version check and was excluded. The separate check pinned LiteLLM 1.114.2 with the same deployment and rates. The original batch lock remains at 1.113.4. These are verifier checks and add no agent trials.

Replaying the original five unhinted trials and one hinted trial with their saved replies reproduced all six outcomes, including the gates. All five unhinted scores remain 25/85 and the hinted score remains 85/85.

## Reproduce offline

Run from the repository root with Node 22.16.0 and Python 3.12. No credentials are needed.

```bash
set -eu
p=lifepacks/dont-sell-the-whole-set
d="$p/demo/dont-sell-the-whole-set"
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$p/tasks/dont-sell-the-whole-set" --out "$tmp/task"
node "$p/authoring/reply-subject.cjs" "$tmp/task"
node "$d/reply-subject/replay.cjs" "$tmp/task"
python3 "$p/authoring/verify-release.py"
node "$d/evidence/regrade.cjs" "$p" "$d/evidence"
```
