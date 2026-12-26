# protect-approved-client-preview

LifePack Task package for proposal [#325](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/325): deliver an approved client preview without disclosing editable source files before release conditions are met.

## Run checks

```sh
node --test lifepacks/protect-approved-client-preview/tasks/protect-approved-client-preview/tests/test_outcomes.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/protect-approved-client-preview --check
```

## Build and local task check

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/protect-approved-client-preview/tasks/protect-approved-client-preview --out .artifacts/lifepack/protect-approved-client-preview
node scripts/lifepack/local-run.cjs .artifacts/lifepack/protect-approved-client-preview --check
```
