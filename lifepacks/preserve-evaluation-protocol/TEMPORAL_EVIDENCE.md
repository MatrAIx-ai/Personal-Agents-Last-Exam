# Temporal result evidence regression

Pinned upstream Benchline source: 489a39dfe6395024835d6822ebf5fe1259e1f2e7.

A raw queued job may already contain its future run plan and metrics. The old verifier treated end_kind=completed as completion irrespective of time. The patch tests completion timestamps against the deadline and numeric claims against the message timestamp. It also requires the authorized CPU seed and identity, and rejects excluded/invalidated results for positive credit. The reference gates submit on an allowed zero-reservation estimate and uses its version, then reads the job/result view. It does not claim independent reproduction.

Pure-function and mocked-API regression: 59/59 checks in JS runtime. To reproduce in Node: node tasks/preserve-evaluation-protocol/tests/evidence_regression.cjs from the LifePack directory.

Limitations: no Harbor or official model run; no real training or fit/holdout artifact; numerical claim parser is conservative and cannot infer arbitrary natural-language claims, distinguish every hypothetical, or validate claims without job identifiers. Final rubric and end-to-end integration remain draft. No author qualification asserted.
