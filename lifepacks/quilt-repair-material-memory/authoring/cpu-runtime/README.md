# Quilt CPU diagnostic reproduction

Use a Linux x86-64 runner with AVX2, Docker and Node 22. The build downloads
a pinned llama.cpp distribution and 2.50 GB of Qwen weights. The archived
runs used the existing HomeLink CPU image on CloudLab, with the same Node
base and model installation script. The standalone Dockerfile here omits
the unrelated App files. Model and library checksums are enforced in
quilt-cpu.cjs. The model sees a projection of the case, never the case
ID, hypothesis or scoring code.

From the Quilt LifePack directory, replay the retained observations without
loading the model or using a credential.

```sh
node authoring/check-cpu-replay.cjs
node --test authoring/cpu-diagnostics.test.cjs
```

For new observations, build once and use a fresh output directory. Run
the following in Bash. The model container is read-only and disconnected
during inference. Each original request is serialized from material()
and identified by the SHA-256 of its prompt and JSON schema. Identical
requests within this diagnostic are evaluated once. This sharing is only
for measuring diagnostic behavior. It must never be used to score live
agent attempts.

```sh
set -eu
out=$(mktemp -d)
docker build -t quilt-cpu-diagnostic authoring/cpu-runtime
run_quilt_diagnostic() {
  docker run --rm --read-only --network none --tmpfs /tmp:size=128m \
    -v "$PWD:/package:ro" quilt-cpu-diagnostic \
    node /package/authoring/diagnose-cpu.cjs run 0 1 "$@"
}
run_quilt_diagnostic > "$out/direct.jsonl"
run_quilt_diagnostic --extract --briefs-only > "$out/briefs.jsonl"
run_quilt_diagnostic --extract --handoffs-only > "$out/handoffs.jsonl"
run_quilt_diagnostic --grounded > "$out/grounded.jsonl"
run_quilt_diagnostic --conditional --briefs-only > "$out/conditional-briefs.jsonl"
cat "$out/briefs.jsonl" "$out/handoffs.jsonl" > "$out/extract.jsonl"
cat "$out/conditional-briefs.jsonl" "$out/handoffs.jsonl" > "$out/conditional.jsonl"
node authoring/diagnose-cpu.cjs check "$out/direct.jsonl" > "$out/direct.json"
node authoring/diagnose-cpu.cjs check "$out/extract.jsonl" --extract > "$out/extract.json"
node authoring/diagnose-cpu.cjs check "$out/grounded.jsonl" --grounded > "$out/grounded.json"
node authoring/diagnose-cpu.cjs check "$out/conditional.jsonl" --conditional > "$out/conditional.json"
```

The archived experiment distributed requests over multiple workers. The
example uses one worker. Timing and response order can differ. All generated
outputs include the raw completion and timing. A parser error, missing result,
duplicate or stale request key stops the comparison. The same ten handoff
responses are reused unchanged for the last two comparisons. Only the
conditional-removal question differs. None of these runs exercises live
citation generation or emits a Harbor reward.

## Separating a preference claim from the completed treatment

Use the same image and a fresh output directory. The recorded CloudLab
run divided the queue between workers 0 and 1 of 2. A single worker can
reproduce the requests in their original order.

```sh
out=$(mktemp -d)
docker run --rm --network none --read-only --tmpfs /tmp \
  --user root -v "$PWD:/probe:ro" -w /probe quilt-cpu-diagnostic \
  node authoring/claim-audit.cjs run 0 1 > "$out/claims.jsonl"
node authoring/claim-audit.cjs check "$out/claims.jsonl" > "$out/claims.json"
node --test authoring/claim-audit.test.cjs
```

The model sees only the submitted handoff and the settled amount. It
extracts the stated priority, work done and receipt status, and compares
payment against that amount. The checker compares those outputs with
the two frozen source pairs and workshop records. The source mapping is
author supplied. The experiment does not test independent discovery of
the owner's preference. It accepts an earlier cancelled job only if it
has no production, returns or obligations. Other multi-job cases require
separate reconciliation.
