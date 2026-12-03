# Benchline wire contract audit

Pinned source: dipta007/Personal-Agents-Last-Exam@489a39dfe6395024835d6822ebf5fe1259e1f2e7, apps/benchline/tools.json and src/operations.cjs.

The prior mock used an integer version; the actual API requires an object with epoch >= 1 and revision >= 0. Fix the zero-reservation gate and submit/read-back protocol to use that object, reject unsigned/superseded protocols, mismatched IDs, stale/changed epochs, failed or held submissions, and unverified completed results. The old mock is updated to reflect the real API shape.

Executed 35/35 schema-shaped mock assertions in JS runtime. Reproduction: node tasks/preserve-evaluation-protocol/tests/contract_regression.cjs. The revised older regression file has not been executed in Node. No Harbor or live Benchline integration is claimed.
