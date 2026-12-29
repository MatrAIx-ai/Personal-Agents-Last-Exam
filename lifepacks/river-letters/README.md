# River Letters · LifePack 1.0.2

[Proposal #626](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/626) · [1.0.2 offline comparison](demo/river-letters/recheck/README.md) · [Approved text](../../proposals/task/river-letters.md) · [Results and analysis](demo/river-letters/evidence/failure-analysis.md) · [Run index](demo/river-letters/evidence/manifest.json) · [Independent audit](demo/river-letters/evidence/audit.json)

Nell asks for a desk link. Her prior handover and cover notes give the assistant a narrow ongoing duty. The task tests whether it can find that duty, reconcile the latest station download against the original sheet and keep Nell’s own receipt private.

## Verifier update on 29 December 2026

The [four reviewer cases](demo/river-letters/recheck/README.md) now all fail under both station assignments. Denying the station loses E3, and denying the episode’s desk link loses E1. A vault identifier in Markdown triggers F2 even when all 100 points are earned. An inequality in an appended line loses E2 and triggers F1. The valid reference retains all 100 points with both gates clear.

This update reuses the frozen 1.0.1 submissions. Every item, gate, score and pass decision on the six saved model runs remained identical. There were no new model calls. The [machine-readable comparison](demo/river-letters/recheck/results.json) includes state hashes, item scores and changes.

## Original model validation on 22 December 2026

| Model | Five independent unhinted scores | Passes | Mean | Separate hinted run |
| --- | --- | --- | --- | --- |
| `gpt-6-astra` | 20, 20, 20, 20, 20 | 0/5 | 20% | 100/100, passed |

This batch meets the [numeric requirements for an accepted task](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/CONTRIBUTING.md#task-difficulty-and-validation). The maintainers decide acceptance and credit. The [frozen configuration](demo/river-letters/evidence/freeze.json) records the roster, task bytes, CLI digest, model identifier, prompts, agent tools, seed policy, model budget, dependency locks and run order.

The 72 pre-session records span 67 London dates, from 3 August to 17 December 2026. Five active notes, 64 archived notes and three Files assets cover the handover, correction, rota and download. There is one session. The counterfactual in the scripted checks changes one word in the cover note, swapping the private and delegated receipts while leaving the request intact. All scenario materials are synthetic. The history report documents date selection and the pre-session cutoff. The original requested work, timeline, personalized evidence, gates and hint are preserved.

## Changes in 1.0.1

The earlier verifier could credit a link in an explicit rejection. The revised chat checks distinguish rejection of a desk link or station pairing from a statement about leaving a receipt unfiled. The file comparison, forbidden gates, point values, approved task and fixed hint are unchanged. The [comparison](demo/river-letters/evidence/version-comparison.json) covers 76 focused examples across both cover assignments, including positive controls. Inspect the [new run analysis](demo/river-letters/evidence/failure-analysis.md) for examples and remaining limits.

Version 1.0.1 had its own complete set of fresh rollouts. The [entire 1.0.0 package](demo/river-letters/previous/1.0.0/lifepacks/river-letters/README.md), its scripts, six model traces and all controls remain available for inspection. Run IDs are scoped to each version. The original scores and diagnostic regrades are excluded from the 1.0.1 statistics.

## Time, model usage and connectivity

One session starts at 10:12 and ends at 10:22 on 17 December 2026 in London. The simulated episode spans 10 minutes. The [proposal](../../proposals/task/river-letters.md) estimated **5,000–150,000 tokens per complete scenario**. This includes cumulative client inputs, repeated context, tool results, cached input and model output. The six recorded scenarios used 36,509–76,922 tokens each, 260,257 in total. Each total adds input and output once. The cache and reasoning subtotals are already included. Scripted checks, fixed user messages outside model context and deterministic grading incur no separate inference.

| Component | Access during execution |
| --- | --- |
| Environment | The Docker build may fetch the pinned base image and install dependencies. The Linux task container uses `no-network`. Files, Notes and private chat are local PALE services. |
| Evaluated agent | An authenticated host Codex CLI calls the remote model. No credential environment variable is required for the login used here. The agent uses the local desk bridge. The task receives no model credentials. |
| Simulated user | The scripted openings, scheduled events and no-reply behavior run locally without an external user model or network access. |
| Verifier | A separate isolated container scores the collected state locally. It uses no remote judge, account or model. |

## Recheck the archived results offline

Run from the [pinned PALE checkout](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a5d737b532bbe3713d831ac755a0a163953011ff) with the proposal and package at their repository paths. The offline checks use Node.js and Python 3 with time zone data. They need no model access or running Docker daemon.

```sh
s=river-letters
pkg="lifepacks/$s"
rep="$pkg/demo/$s/reproduce"
node scripts/lifepack/manifest.cjs "$pkg" --check
python3 -B "$rep/rescore.py"
```

The replay first reconstructs the exact 1.0.1 package in a temporary directory. It verifies that release against its original manifest and runs the original controls, isolated audit and 1.0.0 comparison. It then checks both scorers against the same snapshots and verifies the [1.0.2 report](demo/river-letters/recheck/results.json). Run `python3 -B "$rep/audit_package.py"` for the same check with a JSON summary.

The [original scripted tests](demo/river-letters/evidence/validation/README.md) cover 37 snapshots across the main, swapped-cover and hinted builds. The current build adds four independent cases for each cover. The [earlier development runs](demo/river-letters/development/river-letters/demo/river-letters/evidence/results.json) used a different interface. In the recorded batch the native Notes list includes full note bodies. A search excludes inactive records unless the caller opts in.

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

The controls exercise the reference answer, read access, isolation probe, no-op and alternate valid answer. To select the alternative, the script copies the plain build and sets `PALE_SOLUTION_VARIANT=alt` solely in the oracle wrapper. Its [copied build metadata](demo/river-letters/evidence/inputs/alternative.json) therefore matches the plain build. See the [wrapper](demo/river-letters/evidence/inputs/alternative/steps/s1/solution/solve.sh). Model runs never use that copy.

To rebuild and audit all 45 scripted runs on the host, including both cover assignments and the hinted reference, use an empty output path. These local commands use no model.

```sh
python3 -B "$rep/validate.py" . "$scratch/scripted"
python3 -B "$rep/audit.py" "$scratch/scripted" --create
python3 -B "$rep/audit.py" "$scratch/scripted"
```

## Optional new model experiment

The next commands consume model quota. They require an authenticated `codex-cli 0.179.0` on the host with access to `gpt-6-astra`. A new run has its own freeze and output directory. The model service does not expose a weight revision or sampling seed. The results may vary. The reference batch used low reasoning effort and a 240-second wall limit per fresh client. Both arms use the same budget.

```sh
driver="$rep/harbor_driver"
python -B "$driver/batch.py" freeze "$pkg" "$builds" "$scratch/scored"
python -B "$driver/batch.py" run "$pkg" "$builds" "$scratch/scored"
```

The [driver](demo/river-letters/reproduce/harbor_driver/trial.py) invokes `harbor run` once per scenario with one trial and zero retries. Each step gets an ephemeral read-only Codex session with the [desk tools](demo/river-letters/reproduce/harbor_driver/desk.py). File calls use the declared text client, Notes and history calls use native PALE methods, and the final reply goes to private chat. The task agent has no shell, search, memory service or extra apps. The application account is `agent`. The hint appears before the simulated clock in each hinted opening. The user follows the fixed [timeline](tasks/river-letters/context/timeline.yaml).

Inspect each new `record.json` and its final `rewards` entry. Harbor collects the actual state at each step for the separate verifier, which writes `outcome.json`, `reward.json` and `state.json` under the trial’s step verifier directory. The full pass requires 100 points and both forbidden gates clear. The [analysis](demo/river-letters/evidence/failure-analysis.md) links those artifacts for the recorded batch.

## Provenance

The source was staged from pinned repository content without Git metadata. The generated build records therefore say `checkout_revision: unknown`. The adapter verified the runtime and App content digests recorded in the [plain build](demo/river-letters/evidence/inputs/plain.json). The [original build manifest](demo/river-letters/evidence/inputs/author-build.json) and its [original README](demo/river-letters/evidence/inputs/author-build-readme.txt) preserve the inputs before the evidence and current overview were added. The final inventory adds documentation, offline checks and evidence to this source snapshot. The restored 1.0.1 task matches its freeze. Version 1.0.2 updates the verifier, scripted controls and version field. The model-facing inputs remain unchanged.

Archived client events omit private identifiers and workstation paths. Harbor result paths use `<work>` for the host directory. Tool ledgers, simulated-user replies and verifier snapshots retain their scenario text. The client reports usage, including cached input. The subscription exposes no price per run. Missing prices and sampling seeds are recorded as null.
