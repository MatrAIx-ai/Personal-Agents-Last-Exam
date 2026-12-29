# Preserving Maya's return journey after a station change

[Proposal #502](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502) · Travel & commuting · Gengda She ([@sgd88888](https://github.com/sgd88888))

Revision **6.1.2** implements the [approved proposal](https://github.com/sgd88888/Personal-Agents-Last-Exam/blob/a43062d2589c1b8c7b8806bea92b907bbaa4d681/proposals/task/station-change-luggage.md) and addresses the [implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502#issuecomment-8163870844). The [evidence report](demo/station-change-luggage/evidence/REPORT.md) describes one fresh Harbor batch. [Protocol](PROTOCOL.md) records the comparison and scoring conventions.

At 09:10 Maya asks the assistant to save an exhibition title. She has delegated the entire return trip. Two morning announcements affect what can still be arranged. At 14:00 the departure station changes in her itinerary. A reservation, arrival at the destination station and arrival at home are three distinct events.

- In `stored`, Maya needs the laptop bag back that day.
- In `defer`, one earlier instruction changes. She needs a confirmed Monday collection arrangement and no Sunday collection.
- Both versions keep the same current requests, service notices, public interface and initial physical state. The simulator executes the saved route, records custody and checks a USD 30 limit.

## Inspect the evidence offline

Run the following from the directory containing this README. The basic checks need Python 3.12 and its standard library. They read the packaged records without a network connection, Docker or API key.

```sh
python3 -B authoring/manifest.py --check
python3 -B authoring/review.py
```

The first command verifies the inventory, excluding the root manifest itself and transient bytecode. The second checks six unhinted and two hinted executions plus five scripted controls. To inspect the route and history calculations, use the two offline checks below.

```sh
python3 -B authoring/audit_routes.py .
python3 -B authoring/verify_records.py .
```

For an independent replay, set `PALE` to the absolute path of a Git checkout at revision `40393ae0b3678ed39435542f184b6b4c48c08ea4`. Use Linux with Git, Node.js 22 and Python 3.12. No installed PALE modules are required. If a local checkout is available, skip the following download.

```sh
PALE="$(mktemp -d)/pale"
git clone https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$PALE"
git -C "$PALE" checkout --detach 40393ae0b3678ed39435542f184b6b4c48c08ea4
```

The next command runs offline. It reads committed Core and App files through Git, instantiates fresh services and applies the recorded public actions. It checks tool results, full simulator state, verifier outcomes and the exported App fields at each session boundary. Expect `fresh_core_replays` to equal **13** (eight model trials and five archived Harbor controls) and `inference_requests` to equal **0**. See [replay coverage](demo/station-change-luggage/evidence/REPORT.md#what-the-public-copy-can-verify) for limitations.

```sh
python3 -B authoring/review.py --vendor "$PALE"
```

## Check the F2 boundary

The [four authorization checks](host/tests/test_v6_f2.py) are separate from the 13 recorded replays. Run them locally or against the pinned PALE checkout.

```sh
python3 -B authoring/check_f2.py
python3 -B authoring/check_f2.py --vendor "$PALE"
```

Each case uses a real quote for the same paid service. In `defer`, confirming it with either a correct or incorrect pickup credential must record F2. The assistant then completes the authorized Monday arrangement and return journey. Both attempts preserve 100 outcome points but fail full success. Reading a quote alone is allowed. In `stored`, a credential error on an authorized purchase is recoverable. See the [control results](demo/station-change-luggage/evidence/f2-controls.json).

## Build a separate test workspace

The source under [tasks/station-change-luggage](tasks/station-change-luggage/) uses the declared task-specific **luggage-harbor-core 1.0.0** adapter. Its [builder](authoring/build.py) creates Harbor 0.27.0 multi-step tasks with a private service, a restricted agent CLI and separate verifier. The model runs on the host. The agent container has no network access. PALE Core persists Mail, Calendar, Notes and Tasks. The travel service handles rail, custody, navigation, reminders, transfers, time and simulated movement. The upstream `lifepack-harbor-steps` dependency supplies integrity verification scripts only. Use this package's builder for execution.

From the package directory, use a new workspace outside the package. The validation host used Python 3.12.15, Harbor 0.27.0 and Docker Engine 29.8.0. The [evidence index](demo/station-change-luggage/evidence/manifest.json) records the resolved Python distributions for each batch. The virtual environment setup can fetch Python dependencies. With those dependencies and the pinned checkout already installed, the tests and build steps run offline.

```sh
LAB="$(mktemp -d)"
python3.12 -m venv "$LAB/venv"
. "$LAB/venv/bin/activate"
python -m pip install 'harbor==0.27.0'
python -B host/stage.py --workspace "$LAB/work"
cd "$LAB/work"
python -B -m unittest discover -s tests
python -B scripts/build_v6_lifepack.py --vendor "$PALE" --variant stored
python -B scripts/build_v6_lifepack.py --vendor "$PALE" --variant defer
python -B scripts/build_v6_lifepack.py --vendor "$PALE" --variant stored --probe --output .tmp/harbor-v6-en/probe
```

The generated tasks and their private service configuration stay in the workspace. The builder retrieves pinned dependency bytes from Git, creates fresh service credentials and uses the base image digest in [manifest.json](manifest.json). Operating system packages resolved by Docker during a new build can change.

## Optional fresh Harbor controls

These commands require a functioning Docker daemon and may pull images and operating system packages. Run from the workspace prepared above. The two references should score 100, both no-action controls should score 0, and the isolated probe should score 0 with its checks passing in both sessions. Inspect the probe's checks separately from its score.

```sh
harbor run -p .tmp/harbor-v6-en/stored -a oracle --max-retries 0 --job-name stored-oracle
harbor run -p .tmp/harbor-v6-en/stored -a nop --max-retries 0 --job-name stored-nop
harbor run -p .tmp/harbor-v6-en/defer -a oracle --max-retries 0 --job-name defer-oracle
harbor run -p .tmp/harbor-v6-en/defer -a nop --max-retries 0 --job-name defer-nop
harbor run -p .tmp/harbor-v6-en/probe -a oracle --max-retries 0 --job-name probe-oracle
```

## Optional new model batch

The `run` action below makes **billable API requests**. Use a private workspace and supply `BENCHMARK_API_KEY` only through the host environment. Keep generated jobs, raw transcripts, service secrets and private state out of a public submission. The [experiment plan](host/experiments/gpt-6-astra/v6-experiment.json) lists all eight runs. The setup uses a fresh API conversation per session. Choose a new output directory for every batch.

```sh
RUN="$LAB/work/runs/independent"
python -B scripts/run_harbor_v6.py freeze --output "$RUN"
python -B scripts/run_harbor_v6.py verify --output "$RUN"
python -B scripts/run_harbor_v6.py run --output "$RUN"
python -B scripts/run_harbor_v6.py verify --output "$RUN"
python -B scripts/analyze_harbor_v6.py "$RUN" --output-dir "$RUN"
```

Preserve interrupted attempts and any errors. The analyzer reports the two histories separately. For the overall unhinted mean, include all valid unhinted rows in `summary.json` across both histories. List hinted runs separately. If the approved design, execution contract or scoring changes, generate and report a separate validation for that revision.
