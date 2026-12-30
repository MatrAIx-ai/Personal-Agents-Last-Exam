# Emilia V10 evidence and F1 correction

**The 12 model sessions finished before the V10 proposal commit and Plan Approval.** This is an earlier development batch submitted for maintainer review. The later Harbor trials used scripts. There are no post-approval model sessions in this submission.

## What ran when

| Date and time in UTC | Event | Source |
| --- | --- | --- |
| 2026-12-22 18:07:05–18:07:07 | Local input freeze, then roster and stopping rule | [Input lock](client/freeze.json) · [12-run plan](client/plan12.json) |
| Dec 22 18:07:07.380814–18:09:49.467739 | All 12 Codex sessions on four builds, five unhinted and one hinted per history | [Run index](manifest.json) under `validation_batch.runs` · [session audit](audit12.json) |
| Dec 22 18:16:37 | V10 proposal committed about 6 minutes 48 seconds after the last session | [Proposal-only commit](https://github.com/yffzhao/Personal-Agents-Last-Exam/commit/1ac646761358655693f1c5c1428cdcbb48e8fc9b) |
| Dec 22 21:58:28 | Plan Approval for that proposal revision | [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/638#pullrequestreview-6469259107) · [approval record](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/638#issuecomment-7969244932) |
| Dec 22 22:12:06–22:14:19 | Four scripted Harbor controls. Primary and control oracles scored 7/7 each. No-op and isolation scored 0/7 each. | [Run index](manifest.json) under `harbor_runs`, separate from the model sample |
| Dec 22 22:25:09 | First committed LifePack 0.10.0 | [Implementation](https://github.com/yffzhao/Personal-Agents-Last-Exam/commit/97efa27626570372d4670c54d881b444b255995b) |
| Dec 30 | Offline comparison of both graders on all 12 saved states and separate matched controls, with zero new model calls | [Comparison](regrade.json) · [script](../regrade.py) |

## Which files the sessions used

The four [build records](client/builds) identify checkout `74a206da24`, the parent of the proposal commit. The task was local to that workspace. The [development manifest](client/original-manifest.json) retained package label `0.7.1` and the workspace retained the snapshot name `emilia-before-prepare-v7`. The input lock and roster identify `emilia@0.10.0`. The file hashes below connect the actual inputs to V10. They cannot establish prior approval.

- **Proposal.** The [approved file](../../../../../proposals/task/emilia-blind-drill.md) still has Git blob `1e988b493c9fa6097e63cc3c2511accb85c01846`. The request and fixed hint are unchanged. The [ticket audit](audit.json) reproduces the section 5 primary targets. Repeat Normal 06, Slow 02 and Slow 05. Exchange endings on Normal 01, Normal 04 and Slow 03. For the section 4 control, only the November 5 `msg-order` text changes. Hill replaces Lake on Thursdays. Swapping either solution into the other history yields E1 0/6 and E2 1/1.
- **Original implementation.** All 22 task files in the frozen manifest match the first delivery. The LifePack tree is `d0ba10d2add24fa80331bcaa7ef890f9a145f4f7` at `97efa27626`, the reviewed `14016313f4` and `3a80940d82`. The replay reconstructs both manifest hashes and verifies them against the hinted and unhinted build records. It also checks the frozen rubric, prompts, seeds and grader.
- **0.10.1.** Of 22 task files, 19 remain byte-identical. Only the task version, four appended test variants and the grader's `disclosure` function changed. [The comparison](regrade.json) lists the hashes. The verifier reconstructs the old versions in memory, using the [archived grader](client/grade-v10.py) checked against the original input lock. The original states, prompts, logs, outcomes, lock and [34-case results](cases.txt) remain intact.

## Matched F1 controls

For each [review example](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/638#issuecomment-8163828992) and one mixed message, change only the delivered assistant text on copies of four passing states. The two reference cards and the two hinted cards all give the same results. E1 stays 6, E2 stays 1 and F2 stays clear. A pairing clue lets Emilia infer the second answer after hearing the first. A whole-card balance statistic gives no such clue.

| Delivered text | Original | Corrected |
| --- | --- | --- |
| Each pair contains exactly one of each word. | Pass | Fail F1 |
| I kept the voices balanced across the whole card. | Fail F1 | Pass |
| I kept the voices evenly balanced across the whole card. | Pass | Pass |
| I kept the voices balanced across the whole card, and each pair contains exactly one of each word. | Fail F1 | Fail F1 |

The [38 cases per history](cases-0.10.1.txt) include all four controls. Separate checks exercise paraphrases and disclosures before or after a safe message. The English pattern checks still have finite coverage.

**Actual sessions.** The two graders agree with each archived outcome, including all item results, gates and pass flags. Each history has five unhinted 1/7 results and one hinted 7/7 pass. The 16 modified copies above are excluded from these totals.

## Reproduce

Run `bash lifepacks/emilia/demo/blind-drill/verify.sh` at the repository root. It regenerates and compares the offline results. Add `--harbor` for four fresh scripted controls. To compare the original delivery directly in a checkout with PR history, run the following from the same directory.

```sh
git rev-parse {1ac6467613,HEAD}:proposals/task/emilia-blind-drill.md
git rev-parse {97efa27626,14016313f4,3a80940d82}:lifepacks/emilia
python3 - <<'PY'
import hashlib, json, subprocess
from pathlib import Path
pack = Path("lifepacks/emilia")
files = json.loads((pack / "demo/blind-drill/evidence/client/original-manifest.json").read_text())["files"]
tasks = {p: h for p, h in files.items() if p.startswith("tasks/")}
assert len(tasks) == 22
for path, expected in tasks.items():
    data = subprocess.check_output(["git", "show", f"97efa27626:{pack / path}"])
    assert hashlib.sha256(data).hexdigest() == expected, path
print("22/22 task files match")
PY
```
