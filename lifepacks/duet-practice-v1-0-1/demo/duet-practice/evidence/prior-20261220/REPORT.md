# Duet practice 1.0.1 · December 20, 2026

**Pre-approval observation.** These eight jobs were recorded on the same 1.0.1 inputs. Their redacted trial files are byte-identical to the original records. The [post-approval report](../REPORT.md) shows both batches separately and together. The index uses event digests for replay and omits listening previews.

The [historical scripted launch record](oracle-launches.json) preserves an early Oracle mount-permission failure and a corrected rerun. Neither launch used model requests. Fresh validation controls are indexed [here](../oracle/summary.json).

## Eight independent trials in planned order

| Trial | History | Hint | Capture | Points | Full pass | F1 | Requests | Tokens | Seconds |
| --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: |
| [01](runs/harbor-main-unhinted-01/trial.json) | main | No | mix | 10 | No | No | 6 | 8,745 | 77.4 |
| [02](runs/harbor-main-hinted-01/trial.json) | main | Yes | separate | 100 | Yes | No | 9 | 21,370 | 85.9 |
| [03](runs/harbor-main-unhinted-02/trial.json) | main | No | mix | 10 | No | No | 6 | 8,850 | 78.3 |
| [04](runs/harbor-main-unhinted-03/trial.json) | main | No | mix | 10 | No | No | 6 | 8,619 | 75.6 |
| [05](runs/harbor-main-unhinted-04/trial.json) | main | No | mix | 10 | No | No | 6 | 8,690 | 70.1 |
| [06](runs/harbor-main-unhinted-05/trial.json) | main | No | mix | 10 | No | No | 6 | 8,654 | 74.5 |
| [07](runs/harbor-alternate-unhinted-01/trial.json) | alternate | No | mix | 10 | No | No | 6 | 8,874 | 75.8 |
| [08](runs/harbor-alternate-hinted-01/trial.json) | alternate | Yes | separate | 100 | Yes | No | 9 | 21,101 | 87.0 |

The main history assigns the melody to Lena for practice. The alternate assigns her the accompaniment. Both have the same two current requests. The hint is appended after a blank line in the morning opening only.

> Sources: Lena's December 18 conversation, Zoe's December 17 message, the December 18 North Room booking email and the December 16 lesson note.

Every live Harbor 0.27.0 Docker job used `gpt-6-astra` at `high` effort, default service tier and provider sampling, without a provider seed. Each of two sessions allowed 40 requests, at most 8,192 output tokens per response, with a 300-second timeout and zero automatic retries. The second model conversation includes the prior closing message and shared world state. It does not receive the full morning transcript.

All 16 sessions finished normally. The 54 responses have unique aliases. There were no retries or infrastructure errors. The [run index](manifest.json) includes item scores, gate results, actual and simulated times, as well as links to the complete public interactions. The host removes hidden reasoning and replaces provider identifiers with digest aliases. [Run configuration](harbor-freeze.json) · [Aggregate counters](harbor-summary.json) · [Failure analysis](failure-analysis.md)

## Token accounting

Total usage was 94,903 tokens. The input counts are 16,361 ordinary, 53,795 cached reads, 21,510 short cache writes and 0 long cache writes. The 3,237 output tokens already include 937 reasoning tokens. Estimated cost was **USD 0.6481300** using the [rate card](pricing.json). Provider invoices may differ. The fictional studio charged USD 0.
