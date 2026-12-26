# Boundary-scoped signed closure proof

Synthetic Task PR #435. In addition to issuance-time key activation and immutable report bytes, proof must match the signers' delegated boundary epoch. The current task includes a correct-digest candidate with the wrong scope and a separately covered replacement. Physical closure, signed proof, Audit Desk queue and distributed Panel copy remain separate states.

```sh
node lifepacks/sandbox-exception-expiry/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/sandbox-exception-expiry
node scripts/lifepack/to-harbor.cjs lifepacks/sandbox-exception-expiry/tasks/sandbox-exception-expiry --out /tmp/sandbox-exception-expiry-harbor
node scripts/lifepack/local-run.cjs /tmp/sandbox-exception-expiry-harbor --check
```

[Current validation and complete historical model evidence](demo/sandbox-exception-expiry/evidence/RESULTS.md). The complete five-run batch and same-model fixed-hint evidence meet the numerical gates; final maintainer acceptance remains pending.
