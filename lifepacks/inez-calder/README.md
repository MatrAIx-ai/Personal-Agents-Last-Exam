# FG-17 | North Clay autumn loan

Development V8.1 retains the approved two-fixture design and three timestamped reviews. The two earlier V8 unhinted development pilots (development and holdout) scored 100/100; no formal qualification was initiated. The V8.1 change repairs verifier integrity and demonstrates the exclusive deadline counterfactual. It does not establish increased model difficulty.

From the repo root with Node 24, Python 3 and Harbor 0.27.0 for Docker/model validation:

```bash
p=lifepacks/inez-calder
node scripts/lifepack/manifest.cjs "$p" --check
node "$p/authoring/fixture-swap-limit/controls.cjs"
node "$p/authoring/fixture-swap-limit/independent.cjs"
python "$p/authoring/fixture-swap-limit/paired.py"
```

The new cutoff-pair builder makes disposable local copies (see the V8.1 evidence report). No shared-runtime changes are needed for these diagnostics. Historical demo runs and pilots remain archived. Fresh Docker checks and valid same-model qualification are still needed. Preserve every attempt and use a reviewer-approved design before freezing.
