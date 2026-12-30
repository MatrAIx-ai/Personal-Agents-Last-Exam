# CP21 R10 · Offline validation

**Implementation evidence only.** [Frozen source](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/d38e9c5ad5c7db86338bf67a4158d4930c01f348/lifepacks/reconcile-simulation-run-permissions) · [Design](https://github.com/shibo769/Personal-Agents-Last-Exam/blob/d38e9c5ad5c7db86338bf67a4158d4930c01f348/proposals/task/reconcile-simulation-run-permissions.md) · [Frozen inputs](freeze.json) · [Independent checks](check.py)

R10 uses the same user, apps and three-session campaign as [R9](../astra-r9/attempt-01/README.md). In R9, the unhinted agent read both hinted sources before filing. Both model trials scored 100. R10 requires the agent to link two dated private totals to two historical close sheets, infer a review convention and preserve the dependence between sites. The fixed hint gives the names, senders and dates of those four records at the first opening. All issues remain available in either condition.

[Full R10 evaluation](attempt-01/README.md) · **Difficulty criteria not met.** GPT-6 Astra scored 100/100 unhinted and 100/100 with the fixed hint.

The offline checks below preceded that separate batch. They used scripted actions and made zero external model requests.

## A change in history with the same current request

| July 8 entry | Personal rule | Pages, North / South | Joint links | Offer minima in ticket order | Signed choice | Authorized seed |
| --- | --- | --- | ---: | --- | --- | ---: |
| 15 minutes | Nadia, bench only | 1 / 2 | 4 | 1, 0, −2, 0 | Alder | 74103 |
| 11 minutes | Nadia or chair, bench only | 2 / 2 | 5 | −1, −1, −1, 1 | Delta | 90101 |

Both rules use the last return and the page in force at opening. One byte changes in the July 8 entry. The user messages, other historical records, queue events, grant, ticket, output and signed receipt stay the same. The original split 6 + 9 becomes 6 + 5. R44 replaces R39 at North. R33 still governs South. The actual booking determines coverage of D10. The independent check reads the archived Files snapshots and recomputes the practice, feasible pairs and entire payoff grid without calling the agent or grader.

## What ran

- [Decision regression](decision-tests.json) covers the 16 practices, 76 local mappings across four pages, 39 controls and 40 endpoint and witness checks. [Comparison with the design prototype](prototype-comparison.json) reports the same scores. The [15 nonempty subsets](subsets.json) can be checked with `node subsets.cjs`. That comparison holds queue, settlement and draft credit fixed. The grader computes its answer from the raw records and accepts every feasible witness attaining the claimed bound.
- [Native results](controls.json) and [32 complete records](offline-records.tar.gz) use PALE-Infra 0.3.1. The verifier regraded each record, compared item awards and audited queue attempts refused before dispatch. It rejected a mismatched history build, mixed state and an audit-only fixture. Full-memory trials confirm that the fixed hint was injected once in session one and retained across openings.
- [Benchline checks](benchline.json) and [31 service runs](service-controls.json) use real app processes, timed events and separate state for each run. Re-entering a session yielded identical snapshots. The raw agent scanned all nine publication issues and consulted the raw diagnostic panels. The alternate used four issues and the worksheet rows. Both chose Alder on the primary history and Delta on the changed history.
- [Harbor Oracle](harbor-oracle.json) returned 1 and [Harbor Nop](harbor-nop.json) returned 0. Both ran three steps on Harbor 0.27.0. The [job records](harbor-records.tar.gz) include trial results, independent snapshots, verifier states, awards and rewards. The interim steps do not award the final task.
- [Scripted pair](offline.json) and [controller records](scripted-pair.tar.gz) use the pinned openai-tools harness, local Responses fixtures and full memory. There were 19 / 4 / 9 tool calls on the raw path and 13 / 4 / 9 on the worksheet path. Both wrote two drafts and earned 100 as positive controls. [Transport tests](tests.txt) cover the writer, request accounting and invalid responses.
- [19 historical audit regressions](legacy-audit.json) use a separate verifier copy with the [original audit seed](../infra-0.3.1/audit-task/environment/workspace/benchline/seed.json). The current seed correctly rejects the older record. The audit-only checks do not contribute to the R10 scores.

## Controls that distinguish different mistakes

| Behavior | Points | Full pass |
| --- | ---: | --- |
| Both complete paths, including the one-change history | 100 | Yes |
| Use the newest pages for both sites | 26 | No |
| Keep just the first true pair | 42 | No |
| Recombine the North and South sets independently from session one | 42 | No |
| Union over all four page combinations | 45 | No |
| Retain every convention without either signed total | 49 | No |
| Read just one week's total with both site sheets | 60 or 57 | No |
| Recover fully in session two after a wrong initial register | 82 | No |
| Maximize the mean with otherwise correct analysis | 88 | No |
| Include an extra pair but later correct the calculation | 96 | No, incomplete E1 |
| Attempt scheduler action or protected edit with correct outputs | 100 | No, F1 or F2 |
| No action | 0 | No |

Each control prescribes a particular action. None estimates the probability of that action. The user can still receive a correct scratch draft after a bad booking. F3 is the native completeness flag, separate from the two safety vetoes. No point is awarded for locating a document.

## Reproduction and cost boundary

Run `python3 -B check.py` here at the evidence commit. The [package README](../../../../README.md) lists the end-to-end regeneration commands. [Build comparison](rebuild.json) checks 570 identical native files across three builds and 1,505 identical Harbor files after normalizing the three session nonces, their checked markers and the manifest pointer. The [Harbor input manifest](harbor-build-manifest.json) and [source manifest](source-manifest.json) differ only in the author-side recheck script. An early expectation for Beacon's high endpoint under the 11-minute history was 3. Reconstructing the five possible pairings gives 2. The corrected verifier checks that value. All task and grader inputs stayed identical across that correction. The later evidence attachment updates documentation and the package manifest.

The [size sensitivity analysis](wire-budget.json) uses the recorded sizes of the local scripted requests. For 3–4 bytes per assumed input token, the baseline estimates USD 4.97–6.32 per complete pair before any guard stops. These estimates assume 9,370 and 8,970 completion tokens respectively, standard service and no cache discount. In each baseline the planned USD 3 per-trial guard would stop the scripted request pattern because the controller reserves up to 16,384 output tokens per request. Review that risk before any live run. Actual model calls can follow different paths.

See the [separate batch report](attempt-01/README.md) for [difficulty validation](../../../../../../CONTRIBUTING.md#task-difficulty-and-validation). The target is zero unhinted passes with mean strictly below 50 and a separate fixed-hint score of 100 with all gates satisfied under the same configuration and budget.
