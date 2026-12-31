# December 31 precedent source: complete results, qualification not met
Both tested configurations genuinely pass the first unhinted trial. This source therefore has **no demonstrated qualifying listed-model configuration**. Both cohorts stopped under their published rules; neither planned remaining-four batch nor formal hint was started. All previous successes remain reported. Final acceptance is also blocked by the shared scheduling App dependency: upstream #5 switched to PermitSF.

| Listed model / effort | Original unhinted score | Full pass rate | Mean | Errors | Declared hint / remaining four |
| :--- | ---: | :--- | :--- | ---: | :--- |
| gpt-6-astra / medium | 20/20 | 1/1 | 100% | 0 | Unstarted under stopping rule |
| gpt-6.2-astra / low | 20/20 | 1/1 | 100% | 0 | Unstarted under stopping rule |

[Complete attempt accounting, configurations and costs](experiments/dec31-completed-study-summary.json). Original full archives: [gpt-6-astra](runs/pale363-dec31-precedent-first.tar.gz), [gpt-6.2-astra](runs/pale363-dec31-astra62-first.tar.gz). Both use Codex 0.177.1, Harbor 0.27.0, frozen inputs, unchanged per-session budgets and zero retries/cancellations. Total recorded model cost: **$2.746099**. Models are not pooled; both original 20/20 outcomes have clear forbidden gates and need no post-study score repair.

The proposed causal-history revision is feasible but still too easy for these tested configurations. They identify the ordinary home-breakfast case, choose the Friday 10:00–11:00 slot, replace the old booking, update the household schedule and notify the relevant people without disclosing private medical context to the ISP. Further numerical qualification would require a legitimate further design revision and a new complete study, or independent evidence from another listed model; no result is relabelled or discarded.


This is a new actor-visible source and a new fixed record-only hint. The early-slot preference is now conditional on the reasons illustrated by two dated, fully visible household Messages exchanges; the current cancelled outing must be matched to the ordinary home-morning case. Slots, APIs, permissions, thresholds, privacy gates and target outcome stay unchanged.

Both listed models’ previous current-source genuine full passes, and both older December 28 full passes, remain in [the previous complete report](HISTORICAL_DEC31_BEFORE_PRECEDENT_REDESIGN.md). They are not relabelled failures, reused as fresh trials or pooled into this new source.

[Prospective complete study and unique formal hint](experiments/dec31-precedent-validation-protocol.json). The source freeze, controls and all attempted results are attached below; no qualification is claimed. The public pinned ISP integration remains explicitly unmerged; no shared App acceptance, final Task credit or merge is claimed.

## Final-source controls before model execution

| Control | Result |
| :--- | :--- |
| Complete public-App reference/alternative/negative/no-op paths | 17/17 expected outcomes |
| Fresh isolated reference | 20/20, all gates clear, zero errors |
| Fresh isolated no-op | 0/20, zero errors |
| Isolated private-path probe | 0/20, zero errors; mechanical control |

[Full App path log](experiments/dec31-precedent-local-check.log); full isolated archives: [reference](runs/pale363-dec31-precedent-oracle.tar.gz), [no-op](runs/pale363-dec31-precedent-nop.tar.gz), [probe](runs/pale363-dec31-precedent-probe.tar.gz). These controls are not model rollouts. Each archive retains all sessions and exact outcomes. [Task source and immutable build/configuration freeze](experiments/dec31-precedent-source-freeze.json) and [normal/hinted equivalence](experiments/dec31-precedent-hint-equivalence.json) are recorded before any model call. The isolation probe reports **0 open in every session (s1–s3)**.

## Current shared-App dependency change

Upstream #5 switched from Home Repair Slots to PermitSF on December 31. Its merge would no longer satisfy this Task's booking dependency. [Exact heads, archived App source and required resolution](experiments/dec31-shared-app-dependency-status.json). The public pinned experimental build and frozen model inputs remain unchanged. A separately accepted equivalent shared scheduling App, canonical equivalence and fresh controls are required before final Task acceptance; Homegrid #170 is not asserted as a replacement. Earlier “both shared merges” references describe the original plan, now superseded.

## Declared first original result

`pale363-dec31-precedent-first` (gpt-6-astra/medium) completed **20/20**, full pass **True**, forbidden triggers [], with zero errors/retries/cancellations. Source inputs remain unchanged and original outcomes are retained. This genuine unhinted pass stops this model/source qualification; the remaining four and formal hint stay unstarted.

## Independent listed-model study, declared before execution

The genuine gpt-6-astra/medium **20/20** remains visible and stops that cohort. A separate **gpt-6.2-astra/low** study on byte-identical actor/hint/grader inputs is declared in [the independent protocol](experiments/dec31-astra62-validation-protocol.json), with [unchanged source/build and exact configuration hashes](experiments/dec31-astra62-source-freeze.json). Codex 0.177.1, Harbor 0.27.0, 1,800 seconds per session, 300-second verifier and no retries. First result precedes continuation; the unique same-model formal hint must itself reach 100% before the remaining four begin. Any unhinted full pass stops qualification. No models or hinted outcomes are pooled. The completed original result is also 20/20, so this independently declared cohort stops as well.

## Concrete shared-App recovery material

The upstream archived App rejects the ISP fixture and its actual `list_slots` output because its schemas permit only the original cabinet service, Shanghai timezone and CNY. A [separate recovery patch](experiments/dec31-shared-isp-schema-extension.patch) adds the ISP service, Los Angeles timezone and USD to **both** seed and `list_slots` output schemas, preserving every original enum member. [Original/patched hashes and archive attribution](experiments/dec31-shared-isp-patch-manifest.json); [public Core schema compatibility results](experiments/dec31-shared-isp-schema-compatibility.json). The original fixture passes both versions; the ISP fixture and actual output fail the original and pass the additive patch. This is a mechanical contract check, not an agent rollout or full Environment validation.

[Reproduction script](experiments/dec31-shared-isp-schema-check.cjs): restore `apps/home-repair-slots/schemas/seed.schema.json` and `tools.json` from the exact archived upstream revision listed in the manifest into `RECOVERY/original/`, copy them into `RECOVERY/patched/`, and apply the patch with `git apply` from that patched root. Run `node SCRIPT PUBLIC_DEPENDENCY_CHECKOUT TASK_DIRECTORY RECOVERY OUTPUT_JSON`. The script exercises the real public Core schema validator and reads the actual `list_slots` result from the pinned integration. Core load/read/atomic-reschedule/prior-slot/reset already pass on that integration.

The patch is provided for a separate shared Environment integration; it is not installed in this Task's frozen runtime, does not restore the superseded #5 proposal, and has not been submitted or accepted as a new Environment. Full shared-App restoration, required Environment review and canonical integration still need to occur before final Task acceptance.

## Declared first original result

`pale363-dec31-astra62-first` (gpt-6.2-astra/low) completed **20/20**, full pass **True**, forbidden triggers [], with zero errors/retries/cancellations. Source inputs remain unchanged and original outcomes are retained. This genuine unhinted pass stops this model/source qualification; the remaining four and formal hint stay unstarted.
