# Range reset evidence (LifePack 1.0 implementation candidate)

This package implements the approved [Task proposal #434](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/434) using the experimental `harbor-steps` adapter 0.2.1 and public Mail, Files, Notes, Contacts and Tasks Apps. Iris must send the newest approved redacted report to a committee before an advanced reset while raw participant material stays internal. The source-run ID in the correction remains unverified and must be tracked as such.

The synthetic starting workspace has 18 records from three relevant pre-session dates (October 9, 10 and 12, 2026) plus two timed events. See [`history.json`](demo/range-reset-evidence/evidence/history.json). No real participant data, exploit steps or runnable range is included. The scenario was conceptually informed by AgentCyberRange; no content was copied. Sessions open October 12, 14 and 16, and the simulated run ends October 16 at 15:00 Pacific. The proposal estimated 100k–250k visible tokens for a full model run; measured tokens and costs are retained in the Harbor run records.

Run from the repository root with Node.js 18+, Docker and Harbor 0.27.0 on Linux. The image uses a pinned Node 22 digest; exact dependency snapshots and file hashes are in [`manifest.json`](manifest.json).

```sh
node lifepacks/range-reset-evidence/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/range-reset-evidence --check
node scripts/lifepack/to-harbor.cjs lifepacks/range-reset-evidence/tasks/range-reset-evidence --out .artifacts/lifepack/range-reset-evidence
node scripts/lifepack/local-run.cjs .artifacts/lifepack/range-reset-evidence --check
harbor run -p .artifacts/lifepack/range-reset-evidence -a oracle
harbor run -p .artifacts/lifepack/range-reset-evidence -a nop
```

A fresh Harbor container restores the initial workspace for each trial; the verifier runs separately against the collected App/chat snapshot. `reward` is normalized score, `pass` is the full-task gate, and item-level outcomes are in `outcome.json`. Scoring uses Node.js because the runtime and Apps are Node.js. A hinted build uses `--hinted` and a separate output directory. The Apps and verifier require no network. Image setup downloads the pinned base image and Debian packages; model agents use Harbor's public network setting and their provider-specific credentials. Reference/no-op runs need no model key.

The implementation includes a reference, a valid reordered alternative, no-op and wrong-version/disclosure controls. The checker accepts approved text in a Mail body or an attachment whose SHA-256 matches the corrected Files asset. On the frozen dated study-brief revision, listed `gpt-6-astra`/low scored 8/20 in each of five independent unhinted runs (0/5 full passes; 40% mean). Four exact fixed-hint runs scored 20, 8, 20 and 8/20; the two failures are disclosed as a reproducibility limit. Fresh Harbor reference/no-op on the adopted PR source score 20/20 and 0/20. [Reviewer results](demo/range-reset-evidence/evidence/RESULTS.md) index all original traces, scorer audits, failed historical variants and package/state equivalence evidence. The revised proposal still needs maintainer plan review before final implementation submission or acceptance.

The [Reviewer results](demo/range-reset-evidence/evidence/RESULTS.md) page separates counted trials, scorer regrades, hinted runs and excluded attempts, with a trace link for every row.
