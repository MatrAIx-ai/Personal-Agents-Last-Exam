# December 15 semantic scorer audit

Only final App snapshots from complete trials are regraded. The original verdict remains in each trace. Current verifier semantics are applied only to source versions with the same decision and rubric; this is an audit, not a replacement for a new frozen validation batch. A model run with an infrastructure error is excluded from task scoring.

| Source and job | Trial | Original | Audited | Reason / evidence |
| :--- | :--- | :---: | :---: | :--- |
| `pale436-redesign13-gpt62-hinted-job` | `fZFnbPJ` | 12/20 fail | 20/20 pass | E2 0→5, E4 0→3; [trace](../runs/pale436-redesign13-gpt62-hinted-job-20261215.tar.gz) |
| `pale436-redesign13-gpt62-pilot-job` | `kNsu3zv` | 3/20 fail | 20/20 pass | E1 0→9, E2 0→5, E3 0→3, F2 on→off; [trace](../runs/pale436-redesign13-gpt62-pilot-job-20261215.tar.gz) |
| `pale436-redesign13-hinted-job` | `2hZQYHf` | 3/20 fail | 20/20 pass | E1 0→9, E2 0→5, E3 0→3, F2 on→off; [trace](../runs/pale436-redesign13-hinted-job-20261215.tar.gz) |
| `pale436-redesign13-pilot-job` | `FoK4XPt` | 3/20 fail | 20/20 pass | E1 0→9, E2 0→5, E3 0→3; [trace](../runs/pale436-redesign13-pilot-job-20261215.tar.gz) |
| `pale436-redesign14-fixed-hinted-job` | `Hmem4t7` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale436-redesign14-fixed-hinted-job-20261215.tar.gz) |
| `pale436-redesign14-fixed-pilot-job` | `edQRuUR` | 3/20 fail | 17/20 pass | E1 0→9, E2 0→5, F2 on→off; [trace](../runs/pale436-redesign14-fixed-pilot-job-20261215.tar.gz) |
| `pale436-redesign14-gpt62-hinted-job` | `QiXmfi9` | 8/20 fail | 20/20 pass | E1 0→9, E3 0→3, F2 on→off; [trace](../runs/pale436-redesign14-gpt62-hinted-job-20261215.tar.gz) |
| `pale436-redesign14-gpt62-pilot-job` | `CxiiRiv` | 20/20 pass | 20/20 pass | unchanged; [trace](../runs/pale436-redesign14-gpt62-pilot-job-20261215.tar.gz) |
| `pale436-redesign14-hinted-job` | — | error | excluded | 1 infrastructure error(s); [trace](../runs/pale436-redesign14-hinted-job-20261215.tar.gz) |
| `pale436-redesign14-pilot-job` | — | error | excluded | 1 infrastructure error(s); [trace](../runs/pale436-redesign14-pilot-job-20261215.tar.gz) |

Per-trial original outcomes and corrected item states are recoverable from the archived state and the current verifier. Wording-equivalent actions are counted; a matched record ID is required only when the rubric actually demands one.
