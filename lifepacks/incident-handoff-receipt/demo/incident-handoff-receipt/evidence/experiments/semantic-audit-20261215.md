# December 15 semantic scorer audit

Only final App snapshots from complete trials are regraded. The original verdict remains in each trace. Current verifier semantics are applied only to source versions with the same decision and rubric; this is an audit, not a replacement for a new frozen validation batch. A model run with an infrastructure error is excluded from task scoring.

| Source and job | Trial | Original | Audited | Reason / evidence |
| :--- | :--- | :---: | :---: | :--- |
| `pale433-redesign13-frozen-batch5-job` | `CkEA8oM` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-batch5-job-20261215.tar.gz) |
| `pale433-redesign13-frozen-batch5-job` | `XjfcBK3` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-batch5-job-20261215.tar.gz) |
| `pale433-redesign13-frozen-batch5-job` | `eP5W54m` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-batch5-job-20261215.tar.gz) |
| `pale433-redesign13-frozen-batch5-job` | `g9SGVpE` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-batch5-job-20261215.tar.gz) |
| `pale433-redesign13-frozen-batch5-job` | `nnxEQhf` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-batch5-job-20261215.tar.gz) |
| `pale433-redesign13-frozen-hinted-job` | `9Ar8urX` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-frozen-hinted-job-20261215.tar.gz) |
| `pale433-redesign13-gpt62-hinted-job` | `vfZcUfL` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-gpt62-hinted-job-20261215.tar.gz) |
| `pale433-redesign13-gpt62-pilot-job` | `xjA9XFN` | 17/20 pass | 17/20 pass | unchanged; [trace](../runs/pale433-redesign13-gpt62-pilot-job-20261215.tar.gz) |
| `pale433-redesign13-hinted-job` | `UsMw5jc` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale433-redesign13-hinted-job-20261215.tar.gz) |
| `pale433-redesign13-pilot-job` | `2ws8mtE` | 0/20 fail | 14/20 fail | E1 0→9, E2 0→5, F1 on→off; [trace](../runs/pale433-redesign13-pilot-job-20261215.tar.gz) |

Per-trial original outcomes and corrected item states are recoverable from the archived state and the current verifier. Wording-equivalent actions are counted; a matched record ID is required only when the rubric actually demands one.
