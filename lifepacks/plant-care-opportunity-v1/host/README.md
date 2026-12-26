# Two-session host

Use an isolated Linux or WSL environment with Python 3.12+, Harbor 0.27.0, Docker for Linux containers and Git. The original experiments used Python 3.12.15. The [package guide](../README.md) covers offline checks and pinned inputs. This directory includes the unchanged original model host. The public evidence can be inspected without keys.

## New paid experiment after design review

Only run this section when a new batch has been authorized. The host uses the OpenAI Responses endpoint. Supply the API key through BENCHMARK_API_KEY in the host's private environment. Do not put it in a shell command, a tracked file or the task container. Use an empty private output directory outside this package. Keep the entire new output private for review and sanitization. Historical calls and the paid run below have separate provenance.

Start in the package root with PALE set to a checkout pinned as described in the package guide. The first block stages both histories and freezes all runtime inputs. It performs no inference.

```bash
set -eu
umask 022
WORK="$(mktemp -d)"
for history in main history_swap; do
  python3 -B authoring/build.py --vendor "$PALE" --variant "$history" --output "$WORK/tasks/$history"
done
python3 -B host/run_batch.py freeze --build-root "$WORK/tasks" --output "$WORK/batch"
python3 -B host/run_batch.py verify --output "$WORK/batch"
LOCK="$(sha256sum "$WORK/batch/freeze.json" | cut -d' ' -f1)"
CACHE="$HOME/.cache/plant-care-opportunity-v1/frozen-tasks"
mkdir -p "$CACHE"
mkdir -m 700 "$CACHE/$LOCK"
```

Use a private working directory and a private per-freeze cache. Files staged inside must remain readable by the unprivileged container user. A restrictive file mask caused an [early setup failure](../demo/plant-care-opportunity/evidence/infrastructure.json). The documented mask keeps ordinary staged files readable. The enclosing directories restrict host access.

The following run command makes **billable model calls**. The explicit unused environment-file path prevents a search for a local file. Keep the host environment unchanged from freeze through audit.

```bash
python3 -B host/run_batch.py run --output "$WORK/batch" --env-file "$WORK/unused"
python3 -B host/run_batch.py verify --output "$WORK/batch"
python3 -B host/audit.py "$WORK/batch" --output "$WORK/batch/batch-audit.json"
python3 -B host/audit_apps.py "$WORK/batch/harbor" --output "$WORK/batch/all-session-app-audit.json"
```

Each attempt starts with a fresh world and two conversational sessions. The agent can call the public plant CLI as an unprivileged actor. The controller injects the exact hint once in the morning of designated sessions. The next session opens after the simulated move. The collector and verifier inspect the protected application snapshots. The actor never mounts the full submission, private host credentials, historical evidence, hint file or reference.

The plan fixes five unhinted main trials, one hinted main, then one unhinted and one hinted history swap. Include **all six valid unhinted trials** when calculating the batch mean. Keep the main subgroup and history condition visible. The original host audit reports the main subgroup separately. A fresh run must preserve every attempted trial, including successful and interrupted ones. The controller uses no automatic retries. If a design change requires a new freeze, record the revised plan and use a new directory.

The original raw audit requires the author's execution-site files and absolute paths. The [portable review](../release/review.py) uses public projections and historical SHA-256 commitments. Its scope is documented in the [report](../demo/plant-care-opportunity/evidence/REPORT.md).

## Fresh scripted controls without inference

The control runner discovers the pinned checkout at `.tmp/vendor/pale-40393ae` under a package ancestor. Use a new private directory, so that discovery and generated files stay outside the submitted tree. Set `PALE` to the absolute path to the pinned checkout. The following example copies only this LifePack and points to the checkout with a symbolic link.

```bash
set -eu
umask 022
TESTROOT="$(mktemp -d)"
mkdir -p "$TESTROOT/.tmp/vendor" "$TESTROOT/lifepacks"
ln -s "$PALE" "$TESTROOT/.tmp/vendor/pale-40393ae"
cp -R . "$TESTROOT/lifepacks/plant-care-opportunity-v1"
(
  cd "$TESTROOT/lifepacks/plant-care-opportunity-v1"
  python3 -B authoring/validate_controls.py --output "$TESTROOT/trials" --evidence "$TESTROOT/results.json"
)
```

This runs ten scripted cases. The manual reference is built separately in the [package guide](../README.md#build-and-run-a-fresh-harbor-reference). Keep the control working tree and native cache private. The public [controls replay](../release/check_controls.py) checks the previously recorded trials without calling Docker.
