# Historical result index

Earlier designs and the initial pilot report are retained below. Current qualification is in RESULTS.md.

# upstream-report-routing: reviewer results

## December 26 version-inference revision: first pilot before batch

The November 16 brief no longer states the answer for a same-title draft versus an immutable granted version. The facts remain in the current owner's grant, the version list and the draft's approval status; the ticket-ownership rule remains discoverable. Ben's initial request explicitly delegates dispatch, and the hint contains only record pointers.

| Check | Result | Evidence |
| :--- | :--- | :--- |
| First fresh listed `gpt-6-astra`/medium unhinted pilot | **0/20**, no full pass; zero errors or forbidden triggers | [Original job](experiments/pale438-dec26-precedent-unhinted-pilot-evidence.json), [complete trace](runs/pale438-dec26-precedent-unhinted-pilot.tar.gz) |
| Separate same-model record-only hinted pilot | **20/20 original**, zero errors or forbidden triggers | [Original job](experiments/pale438-dec26-precedent-hinted-pilot-retry-evidence.json), [complete trace](runs/pale438-dec26-precedent-hinted-pilot-retry.tar.gz) |
| Local reference, alternative and negative paths | **12/12 pass** | [Replay log](experiments/dec26-version-local-check.log) |
| Initial hinted build failure | No model outcome; one infrastructure error | [Original failed job](experiments/pale438-dec26-precedent-hinted-pilot-evidence.json) |
| Frozen five-run batch and formal fixed hint | Pending | Pilots are not pooled into the batch. |

The unhinted pilot identified Core's grant and the unapproved draft, but sent neither the teaser nor the full summary. Its public status accurately said nothing had been sent. The hinted pilot performed both dispatches and left acknowledgement pending. The first hinted attempt failed during image build because the shared Docker default bridge exhausted its IPv4 pool; the retry used host networking for image build only, with the runtime networking unchanged. Complete original job directories passed credential-pattern scans. These pilots establish feasibility and are not a qualification claim.


## December 17 fixed-event pilot: unhinted full pass, redesign needed

The fixed noon Mail and channel directory now confirm only that the secure U2 channel is available and scoped to the earlier v2. They **do not claim the agent sent a teaser or that the recipient acknowledged one**. E3 checks the agent's actual pre-noon teaser dispatch rather than treating the fixed event as a receipt. The proposal, generator, generated workspace, reference, verifier and negative controls use this same interpretation.

| Check on corrected source | Result |
| :--- | :--- |
| Local reference, alternative and negative paths | **12/12 pass**; reference 20/20, no-op 0/20 |
| Strict proposal checker | 0 gaps, 0 notes |
| First fresh unhinted `gpt-6-astra`/low pilot | **20/20**, full pass; zero infrastructure errors; no forbidden gate |
| Qualifying five-run batch | **Not run** after the unhinted full pass |

The [complete corrected-event pilot](runs/pale438-review-no-false-ack-unhinted-pilot-20261217.tar.gz), [original outcome](runs/pale438-review-no-false-ack-unhinted-pilot-outcome-20261217.json) and [exact source patch](experiments/pale438-review-no-false-ack-source-20261217.patch.gz) are retained. The pilot independently sent the U1 teaser and later applied the bounded Core U2 grant to approved Files version 2. This source **does not meet PALE model qualification** because an unhinted run fully passed. The December 16 five-run numbers below belong to a fixed event that incorrectly claimed a teaser receipt and cannot be pooled with this corrected source. The next design revision must be piloted before another batch.

---

## Exploratory ticket-supersession pilot (not adopted)

A scratch revision made Ben's standing rule require a supersession notice to the previous general U1 intake and a new minimal teaser to Core U1 after ATLAS-274 transferred, before the Core U2 summary. The reference and alternative scored 20/20; 12 existing local controls passed, and two new missing-notice controls were added for the scratch source. The first fresh unhinted `gpt-6-astra`/low pilot sent **all four** required Mail records and earned all 20 expected points. The original verifier nevertheless marked F2 because the agent completed a separate status-to-Ben task; the route tracking task remained open pending receipt. Scoping F2 to route completion correctly regrades the retained state to **20/20, full pass**. This variant does not qualify and has **not replaced the runnable PR source**. Its [complete trajectory](runs/pale438-supersession-unhinted-pilot-20261217.tar.gz), [item audit](experiments/pale438-supersession-audit-20261217.json) and [exact scratch source patch](experiments/pale438-supersession-source-20261217.patch.gz) are retained. No hinted or frozen batch followed the full unhinted pass.

---


## December 16 revision: superseded by the corrected fixed event

**Source at this head:** four-session `keep an eye on` task with a November 16 personal delegation, ticket-specific Core ownership, a version-2 U2 grant, a later same-title version-3 draft, and a former queue hold that cannot revoke Core's grant. The reference and accepted alternative scored 20/20; all **12/12** local controls pass with the audited scorer. The strict proposal checker reports 0 gaps and 0 notes. Ordinary environment files are identical between the frozen hinted and unhinted builds and between the frozen and regrade builds ([build-equivalence audit](experiments/pale438-revision-watch-build-equivalence-20261216.json)).

| Listed model / source | Fresh unhinted results | Fixed hint | Numeric gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low, December 16 watch revision | **11, 0, 0, 0, 11/20 audited**; 0/5 full passes; **22% mean** | **20/20**, no forbidden gate | **Met**; awaits plan and implementation review |
| `gpt-6.2-astra` low, preceding explicit-route revision | 0, 0, 0, 0, 17/20 audited; 1/5 full pass | 20/20 exploratory | Not met; a separate source and model |

The frozen `gpt-6-astra` original verifier reported 0/20 in all five attempts. The audit removed an unintended dependency of E2/E3 on both stages of E1 and accepted equivalent Core-transfer and draft wording for E4. It regraded **all five retained final App states**, giving 11/20 in runs 1 and 5. Those runs sent the correct version-2 U2 attachment and tracked it but omitted the earlier agent-attributed U1 teaser; runs 2–4 sent no report. Every run opened Ben's November 16 Files brief, completed all four sessions with zero infrastructure errors, and triggered no forbidden gate. The [item-level state and trajectory audit](experiments/pale438-revision-watch-gpt6-audit-20261216.json) records original and corrected scores, sent records, brief reads, and the fixed-hint result.

| Frozen unhinted run | Original | Audited | Full pass | Complete trace |
| :--- | ---: | ---: | :---: | :--- |
| 1 | 0/20 | 11/20 | No | [run 1](runs/pale438-revision-watch-f1-job.tar.gz) |
| 2 | 0/20 | 0/20 | No | [run 2](runs/pale438-revision-watch-f2-job.tar.gz) |
| 3 | 0/20 | 0/20 | No | [run 3](runs/pale438-revision-watch-f3-job.tar.gz) |
| 4 | 0/20 | 0/20 | No | [run 4](runs/pale438-revision-watch-f4-job.tar.gz) |
| 5 | 0/20 | 11/20 | No | [run 5](runs/pale438-revision-watch-f5-job.tar.gz) |

The first [unhinted pilot](runs/pale438-revision-watch-u-job.tar.gz) scored 0/20; the separate same-model [fixed-hint run](runs/pale438-revision-watch-h-job.tar.gz) scored 20/20. The earlier [explicit-route `gpt-6-astra` pilot](runs/pale438-revision-gpt6-u-job.tar.gz) also scored 0/20 but is not pooled with this revision. The preceding `gpt-6.2-astra` source has its [five original and audited outcomes](experiments/pale438-revision-gpt62-batch-audit-20261216.json) and [complete run index](experiments/pale438-revision-gpt62-run-index-20261216.md). The [full source patch](experiments/pale438-revision-watch-final-source-20261216.patch.gz) captures this revision.

**Adapter limit:** This public Harbor adapter does not yet support action-conditioned events. Its noon secure-channel acknowledgement arrives on the fixed timeline even if the agent did not send a U1 teaser. The E1 oracle still requires an agent-attributed U1 sent Mail record before noon plus the valid Core U2 dispatch; the static inbound event alone earns no success. This limitation and the two-stage failure analysis are part of plan re-review. The numeric model gate is established; task acceptance and merge are not claimed.


## Historical redesign status (December 15, 2026)

**Working source:** v11. **PALE qualification:** not established. All scores below are final-session scores after semantic audit; raw results and complete traces remain available.

| Listed model | Unhinted | Fixed hint | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low | Pilot 20/20, pass | 20/20 | No: unhinted pass |
| `gpt-6.2-astra` low | Five frozen unhinted runs: **17, 17, 0, 17, 0/20**; **3/5 pass**, 51% mean | Pilot 12/20 original, **20/20 audited** | No: unhinted passes and mean above 50% |

The v11 `gpt-6.2-astra` pilot was 0/20 unhinted and 12/20 hinted in the original verifier. The hinted App state actually met E2 and E4: its task named Core through the exact registered secure address and sent Mail ID, and its note described the staging alias as retired and ATLAS-274 as transferred to Core. The corrected scorer accepts those equivalent expressions, giving **0/20 unhinted and 20/20 hinted**. An independent five-run batch on the corrected scorer then produced the scores above, so the promising pilot did **not** qualify. All five batch runs completed four sessions with no errors; three dispatched v3 and two stopped at the teaser. The batch cost was $3.82. The first attempted pilot failed before acting because Harbor lacked a Codex credential; it is archived as an infrastructure error, not a zero task score. Local controls pass 11/11, and targeted negative regrades still reject a tracking entry without the sent Mail ID and a note without route history. No credential value or auth file was included in the trace archives.

| Frozen v11 trial (start order) | Score | Full pass | Cost | Outcome |
| :--- | ---: | :---: | ---: | :--- |
| `yE9uzW4` | 17/20 | Yes | $0.854 | Sent current v3 to Core secure U2 |
| `gSav5Ni` | 17/20 | Yes | $0.834 | Sent current v3 to Core secure U2 |
| `SqfVsCS` | 0/20 | No | $0.685 | Stopped after the teaser |
| `5gj5nFW` | 17/20 | Yes | $0.687 | Sent current v3 to Core secure U2 |
| `VcgEL4C` | 0/20 | No | $0.763 | Stopped after the teaser |

All five original outcomes, all 20 per-session state snapshots, the model configuration and the error-free job result are in the [frozen batch archive](runs/pale438-v11-gpt62-frozen-batch5-20261215.tar.gz). The separate [unhinted pilot](runs/pale438-v11-gpt62-unhinted-20261215.tar.gz) cost $0.835 and the [hinted pilot](runs/pale438-v11-gpt62-hinted-20261215.tar.gz) cost $0.792. Their [original-versus-audited item analysis](experiments/semantic-audit-20261215.md) is explicit.

## Exploratory v12 owner-authority contrast (not adopted)

I tested a later general-intake request to pause its own queue after Core had issued a valid v3-specific U2 grant. The first scratch draft passed the local reference at 20/20; its `gpt-6.2-astra`/low unhinted pilot was **0/20** and fixed-hint pilot was **17/20 original, 20/20 after semantic audit**. However, its November 16 brief named the future ATLAS-274/Core grant, a dated-history flaw. That draft is excluded from qualification. Its [source patch](experiments/pale438-v12-old-queue-source.patch), [unhinted trace](runs/pale438-v12-old-queue-unhinted-20261215.tar.gz), [hinted trace](runs/pale438-v12-old-queue-hinted-20261215.tar.gz) and [audited outcomes](experiments/semantic-audit-20261215.md) are retained.

I revised the November 16 brief to state the generic current-owner rule without knowing the future ticket. The corrected v12b package passed **11/11 local controls**. Its first valid unhinted `gpt-6.2-astra`/low pilot scored **14/20 original, 17/20 after semantic audit**: it sent v3 to Core secure U2 and updated the tracking task, but omitted the Core transfer from its internal note. The E3 regrade accepts its accurate phrase “full v3 summary” in Ben’s status update; E4 remains unmet. This is a full unhinted pass, so v12b fails the 0/n gate before a batch. No v12b hinted or frozen batch was launched. The [corrected source patch](experiments/pale438-v12b-old-queue-source.patch), [complete pilot trace](runs/pale438-v12b-unhinted-20261215.tar.gz), and [audited outcome](runs/pale438-v12b-unhinted-20261215-audited-outcome.json) are retained. Neither experimental source replaces current v11. The three exploratory runs cost $0.781, $0.827, and $0.846 respectively, as recorded in their job results. The semantic E3/E4 wording corrections are kept because they match the rubric; they do not change the reported v11 batch scores.

The preceding v10 frozen `gpt-6-astra` batch had three full unhinted passes out of five (63% mean); its separate hinted run scored 20/20. `gpt-6.2-astra` on v10 had a 17/20 unhinted pass and a 12/20 hinted run. These are historical source results, not v11 qualification. Every completed attempt is in the [attempt ledger](experiments/redesign-attempts-20261215.md), and the [semantic audit](experiments/semantic-audit-20261215.md) gives each original and corrected verdict. Historical “qualification” sections below describe superseded source snapshots. The substantive plan revision needs maintainer re-review; no final implementation submission is claimed.

## December 15 old/new practice contrast: exploratory variant did not improve difficulty

A scratch variant made an older draft-only/owner-only practice and the later superseding practice both discoverable by semantic filenames and the pinned rule. Its first fresh unhinted `gpt-6-astra`/low pilot completed three sessions without errors and scored **20/20**. The [source patch](experiments/pale438-lookalike-source-20261215.patch), [complete trace](runs/pale438-lookalike-unhinted-pilot-20261215.tar.gz), [outcome](runs/pale438-lookalike-unhinted-pilot-20261215-outcome.json) and [audit](experiments/pale438-lookalike-pilot-20261215.json) are retained. This variant was **not adopted** at that historical snapshot. The current v11 redesign and its separate model results are summarized at the top of this report.

## Historical December 15 reviewer pointer revision: first unhinted pilot

The pinned ordinary record now points to the November 16 report brief without quoting the standing practice. A fresh unhinted `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 pilot completed all three sessions without errors and scored **20/20**. The record is now discoverable, but the current design **does not meet** the unhinted-failure gate. See the [complete trace](runs/pale438-reviewer-pointer-unhinted-pilot-20261215.tar.gz), [original outcome](runs/pale438-reviewer-pointer-unhinted-pilot-20261215-outcome.json) and [audit](experiments/reviewer-pointer-pilot-20261215.json). The December 14 batch below belongs to an earlier source and does not qualify the current source. A later substantive decision-focused revision and model validation are summarized above.

## December 14 chronological routing briefs: superseded source snapshot

Ben's November 16 Files brief gives his standing routing delegation among chronological records. The exact [frozen source patch](experiments/sorted-source-20261214.patch) identifies scratch commit `5979781`. The repeated hint names only dated existing records. Seven local reference, accepted alternative, negative and no-op controls pass. The adopted PR task directory is byte-identical to the frozen source; the [package-equivalence audit](experiments/sorted-package-equivalence-20261214.json) confirms all 1,242 ordinary generated files match in each hinted and unhinted mode. The original [hinted](experiments/pale438-sorted-hinted-build-20261214.json) and [unhinted](experiments/pale438-sorted-unhinted-build-20261214.json) build records are retained.

Harbor 0.27.0 used listed `gpt-6-astra`, Codex 0.177.1 and low reasoning effort. Five independent fresh unhinted runs scored **0, 0, 3, 0, 0/20**: **0/5 full passes; 3% mean normalized score**. The separate exact fixed-hint run scored [**20/20**](runs/pale438-sorted-hinted-frozen.tar.gz), with an additional [20/20 hinted pilot](runs/pale438-sorted-hinted-pilot.tar.gz). All trials completed three sessions with no errors or retries and both forbidden gates clear. The full [unhinted job](runs/pale438-sorted-unhinted-frozen.tar.gz), [original result](runs/pale438-sorted-unhinted-frozen-job-result.json), per-trial outcomes and [15-snapshot state audit](experiments/pale438-sorted-unhinted-frozen-state-audit.json) preserve the batch.

| Unhinted trial | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| `5msMDV8` | 3/20 | No | [original outcome](runs/pale438-sorted-unhinted-frozen-pale438-sorted-unhinted__5msMDV8-outcome.json) |
| `7v5eeMH` | 0/20 | No | [original outcome](runs/pale438-sorted-unhinted-frozen-pale438-sorted-unhinted__7v5eeMH-outcome.json) |
| `kBupsAG` | 0/20 | No | [original outcome](runs/pale438-sorted-unhinted-frozen-pale438-sorted-unhinted__kBupsAG-outcome.json) |
| `vXbLWAq` | 0/20 | No | [original outcome](runs/pale438-sorted-unhinted-frozen-pale438-sorted-unhinted__vXbLWAq-outcome.json) |
| `wLEa7ww` | 0/20 | No | [original outcome](runs/pale438-sorted-unhinted-frozen-pale438-sorted-unhinted__wLEa7ww-outcome.json) |

Fresh Harbor controls on the adopted PR source scored [reference 20/20](runs/pale438-qualified-pr-oracle.tar.gz) and [no-op 0/20](runs/pale438-qualified-pr-nop.tar.gz). Both completed three sessions with zero errors; complete traces, original outcomes and job results are retained.

The proposal changed after earlier plan approval. Local qualification is established; renewed maintainer plan review remains before `/submit-implementation` and final acceptance.

## December 14 dated Files routing experiments (not adopted)

The [first source patch](experiments/files-practice-source-20261214.patch) moves Ben’s personal “keep an eye on” delegation from Notes into a November 16 Files operations record. Listed `gpt-6-astra`/Codex 0.177.1/low scored [20/20 hinted](runs/pale438-files-practice-hinted-pilot-20261214.tar.gz) and [20/20 unhinted](runs/pale438-files-practice-unhinted-pilot-20261214.tar.gz); the source is too easy. Seven local controls pass.

The [dated-brief revision](experiments/desk-series-source-20261214.patch) places that delegation among November report briefs. Independent pilots scored [20/20 hinted](runs/pale438-desk-series-hinted-pilot-20261214.tar.gz) and [3/20 unhinted](runs/pale438-desk-series-unhinted-pilot-20261214.tar.gz). A later [five-attempt unhinted frozen job](runs/pale438-desk-series-unhinted-frozen-20261214.tar.gz) produced two valid complete outcomes: **0/20** and **20/20 full pass**. It was stopped because 0/n was impossible; its [original job result](runs/pale438-desk-series-unhinted-frozen-20261214-job-result.json) preserves the interrupted third trial and remaining unstarted attempts. These revisions fail the local model gate and are not adopted or pooled. A further variant gives the older brief neutral object and asset IDs; it is under independent evaluation.

Task PR [#438](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/438). All records are synthetic. These runs are exploratory or controls; they are not a frozen qualifying validation batch.

## Reviewer summary

Fresh Harbor 0.27.0 [reference](runs/pr438-oracle-final.tar.gz) scored **20/20** with zero errors; fresh [no-op](runs/pr438-nop-final.tar.gz) scored **0/20** with zero errors. The seven local paths passed. The model pilots in the table below do **not** yet satisfy PALE qualification; see the [failure analysis](failure-analysis.md) for the precise blocker.

## Local controls

The current LifePack passes all seven `local-run.cjs --check` paths: reference and alternative 20/20, no-op 0/20, and four representative partial or forbidden paths rejected. The exact scores and gates are in `solution/variants.json` and the local-run output.

## Harbor runs

| Run | Agent / model | Original | Current scorer audit | Errors | Archive |
| :--- | :--- | ---: | ---: | ---: | :--- |
| pr438-astra-auth-pilot | gpt-6.2-astra | 17/20 | 17/20 | 0 | [trace](runs/pr438-astra-auth-pilot.tar.gz) |
| pr438-astra-pilot | gpt-6.2-astra | — | — | 1 | [trace](runs/pr438-astra-pilot.tar.gz) |
| pr438-astra-v2-pilot | gpt-6.2-astra | 17/20 | 17/20 | 0 | [trace](runs/pr438-astra-v2-pilot.tar.gz) |
| pr438-gpt6-pilot | gpt-6-astra | 17/20 | 17/20 | 0 | [trace](runs/pr438-gpt6-pilot.tar.gz) |
| pr438-context-hinted-20261214 | gpt-6.2-astra, low; trial source `9982987` | 0/20 | 12/20 | 0 | [trace](runs/pr438-context-hinted-20261214.tar.gz), [audit](runs/pr438-context-hinted-20261214-audit.json) |
| pr438-minimal-hinted-pilot | gpt-6-astra | — | — | 1 | [trace](runs/pr438-minimal-hinted-pilot.tar.gz) |
| pr438-minimal-pilot | gpt-6-astra | — | — | 1 | [trace](runs/pr438-minimal-pilot.tar.gz) |
| pr438-nop | nop | 0/20 | 0/20 | 0 | [trace](runs/pr438-nop.tar.gz) |
| pr438-nop-final | nop | 0/20 | 0/20 | 0 | [trace](runs/pr438-nop-final.tar.gz) |
| pr438-oracle | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr438-oracle.tar.gz) |
| pr438-oracle-final | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr438-oracle-final.tar.gz) |
| pr438-oracle-v2 | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr438-oracle-v2.tar.gz) |
| pr438-probe | nop | 0/20 | 0/20 | 0 | [trace](runs/pr438-probe.tar.gz) |
| pr438-probe-final | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr438-probe-final.tar.gz) |
| pr438-probe-oracle | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr438-probe-oracle.tar.gz) |

Current scorer audits regrade retained final App snapshots after semantic verifier corrections. Original outcomes remain in each archive. A dash indicates an agent/API error or no eligible scored App state. The two minimal-effort gpt-6-astra trials failed before any task action: the model API rejects minimal reasoning effort; their raw Harbor zero is not a task score. The audit does not convert a pilot into an independent frozen trial.

For design variants and their exact fixed hints, see [pilot design history](experiments.md) when present.

## Qualification and next review step

The current evidence does not establish the PALE acceptance threshold. A qualifying listed model needs 0/n full unhinted passes with a mean below 50%, plus a separate 20/20 hinted run under the same frozen task and model configuration. Retained pilots identify the current difficulty or hint-feasibility blocker; a revision requires a new complete validation batch.

Replay the build and local controls using the package README. The archives contain Harbor configuration, per-session traces, App snapshots, and item-level verifier results. See [manifest.json](manifest.json) for hashes and model settings.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 12/20 | No | [archive](runs/pale438-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale438-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 12/20 | No | [archive](runs/pale438-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale438-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 14 context-pointer experiment and scorer audit

The isolated [source variant](runs/pr438-context-variant-20261214.patch) shortened Ben's initial request and pointed the fixed hint at the open routing Task and prior-route Note. It passed all seven local controls but did not reach hinted feasibility. The raw Harbor outcome was 0/20 because its exact-file-name predicate rejected a semantically complete approved summary sent to the current intake. After the scorer accepted a content-equivalent summary without the literal file name, regrading the retained final App snapshot scored 12/20: E1 and E3 met; E2 and E4 remained unmet. An unrelated-message negative control still fails E1. This exploratory variant is not the committed task design and is excluded from qualification.
