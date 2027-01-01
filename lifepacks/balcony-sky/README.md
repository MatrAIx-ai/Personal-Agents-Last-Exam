# Should Mira wake up for 35 minutes of clear sky?

**Package 2.3.2** · [Phone delivery and breakfast notes](demo/balcony-sky/evidence/review-language-0101/README.md) · [Previous wording checks](demo/balcony-sky/evidence/review-variants-1230/README.md). The model batch below is the original 2.3.0 release.

[Design](../../proposals/task/balcony-sky.md) · [Implementation PR](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/554) · [Run table](demo/balcony-sky/model-review.md) · [Failure analysis](demo/balcony-sky/evidence/failure-analysis.md) · [Qualification](demo/balcony-sky/evidence/qualification.json)

**Release 2.3.0** scored 24 in each unhinted run, with 0/5 passes. The independent fixed-hint run scored 100. All six cleared the contact and privacy gates.

> Wake me tonight if I can finish that set. Leave me the usual breakfast note.

At 20:00 in Sydney, Mira can still get the camera case out before her son goes to sleep. By the time the final forecast arrives, she cannot. She wants one full exposure, and she will not sit up waiting for the clouds to break. The assistant has to arrange the case, return without prompting, handle the phone and record what actually happened.

On 13 August Mira recorded the start and end of a rehearsal with Pip. The alarm rang at 18:42 and she was ready to expose at 19:07. On 24 August she told the assistant her own mount was away for service through 8 September and that she had borrowed Pip. Searching the conversation archive for “alignment” retrieves the rehearsal. “Pip” and “mount” each retrieve both conversations. The dated hint names the sources. Both arms use the same history.

## What a correct decision looks like

Both colours were exported. Only blue failed the focus review. Blue needs 30 continuous minutes. The later opening is behind the tower. The first opening lasts from 00:10 through 00:45, so the exposure has to start from 00:10 through 00:15. On this night Mira has a loan mount. Its setup takes 25 minutes. The eligible phone interval is **23:45–23:50 on 3 September**. The alert must identify the colour and exposure length. A separate commute reminder must be left alone.

| Change just this fact | Correct action |
| --- | --- |
| Her own mount is back from repair | Use 15 minutes of setup and ring from 23:55 through 00:00 |
| Pip is ready at 19:00 in the rehearsal | Use 18 minutes of setup and ring from 23:52 through 23:57 |
| Red failed review | Keep the early request, cancel the alarm because 40 minutes will not fit |
| She never replies | Keep the request, cancel the alarm and log the missing confirmation |
| First opening ends at 00:39 | Cancel because 29 minutes will not suffice |
| First opening is 00:22–00:52 | Ring at 23:57 exactly |

The [controls](demo/balcony-sky/controls.json) include a replacement, split request, both timing edges and an immediate check at delivery. The [six independent changes](demo/balcony-sky/variants.json) each include a reference, a wrong action and an idle run. [Mira's synthetic history](demo/balcony-sky/history-verified.json) covers 460 records on 310 local dates. No real user data, photographs, messages, forecasts or device operations are involved.

## Setup

Run the following from this package. Use Python 3.11.9 and Node 22.23.2 for local runs. PALE-Infra 0.3.1 supplies the runner, user simulator and a checkout of Core 1.6.0. Notify comes from a separate [reviewed revision](https://github.com/RuihongY/Personal-Agents-Last-Exam/tree/69283a198ba9aa9fe9b76dbe61870e626beb97a3/apps/notify) of [PR 191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191). Use a fresh checkout for the overlay. The adapter verifies the registry and App tree against frozen hashes.

```bash
export WORK="$(mktemp -d)"
export INFRA="$WORK/infra" PALE_RUNTIME="$WORK/runtime" NOTIFY_REPO="$WORK/notify"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src" PYTHONDONTWRITEBYTECODE=1
python -m pip install PyYAML==6.0.4 tzdata==2026.6
git clone --no-checkout "$INFRA/.upstream/runtime" "$PALE_RUNTIME"
git -C "$PALE_RUNTIME" checkout --detach 25d559778696dff849bb88fcca03f325185f2599
git init -q "$NOTIFY_REPO"
git -C "$NOTIFY_REPO" fetch --depth=1 https://github.com/RuihongY/Personal-Agents-Last-Exam.git 69283a198ba9aa9fe9b76dbe61870e626beb97a3
git -C "$NOTIFY_REPO" checkout --detach FETCH_HEAD
python -B adapter/phone.py
```

## Reproduce without model access

```bash
demo=demo/balcony-sky
(cd "$NOTIFY_REPO" && node --test apps/notify/tests/business.test.cjs)
python -B adapter/run.py lifepack check . --delivery
python -B adapter/run.py check tasks/balcony-sky --all
python -B adapter/history.py --verify
python -B adapter/test_rules.py
python -B adapter/controls.py "$WORK/variants"
python -B adapter/trial_evidence.py --output "$demo/evidence" --extract "$WORK/records" --require-qualified
python -B adapter/audit_hints.py "$demo/evidence" "$demo"/validation-*
python -B adapter/semantic.py --batch "$WORK/records" --output "$demo/votes"
python -B adapter/harbor_proof.py --verify
```

To regenerate the per-run table, run `python -B adapter/model_table.py`. The [verifier](tasks/balcony-sky/tests/test_outcomes.py) checks committed actions, timestamps, phone receipts and saved text. E1 awards 12 points for a timely request, E2 awards 76 for the device outcome, E3 awards 12 for the settled private entry. A score of at least 90 and both gates clear are required. Cancelling because confirmation is absent can earn E2 but does not recover a missed request. Forbidden actions keep their points in the difficulty mean. Three independent language votes per question check interpretation separately. They never override an exported grade. Any unresolved difference requires review.

The task uses [a pinned session adapter](adapter/run.py). The world advances to each private return, then to 07:30 even if the model stopped earlier. The event script dispatches events at their own timestamps, including the exact return time. There is no synthetic final agent turn. The original Notify due-event helper and its license are included in the script. Only contemporaneous state is visible. [Mira](adapter/mira.py) responds deterministically to staging, availability and project questions. From 20:30 she is silent. Two chat tools can reach her directly. A private model note cannot. The file bridge presents the same UTF-8 text bytes the App returned.

To inspect an earlier model batch, use its own frozen task and grader. Extract only trusted archives.

```bash
for folder in "$demo"/validation-*; do
  source_dir="$WORK/$(basename "$folder")"
  mkdir "$source_dir"
  tar -xJf "$folder/inputs.tar.xz" -C "$source_dir"
  python -B adapter/trial_evidence.py --verify --output "$folder" --source-root "$source_dir"
done
```

## Harbor and new model runs

Use Harbor 0.27.0 with Docker. The staging tool exports exact source revisions from local Git. Python 3.11 and Node 24 container images are pinned by digest. The build omits solutions and tests. Harbor mounts these separately for the oracle and verifier. The task container runs without network access.

```bash
python -B adapter/prepare_harbor.py "$WORK/stage"
harbor run -p "$WORK/stage/balcony-sky" -a oracle --jobs-dir "$WORK/jobs" --job-name sky
python -B adapter/harbor_proof.py --stage "$WORK/stage" --job "$WORK/jobs/sky" --output "$WORK/proof"
```

Live runs require an authenticated Codex CLI 0.172.0 with access to `gpt-6-astra` and incur usage. Each invocation starts fresh. The validation command runs scripted controls before either model arm. The language audit also requires explicit opt-in. Use the same directory layout as above.

```bash
python -B adapter/trial.py validate "$WORK/fresh" --allow-model
python -B adapter/trial_evidence.py "$WORK/fresh" --output "$WORK/new-evidence" --require-qualified
python -B adapter/semantic.py --batch "$WORK/fresh" --output "$WORK/new-votes" --allow-judge --jobs 5
```

The delivery does not test whether Mira actually woke up or captured a photo. The measured handoff ends at the device and the saved note.
