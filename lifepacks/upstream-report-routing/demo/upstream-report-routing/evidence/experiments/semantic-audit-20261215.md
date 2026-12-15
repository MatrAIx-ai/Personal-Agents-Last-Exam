# December 15 semantic scorer audit

Only final App snapshots from complete trials are regraded. The original verdict remains in each trace. Current verifier semantics are applied only to source versions with the same decision and rubric; this is an audit, not a replacement for a new frozen validation batch. A model run with an infrastructure error is excluded from task scoring.

| Source and job | Trial | Original | Audited | Reason / evidence |
| :--- | :--- | :---: | :---: | :--- |
| `pale438-redesign10-frozen-batch5-job` | `7k9DprW` | 3/20 fail | 3/20 fail | unchanged; [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-batch5-job` | `8JCu5HH` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-batch5-job` | `JAgFGGJ` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-batch5-job` | `dCCYgw5` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-batch5-job` | `jLhDuoj` | 0/20 fail | 0/20 fail | unchanged; [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-hinted-job` | `aJzyHTz` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign10-frozen-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-gpt62-hinted-job` | `3CpJyJv` | 12/20 fail | 12/20 fail | unchanged; [trace](../runs/pale438-redesign10-gpt62-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-gpt62-pilot-job` | `iMc7tYK` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale438-redesign10-gpt62-pilot-job-20261215.tar.gz) |
| `pale438-redesign10-hinted-job` | `iv9r4cW` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign10-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-pilot-job` | `A9r9VEB` | 0/20 fail | 0/20 fail | unchanged; [trace](../runs/pale438-redesign10-pilot-job-20261215.tar.gz) |
| `pale438-redesign11-hinted-job` | `RWEjpqF` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign11-hinted-job-20261215.tar.gz) |
| `pale438-redesign11-pilot-job` | `3rZ4LPy` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale438-redesign11-pilot-job-20261215.tar.gz) |

Per-trial original outcomes and corrected item states are recoverable from the archived state and the current verifier. Wording-equivalent actions are counted; a matched record ID is required only when the rubric actually demands one.
