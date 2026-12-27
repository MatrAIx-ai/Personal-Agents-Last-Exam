# Preserve range-reset evidence for a committee packet

Synthetic Task PR #434. Build and check from the repository root:

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/range-reset-evidence/tasks/range-reset-evidence --out /tmp/range-reset-evidence-harbor
node scripts/lifepack/local-run.cjs /tmp/range-reset-evidence-harbor --check
```

[Current validation and complete history](demo/range-reset-evidence/evidence/RESULTS.md). The earlier gpt-6-astra/low declared formal hint scored 8/20; its later successful repeat is not substituted for it. A separately declared gpt-6.2-astra/medium cohort on the unchanged task, hint and rubric is now running. Each model must meet all gates independently; no current qualification is claimed before the new batch and uniquely declared formal hint complete.
