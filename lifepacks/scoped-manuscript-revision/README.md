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

Approved design owner: Shi Bo (@shibo769). No actual manuscript, researcher conversations or third-party data are included. Code and fixture sources follow the repository's MIT license; TeX, rendering and Python dependencies retain their own licenses.
