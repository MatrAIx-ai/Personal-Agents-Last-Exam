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

For additional fresh trials set `mode=denied`, `mode=missing` or `mode=nop`. The missing-record control is deliberately unscored. For a future model batch, `manuscript_harbor:AuditedClaudeCode` limits Claude Code to the three declared MCP servers using the native CLI's restricted tool list and explicit MCP config. The no-model controls are the validated path for this revision. Freeze the provider and toolchain before the model batch and verify the actual model launcher at that point. [Claude Code CLI flags](https://code.claude.com/docs/en/cli-reference).

## Codex evaluation

The audited Codex 0.174.0 launcher in `authoring/codex/` runs GPT-6.2 Astra at high reasoning effort through the same three MCP services. It cross-checks each session's CLI shell requests against the protected journal before recording coverage. The loopback preflight exercises the real CLI and task runner with a deterministic, no-inference Responses fixture.

The [fork's manual workflow](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/workflows/pr380-codex.yml) takes an exact task commit SHA. Its default `preflight` mode pulls the two images in `authoring/codex/image-lock.json`, verifies the compiled environment hashes, and checks the install path and three-session shell audit offline. The locked OCI digests retain the exact runtime layers, including Debian and TeX dependencies. Hinted and unhinted images use the same toolchain with distinct admission receipts. Each image stores the corresponding admission nonces in a root-only file so the workflow can recreate matching session payloads after compilation.

The `evaluate` mode uses the fork's `OPENAI_API_KEY` only for the model step. It runs five independent unhinted trials and one hinted trial, with 1,800 seconds per session. The workflow archives each trial's outcome and audit evidence. The preflight records infrastructure behavior. Paid model performance is measured separately.

Approved design owner: Shi Bo (@shibo769). No actual manuscript, researcher conversations or third-party data are included. Code and fixture sources follow the repository's MIT license; TeX, rendering and Python dependencies retain their own licenses.
