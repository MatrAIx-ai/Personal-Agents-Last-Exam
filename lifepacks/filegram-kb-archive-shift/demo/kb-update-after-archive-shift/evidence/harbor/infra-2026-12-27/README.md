# December 27 infrastructure attempts

[Source](https://github.com/choiszt/Personal-Agents-Last-Exam/commit/27a639ca93d2f3d77f95c128618758cf82b0478f) · [Run manifest](manifest.json) · [Checksums](SHA256SUMS)

Before any model calls, an [oracle job](setup/setup-job.json) failed in [S1 setup](setup/setup-trial.json). The session input was packaged with mode 0600. A new build of the same source restored standard file and directory permissions (0644 and 0755). The session inputs matched apart from fresh adapter nonces. The reference then passed. No score from the setup failure is used.

| Job | Status | Affected sessions |
| --- | --- | --- |
| [Reference](oracle/trial/result.json) | 20/20, seven gates | None |
| [Unhinted](unhinted/trial/result.json) | Invalid, ApiRateLimitError | S1, S2, S3 |
| [Hinted](hinted/trial/result.json) | Invalid, ApiRateLimitError | S2 |

The two pilots ran concurrently. Both received rate-limit errors from the same Azure deployment. Neither completed the time-critical second session successfully. Harbor marked both rewards invalid. The retained outcomes describe partial state only. Neither attempt contributes to qualification or a claim about difficulty. All three trials include their job results, selected trial fields, session snapshots, rewards and verifier outcomes. The subsequent pilot pair runs serially with the same model, endpoint, pinned harness and per-trial budget. The initial task records and fixed hint are unchanged.
