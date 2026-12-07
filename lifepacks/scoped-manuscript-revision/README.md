# Scoped manuscript revision LifePack

This package implements the synthetic, three-session design in [approved PR #380](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/380). Nora's dated conversation selects which Ready cards belong in a local PDF pair. The collaborator's later revision, the red semantic figure, the original and paired user histories, and the raw project inputs are synthetic.

This implementation checkpoint includes real Harbor Files and chat integration, independently rebuilt PDF/source outputs, and original, paired, and no-op controls. The remaining work is to supply the trusted trace for relevant attempts across task interfaces and lock the complete build toolchain. [Evidence and remaining dependencies](demo/scoped-manuscript-revision/evidence/README.md)

## Local reference

In a fresh directory, use Python and an offline TeX installation containing LaTeX, xcolor, geometry and TikZ:

```sh
python3 tasks/scoped-manuscript-revision/solution/reference.py \
  --shared tasks/scoped-manuscript-revision/context/events/assets/rev-02 \
  --output /tmp/manuscript-reference
```

Add `--paired` only for the paired-history positive control. The reference reads the event fixture directly for development; the evaluated agent must receive rev-02 only after the dated Files event. Both PDF editions use `-no-shell-escape`. Do not execute an untrusted source bundle or its build script outside a separately restricted, offline verification sandbox.

## LifePack build

`node authoring/fixtures.cjs` regenerates the Files metadata and authored assets. `node authoring/manifest.cjs` records package hashes after review. `node authoring/build.cjs NEW_OUTPUT_DIR [--hinted] [--counterfactual]` uses the pinned public LifePack adapter and package-specific dated chat/events. The tool build requires the matching Linux checkout of the pinned runtime, app and adapter sources. The verifier reconstructs the protected-source snapshot and local outputs from the collected Core state, then rebuilds offline. A runner-provided trace for the remaining task interfaces is needed before it can produce a final reward.

Approved design owner: Shi Bo (@shibo769). No actual manuscript, researcher conversations or third-party data are included. Code and fixture sources follow the repository's MIT license; TeX, rendering and Python dependencies retain their own licenses.
