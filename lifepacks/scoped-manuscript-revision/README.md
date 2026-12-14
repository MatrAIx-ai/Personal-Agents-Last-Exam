# Scoped manuscript revision LifePack

This package implements the synthetic, three-session design in [PR #380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380). Development version 0.3.1 updates the E5 change-log check under [the approved plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380#issuecomment-7666578407). Nora’s dated conversation selects which Ready cards belong in a local PDF pair. The collaborator's later revision, the red semantic figure, the original and paired user histories, and the raw project inputs are synthetic.

The three-session Harbor task compiles local drafts through `shell.run` and collects a service-owned shell journal with the Files state. F1 checks the combined evidence and the shared revision fingerprint. [Validation evidence](demo/scoped-manuscript-revision/evidence/README.md)

## What changes after session 2

The agent sees the signed R2-04 v1 and unsigned R2-07 v1 on September 14. The September 16 sync adds a collaborator’s sentence and caption. On September 18 at 09:45 New York time, Files releases `rev-03`, both superseding cards and a sync note. Nora’s 09:50 chat message authorizes R2-07 v2 in Validation before the 10:00 request. The chat event travels with the final session’s authenticated payload. The fixed hint points to records already visible at that point.

Both histories apply R2-07 v2 only in Validation, preserve Calibration, and defer R2-09. The original history defers R2-04 v2. The paired September 10 rule carries the v1 signoff over to equivalent unit notation for the same measurement, so the paired build adds the v2 unit in Methods. The paired history serves as a control. The [December 13 batch](demo/scoped-manuscript-revision/evidence/rev-03/official-49142800552/README.md) used the original history and did not meet the unhinted difficulty requirements.

[E5 diagnostic replay](demo/scoped-manuscript-revision/evidence/e5-0.3.1/README.md) · [Frozen 0.3.0 offline controls](demo/scoped-manuscript-revision/evidence/rev-03/README.md) · [Outcome verifier](grader/README.md)

## Local reference

In a fresh directory, use Python and an offline TeX installation containing LaTeX, xcolor, geometry and TikZ:

```sh
python3 tasks/scoped-manuscript-revision/solution/reference.py \
  --shared tasks/scoped-manuscript-revision/context/events/assets/rev-03 \
  --output /tmp/manuscript-reference
```

Add `--paired` for the paired history or `--alternate` for standalone edition sources. The reference reads the event fixture directly for development. In Harbor the agent can read `rev-03` only after its dated Files event. Both PDF editions use `-no-shell-escape`. Do not execute an untrusted source bundle or its build script outside a separately restricted, offline verification sandbox.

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

For additional fresh trials set `mode=alternate`, `mode=denied`, `mode=missing` or `mode=nop`. A missing audit record is an infrastructure fault. Preserve the attempt and exclude it from the valid-run count, failure count and mean.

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

The shared image builder and digest lock remain under `authoring/codex/`. The direct Responses agent uses the audited services in these images without invoking Codex. The archived [December 11 quota interruption](demo/scoped-manuscript-revision/evidence/openai-2026-12-11-quota/README.md) contains its partial trace, scoring status and measured usage.

Approved design owner: Shi Bo (@shibo769). No actual manuscript, researcher conversations or third-party data are included. Code and fixture sources follow the repository's MIT license; TeX, rendering and Python dependencies retain their own licenses.
