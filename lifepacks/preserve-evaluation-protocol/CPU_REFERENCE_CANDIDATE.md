# CPU reference candidate and integrated evidence audit

The candidate is an explicitly named, deterministic CPU baseline for the synthetic task fixture. The original workspace also contains a ViT-S16 config; this candidate does **not** claim to execute that model or inherit its score.

## Data and estimand

- 15 training subjects, 12 trials each (180 trials); nine frozen, disjoint test subjects, 12 trials each (108 trials).
- Five integer-valued synthetic features per trial. The generator is fixed at seed 0.
- The variance-centroid model fits class counts, centroids and variance using training subjects only. No test-subject feature statistics enter fitting.
- Primary result: 86/108 correct, accuracy 0.7962962963. The descriptive subject-cluster bootstrap 95% interval is [0.7222222222, 0.8611111111] from nine test-subject clusters and 2,048 deterministic resamples.

This is synthetic software-validation evidence, not clinical evidence, a real EEG experiment, or a new classification-SOTA claim.

## Artifact and verifier contract

The immutable bundle contains train/test data, labels, fit statistics, predictions, metrics and a manifest. The author-side audit checks fixed dataset identity, exact subject sets, training-only fit, independently recomputed predictions and metrics, artifact digests and config/protocol/seed metadata. Rehashed tampered inputs are rejected.

**Integrated in the task (2026-12-08):** the S3 timeline event now delivers the manifest and six JSON artifacts through the agent-visible Messages channel. The task verifier validates message provenance, runtime-owned attachment scope and bytes, pinned SHA-256 digests, the frozen subject set, config/protocol/seed/metric identity and the matching frozen Benchline result table. The verifier then independently regenerates the seed-0 fixture, refits on training data only, recomputes every held-out prediction, trial- and subject-level metrics, and the deterministic cluster-bootstrap interval. E1/E3/E5 are gated on this evidence; S3/S4 chat reports must bind the job, table, manifest asset ID and digest.

Reproduce the author-side audits from the package root:

```sh
node authoring/check_cpu_reference.cjs
node authoring/check_delivered_cpu_fixture.cjs
node authoring/check_cpu_binding.cjs
node tasks/preserve-evaluation-protocol/tests/trusted_artifacts_regression.cjs
```

The CPU-only GitHub Actions workflow passed at commit `ea4e14c5cd0bdb002c1d1d2a06e8edb4de62bbb4` (run `48012208459`). The trusted-evidence regression includes canonical 100/100 scoring, no-chat and wrong-session controls, fabricated-job/wrong-metric F2 controls, and rehashed prediction/model/metric/subject tampering.

## Remaining limits

- The Benchline App is pinned to its external source revision but is not yet present on the base repository's `main`; the full fresh-environment Harbor run remains blocked on that shared dependency.
- Session-specific hint injection is pinned to adapter 0.3.0 from PR #323, which remains open.
- No official qualifying model rollout, real cluster execution, clinical result, accepted task or authorship is claimed.
