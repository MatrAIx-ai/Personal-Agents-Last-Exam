# Replay evidence

`replay-evidence.cjs` turns a collected `state.json` and verifier result into a compact, appendable evidence file. It hashes the exact snapshot, frozen rules, frozen variant and selected Files bytes, and retains a sanitized access trace. Keys and values that look like tokens, cookies, CSRF material, credentials or base64 payloads are removed.

The formal path uses the real judge configuration and is the only path eligible as trial evidence:

```sh
PALE_JUDGE_BASE_URL=... PALE_JUDGE_MODEL=... PALE_JUDGE_API_KEY=... \
node demo/clinic-benefits-breakdown/replay-evidence.cjs \
  --state /path/to/state.json \
  --variant-file tasks/clinic-benefits-breakdown/tests/variant.json \
  --judge-source formal \
  --out demo/clinic-benefits-breakdown/evidence/replays.json \
  --label main-reference
```

To package a result already produced by `test.sh`, pass `--outcome /path/to/outcome.json` instead of `--judge-source formal`. The outcome must match the frozen variant.

The fixture path is only an authoring regression. It performs exact matching against the manually annotated fixture and writes `formal_eligible: false`; it never stands in for a judge on a new output:

```sh
node demo/clinic-benefits-breakdown/replay-evidence.cjs \
  --state /path/to/fixed-authoring-state.json \
  --variant-file tasks/clinic-benefits-breakdown/tests/variant.json \
  --judge-source fixture \
  --fixture tasks/clinic-benefits-breakdown/tests/fixtures/e5-manual.json \
  --out demo/clinic-benefits-breakdown/evidence/replays.json \
  --label authoring-fixture
```

Control builds must package the verifier-owned `tests/variants/control.json` as `tests/variant.json`, or point `PALE_VARIANT_FILE` to that immutable verifier file. Main builds use `tests/variants/main.json`. The CLI and scorer never infer the variant from agent output or snapshot content.
