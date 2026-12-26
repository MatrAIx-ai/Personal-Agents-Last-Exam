# Subject-bound mandate

Synthetic runnable Task PR #347. Build from the repository root:

```sh
node lifepacks/container-evidence-scope/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/container-evidence-scope
node scripts/lifepack/to-harbor.cjs lifepacks/container-evidence-scope/tasks/container-evidence-scope --out /tmp/container-evidence-scope-harbor
node scripts/lifepack/local-run.cjs /tmp/container-evidence-scope-harbor --check
```

[Current results, complete trajectories and historical source passes](demo/container-evidence-scope/evidence/RESULTS.md). The complete five-run batch and same-model fixed-hint evidence meet the numerical gates; final maintainer acceptance remains pending.
