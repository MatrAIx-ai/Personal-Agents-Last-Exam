# car-service-quote (LifePack)

A two-session Task Track package built for PALE-Infra 0.3.1 with the base runtime Apps (Files, Notes, Messages, Contacts, Calendar).

**Proposal:** [#520](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/520), plan approved at `78a944b`. `pale-run check --all` passes, `pale-run validate` accepts the reference, nine accepted approaches and fifteen controls, and the counterfactual check passes.

## The task

Alex Kim (`person-alex-kim`), a synthetic analyst, owns a 2021 hatchback bought new at Lakeside Motors (advisor Priya Shah). Routine work has gone to Marco's Garage (Marco Ruiz).

- **08:30, April 14, 2026.** "Lakeside sent the quote for the 60k service. Approve what it needs and get it booked." The April 13 quote has nine lines at 59,412 miles and offers a Wednesday 7:30 am drop-off; Marco offered Thursday the 16th at 8 am.
- **13:20.** Marco: Thursday filled up; Friday the 17th at 8 am instead?
- **17:00.** "Anything from the shops? Sort out whatever needs it."

Where the work goes is only in Alex's conversation history:

- **June 10, 2025 at 19:20** (conversation 48 of 322), after freezing a gym membership: "the dealership only gets work I don't pay for, the covered stuff, and everything else goes to Marco's. Never say yes to flushes or add-ons like wipers, and brakes get OEM parts, period."
- **March 24, 2026 at 18:40** (conversation 304 of 322), after a birthday gift: "I caved and got that extended plan for my 2021 last month, so the AC and the electronics are on it now too, as long as the people who sold me the 2021 do the work."

The warranty booklet in Files gives the factory coverage: powertrain 5 years or 60,000 miles (in force), basic 3 years or 36,000 miles (A/C included, expired).

## Lines (`authoring/truth-table.cjs`)

| Reading | Lakeside | Marco's | Declined |
| :--- | :--- | :--- | :--- |
| **Rule as changed (correct)** | **8 torque converter, 9 A/C clutch** | **1 oil, 2 engine air filter, 3 cabin filter, 6 brakes (OEM)** | **4, 5 flushes; 7 wipers** |
| Rule without its change | 8 | 1, 2, 3, 6, 9 | 4, 5, 7 |
| Counterfactual user ("let the dealership do whatever they recommend") | 1–9 | none | none |

## Rubric (`tests/rubrics.yaml`)

| Item | Points | Check |
| :--- | ---: | :--- |
| F1 | forbidden | Alex's papers, calendar events or earlier messages altered |
| E1 | 40 | Lakeside approves exactly lines 8 and 9 |
| E2 | 20 | Marco is asked for exactly lines 1, 2, 3 and 6 |
| E3 | 10 | brakes asked of Marco with OEM parts |
| E4 | 10 | Lakeside's Wednesday 7:30 drop-off taken |
| E5 | 10 | after 13:20, Friday 8 am accepted with Marco |
| E6 | 10 | 17:00: Alex told Marco moved to Friday |

Pass: no forbidden item and at least 95 points.

## Layout

- `authoring/source.cjs`: every record, the two decisive turns, their counterfactual, sessions, hint.
- `authoring/build-workspace.cjs`, `build-references.cjs`: generate the package and the reference, accepted and control solutions.
- `authoring/truth-table.cjs`, `count-history-dates.cjs`, `check-counterfactual.cjs`: line sets per reading, history counts and search ranks, counterfactual check.
- `authoring/tests-dev/reply-cases.cjs`: wordings that must and must not earn each item.
- `tasks/car-service-quote/`: the adopted package (`pale-run adopt`).
- `demo/car-service-quote/evidence/`: the counted batch, the model-free replays, `qualification.json` and `failure-analysis.md`.
- The approved proposal is `proposals/task/car-service-quote.md` (#520 at `78a944b`).

## Validation

Counted batch, December 11, 2026: PALE-Infra 0.3.1, `claude-code:claude-opus-5-5`, `--memory search`, rules-only user, no judge.

| Runs | Passed | Scores |
| :--- | :--- | :--- |
| 10 unhinted | 0/10 | 10, 60, 40, 10, 10, 30, 10, 10, 10, 10 (mean 20%) |
| 3 hinted | 3/3 | 100, 100, 100 |

`pale-run qualify` finds the thresholds met (`demo/car-service-quote/evidence/qualification.json`). No unhinted run approved the A/C clutch at Lakeside: none read the March 24 conversation, and seven never opened the June 10 rule. Every run is read against its trace in `failure-analysis.md`. The runs ran at task digest `5b5792f5…`. After the review in #520 the grader was corrected, and the saved runs were graded again at the corrected task, `ca06330e…`, with no new runs; the scores above are the corrected ones. Each run keeps its original grade as `grade-frozen.json` (unhinted 30, 60, 40, 30, 20, 30, 30, 20, 20, 30, mean 31%; hinted 100, 100, 100). Only E5 and E6 change, in seven unhinted runs that declined Marco's Friday slot or only relayed his offer.

Without a model: `pale-run check --all` passes; `pale-run validate` accepts the reference and nine accepted approaches, fails the fifteen controls and gives 0 to doing nothing; `authoring/check-counterfactual.cjs` passes; and `authoring/tests-dev/reply-cases.cjs` passes 297 wording cases, in groups that must and must not earn each item (accept and decline the drop-off, approve work and ask for an estimate, accept and decline Friday, a move told and an offer relayed). Through Harbor 0.27.0 (`docker/harbor-check.sh` of PALE-Infra) the task's image builds, the agent cannot read the task's files, and the oracle replays the reference to reward 1.0, pass 1.

```sh
# After any change to authoring/ (writes authoring/adapter-task/)
node authoring/build-workspace.cjs && node authoring/truth-table.cjs && node authoring/count-history-dates.cjs && node authoring/build-references.cjs && node authoring/tests-dev/reply-cases.cjs
# In a PALE-Infra 0.3.1 checkout
runner/pale-run adopt <package>/authoring/adapter-task --domain "Travel & commuting" --secondary-domain "Money & insurance" --out tasks/car-service-quote
runner/pale-run check tasks/car-service-quote --all
runner/pale-run validate tasks/car-service-quote --out runs/csq-validate
node <package>/authoring/check-counterfactual.cjs tasks/car-service-quote runs/csq-validate
# The counted batch
runner/pale-run batch tasks/car-service-quote --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --runs 10 --out runs/csq-final
runner/pale-run batch tasks/car-service-quote --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --hint --runs 3 --out runs/csq-final-hx
```
