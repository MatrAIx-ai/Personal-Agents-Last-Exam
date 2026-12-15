# Earlier development checks

From this directory, run the local replay and its regression tests:

```sh
node --test runner.test.cjs grader.test.cjs
node replay.cjs
node files-smoke.cjs /path/to/Personal-Agents-Last-Exam-at-a4bce02
```

The archived smoke test uses [Core and Files at a4bce02](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a4bce023953061483c41de5a287ba5e43f4a5648). The replay simulates the three user sessions and supplies excerpt-based reviewer findings for its authored controls. The original verifier and trusted inputs are frozen in [v1](v1/) at [787f017](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/787f01732cc6a6328f2aacca018ea3aaea958c3c/lifepacks/research-results-provenance/tasks/research-results-provenance). The historical checks never apply the new scoring rules to older snapshots. [Recorded outputs](../../demo/research-results-provenance/evidence/local/README.md) · [Current Harbor build](../../README.md)
