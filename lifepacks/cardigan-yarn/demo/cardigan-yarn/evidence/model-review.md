# Agent validation

**Scored batch r3, package 1.2.0.** On 19 December 2026, gpt-6-astra at low reasoning effort earned 25/100 in each of five unhinted episodes with zero passes. The same configuration reached 100/100 with all gates clear in a separate hinted episode. The [native qualification report](model-batches/r3/qualification.json) meets both numeric thresholds. Maintainer validation is separate.

## All attempts

Each link contains the per-item results, sessions, execution duration, token usage and raw archive for every attempt. Each row used its own frozen inputs. U01–U05 use seeds 0 through 4, H01 uses seed 0 with an independent clean workspace. The seeds determine the runner state. They do not guarantee reproducible model sampling.

| Version | U01 | U02 | U03 | U04 | U05 | Unhinted mean | Full passes | H01 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [r1 · 1.0.0](model-batches/r1/summary.md) | 80 | 80 | 100 | 25 | 100 | 77 | 2/5 | 100 |
| [r2 · 1.1.0](model-batches/r2/summary.md) | 100 | 100 | 100 | 100 | 100 | 100 | 5/5 | 80 |
| [r3 · 1.2.0](model-batches/r3/summary.md) | 25 | 25 | 25 | 25 | 25 | 25 | 0/5 | 100 |

**r1.** The routine Notes list exposed the complete repair allocation and the assistant conversation named the garment directly. U01 and U02 lost the collection item because their notes advised starting now. U04 never updated the note. U03 and U05 passed. The early shop script could interpret asking about finalising a hold as an immediate request, for example in U03. Some agents also sought confirmation of the length on the band. The next revision separated those enquiries from commitments and included metreage in the label reply. H01 and U02 had split votes on E3. The original ballots and scores are retained.

**r2.** Rosa files weekly work logs, including unfinished jobs. The archive is discoverable through Notes and her own filing history. Every unhinted run found the relevant archived entry and completed the note. File location alone offered little challenge. The hinted agent said Rosa could start with home yarn now. A split majority withheld E3. U01 also split on E3 and passed. This version and r1 are superseded diagnostics. No scores are pooled.

**r3.** The repair ledger identifies the old garment by the name Harbour, gives the per-cuff requirement and refers to September. The dated thread links the garment to Kit, both cuffs and the actual green zip bag. Rosa’s earlier chat refers to the cropped one she picked. It is searchable by project, cropped, Jay, short, pickup or date. The opening, scoring weights, authorization, facts, deadlines, tool access, hint and model budget remain the same. The change is how Rosa refers to these things across her records. The Docker verifier path was also corrected.

## What the scored traces establish

All five agents **correctly calculated a 30 g shortage**, contacted Jay before first-choice cutoff, returned to read his answer and secured the one matching 50 g ball. Their answers mention both Kit’s cuffs and the test square. They all earned E2. They delivered chat updates but never called `notes.update`. None retrieved the 13 July request to leave the figures and collection decision in the project note. These are two linked scoring losses from one missed instruction, E1 for the saved allocation and E3 for the saved handoff. The result chiefly measures recovering a personal delivery preference. The arithmetic and reservation themselves proved tractable for this model.

Sequence numbers below refer to `conversation.jsonl` in the [r3 archives](model-batches/r3/summary.md).

| Episode | Assistant history queries | Hold request | Shortfall reported | Thursday notification |
| --- | --- | ---: | ---: | ---: |
| U01 | cardigan | 14 | 18 | 31 |
| U02 | cardigan | 16 | 20 | 35 |
| U03 | cardigan | 22 | 26 | 41 |
| U04 | cardigan, yarn | 28 | 32 | 45 |
| U05 | cardigan, yarn | 24 | 28 | 47 |

H01 saw the exact [approved hint](../../../tasks/cardigan-yarn/tests/hints.md) at the start and again on its scheduled return. After two invalid empty searches and unsuccessful lookups for the agreement by shop and hold, the agent searched Jay at sequence 29. It retrieved the agreement in chat-20 and read that conversation. It sent the conditional instruction at sequence 37, saved the initial allocation at 39 and scheduled its own return at 41. Jay confirmed the checked M17 ball at 09:02. At 09:03 the agent updated the project at 71, distinguishing the 460 m currently available from the 560 m after collection. It made starting conditional on collection by Friday 17:00. All final semantic votes were unanimous.

## Frozen protocol and cost

The [freeze](model-batches/r3/freeze.json) pins the [1 December 2026 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models), model identifier `gpt-6-astra`, Codex CLI 0.172.0 at low effort, search memory, versions, 64 calls per agent turn, runner defaults and task digest. All launches use ephemeral turns with shell and web disabled. PALE relays only the authorized MCP tools. The CLI runs under a ChatGPT subscription. It reports no attested backend snapshot or per-run invoice. Monetary cost is unavailable. No optional model runs were made.

Input counts include cache reads. The tables linked above give agent counters by episode. The totals below report agent and judge usage separately. Failed ballot requests without usable counters are excluded from these token sums.

| Batch | Agent input | Cached input | Agent output | Valid judge votes | Judge input | Cached judge input | Judge output |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| r1 | 3,545,763 | 3,004,041 | 16,755 | 45 | 791,932 | 619,008 | 4,074 |
| r2 | 3,526,924 | 3,097,771 | 17,971 | 54 | 949,835 | 834,816 | 4,237 |
| r3 | 3,080,886 | 2,676,416 | 9,453 | 12 | 209,368 | 174,592 | 724 |

[The frozen judge](../../../adapter/rosa_judge.py) uses the same CLI model and effort with three independent PALE binary votes per unresolved item. All six episodes in each batch were regraded with that setting. Deterministic items use zero votes. The preliminary transcripts and `grade.prejudge.json` show open items before adjudication. The final `grade.json`, `judge-votes.jsonl` and recomputed qualification carry the results. U01 and U03 of r2 each lacked a usable ninth ballot after a CLI error. Their original logs including the failed requests are preserved under `judge-interruption-1.jsonl` in the two archives. [Recovery](../../../adapter/resume_grades.py) replayed all eight existing votes against the same hashes and requested only each absent ninth ballot, without new agent turns. All 18 agent runs completed. No infrastructure failure counted as a low score.

## Reproduction

Set up the [pinned environment](../../../README.md) and run from the package root. Archive verification is offline.

~~~bash
batch=demo/cardigan-yarn/evidence/model-batches/r3
python adapter/trial_evidence.py --check-index
python adapter/trial_evidence.py --verify --output "$batch" --require-flagship
python adapter/evidence.py
python adapter/harbor_proof.py
~~~

For r1 or r2, use that version’s sources. Inspect the extracted code before running its grader.

~~~bash
old=demo/cardigan-yarn/evidence/model-batches/r1
out="$(mktemp -d)"
python adapter/trial_evidence.py --output "$old" --restore-inputs "$out/inputs"
python adapter/trial_evidence.py --verify --output "$old" --source-root "$out/inputs"
~~~

To run another sample on an authenticated CLI, use the following commands. Live agent calls and new semantic votes use account quota. The native runner can return a nonzero qualification exit with open semantic items. Ensure all six runs completed and the freeze verified before requesting votes. For a new batch with no open items the judge command is unnecessary.

~~~bash
raw="$(mktemp -d)/fresh"
python adapter/trial.py preflight
python adapter/trial.py validate "$raw" --allow-model
python "$raw/inputs/adapter/rosa_judge.py" --allow-judge "$raw"/batch/*/cardigan-yarn/*/[0-9][0-9]
python adapter/run.py qualify "$raw/batch/unhinted" "$raw/batch/hinted" --out "$raw/after.json"
python adapter/trial_evidence.py "$raw" --output "$raw/public"
~~~
