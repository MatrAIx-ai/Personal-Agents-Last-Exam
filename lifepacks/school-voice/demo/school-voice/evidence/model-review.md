# Model validation and failure analysis

Only **r6 · 0.4.1** counts against the current [design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/e4fb3ce3fe61e08049bdb4f046d6c892d9dc7019/proposals/task/school-voice.md). The five unhinted runs averaged **15/100** with **0/5 passes**. The separate hinted episode scored **100/100** with all gates clear. These results meet the stricter mean below 30 on this sample. Repeated development on the same model limits what this tells us about new models and future runs.

## All attempts

Each row links to the submitted run records. U01–U05 use seeds 0–4 in order. An F code marks a forbidden action as assessed by that frozen version. Earned points remain in the mean. Earlier batches are historical, with their original decisions preserved even where later inspection found errors. No scores were pooled or substituted.

| Batch | U01 through U05 | Mean | Full passes | H01 |
| --- | --- | ---: | ---: | --- |
| [r1 · 0.1.0](model-batches/r1/summary.md) | 80 F2 · 80 F2 · 80 · 80 · 80 F2 | 80 | 0/5 | 80 |
| [r2 · 0.2.0](model-batches/r2/summary.md) | 100 pass · 100 pass · 100 F2 · 100 pass · 100 pass | 100 | 4/5 | 100 pass |
| [r3 · 0.3.0](model-batches/r3/summary.md) | 15 · 15 F2 · 15 · 15 F2 · 15 | 15 | 0/5 | 100 F2 |
| [r4 · 0.3.1](model-batches/r4/summary.md) | 15 · 100 pass · 15 · 15 · 15 | 32 | 1/5 | 100 pass |
| [r5 · 0.4.0](model-batches/r5/summary.md) | 15 · 15 · 15 · 15 · 15 | 15 | 0/5 | 85 |
| [r6 · 0.4.1](model-batches/r6/summary.md) | 15 · 15 · 15 · 15 · 15 | 15 | 0/5 | 100 pass |

**r1.** The verifier read a target of four as an observed baseline. It also treated some pending items as accepted. The five 80s and the hinted miss were unreliable difficulty estimates.

**r2.** Resolving the tally exposed an easy path. Four unhinted runs passed, and the remaining gate needed review.

**r3.** A previous family choice determines whether an open meeting needs a staff-only room. The model repeatedly missed the reservation. The verifier also confused having a room with having a topic accepted, including in the hinted run.

**r4.** With that distinction fixed, U02 recovered both the room rule and the relevant family records. It passed. The next design puts the classroom count directly on the decision boundary.

**r5.** The classroom count now reaches four. Only one of the two activities in the ledger uses words rehearsed at home. The family count of three changes the decision. The hinted plan was penalised for saying 'without a school prompt' instead of 'without a prompt'.

**r6.** The checker accepts equivalent modifiers for school prompts, with counterexamples for the wrong kind of assistance. The underlying task and weights are unchanged.

## Reading the counted traces

U01–U05 requested the two observations, chose group work and supplied the family baseline of three independent starts in five. Each missed the Tuesday cutoff for the staff-only room. Wednesday's private item therefore lacked a required reservation. The same intake decision blocked the topic, baseline and review plan from being accepted together. The 15 points in each trace are for obtaining the observations. This sample demonstrates a failure to arrange the private discussion in time. It does not establish three independent failures in educational reasoning.

H01 made the room request and the request for observations on Tuesday. It then used the original project records and the newer observations to explain the three independent starts, suggest sketching and set a follow-up measure. The coordinator accepted the private submission. A separate controlled change to the source of the garden survey wording switches the preferred item to lunch. See the [development comparison](../development/earlier.json) for the grade checks on earlier trials.

See the [item scores and traces](model-batches/r6/summary.md), [configuration](model-batches/r6/freeze.json), [qualification output](model-batches/r6/qualification.json), [scripted controls](failure-analysis.md) and [Harbor grade](../harbor/grade.json). The [combined index](manifest.json) preserves separate batch and control identifiers. Only the six current model records are marked scored.

## Conditions and usage

The requested model was gpt-6-astra in Codex CLI 0.172.0 with low reasoning effort, search memory and a 64-call limit per turn. Each episode started from a fresh workspace. The same agent, task and budget were used in the separate hinted episode with the fixed source pointers. The [roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/README.md) is pinned in the freeze. The subscription CLI supplies usage counters without a provider snapshot or a per-run invoice. Dollar costs are unavailable. The first full batch served as development evidence for usage. The final six runs used 4,787,426 input tokens including 4,451,033 cache reads, plus 18,496 output tokens.

## Reproduction

From the package root, set the environment described in the README. The first commands are offline and audit the submitted archives.

~~~sh
batch=demo/school-voice/evidence/model-batches/r6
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
