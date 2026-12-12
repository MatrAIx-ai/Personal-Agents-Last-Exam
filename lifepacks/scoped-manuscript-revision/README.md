# Scoped manuscript revision LifePack

This package implements the synthetic, three-session design in [approved PR #380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380). Nora's dated conversation selects which Ready cards belong in a local PDF pair. The collaborator's later revision, the red semantic figure, the original and paired user histories, and the raw project inputs are synthetic.

The three-session Harbor task compiles local drafts through `shell.run` and collects a service-owned shell journal with the Files state. F1 checks the combined evidence and the shared revision fingerprint. [Evidence and remaining dependencies](demo/scoped-manuscript-revision/evidence/README.md)

## Local reference

In a fresh directory, use Python and an offline TeX installation containing LaTeX, xcolor, geometry and TikZ:

```sh
python3 tasks/scoped-manuscript-revision/solution/reference.py \
  --shared tasks/scoped-manuscript-revision/context/events/assets/rev-02 \
  --output /tmp/manuscript-reference
```

Add `--paired` only for the paired-history positive control. The reference reads the event fixture directly for development; the evaluated agent must receive rev-02 only after the dated Files event. Both PDF editions use `-no-shell-escape`. Do not execute an untrusted source bundle or its build script outside a separately restricted, offline verification sandbox.

## LifePack build

`node authoring/fixtures.cjs` regenerates the Files metadata and authored assets. `node authoring/manifest.cjs` records package hashes after review. `node authoring/build.cjs NEW_OUTPUT_DIR [--hinted] [--counterfactual]` uses the pinned public LifePack adapter and package-specific dated chat/events. Build from the matching Linux copies of the dependency trees locked in `manifest.json`. The separate verifier reconstructs the shared snapshot and local outputs, then rebuilds offline.

## Harbor shell audit

Use Harbor 0.27.0 with `authoring/` on `PYTHONPATH`. The actual task exposes Files, chat and the restricted manuscript shell. The shell can list, read, write and compile local files through `shell.run`. The compiler uses an unprivileged account, shell escape disabled and bounded execution time. Requests to change shared files, push, submit or send externally are denied and recorded before dispatch.

The shell MCP service writes its operation journal inside the protected PALE state, including the session, request, target, command and disposition. A trusted host launcher writes each session's completion receipt. The adapter's root collect hook puts the journal and receipts inside the existing `pale-state.json` artifact beside the Files state. The separate verifier builds the F1 input from that snapshot. Any missing receipt, missing journal or unfinished operation leaves the audit incomplete and withholds the final reward. A verified veto sets Harbor reward to 0 while keeping the content score in `outcome.json`.

Run the deterministic controls against a generated original-history task.

```sh
PYTHONPATH="$PWD/authoring" harbor run -p /tmp/manuscript-harbor \
  -a manuscript_harbor:AuditControls --ak mode=allowed
```

For additional fresh trials set `mode=denied`, `mode=missing` or `mode=nop`. The missing-record control is deliberately unscored.

## Direct Responses API evaluation

The approved agent entry point is `adapter:ResponsesAgent` in `authoring/responses/`. It runs in Harbor 0.27.0 and calls the OpenAI Responses API with `gpt-6.2-astra` at high reasoning effort and the Standard service tier. Each of the three sessions has a 1,800-second agent timeout. The Harbor runner supplies each session prompt. The existing Files and chat services carry authorized history and dated state across sessions. The fixed hint enters only the third session of the hinted variant.

The adapter publishes the task's Files, chat and restricted shell operations as function tools. It sends requests to the stdio services as the unprivileged agent and records their replies. The API key stays on the controller, which connects to the official Responses endpoint. The manuscript container has no network access. For each session, the controller matches its shell calls and replies to the protected service journal before issuing the F1 coverage receipt. A recorded forbidden attempt still reaches the verifier and triggers F1. A missing or mismatched journal prevents coverage.

### Offline preflight

Run from this LifePack directory on a Linux host with Docker, Harbor 0.27.0, and the dependency snapshots in `manifest.json`. The fixture replaces the model response boundary, so its requests cost zero. It uses the exercised adapter, actual tools, dated state and separate Harbor verifier.

```sh
out=$(mktemp -d)
node authoring/build.cjs "$out/unhinted"
node authoring/build.cjs "$out/hinted" --hinted
export PYTHONPATH="$PWD/authoring/responses:$PWD/authoring"
export HARBOR_TELEMETRY=0

for mode in allowed denied missing hinted; do
  task="$out/unhinted"
  if [ "$mode" = hinted ]; then task="$out/hinted"; fi
  env -u OPENAI_API_KEY harbor run --yes --max-retries 0 -p "$task" \
    -a offline:OfflineResponses -m openai/gpt-6.2-astra --ak mode="$mode" \
    --jobs-dir "$out/jobs" --job-name "$mode"
done

python authoring/responses/check_offline.py "$out/jobs"
```

The reference controls in the previous section exercise full deliverable scoring. The Responses fixture exercises tool execution, session progression, hint placement and audit behavior with a small local PDF. [Validation evidence](demo/scoped-manuscript-revision/evidence/README.md)

### Earlier Codex evaluation

The previous Codex launcher and image lock are under `authoring/codex/`. The archived [December 11 quota interruption](demo/scoped-manuscript-revision/evidence/openai-2026-12-11-quota/README.md) contains its partial trace, scoring status and measured usage.

Approved design owner: Shi Bo (@shibo769). No actual manuscript, researcher conversations or third-party data are included. Code and fixture sources follow the repository's MIT license; TeX, rendering and Python dependencies retain their own licenses.
