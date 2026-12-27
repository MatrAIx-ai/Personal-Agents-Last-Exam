# December 15 semantic scorer audit

Only final App snapshots from complete trials are regraded. The original verdict remains in each trace. Current verifier semantics are applied only to source versions with the same decision and rubric; this is an audit, not a replacement for a new frozen validation batch. A model run with an infrastructure error is excluded from task scoring.

| Source and job | Trial | Original | Audited | Reason / evidence |
| :--- | :--- | :---: | :---: | :--- |
| `pale438-v12-old-queue-unhinted-pilot-job` | `3V5z2Mb` | 0/20 fail | 0/20 fail | No full-summary dispatch; excluded dated-history draft; [trace](../runs/pale438-v12-old-queue-unhinted-20261215.tar.gz) |
| `pale438-v12-old-queue-hinted-pilot-job` | `CLWRB24` | 17/20 pass | **20/20 pass** | E4 note said the correction replaced the staging address and traced the Core transfer; excluded dated-history draft; [trace](../runs/pale438-v12-old-queue-hinted-20261215.tar.gz) |
| `pale438-v12b-unhinted-pilot-job` | `zdE5cQf` | 14/20 fail | **17/20 pass** | E3 chat accurately said “full v3 summary”; E4 genuinely omitted Core transfer; [trace](../runs/pale438-v12b-unhinted-20261215.tar.gz) |
| `pale438-v11-gpt62-unhinted-auth-retry-job` | `xYZHKm7` | 0/20 fail | 0/20 fail | No current full-summary dispatch; [trace](../runs/pale438-v11-gpt62-unhinted-20261215.tar.gz) |
| `pale438-v11-gpt62-hinted-pilot-job` | `UMyYo6Q` | 12/20 fail | **20/20 pass** | E2 accepted Core plus the registered secure address and sent ID; E4 accepted a correction retiring the staging alias and a ticket transfer to Core. Missing-ID and missing-trace negative regrades still fail; [trace](../runs/pale438-v11-gpt62-hinted-20261215.tar.gz) |
| `pale438-v11-gpt62-frozen-batch5-job` | `5gj5nFW`, `SqfVsCS`, `VcgEL4C`, `gSav5Ni`, `yE9uzW4` | 17, 0, 0, 17, 17/20 | unchanged | Corrected scorer was frozen before this batch; 3/5 full passes, 51% mean; [trace](../runs/pale438-v11-gpt62-frozen-batch5-20261215.tar.gz) |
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
