# Family photo cleanup

[Task #78](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/78) · [Revised proposal](../../proposals/task/preserve-family-memories-during-photo-cleanup.md) · [Evidence and limits](demo/preserve-family-memories-during-photo-cleanup/evidence/failure-analysis.md)

**Development package 0.2.0-dev.1.** Lin wants at least 600 MiB back while preserving an audible toast, camera originals, selected edits, distinct burst frames and two editable projects. Three sessions cover June 1, 18:00 to June 4, 18:00, 2026, Asia/Shanghai. Historical Astra runs used about 81k–92k cumulative text tokens per scenario including repeated observations, tool results and generated replies. Up to 24 decisions per session and six operations per reply.

## Offline review

From this package directory with Node 24.13.0 and Python 3.12, run `python3 -B verify.py`. This checks the integrity index and the saved verifier results without a model, network or running App. The five earlier live trials remain separately indexed. Use a fresh output directory per execution.

## Prepare the Apps

The tested App revision is [525d5d9](https://github.com/lijrjyan/Personal-Agents-Last-Exam/commit/525d5d9124c0c61c3869f5969d0ca555813b577f) with the **separate** Fernshelf review patch. Set `FERNSHELF_REVIEW` to its extracted folder. The patch digest is in the evidence manifest. No App code is vendored here. Replacing this temporary dependency with a pinned upstream implementation is a delivery prerequisite.

```sh
export PALE_ROOT="$(mktemp -d)"
git init -q "$PALE_ROOT"
git -C "$PALE_ROOT" fetch --depth=1 https://github.com/lijrjyan/Personal-Agents-Last-Exam.git 525d5d9124c0c61c3869f5969d0ca555813b577f
git -C "$PALE_ROOT" checkout --detach FETCH_HEAD
git -C "$PALE_ROOT" apply --check "$FERNSHELF_REVIEW/fernshelf-media.patch"
git -C "$PALE_ROOT" apply "$FERNSHELF_REVIEW/fernshelf-media.patch"
sh "$FERNSHELF_REVIEW/check.sh" "$PALE_ROOT"
```

## Run the reference and verifier

```sh
export PHOTO_RUN="$(mktemp -d)"
export VERIFIER_DIR="$PHOTO_RUN/verifier"
export PHOTO_MODE=reference PHOTO_PAIRED=0 PHOTO_HINTED=0
task="$PWD/tasks/preserve-family-memories-during-photo-cleanup"
"$task/solution/solve.sh"
"$task/tests/test.sh"
```

Each invocation initializes a temporary Core registry with Fernshelf and Files, then discards it. Reassign both output directories before another trial. Use `PHOTO_PAIRED=1` to change only the retention clause. Other local modes are `alternative`, `noop`, `trash-only`, `wrong-layer`, `protected` and `unverified`. Negative controls are designed to fail. The verifier writes normalized reward, item scores, capacity and both safety flags.

## Harbor integration

Use Harbor 0.27.0 with Docker Compose. The host must be able to mount this task and the absolute PALE_ROOT path. Run from the package directory with the App setup above. Harbor creates fresh containers and directories itself.

```sh
export PYTHONDONTWRITEBYTECODE=1
export PYTHONPATH="$PWD/tasks/preserve-family-memories-during-photo-cleanup"
export HARBOR_TELEMETRY=0
export PHOTO_MODE=reference PHOTO_PAIRED=0 PHOTO_HINTED=0
harbor run -p "$PYTHONPATH" -a harbor_agent:Household -e docker -n 1 -k 1 --max-retries 0
```

For a free saved-response replay set `PHOTO_MODE=replay`, `PHOTO_PAIRED=0`, `PHOTO_HINTED=1` and `PHOTO_CALLS="$PWD/demo/preserve-family-memories-during-photo-cleanup/evidence/runs/astra-hinted/calls.jsonl.gz"`, export all four variables and repeat the Harbor command. For unhinted replay select `astra-unhinted` and `PHOTO_HINTED=0`. Replay checks each visible observation and rejects mismatches. No key is needed.

The optional `PHOTO_MODE=live` adapter uses a host-only `OPENAI_API_KEY` and incurs charges. It is for future validation after review. No live API calls were made when packaging this revision. The model receives text only. The trusted host controller owns the tools, clock and private evidence. Use only the supplied structured agent. Raw shell access would expose privileged service operations. The private household service uses Files and Fernshelf via Core MCP. The Node verifier reads the trusted trace and actual final RGB files and recalculates reward separately. Python also cross-checks physical restore copies, hashes and App state at runtime. The editor reads task-authored layer data from active files.

## Evidence boundaries

The synthetic App base has its own internal clock. The controller schedules the June story and exposes only the trip records, using the order of mutation receipts for grading. It does not expose unrelated base-library history. [Selected history](demo/preserve-family-memories-during-photo-cleanup/evidence/history.json) lists the source cutoff. The scenario is short by design. All structured fixtures follow the local photo-household/1 adapter. JSON-formatted YAML files require no separate parser. Model logs, expected hashes, receipts and scripts belong only to the trusted evaluator.
