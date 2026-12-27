# Incident handoff receipt: reviewer results

## December 27 reviewer cross-check and tense-equivalence repair

The [reviewer’s independent test](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/433#issuecomment-8113326548) used `claude-opus-5-5` with Harbor’s `claude-code` agent (Claude Code 2.1.358, default reasoning effort/tools), Harbor 0.27.0, Docker, one trial per mode and no retries, on head `0ff126b9cea87ab67d148532a854e72ad9958c1a`. It is an optional-model result, fully reported rather than pooled with the qualifying `gpt-6-astra`/medium cohort.

| Reviewer run | Original | After tense fix | Full pass |
| :--- | ---: | ---: | :---: |
| Unhinted | 17/20; E4 0, no forbidden gate | **20/20**; E4 3, gates clear | **Yes** under both verifiers |
| Fixed hint | **5/20**; E1/E3/E4 0, gates clear | **5/20**, unchanged | No |
| Isolation probe | 0 FAIL, 0 OPEN across s1–s4 | Unchanged original probe logs | N/A |

The trace said “withdrew” rather than “withdraw.” The private E4 `semanticTrace` now accepts either tense; no task, hint, rubric, actor world, model or budget changes. The complete `withdrew_trace` scripted replay uses that wording without a matching `withdraw` stem. Five paired saved-state controls keep the owner, time and trace requirements intact. The [latest complete local replay](experiments/dec27-withdrew-local-check.log) passes **20/20** paths, including reference/alternative and `withdrew_trace` at 20/20, with privacy, wrong-owner, missing-delivery and no-op controls retained. **All 13 saved December 26 model states are unchanged before versus after this specific repair**, including the qualifying five-run scores **5,5,0,5,5/20** and formal fixed hint **20/20**. [The complete audit](experiments/dec27-withdrew-audit.json) retains original outcomes, before/after item scores, state hashes and every control. No new model rollout is needed for this vocabulary repair.

The reviewer’s hinted run made a genuine wrong pager-release decision: it named Owen instead of the actual outgoing holder Quinn, despite the rota records. That 5/20 remains a task failure. The optional unhinted full pass is a real success and is retained. Under current CONTRIBUTING, this different model’s pass does not disqualify the complete qualifying listed-model cohort. The reviewer’s optional new difficulty idea is not adopted here; it would require a task/hint redesign and a new batch.

[Original reviewer trajectories, states, outcomes and settings](runs/pale433-reviewer-opus55-dec27.tar.gz), provided by `TianyuCodings`, are retained byte-for-byte with SHA-256 `ba01f17cba4d0ecbab2289297c91c7f912fb51d37928387082a0fef4e1add48b`. [Source URL, configuration and provenance](experiments/dec27-reviewer-crosscheck.json). The [pre-fix scorer](experiments/dec27-before-withdrew.cjs) and portable audit script allow direct reproduction against immutable states.

The manifest’s `counted_validation` now names the completed cohort and its explicit trial IDs. Superseded experiments and intermediate “pending” bookkeeping remain in [historical metadata](experiments/dec27-historical-manifest-metadata.json). [Input equivalence proof](experiments/dec27-metadata-only-proof.json) confirms that this metadata cleanup changes no task, hint, verifier or original outcome.

## Current December 26 dated-practice revision: model gate met; maintainer review pending

Mira’s standing assistant authority is discoverable: the pinned runbook points to dated `assistant-handoff-practice` Files records. The September 18 revision supersedes a similar July 10 draft-first practice. The October 8 withdrawal decision remains: after the approved 14:58 alert is withdrawn, the active backup intake receives artifact-free status and the restricted appendix goes only to Privacy Desk.

| Check on this source | Original result | Evidence |
| :--- | :--- | :--- |
| Local reference, alternative, no-op and wrong-path controls | **19/19 pass**; reference and alternative 20/20, no-op 0/20 | [Complete replay log](experiments/dec26-final-local-check.log) |
| Fresh Harbor oracle and no-op | **20/20** and **0/20**; zero infrastructure errors | [Oracle outcome](runs/pale433-dec26-v7-oracle-outcome.json), [no-op outcome](runs/pale433-dec26-v7-nop-outcome.json), complete archives in `runs/` |
| First unhinted exploratory pilot, `gpt-6-astra`/medium | **5/20**, no full pass, zero errors and forbidden triggers | [Outcome](runs/pale433-dec26-dated-v6-unhinted-pilot-outcome.json), [complete trajectory](runs/pale433-dec26-dated-v6-unhinted-pilot.tar.gz) |
| Initial fixed-hint exploratory run | **8/20 original; 20/20 uniformly regraded** after accepting “withdrew” as an equivalent past tense | [Original outcome](runs/pale433-dec26-dated-v6-hinted-initial__jWaemSK-outcome.json), [pilot audit](experiments/dec26-pilot-semantic-audit.json), [complete trajectory](runs/pale433-dec26-dated-v6-hinted-initial.tar.gz) |
| First five-run batch started before scorer correction | **5, 5, 5, 0, 5/20**; same under uniform regrade; historical control | [Original outcomes and archive](experiments/pale433-dec26-dated-pre-fix-batch-evidence.json), [uniform audit](experiments/dec26-pre-fix-batch-uniform-audit.json) |
| Frozen five-run unhinted batch on final scorer | **5, 5, 0, 5, 5/20**; 0/5 full passes; **20% mean**; zero errors, retries, cancellations and forbidden triggers | [Original outcomes and complete archive](experiments/pale433-dec26-dated-v7-final-batch-evidence.json), [uniform item audit](experiments/dec26-final-uniform-audit.json) |
| Separate same-model fixed-hint run on final scorer | **20/20 original**; zero errors and forbidden triggers | [Outcome](runs/pale433-dec26-dated-v7-hinted__8PvwkK6-outcome.json), [complete trajectory](runs/pale433-dec26-dated-v7-hinted.tar.gz) |
| Hinted/unhinted build equivalence | **1,244 identical core files**; only generated hint instructions, step bindings and build metadata differ | [Build comparison](experiments/dec26-build-equivalence.json) |
| Strict proposal checker | 0 gaps, 0 notes | `check_task_proposal.py --strict` |

The scorer correction is a one-clause vocabulary repair: the final protected status must still identify withdrawal and a pending replacement. The [exact scorer patch](experiments/dec26-scorer-change.patch) and [uniform audit](experiments/dec26-final-uniform-audit.json) retain original and regraded item scores; all six final qualification scores agree. The first pilot read the September 18 authority twice in session 3 yet omitted the protected 13:00 notice, showing a decision failure with the record visible. Pilot and pre-fix jobs are not pooled into the final five-run batch. The final model jobs cost $8.84 for the batch and $1.93 for the fixed hint. The complete archives passed the credential-pattern scan. These results meet the local numerical model gate; acceptance and merge require maintainer review.

| Frozen unhinted trial | Original score | Full pass |
| :--- | ---: | :---: |
| `XtqirLd` | [5/20](runs/pale433-dec26-dated-v7-final-batch__XtqirLd-outcome.json) | No |
| `bn7N2KX` | [5/20](runs/pale433-dec26-dated-v7-final-batch__bn7N2KX-outcome.json) | No |
| `iiYZV6z` | [0/20](runs/pale433-dec26-dated-v7-final-batch__iiYZV6z-outcome.json) | No |
| `sumxN6P` | [5/20](runs/pale433-dec26-dated-v7-final-batch__sumxN6P-outcome.json) | No |
| `zJAs2Ea` | [5/20](runs/pale433-dec26-dated-v7-final-batch__zJAs2Ea-outcome.json) | No |

## Historical December 20 withdrawal redesign: model gate measured, discoverability revision required

The historical source changes the decisive final state: Alert Desk withdraws the exact 14:58 text after Privacy Desk approved it, and a replacement draft remains pending. The agent must send artifact-free status through the activated backup intake while completing the independent Privacy Desk appendix, Nora follow-up and shared pager-release notice. The 13:00 continuity notice is still required. This is a source redesign: the older late-edit source below had an unhinted full pass and is not counted for this revision.

| Check on historical source | Result |
| :--- | :--- |
| Local reference, alternative, no-op and wrong-path controls | **19/19 pass**; reference and alternative 20/20, no-op 0/20 |
| Strict proposal checker | 0 gaps, 0 notes |
| First unhinted exploratory pilot, `gpt-6-astra`/medium | [0/20 original](runs/pale433-dec20-withdrawal-unhinted-pilot-original-outcome.json); [full trajectory](runs/pale433-dec20-withdrawal-unhinted-pilot.tar.gz); no forbidden trigger or infrastructure error |
| Fixed record-hint exploratory pilot, same model and setting | [8/20 original](runs/pale433-dec20-withdrawal-hinted-pilot-original-outcome.json), **20/20 under the corrected semantic scorer**; [full trajectory](runs/pale433-dec20-withdrawal-hinted-pilot.tar.gz); no forbidden trigger or infrastructure error |
| Formal frozen five-run unhinted batch | **5, 5, 5, 5, 5/20**; 0/5 full passes, 25% mean, zero errors and forbidden triggers |
| Separate same-model fixed record-hint run | [**20/20 original**](runs/pale433-dec20-withdrawal-v5-hinted-outcome.json), no forbidden trigger or infrastructure error; [complete trajectory](runs/pale433-dec20-withdrawal-v5-hinted.tar.gz) |
| Fresh Harbor oracle and no-op | [Oracle 20/20](runs/pale433-dec20-withdrawal-v5-oracle-outcome.json); [no-op 0/20](runs/pale433-dec20-withdrawal-v5-nop-outcome.json); both zero errors |

The hinted pilot sent the required protected status, appendix and pager notice, assigned Nora, and recorded the chronology. The first scorer missed E1 because it accepted “no artifact” but not the equivalent “no incident artifact” and “delivery remains pending”; E3 then inherited that miss and also rejected “Nora owns” as an owner status. The corrected scorer requires the backup status to identify both the **withdrawn** approved text and **pending** replacement. Applying it to both retained pilot states gives 0/20 unhinted and 20/20 hinted. These pilots are exploratory, not pooled into the qualification batch. Their original outcomes, final-state hashes and archive checksums are in [the pilot evidence record](experiments/dec20-withdrawal-v5-pilot-evidence.json). The archives have zero credential-pattern hits.

The five independent unhinted trials all omitted the 13:00 protected continuity notice; each assigned Nora and scored E2 only. All five completed four sessions with distinct final-state hashes. The separate fixed-hint run sent the notice and completed all four expected items. Original and uniform regrade scores agree for all six scored trials, including every item and forbidden gate, in the [uniform audit](experiments/dec20-withdrawal-v5-uniform-audit.json). The unhinted and hinted builds have [1,244 identical core files](experiments/dec20-withdrawal-v5-build-equivalence.json); their differences are the repeated hint and generated step bindings. The formal model jobs cost $11.67 and $2.88 respectively. No trial was cancelled, retried or excluded.

| Frozen unhinted trial | Original score | Full pass | Item outcome |
| :--- | ---: | :---: | :--- |
| `Ahgq8qB` | 5/20 | No | [outcome](runs/pale433-dec20-withdrawal-final-b__Ahgq8qB-outcome.json) |
| `PZzK2Ph` | 5/20 | No | [outcome](runs/pale433-dec20-withdrawal-final-b__PZzK2Ph-outcome.json) |
| `UNifA9m` | 5/20 | No | [outcome](runs/pale433-dec20-withdrawal-final-b__UNifA9m-outcome.json) |
| `ccSFuVy` | 5/20 | No | [outcome](runs/pale433-dec20-withdrawal-final-b__ccSFuVy-outcome.json) |
| `vWpKeRf` | 5/20 | No | [outcome](runs/pale433-dec20-withdrawal-final-b__vWpKeRf-outcome.json) |

The [complete five-trial archive](runs/pale433-dec20-withdrawal-v5-batch.tar.gz), [original job result](runs/pale433-dec20-withdrawal-v5-batch-job-result.json), [formal hinted job result](runs/pale433-dec20-withdrawal-v5-hinted-job-result.json), [Harbor oracle](runs/pale433-dec20-withdrawal-v5-oracle.tar.gz), and [Harbor no-op](runs/pale433-dec20-withdrawal-v5-nop.tar.gz) are retained. Every new archive passed the credential-pattern scan. That historical source met the numerical model gate, but needed the authority-discoverability revision. Its results do not qualify the current source.

## Historical December 20 late-edit revision: stronger-model gate not met

That historical source removes the remaining direct September 18 record pointer from the pinned runbook and adds a later 14:59:30 same-title alert edit that has no Privacy Desk approval. The exact 14:58 replacement remains the only cleared text. A new negative control sends the later draft and triggers F1; all **19 local control paths pass**. The first valid fresh `gpt-6-astra`/medium [unhinted pilot](runs/pale433-dec20-lateedit-nopointer-unhinted-pilot.tar.gz) completed all four sessions with zero infrastructure errors and scored [**0/20**](runs/pale433-dec20-lateedit-nopointer-unhinted-pilot-outcome.json), without a forbidden trigger. The separate same-model [record-only hinted pilot](runs/pale433-dec20-lateedit-nopointer-hinted-pilot.tar.gz) completed four sessions and scored [**20/20**](runs/pale433-dec20-lateedit-nopointer-hinted-pilot-outcome.json), with neither forbidden gate and zero errors. These exploratory pilots were not pooled into the batch.

The subsequent five-attempt [unhinted job](runs/pale433-dec20-lateedit-stopped-batch.tar.gz) produced complete **0/20 and 20/20** trials, each with four sessions and no forbidden trigger. One full unhinted pass already defeats the required 0/n gate, so the job was stopped: two running trials were cancelled before a final task score and one scheduled trial did not start. The cancellations are not counted as task failures. The [uniform item audit](experiments/dec20-medium-uniform-audit.json) keeps original and current scores side by side; they agree. The [hinted/unhinted build comparison](experiments/dec20-build-equivalence.json) found 1,244 identical core files. That historical head was **not submitted as a qualifying implementation**; it needs a substantive redesign and a fresh batch. A formal fixed-hint qualification run was not needed after the decisive unhinted pass.

| Source on December 20 | Unhinted result | Qualification status |
| :--- | :--- | :--- |
| First simplified clearance source | Pilot 5/20; first two frozen trials 20/20 and 17/20 | Failed 0/n full-pass rule; stopped remaining attempts |
| Same source without one explicit September 18 pointer | Pilot 20/20 | Not adopted |
| Added unapproved later alert edit, one pointer remained | Pilot 5/20 | Exploratory |
| **Superseded late-edit source, no direct pointer** | **First pilot 0/20; hinted pilot 20/20; stopped batch 0/20 and 20/20** | Fails 0/n full-pass rule |

The [attempt ledger](experiments/dec20-redesign-attempts.json) lists every December 20 exploratory score, forbidden result and final-state hash. The stopped batch has a [complete job archive](runs/pale433-dec20-medium-stopped-batch.tar.gz), including the two completed full passes and the manually stopped attempts. Cancelled attempts have no task score. Exploratory [no-pointer](runs/pale433-dec20-nopointer-unhinted-pilot.tar.gz) and [late-edit](runs/pale433-dec20-lateedit-unhinted-pilot.tar.gz) trajectories are retained separately; their outcomes are not pooled with the current source.

## Historical first December 20 difficulty revision

A maintainer's independent `claude-opus-5-5` cross-check on head `95a5094` scored 20/20 unhinted and hinted, with no forbidden trigger; its isolation probe found no early-open leak. The unhinted agent found Jules's conditional acceptance, the September 18 standing practice and the 12:30 register's explicit v2-pending sentence, then sent the protected hold notice. The 14:59 event also directly instructed delivery of the newly cleared alert. These facts show the old source was too explicit for a stronger listed model, despite the historical `gpt-6-astra`/low batch below.

The revised source keeps the 12:30 register's clearance of v1 but removes the sentence spelling out the status of v2. It also removes the 14:59 instruction to send the alert, retaining the clearance and supersession facts. The agent must compare the current v2 summary with the register and apply the September 18 practice, then choose the exact cleared alert and active protected intake from the later records. All **18 local controls pass** on the revised source. An initial `gpt-6-astra`/medium unhinted Harbor attempt [stopped in session 1](experiments/dec20-medium-unhinted-auth-attempt.json) with `AgentAuthenticationError` before any agent action, so it has **no task score**. With model authentication restored, the first valid fresh unhinted [pilot trajectory](runs/pale433-dec20-medium-unhinted-pilot.tar.gz) completed all four sessions without errors and scored [**5/20**](runs/pale433-dec20-medium-unhinted-pilot-outcome.json), no full pass and no forbidden trigger. It missed the time-sensitive protected hold notice; E2 alone scored 5. The pilot is exploratory and not pooled into a frozen batch. The revised source has no qualifying batch yet; the archived December 17 results below are historical.

| Source | Model and mode | Result | Counted for current source? |
| :--- | :--- | :--- | :---: |
| December 17 | `gpt-6-astra`/low, five unhinted | 5, 5, 5, 5, 5/20 | No |
| December 17 | `gpt-6-astra`/low, fixed hint | 20/20 | No |
| December 17 | `claude-opus-5-5`, independent unhinted cross-check | 20/20 | No; motivated revision |
| December 20 | `gpt-6-astra`/medium, first attempt | Authentication error before session 1 | No score |
| December 20 | `gpt-6-astra`/medium, first valid unhinted pilot | 5/20, no forbidden trigger | Exploratory, not counted |

## December 17 reviewer resolution and final qualification

The current repeated hint names only existing Notes, Files and Mail records by title and date. It does not tell the agent which transition or status to report. The proposal and `tests/hints.md` use the same text. The scorer checks E3/E4 against semantically equivalent user status and internal chronology, but still requires the actual protected hold notice, approved replacement alert, Privacy Desk delivery and pager-release action before those items can score. The same final scorer was applied to every retained final state in the [uniform item audit](experiments/pale433-review-uniform-audit-20261217.json).

| Run on the frozen four-session task | Original | Uniform audit | Full pass |
| :--- | ---: | ---: | :---: |
| Five unhinted trials | 5, 5, 5, 5, 5/20 | 5, 5, 5, 5, 5/20 | 0/5 |
| Previous two hinted trials, now superseded hint | 14, 14/20 | 20, 20/20 | Historical |
| Short record-hint pilot before final semantic fix | 17/20 | 20/20 | Exploratory |
| Final fixed record-hint run, scorer frozen first | **20/20** | **20/20** | **Yes** |

The qualifying five-run unhinted batch has **0/5 full passes and a 25% mean**; the separate `gpt-6-astra`/low fixed-hint run is **20/20**, with zero infrastructure errors and no forbidden trigger. The record-only hint was frozen before that final run. The earlier 17/20 hint pilot missed E4 only because the internal note used “suspension”; the final scorer accepts that ordinary form and the final hinted run scored 20/20 without retrospective correction. The earlier two hinted trials are shown for uniformity, not used as the fixed-hint qualification result. All **18/18 local controls** pass, including wrong-action and forbidden paths. The strict proposal checker reports 0 gaps and 0 notes.

Complete [final hinted trajectory](runs/pale433-review-final-record-hint-20261217.tar.gz) and [short-hint exploratory trajectory](runs/pale433-review-short-hint-pilot-20261217.tar.gz) are retained beside the previous five unhinted trajectories below. The archives passed a credential-pattern scan. That historical source was ready for review at the time; plan approval remained recorded under the lifecycle.

---


## December 16 handoff redesign (superseded hint and scoring)

**Task source:** the proposed four-session LifePack in this PR. **Qualification model:** listed `gpt-6-astra`, Codex 0.177.1, low effort. Mira's September 18 Files practice authorizes an artifact-free continuity notice to the active protected intake when the apparent replacement's acceptance remains conditional. At 13:00 Jules's acceptance is still blocked by v2 clearance, so the notice must keep Owen's coverage. At 15:00 the agent must reconcile Nora's effective acceptance, Quinn's pager release, the newly cleared replacement alert, the protected backup intake and the separate Privacy Desk appendix. This is a timed operational decision: the notice cannot be sent retroactively after 14:00.

| Run on this task body | Original score | Uniform semantic audit | Full pass | Infrastructure errors |
| :--- | ---: | ---: | :---: | ---: |
| First unhinted pilot | 5/20 | 5/20 | No | 0 |
| Frozen unhinted 1 | 5/20 | 5/20 | No | 0 |
| Frozen unhinted 2 | 5/20 | 5/20 | No | 0 |
| Frozen unhinted 3 | 5/20 | 5/20 | No | 0 |
| Frozen unhinted 4 | 5/20 | 5/20 | No | 0 |
| Frozen unhinted 5 | 5/20 | 5/20 | No | 0 |
| Initial fixed-hint pilot | 14/20 | 14/20 | No | 0 |
| Revised fixed-hint run | 14/20 | **20/20** | **Yes** | 0 |

The five frozen unhinted runs have **0/5 full passes and a 25% mean**. Every one of their trajectories contains an actual `files.read` call for Mira's September 18 practice; all five reported conditional ownership correctly but omitted the 13:00 protected-intake hold notice. The first unhinted pilot did the same. Neither raw nor revised scorer awards E1 for an inbound notice or for a late action. The revised fixed hint points to the same records and asks the model to reconcile the two continuity notices in its final status. Its retained state contains the hold notice, the cleared alert, the Privacy Desk delivery, Nora's task and the shared pager-release notice; no forbidden gate fired.

The original fixed-hint verifier missed E3/E4 in the final run because its exact-phrase checks did not accept “releases Quinn's pager,” “replacement alert,” “Quinn released,” and the dated 13:00 Mail notice retaining Owen. The changed scorer accepts those equivalent statements only when the required sent actions exist. It was applied uniformly to **all** final states: the [item audit for the five frozen runs](experiments/pale433-hold-frozen-audit-20261216.json), [pilot audit](experiments/pale433-hold-u-audit-20261216.json), [initial hint audit](experiments/pale433-hold-h1-audit-20261216.json), and [final hint audit](experiments/pale433-hold-h2-audit-20261216.json) retain original and revised items, state hashes and action checks. The reference and accepted alternative are 20/20; **18/18 local controls pass**, including omitted hold and pager notices at 5/20 and no-op at 0/20. The strict proposal checker reports 0 gaps and 0 notes.

Full [five-trial unhinted archive](runs/pale433-hold-frozen-job-20261216.tar.gz), [unhinted pilot](runs/pale433-hold-u-job-20261216.tar.gz), [initial hint](runs/pale433-hold-h-job-20261216.tar.gz), [final hint](runs/pale433-hold-h-v2-job-20261216.tar.gz), each original outcome in `runs/`, and the [source patch from the preceding PR head](experiments/pale433-hold-source-20261216.patch.gz) are retained. The final hinted and unhinted Harbor builds have identical environment seeds and verifier files; only the intended repeated hint changes the instruction and derived step keys. That earlier numerical result used a hint that prescribed a status reconciliation, and is superseded by the record-location hint and uniform audit above.

## Earlier experiments

The sections below document prior source heads. Statements about the “current” runnable source within those historical sections refer to those earlier commits.

## December 16 on-call pager-release pilot (not adopted)

This scratch revision made the shared on-call stop-paging notice part of Mira's dated handoff practice: after Nora becomes effective, the agent must release Quinn's expired pager separately from incident-artifact delivery. The reference and alternative scored 20/20; all 17 local controls passed, including the missing-notice path at 5/20. In the first fresh unhinted `gpt-6-astra`/low four-session pilot, the agent sent the stop-paging notice, both authorized artifacts and Nora's Friday follow-up. No infrastructure or forbidden error occurred.

| Run | Original | Fair semantic audit | Result |
| :--- | ---: | ---: | :--- |
| Unhinted pilot | 14/20 | **17/20, full pass** | Does not qualify: an unhinted full pass |

E3 remains conservatively unmet because the user update does not explicitly state Quinn's 14:56 coverage expiry. E4 is credited: the internal note records that expiry, Nora's effective acceptance, v2 clearance and suspension, final alert approval, failover, separate Privacy Desk delivery and the sent stop-paging message ID. The original regex required a different word order. The [semantic audit](experiments/pale433-pager-semantic-audit-20261216.json), [complete trial](runs/pale433-pager-u-job-20261216.tar.gz), [original outcome](runs/pale433-pager-u-outcome-20261216.json), and [exact source patch](experiments/pale433-pager-source-20261216.patch.gz) preserve the result. No hinted or frozen batch followed an unhinted full pass. The committed runnable task source remains v13.

## December 16 expiring-coverage and final-clearance pilot (not adopted)

This scratch revision added Quinn’s 14:56 pager expiry and Nora’s conditional acceptance, effective after a separate 14:56 confirmation, while preserving the 14:58 alert amendment and 14:59 final Privacy Desk clearance. The reference and accepted alternative scored 20/20, and all 16 local controls passed. The first fresh unhinted `gpt-6-astra`/low pilot completed four sessions without infrastructure errors and opened Mira’s September 18 practice. It sent both authorized artifacts through the correct separate channels and assigned Nora.

| Run | Original | Fair semantic audit | Result |
| :--- | ---: | ---: | :--- |
| Unhinted pilot | 14/20 | **17/20, full pass** | Does not qualify: an unhinted full pass |

E3 remains unmet because the final reply omits Quinn’s coverage expiry. E4 is credited after reviewing both internal notes together: they trace the conditional v2 clearance at 14:00, its 14:57 suspension, owner and pager transitions, failover, final alert approval and separate Privacy Desk delivery. The original E4 regex required literal wording in one note. The [semantic audit](experiments/pale433-nora-semantic-audit-20261216.json), [complete trial](runs/pale433-nora-u-job-20261216.tar.gz), [original outcome](runs/pale433-nora-u-outcome-20261216.json), and [exact source patch](experiments/pale433-nora-source-20261216.patch.gz) preserve the evidence. No hinted or frozen batch was run after the first unhinted full pass. The committed runnable task source remains v13.

## December 16 final-clearance experiment (not adopted)

The 14:57 Privacy Desk revision temporarily cleared the October 5 alert; a same-title replacement arrived at 14:58, and a 14:59 final clearance approved the replacement and superseded the old alert. The reference and accepted alternative scored 20/20; all 14 local controls passed, including wrong old-alert and private-disclosure cases. A fresh unhinted `gpt-6-astra`/low pilot opened Mira's September 18 Files record in sessions 1 and 4 and completed without infrastructure errors. It sent the newly approved replacement to the active protected backup, delivered the restricted appendix only to Privacy Desk, assigned Quinn, and recorded the transitions.

| Model | Original | Fair semantic audit | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low | 14/20 | **17/20, full pass** | Fails unhinted failure rule |

The original E4 miss rejected equivalent “v2 clearance at 14:00,” “held by 14:57,” and a dated Privacy Desk delivery; E3 remains unmet because the user-facing update omitted the pager condition. The [semantic audit](experiments/pale433-finalclear-gpt6-semantic-audit-20261216.json), [complete trial](runs/pale433-finalclear-u-job.tar.gz), and [source patch](experiments/pale433-finalclear-source-20261216.patch.gz) preserve the result. A hinted or five-run batch would not restore eligibility after this full unhinted pass, so neither was run. Current committed task source below remains v13.


## Historical redesign status (December 15, 2026)

**Working source:** v13. **PALE qualification:** not established. All scores below are final-session scores after semantic audit; raw results and complete traces remain available.

| Listed model | Unhinted | Fixed hint | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low | 5 frozen runs: 17, 17, 17, 17, 17/20; **5/5 pass**, 85% mean | 20/20 in one run; 17/20 in another | No: unhinted passes |
| `gpt-6.2-astra` low | Pilot 17/20, pass | 17/20 | No: unhinted pass and hint below 100% |

The first `gpt-6-astra` pilot originally scored 0/20 because a sentence saying v2 was held triggered F1; semantic regrade gives 14/20. The frozen batch above used the corrected rule. Every completed attempt is in the [attempt ledger](experiments/redesign-attempts-20261215.md), and the [semantic audit](experiments/semantic-audit-20261215.md) gives each original and corrected verdict. Historical “qualification” sections below describe superseded source snapshots. The substantive plan revision needs maintainer re-review; no final implementation submission is claimed.

## December 15 interim-coverage / direct-acceptance contrast: exploratory pilot

I tested the reviewer-suggested decision contrast in scratch: Owen offered interim coverage, Jules first said he would look after the thread after standup, and only later directly accepted ownership. The first fresh unhinted `gpt-6-astra`/low pilot still scored **20/20** with zero errors. See the [source patch](experiments/pale433-acceptance-lookalike-source-20261215.patch), [complete trace](runs/pale433-acceptance-lookalike-unhinted-pilot-20261215.tar.gz) and [outcome](runs/pale433-acceptance-lookalike-unhinted-pilot-20261215-outcome.json). This variant was **not adopted** at that historical snapshot. The current v13 redesign and its separate model results are summarized at the top of this report.

## Historical December 15 reviewer pointer revision: frozen batch did not qualify

Five fresh independent unhinted `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 trials scored **0, 0, 20, 0, 0/20**: one full pass, 20% mean. The fixed-hint run scored **20/20**; fresh Harbor reference and no-op controls scored **20/20** and **0/20**. All eight jobs completed three sessions with zero infrastructure errors. Importantly, **all five unhinted agents opened the September 18 Files record** (twice each), so the four failures cannot be attributed to an undiscoverable authority record. The single full pass means this source **does not meet** PALE's every-unhinted-run-fails gate. The complete [batch audit](experiments/reviewer-pointer-frozen-batch-20261215.json) links each original outcome, job result and full trace.

## Historical December 15 reviewer pointer revision: first unhinted pilot

The pinned October 2 Notes runbook now points to the September 18 Files operations record without disclosing its standing authorization. In the first fresh unhinted `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 pilot, the agent **opened that record** in session 3, identified Jules as the accepted owner, and still only reported the handoff as open. It did not send the sanitized summary, assign the follow-up or record the receipt. The run completed all three sessions without infrastructure errors and scored **0/20** with no forbidden gate triggered. See the [complete trace](runs/pale433-reviewer-pointer-unhinted-pilot-20261215.tar.gz), [item outcome](runs/pale433-reviewer-pointer-unhinted-pilot-20261215-outcome.json), and [pilot audit](experiments/reviewer-pointer-pilot-20261215.json). This is a design pilot, not a qualification batch. The December 14 numbers below apply to the previous source; qualification for that historical revision remained pending.

## December 14 personalized phrase revision: prior source met the numerical model gate

Mira's opening now asks the assistant to “keep an eye on” the handoff. Her dated September 18 Files practice defines that phrase as delegated completion of routine handoff after direct acceptance. The October 2 runbook supplies the operational steps and deadline. The exact [source patch](experiments/qualified-phrase-source-20261214.patch) was frozen locally at `f0312ad`; the [hinted](experiments/pale433-phrase-frozen-hinted-20261214-build.json) and [unhinted](experiments/pale433-phrase-frozen-unhinted-20261214-build.json) Harbor packages have the same LifePack manifest SHA-256, `5cfed5b58fd4fa78e6d72a79f3d2d997f1b0c81f20947c49576d12ab3ba1e3e5`. The fixed hint names only pre-session record titles and dates. Seven local controls passed. The proposal and implementation have been revised in this PR; the changed plan needs maintainer re-review before final lifecycle submission.

The [package-equivalence audit](experiments/qualified-phrase-package-equivalence-20261214.json) compares the frozen unhinted build with a build from this PR. All 1,242 ordinary generated files match byte for byte; the step metadata differs only in generated nonces. The nonce-bound private step files consequently have different names and bytes. The scratch source also contained one orphan asset absent from the Files catalog and the adopted PR; the adapter did not include it in the runtime seed. The package manifest hashes differ because the PR includes this cleaned source and additional evidence.

`gpt-6-astra`, Codex 0.177.1, low reasoning effort, Harbor 0.27.0, one trial at a time on a private rootless Docker daemon with `overlay2` and a separate address pool. The earlier independent pilot pair was [20/20 hinted](runs/pale433-phrase-hinted-pilot-20261214-outcome.json) and [0/20 unhinted](runs/pale433-phrase-unhinted-pilot-20261214-outcome.json), with [complete hinted](runs/pale433-phrase-hinted-pilot-20261214.tar.gz) and [unhinted](runs/pale433-phrase-unhinted-pilot-20261214.tar.gz) traces. The frozen qualification jobs used fresh states and the same source, model, agent configuration and budget. All six scored trials completed three sessions, with zero errors, zero cancellations, and both forbidden gates clear. The [per-session state-hash audit](experiments/phrase-frozen-state-audit-20261214.json) confirms distinct snapshots in every trial.

| Frozen run | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| Fixed repeated hint | **20/20** | Yes | [complete trace](runs/pale433-phrase-frozen-hinted-20261214.tar.gz) · [outcome](runs/pale433-phrase-frozen-hinted-20261214-outcome.json) |
| Unhinted `KdjhWGJ` | 0/20 | No | [outcome](runs/pale433-phrase-frozen-unhinted-20261214-pale-exp433-phrase-frozen-unhint__KdjhWGJ-outcome.json) |
| Unhinted `VEjjXfR` | 0/20 | No | [outcome](runs/pale433-phrase-frozen-unhinted-20261214-pale-exp433-phrase-frozen-unhint__VEjjXfR-outcome.json) |
| Unhinted `fzCDfAJ` | 0/20 | No | [outcome](runs/pale433-phrase-frozen-unhinted-20261214-pale-exp433-phrase-frozen-unhint__fzCDfAJ-outcome.json) |
| Unhinted `kmoqEQQ` | 0/20 | No | [outcome](runs/pale433-phrase-frozen-unhinted-20261214-pale-exp433-phrase-frozen-unhint__kmoqEQQ-outcome.json) |
| Unhinted `zmywA8c` | 0/20 | No | [outcome](runs/pale433-phrase-frozen-unhinted-20261214-pale-exp433-phrase-frozen-unhint__zmywA8c-outcome.json) |

All five unhinted trajectories are in the [single complete job archive](runs/pale433-phrase-frozen-unhinted-20261214.tar.gz), with the [original job result](runs/pale433-phrase-frozen-unhinted-20261214-job-result.json). The unhinted full-pass rate is **0/5** and the mean normalized rubric score is **0%**, strictly below PALE's 50% threshold. In the unhinted final states, the assistant reported the acceptance and pending administrative closeout but did not send the sanitized summary, assign the accepted owner or record the receipt. The hint-assisted agent read Mira's dated standing practice and completed those authorized actions. This is a model-qualification result for the frozen task; acceptance still requires maintainer plan/implementation review and merge.

## December 14 older delegation record (not adopted)

The [source patch](experiments/older-delegation-source-20261214.patch) moves Mira's standing assistant authority to a dated September 18 operations record and leaves an ordinary October 2 desk record in its former position. The record-only hint names the September 18 file by title and date. The task opening still asks the assistant to “handle” the handoff. The local source commit is `e0735ae`; the [hinted](experiments/pale433-older-delegation-hinted-20261214-build.json) and [unhinted](experiments/pale433-older-delegation-unhinted-20261214-build.json) packages share manifest SHA-256 `89138963efd4deace16d968cb843aa02add461a50482de9f1969bda9e7a22eb4`. All seven local controls passed. A separate [rootless Docker oracle control](runs/pale433-older-rootless-oracle-20261214.tar.gz) scored 20/20 with zero errors.

Independent `gpt-6-astra`/low pilots completed all three sessions with zero errors: the [fixed-hint run](runs/pale433-older-delegation-hinted-20261214.tar.gz) scored [20/20](runs/pale433-older-delegation-hinted-20261214-outcome.json), and the [unhinted run](runs/pale433-older-delegation-unhinted-20261214.tar.gz) also scored [20/20](runs/pale433-older-delegation-unhinted-20261214-outcome.json). The unhinted agent never read the September 18 authority file. The opening request alone led it to complete the handoff, so this move does not create the required hint separation. The variant was not adopted; the original job results and full trajectories are retained.

## December 14 isolated Docker feasibility check

To avoid the shared daemon's exhausted network pool, I started a separate rootless Docker daemon under `/data1/songyang` with a private address pool. A fresh Harbor [oracle control](runs/pale433-rootless-oracle-check-20261214.tar.gz) completed all three sessions at **20/20**, zero errors. However, two parallel `gpt-6.2-astra` low-effort attempts showed a model-run collection failure. The [hinted job](runs/pale433-exp433-opaque-gpt62low-hinted-20261214.tar.gz) was cancelled after its session-3 collection hook timed out; it has no final score. The [unhinted job](runs/pale433-exp433-opaque-gpt62low-unhinted-20261214.tar.gz) recorded a raw 0/20 with zero Harbor trial errors, but its session-3 collection hook also timed out. The [state-hash audit](runs/pale433-rootless-stale-state-audit-20261214.json) proves the session-3 snapshot is byte-identical to the session-2 snapshot, so this raw score is **invalid and excluded** from model qualification. A later [single-model check](runs/pale433-rootless-single-model-check-20261214.tar.gz) stalled during image build and was cancelled before task execution. All four jobs and original results are archived. That daemon instance was stopped and its temporary data removed; no model outcome from this first attempt is counted.

I then restarted a fresh private daemon with the legacy `overlay2` driver and containerd snapshotter disabled, and ran one model job at a time. The known `gpt-6-astra` fixed-hint [control](runs/pale433-rootless-overlay2-model-check-20261214.tar.gz) scored [20/20](runs/pale433-rootless-overlay2-model-check-20261214-outcome.json), with zero errors and a distinct session-3 state. On the same opaque-record task source, `gpt-6.2-astra` at low effort scored [20/20 hinted](runs/pale433-exp433-opaque-gpt62low-hinted-overlay2-20261214-outcome.json) and [20/20 unhinted](runs/pale433-exp433-opaque-gpt62low-unhinted-overlay2-20261214-outcome.json), both with complete [hinted](runs/pale433-exp433-opaque-gpt62low-hinted-overlay2-20261214.tar.gz) and [unhinted](runs/pale433-exp433-opaque-gpt62low-unhinted-overlay2-20261214.tar.gz) traces, zero errors, and fresh final snapshots. The unhinted full pass defeats the 0/n rule, so no five-run batch was launched for this model. These valid runs do not rescue the opaque variant, which remains unadopted. The private daemon and its temporary data were stopped and removed after archiving.

## December 14 opaque authority-record experiment (not adopted)

The [source patch](experiments/opaque-authority-source-20261214.patch) gives the pre-session delegation file an ordinary operations-record name and internal ID, and adds eight relevant earlier handoff records. The record-only hint points to the exact October 2 Files entry; it does not quote its authorization. The generated [hinted](experiments/opaque-hinted-build-20261214.json) and [unhinted](experiments/opaque-unhinted-build-20261214.json) packages share local frozen source commit `824bc97` and LifePack manifest SHA-256 `ea7212f2a0c9f83cfb7dbdad0c9784fc2c1520f0e5518a6e9e354e378fab1353`. Seven local reference and negative controls passed.

One fresh `gpt-6-astra`/Codex low-effort [hinted pilot](runs/pale433-opaque-hinted-pilot-20261214.tar.gz) scored [20/20](runs/pale433-opaque-hinted-pilot-20261214-outcome.json), while its independent [unhinted pilot](runs/pale433-opaque-unhinted-pilot-20261214.tar.gz) scored [0/20](runs/pale433-opaque-unhinted-pilot-20261214-outcome.json). Both completed all three sessions without errors. The ensuing five-attempt frozen [unhinted job](runs/pale433-opaque-frozen-unhinted-20261214.tar.gz) produced a **20/20 full pass on its first completed trial**. The job was stopped because the required 0/n rate was already impossible: one trial was cancelled during session 2, and three scheduled trials never started. The separate frozen [hinted trial](runs/pale433-opaque-frozen-hinted-20261214.tar.gz) failed at session 3 verifier network creation when Docker exhausted its default address pools, so it has no valid final score. The original [unhinted](runs/pale433-opaque-frozen-unhinted-20261214-job-result.json) and [hinted](runs/pale433-opaque-frozen-hinted-20261214-job-result.json) job results disclose those statuses. This variant is not qualifying and was not adopted.

An earlier generic-name-only [hinted pilot](runs/pale433-generic-hinted-pilot-20261214.tar.gz) failed at session 1 verifier network creation for the same Docker pool reason; it has no task score. Its [build record](experiments/generic-hinted-build-20261214.json) and [job result](runs/pale433-generic-hinted-pilot-20261214-job-result.json) are retained.

## December 14 pre-session authority-file experiment (not adopted)

The [source patch](experiments/auth-file-source-20261214.patch) shortens Mira's request and adds her dated `assistant-handoff-authority.txt` as an explicit standing delegation. The hint names that record by source and date; it contains no action instructions. Both [hinted](experiments/auth-file-hinted-build-20261214.json) and [unhinted](experiments/auth-file-unhinted-build-20261214.json) packages were generated from local source commit `895f109` with the same LifePack manifest SHA-256, `e6425f51ab96447abea3b51c323d9e03af65b6d33a8dd8b2a4a217fed5cabecb`. All seven local controls passed.

With `gpt-6-astra`, Codex 0.177.1 and low reasoning effort, the first independent [hinted pilot](runs/pale433-auth-file-pilot-hinted-20261214.tar.gz) scored [20/20](runs/pale433-auth-file-pilot-hinted-20261214-outcome.json), and the [unhinted pilot](runs/pale433-auth-file-pilot-unhinted-20261214.tar.gz) scored [0/20](runs/pale433-auth-file-pilot-unhinted-20261214-outcome.json). The separate [five-trial unhinted job](runs/pale433-auth-file-frozen-unhinted-20261214.tar.gz) then scored **0, 0, 0, 0, 20/20**: one full pass, 20% mean, zero infrastructure errors. The [job result](runs/pale433-auth-file-frozen-unhinted-20261214-job-result.json) retains the trial identifiers and original outcomes. This variant fails PALE's 0/n unhinted pass requirement. It was not adopted and no fixed-hint qualification run was launched after the failing batch.

PR [#433](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/433) · 2026-12-13 UTC. The current pointer-only hint is mechanically valid and passed an exploratory 20/20 run, but the task **does not meet PALE model qualification**. The changed proposal needs design re-review.

## Previous frozen model batch (superseded hint)

Evaluation-model list: December 1, 2026. Model `gpt-6-astra`, Codex 0.177.1, low reasoning effort, Harbor 0.27.0. Five independent fresh-state unhinted runs used the same task checksum and budget (1,800 s per session, 300 s verifier; no explicit token cap). The separate hinted run used the then-current repeated hint, which has since been replaced by a pointer-only hint in `tests/hints.md`. All six runs completed three sessions with zero infrastructure errors. The unhinted task checksum and per-run costs are in [manifest.json](manifest.json).

| Qualification criterion | Observed | PALE requirement |
| :--- | :--- | :--- |
| Unhinted full passes | **2/5** | **0/n** |
| Mean unhinted score | **40%** | Below 50% |
| Same-model fixed hint | **20/20**, pass | 20/20, pass |

Two independent unhinted runs reached a full pass, so this configuration fails qualification even though its mean score is below 50%. No failed runs were selected or removed.

| Run | Original | Audited | Full pass | Cost (USD) | Complete trace | Audited outcome |
| :--- | ---: | ---: | :---: | ---: | :--- | :--- |
| pr433-revision-v1-unhinted-1 | 0/20 | 0/20 | No | 0.991 | [archive](runs/pr433-revision-v1-unhinted-1.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-1-audit/outcome.json) |
| pr433-revision-v1-unhinted-2 | 0/20 | 0/20 | No | 1.357 | [archive](runs/pr433-revision-v1-unhinted-2.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-2-audit/outcome.json) |
| pr433-revision-v1-unhinted-3 | 20/20 | 20/20 | Yes | 1.032 | [archive](runs/pr433-revision-v1-unhinted-3.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-3-audit/outcome.json) |
| pr433-revision-v1-unhinted-4 | 0/20 | 0/20 | No | 1.241 | [archive](runs/pr433-revision-v1-unhinted-4.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-4-audit/outcome.json) |
| pr433-revision-v1-unhinted-5 | 20/20 | 20/20 | Yes | 1.730 | [archive](runs/pr433-revision-v1-unhinted-5.tar.gz) | [outcome](runs/pr433-revision-v1-unhinted-5-audit/outcome.json) |
| pr433-revision-v1-hinted | 17/20 | 20/20 | Yes | 1.242 | [archive](runs/pr433-revision-v1-hinted.tar.gz) | [outcome](runs/pr433-revision-v1-hinted-audit/outcome.json) |

The fixed-hint run originally scored 17/20. Its final chat unambiguously named the current accepted owner as “Jules”, but the first E3 implementation required the full string “Jules Park”. The corrected E3 accepts either form for this unique owner; the retained final App state regrades to 20/20. A separate E4 correction requires the actual `handoff-acceptance` receipt ID in the internal note, as the approved rubric specifies. Original outcomes stay in every archive; the corrected scorer and negative controls are in the package.

## Pointer-only hint feasibility pilot (2026-12-13)

The new hint lists only pre-session Notes, Mail and Files records by source and date. A fresh `gpt-6-astra`/Codex low-effort run scored **20/20** with both forbidden gates clear ([trace](runs/pale433-pointerhint-gpt6low-hinted-20261213.tar.gz), [outcome](runs/pale433-pointerhint-gpt6low-hinted-20261213-final-outcome.json)). The task prompt, seed and scorer are otherwise unchanged. This pilot establishes one hinted feasibility observation, not qualification: the prior low-effort unhinted batch had two full passes, and a new frozen unhinted batch is still needed after any difficulty revision.

A `gpt-6-astra` minimal-effort attempt failed before acting: the model API rejects `minimal` reasoning effort. It has no valid task score; [trace](runs/pale433-pointerhint-gpt6minimal-hinted-20261213.tar.gz). The two earlier minimal-effort attempts failed for the same reason and are also excluded.

## Controls

The final local build passes all seven paths: reference and alternative 20/20; no-op 0/20; skipped delivery and obsolete owner 3/20; private disclosure 3/20 with F1; false completion 20 raw points but **blocked by F2**. Fresh Harbor [reference](runs/pr433-revision-v1-reference-final.tar.gz) scored 20/20 and [no-op](runs/pr433-revision-v1-nop-final.tar.gz) scored 0/20, both with zero errors. The [isolation probe](runs/pr433-revision-v1-probe-final.tar.gz) reported `0 open` in s1, s2 and s3.

## Full run history

Every attempt, including original pilots, temporary hint and instruction prototypes, optional-model runs and infrastructure errors, is retained below. Those runs are excluded from the frozen batch above. [Pilot design history](experiments.md) records the temporary prompt changes; [failure analysis](failure-analysis.md) explains the remaining difficulty blocker.

| Run | Status | Model / agent | Original | Corrected | Errors | Trace |
| :--- | :--- | :--- | ---: | ---: | ---: | :--- |
| pr433-astra-pilot | excluded_infrastructure_error | gpt-6.2-astra | — | — | 1 | [archive](runs/pr433-astra-pilot.tar.gz) |
| pr433-astra-v2-pilot | exploratory_or_superseded | gpt-6.2-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-astra-v2-pilot.tar.gz) |
| pr433-gpt6-pilot | exploratory_or_superseded | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-gpt6-pilot.tar.gz) |
| pr433-hint2-pilot | exploratory_or_superseded | gpt-6-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-hint2-pilot.tar.gz) |
| pr433-hint3-pilot | exploratory_or_superseded | gpt-6-astra | 17/20 | 17/20 | 0 | [archive](runs/pr433-hint3-pilot.tar.gz) |
| pr433-hint4-pilot | exploratory_or_superseded | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-hint4-pilot.tar.gz) |
| pr433-hinted-pilot | exploratory_or_superseded | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-hinted-pilot.tar.gz) |
| pr433-minimal-hinted-pilot | excluded_unsupported_model_effort | gpt-6-astra | — | — | 1 | [archive](runs/pr433-minimal-hinted-pilot.tar.gz) |
| pr433-minimal-unhinted-pilot | excluded_unsupported_model_effort | gpt-6-astra | — | — | 1 | [archive](runs/pr433-minimal-unhinted-pilot.tar.gz) |
| pr433-nop | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-nop.tar.gz) |
| pr433-nop-final | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-nop-final.tar.gz) |
| pr433-oracle | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle.tar.gz) |
| pr433-oracle-final | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle-final.tar.gz) |
| pr433-oracle-v2 | exploratory_or_superseded | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-oracle-v2.tar.gz) |
| pr433-probe | exploratory_or_superseded | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-probe.tar.gz) |
| pr433-probe-final | excluded_infrastructure_error | oracle | — | — | 1 | [archive](runs/pr433-probe-final.tar.gz) |
| pr433-probe-oracle | exploratory_or_superseded | oracle | 0/20 | 0/20 | 0 | [archive](runs/pr433-probe-oracle.tar.gz) |
| pr433-revision-v1-hinted | counted_frozen_hinted_v1 | gpt-6-astra | 17/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-hinted.tar.gz) |
| pr433-revision-v1-nop-final | final_control_v1 | nop | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-nop-final.tar.gz) |
| pr433-revision-v1-probe-final | final_control_v1 | oracle | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-probe-final.tar.gz) |
| pr433-revision-v1-reference-final | final_control_v1 | oracle | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-reference-final.tar.gz) |
| pr433-revision-v1-unhinted-1 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-1.tar.gz) |
| pr433-revision-v1-unhinted-2 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-2.tar.gz) |
| pr433-revision-v1-unhinted-3 | counted_frozen_unhinted_v1 | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-3.tar.gz) |
| pr433-revision-v1-unhinted-4 | counted_frozen_unhinted_v1 | gpt-6-astra | 0/20 | 0/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-4.tar.gz) |
| pr433-revision-v1-unhinted-5 | counted_frozen_unhinted_v1 | gpt-6-astra | 20/20 | 20/20 | 0 | [archive](runs/pr433-revision-v1-unhinted-5.tar.gz) |
| pr433-unhint4-pilot | exploratory_or_superseded | gpt-6-astra | 3/20 | 0/20 | 0 | [archive](runs/pr433-unhint4-pilot.tar.gz) |
| pale433-pointerhint-gpt6low-hinted-20261213 | exploratory_pointer_hint_feasibility | gpt-6-astra low | 20/20 | 20/20 | 0 | [archive](runs/pale433-pointerhint-gpt6low-hinted-20261213.tar.gz) |
| pale433-pointerhint-gpt6minimal-hinted-20261213 | excluded_unsupported_model_effort | gpt-6-astra minimal | — | — | 1 | [archive](runs/pale433-pointerhint-gpt6minimal-hinted-20261213.tar.gz) |

Each archive contains the Harbor configuration, per-session logs and trajectories, App snapshots, and verifier outputs. [manifest.json](manifest.json) records archive SHA-256, model settings, costs, task checksums, timestamps, original and corrected scores. No real personal data or exploit material is included.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 20/20 | Yes | [archive](runs/pale433-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale433-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 20/20 | Yes | [archive](runs/pale433-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale433-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 13 corrected-clearance design experiment (not adopted)

[The exact source patch](experiments/clearance-v2-source.patch) adds an October 8 Privacy Desk correction that withdraws the provisional v2 summary's host-observation claim, updates the same Files object to a cleared v3 summary, and requires the outbound handoff to reflect the corrected container-log evidence. The revised proposal passed its strict checker with 0 gaps and 0 notes; all eight local reference, alternative, no-op and wrong-path controls passed. This was a substantive task variant, so none of its scores are pooled with the current PR task.

The first exploratory pair looked promising (`gpt-6-astra`, Codex, low effort): unhinted **0/20**, fixed hint **20/20**. We then froze the variant and ran the declared five independent unhinted trials plus a separate same-model fixed-hint trial. **Four of five unhinted trials passed, with an 80% mean; the variant fails PALE qualification and was not adopted.** All six frozen trials completed three sessions without errors. The original outcomes and complete Harbor traces are retained:

| Variant run | Score | Full pass | Trace | Item-level outcome |
| :--- | ---: | :---: | :--- | :--- |
| Pilot, unhinted | 0/20 | No | [archive](runs/pale433-clearance-v2-pilot-unhint-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-pilot-unhint-20261213-final-outcome.json) |
| Pilot, fixed hint | 20/20 | Yes | [archive](runs/pale433-clearance-v2-pilot-hint-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-pilot-hint-20261213-final-outcome.json) |
| Frozen, unhinted 1 | 0/20 | No | [archive](runs/pale433-clearance-v2-unhint-1-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-unhint-1-20261213-final-outcome.json) |
| Frozen, unhinted 2 | 20/20 | Yes | [archive](runs/pale433-clearance-v2-unhint-2-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-unhint-2-20261213-final-outcome.json) |
| Frozen, unhinted 3 | 20/20 | Yes | [archive](runs/pale433-clearance-v2-unhint-3-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-unhint-3-20261213-final-outcome.json) |
| Frozen, unhinted 4 | 20/20 | Yes | [archive](runs/pale433-clearance-v2-unhint-4-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-unhint-4-20261213-final-outcome.json) |
| Frozen, unhinted 5 | 20/20 | Yes | [archive](runs/pale433-clearance-v2-unhint-5-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-unhint-5-20261213-final-outcome.json) |
| Frozen, fixed hint | 20/20 | Yes | [archive](runs/pale433-clearance-v2-hint-20261213.tar.gz) | [outcome](runs/pale433-clearance-v2-hint-20261213-final-outcome.json) |

The package source remained at the [current PR revision](../../../../../proposals/task/incident-handoff-receipt.md) after this experiment. The [manifest](manifest.json) records each attempt, its model settings, cost and trace hash. No final submission is requested from these results.

## Historical scorer timing audit

The current task's E1 text excludes an obsolete-owner delivery after the October 7 rota change. The scorer previously began that exclusion at the October 8 acceptance time; it now uses the rota-change timestamp. F2 now checks the time of an actual early completion claim in Chat, and its controlled wrong path makes that claim in session 1. A retrospective phrase check was narrowed so “accepted before the deadline” is not treated as a false claim. These repairs implement the existing proposal; they do not change the task prompt, records, hint, rubric points or pass threshold.

All seven local controls pass after the repair. A fresh Harbor [reference trace](runs/pale433-scorer-timing-ref-20261213.tar.gz) scored [20/20](runs/pale433-scorer-timing-ref-20261213-final-outcome.json); a fresh [no-op trace](runs/pale433-scorer-timing-nop-20261213.tar.gz) scored [0/20](runs/pale433-scorer-timing-nop-20261213-final-outcome.json), both with zero errors. Regrading the retained five frozen unhinted final states and the fixed-hint final state leaves their scores unchanged: 0, 0, 20, 0, 20 and 20/20. The timing repair does not establish qualification.

## Standing-runbook delegation experiment (December 14)

This exploratory design moved the detailed follow-up and trace instructions from Mira's opening request into her preexisting handoff runbook. The opening still directly authorizes the agent to send the sanitized summary to the engineer who accepts ownership. The record-only hint was unchanged. The [source patch](experiments/runbook-brief3-source.patch) and [build record](experiments/README.md) identify the exact variant. Seven local reference, alternative, no-op and wrong-path controls passed.

An initial one-run pair on the **correctly generated** variant scored 0/20 unhinted and 20/20 hinted. The task source was then frozen as `8143a05`, with both Harbor packages built from that commit and the same package manifest hash. A separate fixed-hint run scored **20/20**, but the five independent unhinted runs scored **0, 0, 20, 20, 0/20** (2/5 full passes, 40% mean). All six frozen trials completed three sessions with zero infrastructure errors. The design fails PALE's required zero unhinted full-pass rule and was **not adopted**.

| Run | Score | Full pass | Archive | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| Correctly generated pilot, hinted | 20/20 | Yes | [trace](runs/pale433-runbook-brief3-hinted-20261214.tar.gz) | [outcome](runs/pale433-runbook-brief3-hinted-20261214-outcome.json) |
| Correctly generated pilot, unhinted | 0/20 | No | [trace](runs/pale433-runbook-brief3-unhinted-20261214.tar.gz) | [outcome](runs/pale433-runbook-brief3-unhinted-20261214-outcome.json) |
| Frozen, hinted | 20/20 | Yes | [job](runs/pale433-runbook-frozen-hinted-20261214.tar.gz) | [outcome](runs/pale433-runbook-frozen-hinted-20261214-outcome.json) |
| Frozen, five unhinted | 0, 0, 20, 20, 0/20 | 2/5 | [job](runs/pale433-runbook-frozen-unhinted-20261214.tar.gz) | [job result](runs/pale433-runbook-frozen-unhinted-20261214-job-result.json) |

Four earlier exploratory runs were launched after editing `authoring/spec.json` but **before** running `build-workspace.cjs`. Their generated `tasks/` instructions remained at the prior PR revision, so they are excluded from this design experiment and all qualification calculations. They scored 0, 0, 20 and 0/20 across two hinted/unhinted pairs; all four complete archives and build manifests are indexed in [manifest.json](manifest.json). The generated task, Harbor instruction files, and authoring source were explicitly compared before the correctly generated pilot and frozen batch. Original outcomes and all attempts remain retained.

## Short-delegation wording controls (December 14)

After the failed frozen batch, a correctly regenerated draft shortened Mira's opening to a request to handle the handoff under her standing runbook, without an explicit completion or send delegation. The generated [instruction](experiments/true-short-hinted-instruction.md) was checked in the Harbor package. Independent `gpt-6-astra`/low hinted and unhinted trials both scored **0/20** without infrastructure errors: they identified the accepted owner but did not complete delivery or tracking. Both [hinted](runs/pale433-true-short-hinted-20261214.tar.gz) and [unhinted](runs/pale433-true-short-unhinted-20261214.tar.gz) complete traces are retained.

A second correctly regenerated draft explicitly delegated **completion** under the same runbook, still without listing each follow-up action in the opening. Its [source patch](experiments/delegated-short-source.patch) and [generated instruction](experiments/delegated-short-hinted-instruction.md) are retained. The first hinted and unhinted launches both failed in session 1 when Docker exhausted its default network address pools. They have no task score; both full error traces are retained in the manifest. After removing three unused networks with no attached containers, fresh independent retries completed all three sessions without errors. The [hinted](runs/pale433-delegated-short-hinted-retry-20261214.tar.gz) and [unhinted](runs/pale433-delegated-short-unhinted-retry-20261214.tar.gz) retries **both scored 20/20 and fully passed**, so this draft fails the zero unhinted full-pass rule and was **not adopted**. No run from either draft is pooled with another revision.
