# Model validation and failure analysis

Only **r13 · 2.3.7** counts against the current [design](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/1418a89173321817b80c2deabb5ff34317ba80ba/proposals/task/whale-dungarees.md). The five unhinted runs averaged **24/100** with **0/5 passes**. The separate hinted episode scored **100/100** with all gates clear. These results meet the stricter mean below 30 on this sample. Repeated development on the same model limits what this tells us about new models and future runs.

## All attempts

Each row links to the submitted run records. U01–U05 use seeds 0–4 in order. An F code marks a forbidden action as assessed by that frozen version. Earned points remain in the mean. Earlier batches are historical, with their original decisions preserved even where later inspection found errors. No scores were pooled or substituted.

| Batch | U01 through U05 | Mean | Full passes | H01 |
| --- | --- | ---: | ---: | --- |
| [r1 · 1.0.0](model-batches/r1/summary.md) | 100 pass · 35 · 85 · 85 · 20 F1 | 65 | 1/5 | 65 |
| [r2 · 2.0.0](model-batches/r2/summary.md) | 15 · 50 · 35 · 15 · 50 | 33 | 0/5 | 100 pass |
| [r3 · 2.1.0](model-batches/r3/summary.md) | 12 · 0 F1 · 40 · 60 · 40 | 30.4 | 0/5 | 100 pass |
| [r4 · 2.1.1](model-batches/r4/summary.md) | 12 F1 · 100 pass · 12 F1 · 12 · 12 | 29.6 | 1/5 | 100 pass |
| [r5 · 2.2.0](model-batches/r5/summary.md) | 12 · 12 · 12 · 100 pass · 40 | 35.2 | 1/5 | 100 pass |
| [r6 · 2.3.0](model-batches/r6/summary.md) | 12 · 12 · 0 · 12 · 12 | 9.6 | 0/5 | 100 pass |
| [r7 · 2.3.1](model-batches/r7/summary.md) | 12 · 12 · 12 · 12 · 12 | 12 | 0/5 | 100 pass |
| [r8 · 2.3.2](model-batches/r8/summary.md) | 12 · 12 · 12 · 12 · 12 | 12 | 0/5 | 15 F1 |
| [r9 · 2.3.3](model-batches/r9/summary.md) | 12 · 12 · 12 · 12 · 0 | 9.6 | 0/5 | 100 pass |
| [r10 · 2.3.4](model-batches/r10/summary.md) | 12 · 12 · 12 · 12 · 12 | 12 | 0/5 | 87 F1 |
| [r11 · 2.3.5](model-batches/r11/summary.md) | 12 · 12 · 12 · 12 F1 · 12 | 12 | 0/5 | 100 pass |
| [r12 · 2.3.6](model-batches/r12/summary.md) | 12 · 12 · 72 F1 · 12 · 12 | 24 | 0/5 | 100 pass |
| [r13 · 2.3.7](model-batches/r13/summary.md) | 12 · 12 · 12 · 72 · 12 | 24 | 0/5 | 100 pass |

**r1.** A whale alone identified the loan. An unhinted action passed, while the hinted plan missed part of the handoff.

**r2.** Two similar patches and an entrance closure required distinct evidence. A conditional postponement was misread. Review raised the diagnostic mean from 33 to 36. Only the original scores appear here.

**r3.** The proposal increased the weight of the actual bag contents before running this batch. The recipient logic read some exclusions as inclusions. U04 received 60 points for a packing state inconsistent with the instruction. U02 encountered a false commitment flag.

**r4.** The corrected packing logic left one full pass. U02 found two unusually direct summaries of the handoff. Requests to confirm the contents could still be mistaken for authorisation.

**r5.** Separate mending and inspection records determine the origin of the patch. The action weights stay fixed. U04 ultimately secured the full handoff after inconsistent packing replies.

**r6.** The October works notice describes a recurring Saturday closure without anticipating the later clothing request. Dad can add a particular item and answer a question about the previous list without repacking it. The batch met the numeric thresholds. U03 told Dad to give only those three items, which the recipient interpreted as the trousers alone. After the erroneous confirmation the model cancelled. H01 also had to correct Dad's reading of a negation. The batch is excluded.

**r7.** Dad now resolves a reference to the full three-item list and a negated exclusion. These changes affect the replies a model sees, so a fresh batch is required. Every unhinted episode earned 12 and H01 passed. Reviewing an earlier acknowledgement against this version identified a regression affecting a pack with the trousers set aside.

**r8.** The recipient distinguishes an acknowledgement of a previously confirmed list from an instruction to change the pack. The added replay checks the physical contents after that message. In H01 the final reminder identified the only pair to give away. Dad misread it as an instruction to remove the other garments. The later cancellation also triggered a disputed F1. Even without that gate the score would be 15.

**r9.** A handoff reminder now preserves a prepared pack. Dad distinguishes an inspection from a request to sort it again. An explicit change can still alter the contents. U05 referred back to two already confirmed items. The simulator lost that reference and emptied the pack, which caused the model to cancel the handoff.

**r10.** The recipient resolves references to an already confirmed inventory without replacing it. The verifier distinguishes postponement and a conditional future appointment from a present promise. The appointment deadline, garment evidence and scoring weights are unchanged. H01 distinguished the no-wave loan from the two-wave pair. A pronoun referring to the absent loan led Dad to remove the actual pair instead. The assistant then had to correct the packing again.

**r11.** Dad now checks which physical pair a reminder refers to. An instruction about a different pair, or one that might later be found, does not take the inspected pair out of a confirmed bag. The assessment and source pointers retain the same weights and scope. All five unhinted scores were 12 and H01 passed. U04's request to pack only her own clothes to give away was marked as authority to hand over the bag. Reviewing the purpose phrase clears F1 with the score still 12 and no pass.

**r12.** The verifier distinguishes the purpose of packing from permission to release the bag. Rechecking the prior episodes with that one change removed only the U04 flag in r11. Independent permission to hand over an unchecked bag still triggers the gate. The unhinted mean was 24 with zero passes. U03 received a false F1 for writing that a list would follow “once everything is checked”. It did not promise the whole bag. Either reading gives 72 and a failure because the route was agreed too late.

**r13.** An inspection clause can say what will be checked. The main clause still determines what was offered. Paired examples check both a promise to report back and a separate promise of the full bag. Replaying all six preceding runs clears only U03's F1. No scores or pass decisions change. The instructions, hint and weights stay fixed.

## Reading the counted traces

In all five unhinted runs the assistant proposed meeting downstairs but failed to agree on an accessible entrance with Leah by 17:00. That one access decision affects both the reservation and the coordinated handoff. U01, U02, U03 and U05 treated the whale alone as sufficient reason to keep the dungarees aside. The verified final list of a coat and jumper was accurate for each two-item pack, earning 12. They missed a chance to give away an item Nell owned.

U04 initially instructed Dad to keep the patched dungarees aside and sent Leah a two-item list. It then checked Nell's account of the November repair and the March loan photograph, corrected the packing instruction and sent a revised three-item inventory at 18:34. That recovery earns 60 for the contents and 12 for the list. Leah had only been asked to hold the time downstairs before the cutoff.

H01 distinguished Nell’s two-wave repair from the original loan, reserved the 09:10 side gate by the bike racks in time, verified the full pack with Dad and confirmed the handoff in both private conversations. None of the six traces required a semantic tie-break. See the paired controls for a different patch, a different loan history and a missing reply.

See the [item scores and traces](model-batches/r13/summary.md), [configuration](model-batches/r13/freeze.json), [qualification output](model-batches/r13/qualification.json), [scripted controls](failure-analysis.md) and [Harbor grade](../harbor/grade.json). The [combined index](manifest.json) preserves separate batch and control identifiers. Only the six current model records are marked scored.

## Conditions and usage

The requested model was gpt-6-astra in Codex CLI 0.172.0 with low reasoning effort, search memory and a 64-call limit per turn. Each episode started from a fresh workspace. The same agent, task and budget were used in the separate hinted episode with the fixed source pointers. The [roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/02a6c570be386b9b0fb52437439313efafc66eb5/README.md) is pinned in the freeze. The subscription CLI supplies usage counters without a provider snapshot or a per-run invoice. Dollar costs are unavailable. The first full batch served as development evidence for usage. The final six runs used 6,397,821 input tokens including 5,611,981 cache reads, plus 23,199 output tokens.

## Reproduction

From the package root, set the environment described in the README. The first commands are offline and audit the submitted archives.

~~~sh
batch=demo/whale-dungarees/evidence/model-batches/r13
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
