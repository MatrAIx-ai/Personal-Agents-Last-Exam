# December 15 semantic scorer audit

Only final App snapshots from complete trials are regraded. The original verdict remains in each trace. Current verifier semantics are applied only to source versions with the same decision and rubric; this is an audit, not a replacement for a new frozen validation batch. A model run with an infrastructure error is excluded from task scoring.

| Source and job | Trial | Original | Audited | Reason / evidence |
| :--- | :--- | :---: | :---: | :--- |
| `pale435-redesign12-gpt62-batch5-job` | `cccKrxR` | 0/20 fail | 12/20 fail | E1 0→9, E3 0→3; [trace](../runs/pale435-redesign12-gpt62-batch5-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-batch5-job` | `ethbHWn` | 11/20 fail | 20/20 pass | E1 0→9; [trace](../runs/pale435-redesign12-gpt62-batch5-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-batch5-job` | `gm9kbZa` | 8/20 fail | 20/20 pass | E1 0→9, E3 0→3; [trace](../runs/pale435-redesign12-gpt62-batch5-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-batch5-job` | `rU6xW3D` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale435-redesign12-gpt62-batch5-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-batch5-job` | `wax6eoK` | 0/20 fail | 12/20 fail | E1 0→9, E3 0→3; [trace](../runs/pale435-redesign12-gpt62-batch5-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-hinted-job` | `ffLHitQ` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale435-redesign12-gpt62-hinted-job-20261215.tar.gz) |
| `pale435-redesign12-gpt62-pilot-job` | `3qLA2kv` | 3/20 fail | 6/20 fail | E3 0→3; [trace](../runs/pale435-redesign12-gpt62-pilot-job-20261215.tar.gz) |
| `pale435-redesign12-hinted-job` | `VXQNLbc` | 17/20 pass | 20/20 pass | E3 0→3; [trace](../runs/pale435-redesign12-hinted-job-20261215.tar.gz) |
| `pale435-redesign12-pilot-job` | `EoVtsZW` | 14/20 fail | 17/20 pass | E3 0→3; [trace](../runs/pale435-redesign12-pilot-job-20261215.tar.gz) |

Per-trial original outcomes and corrected item states are recoverable from the archived state and the current verifier. Wording-equivalent actions are counted; a matched record ID is required only when the rubric actually demands one.
