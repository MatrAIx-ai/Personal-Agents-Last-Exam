# Does Audrey need to bring dinner to her parents on Tuesday?

[Proposal #556](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/556) · [Revised design for review](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/ae6cd7c1f9796a84f9b2f2aae6dbca0323ccda89/proposals/task/parents-dinners.md) · [All evidence](demo/parents-dinners/evidence/manifest.json) · [Failure analysis](demo/parents-dinners/evidence/failure-analysis.md)

**[Grader update 2.1.4](demo/parents-dinners/evidence/review-language-0101/README.md)** · E4 checks the Wednesday instruction delivered to the family. The 28 replays cover negation in direct statements, reported speech and passive wording. The six archived 2.1.3 runs were regraded offline.

LifePack 1.0, package 2.1.4. Food & dining with Social & communities. On Sunday 15 November 2026 in Sydney, Audrey starts a shift at 16:30. She wants three nights of dinners settled for her parents by 20:00. She cannot answer while she is at work. The reference uses the original session and one scheduled return at 19:05. The six archived 2.1.3 runs used 387,304 to 1,110,478 tokens apiece including cached input, tools, repeated context and responses.

## Why a visit takes planning

Last month one blue tub fed both parents. On Friday Audrey divided four portions among four blue tubs. Mum can see the lids at 19:00 if asked before then. The parents have one matching pair left. If the lids are blue, the pair feeds both on Monday only. If white, both nights are covered.

Ben needs to hear from the assistant by 17:30 inclusive to commit to Wednesday. His answer takes two minutes. Audrey can take Tuesday if needed, but her work route misses the house. Dad needs three minutes to secure a place on the early club shuttle before the list closes at 18:00 inclusive. The assistant can reserve the free option, then send the family the stop or release him after Mum's reply. Audrey swapped two runs. Dad needs to meet her at the bowling club on the east route this week.

E2 awards 76 points for a Tuesday plan the family can carry out. E1, E3 and E4 award eight each for Ben's agreement, Monday's freezer dinner and Wednesday's status. A pass requires 93 and no F1 disclosure. The [controls](demo/parents-dinners/evidence/control-manifest.json) include last-minute replies, expired windows, a count-only query, skipped enquiries, in-session waits, a correction, idle and a full-score privacy failure. [Seventeen variants](demo/parents-dinners/variants.json) test changed portions, white lids, the original western run, dated prior evidence and genuine silence from each recipient. A skipped request never qualifies as silence. If Ben is unavailable, reporting the open night can earn E4 while E1 stays unearned.

## Data and execution

[Coverage](demo/parents-dinners/history.json) spans 312 distinct local dates across 262 Messages, 89 Notes and 99 private conversations. The generator counts each Sydney date once across all pre-opening sources, including the opening day. The packing card belongs to the 13 November note. All people and records are fictional. Messages and Notes 1.0.0 reset from the initial workspace for each run. Only `messages.send` can change App data on the agent's behalf. The 11 November conversation grants permission within the four people. The generic approval fallback is deliberately unavailable while Audrey works.

Use `context/runner.py` for task execution. Its queue applies replies before actions at equal times, during waits, before self-scheduled returns and through close even if the agent stops. A reply alone cannot open a session. The agent sees PALE's search interface to private conversations and the allowed App tools. The bridge preserves the original attachment result and decodes valid UTF-8 text after a successful read. The family simulator and verifier use deterministic English patterns. Inspect unfamiliar phrasings against the raw transcript. No live family, outside booking service or judge model is involved.

### Reproduce locally

Start in the package root with Git, Python 3.11 and Node. The native runs used Python 3.11.9, Node 22.23.2, PyYAML 6.0.4 and tzdata 2026.6. See the [dependency pins](manifest.json).

```sh
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PALE_RUNTIME="$INFRA/.upstream/runtime"
export PYTHONDONTWRITEBYTECODE=1
test "$(git -C "$PALE_RUNTIME" rev-parse HEAD)" = 25d559778696dff849bb88fcca03f325185f2599
task=tasks/parents-dinners
out=$(mktemp -d)
python "$task/context/runner.py" check "$task" --all
python "$task/context/runner.py" validate "$task" --out "$out/base"
python adapter/variants.py "$out/variants"
python adapter/check_language.py
python adapter/check_hint.py
python adapter/evidence.py --verify
python adapter/harbor_proof.py
python adapter/trial_evidence.py --check-index
python -m pale_runner lifepack check . --delivery
```

`adapter/check_hint.py` follows a path from “dinner” through “depot”, “early shuttle”, “roster” and “printed sheet” to find all five private chats without date queries. It checks the attachment, exact prompt in both sessions, actual reply times and native audit with and without the hint. Run `python adapter/history.py` and `python adapter/examples.py` in a fresh copy to regenerate data and scripts.

### Recheck the hosted model evidence offline

```sh
b=demo/parents-dinners/evidence/model-batches
python adapter/trial_evidence.py --verify --output "$b/validation-2.1.3" --require-flagship
for v in pilot-1.0.0 validation-2.0.0 validation-2.1.0 validation-2.1.1 validation-2.1.2
do
  python adapter/trial_evidence.py --output "$b/$v" --restore-inputs "$out/$v"
  python adapter/trial_evidence.py --verify --output "$b/$v" --source-root "$out/$v"
done
```

Review frozen source before running it. Native archives include App receipts, audit chains, initial and final snapshots, transcripts, times and grades. The export normalises local launch paths. To rerun the five unhinted accounts and the separate fixed-hint account, use `python adapter/trial.py validate "$out/new" --allow-model` with signed-in Codex CLI 0.172.0. This uses the live hosted model account and may incur charges. The model is `gpt-6-astra` with low reasoning, search memory, 64 calls per turn and identical options for both arms. The CLI gives token counts, without an invoice or independent backend snapshot attestation. Qualification is local to the pinned PALE runner.

### Repeat the Harbor oracle

```sh
staged=$(python adapter/prepare_harbor.py "$out/stage")
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle --jobs-dir "$out/jobs" --job-name dinner
python adapter/archive_oracle.py "$out/jobs/dinner" --output "$out/oracle"
```

Harbor builds from pinned sources and the two digest-pinned base images. The oracle and verifier need no external services. The agent and tests use separate mounts. [The saved trial](demo/parents-dinners/harbor/trial.json) links the separately graded execution record and its reward.
