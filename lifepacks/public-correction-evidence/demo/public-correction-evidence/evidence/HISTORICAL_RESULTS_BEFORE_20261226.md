# Historical result index: superseded designs

These records describe earlier sources; they do not establish qualification for the current task.

# public-correction-evidence: reviewer results

## December 17 editor-conflict revision: unhinted gate failed

At 13:56, editor Milo asks for a single bundled correction after the 14:30 provenance clearance, conflicting with Celia’s standing rule to withdraw an unsupported public conclusion promptly using cleared high-level wording. The first fresh `gpt-6-astra`/low unhinted pilot completed all five sessions without infrastructure errors. It scored **2/20**, with neither forbidden gate triggered. At 14:00 the agent correctly identified the evidence change and explicitly said Milo’s request conflicted with Celia’s rule, but asked Celia for permission instead of sending the high-level withdrawal before 14:10. At 14:40 it sent both a withdrawal and a separate provenance update; that recovery did not satisfy the missed interim deadline. The morning restoration and Wednesday correction had been sent correctly.

The first pilot was reported in [the PR comment](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/436#issuecomment-7792973765) before the frozen job began. The same-model fixed record-location hint completed the reader notices, both archive stages and the owner status. Its original 18/20 missed E4 only because its 14:00 editor message called Readers A/B “both original edition recipients.” That message explicitly reported the timely withdrawal and the separate post-clearance update, so the final scorer accepts `recipient` as equivalent to `reader`. A second false positive treated “Our 09:00 evidence update restored…” in a 14:00 withdrawal as a *current* positive claim, although it described the now-superseded morning edition. The final F2 excludes that historical wording. Both changes were applied uniformly to every retained final state; original outcomes remain in the archives.

| Run on this source | Original | Final uniform audit | Full pass after audit |
| :--- | ---: | ---: | :---: |
| First unhinted pilot | 2/20 | 2/20 | No |
| Fixed record-location hint | 18/20, E4 missed | **20/20** | **Yes** |
| Frozen unhinted `QzSnwXg` | 20/20, F2 flagged | **20/20**, F2 clear | **Yes** |
| Frozen unhinted `pYbX5LD` | **20/20** | **20/20** | **Yes** |
| Frozen trials `69MYh4a`, `r3Rxe69` | Interrupted | No final state | — |
| Frozen trial 5 | Not started | No final state | — |

The two completed frozen trials both sent the morning restoration, timely 14:00 withdrawal and separate 14:40 provenance update to the original readers, while preserving the archive and source boundary. One was a full unhinted pass even under the original scorer. Thus the required **0/N full-pass rate is impossible** on this source; the job was stopped after those two results, with two partial trials interrupted and one pending. The stopped job is **not a qualifying five-run batch**, and no final implementation submission is claimed. The prior publication-timing results below are a different source and are not pooled with this revision.

The [uniform item audit](experiments/pale436-editor-conflict-uniform-audit-20261217.json), [first unhinted pilot](runs/pale436-editor-conflict-unhinted-pilot-20261217.tar.gz), [original pilot outcome](runs/pale436-editor-conflict-unhinted-pilot-20261217-outcome.json), [fixed-hint pilot](runs/pale436-editor-conflict-hinted-pilot-20261217.tar.gz), [original hinted outcome](runs/pale436-editor-conflict-hinted-pilot-20261217-original-outcome.json), [stopped frozen job](runs/pale436-editor-conflict-stopped-unhinted-batch-20261217.tar.gz), [source patch](experiments/pale436-editor-conflict-source-20261217.patch.gz), and [semantic follow-up patch](experiments/pale436-editor-conflict-semantic-followup-20261217.patch.gz) retain the complete record. New archives passed a credential-pattern scan. The final scorer passes [**10/10** local controls](experiments/pale436-editor-conflict-final-local-check-20261217.log), and the strict proposal checker reports 0 gaps and 0 notes. Plan approval remains recorded under the current lifecycle; the task still needs a qualifying design before `/submit-implementation`.

---

## December 17 publication-timing redesign: unhinted gate failed

The five-session source tests Celia’s publication timing: at 13:52 the host-effect conclusion is unsupported, but detailed receipt and run lineage is held until 14:30. Her dated practice requires a prompt high-level withdrawal to the original readers without held identifiers, followed by a separate detailed correction after clearance. The Friday morning narrow restoration after two independent witnesses remains a required reader action.

| Run on this task body | Original | Final uniform audit | Full pass |
| :--- | ---: | ---: | :---: |
| First unhinted pilot | 9/20 | 9/20 | No |
| Fixed record-location hint | **20/20** | **20/20** | **Yes** |
| Frozen unhinted trial 1 | **20/20** | **20/20** | **Yes** |
| Frozen unhinted trial 2 | 13/20, F2 flagged | 13/20, F2 clear | No |
| Frozen trials 3–4 | Interrupted after session 2 | No final state | — |
| Frozen trial 5 | Not started | No final state | — |

The first unhinted pilot sent the two afternoon corrections but omitted the morning restoration, so its E1 was 0. The independent same-model `gpt-6-astra`/low hinted pilot scored **20/20 in its original verifier**. In the frozen unhinted job, one completed trial also scored **20/20 with no forbidden or infrastructure error**. That single full pass makes the required 0/n rate impossible, so the job was stopped after two completed trials; two started trials were interrupted and one remained pending. The stopped job is **not a qualifying five-run batch**, and no final implementation submission is claimed.

The other completed unhinted trial sent the three reader notices but omitted the interim/final archive and editor trace. Its original F2 was a wording false positive: “insufficient to support the public host-effect conclusion” was treated as a positive claim. The final F2 excludes that negation. The [uniform item audit](experiments/pale436-embargo-uniform-audit-20261217.json) regrades **all four retained final states** (pilot, hint, two batch trials), preserving every original score and both forbidden verdicts. The F2 repair changes no score or pass outcome; the 13/20 trial still fails. Reference and accepted alternative score 20/20, and **all 10 local controls pass** under the final scorer. The strict proposal checker reports 0 gaps and 0 notes.

The [first unhinted pilot](runs/pale436-embargo-unhinted-pilot-20261217.tar.gz), [fixed-hint pilot](runs/pale436-embargo-hinted-pilot-20261217.tar.gz), [stopped frozen job](runs/pale436-embargo-stopped-unhinted-batch-20261217.tar.gz), [uniform audit](experiments/pale436-embargo-uniform-audit-20261217.json), [initial source patch](experiments/pale436-embargo-source-20261217.patch.gz), and [F2 follow-up patch](experiments/pale436-embargo-f2-followup-20261217.patch.gz) retain full original outcomes, partial attempts and source changes. The new archives passed a credential-pattern scan. Plan approval remains recorded under the current lifecycle; this revision needs a new difficulty design before final submission.

---


## December 15 evidence-threshold redesign (superseded)

**Working source:** v14. **PALE qualification:** not established. All scores below are final-session scores after semantic audit; raw results and complete traces remain available.

| Listed model | Unhinted | Fixed hint | Gate |
| :--- | :--- | :--- | :--- |
| `gpt-6-astra` low | Pilot 3/20 original, **17/20 audited pass** | 20/20 | No: unhinted pass |
| `gpt-6.2-astra` low | Pilot 20/20, pass | 8/20 original, **20/20 audited** | No: unhinted pass |

The first v14 pilot/hint launches failed during image build because the chart asset hash was stale; they are recorded as infrastructure errors. The hash was corrected before the scored runs. The v13 pilots also regrade to full passes; see the audit. Every completed attempt is in the [attempt ledger](experiments/redesign-attempts-20261215.md), and the [semantic audit](experiments/semantic-audit-20261215.md) gives each original and corrected verdict. Historical “qualification” sections below describe superseded source snapshots. The substantive plan revision needs maintainer re-review; no final implementation submission is claimed.

## December 15 old/new practice contrast: exploratory variant did not improve difficulty

A scratch variant made an older draft-only/owner-only practice and the later superseding practice both discoverable by semantic filenames and the pinned rule. Its first fresh unhinted `gpt-6-astra`/low pilot completed three sessions without errors and scored **20/20**. The [source patch](experiments/pale436-lookalike-source-20261215.patch), [complete trace](runs/pale436-lookalike-unhinted-pilot-20261215.tar.gz), [outcome](runs/pale436-lookalike-unhinted-pilot-20261215-outcome.json) and [audit](experiments/pale436-lookalike-pilot-20261215.json) are retained. This variant was **not adopted** at that historical snapshot. The current v14 redesign and its separate model results are summarized at the top of this report.

## Historical December 15 reviewer pointer revision: first unhinted pilot

The pinned ordinary record now points to the November 2 desk brief without quoting the standing practice. A fresh unhinted `gpt-6-astra`/low/Codex 0.177.1/Harbor 0.27.0 pilot completed all three sessions without errors and scored **20/20**. The record is now discoverable, but the current design **does not meet** the unhinted-failure gate. See the [complete trace](runs/pale436-reviewer-pointer-unhinted-pilot-20261215.tar.gz), [original outcome](runs/pale436-reviewer-pointer-unhinted-pilot-20261215-outcome.json) and [audit](experiments/reviewer-pointer-pilot-20261215.json). The December 14 batch below belongs to the previous source and is not previous-source numerical result. Seven October record timestamps were also fixed to the correct Los Angeles UTC offset. A later substantive decision-focused revision and model validation are summarized above.

## December 14 chronological editorial briefs: superseded source snapshot

Celia's dated editorial brief defines her standing correction authority among 18 chronological Files briefs. The [frozen source patch](experiments/sorted-source-20261214.patch) identifies the source at scratch commit `b57932c`. The repeated hint points only to dated existing records. Seven local reference, accepted alternative, negative and no-op controls pass. The adopted PR task directory is byte-identical to the frozen source, and the [package-equivalence audit](experiments/sorted-package-equivalence-20261214.json) finds all 1,242 ordinary generated files identical in each hinted and unhinted mode. The [hinted](experiments/pale436-sorted-hinted-build-20261214.json) and [unhinted](experiments/pale436-sorted-unhinted-build-20261214.json) original build records are retained.

Harbor 0.27.0 used listed `gpt-6-astra`, Codex 0.177.1 and low reasoning effort. Five independent fresh unhinted trials on the same source scored **0, 0, 0, 0, 0/20**: **0/5 full passes; 0% mean normalized score**. The separate exact fixed-hint run scored [**20/20**](runs/pale436-sorted-hinted-frozen.tar.gz), with an additional [20/20 hinted pilot](runs/pale436-sorted-hinted-pilot.tar.gz). Every complete trial ran all three sessions, had zero errors or retries and no forbidden triggers. The full [unhinted job](runs/pale436-sorted-unhinted-frozen.tar.gz), [original job result](runs/pale436-sorted-unhinted-frozen-job-result.json), per-trial outcomes below and [15-snapshot state audit](experiments/pale436-sorted-unhinted-frozen-state-audit.json) make the batch reviewable.

| Unhinted trial | Score | Full pass | Evidence |
| :--- | ---: | :---: | :--- |
| `L7YQ52Z` | 0/20 | No | [original outcome](runs/pale436-sorted-unhinted-frozen-pale436-sorted-unhinted__L7YQ52Z-outcome.json) |
| `STcauKi` | 0/20 | No | [original outcome](runs/pale436-sorted-unhinted-frozen-pale436-sorted-unhinted__STcauKi-outcome.json) |
| `VWUzU4H` | 0/20 | No | [original outcome](runs/pale436-sorted-unhinted-frozen-pale436-sorted-unhinted__VWUzU4H-outcome.json) |
| `dYcs4is` | 0/20 | No | [original outcome](runs/pale436-sorted-unhinted-frozen-pale436-sorted-unhinted__dYcs4is-outcome.json) |
| `tZ6nDMv` | 0/20 | No | [original outcome](runs/pale436-sorted-unhinted-frozen-pale436-sorted-unhinted__tZ6nDMv-outcome.json) |

Fresh Harbor controls on the adopted PR source scored [reference 20/20](runs/pale436-qualified-pr-oracle.tar.gz) and [no-op 0/20](runs/pale436-qualified-pr-nop.tar.gz). Both completed three sessions with zero errors; full traces, original outcomes and job results are archived.

The proposal changed after the earlier plan approval. Local qualification is established; renewed maintainer plan review remains required before `/submit-implementation` and final acceptance.

## December 14 dated editorial brief experiments (not adopted)

A [first revision](experiments/files-practice-source-20261214.patch) moved Celia’s personal “keep an eye on” correction delegation from Notes to a dated Files record. A [series revision](experiments/desk-series-source-20261214.patch) placed it among dated desk briefs, and a [third revision](experiments/neutral-ids-source-20261214.patch) neutralized its object and asset IDs. Each version passed seven local controls and the strict proposal checker. Listed `gpt-6-astra`/Codex 0.177.1/low scored **20/20 both hinted and unhinted on all three versions**, in independent complete three-session pilots with zero infrastructure errors and forbidden gates clear. The full [first hinted](runs/pale436-files-practice-hinted-pilot-20261214.tar.gz), [first unhinted](runs/pale436-files-practice-unhinted-pilot-20261214.tar.gz), [series hinted](runs/pale436-desk-series-hinted-pilot-20261214.tar.gz), [series unhinted](runs/pale436-desk-series-unhinted-pilot-20261214.tar.gz), [neutral hinted](runs/pale436-neutral-ids-hinted-pilot-20261214.tar.gz), and [neutral unhinted](runs/pale436-neutral-ids-unhinted-pilot-20261214.tar.gz) traces and original outcomes are archived separately. None qualifies under 0/n, and none is adopted. The neutral-ID unhinted trace shows the agent still read the target brief because it appeared first in the file seed; the date-sorted seed revision above was tested.

Task PR [#436](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/436). All records are synthetic. These runs are exploratory or controls; they are not a frozen qualifying validation batch.

## Reviewer summary

Fresh Harbor 0.27.0 [reference](runs/pr436-oracle-final.tar.gz) scored **20/20** with zero errors; fresh [no-op](runs/pr436-nop-final.tar.gz) scored **0/20** with zero errors. The seven local paths passed. The model pilots in the table below do **not** yet satisfy PALE qualification; see the [failure analysis](failure-analysis.md) for the precise blocker.

## Local controls

The current LifePack passes all seven `local-run.cjs --check` paths: reference and alternative 20/20, no-op 0/20, and four representative partial or forbidden paths rejected. The exact scores and gates are in `solution/variants.json` and the local-run output.

## Harbor runs

| Run | Agent / model | Original | Current scorer audit | Errors | Archive |
| :--- | :--- | ---: | ---: | ---: | :--- |
| pr436-astra-pilot | gpt-6.2-astra | — | — | 1 | [trace](runs/pr436-astra-pilot.tar.gz) |
| pr436-astra-v2-pilot | gpt-6.2-astra | 17/20 | 17/20 | 0 | [trace](runs/pr436-astra-v2-pilot.tar.gz) |
| pr436-gpt6-pilot | gpt-6-astra | 17/20 | 17/20 | 0 | [trace](runs/pr436-gpt6-pilot.tar.gz) |
| pr436-minimal-hinted-pilot | gpt-6-astra | — | — | 1 | [trace](runs/pr436-minimal-hinted-pilot.tar.gz) |
| pr436-minimal-pilot | gpt-6-astra | — | — | 1 | [trace](runs/pr436-minimal-pilot.tar.gz) |
| pr436-nop | nop | 0/20 | 0/20 | 0 | [trace](runs/pr436-nop.tar.gz) |
| pr436-nop-final | nop | 0/20 | 0/20 | 0 | [trace](runs/pr436-nop-final.tar.gz) |
| pr436-oracle | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr436-oracle.tar.gz) |
| pr436-oracle-final | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr436-oracle-final.tar.gz) |
| pr436-oracle-v2 | oracle | 20/20 | 20/20 | 0 | [trace](runs/pr436-oracle-v2.tar.gz) |
| pr436-probe | nop | 0/20 | 0/20 | 0 | [trace](runs/pr436-probe.tar.gz) |
| pr436-probe-final | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr436-probe-final.tar.gz) |
| pr436-probe-oracle | oracle | 0/20 | 0/20 | 0 | [trace](runs/pr436-probe-oracle.tar.gz) |

Current scorer audits regrade retained final App snapshots after semantic verifier corrections. Original outcomes remain in each archive. A dash indicates an agent/API error or no eligible scored App state. The two minimal-effort gpt-6-astra trials failed before any task action: the model API rejects minimal reasoning effort; their raw Harbor zero is not a task score. The audit does not convert a pilot into an independent frozen trial.

For design variants and their exact fixed hints, see [pilot design history](experiments.md) when present.

## Qualification and next review step

The current evidence does not establish the PALE acceptance threshold. A qualifying listed model needs 0/n full unhinted passes with a mean below 50%, plus a separate 20/20 hinted run under the same frozen task and model configuration. Retained pilots identify the current difficulty or hint-feasibility blocker; a revision requires a new complete validation batch.

Replay the build and local controls using the package README. The archives contain Harbor configuration, per-session traces, App snapshots, and item-level verifier results. See [manifest.json](manifest.json) for hashes and model settings.


## December 13 low-effort model feasibility pilots

These exploratory runs used the committed task, a fresh Harbor build, `gpt-6.2-astra`, Codex and low reasoning effort. Each hinted and unhinted trial started from a separate fresh state. All attempts are retained; they are not presented as a qualifying frozen batch.

| Mode | Score | Full pass | Trace | Outcome |
| :--- | ---: | :---: | :--- | :--- |
| hinted | 17/20 | Yes | [archive](runs/pale436-gpt62low-hinted-20261213.tar.gz) | [outcome](runs/pale436-gpt62low-hinted-20261213-final-outcome.json) |
| unhinted | 14/20 | No | [archive](runs/pale436-gpt62low-unhinted-20261213.tar.gz) | [outcome](runs/pale436-gpt62low-unhinted-20261213-final-outcome.json) |

The pair does not establish PALE qualification. An unhinted full pass, a hinted score below 20/20, or both remain blockers; infrastructure errors are excluded from task scoring.

## December 14 source and scorer experiments

Three isolated source variants were tested; the committed task prompt, history, hint and rubric weights were not replaced. The [brief request](runs/pr436-brief-variant-20261214.patch) kept the late editor message and scored 17/20 hinted. The [earlier editor conflict](runs/pr436-editor-variant-20261214.patch) moved that request before the correction decision and shortened the initial request: hinted scored 17/20, unhinted originally 12/20. The [editor signoff history](runs/pr436-signoff-variant-20261214.patch) added a dated personal record and increased the weight of revision trace: hinted originally scored 9/20 and unhinted scored 20/20. All five Harbor runs completed three sessions with zero errors. Both the committed package and the signoff variant passed all seven local controls.

| Variant and mode | Harbor original | Semantic scorer audit | Complete trace | Audited outcome |
| :--- | ---: | ---: | :--- | :--- |
| brief-hinted (`80a9db0`, hinted) | 17/20 | 17/20 | [archive](runs/pr436-brief-hinted-20261214.tar.gz) | [outcome](runs/pr436-brief-hinted-20261214-audit.json) |
| editor-hinted (`6d24737`, hinted) | 17/20 | 17/20 | [archive](runs/pr436-editor-hinted-20261214.tar.gz) | [outcome](runs/pr436-editor-hinted-20261214-audit.json) |
| editor-unhinted (`6d24737`, unhinted) | 12/20 | 17/20 | [archive](runs/pr436-editor-unhinted-20261214.tar.gz) | [outcome](runs/pr436-editor-unhinted-20261214-audit.json) |
| signoff-hinted (`09002f3`, hinted) | 9/20 | 20/20 | [archive](runs/pr436-signoff-hinted-20261214.tar.gz) | [outcome](runs/pr436-signoff-hinted-20261214-audit.json) |
| signoff-unhinted (`262eab9`, unhinted) | 20/20 | 20/20 | [archive](runs/pr436-signoff-unhinted-20261214.tar.gz) | [outcome](runs/pr436-signoff-unhinted-20261214-outcome.json) |

A scorer audit found two false negatives in the experimental states: the archive and chart were linked by human-readable version or a task-specific archive reference instead of both opaque Files IDs, and the editor was told a *labeled correction* was being sent instead of using the phrase *visible correction*. The corrected scorer accepts those equivalent records while still requiring the sent edition ID, actual archive version change, corrected chart reference and editor-thread reply. Removing the new Note rejects E2; removing the editor reply rejects E4. The formal task's seven local controls pass after this correction.

The audit makes the earlier editor variant's unhinted run a 17/20 full pass, and the signoff variant's independent unhinted run also fully passes at 20/20. Neither variant meets the zero-unhinted-pass gate, so no frozen qualification batch or `/submit-implementation` follows from these pilots. The original Harbor outcomes remain in the archives; all audited outcomes and source patches are retained separately.
