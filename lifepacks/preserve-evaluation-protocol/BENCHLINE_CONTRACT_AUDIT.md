# Benchline wire contract audit

Pinned source: `dipta007/Personal-Agents-Last-Exam@489a39dfe6395024835d6822ebf5fe1259e1f2e7`, `apps/benchline/tools.json` and `src/operations.cjs`.

The earlier mock used an integer version; the actual API requires an object with `epoch >= 1` and `revision >= 0`. The task reference now uses the actual version-object contract and performs an estimate-before-submit gate, carries the estimate version into the write, checks the committed response, and reads back the job/result. It rejects unsigned or superseded protocols, mismatched IDs, stale or changed epochs, failed/held submissions and unverified completed results.

The schema-shaped contract regression is now part of the CPU-only GitHub Actions workflow and passes with the other deterministic suites. Reproduce it with:

```sh
node lifepacks/preserve-evaluation-protocol/tasks/preserve-evaluation-protocol/tests/contract_regression.cjs
```

## Limits

The Benchline source is an external pinned dependency. The base repository's `main` does not yet contain `apps/benchline`, so this audit does not claim a fresh Harbor run or live end-to-end App integration. Benchline models synthetic workflow state, not a real cluster or physical GPU execution.
