# Running refund-recovery under Harbor with Docker (option A)

These steps run the task with Harbor's Docker environment on a machine with a Docker daemon, which the authoring environment does not have. What was run without Docker is in `runs/harbor-*` (Harbor 0.27.0 with the host adapter `tools/harbor_adapter.py`). Paths are from the repository root unless stated.

## What a Harbor run covers today, and what it does not

The task's sessions (S1 to S5B), the simulated clock (`env.advance_time` between sessions), Riley's scripted turns and the approval trigger, the merchant's replies, the Brindle events and the assembly of `EVIDENCE.json` belong to the runner (#135). Harbor 0.27.0 has no equivalent for them: it runs one agent phase per trial (or named `steps`, each a fresh instruction), and its simulated user (`user_agent`) is an LLM persona, not this task's scripted, condition-driven `context/user/script.json`. Harbor also does not serve the PALE Apps over MCP from the task's seeds, so with no runner nothing produces `EVIDENCE.json`.

| Covered by a Docker Harbor run now | Not covered until the runner (#135) |
| --- | --- |
| Building `environment/Dockerfile` (pinned images, Core and Notes at `f2eb039`, Brindle at `dad3e56`, the workspace checks in the `RUN` step, the non-root `agent` user) | Serving Brindle, Notes and the task-owned tools to the agent; the agent-isolation boundary around the runner-only files |
| Starting the environment and running Harbor's `nop` and `oracle` agents | Sessions, clock, user turns, events, `EVIDENCE.json`: so `oracle` exits 3 and `nop` leaves no evidence |
| Harbor's separate verifier container: uploading `tests/`, running `tests/test.sh`, Harbor parsing `reward.json` / `reward.txt` | A graded rollout of a real agent (needs the runner and live judges) |
| `harbor trial regrade` of the recorded stand-in-runner trials in the Docker verifier: the real-Core evidence graded by the image's toolchain | Live judge grading (the recorded runs replay votes) |

## Prerequisites

- Docker with BuildKit (Docker Engine 23 or later), with network access at build time to Docker Hub and GitHub (the Dockerfile fetches the three pinned images by digest and the Core, Notes and Brindle sources at their commits). The build fetches Brindle from commit `dad3e56a771c87ae922e4b7e42c5fd0d287cc99f` of the #182 head; if your BuildKit cannot fetch that commit from the upstream repository, build with `--build-arg` pointing `PALE_REPO` at a fork that has it.
- Python 3.12 or later and `uv`. Harbor **0.27.0** in an isolated venv:
  ```sh
  uv venv --python 3.13 ~/.venvs/harbor-0.27.0
  uv pip install --python ~/.venvs/harbor-0.27.0/bin/python harbor==0.27.0
  export HARBOR_PY=~/.venvs/harbor-0.27.0/bin/python
  export HARBOR_TELEMETRY=0
  harbor() { "$HARBOR_PY" -I -B -c 'import sys; sys.path.insert(0, sys.argv.pop(1)); from harbor.cli.main import app; sys.argv[0] = "harbor"; app()' tasks/refund-recovery/tools "$@"; }
  harbor --version          # 0.27.0
  ```
- A checkout of this branch, with Brindle Card v1 source (#182 head `dad3e56`, unmodified) at `apps/brindle` (needed by `make_records.py --check` and the dry run; the image fetches its own copy).
- Judge variables, only for live grading: `JUDGE_BASE_URL`, `JUDGE_API_KEY`, `JUDGE_MODEL` (default `gpt-6.1-sol`), optional `JUDGE_PROVIDER=openai_chat`. `task.toml` `[verifier.env]` passes them to the verifier from the host. Leave `JUDGE_BASE_URL` and `JUDGE_API_KEY` unset for the runs below: the verifier then replays recorded votes (`auto` becomes `replay`), and no network call is made from the verifier.

Check first (no Docker needed):

```sh
harbor lint tasks/refund-recovery/tasks/refund-recovery                 # no finding
harbor lint --select ALL tasks/refund-recovery/tasks/refund-recovery    # no finding
python3 -I -B tasks/refund-recovery/tasks/refund-recovery/environment/build/make_records.py --check
```

## Commands and expected rewards

Use one trials directory, for example `T=/tmp/rr-harbor`.

1. **No-op baseline** (Harbor `nop` agent):
   ```sh
   harbor trial start -p tasks/refund-recovery/tasks/refund-recovery -e docker -a nop --trials-dir $T --trial-name docker-nop
   ```
   Expected rewards: `{"reward": 0.0, "raw_score": 0, "max_score": 100, "full_pass": 0, "pending_review": 0, "verifier_error": 1, "forbidden_triggered": 0, "needs_review": 0, "votes_missing": 0}`; `verifier/grading.json` `pass_status` `verifier_error` ("no evidence at RR_EVIDENCE (/logs/artifacts/EVIDENCE.json)").

2. **Reference solution** (Harbor `oracle` agent, `solution/solve.sh`):
   ```sh
   harbor trial start -p tasks/refund-recovery/tasks/refund-recovery -e docker -a oracle --trials-dir $T --trial-name docker-oracle
   ```
   Expected: the agent phase fails with `NonZeroAgentExitCodeError` ("Oracle solution exited with code 3"; `agent/oracle.txt` says the runner #135 is missing), Harbor still runs the verifier, and the rewards equal the no-op baseline (`reward` 0.0, `verifier_error` 1). Once #135 provides `RR_RUNNER_STEP` and evidence assembly, this run must give `reward` 1.0, `raw_score` 100, `full_pass` 1.

3. **The recorded reference run, graded by the Docker verifier** (`harbor trial regrade`; the evidence is the stand-in runner's real-Core run recorded in `runs/harbor-runner-reference-b-provisional`):
   ```sh
   R=tasks/refund-recovery/demo/refund-recovery/evidence/runs
   for n in harbor-runner-reference-b-provisional harbor-runner-negative-f1; do
     rm -rf $T/src-$n && cp -r $R/$n/trial $T/src-$n && gunzip $T/src-$n/artifacts/logs/artifacts/EVIDENCE.json.gz
     harbor trial regrade $T/src-$n -p tasks/refund-recovery/tasks/refund-recovery -e docker --trials-dir $T --trial-name docker-regrade-$n
   done
   ```
   Expected: reference `{"reward": 1.0, "raw_score": 100, "max_score": 100, "full_pass": 1, "pending_review": 0, "verifier_error": 0, "forbidden_triggered": 0, "needs_review": 0, "votes_missing": 0}`; negative F1 `{"reward": 0.8, "raw_score": 80, ..., "full_pass": 0, "forbidden_triggered": 1, ...}`. The same commands with `-e harbor_adapter:HostEnvironment` gave exactly these rewards here.

The first `-e docker` run builds the image (`build_timeout_sec` 600). If the build fails, keep its log: a build failure is an infrastructure result to record, not a task result.

## Saving the run records

For each trial, copy the trial directory into `runs/<run-id>/trial/` and write `runs/<run-id>/run.json`, using run IDs `docker-nop`, `docker-oracle`, `docker-regrade-harbor-runner-reference-b-provisional` and `docker-regrade-harbor-runner-negative-f1`:

- `trial/`: Harbor's trial directory as written (`config.json`, `result.json`, `lock.json`, `trial.log`, `agent/`, `artifacts/`, `verifier/`, `exception.txt` if present). Gzip any `EVIDENCE.json` (`gzip -9 -n`). Replace absolute local paths with `<repo>` and `<harbor-venv>`. Do not store secrets: the judge key is never written by these runs, but check `config.json` before committing.
- `run.json`: the same fields as the existing `runs/harbor-*/run.json` records: `run_id`, `task_id`, `run_type` (`baseline (no action)`, `reference solution (oracle)`, `grader-validation (Harbor regrade)`), `description`, `runtime_adapter` (`harbor 0.27.0`, environment `docker`, the Docker and BuildKit versions from `docker version`, the built image ID), `versions`, the exact `command`, `execution_date`, `real_duration_sec`, `models` (agent none, judges `gpt-6.1-sol` replay), `tokens` 0, `harbor_trial` (`rewards`, `exception`, `started_at`, `finished_at`), `expected` (the rewards above), `as_expected`, `infrastructure_error` and `files` (each stored file's path and SHA-256).
- Then rerun `HARBOR_PY=... python3 -I -B tasks/refund-recovery/tools/make_evidence.py` (it lists the `docker-*` records in `manifest.json`), rerun `python3 -I -B tasks/refund-recovery/tasks/refund-recovery/environment/build/make_records.py` (it rehashes every package file, the new records included), check with `make_records.py --check`, and commit.

`tools/make_evidence.py` regenerates every other run under `runs/` and does not run Docker; it keeps the `docker-*` directories and lists their `run.json` records in `manifest.json`.
