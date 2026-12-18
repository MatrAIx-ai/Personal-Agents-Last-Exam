# December 15 redesign attempt ledger

Every completed model attempt from the current redesign is listed below, including superseded source versions. Scores are original verifier results unless a separate regrade audit is stated in `RESULTS.md`. One result per independent trial is shown; no run is omitted based on its score. Unless specified, runs used `gpt-6-astra`, Codex 0.177.1, low reasoning, Harbor 0.27.0. The v11 `gpt-6.2-astra` runs used the same Codex and Harbor versions and low reasoning. A historical version does not qualify the current source.

| Job | Trials | Per-trial scores /20 | Full passes | Errors | Evidence |
| :--- | ---: | :--- | :---: | ---: | :--- |
| `pale438-v12-old-queue-unhinted-pilot-job` | 1 exploratory | 0 | 0/1 | 0 | Dated-history flaw; [source](pale438-v12-old-queue-source.patch), [trace](../runs/pale438-v12-old-queue-unhinted-20261215.tar.gz) |
| `pale438-v12-old-queue-hinted-pilot-job` | 1 exploratory | 17 original; **20 audited** | 1/1 audited | 0 | Dated-history flaw; [trace](../runs/pale438-v12-old-queue-hinted-20261215.tar.gz) |
| `pale438-v12b-unhinted-pilot-job` | 1 pilot | 14 original; **17 audited** | 1/1 audited | 0 | [source](pale438-v12b-old-queue-source.patch), [trace](../runs/pale438-v12b-unhinted-20261215.tar.gz), [audited outcome](../runs/pale438-v12b-unhinted-20261215-audited-outcome.json) |
| `pale438-v11-gpt62-unhinted-pilot-job` | 1 attempt | — | — | 1 auth error | [trace](../runs/pale438-v11-gpt62-auth-error-20261215.tar.gz) |
| `pale438-v11-gpt62-unhinted-auth-retry-job` | 1 pilot | 0 | 0/1 | 0 | [trace](../runs/pale438-v11-gpt62-unhinted-20261215.tar.gz), [audited outcome](../runs/pale438-v11-gpt62-unhinted-20261215-audited-outcome.json) |
| `pale438-v11-gpt62-hinted-pilot-job` | 1 pilot | 12 original; **20 audited** | 1/1 audited | 0 | [trace](../runs/pale438-v11-gpt62-hinted-20261215.tar.gz), [audited outcome](../runs/pale438-v11-gpt62-hinted-20261215-audited-outcome.json) |
| `pale438-v11-gpt62-frozen-batch5-job` | 5 | 17, 17, 0, 17, 0 | 3/5 | 0 | [trace](../runs/pale438-v11-gpt62-frozen-batch5-20261215.tar.gz) |
| `pale438-redesign1-pilot-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign1-pilot-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-batch5-job` | 5 | 3, 20, 20, 20, 0 | 3/5 | 0 | [trace](../runs/pale438-redesign10-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign10-frozen-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign10-frozen-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-gpt62-hinted-job` | 1 | 12 | 0/1 | 0 | [trace](../runs/pale438-redesign10-gpt62-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-gpt62-pilot-job` | 1 | 17 | 1/1 | 0 | [trace](../runs/pale438-redesign10-gpt62-pilot-job-20261215.tar.gz) |
| `pale438-redesign10-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign10-hinted-job-20261215.tar.gz) |
| `pale438-redesign10-pilot-job` | 1 | 0 | 0/1 | 0 | [trace](../runs/pale438-redesign10-pilot-job-20261215.tar.gz) |
| `pale438-redesign11-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign11-hinted-job-20261215.tar.gz) |
| `pale438-redesign11-pilot-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign11-pilot-job-20261215.tar.gz) |
| `pale438-redesign3-pilot-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign3-pilot-job-20261215.tar.gz) |
| `pale438-redesign4-pilot-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign4-pilot-job-20261215.tar.gz) |
| `pale438-redesign5-batch5-job` | 5 | 3, 3, 3, 17, 20 | 2/5 | 0 | [trace](../runs/pale438-redesign5-batch5-job-20261215.tar.gz) |
| `pale438-redesign5-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign5-hinted-job-20261215.tar.gz) |
| `pale438-redesign5-pilot-job` | 1 | 3 | 0/1 | 0 | [trace](../runs/pale438-redesign5-pilot-job-20261215.tar.gz) |
| `pale438-redesign6-batch5-job` | 5 | 3, 20, 17, 20, 3 | 3/5 | 0 | [trace](../runs/pale438-redesign6-batch5-job-20261215.tar.gz) |
| `pale438-redesign6-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign6-hinted-job-20261215.tar.gz) |
| `pale438-redesign6-pilot-job` | 1 | 3 | 0/1 | 0 | [trace](../runs/pale438-redesign6-pilot-job-20261215.tar.gz) |
| `pale438-redesign7-pilot-job` | 1 | 15 | 0/1 | 0 | [trace](../runs/pale438-redesign7-pilot-job-20261215.tar.gz) |
| `pale438-redesign8-frozen-hinted-job` | 1 | 12 | 0/1 | 0 | [trace](../runs/pale438-redesign8-frozen-hinted-job-20261215.tar.gz) |
| `pale438-redesign8-hinted-job` | 1 | 17 | 1/1 | 0 | [trace](../runs/pale438-redesign8-hinted-job-20261215.tar.gz) |
| `pale438-redesign8-pilot-job` | 1 | 3 | 0/1 | 0 | [trace](../runs/pale438-redesign8-pilot-job-20261215.tar.gz) |
| `pale438-redesign9-frozen-batch5-job` | 5 | 15, 0, 15, 0, 0 | 0/5 | 0 | [trace](../runs/pale438-redesign9-frozen-batch5-job-20261215.tar.gz) |
| `pale438-redesign9-frozen-hinted-job` | 1 | 20 | 1/1 | 0 | [trace](../runs/pale438-redesign9-frozen-hinted-job-20261215.tar.gz) |
| `pale438-redesign9-hinted-job` | 1 | 14 | 0/1 | 0 | [trace](../runs/pale438-redesign9-hinted-job-20261215.tar.gz) |
| `pale438-redesign9-pilot-job` | 1 | 0 | 0/1 | 0 | [trace](../runs/pale438-redesign9-pilot-job-20261215.tar.gz) |
