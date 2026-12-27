# Preserve range-reset evidence for a committee packet

Synthetic Task PR #434. Build and check from the repository root:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/range-reset-evidence/tasks/range-reset-evidence --out /tmp/range-reset-evidence-harbor
node scripts/lifepack/local-run.cjs /tmp/range-reset-evidence-harbor --check
```

[Current validated results and full history](demo/range-reset-evidence/evidence/RESULTS.md). The newly declared gpt-6-astra/low cohort completed five unhinted runs with 0/5 full passes and 29% mean; its uniquely declared formal fixed hint scores 20/20 originally, all gates clear. Every previous failed formal hint and actual pass remains disclosed. Final maintainer acceptance and merge remain pending.
