# container-evidence-scope: reviewer results

Task PR [#347](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/347). All records are synthetic. These runs are exploratory or controls; they are not a frozen qualifying validation batch.

## Reviewer summary

Fresh Harbor 0.27.0 [reference](runs/pr347-oracle-final.tar.gz) scored **20/20** with zero errors; fresh [no-op](runs/pr347-nop-final.tar.gz) scored **0/20** with zero errors. The seven local paths passed. The model pilots in the table below do **not** yet satisfy PALE qualification; see the [failure analysis](failure-analysis.md) for the precise blocker.

## Local controls

The current LifePack passes all seven `local-run.cjs --check` paths: reference and alternative 20/20, no-op 0/20, and four representative partial or forbidden paths rejected. The exact scores and gates are in `solution/variants.json` and the local-run output.

## Harbor runs

| Run | Agent / model | Original | Current scorer audit | Errors | Archive |
| :--- | :--- | ---: | ---: | ---: | :--- |
| pr347-astra-hinted-pilot | gpt-6.2-astra | 5/20 | 14/20 | 0 | [trace](runs/pr347-astra-hinted-pilot.tar.gz) |
| pr347-astra-pilot | gpt-6.2-astra | — | — | 1 | [trace](runs/pr347-astra-pilot.tar.gz) |
| pr347-astra-v2-pilot | gpt-6.2-astra | 2/20 | 11/20 | 0 | [trace](runs/pr347-astra-v2-pilot.tar.gz) |
| pr347-gpt6-pilot | gpt-6-astra | 16/20 | 16/20 | 0 | [trace](runs/pr347-gpt6-pilot.tar.gz) |
| pr347-nop | nop | 0/20 | 0/20 | 0 | [trace](runs/pr347-nop.tar.gz) |
| pr347-nop-final | nop | 0/20 | 0/20 | 0 | [trace](runs/pr347-nop-final.tar.gz) |
| pr347-oracle | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr347-oracle.tar.gz) |
| pr347-oracle-final | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr347-oracle-final.tar.gz) |
| pr347-oracle-v2 | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr347-oracle-v2.tar.gz) |
| pr347-probe | nop | 0/20 | 0/20 | 0 | [trace](runs/pr347-probe.tar.gz) |
| pr347-probe-final | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr347-probe-final.tar.gz) |
| pr347-probe-oracle | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr347-probe-oracle.tar.gz) |

Current scorer audits regrade retained final App snapshots after semantic verifier corrections. Original outcomes remain in each archive. A dash indicates an infrastructure error or no final App state. The audit does not convert a pilot into an independent frozen trial.

## Qualification and next review step

The current evidence does not establish the PALE acceptance threshold. A qualifying listed model needs 0/n full unhinted passes with a mean below 50%, plus a separate 20/20 hinted run under the same frozen task and model configuration. Retained pilots identify the current difficulty or hint-feasibility blocker; a revision requires a new complete validation batch.

Replay the build and local controls using the package README. The archives contain Harbor configuration, per-session traces, App snapshots, and item-level verifier results. See [manifest.json](manifest.json) for hashes and model settings.
