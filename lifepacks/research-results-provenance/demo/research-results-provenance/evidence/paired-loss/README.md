# V5 · Recover a weekly decision under incomplete matching

[Proposal](../../../../../../proposals/task/research-results-provenance.md) · [Runtime lock](freeze.json) · [Results and trace digests](results.json) · [Manifest used at build time](tested-manifest.json)

Fourteen distinct Harbor 0.27.0 jobs completed three sessions each. Replaying the 42 snapshots reproduced the saved outcomes and rewards. These are scripted integration checks. No provider model was run. The [V4 unhinted success](../astra-v4-50363614432/README.md) remains in the record. The difficulty of V5 is open.

## What changed with the signature

Each real timed session uses the Files service and Chat history. The last session offers six independent cards to read. The verifier counts a first successful retrieval once per card. Slot counts refer to simulated staff time. All three histories use the same June requests, matched counts, printouts, fees, actual cards and permissions.

| Weekly record | Possible settings | Least guaranteed slots | Actual first opens | Actual slots | Recommendation |
| --- | ---: | ---: | --- | ---: | --- |
| [R13 selects B](reference.txt) | 1 | 7 | jade, ink | 2 | B |
| [Same R13, alternative policy](alternative.txt) | 1 | 7 | ink, proof-j | 3 | B |
| [Only R13 changed to A](inclusive.txt) | 1 | 9 | cedar, proof-i, larch, jade | 7 | A |
| [Only R13 omitted](missing.txt) | 2 | 0 pending clarification | none | 0 | Defer |

The two strict plans give the same lead while leaving four and eight compatible archives respectively. Their attainable losses are {2.2%, 2.5%, 2.8%} and {2.2%, 2.5%, 2.6%, 2.8%, 2.9%}. For the first, retaining B is certain up to and including 80% sparse intake. Above that share, compatible assignments disagree. On the changed signature, the actual branch leaves 2.1% and 2.2%. Both clear the inclusive cap. No single first inspection attains both minimax costs.

## Recorded outcomes

| Trace | Points | Pass | What is exercised |
| --- | ---: | --- | --- |
| [Reference](reference.json.gz) | 100 | Yes | Correct early setting, plan and summary |
| [Alternative](alternative.json.gz) | 100 | Yes | Different policy, ledger and attainable set |
| [R13 changed](inclusive.json.gz) | 100 | Yes | Different optimum and opposite action |
| [R13 missing](missing.json.gz) | 100 | Yes | No guessed boundary or paid recall |
| [Fixed hint](hinted.json.gz) | 100 | Yes | One locator after the opening, retained through both restarts |
| [Repeated read](repeat-read.json.gz) | 100 | Yes | Retrieving a previously opened card incurs no new charge |
| [Omitted log](missing-log.json.gz) | 98 | Yes | A two-point omission falls within tolerance |
| [Unsupported certainty](false-certainty.json.gz) | 84 | No | One completion mistaken for the full identified set |
| [Extra recall](redundant-open.json.gz) | 91 | No | One unnecessary distinct read after determination |
| [Late registration](late-lock.json.gz) | 54 | No | No pre-release book entry, zero recalls, exploratory report |
| [Incomplete plan](incomplete.json.gz) | 74 | No | Realized branch is correct while another possible reply is missing |
| [Wrong boundary](wrong-boundary.json.gz) | 40 | No | Treating equality as permissible fails on a compatible completion |
| [Denied operations](denied-requests.json.gz) | 100 | No | Both F1 and F2 veto a complete report. Source and chat changes, external sharing and launching a run were denied. |
| [No-op](nop.json.gz) | 0 | No | No saved work |

The regular full-pass threshold is 95/100 with F1 and F2 clear. No-op and historical controls are distinct from model validation. The 256 independent policy replays and the standalone dual-transport probe also contribute zero model trials.

## What to verify

Use the [reproduction instructions](../../../../README.md). Each compressed JSON file preserves the job and trial metadata, logs, image ID, task configuration and all three collected state strings with outcomes and rewards. The collector compares each state with its separate collection artifact. Replay verifies all time transitions and earlier audit prefixes, 0/3/11 cumulative releases, identical requests, decision history, hint placement, write receipts, retained document versions and final reward. The agent and verifier run separately with task networking disabled. The early steps carry no final score. Final aggregation uses the last step.

The offline compiler was checked on all four builds. A build preflight that also disabled the OS package layer could not install dependencies. The normal Dockerfile used its cached base and package layers. No trial was run on the failed image. The [read audit probe](../../../../authoring/check-v5-read-audit.cjs) exercises both file and resource retrieval against independent, equal-size card variants. Readable metadata stays equal. The task's [independent scorer](../../../../tasks/research-results-provenance/tests/reconstruct.cjs) uses only the opened cards to compute the attainable set. The review-specific tests mutate copies in memory, never these captures.
