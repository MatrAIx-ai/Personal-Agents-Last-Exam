# Canonical observer authority

Synthetic runnable Task PR #436. Build from the repository root:

```sh
node lifepacks/public-correction-evidence/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/public-correction-evidence
node scripts/lifepack/to-harbor.cjs lifepacks/public-correction-evidence/tasks/public-correction-evidence --out /tmp/public-correction-evidence-harbor
node scripts/lifepack/local-run.cjs /tmp/public-correction-evidence-harbor --check
```

[Current results, complete trajectories and historical source passes](demo/public-correction-evidence/evidence/RESULTS.md). The complete five-run batch and same-model fixed-hint evidence meet the numerical gates; final maintainer acceptance remains pending.
