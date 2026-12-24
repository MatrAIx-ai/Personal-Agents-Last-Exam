# Two-session host diagnostics

This runner calls the task's public Python tool interface. It creates a fresh
world for each rollout. Only the public opening, tools, responses, instructions
and, in the hinted morning only, the registered hint reach the model. A new
conversation starts at 14:00. The world owns the clock, simulated participants
and persistent records. The verifier reads a trusted snapshot after session two.

The default backend is the local simulator. Pass the same `--core-root PATH`
to freeze, verify and both paid phases for an actual PALE Core checkout with
Notes, Files and Messages enabled. This option requires Node and the declared
checkout (Linux or WSL). Both backends run outside Harbor. Report these
diagnostics separately from Harbor experiments. Offline unit tests use a
synthetic fake transport and never measure model difficulty.

On WSL, use a clean archive of the pin for Core. Windows checkout line
ending conversion can invalidate the byte hashes of example assets. With
`PALE_GIT` set to the local PALE Git repository, create an isolated root.

```sh
CORE_ROOT=$(mktemp -d)
git -C "$PALE_GIT" archive 40393ae0b3678ed39435542f184b6b4c48c08ea4 \
  apps.registry.json runtime apps examples/apps examples/registry.json scripts/lifepack LICENSE package.json \
  | tar -x -C "$CORE_ROOT"
```

Use `--core-root "$CORE_ROOT"` with the same Node version for all phases
and the audit. Retain the pin for reproduction. Runtime hashes include
the example mail and calendar assets required to load the Core registry.

## Offline

Run from the package directory with Python 3.11+ and a fresh output path.
The batch may be outside the package or under
`demo/duet-practice/evidence/runs/`. The following example uses the local
simulator. For Core, include the checkout flag from the beginning.

```sh
python -B host/test_run_batch.py
python -B host/run_batch.py freeze --output ../duet-first
python -B host/run_batch.py verify --output ../duet-first
```

Freeze snapshots the host, adapter and task source, including context, tool
definitions, rubric and hint. It excludes evidence, hidden files and caches.
The freeze records the fixed run plan, Python version, backend and Core hashes
when applicable. Use the same Python and frozen files for the entire batch.
Keep the output out of the model's workspace.

## Metered execution

Only run these commands when model testing is authorized. Export the API key
through the host's `BENCHMARK_API_KEY` or `OPENAI_API_KEY` environment variable.
The runner never loads a dotenv file. It uses the fixed OpenAI Responses URL
and removes both key variables before starting any task subprocess.

```sh
python -B host/run_batch.py diagnostic --output ../duet-first --live
python -B host/run_batch.py summary --output ../duet-first
python -B host/run_batch.py continue --output ../duet-first --live
python -B host/run_batch.py audit --output ../duet-first
```

The fixed plan uses `gpt-6-astra` at high reasoning effort, at most 40 API
requests per session, 8,192 maximum output tokens per response, a 300-second
request timeout and no automatic retries. Sampling uses provider defaults.
The controller records each provider response ID, checks the returned model,
reasoning effort, token arithmetic and status, and rejects duplicate IDs.
An output or request limit closes the current session with the resulting
state. A transport, configuration or verification fault stops the batch
and leaves its failed attempt on disk.

| Phase | History | Hints | Count |
| --- | --- | --- | ---: |
| Diagnostic | main | None | 1 |
| Diagnostic | main | Morning only | 1 |
| Continue | main | None | 4 |
| Continue | alternate | None | 1 |
| Continue | alternate | Morning only | 1 |

Start with `diagnostic`. Keep both observations even when the plan stops.
Run `continue` only if the main unhinted trial failed with a score below
50 and the hinted trial earned 100 with all gates passed. This rule is
specific to the local pilot. Both phases use the same recital scenario.
Changing the history changes which part Lena wants to practice. The two
current requests remain the same. The unhinted mean covers all six valid
unhinted attempts in the completed batch. The five unhinted main repeats
and one unhinted alternate observation are also reported separately.

The local numeric flags require a complete eight-trial plan, zero unhinted
full passes, an unhinted mean strictly below 50 or 30, and both hinted
trials at 100 with all gates passed. Any other valid submitted attempts
for the same task and model would also need to enter a combined analysis.
Local results cannot establish official acceptance.

Every run directory retains attempt times, full public requests and provider
responses, returned usage, tool arguments/results, simulated times, wall
durations, trusted snapshots and grades. The two diagnostic traces are
hashed before continuation. The completed batch also hashes all eight
trial directories. The offline `audit` verifies the attempt inventory,
the diagnostic digests and the aggregate from the itemized reports. It replays the recorded
responses in temporary worlds and compares requests, observations, simulated
times, snapshots and grades. The snapshot comparison ignores only Core
audit entries' real `received_at` and `wall_time` values, which differ on
re-execution. It makes no inference requests and also runs
before paid continuation. Never silently retry, replace, delete or
reclassify an attempt. On interruption preserve even an incomplete directory.
For review, document the billing record or rate assumptions and execution
date separately from the simulated timeline. Inspect each attempt's first
consequential decision and document any infrastructure fault before drawing
conclusions. Do not publish credentials or move private evidence into the
actor's workspace.
