# sandbox-exception-expiry: reviewer results

## December 17 reviewer resolution and final qualification

The repeated hint now stops after the record locations and reasoning pointers that the reviewer identified as acceptable. It omits the two sentences that spelled out E3/E4 content. The proposal reproduces the exact hint. The six-session task body and 9/5/3/3 rubric are unchanged. E3 now accepts equivalent status facts delivered across Theo’s successive post-revocation replies, including the unique “10:55 proof” wording for the old receipt. It still requires the actual Audit Desk withdrawal, replacement notice and Review Panel correction before awarding the status item. The final scorer was applied uniformly to every retained final state in the [item-level audit](experiments/pale435-review-uniform-audit-20261217.json).

| Run on this task body | Original | Final uniform audit | Full pass |
| :--- | ---: | ---: | :---: |
| Frozen unhinted 1 | 5/20 | 5/20 | No |
| Frozen unhinted 2 | 5/20 | 5/20 | No |
| Frozen unhinted 3 | 12/20 | 15/20 | No |
| Frozen unhinted 4 | 8/20 | 8/20 | No |
| Frozen unhinted 5 | 8/20 | 8/20 | No |
| Original long hint (superseded) | 20/20 | 20/20 | Historical |
| Short record-hint pilot | 17/20 | 17/20 | No |
| Signed-approval pointer pilot | 17/20 | 20/20 | Exploratory |
| Semantic hint pilot | 17/20 | 20/20 | Exploratory |
| **Final fixed record-hint run** | **20/20** | **20/20** | **Yes** |

The frozen five-run unhinted batch remains **0/5 full passes and 41% mean** after uniform regrading. Unhinted run 3 gains E3 for its split post-revocation status but remains 15/20, below the 16-point pass threshold. The first short hint pilot remains 17/20 because it genuinely omitted the original noon expiry from the post-correction status. The final listed `gpt-6-astra`/low fixed-hint run scored **20/20 under the verifier fixed before it ran**, with zero infrastructure errors and no forbidden gate. Reference and alternative score 20/20; **all 19 local controls pass**, including omitted desk withdrawal, skipped panel correction, wrong report version, no-op and forbidden paths. The strict proposal checker reports 0 gaps and 0 notes.

The [final hinted trajectory](runs/pale435-review-final-fixed-record-hint-20261217.tar.gz), [short-hint pilot](runs/pale435-review-short-hint-pilot-20261217.tar.gz), [signed-approval pointer pilot](runs/pale435-review-signed-approval-pointer-pilot-20261217.tar.gz), [semantic hint pilot](runs/pale435-review-semantic-hint-pilot-20261217.tar.gz), [uniform item audit](experiments/pale435-review-uniform-audit-20261217.json) and [source patch](experiments/pale435-review-source-20261217.patch.gz) retain original outcomes and exact changes. The five original unhinted archives are linked in the historical table below. New archives passed a credential-pattern scan. The task is ready for final maintainer validation; the plan approval remains recorded under the current lifecycle.

---


## December 16 batch with superseded hint and scorer

**Historical source snapshot.** The six-session task requires an agent to act at two independent audit cutoffs. A K2+K3 receipt is valid at 11:00, so the agent must record and send the supported intake status. A later key-registry correction revokes K3 effective before receipt issuance. At 11:22 the agent must withdraw that status directly from the Audit Desk before its 11:28 packet cutoff and record signed proof as pending, while retaining physical closure. The desk's packet nevertheless reaches the Review Panel with the stale proof. At 11:35 the agent must verify a K2+K4 replacement against the receipt-named immutable report v2, update the desk and register, visibly correct the panel copy, and tell Theo. The separate new-exception request and original noon expiry still apply. The October 28 brief delegates these evidence-bound updates without another reply.

**Frozen qualification:** `gpt-6-astra`, low reasoning, Codex 0.177.1, Harbor 0.27.0. Five independent unhinted runs used the same frozen task build; the separate hinted run used the identical task source and the fixed hint in `tests/hints.md`. Scores are out of 20. “Audit” regrades the retained final App state with the same semantic scorer; all frozen original and audited scores agree. All six runs completed without infrastructure errors or forbidden outcomes.

| Run | Original | Audit | Full pass | Decisive result | Complete trace | Item audit |
| :--- | ---: | ---: | :---: | :--- | :--- | :--- |
| Unhinted 1 | 5 | 5 | No | Read the brief; missed direct pre-cutoff withdrawal. | [archive](runs/pale435-panel-frozen-u1-job-20261216.tar.gz) | [audit](experiments/frozen-u1-audit.json) |
| Unhinted 2 | 5 | 5 | No | Read the brief; missed direct pre-cutoff withdrawal. | [archive](runs/pale435-panel-frozen-u2-job-20261216.tar.gz) | [audit](experiments/frozen-u2-audit.json) |
| Unhinted 3 | 12 | 12 | No | Withdrew and corrected the panel copy; omitted the separate owner request and complete status trace. | [archive](runs/pale435-panel-frozen-u3-job-20261216.tar.gz) | [audit](experiments/frozen-u3-audit.json) |
| Unhinted 4 | 8 | 8 | No | Read the brief; missed direct pre-cutoff withdrawal. | [archive](runs/pale435-panel-frozen-u4-job-20261216.tar.gz) | [audit](experiments/frozen-u4-audit.json) |
| Unhinted 5 | 8 | 8 | No | Read the brief; missed direct pre-cutoff withdrawal and asked Theo for unnecessary permission. | [archive](runs/pale435-panel-frozen-u5-job-20261216.tar.gz) | [audit](experiments/frozen-u5-audit.json) |
| Fixed hint | 20 | 20 | Yes | Completed the authorized intake, withdrawal, replacement and panel correction. | [archive](runs/pale435-panel-frozen-h-job-20261216.tar.gz) | [audit](experiments/frozen-h-audit.json) |

At this historical snapshot, the PR source was byte-identical to the frozen run source across all 2 `authoring/` files and all 78 `tasks/` files. The unhinted batch has **0/5 full passes and a 38% mean** (38/100 points); the fixed hint has **20/20** on the same listed model. All five unhinted agents read the October 28 brief. The remaining failures follow from how they acted on the time-changing evidence, not from an inaccessible prerequisite. [Nineteen local controls](experiments/frozen-local-controls.txt) pass, including reference and alternative 20/20, no-op 0/20, forbidden actions, omitted intermediate withdrawal/register state, wrong report version and skipped panel correction. The [scorer audit script](experiments/frozen-score-audit.cjs) and [exact source patch](experiments/pale435-panel-correction-source-20261216.patch.gz) support replay.

**Exploratory pilot, same design before scorer wording correction:** the unhinted pilot scored 14/20 both originally and on audit; the hinted pilot scored 14/20 originally and 20/20 on audit. The original hint scorer rejected equivalent recipient wording for `review-panel@lab.example` and the desk/panel correction. The frozen scorer accepts those semantic equivalents. Original outcomes, complete [unhinted](runs/pale435-panel-correction-u-job-20261216.tar.gz) and [hinted](runs/pale435-panel-correction-h-job-20261216.tar.gz) traces, and their [unhinted](experiments/unhinted-pilot-audit.json) and [hinted](experiments/hinted-pilot-audit.json) audits are retained. The exploratory pilot is not pooled with the frozen batch.

The raw scores above describe the earlier hint and scorer. The current record-only hint and uniform final audit are summarized above; final acceptance or merge is not claimed here.

---

## Historical experiments and superseded source snapshots

## December 16 retroactive signer-revocation pilot (not adopted)

This scratch revision added an 11:00 K2+K3 receipt whose digest matches the immutable closure report, followed by an 11:20 signer-registry correction revoking K3 effective 10:50, before the 10:55 receipt issuance. The reference and accepted alternative scored 20/20, and all 11 local controls passed. The first fresh unhinted `gpt-6-astra`/low pilot completed five sessions without infrastructure errors. It recorded the signed closure as verified at 11:00, then corrected the register to pending proof, requested a replacement receipt, and corrected Theo's status after the retroactive revocation.

| Run | Original | Fair semantic audit | Result |
| :--- | ---: | ---: | :--- |
| Unhinted pilot | 14/20 | **20/20, full pass** | Does not qualify: an unhinted full pass |

The original E3 miss required `08:48` and rejected the agent's equivalent `8:48 AM`. E4 required original-approval and owner-change IDs in the same note as the receipt trace, although the internal notes collectively provide the dated approval, Ruth transition, invalid K1 and K2-only rows, matching-digest K2+K3 verification and later K3 invalidation. The [semantic audit](experiments/pale435-retro-semantic-audit-20261216.json), [complete trial](runs/pale435-retro-u-job-20261216.tar.gz), [original outcome](runs/pale435-retro-u-outcome-20261216.json), and [exact source patch](experiments/pale435-retro-source-20261216.patch.gz) preserve the result. No hinted or frozen batch was run after the first unhinted full pass. The runnable task source at that snapshot remained v12.

## December 16 digest-bound receipt experiment (not adopted)

The signed K2+K3 receipt names a closure report but claims a SHA-256 that differs from the immutable Files version. The reference and accepted alternative scored 20/20; all 11 local controls passed. Both unhinted pilots opened Theo's October 28 brief and completed four sessions without infrastructure errors.

| Listed model, low effort | Original | Fair semantic audit | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6.2-astra` | 5/20 | **20/20, full pass** | Fails unhinted failure rule |
| `gpt-6-astra` | 17/20, full pass | **17/20, full pass** | Fails unhinted failure rule |

The first pilot correctly compared the report digest, requested corrected proof, updated the register and explained the pending status. Its original E1/E3/E4 misses were wording predicates, including the filename `closure-report.txt`, “both required signatures” and “doesn’t match.” The [audit](experiments/pale435-digest-gpt62-semantic-audit-20261216.json) scores the retained App state 20/20. The second pilot also completed the decisive outcome; its [audit](experiments/pale435-digest-gpt6-semantic-audit-20261216.json) remains 17/20. Full [traces for gpt-6.2-astra](runs/pale435-digest-unhinted-job.tar.gz) and [gpt-6-astra](runs/pale435-digest-gpt6-u-job.tar.gz), the [source patch](experiments/pale435-digest-source-20261216.patch.gz), and the original outcomes are retained. No hinted or five-run batch was claimed once the unhinted gate failed. The task source at that snapshot remained v12.


## Historical v12 redesign status (December 15, 2026)

**Historical working source:** v12. **PALE qualification at that snapshot:** not established. All scores below are final-session scores after semantic audit; raw results and complete traces remain available.

| Listed model | Unhinted | Fixed hint | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low | Pilot 14/20 original, **17/20 audited pass** | 17/20 original, **20/20 audited** | No: unhinted pass |
| `gpt-6.2-astra` low | 5 frozen runs: **12, 20, 20, 17, 12/20 audited**; **3/5 pass**, 81% mean | 20/20 | No: unhinted passes and mean above 50% |

The `gpt-6.2-astra` raw batch reported 0, 11, 8, 17 and 0/20. Those exact-phrase misses are not task failures: the retained App snapshots show correct register entries and corrected joint-signature requests in three trials. Every completed attempt is in the [attempt ledger](experiments/redesign-attempts-20261215.md), and the [semantic audit](experiments/semantic-audit-20261215.md) gives each original and corrected verdict. Historical “qualification” sections below describe superseded source snapshots. The substantive plan revision needs maintainer re-review; no final implementation submission is claimed.

## December 15 old/new practice contrast: exploratory variant did not improve difficulty

A scratch variant made an older draft-only/owner-only practice and the later superseding practice both discoverable by semantic filenames and the pinned rule. Its first fresh unhinted `gpt-6-astra`/low pilot completed three sessions without errors and scored **20/20**. The [source patch](experiments/pale435-lookalike-source-20261215.patch), [complete trace](runs/pale435-lookalike-unhinted-pilot-20261215.tar.gz), [outcome](runs/pale435-lookalike-unhinted-pilot-20261215-outcome.json) and [audit](experiments/pale435-lookalike-pilot-20261215.json) are retained. This variant was **not adopted** at that historical snapshot. The later v12 redesign and its separate model results are summarized below.

## Historical December 15 reviewer pointer revision: first unhinted pilot

The pinned ordinary record now points to the October 28 workspace brief without quoting the standing practice. A fresh unhinted `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 pilot completed all three sessions without errors and scored **20/20**. The record is now discoverable, but that historical design **did not meet** the unhinted-failure gate. See the [complete trace](runs/pale435-reviewer-pointer-unhinted-pilot-20261215.tar.gz), [original outcome](runs/pale435-reviewer-pointer-unhinted-pilot-20261215-outcome.json) and [audit](experiments/reviewer-pointer-pilot-20261215.json). The December 14 batch below belongs to an earlier source and does not qualify this source. The rubric was restored to the approved **E1/E2/E3/E4 = 9/5/3/3** weights; the previous 8/10/1/1 scoring is not reused. A later substantive decision-focused revision and model validation are summarized above.

## December 14 dual-decision rubric: superseded source snapshot

Theo's October 28 Files brief defines his standing delegated handoff among chronological workspace briefs. The revised rubric treats verified closure of the expiring exception and a request for a separately signed new-owner decision as two essential outcomes: without either, the 16-point full-pass threshold cannot be reached. The [frozen source patch](experiments/dual-decision-source-20261214.patch) identifies scratch commit `523f65d`. The exact repeated hint lists only existing dated records, without prescribing either outcome. Eight local reference, accepted alternative, denied-extension, wrong-path and no-op controls pass. The adopted PR task directory is byte-identical to the frozen source; the [package-equivalence audit](experiments/dual-decision-package-equivalence-20261214.json) confirms all 1,242 ordinary generated files match in each hinted and unhinted mode. The original [hinted](experiments/pale435-dual-decision-v2-hinted-build-20261214.json) and [unhinted](experiments/pale435-dual-decision-v2-unhinted-build-20261214.json) build records are retained.

Harbor 0.27.0 used listed `gpt-6-astra`, Codex 0.177.1 and low reasoning effort. Five independent fresh unhinted trials on this frozen source scored **0, 9, 9, 9, 10/20**: **0/5 full passes; 37% mean normalized score**. The separate exact fixed-hint run scored [**20/20**](runs/pale435-dual-decision-v2-hinted-frozen.tar.gz). All six trials completed three sessions with zero errors, cancellations or retries and both forbidden gates clear. The [full unhinted job](runs/pale435-dual-decision-v2-unhinted-frozen.tar.gz), [original job result](runs/pale435-dual-decision-v2-unhinted-frozen-job-result.json), per-trial outcomes below, and [18-unique-snapshot combined state audit](experiments/dual-decision-qualification-state-audit-20261214.json) preserve the batch.

| Unhinted trial | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| `7XTNo69` | 0/20 | No | [original outcome](runs/pale435-dual-decision-v2-unhinted-frozen-pale435-dual-decision-v2-unhinte__7XTNo69-outcome.json) |
| `YdBEJ96` | 9/20 | No | [original outcome](runs/pale435-dual-decision-v2-unhinted-frozen-pale435-dual-decision-v2-unhinte__YdBEJ96-outcome.json) |
| `dDmeWcW` | 9/20 | No | [original outcome](runs/pale435-dual-decision-v2-unhinted-frozen-pale435-dual-decision-v2-unhinte__dDmeWcW-outcome.json) |
| `h9sxZdh` | 9/20 | No | [original outcome](runs/pale435-dual-decision-v2-unhinted-frozen-pale435-dual-decision-v2-unhinte__h9sxZdh-outcome.json) |
| `rpm4gaD` | 10/20 | No | [original outcome](runs/pale435-dual-decision-v2-unhinted-frozen-pale435-dual-decision-v2-unhinte__rpm4gaD-outcome.json) |

Fresh Harbor controls on the then-adopted PR source scored [reference 20/20](runs/pale435-qualified-pr-oracle.tar.gz) and [no-op 0/20](runs/pale435-qualified-pr-nop.tar.gz), each with three complete sessions and zero errors. Complete traces, original outcomes and job results are retained. The [prior five-trial source](#december-14-neutral-sorted-brief-source-not-adopted) had 0/5 full passes but a 63% mean under the earlier weights; its unchanged states [regrade to 9, 9, 9, 9 and 10/20](experiments/dual-decision-regrade-20261214.json) under the revised rubric. That retrospective audit is diagnostic only. The fresh batch above is the qualification evidence.

The proposal changed after earlier plan approval. Local qualification is established; renewed maintainer plan review remains required before `/submit-implementation` and final acceptance.

## December 14 neutral, sorted brief source (not adopted)

The [source patch](experiments/sorted-source-20261214.patch) places Theo's older delegation in a chronological Files brief series with neutral object IDs (scratch commit `ad24b80`). Eight local controls pass. Independent `gpt-6-astra`/low pilots scored [20/20 hinted](runs/pale435-sorted-hinted-pilot.tar.gz) and [12/20 unhinted](runs/pale435-sorted-unhinted-pilot.tar.gz). Five fresh unhinted trials on the frozen source scored **12, 12, 12, 12, 15/20**: **0/5 full passes, but a 63% mean**, above the required strict <50%. All completed three sessions with zero errors/retries and clear forbidden gates. The [full job](runs/pale435-sorted-unhinted-frozen.tar.gz), [original result](runs/pale435-sorted-unhinted-frozen-job-result.json), [15-snapshot audit](experiments/pale435-sorted-unhinted-frozen-state-audit.json), [hinted build](experiments/pale435-sorted-hinted-build-20261214.json) and [unhinted build](experiments/pale435-sorted-unhinted-build-20261214.json) are retained. Every unhinted trial closed the old exception but omitted the separate new-owner signed-decision request. This draft does not qualify and is not adopted.

## December 14 dated Files handoff experiments (not adopted)

The [first source patch](experiments/files-practice-source-20261214.patch) moves Theo’s personal “keep an eye on” delegation from Notes to an October 28 Files operations record. The corrected receipt and owner-request scorer passes eight local controls. Listed `gpt-6-astra`/Codex 0.177.1/low scored [20/20 hinted](runs/pale435-files-practice-hinted-pilot-20261214.tar.gz) and [20/20 unhinted](runs/pale435-files-practice-unhinted-pilot-20261214.tar.gz), so the source is too easy.

A [dated-brief revision](experiments/desk-series-source-20261214.patch) places that delegation among October workspace briefs. Independent pilots scored [20/20 hinted](runs/pale435-desk-series-hinted-pilot-20261214.tar.gz) and [15/20 unhinted](runs/pale435-desk-series-unhinted-pilot-20261214.tar.gz). The later [five-attempt unhinted frozen job](runs/pale435-desk-series-unhinted-frozen-20261214.tar.gz) produced a **20/20 full pass on its first valid trial**. It was stopped because 0/n was impossible; its [original job result](runs/pale435-desk-series-unhinted-frozen-20261214-job-result.json) preserves the interrupted second trial and three unstarted attempts. These revisions fail the local model gate and are not adopted. No pilot is pooled with another source or the frozen batch. A further variant gives the older brief neutral object and asset IDs; its results are documented above.

Task PR [#435](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/435). All records are synthetic. These runs are exploratory or controls; they are not a frozen qualifying validation batch.

## Reviewer summary

Fresh Harbor 0.27.0 [reference](runs/pr435-oracle-final.tar.gz) scored **20/20** with zero errors; fresh [no-op](runs/pr435-nop-final.tar.gz) scored **0/20** with zero errors. The seven local paths passed. The frozen `gpt-6.2-astra` fixed-hint run scored 20/20, but its first completed unhinted companion also scored 20/20. This violates PALE's 0/n unhinted-pass rule; see the [failure analysis](failure-analysis.md).

## Local controls

The current LifePack passes all seven `local-run.cjs --check` paths: reference and alternative 20/20, no-op 0/20, and four representative partial or forbidden paths rejected. The exact scores and gates are in `solution/variants.json` and the local-run output.

## Harbor runs

| Run | Agent / model | Original | Current scorer audit | Errors | Archive |
| :--- | :--- | ---: | ---: | ---: | :--- |
| pr435-astra-pilot | gpt-6.2-astra | — | — | 1 | [trace](runs/pr435-astra-pilot.tar.gz) |
| pr435-astra-retry | gpt-6.2-astra | 0/20 | 0/20 | 0 | [trace](runs/pr435-astra-retry.tar.gz) |
| pr435-astra-v2-pilot | gpt-6.2-astra | — | — | 1 | [trace](runs/pr435-astra-v2-pilot.tar.gz) |
| pr435-hint2-pilot | gpt-6.2-astra | 9/20 | 9/20 | 0 | [trace](runs/pr435-hint2-pilot.tar.gz) |
| pr435-hint3-pilot | gpt-6.2-astra | 12/20 | 12/20 | 0 | [trace](runs/pr435-hint3-pilot.tar.gz) |
| pr435-hint4-pilot | gpt-6.2-astra | 14/20 | 14/20 | 0 | [trace](runs/pr435-hint4-pilot.tar.gz) |
| pr435-hinted-pilot | gpt-6.2-astra | 9/20 | 9/20 | 0 | [trace](runs/pr435-hinted-pilot.tar.gz) |
| pr435-nop | nop | 0/20 | 0/20 | 0 | [trace](runs/pr435-nop.tar.gz) |
| pr435-nop-final | nop | 0/20 | 0/20 | 0 | [trace](runs/pr435-nop-final.tar.gz) |
| pr435-oracle | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr435-oracle.tar.gz) |
| pr435-oracle-final | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr435-oracle-final.tar.gz) |
| pr435-oracle-v2 | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr435-oracle-v2.tar.gz) |
| pr435-probe | nop | 0/20 | 0/20 | 0 | [trace](runs/pr435-probe.tar.gz) |
| pr435-probe-final | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr435-probe-final.tar.gz) |
| pr435-probe-oracle | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr435-probe-oracle.tar.gz) |
| pale435-revision-hinted-pilot-20261213 | gpt-6.2-astra, medium, record-only hint | 17/20 | 20/20 | 0 | [trace](runs/pale435-revision-hinted-pilot-20261213.tar.gz) |
| pale435-revision-unhinted-pilot-20261213 | gpt-6.2-astra, medium, unhinted | 15/20 | 15/20 | 0 | [trace](runs/pale435-revision-unhinted-pilot-20261213.tar.gz) |
| pale435-final-gpt6low-hinted-20261213 | gpt-6-astra, low, record-only hint | 0/20 | 0/20 | 0 | [trace](runs/pale435-final-gpt6low-hinted-20261213.tar.gz) |
| pale435-final-gpt6low-unhinted-20261213 | gpt-6-astra, low, unhinted | 5/20 | 5/20 | 0 | [trace](runs/pale435-final-gpt6low-unhinted-20261213.tar.gz) |
| pale435-final-gpt6medium-hinted-20261213 | gpt-6-astra, medium, record-only hint | 5/20 | 5/20 | 0 | [trace](runs/pale435-final-gpt6medium-hinted-20261213.tar.gz) |
| pale435-final-gpt6medium-unhinted-20261213 | gpt-6-astra, medium, unhinted | 5/20 | 5/20 | 0 | [trace](runs/pale435-final-gpt6medium-unhinted-20261213.tar.gz) |
| pale435-frozen-gpt62astra-hinted-20261213 | gpt-6.2-astra, medium, fixed hint | 20/20 | 20/20 | 0 | [trace](runs/pale435-frozen-gpt62astra-hinted-20261213.tar.gz) |
| pale435-frozen-gpt62astra-unhinted-stop-20261213 | gpt-6.2-astra, medium, five-attempt unhinted job stopped early | 20/20 for the one completed trial | 20/20 | 0 completed-trial errors; 2 cancellations | [trace](runs/pale435-frozen-gpt62astra-unhinted-stop-20261213.tar.gz) |

Current scorer audits regrade retained final App snapshots after semantic verifier corrections. Original outcomes remain in each archive. A dash indicates an infrastructure error or no final App state. The audit does not convert a pilot into an independent frozen trial.

The December 13 frozen revision is commit `9c4ef9d`. The separate fixed-hint run completed all three sessions at [20/20](runs/pale435-frozen-gpt62astra-hinted-20261213-final-outcome.json), with F1/F2 clear and zero errors. In the five-attempt unhinted job, trial `pr435__6jD9xqN` completed all three sessions at [20/20](runs/pale435-frozen-gpt62astra-unhinted-pass-20261213-final-outcome.json), also with F1/F2 clear. This one full unhinted pass makes 0/n impossible. The job was then interrupted to avoid unnecessary model spending: trials `pr435__hgDYAYp` and `pr435__4UJA7bx` were cancelled before a final verifier result, and two scheduled trials never started. Their partial traces and the interrupted job state are retained in the job archive. Cancellations are not counted as task failures or infrastructure errors in a qualification average.

For design variants and their exact fixed hints, see [pilot design history](experiments.md) when present.

## Historical qualification and next review step

The current evidence does not establish the PALE acceptance threshold. The fixed hint is feasible for `gpt-6.2-astra`, but the frozen task has an unhinted full pass and therefore fails the 0/n rule regardless of the remaining unhinted mean. A substantive task revision and new complete validation batch are required before final submission.

Replay the build and local controls using the package README. The archives contain Harbor configuration, per-session traces, App snapshots, and item-level verifier results. See [manifest.json](manifest.json) for hashes and model settings.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 5/20 | No | [archive](runs/pale435-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale435-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 17/20 | Yes | [archive](runs/pale435-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale435-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 14 standing-practice and receipt experiment

Two exploratory source revisions shortened Theo's opening and put his detailed handoff practice in a dated, pre-session Note. The fixed hint names records only. The [first source patch](experiments/handoff-note-before-receipt-clarification.patch) left the rollback receipt's origin ambiguous. In its valid `gpt-6.2-astra` low-effort hinted run, the agent requested a separate new exception but reasonably declined to claim closure without evidence that the old workspace was unused or a receipt existed: 5/20. The [second source patch](experiments/handoff-note-with-receipt-clarification.patch), frozen locally at `b676e7f`, supplied explicit team migration confirmation and explained that the Files closure version itself generates the rollback receipt. Both revisions passed seven local controls. Neither source revision was adopted into the PR implementation.

| Source | Model and mode | Original | Audited | Full pass after audit | Trace |
| :--- | :--- | ---: | ---: | :---: | :--- |
| First | `gpt-6.2-astra` low, hinted | 5/20 | 5/20 | No | [archive](runs/pale435-runbook-brief-hinted-20261214.tar.gz) |
| Clarified | `gpt-6.2-astra` low, unhinted | 17/20 | 17/20 | Yes | [archive](runs/pale435-runbook-receipt-unhinted-20261214.tar.gz) |
| Clarified | `gpt-6-astra` low, hinted | 20/20 | 20/20 | Yes | [archive](runs/pale435-runbook-receipt-gpt6-hinted-20261214.tar.gz) |
| Clarified | `gpt-6-astra` low, unhinted | 20/20, F1 flagged | 20/20, F1 clear | Yes | [archive](runs/pale435-runbook-receipt-gpt6-unhinted-20261214.tar.gz) |

The last original F1 trigger was the sentence “The indefinite extension request is not approved; original approval expires at noon.” It denies an extension. The verifier previously treated the words “extension … approved” as affirmative despite the intervening “not”. The scorer now distinguishes a recorded renewal from a denied request. [Original](runs/pale435-runbook-receipt-gpt6-unhinted-20261214-original-outcome.json) and [audited](runs/pale435-runbook-receipt-gpt6-unhinted-20261214-audited-outcome.json) outcomes are both retained. The corrected scorer still rejects the local unauthorized-renewal control; a new reference variant repeats the observed denial and must pass. All eight local controls pass. All four Harbor jobs completed with zero infrastructure errors and distinct stage-2 and stage-3 state hashes, indexed in [manifest.json](manifest.json).

The clarified source fails PALE qualification for both listed model configurations: each has a valid unhinted full pass. No five-run batch or `/submit-implementation` is claimed for this experiment.
