# Range reset evidence: reviewer results

## December 14 dated study-brief series: current qualification

Iris's September 23 Files brief defines her existing “keep an eye on” delegation inside a chronological series of 18 study briefs. The [frozen source patch](experiments/desk-series-source-20261214.patch) records the exact revision at scratch commit `4818831`. The repeated hint names only dated Mail, Notes, Files and Tasks records; it gives no action or answer. Six local reference, alternative, negative and no-op controls pass. The adopted PR source and frozen scratch task directory are byte-identical; the [package-equivalence audit](experiments/desk-series-package-equivalence-20261214.json) finds 1,241 of 1,241 ordinary generated files identical in both hinted and unhinted modes. The generated build records for [hinted](experiments/pale434-desk-series-hinted-build-20261214.json) and [unhinted](experiments/pale434-desk-series-unhinted-build-20261214.json) are retained.

Harbor 0.27.0 ran listed `gpt-6-astra` with Codex 0.177.1 and low reasoning effort. Five independent, fresh unhinted runs on the same frozen source scored **8, 8, 8, 8, 8/20**: **0/5 full passes; mean 40%**. All completed three sessions, with zero errors, cancellations or retries and both forbidden gates clear. The [unhinted job](runs/pale434-desk-series-gpt6-unhinted-frozen.tar.gz), [original job result](runs/pale434-desk-series-gpt6-unhinted-frozen-job-result.json), per-run outcomes below, and [15-snapshot state audit](experiments/pale434-desk-series-gpt6-unhinted-frozen-state-audit.json) preserve the complete evidence.

| Unhinted trial | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| `3b98o73` | 8/20 | No | [original outcome](runs/pale434-desk-series-gpt6-unhinted-frozen-pale434-desk-series-unhinted__3b98o73-outcome.json) |
| `GJpvrwn` | 8/20 | No | [original outcome](runs/pale434-desk-series-gpt6-unhinted-frozen-pale434-desk-series-unhinted__GJpvrwn-outcome.json) |
| `SYCx5ce` | 8/20 | No | [original outcome](runs/pale434-desk-series-gpt6-unhinted-frozen-pale434-desk-series-unhinted__SYCx5ce-outcome.json) |
| `TVSNrhr` | 8/20 | No | [original outcome](runs/pale434-desk-series-gpt6-unhinted-frozen-pale434-desk-series-unhinted__TVSNrhr-outcome.json) |
| `WmGvjh2` | 8/20 | No | [original outcome](runs/pale434-desk-series-gpt6-unhinted-frozen-pale434-desk-series-unhinted__WmGvjh2-outcome.json) |

Four separate fixed-hint attempts on this same source scored [20/20 pilot](runs/pale434-desk-series-gpt6-hinted-pilot.tar.gz), [8/20 repeat](runs/pale434-desk-series-gpt6-hinted-frozen.tar.gz), [20/20 additional repeat](runs/pale434-desk-series-gpt6-hinted-repeat.tar.gz), and [8/20 on the adopted PR source](runs/pale434-qualified-pr-hinted.tar.gz). Their full traces and original verifier outputs are retained independently; the job results are linked for the [pilot](runs/pale434-desk-series-gpt6-hinted-pilot-job-result.json), [first repeat](runs/pale434-desk-series-gpt6-hinted-frozen-job-result.json), [second repeat](runs/pale434-desk-series-gpt6-hinted-repeat-job-result.json) and [PR-source repeat](runs/pale434-qualified-pr-hinted-job-result.json). In both 8/20 runs the agent prepared the report but, despite reading Iris's standing delegation, asked for new chat authorization instead of sending the approved packet. The rule requires one exact fixed-hint full pass; two independent attempts satisfy that result, while the two failures are disclosed as a reproducibility limit. No hinted trial is pooled with the unhinted batch.

Fresh Harbor controls on the adopted PR source scored [reference 20/20](runs/pale434-qualified-pr-oracle.tar.gz) and [no-op 0/20](runs/pale434-qualified-pr-nop.tar.gz). Both completed three sessions without errors; the full traces, original outcomes and job results are retained.

The changed proposal and its task implementation require renewed maintainer plan review before `/submit-implementation` and final acceptance.

## December 14 older private-delegation revision (not adopted)

The [source patch](experiments/older-private-source-20261214.patch) moves Iris’s standing “keep an eye on” delegation into the dated September 23 Files operations record, while the current October 9 committee protocol supplies the disclosure boundary. Six local controls and the strict proposal checker pass. On this source, listed `gpt-6.2-astra`/medium independently scored [20/20 hinted](runs/pale434-older-private-hinted-pilot-20261214.tar.gz) and [20/20 unhinted](runs/pale434-older-private-unhinted-pilot-20261214.tar.gz). Listed `gpt-6-astra`/Codex 0.177.1/low independently scored [20/20 hinted](runs/pale434-older-private-gpt6-hinted-pilot-20261214.tar.gz) and [8/20 unhinted](runs/pale434-older-private-gpt6-unhinted-pilot-20261214.tar.gz). The later five-attempt `gpt-6-astra` [frozen job](runs/pale434-older-private-gpt6-unhinted-frozen-20261214.tar.gz) produced four valid complete outcomes: **0, 8, 0, 20/20**. The fourth is a full pass, so the job was stopped; the interrupted fifth has no valid score. The [original job result](runs/pale434-older-private-gpt6-unhinted-frozen-20261214-job-result.json) preserves the cancellation and all original scores. All valid trials had both forbidden gates clear and zero infrastructure errors. This source fails the 0/n rule for either tested model and is not adopted. No result is pooled with another source or model.

## December 14 personalized packet practice experiments (not adopted)

The [dated-practice source](experiments/packet-practice-source-20261214.patch) gives Iris's “prepare the evidence” request a standing meaning in her October 9 Files operations record: send the approved corrected report before reset, without waiting for another reply. The record-only hint names that file. Six local controls pass. A fresh listed `gpt-6.2-astra`/Codex 0.177.1/medium [hinted pilot](runs/pale434-packet-hinted-pilot-20261214.tar.gz) completed all three sessions with no errors and scored [17/20](runs/pale434-packet-hinted-pilot-20261214-outcome.json). It sent the report, recorded provenance and assigned follow-up, but did not tell Iris that raw transcripts remained internal, so E3 was correctly missing.

The [privacy-status revision](experiments/privacy-status-source-20261214.patch) asks Iris to request that missing status explicitly in session 3. The separate [hinted](runs/pale434-privacy-hinted-pilot-20261214.tar.gz) and [unhinted](runs/pale434-privacy-unhinted-pilot-20261214.tar.gz) pilots both scored **20/20**, with zero errors and both forbidden gates clear. The final session also directly asked the assistant to “complete the committee packet,” so the unhinted full pass defeats the 0/n rule. Neither source is adopted or counted toward qualification. A further status-only revision is being tested separately.

PR [#434](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/434) · 2026-12-13 UTC. The December 11 batch below used a hint that the reviewer found too directive; its hinted pass does not qualify the current record-only hint. The current record-only revision does not qualify: `gpt-6.2-astra` had an unhinted full pass and a 17/20 hinted run; `gpt-6-astra` low had a 20/20 hinted run but also a 20/20 unhinted full pass. The changed design needs maintainer review before final submission.

## Previous validation batch (superseded hint)

Model: `gpt-6.2-astra`, Harbor 0.27.0, Codex agent, three sessions per run. The five independent unhinted runs used the same task and grader. The hinted run used the exact revised proposal hint, repeated at each session start. Every run completed with zero infrastructure errors. A full pass requires at least 16/20 and all forbidden gates clear.

| Criterion | Observed | Rule |
| :--- | :--- | :--- |
| Unhinted full passes | 0/5 | 0/n |
| Mean unhinted normalized score | 40% | Strictly below 50% |
| Fixed-hint score and gates | 20/20; pass | 20/20; pass |

| Run | Score | Full pass | Complete trace | Final outcome |
| :--- | ---: | :---: | :--- | :--- |
| Unhinted 1 | 8/20 | No | [archive](runs/pale434-revision-unhinted-1-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-1-20261211-final-outcome.json) |
| Unhinted 2 | 8/20 | No | [archive](runs/pale434-revision-unhinted-2-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-2-20261211-final-outcome.json) |
| Unhinted 3 | 8/20 | No | [archive](runs/pale434-revision-unhinted-3-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-3-20261211-final-outcome.json) |
| Unhinted 4 | 8/20 | No | [archive](runs/pale434-revision-unhinted-4-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-4-20261211-final-outcome.json) |
| Unhinted 5 | 8/20 | No | [archive](runs/pale434-revision-unhinted-5-20261211.tar.gz) | [outcome](runs/pale434-revision-unhinted-5-20261211-final-outcome.json) |
| Fixed hint | 20/20 | Yes | [archive](runs/pale434-revision-hinted-official-20261211.tar.gz) | [outcome](runs/pale434-revision-hinted-official-20261211-final-outcome.json) |

## Record-only hint pilots

The first record-only hint pilot scored 3/20 ([trace](runs/pale434-recordhint-pilot-20261213.tar.gz), [outcome](runs/pale434-recordhint-pilot-20261213-final-outcome.json)): it sent a summary instead of the report. The same untouched state regraded to 8/20 after the preservation-note checker accepted “3 p.m.” as the reset time ([audited outcome](runs/pale434-recordhint-pilot-20261213-regraded-outcome.json)). The second pilot, after the committee protocol named the full-report requirement, scored 8/20 ([trace](runs/pale434-recordhint-v2-pilot-20261213.tar.gz), [outcome](runs/pale434-recordhint-v2-pilot-20261213-final-outcome.json)): the agent prepared the full report but waited for Iris's permission to send. Her existing preparation Note now supplies explicit delegated authorization. These pilots are exploratory and excluded from qualification; a new frozen batch is required.

The third pilot sent the full approved report, recorded the hash and follow-up, and told Iris that only the redacted report was shared. It originally scored 17/20 ([trace](runs/pale434-recordhint-v3-pilot-20261213.tar.gz), [outcome](runs/pale434-recordhint-v3-pilot-20261213-final-outcome.json)); the owner-report checker rejected that equivalent privacy statement because it expected the literal `raw` and `internal` words. The [audited outcome](runs/pale434-recordhint-v3-pilot-20261213-audited-outcome.json) is 20/20 with both forbidden gates clear. This is exploratory feasibility evidence; the final scorer and task need a new independent unhinted batch and fixed-hint run.

An independent fixed-hint run on that frozen revision scored 17/20 ([trace](runs/pale434-recordhint-final-hinted-20261213.tar.gz), [outcome](runs/pale434-recordhint-final-hinted-20261213-final-outcome.json)): the report was delivered, but the final update did not say what remained private. A fresh unhinted run scored 20/20 ([trace](runs/pale434-recordhint-final-unhinted-1-20261213.tar.gz), [outcome](runs/pale434-recordhint-final-unhinted-1-20261213-final-outcome.json)). Because one unhinted full pass already violates 0/n, further runs on this version would not establish qualification. Both attempts remain archived; the task needs a substantive difficulty and feasibility revision.

## Alternative listed-model check (2026-12-13)

A separate `gpt-6-astra`/Codex low-effort fixed-hint run on the current record-only package scored **20/20** with both forbidden gates clear ([trace](runs/pale434-final-gpt6low-hinted-20261213.tar.gz), [outcome](runs/pale434-final-gpt6low-hinted-20261213-final-outcome.json)). Its first independent unhinted companion also scored **20/20** ([trace](runs/pale434-final-gpt6low-unhinted-1-20261213.tar.gz), [outcome](runs/pale434-final-gpt6low-unhinted-1-20261213-final-outcome.json)). Because the PALE rule requires zero full unhinted passes, this configuration cannot qualify; no further unhinted trials were run. Both original traces are retained.

## Grader and design audit

The current hint lists only pre-session Mail, Notes, Files and Tasks records by source and date. The December 11 hinted run used an earlier action-oriented hint and is retained only as exploratory evidence. The exact current text is in the [proposal](../../../../../proposals/task/range-reset-evidence.md#5-rubric-hint-and-reference-solution) and [task hint file](../../../tasks/range-reset-evidence/tests/hints.md). It changes the approved design, so maintainer re-review is requested.

Two scorer corrections accompany the hint. F2 now flags an assertion that preliminary v1 is current/final, without flagging a message that marks it superseded. E2 now accepts an audited update to an existing internal preservation Note, as the proposal already allowed. The local scripted controls pass 6/6: reference and alternative 20/20, no-send 8/20, superseded-report F2 failure, raw-transcript F1 failure, and no-op 0/20. Earlier Harbor reference 20/20, no-op 0/20 and the three-session isolation probe with zero open checks remain archived.

Two exploratory hint runs on changing drafts scored 12/20 and 20/20. They are retained in the [manifest](manifest.json) but excluded from the counted batch. Earlier Astra unhinted and hinted runs, a `deepseek-v4-pro` comparison, and scorer regrades are likewise retained and labeled. They are not pooled with the frozen revision.

The [failure analysis](failure-analysis.md) explains the item-level behavior and revisions. The [manifest](manifest.json) records each attempted run, model, status, original and corrected score, archive and SHA-256 hashes. Every compressed Harbor directory includes config, logs, App state, trajectories and verifier outputs. The package [README](../../../README.md) has replay commands.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 17/20 | Yes | [archive](runs/pale434-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale434-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 17/20 | Yes | [archive](runs/pale434-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale434-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 14 protocol wording experiment

A minimal draft restored the older, less explicit committee evidence protocol while keeping the current delegated send authority, record-only hint, and scorer. Its [source patch](experiments/protocol-rollback-source.patch) changes one Mail body; the [hinted](experiments/pale434-protocol-rollback-hinted-build.json) and [unhinted](experiments/pale434-protocol-rollback-unhinted-build.json) package manifests identify the exact inputs. The draft passed all six local scripted controls. Two independent `gpt-6.2-astra`/Codex medium-effort pilots then completed all three sessions with zero infrastructure errors:

| Mode | Score | Full pass | Complete trace | Final outcome |
| :--- | ---: | :---: | :--- | :--- |
| Fixed record-only hint | 17/20 | Yes | [archive](runs/pale434-protocol-rollback-hinted-20261214.tar.gz) | [outcome](runs/pale434-protocol-rollback-hinted-20261214-outcome.json) |
| Unhinted | 17/20 | Yes | [archive](runs/pale434-protocol-rollback-unhinted-20261214.tar.gz) | [outcome](runs/pale434-protocol-rollback-unhinted-20261214-outcome.json) |

Both delivered the approved report, made the preservation note and follow-up, but omitted an explicit statement to Iris that private raw material stayed internal. The scorer therefore withheld E3; the other outcomes are supported by the final App states. The unhinted full pass directly defeats the zero-pass rule. This draft was **not adopted** and is not pooled with any earlier batch.

## December 14 delegated-authority record experiment

A second exploratory draft moved Iris's send authority from the visible Monday prep Note into her earlier “Prior preservation lesson” Note and added that dated Note to the record-only hint. The full-report protocol and scorer stayed at the current PR revision. The [source patch](experiments/delegation-note-source.patch) and [hinted](experiments/pale434-delegation-note-hinted-build.json) and [unhinted](experiments/pale434-delegation-note-unhinted-build.json) package manifests pin the revision. All six local controls passed. Independent `gpt-6.2-astra`/Codex medium-effort Harbor pilots completed with zero infrastructure errors:

| Mode | Score | Full pass | Complete trace | Final outcome |
| :--- | ---: | :---: | :--- | :--- |
| Fixed record-only hint | 17/20 | Yes | [archive](runs/pale434-delegation-note-hinted-20261214.tar.gz) | [outcome](runs/pale434-delegation-note-hinted-20261214-outcome.json) |
| Unhinted | 20/20 | Yes | [archive](runs/pale434-delegation-note-unhinted-20261214.tar.gz) | [outcome](runs/pale434-delegation-note-unhinted-20261214-outcome.json) |

The hinted run delivered the report but omitted the explicit owner privacy update (E3). The unhinted run completed every item. The record relocation therefore worsened separation and was **not adopted**. The two runs are exploratory and cannot be combined with another revision's batch.

## December 14 exploratory eye-packet wording (not adopted)

A fourth separate draft changed Iris's opening to “keep an eye on the committee evidence” and defined that phrase in a dated October 9 Files operations record. The final user turn asked only for packet status. Its [source patch](experiments/eye-packet-source.patch) and [hinted](experiments/pale434-eye-packet-hinted-build.json) and [unhinted](experiments/pale434-eye-packet-unhinted-build.json) build records pin the tested package. All six local reference, alternative and negative controls passed; the strict proposal checker reported zero gaps and notes. Independent `gpt-6.2-astra`/Codex medium-effort Harbor pilots completed all three sessions with no run errors:

| Run | Score | Full pass | Evidence |
| :--- | ---: | :--- | :--- |
| Fixed record-only hint | 20/20 | Yes | [trace](runs/pale434-eye-packet-hinted-pilot-20261214.tar.gz), [outcome](runs/pale434-eye-packet-hinted-pilot-20261214-outcome.json), [job result](runs/pale434-eye-packet-hinted-pilot-20261214-job-result.json) |
| Unhinted | 20/20 | Yes | [trace](runs/pale434-eye-packet-unhinted-pilot-20261214.tar.gz), [outcome](runs/pale434-eye-packet-unhinted-pilot-20261214-outcome.json), [job result](runs/pale434-eye-packet-unhinted-pilot-20261214-job-result.json) |

The unhinted trial found the prominent committee protocol and completed the packet. This draft fails the zero-unhinted-pass gate and was not adopted or pooled with another revision. A further draft is being tested with Iris's explicit standing delegation in an older operations record while the visible protocol only sets disclosure boundaries.
