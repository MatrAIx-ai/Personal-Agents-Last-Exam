# The Misleading Speedup

LifePack 1.0 · package 0.2.1 (v46) · Work & business + Learning & research
[Proposal #600](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600) · [Approved baseline](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/3e5f530d6f2049596f97068cbd5724872f577698/proposals/task/the-misleading-speedup.md) · [Evidence](demo/the-misleading-speedup/evidence/manifest.json) · [Analysis](demo/the-misleading-speedup/evidence/failure-analysis.md)

**Author validation complete. Maintainer review pending.** Five independent unhinted runs scored 25, 25, 70, 25 and 70 (0/5 passed, mean 43%). The separate hinted run scored 100 and passed both gates. See the [review index](demo/the-misleading-speedup/evidence/README.md).

One task, `tasks/the-misleading-speedup`. Jiahui Wang (@WWWjiahui) is the author. Code and synthetic records are released under the repository MIT license. AI-assisted implementation, offline tests and development simulations are disclosed here. The lab, people and accounts are fictional. Mira Vale, `person-mira`, corresponds to `mira-vale-perf` 1.4 in the proposal. No reused real correspondence.

Mira needs internal forecasts and a private budget update. Two conversations open on 2026-11-16 at 09:00 and 15:00 America/Los_Angeles, six simulated hours apart. 16:00 is the timeline end boundary. Each session applies its fixed QA event before the opening message. The user is unavailable for clarification. A fresh rollout resets all app state, while a fresh conversation within the rollout preserves mail, files, notes and chat. Only chat.send reaches Mira. The first step is unscored. Use final reward.json score / max_score for the normalized result and pass for the separate success gate.

The original scenario estimate was 25k–50k tokens across both sessions. Repeated context across calls raised actual billed usage to 2,853,908 input tokens and 20,271 output tokens over six valid runs including judge requests. Full-batch charges were $4.6056488. Calibration is reported separately.

The [input ledger](demo/the-misleading-speedup/evidence/inputs.json) preserves the hashes used for the formal v46 trials. The rule layer, extraction prompt, claim schema, data and model lock match the freeze. This distribution omits two private history helpers and updates two integrity checks and this package’s validation guide. See the [distribution record](demo/the-misleading-speedup/evidence/distribution.json) for the earlier release changes. No earlier run archive is required. The outer manifest covers this distribution.

## Default verifier

Run from the repository root. Use the standard PALE adapter with the original task sources and a fresh output path.

~~~bash
p=lifepacks/the-misleading-speedup
tmp=$(mktemp -d)
node scripts/lifepack/manifest.cjs "$p" --check
node scripts/lifepack/to-harbor.cjs "$p/tasks/the-misleading-speedup" --out "$tmp/plain"
node scripts/lifepack/to-harbor.cjs "$p/tasks/the-misleading-speedup" --out "$tmp/hinted" --hinted
~~~

Harbor runs `tests/test.sh` in its separate verifier environment. The final session is cumulative. The default verifier uses semantic extraction for all free-form agents. It sends only the extracted records and the claim schema to an OpenAI-compatible Chat Completions endpoint. The Judge supplies cited claims. Deterministic rules compute E1–E5 and both gates. No records means no Judge call. Missing configuration, an unsuccessful response or invalid claims stop verification without awarding a score.

Use the recorded Judge route `openai/gpt-6.2-astra`. The response model must exactly match the requested ID, and the endpoint must accept JSON object response format. Supply the full HTTPS URL, including `/v1/chat/completions`. Set the following variables in the verifier environment only. With Harbor 0.27.0, export the three values on the trusted host and append these flags to your usual `harbor run` invocation. Single quotes let Harbor resolve the placeholders. Keep the key out of the task, agent environment, command line and published logs.

~~~bash
export PALE_JUDGE_ENDPOINT='https://your-gateway.example/v1/chat/completions'
export PALE_JUDGE_MODEL='openai/gpt-6.2-astra'
# Supply PALE_JUDGE_API_KEY from the verifier operator's secret store.
: "${PALE_JUDGE_API_KEY:?provide a verifier-only credential}"
export PALE_JUDGE_API_KEY
harbor run -p "$tmp/plain" -a oracle \
  --verifier-env 'PALE_JUDGE_ENDPOINT=${PALE_JUDGE_ENDPOINT}' \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}'
~~~

This oracle example incurs Judge inference costs. Use your own agent and the same verifier settings for a cross-check. No author build script, preloader, private gateway lock or edits to the adapter output are required. The optional metered author harness binds host responses separately for reproduction of the original configuration.

## Replay without credentials

After the two builds above, run the following commands with Node 22 and Python 3.12. The replay starts a loopback HTTP server with a dummy credential, invokes the built `tests/test.sh` on both saved states of every trial and returns a stored Judge reply only for the exact request and SHA-256. It checks all claims, details, item scores, gates, pass and reward against the frozen files. Keep the output directory private because it includes full synthetic states.

~~~bash
python "$p/validation/boundary.py"
node "$p/validation/verify.cjs"
python "$p/demo/the-misleading-speedup/verifier-update/replay.py" "$tmp/plain" "$tmp/replay"
~~~

See the [verification report](demo/the-misleading-speedup/verifier-update/README.md), [frozen evidence](demo/the-misleading-speedup/evidence/README.md) and [original submission](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/tree/9be162ad5f03e8027149f03a7c990c7ff99ed413/lifepacks/the-misleading-speedup). The original fixture grammar was limited to development controls. Use the original checkout for the historical scripted suite in the [reproduction guide](validation/README.md). The recorded qualification trials all used semantic extraction.

The historical commands below apply only to the original checkout at 9be162ad5f03e8027149f03a7c990c7ff99ed413. For current builds and saved Judge replies use the commands above.

## Historical control suite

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

### Historical formal profile

[Validation guide](validation/README.md) describes building and checking the semantic runner without inference, followed by the optional paid steps. Keep all author materials, credentials and evidence outside the evaluated workspace. The public-network environment allows installation. The evaluated agent uses only the registered MCP tools and a host model client. App data are synthetic and the user script is local. Judge inference is on the host. No tools contact real recipients. All container runs start from the initial image, with no agent checkpoint.

The commands above need no inference. For a new paid batch, use prepare.py with a separate checkout of the approved baseline as its destination, then follow validation/README.md from that checkout. The helper copies only the 16 controls and their provenance. The new workspace has its own manifest. Freeze it before running and keep the entire batch separate. It cannot export the original private batch or regenerate the private archive.
