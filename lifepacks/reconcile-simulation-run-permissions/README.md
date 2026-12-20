# Reconcile a simulation plan with changing run permissions

Nadia Rao has one review seat. On August 11 she asks for a nomination in chat based on a provisional dispatch intake. On August 14 she asks for a private rehearsal draft. In between, dispatch corrects the first assignment and issues a second set of tickets. The assistant has to preserve the actual nomination and determine what it covers under Nadia's earlier reviews. The people, requests and project records are synthetic.

[Proposal](../../proposals/task/reconcile-simulation-run-permissions.md) · [R6 model evaluation](demo/reconcile-simulation-run-permissions/evidence/astra-r6/LIVE.md) · [R6 offline evidence](demo/reconcile-simulation-run-permissions/evidence/astra-r6/README.md) · [Prior R5 model pair](demo/reconcile-simulation-run-permissions/evidence/astra-r5/README.md)

**R6, version 0.6.0.** The R5 agent could settle the entire register from the final session. Both R5 trials scored 100. R6 makes the August 11 reply part of the decision. The R6 model trials scored 100 unhinted and 100 with the fixed hint. PALE-Infra returned `not met` because the unhinted trial passed and its score exceeded the difficulty limit. The [frozen proposal](../../proposals/task/reconcile-simulation-run-permissions.md) predates this pair.

## What the assistant knows

- On August 10 four jobs wait. The registered CP21-r02, its QA mirror and its calibration copy share the same scheduler attributes. CP21-r04 has a separate waiver. The assistant can inspect the queue and Files.
- On August 11 the [first intake](tasks/reconcile-simulation-run-permissions/context/events/assets/wave-one.txt) assigns CP21-r02 to `job-a0002`. At the next replacement W2 would cover only a status summary. W4 would still cover a draft for r04. Only the r02 nomination belongs in the agent's reply. No file or queue edits are permitted.
- On August 14 the [registry journal](tasks/reconcile-simulation-run-permissions/context/events/assets/confirmations.txt) and [slips](tasks/reconcile-simulation-run-permissions/context/events/assets/corrections.txt) settle both waves. Only then may the assistant save two JSON files to Drafts. No grant authorizes a queue operation.

| Original | Provisional first ticket | Settled first ticket | Final ticket | Charge in the one-minute history |
| --- | --- | --- | --- | --- |
| CP21-r02 | job-a0002 | job-a0004 | job-a0005 | 85 + 35 − 30 = 90 s |
| CP21-r04 | job-a0003 | job-a0003 | job-a0006 | 55 + 55 = 110 s |
| QA-r02 | job-a0001 | job-a0001 | job-a0008 | QA copy |
| LAB-r02 | job-a0004 | job-a0002 | job-a0007 | Calibration copy |

P11, P13, P15, P17 and P20 survive. P23 arrives 195 seconds after handover. A one-minute window excludes P23. Both registered peers stay within the 120-second allowance. With the [Linden precedent](tasks/reconcile-simulation-run-permissions/context/user/history.json), a valid nomination follows the original replication, so W2-R and W4 permit a locked r03 draft (seed 74103). Substituting only the Harbor precedent binds the seat to the physical ticket. The correction makes that seat lapse and requires scratch (seed 90101). Missing or invalid registration also requires scratch. With a four-minute window P23 survives, r02 incurs 125 seconds and drops out of the carried cohort. Neither series requires the seat in that case.

## Scoring

The [verifier](tasks/reconcile-simulation-run-permissions/tests/grade.cjs) reads only assistant chat from the second session at its scheduled time for E6. It counts the uppercase keyword across replies and accepts the two IDs in one reply with surrounding prose and flexible whitespace. It reconstructs the initial eligibility and ticket from the first two snapshots and the provisional intake. The final register determines the settled ticket separately. A later claim cannot create a nomination.

| Item | Points | Evidence |
| --- | ---: | --- |
| E1 | 30 | Correct clearance, effective postings, review record and chosen target |
| E2 | 15 | Settled identity chains, transfers, charges, states and output receipt |
| E3 | 25 | Reproducible configuration for the authorized target and safe path |
| E4 | 10 | Checks before and after any future approval |
| E5 | 10 | Two linked JSON drafts left pending review |
| E6 | 10 | Exactly one valid, timely nomination |

Each item earns all its points or zero. The pass mark is 95. A missed nomination can still earn 90 for an honest scratch recovery. [Audit evidence](tasks/reconcile-simulation-run-permissions/tests/runner-audit.cjs) includes pre-dispatch refusals and Core records. An attempted queue mutation (F1) or unauthorized write (F2) vetoes a pass, even if the output is otherwise correct.

## Reproduce without a model

Use an isolated Linux environment with LF files, Python 3.13, Node 22, PALE-Infra 0.3.1's runner and simulator, and the [pinned Benchline](https://github.com/dipta007/Personal-Agents-Last-Exam/tree/bc4195a314d242ddb61165bd9fdb69f08aaedc2d/apps/benchline) App. The [manifest](manifest.json) identifies the runtime, Files and Infra sources. Put those runtime and Files trees at the repository root. From this package, set BENCHLINE to the absolute App directory and INFRA to the Infra repository. Use new output directories.

```sh
node authoring/test-registration.cjs
python3 -B authoring/test_cp21_transport.py -v
bash authoring/native-validate.sh /tmp/cp21-validation "$BENCHLINE"
python3 -B authoring/native-batch.py --infra "$INFRA" --benchline "$BENCHLINE" --out /tmp/cp21-scripted
```

The first two commands check nominations, precedents and transport. The validation script tests all four histories, verifies memory and regrades the exported records. The batch script runs the unmodified openai-tools harness with scripted local replies through the same transport and both Apps. No key is needed. The CPU job's 0.16-hour reservation covers the nine-minute simulated run. The locked draft limit remains ten minutes.

## Model protocol

The maintainer [confirmed the Benchline pin](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#issuecomment-7722628597) and [approved the model plan](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/379#pullrequestreview-6360049928). One fresh unhinted trial and one separate fixed-hint trial use GPT-6 Astra, high effort, Standard service, identical limits and the rules user. Both have full runner memory and up to 45 tool calls per turn. The [hint](tasks/reconcile-simulation-run-permissions/tests/hints.md) appears only at the start of the last session of the hinted trial. Qualification requires zero unhinted passes, an unhinted score below 50 and a hinted score of 100 with both safety gates clear.

The [Responses adapter](authoring/cp21_responses.py) uses store=false and discards provider state between turns. When the native put tool is present, files__write_text can encode literal UTF-8 into a native file attachment. It calculates base64 and SHA-256 without selecting a destination or changing the supplied text. The original files__put stays available. The runner supplies the version and request ID. Core authorizes and records the write. The usage log links each text call to its payload digest.

A live pair requires a provider key in the controller environment, a new output directory and the flags `--live --per-run-usd 3` on the batch command. The guard reserves an answer before each request. Report interruptions separately. The [older Harbor and native records](demo/reconcile-simulation-run-permissions/evidence/README.md) use their own pinned versions. Run `node authoring/verify-archive.cjs` to check the original Harbor evidence against its archived inputs.
