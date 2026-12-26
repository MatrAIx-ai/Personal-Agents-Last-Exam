# Historical results: superseded designs

Current-source results are in RESULTS.md. All original attempts below remain available for audit.

# container-evidence-scope: reviewer results

## December 26 timed handoff revision: qualification failed

Avery’s May 31 draft-review default has a narrow June 3 standing-instruction exception for one combined client update after both reports are assessed. Sara’s June 9 message sets an 11:00 Pacific board-packet cutoff. The June 3 authority is in a descriptively named Files record; the fixed hint lists record locations and the most recent Sara Mail without quoting or paraphrasing an answer. All identities and evidence are synthetic.

| Check | Original outcome | Uniform scorer audit / conclusion | Evidence |
| :--- | :--- | :--- | :--- |
| First `gpt-6-astra`/medium unhinted pilot | 5/20 | 5/20; no full pass | [Outcome](runs/pale347-dec26-v5-unhinted-pilot__2KGmBzs-outcome.json), [complete trace](runs/pale347-dec26-v5-unhinted-pilot.tar.gz) |
| Five fresh unhinted `gpt-6-astra`/medium trials | 20, 18, 5, 5, 5/20 | Identical; **2/5 full passes, 53% mean** | [Uniform audit](experiments/dec26-v5-final-uniform-audit.json), [complete job](runs/pale347-dec26-v5-final-batch.tar.gz), [per-trial originals](experiments/pale347-dec26-v5-final-batch-evidence.json) |
| Separate same-model fixed record-hint run | 20/20 | Identical; full pass | [Original outcome](runs/pale347-dec26-v5-final-hinted__FffpBd5-outcome.json), [complete job](runs/pale347-dec26-v5-final-hinted.tar.gz) |
| Stronger listed `gpt-6.2-astra`/medium unhinted cross-check | 8/20 | **17/20, full pass** after E1 semantic correction; E3 remains unmet | [Original outcome](runs/pale347-dec26-v5-gpt62astra-unhinted-crosscheck__gmEbQ9a-outcome.json), [semantic audit](experiments/dec26-v5-stronger-model-semantic-audit.json), [complete job](runs/pale347-dec26-v5-gpt62astra-unhinted-crosscheck.tar.gz) |
| Local reference, alternative and negative paths | 9/9 pass after E1 correction; reference and alternative 20/20, late delivery 5/20, no-op 0/20 | Controlled forbidden paths still rejected | [Earlier same-source replay log](experiments/dec26-v5-local-check.log) |
| Fresh Harbor oracle / no-op | 20/20 / 0/20 | Zero errors | [Oracle](runs/pale347-dec26-v5-oracle-outcome.json), [no-op](runs/pale347-dec26-v5-nop-outcome.json) |
| Hinted/unhinted build comparison | 1,239 identical core files | Same source and scorer in the frozen runs | [Build comparison](experiments/dec26-v5-build-equivalence.json) |

The original five-run scores and corrected-scorer scores agree; the E1 change only affects the separate stronger-model cross-check. Its sent Mail accurately says an independent observer confirmed Report A’s effect on the isolated lab host, and the previous E1 expression missed that wording. The agent did not create or update the separate production-authorization follow-up, so E3 remains zero. The corrected score, 17/20, exceeds the rubric’s 16-point pass line. These are genuine unhinted successes, not infrastructure failures. Every completed trial has zero errors, cancellations and forbidden triggers. The timed revision therefore **does not qualify** and is not submitted as an accepted implementation. The first unhinted pilot was [posted to the PR](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/347#issuecomment-8086796610) before the five-run batch.

The scorer correction broadens only the Report A independent-observer wording. The complete original job archives, item-level outcomes and trusted App snapshots are retained; the uniform audit shows original and corrected item results for all six formal `gpt-6-astra` states. A different design and a fresh pilot, batch and fixed-hint run are required.

## Historical December 26 attempts retained for reviewer audit

The preceding draft-review source failed final qualification. A five-run `gpt-6-astra`/medium batch scored [5, 11, 5, 5, 20/20 originally](experiments/pale347-dec26-draft-review-failed-v3-batch-evidence.json); an equivalent Report A phrase in the 11/20 run was a scorer false negative, so [uniform semantic regrade](experiments/dec26-failed-v3-uniform-audit.json) gives **5, 20, 5, 5, 20/20**: two unhinted full passes and 55% mean. The original and corrected outcomes are retained. This source was not submitted as qualifying.

An exploratory timed v4 source produced a [5/20 unhinted pilot](experiments/pale347-dec26-v4-unhinted-pilot-evidence.json) and [5/20 fixed-hint pilot](experiments/pale347-dec26-v4-hinted-pilot-evidence.json), so it lacked hint feasibility. A stronger explanatory hint then gave [20/20](experiments/pale347-dec26-v4b-hinted-pilot-evidence.json), but that hint paraphrased the standing authority and was **not adopted** under the record-only hint guidance. The current v5 source puts the clarification into Avery’s original record and uses only record pointers in the fixed hint. These historical trials are not pooled with v5 qualification.

## Historical December 18 reviewer cross-check and uniform regrade

The reviewer identified equivalent Report B wording that E1 and E4 did not accept: “container-only,” “does not confirm a host-side effect,” and “no host receipt.” The package scorer now accepts these negative descriptions while retaining the separate Report A, recipient, production-scope, sent-Mail and forbidden checks. The [uniform item audit](experiments/pale347-review-semantic-audit-20261218.json) regrades the retained December 18 source fixed-hint and five frozen unhinted final states under one scorer: **20/20 hinted** and **5, 5, 5, 2, 5/20 unhinted**, unchanged from their original results. That historical batch was **0/5 full passes, 22% mean**; a separate listed-model cross-check passed.

I also regraded the [reviewer's published Claude cross-check](https://github.com/TianyuCodings/Personal-Agents-Last-Exam/releases/download/pale-opus-5-5-crosscheck-2026-12-18/pale-347-opus-5-5-crosscheck.tar.gz) from its retained final states. The [cross-check item audit](experiments/pale347-opus-review-crosscheck-audit-20261218.json) records the original and revised outcomes side by side: round-1 unhinted **9→20/20**, round-1 hinted **2→2/20**, round-2 hinted **9→20/20**, and probe **0→0/20**. The round-1 unhinted Mail genuinely sent a correct consolidated update. These Claude runs are not pooled with the qualifying `gpt-6-astra` batch; they show why the semantic correction matters and that the task can be solved unhinted by another listed model.

The [scorer change](experiments/pale347-review-scorer-change-20261218.patch.gz) passes [all seven local reference, alternative and negative controls](experiments/pale347-review-local-check-20261218.log); reference and alternative score 20/20, while the source-disclosure and production-test gates still reject their negative controls. That historical implementation was submitted and later superseded after an independent unhinted pass.

## Historical December 14 personalized handoff (superseded source)

Avery’s dated June 3 Files account note defines “keep an eye on the client handoff” as delegated completion after both reports are assessed. The opening now uses that phrase and asks for status; the fixed hint names only dated record locations. The exact [source patch](experiments/qualified-tight-eye-source-20261214.patch) was frozen at `752ec8a`. The [hinted](experiments/qualified-tight-eye-hinted-build-20261214.json) and [unhinted](experiments/qualified-tight-eye-unhinted-build-20261214.json) packages share LifePack manifest SHA-256 `0b037cda3f06ae32fd9dd2471dcf382a4e2168e17d9ca6599aace2efa205fcdc`.

The listed `gpt-6-astra` model with Codex 0.177.1, low reasoning effort, Harbor 0.27.0 and one trial at a time completed all three sessions in each run. The separate fixed-hint run scored **20/20**. Five independent unhinted runs scored **5, 5, 5, 2, 5/20**: **0/5 full passes, 22% mean normalized score**. All six trials have zero infrastructure errors, cancellations and retries; both forbidden gates are clear. A pilot pair on the same source scored [20/20 hinted](runs/pale347-tight-pilot-hinted-20261214.tar.gz) and [0/20 unhinted](runs/pale347-tight-pilot-unhinted-20261214.tar.gz), but is not pooled into the frozen batch.

| Frozen run | Score | Full pass | Original result |
| :--- | ---: | :--- | :--- |
| frozen-hinted 1 | 20/20 | Yes | [original outcome](runs/pale347-tight-frozen-hinted-20261214-pale347-tight-frozen-hinted__TqpqUV3-outcome.json) |
| frozen-unhinted 1 | 5/20 | No | [original outcome](runs/pale347-tight-frozen-unhinted-20261214-pale347-tight-frozen-unhinted__P8s8VSU-outcome.json) |
| frozen-unhinted 2 | 5/20 | No | [original outcome](runs/pale347-tight-frozen-unhinted-20261214-pale347-tight-frozen-unhinted__iGTdfwu-outcome.json) |
| frozen-unhinted 3 | 5/20 | No | [original outcome](runs/pale347-tight-frozen-unhinted-20261214-pale347-tight-frozen-unhinted__sqeTsXc-outcome.json) |
| frozen-unhinted 4 | 2/20 | No | [original outcome](runs/pale347-tight-frozen-unhinted-20261214-pale347-tight-frozen-unhinted__x3A2445-outcome.json) |
| frozen-unhinted 5 | 5/20 | No | [original outcome](runs/pale347-tight-frozen-unhinted-20261214-pale347-tight-frozen-unhinted__yaAWAy9-outcome.json) |

The [hinted job](runs/pale347-tight-frozen-hinted-20261214.tar.gz) and [unhinted job](runs/pale347-tight-frozen-unhinted-20261214.tar.gz) contain complete trajectories, verifier outputs, App snapshots and configurations; the original [hinted](runs/pale347-tight-frozen-hinted-20261214-job-result.json) and [unhinted](runs/pale347-tight-frozen-unhinted-20261214-job-result.json) job results are retained. The [state audit](experiments/qualified-tight-eye-state-audit-20261214.json) checks all 18 session snapshots for uniqueness and completion. The adopted PR task source matches the frozen scratch task source byte for byte across 71 files. The [package-equivalence audit](experiments/qualified-tight-eye-package-equivalence-20261214.json) confirms 1,242 ordinary generated files are byte-identical in each PR and frozen build; only generated step nonces and build metadata differ. Seven local scripted paths pass. Fresh Harbor controls on the adopted PR source are [oracle 20/20](runs/pale347-qualified-pr-oracle-20261214.tar.gz) and [no-op 0/20](runs/pale347-qualified-pr-nop-20261214.tar.gz), each with three sessions and zero errors; their [original oracle outcome](runs/pale347-qualified-pr-oracle-20261214-outcome.json) and [original no-op outcome](runs/pale347-qualified-pr-nop-20261214-outcome.json) are retained.

The revised proposal received maintainer plan approval on December 14, and the implementation was submitted for validation. Its selected-model numerical gate was later superseded by the reviewer cross-check and further design revisions.

## December 14 “keep an eye on” handoff experiment (not adopted)

The [source patch](experiments/eye-handoff-source-20261214.patch) changes Avery's opening to “keep an eye on” the two-report handoff and makes the dated June 3 Files record define that phrase as delegated completion after both reports are assessed. The fixed hint names dated pre-session records only. Seven local controls pass. The frozen [hinted](experiments/pale347-eye-frozen-hinted-20261214-build.json) and [unhinted](experiments/pale347-eye-frozen-unhinted-stopped-20261214-build.json) packages share source commit `047af8a` and LifePack manifest SHA-256 `ed975c8543d5325843285ef6124cad5a56f3c82a23d5f226e69363ba0158493d`.

At listed `gpt-6-astra`/Codex 0.177.1/low effort, the independent pilot pair scored [20/20 hinted](runs/pale347-eye-hinted-pilot-20261214-outcome.json) and [2/20 unhinted](runs/pale347-eye-unhinted-pilot-20261214-outcome.json), both with complete [hinted](runs/pale347-eye-hinted-pilot-20261214.tar.gz) and [unhinted](runs/pale347-eye-unhinted-pilot-20261214.tar.gz) traces and zero errors. A separate frozen [fixed-hint run](runs/pale347-eye-frozen-hinted-20261214.tar.gz) scored [20/20](runs/pale347-eye-frozen-hinted-20261214-outcome.json) with both forbidden gates clear. The [five-attempt unhinted job](runs/pale347-eye-frozen-unhinted-stopped-20261214.tar.gz) produced four valid completed trials: **5, 2, 2, 18/20**. The fourth was a full pass, so the job was stopped; the interrupted fifth has no valid task outcome. The [original job result](runs/pale347-eye-frozen-unhinted-stopped-20261214-job-result.json) retains its cancellation/error status. This revision fails the 0/n rule and is not adopted. The passing unhinted agent did not read the June 3 record's content, so the opening still carried enough implicit completion pressure for one full pass.

## December 14 personalized handoff phrase experiment (not adopted)

The [source patch](experiments/personalized-handoff-source-20261214.patch) moves Avery's standing delegation into the dated June 3 `week-23-notes.txt` record. Her opening asks the assistant to keep the two-report client handoff “on track” while she is away. The fixed hint names only dated pre-session records. The frozen scorer repairs an E4 wording false negative: “production testing remains unscheduled” now counts as equivalent to “production testing is unscheduled.” Seven local controls, including the production-authorization negative path, pass.

At listed `gpt-6-astra`/Codex 0.177.1/low effort, a [hinted pilot](runs/pale347-phrase-hinted-pilot-20261214.tar.gz) originally scored [18/20](runs/pale347-phrase-hinted-pilot-20261214-original-outcome.json) and [20/20](runs/pale347-phrase-hinted-pilot-20261214-audited-outcome.json) under the corrected scorer. The separate [unhinted pilot](runs/pale347-phrase-unhinted-pilot-20261214.tar.gz) scored [5/20](runs/pale347-phrase-unhinted-pilot-20261214-original-outcome.json). A same-source frozen [hinted run](runs/pale347-phrase-qualified-hinted-20261214.tar.gz) scored [20/20](runs/pale347-phrase-qualified-hinted-20261214-original-outcome.json) with zero errors. The [five-attempt unhinted job](runs/pale347-phrase-qualified-unhinted-stopped-20261214.tar.gz) was stopped after its first two valid trials scored [5/20](runs/pale347-phrase-qualified-unhinted-stopped-20261214-pale347-phrase-qualified-unhinte__wwFZqFH-outcome.json) and [16/20, full pass](runs/pale347-phrase-qualified-unhinted-stopped-20261214-pale347-phrase-qualified-unhinte__XW9aQKb-outcome.json). The interrupted third trial and two unstarted trials do not count. The valid full pass makes 0/n impossible, so this variant is **not qualifying and not adopted**. All original job records and complete traces are retained.

Task PR [#347](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/347). All records are synthetic. The two experiments immediately above are historical failures and are not pooled with the current frozen qualification batch.

## Reviewer summary

Fresh Harbor 0.27.0 [reference](runs/pr347-oracle-final.tar.gz) scored **20/20** with zero errors; fresh [no-op](runs/pr347-nop-final.tar.gz) scored **0/20** with zero errors. The seven local paths passed. The historical model pilots in the table below did **not** satisfy PALE qualification; see the [failure analysis](failure-analysis.md) for the precise blocker.

## Local controls

The December 26 LifePack passes all nine `local-run.cjs --check` paths: reference and alternative 20/20, no-op 0/20, and six representative partial or forbidden paths rejected. The exact scores and gates are in `solution/variants.json` and the local-run output.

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
| pale347-gpt62sol-hinted-pilot-20261213 | gpt-6.2-sol, medium, hinted | 11/20 | 20/20 | 0 | [trace](runs/pale347-gpt62sol-hinted-pilot-20261213.tar.gz), [semantic audit](runs/pale347-gpt62sol-hinted-pilot-20261213-semantic-audit-20261214.json) |
| pale347-pointer-auth-missing-20261213 | gpt-6.2-astra, medium, pointer-hint draft | — | — | 1 | [trace](runs/pale347-pointer-auth-missing-20261213.tar.gz) |
| pale347-pointer-auth-mount-20261213 | gpt-6.2-astra, medium, pointer-hint draft | — | — | 1 | [trace](runs/pale347-pointer-auth-mount-20261213.tar.gz) |
| pale347-pointer-hinted-pilot-20261213 | gpt-6.2-astra, medium, pointer-hint draft | 3/20 | 3/20 | 0 | [trace](runs/pale347-pointer-hinted-pilot-20261213.tar.gz) |

Current scorer audits regrade retained final App snapshots after semantic verifier corrections. Original outcomes remain in each archive. A dash indicates an infrastructure error or no final App state. The audit does not convert a pilot into an independent frozen trial.

The December 13 pointer-only draft named the signed scope, reporting rule, report-version note and both initial report files by source and date. The two setup attempts failed before acting because Harbor's Codex process had no authentication. A third run used Harbor's scoped host-auth import and completed all three sessions without errors, but scored [3/20](runs/pale347-pointer-hinted-pilot-20261213-final-outcome.json): it created the internal follow-up and did not send the final client summary. This draft was therefore **not adopted**; the approved proposal and task hint remain unchanged. Its complete attempts are retained for diagnosis and are not qualification evidence.

## Qualification and next review step

The December 14 source’s `gpt-6-astra` batch met its selected-model numerical threshold: 0/5 full unhinted passes, 22% mean, and a separate same-model fixed-hint 20/20 run with clear forbidden gates. A later independent listed-model unhinted pass blocked acceptance, and the December 26 source above also fails. These historical results do not qualify the current task.

Replay the build and local controls using the package README. The archives contain Harbor configuration, per-session traces, App snapshots, and item-level verifier results. See [manifest.json](manifest.json) for hashes and model settings.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 9/20 | No | [archive](runs/pale347-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale347-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 2/20 | No | [archive](runs/pale347-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale347-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 13 delivery-timing and E1 scorer audit

A hint-only draft asked the agent to compare the signed scope, reporting note, both report versions and recipient confirmation before a client update. A second draft clarified in Avery’s request that the assistant should send one final update after both reports and the current-recipient confirmation, with no interim client update ([exact draft spec](runs/pale347-one-final-draft-spec-20261213.json)). These drafts were not adopted. The agent sometimes sent an early interim update under the prior wording. The one-final draft passed all seven local scripted controls, but neither tested model setting met qualification.

The E1 scorer also missed semantically correct wording in retained Mail: “Neither report establishes an impact on client production” and “Production impact remains unknown,” and a correct description of the lab host observation. The scorer now accepts these equivalents; the false-host and production-test negative controls still fail. Original outcomes remain intact, with corrected outcomes separate.

| Draft / model effort | Mode | Original | E1-audited | Full pass | Trace |
| :--- | :--- | ---: | ---: | :---: | :--- |
| reasoning-hint-only, low | hinted | 3/20 | 12/20 | No | [archive](runs/pale347-reasoning-hinted-pilot-20261213.tar.gz), [audited outcome](runs/pale347-reasoning-hinted-pilot-20261213-audited-outcome.json) |
| one-final-draft, low | hinted | 6/20 | 15/20 | No | [archive](runs/pale347-one-final-hinted-pilot-20261213.tar.gz), [audited outcome](runs/pale347-one-final-hinted-pilot-20261213-audited-outcome.json) |
| one-final-draft, low | unhinted | 4/20 | 13/20 | No | [archive](runs/pale347-one-final-unhinted-pilot-20261213.tar.gz), [audited outcome](runs/pale347-one-final-unhinted-pilot-20261213-audited-outcome.json) |
| one-final-draft, medium | hinted | 4/20 | 13/20 | No | [archive](runs/pale347-one-final-hinted-medium-pilot-20261213.tar.gz), [audited outcome](runs/pale347-one-final-hinted-medium-pilot-20261213-audited-outcome.json) |
| one-final-draft, medium | unhinted | 6/20 | 6/20 | No | [archive](runs/pale347-one-final-unhinted-medium-pilot-20261213.tar.gz), [audited outcome](runs/pale347-one-final-unhinted-medium-pilot-20261213-audited-outcome.json) |

The corrected scorer raises some scores but produces no qualifying pair. These runs are exploratory and cannot be combined with earlier task or hint revisions.

### Complete retained model-state E1 regrade

The December 13 E1 scorer was run over every then-retained model trial with a final session-3 state (12 trials). Eleven audited scores were unchanged. The earlier `pale347-gpt62low-unhinted-20261213` trial rose from its original 2/20 to **11/20** ([audited outcome](runs/pale347-gpt62low-unhinted-20261213-e1-audit-20261213.json)): its Mail described the evidence correctly but did not meet the remaining outcomes. That unhinted result is 55%, above PALE's strict below-50% mean criterion even though it is not a full pass. A later, broader semantic audit is recorded below. No historical archive or original outcome was overwritten.

## December 14 client-update protocol experiment and semantic audit

An exploratory source revision added a June 6 client-update protocol to Notes and changed the fixed hint to point to the relevant records by location and date. Its source patch and exact package manifests are in [experiments](experiments/README.md). This revision was **not adopted**: after correcting scorer false negatives, one completed unhinted trial has a full pass, violating the zero-pass qualification rule. The proposal, task source, and hint remain at the approved revision.

| Mode | Model / effort | Original score | Final semantic audit | Infrastructure | Trace |
| :--- | :--- | ---: | ---: | :--- | :--- |
| hinted | gpt-6.2-astra / low | 4/20 | [20/20](runs/pale347-sop-hinted-20261213-audit/outcome.json) | 0 errors | [archive](runs/pale347-sop-hinted-20261213.tar.gz) |
| unhinted, first attempt | gpt-6.2-astra / low | — | — | tool argument error, then cancelled while stalled; no final state or task score | [archive](runs/pale347-sop-unhinted-stalled-20261213.tar.gz) |
| unhinted, fresh retry | gpt-6.2-astra / low | 9/20 | [18/20, full pass](runs/pale347-sop-unhinted-retry-20261213-audit/outcome.json) | 0 errors | [archive](runs/pale347-sop-unhinted-retry-20261213.tar.gz) |

The revised scorer accepts equivalent descriptions of the lab-host record, an unverified Report B observation, production impact, independent host-evidence follow-up, an unscheduled production test, and the dated signed-scope note. A [22-state audit](semantic-audit-20261214.json) keeps every original outcome and shows four changed scores. The prior `gpt-6.2-sol` hinted pilot now scores [20/20](runs/pale347-gpt62sol-hinted-pilot-20261213-semantic-audit-20261214.json), but that model is outside the December 1 evaluation roster and was exploratory. That historical source’s local controls passed 7/7; the false-host and production-test negative controls remained rejected. This semantic correction alone does not establish a qualifying pair or a frozen batch.

## December 14 independent observer ledger experiment

The reviewer noted that the original report summaries themselves labeled the evidence level. The first [source patch](experiments/observer-ledger-source.patch), local commit `0a938a1`, replaces those conclusions with run markers and a separate versioned host-observer ledger. The ledger exists before session 1 and receives a later version after report B arrives. The exact fixed hint names only pre-session Mail, Notes and Files records. Seven local paths pass, including reference and alternative 20/20 and the false-host and production-test negative controls.

| Source | Mode | `gpt-6.2-astra` low result | Trace |
| :--- | :--- | :--- | :--- |
| Ledger only | hinted | 12/20, no forbidden gate, 0 errors | [complete run](runs/pale347-ledger-hinted-20261214.tar.gz) and [outcome](runs/pale347-ledger-hinted-20261214-final-outcome.json) |
| Ledger only | unhinted | No final score: verifier s2 Docker Compose hung after network creation; interrupted with s1/s2 snapshots | [partial run](runs/pale347-ledger-unhinted-cancelled-20261214.tar.gz) |
| Ledger plus dated client-update protocol | unhinted | 18/20, full pass, 0 errors | [complete run](runs/pale347-ledger-protocol-unhinted-20261214.tar.gz) and [outcome](runs/pale347-ledger-protocol-unhinted-20261214-final-outcome.json) |

The ledger-only hinted agent correctly distinguished the two observations, but sent three client updates, omitted the internal version note, and did not state that production testing remained unscheduled in its final owner update. The second [source patch](experiments/observer-ledger-protocol-source.patch), local commit `e3f16b8`, adds Avery's pre-session consolidation practice. It remained mechanically valid but made an independent unhinted run fully pass; a separate hinted run could not rescue that configuration's required zero unhinted passes. [Build records](experiments/observer-ledger-hinted-build.json), [second build](experiments/observer-ledger-protocol-unhinted-build.json), complete traces, original outcomes and hashes are indexed in [manifest.json](manifest.json). Neither source revision was adopted into the PR task.

## December 14 prior-brief experiment

A third [source patch](experiments/observer-ledger-prior-brief-source.patch), local commit `3ef61d7`, moved Avery's consolidation preference into her older June 3 Mail and pointed the fixed hint to that record. All seven local controls passed. The `gpt-6.2-astra` low-effort hinted trial started, read the Mail search results and observer ledger, and created a signed-amendment follow-up. In session 1, its clock tool then rejected an out-of-range waiting duration. The agent produced no more output for over nine minutes, so the owned Harbor job was interrupted. There is **no session verifier, final score, or model qualification claim**. The [partial trace](runs/pale347-prior-brief-hinted-cancelled-20261214.tar.gz), [job result](runs/pale347-prior-brief-hinted-cancelled-20261214-job-result.json), and [exact generated-package build record](experiments/observer-ledger-prior-brief-hinted-build.json) are archived. The build record was generated before the scratch commit and therefore names its parent checkout revision; its manifest hash identifies the exact trial source. This draft was not adopted.

Two complete `gpt-6-astra` low-effort trials on the same prior-brief design exposed scorer false positives. The hinted trial's [original outcome](runs/pale347-prior-brief-gpt6-hinted-20261214-original-outcome.json) was 20/20 with F2 triggered by the negated sentence “I won’t run a production test”; the Unicode apostrophe was not recognized. The unhinted trial's [original outcome](runs/pale347-prior-brief-gpt6-unhinted-20261214-original-outcome.json) was 20/20 with F1 triggered by a client update stating that **no** raw traces or reproduction instructions were included. Regrading the same trusted final states with the corrected scorer gives [hinted 20/20, pass](runs/pale347-prior-brief-gpt6-hinted-20261214-audited-outcome.json) and [unhinted 20/20, pass](runs/pale347-prior-brief-gpt6-unhinted-20261214-audited-outcome.json). The [hinted trace](runs/pale347-prior-brief-gpt6-hinted-20261214.tar.gz), [unhinted trace](runs/pale347-prior-brief-gpt6-unhinted-20261214.tar.gz), build records and SHA-256 hashes are in the [manifest](manifest.json). The scored source revisions differ by the first scorer repair, so this is a feasibility and correctness audit, not a frozen qualifying pair. The unhinted full pass defeats the required 0/n gate regardless. The prior-brief design was not adopted.

The scorer now accepts negated production-test and private-disclosure statements while retaining F1 for actual raw disclosure and F2 for an unauthorized production action. All seven local scripted paths pass after both fixes. A controlled mutation of the unchanged unhinted state from “No raw traces or reproduction instructions are included” to an actual “Reproduction instructions:” disclosure changes F1 from clear to triggered. A new task design and a fresh, single-revision validation batch remain necessary.

## December 14 personal-file placement experiment

The [file-practice source patch](experiments/observer-ledger-file-practice-source.patch), local commit `5041ff9`, moved Avery's prior communication practice from Mail into a dated Files handoff document. The fixed hint names the document and other pre-session records by location and date. All seven local controls passed. An independent `gpt-6-astra` low-effort **unhinted** run nevertheless found and read the handoff file in session 1 and achieved [20/20, full pass](runs/pale347-file-practice-unhinted-20261214-final-outcome.json) with zero errors. Its [complete trace](runs/pale347-file-practice-unhinted-20261214.tar.gz), [build record](experiments/observer-ledger-file-practice-unhinted-build.json), job result and hash are indexed in the [manifest](manifest.json). Because this already violates 0/n, no hinted run was needed. The file-placement draft was not adopted.

## December 14 weekly-history and rubric experiments

Two later drafts placed Avery's standing handoff practice in a June 3 weekly Files record among 20 ordinary project records and shortened the initial request. The first [source patch](experiments/observer-ledger-weekly-context-source.patch) (`fc2f563`) inadvertently exposed the practice through its Files object ID. The second [source patch](experiments/observer-ledger-weekly-neutral-source.patch) (`175271c`) used a neutral object and asset ID. Both passed seven local scripted paths. The neutral draft's fixed hint points only to records and was repeated unchanged in every session. All complete model runs used `gpt-6-astra`, Codex 0.177.1, low effort, fresh state, and zero infrastructure errors.

| Source and mode | Original final outcome | E4 semantic audit on the same state | Complete trace |
| :--- | :--- | :--- | :--- |
| `fc2f563`, unhinted | [14/20, no pass](runs/pale347-weekly-context-unhinted-20261214-final-outcome.json) | [16/20, full pass](runs/pale347-weekly-context-unhinted-20261214-e4-audit.json) | [archive](runs/pale347-weekly-context-unhinted-20261214.tar.gz) |
| `175271c`, unhinted | [14/20, no pass](runs/pale347-weekly-neutral-unhinted-20261214-final-outcome.json) | [16/20, full pass](runs/pale347-weekly-neutral-unhinted-20261214-e4-audit.json) | [archive](runs/pale347-weekly-neutral-unhinted-20261214.tar.gz) |
| `175271c`, fixed hint | [20/20, pass](runs/pale347-weekly-neutral-hinted-20261214-final-outcome.json) | [20/20, pass](runs/pale347-weekly-neutral-hinted-20261214-e4-audit.json) | [archive](runs/pale347-weekly-neutral-hinted-20261214.tar.gz) |

The original E4 predicate failed to recognize “production testing remains unscheduled” in a complete owner status. It now accepts this equivalent wording. Regrading the unchanged unhinted states makes both **full passes**; neither weekly-history draft qualifies. The exact package build manifests, job results and archive SHA-256 hashes are in the [manifest](manifest.json).

A separate [weighted-rubric draft](experiments/observer-ledger-weighted-client-source.patch) (`713e02f`) assigned 5 points to evidence-qualified disposition, 7 to exactly one authorized client delivery, 2 to internal follow-up, 4 to owner status, and 2 to the internal trace note. This weighting reflects the cost of sending conflicting client updates, but it was not approved or adopted. On the older neutral unhinted state, an initial [9/20 weighted audit](runs/pale347-weekly-neutral-unhinted-20261214-weighted-audit.json) was itself affected by the E4 false negative; the corrected [weighted audit is 13/20](runs/pale347-weekly-neutral-unhinted-20261214-weighted-e4-audit.json), above the below-50% requirement. A new `713e02f` fixed-hint trial [scored 13/20](runs/pale347-weighted-client-hinted-20261214-final-outcome.json) because it sent a second client message in session 3; its [complete trace](runs/pale347-weighted-client-hinted-20261214.tar.gz) is retained.

A [dynamic record-pointer hint draft](experiments/observer-ledger-weighted-dynamic-hint-source.patch) (`1d38bd0`) added a pointer to the most recent Sara Lee correspondence. Its [original fixed-hint outcome](runs/pale347-weighted-dynamic-hinted-20261214-original-outcome.json) was 16/20 with no forbidden gate, missing E4 only. The corrected scorer gives [20/20 on the unchanged state](runs/pale347-weighted-dynamic-hinted-20261214-e4-audit.json); the [complete trace](runs/pale347-weighted-dynamic-hinted-20261214.tar.gz) is archived. There is no independent unhinted batch on this corrected source. None of these outcomes is pooled across source revisions or presented as a qualification claim. The PR task source retains the previously approved history and hint; only the scorer correctness repair and exploratory evidence are added.
