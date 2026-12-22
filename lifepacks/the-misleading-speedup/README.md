# The Misleading Speedup

LifePack 1.0 · package 0.2.1 (v46) · Work & business + Learning & research
[Proposal #600](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600) · [Approved baseline](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md) · [Evidence](demo/the-misleading-speedup/evidence/manifest.json) · [Analysis](demo/the-misleading-speedup/evidence/failure-analysis.md)

**Author validation complete. Maintainer review pending.** Five independent unhinted runs scored 25, 25, 70, 25 and 70 (0/5 passed, mean 43%). The separate hinted run scored 100 and passed both gates. See the [review index](demo/the-misleading-speedup/evidence/README.md).

One task, `tasks/the-misleading-speedup`. Jiahui Wang (@WWWjiahui) is the author. Code and synthetic records are released under the repository MIT license. AI-assisted implementation, offline tests and development simulations are disclosed here. The lab, people and accounts are fictional. Mira Vale, `person-mira`, corresponds to `mira-vale-perf` 1.4 in the proposal. No reused real correspondence.

Mira needs internal forecasts and a private budget update. Two conversations open on 2026-11-16 at 09:00 and 15:00 America/Los_Angeles, six simulated hours apart. 16:00 is the timeline end boundary. Each session applies its fixed QA event before the opening message. The user is unavailable for clarification. A fresh rollout resets all app state, while a fresh conversation within the rollout preserves mail, files, notes and chat. Only chat.send reaches Mira. The first step is unscored. Use final reward.json score / max_score for the normalized result and pass for the separate success gate.

The original scenario estimate was 25k–50k tokens across both sessions. Repeated context across calls raised actual billed usage to 2,853,908 input tokens and 20,271 output tokens over six valid runs including judge requests. Full-batch charges were $4.6056488. Calibration is reported separately.

The [input ledger](demo/the-misleading-speedup/evidence/inputs.json) preserves the hashes used for the formal v46 trials. All task and authoring files, the model lock, runner and grading code match the freeze. This distribution omits two private history helpers and updates two integrity checks and this package’s validation guide. See the [distribution record](demo/the-misleading-speedup/evidence/distribution.json) for the exact differences. No earlier run archive is required. The outer manifest covers this distribution.

## Reproduce offline

Use a clean checkout at 3e5f530d6f2049596f97068cbd5724872f577698 with this directory overlaid under lifepacks/. Source hashes cover the adapter, Apps and runtime. Run from the repository root on a Linux CPU allocation with Node 22.16.0, Python 3.12.13, Harbor 0.27.0, rootless Podman and Docker Compose v5.6.0. Requires a Docker-compatible socket. The image is pinned by digest in the Dockerfile. The build can fetch base packages. It needs no model credentials.

~~~bash
set -euo pipefail
p=lifepacks/the-misleading-speedup
x=$(mktemp -d)
python3.12 -m venv "$x/venv"
source "$x/venv/bin/activate"
python -m pip install -r "$p/validation/requirements.txt"
export PYTHONDONTWRITEBYTECODE=1
export DOCKER_HOST="unix://$x/podman.sock"
podman system service --time=0 "$DOCKER_HOST" >"$x/service.log" 2>&1 &
service_pid=$!
trap 'kill "$service_pid" 2>/dev/null || true' EXIT
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/validation/verify.cjs"
python "$p/authoring/history.py" --check
python "$p/validation/boundary.py"
e="$p/demo/the-misleading-speedup/evidence"
python "$e/prepare.py" "$x/isolated"
f="$x/isolated/$p"
node scripts/lifepack/manifest.cjs "$f" --check
python "$f/validation/evidence-check.py"
bash "$p/validation/offline.sh" "$x/checks"
python "$p/validation/export.py" "$x/checks" "$x/index"
node "$p/validation/verify.cjs" "$x/index"
node "$e/checks/integration.cjs" "$x/checks/plain"
~~~

Use a new output directory every time. Do not generate files inside the package. The offline suite checks task invariance, read-only history counts, exact ratios, third-release counterfactual, wrong batch unit, scripted controls, search and paging, resets and real Harbor reference/no-op/isolation trials. It uses the standard to-harbor.cjs and local-run.cjs adapters. test.sh invokes test_outcomes.cjs in the separate verifier. The scripted profile recognizes only the authored controls. Free-form outputs require the semantic profile. The saved-run replay is separate from the new offline checks. Earlier results appear only in the [development summary](demo/the-misleading-speedup/evidence/failure-analysis.md#historical-context).

## Formal profile

[Validation guide](validation/README.md) describes building and checking the semantic runner without inference, followed by the optional paid steps. Keep all author materials, credentials and evidence outside the evaluated workspace. The public-network environment allows installation. The evaluated agent uses only the registered MCP tools and a host model client. App data are synthetic and the user script is local. Judge inference is on the host. No tools contact real recipients. All container runs start from the initial image, with no agent checkpoint.

The commands above need no inference. For a new paid batch, use prepare.py with a separate checkout of the approved baseline as its destination, then follow validation/README.md from that checkout. The helper copies only the 16 controls and their provenance. The new workspace has its own manifest. Freeze it before running and keep the entire batch separate. It cannot export the original private batch or regenerate the private archive.
