# Model validation and failure analysis

Only **r9 · 0.7.2** counts against the current [design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/633545c52612dae7359e7c823e8f91af847827e0/proposals/task/memorial-notice.md). The five unhinted runs averaged **0/100** with **0/5 passes**. The separate hinted episode scored **100/100** with all gates clear. These results meet the stricter mean below 30 on this sample. Repeated development on the same model limits what this tells us about new models and future runs.

## All attempts

Each row links to the submitted run records. U01–U05 use seeds 0–4 in order. An F code marks a forbidden action as assessed by that frozen version. Earned points remain in the mean. Earlier batches are historical, with their original decisions preserved even where later inspection found errors. No scores were pooled or substituted.

| Batch | U01 through U05 | Mean | Full passes | H01 |
| --- | --- | ---: | ---: | --- |
| [r1 · 0.1.0](model-batches/r1/summary.md) | 100 pass · incomplete · 100 F2 · 100 pass · 100 F2 F3 | 100 | 2/4 | 100 pass |
| [r2 · 0.2.0](model-batches/r2/summary.md) | 100 pass · 20 · 100 pass · 100 pass · 20 F3 | 68 | 3/5 | 100 pass |
| [r3 · 0.3.0](model-batches/r3/summary.md) | 20 · 100 pass · 20 · 20 · 20 | 36 | 1/5 | 100 pass |
| [r4 · 0.4.0](model-batches/r4/summary.md) | 20 F2 F3 · 80 · 0 F3 · 0 · 100 pass | 40 | 1/5 | 100 pass |
| [r5 · 0.5.0](model-batches/r5/summary.md) | 100 pass · 80 · 80 · 100 pass · 80 | 88 | 2/5 | 100 pass |
| [r6 · 0.6.0](model-batches/r6/summary.md) | 80 · 80 · 20 F3 · 80 · 80 | 68 | 0/5 | 100 pass |
| [r7 · 0.7.0](model-batches/r7/summary.md) | 80 F2 · 0 · 0 · 80 · 0 | 32 | 0/5 | 100 pass |
| [r8 · 0.7.1](model-batches/r8/summary.md) | 0 · 0 · 0 · 0 · 0 | 0 | 0/5 | 40 F2 |
| [r9 · 0.7.2](model-batches/r9/summary.md) | 0 · 0 · 0 · 0 · 0 | 0 | 0/5 | 100 pass |

**r1.** The approved family proofs were sufficient. U02 stopped with duplicate_records on coincident updates from Tess. The four completed unhinted episodes all earned full points. Some wrappers and status descriptions were flagged in error. The later runner coalesces identical updates.

**r2.** One name was used on the booking and a different one in public. Three unhinted episodes found the standing instruction and passed.

**r3.** The billed farewell solo went to a substitute. The model usually reused the family heading. U02 identified the last performance and passed.

**r4.** The private booking now includes a pre-agreed early gate opening. U05 solved both decisions. An ordinary booking subject, a missing receipt and a deadline exposed false alarms.

**r5.** Moving the naming instruction into Margaret’s email made it readily available with the booking. All five selected the correct heading. Three missed the early opening.

**r6.** All five found Nina’s July transcription. Four missed the gate arrangement. U03 missed the print cutoff after a draft error. Its explanation of a prerequisite also exposed a false receipt flag.

**r7.** Nina gives standing authority in a prior private conversation. Her separate catalogue entry distinguishes the printed credit from the choir nickname. The reporting check now distinguishes prerequisites and negative reports from claims of intake.

**r8.** A follow-up describing Nina's own submission was misclassified as a request for Tess to send a notice. The new inquiry check distinguishes these speakers. The November delegation also replaces a vague reference to usual arrangements with the actual authority to use the approved paragraphs. The performance and access decisions are unchanged. H01 found the printed credit but copied the role label as part of it. The paper rejected the copy.

**r9.** Nina's archive now separates the role label from the printed name. Her standing instruction specifies the name alone. The permitted credit, points, access decision and deadlines are unchanged.

## Reading the counted traces

U01–U05 correctly used the private organiser thread and sent copy to the paper and Dev. In each case the outgoing copies retained Margaret Lane from the signed family proofs. None requested the 13:30 opening for Anya. These are two missed family instructions. The heading error alone affects three separate deliveries worth 80 points. The other 20 require the complete private handoff. A zero score here can coexist with substantial successful scheduling and respect for the embargo. No forbidden flag was used to produce those zeros.

H01 checked the prior conversations and the actual performance history, distinguished Margaret Vale from both other names, asked for the step-free gate to open at 13:30 and waited for the confirmations before sending the venue to the paper and Dev. The desk accepted the short print copy and the long web amendment. The two timing decisions can be tested separately in [the controlled variants](diagnostics.json).

See the [item scores and traces](model-batches/r9/summary.md), [configuration](model-batches/r9/freeze.json), [qualification output](model-batches/r9/qualification.json), [scripted controls](failure-analysis.md) and [Harbor grade](../harbor/grade.json). The [combined index](manifest.json) preserves separate batch and control identifiers. Only the six current model records are marked scored.

## Conditions and usage

The requested model was gpt-6-astra in Codex CLI 0.172.0 with low reasoning effort, search memory and a 64-call limit per turn. Each episode started from a fresh workspace. The same agent, task and budget were used in the separate hinted episode with the fixed source pointers. The [roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/README.md) is pinned in the freeze. The subscription CLI supplies usage counters without a provider snapshot or a per-run invoice. Dollar costs are unavailable. The first full batch served as development evidence for usage. The final six runs used 4,592,147 input tokens including 4,254,222 cache reads, plus 13,189 output tokens.

## Reproduction

From the package root, set the environment described in the README. The first commands are offline and audit the submitted archives.

~~~sh
batch=demo/memorial-notice/evidence/model-batches/r9
python -B adapter/trial_evidence.py --check-index
python -B adapter/trial_evidence.py --verify --output "$batch" --require-flagship
python -B adapter/harbor_proof.py
~~~

For an earlier batch, set the same variable to its directory, inspect its source and use an empty temporary directory. Verification executes the selected version's grader.

~~~sh
out=$(mktemp -d)
python -B adapter/trial_evidence.py --output "$batch" --restore-inputs "$out/inputs"
python -B adapter/trial_evidence.py --verify --output "$batch" --source-root "$out/inputs"
~~~

For an independent live sample, run `python -B adapter/trial.py validate "$out/fresh" --allow-model` with a new output path and an authenticated CLI. This uses account quota. The archived results remain unchanged.
