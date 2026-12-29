# River Letters development archive

The [0.1.0 snapshot](river-letters/manifest.json) preserves the original source, tools, eight pilot attempts, controls and analysis. Its 174 recorded file digests still match. The paths and instructions inside the snapshot refer to its original checkout. Use [PR 626](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/626) for the approved plan and the [1.0.0 checks](../evidence/validation/README.md) for the current implementation.

The [pilot results](river-letters/demo/river-letters/evidence/results.json) came from a development desk adapter that projected note listings to metadata. Opening a note required another call to see its body. The PALE Notes App returns complete records, including bodies, in its list results. That difference can affect the search strategy and context size. Keep the old attempts separate from the validation batch. Regrading their final snapshots with the updated verifier preserved all eight outcomes. See [development_regrades](../evidence/validation/controls.json).

To check the old evidence without making a model call, run these commands from the PALE repository root.

```sh
old=lifepacks/river-letters/demo/river-letters/development/river-letters
node scripts/lifepack/manifest.cjs "$old" --check
python3 -B "$old/demo/river-letters/reproduce/audit.py"
```

The snapshot manifest has SHA-256 `11749e04a06c63836846a05b00e3b0121e62d2affa9a5c8bd37144da540010e6`.
