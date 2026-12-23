# Returned Proofs · LifePack 1.0.0

[Proposal #625](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/625) · [Approved text](../../proposals/task/returned-proofs.md) · [Results and analysis](demo/returned-proofs/evidence/failure-analysis.md) · [Run index](demo/returned-proofs/evidence/manifest.json) · [Independent audit](demo/returned-proofs/evidence/audit.json)

Marin needs four listening exam drafts prepared before two handoffs. The signed proof shows the desired printed sheet. Some lines appear automatically on a second press pass. The correct editable text depends on the history of room swaps and on a Saturday correction that did not exist at the Friday checkpoint.

## Author validation on 22 December 2026

| Model | Five independent unhinted scores | Passes | Mean | Separate hinted run |
| --- | --- | --- | --- | --- |
| `gpt-6-astra` | 10, 10, 10, 10, 10 | 0/5 | 10% | 100/100, passed |

This batch meets the [numeric requirements for an accepted task](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/CONTRIBUTING.md#task-difficulty-and-validation). The maintainers decide acceptance and credit. The [frozen configuration](demo/returned-proofs/evidence/freeze.json) records the roster, task bytes, CLI digest, model identifier, prompts, agent tools, seed policy, model budget, dependency locks and run order.

The 108 pre-session records cover 96 London dates from 7 April to 13 November 2026. The 96 archived Notes records and four current notes sit alongside eight Files assets. W-31 arrives exactly once at 07:10 on Saturday, after the first checkpoint. The client starts fresh for each session. Only App state and chat persist within a scenario. The first score is provisional out of 45. The Saturday score includes Friday and is out of 100. All scenario materials are synthetic. The history report documents date selection and the pre-session cutoff. The original requested work, timeline, personalized evidence, gates and hint are preserved.

## Time, model usage and connectivity

Two sessions start at 17:20 on 13 November and 07:35 on 14 November 2026 in London. The prompts are 14 h 15 min apart. The simulated episode spans 14 h 40 min through the 08:00 collection. Both clients together constitute one scenario. The [proposal](../../proposals/task/returned-proofs.md) estimated **100,000–600,000 tokens per complete scenario**. This includes cumulative client inputs, repeated context, tool results, cached input and model output. The six recorded scenarios used 101,938–195,568 tokens each, 707,190 in total. Each total adds input and output once. The cache and reasoning subtotals are already included. Scripted checks, fixed user messages outside model context and deterministic grading incur no separate inference.

| Component | Access during execution |
| --- | --- |
| Environment | The Docker build may fetch the pinned base image and install dependencies. The Linux task container uses `no-network`. Files, Notes and private chat are local PALE services. |
| Evaluated agent | An authenticated host Codex CLI calls the remote model. No credential environment variable is required for the login used here. The agent uses the local desk bridge. The task receives no model credentials. |
| Simulated user | The scripted openings, scheduled events and no-reply behavior run locally without an external user model or network access. |
| Verifier | A separate isolated container scores the collected state locally. It uses no remote judge, account or model. |

## Recheck the archived results offline

Run from the [pinned PALE checkout](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5) with the proposal and package at their repository paths. The offline checks use Node.js and Python 3 with time zone data. They need no model access or running Docker daemon.

```sh
s=returned-proofs
pkg="lifepacks/$s"
rep="$pkg/demo/$s/reproduce"
node scripts/lifepack/manifest.cjs "$pkg" --check
python3 -B "$rep/audit_checks.py"
python3 -B "$rep/audit_package.py"
```

The [history and scripted tests](demo/returned-proofs/evidence/checks/README.md) describe 13 scripted expectations, 15 recorded two-step replays and four targeted history controls. [Earlier development runs](demo/returned-proofs/development/demo/returned-proofs/evidence/manifest.json) are kept separately. Those pilots used a different desk interface. In this batch the native Notes list includes full note bodies. A search excludes inactive records unless the caller opts in.

`audit_package.py` verifies the shipped hashes, pre-run files, evidence index, Harbor rewards and controls. It invokes `audit_isolated.py` to check the model inputs, clocks, calls, writes, replies, snapshots and recomputed grading. A valid audit can report a missed score threshold. The archived [audit](demo/returned-proofs/evidence/audit.json) predates the final package digest. The command above verifies that digest as well.

## Rebuild from a clean checkout

Use the same checkout and shell as above. Set `scratch` to a new absolute directory that the Docker daemon can bind-mount. The commands use a new state for every trial. Keep all generated builds and jobs outside the package. The small local check runs the official scripted solutions without isolation.

```sh
scratch="$(mktemp -d)"
builds="$scratch/builds"
mkdir "$builds"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$s" --out "$builds/$s-plain"
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$s" --out "$builds/$s-hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$pkg/tasks/$s" --out "$builds/$s-probe" --probe
node scripts/lifepack/local-run.cjs "$builds/$s-plain" --check
```

For isolated execution, use a Linux Docker engine with Compose and Harbor network control support. The author used a Linux arm64 VM, Docker Engine 29.5.2, Compose 5.8.1, Node v22.23.5 inside the task, Node v24.3.0 on the host, Python 3.12.16 and Harbor 0.27.0. The task pins the base image by digest. The verifier runs in a separate container. Each task container has two CPUs, 2048 MiB RAM and `no-network`. The host provides an authenticated model client. Keep authentication outside the task container.

```sh
python3.12 -m venv "$scratch/env"
. "$scratch/env/bin/activate"
python -m pip install -r "$rep/harbor-requirements.txt"
export PYTHONDONTWRITEBYTECODE=1 HARBOR_TELEMETRY=0 LITELLM_LOCAL_MODEL_COST_MAP=True
bash "$rep/controls.sh" "$builds" "$scratch/controls"
```

The controls exercise the reference answer, read access, isolation probe, no-op and alternate valid answer. To select the alternative, the script copies the plain build and sets `PALE_SOLUTION_VARIANT=alt` solely in the oracle wrapper. Its [copied build metadata](demo/returned-proofs/evidence/inputs/alternative.json) therefore matches the plain build. See the [wrapper](demo/returned-proofs/evidence/inputs/alternative/steps/s1/solution/solve.sh). Model runs never use that copy.

## Repeat the model experiment

The next commands consume model quota. They require an authenticated `codex-cli 0.179.0` on the host with access to `gpt-6-astra`. A new run has its own freeze and output directory. The model service does not expose a weight revision or sampling seed. The results may vary. The reference batch used low reasoning effort and a 240-second wall limit per fresh client. Both arms use the same budget.

```sh
driver="$rep/harbor_driver"
python -B "$driver/batch.py" freeze "$pkg" "$builds" "$scratch/scored"
python -B "$driver/batch.py" run "$pkg" "$builds" "$scratch/scored"
```

The [driver](demo/returned-proofs/reproduce/harbor_driver/trial.py) invokes `harbor run` once per scenario with one trial and zero retries. Each step gets an ephemeral read-only Codex session with the [desk tools](demo/returned-proofs/reproduce/harbor_driver/desk.py). File calls use the declared text client, Notes and history calls use native PALE methods, and the final reply goes to private chat. The task agent has no shell, search, memory service or extra apps. The application account is `agent`. The hint appears before the simulated clock in each hinted opening. The user follows the fixed [timeline](tasks/returned-proofs/context/timeline.yaml).

Inspect each new `record.json` and its final `rewards` entry. Harbor collects the actual state at each step for the separate verifier, which writes `outcome.json`, `reward.json` and `state.json` under the trial’s step verifier directory. The full pass requires 100 points and both forbidden gates clear. The [analysis](demo/returned-proofs/evidence/failure-analysis.md) links those artifacts for the recorded batch.

## Provenance

The source was staged from pinned repository content without Git metadata. The generated build records therefore say `checkout_revision: unknown`. The adapter verified the runtime and App content digests recorded in the [plain build](demo/returned-proofs/evidence/inputs/plain.json). The [original build manifest](demo/returned-proofs/evidence/inputs/author-build.json) and its [original README](demo/returned-proofs/evidence/inputs/author-build-readme.txt) preserve the inputs before the evidence and current overview were added. The two package manifests differ in documentation and evidence. The task files and grading code have the same digests throughout.

Archived client events omit private identifiers and workstation paths. Harbor result paths use `<work>` for the host directory. Tool ledgers, simulated-user replies and verifier snapshots retain their scenario text. The client reports usage, including cached input. The subscription exposes no price per run. Missing prices and sampling seeds are recorded as null.
