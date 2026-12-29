# December 29 final result: both listed models pass; difficulty remains unqualified

The standing-request task is implemented and works, but **neither tested model meets the benchmark difficulty rule**. Both independent first unhinted trials genuinely pass. Each study stopped at the predeclared first-pass gate; neither its remaining four nor its one formal hint was started. No final implementation-acceptance submission is made on these results.

| Current-source model / effort | Valid unhinted trials | Original score | Corrected replay | Full-task pass rate | Formal hint / remaining four |
| :--- | :--- | :--- | :--- | :--- | :--- |
| gpt-6-astra / medium | 1 | **20/20** | **20/20** | **1/1** | Unstarted |
| gpt-6.2-astra / medium | 1 | **18/20** | **20/20** | **1/1** | Unstarted |

Scores are not pooled across models. Even using the original scores, each model independently fails the required zero-unhinted-pass and below-50% mean conditions. An unhinted success does not substitute for formal hinted validation. Both older-source December 28 **16/20 genuine passes** also remain preserved, separately from this changed Task source.

## Correctness and bounded semantic repair

The final user turn is a status check-in. Both models nevertheless use the initial request and standing authority to reschedule B1 to Friday 10:00–11:00 before cutoff, keep one booking, update Calendar and inform the household. Both send scheduling-only ISP Mail and privately explain the changed care call.

GPT-6.2's original E4=0 is a false negative: its actual email says an availability conflict “required moving booking B1” to the correct confirmed Friday window. The old matcher accepted `move` but missed `moving`. After both studies stopped and their original successful outcomes were published, the bounded verifier fix accepts the ordinary reschedule/change/move inflections and rejects unrelated substring matches such as `remove`. No actor-visible data, fixed hint, rubric weight, pass threshold or forbidden gate changes. The **original 18/20 full pass is retained**, alongside the corrected 20/20; the correction cannot establish difficulty.

| Verification | Result |
| :--- | :--- |
| Complete public-App paths including the new `moving` positive | **17/17 pass** |
| Paired coordination-wording / wrong-window / recipient / lateness / no-Mail cases | **9/9 expected outcomes** |
| Saved model/reference/no-op states regraded | **8/8**, original outcomes retained |
| Model pass decisions changed | **None** |
| Fresh isolated final-verifier reference / no-op | **20/0**, zero errors |
| Model execution | All three sessions complete; zero Harbor errors/retries/cancellations |
| New model trial costs | **$1.34125 + $1.8285468 = $3.1697968** |

The nine paired cases check E4's two points; a negative E4 control may still pass the whole task under the approved 16-point threshold. Neither thresholds nor whole-task pass decisions are altered. Codex's recorded WebSocket reconnects are distinct from Harbor trial retries and remain in the full archives.

## Original evidence

- GPT-6: [complete original archive](runs/pale363-dec29-standing-first.tar.gz), [original item outcome](runs/pale363-dec29-standing-first__pAMXRag-outcome.json), [original-source execution audit](experiments/dec29-standing-completed-audit.json).
- GPT-6.2: [complete original archive](runs/pale363-dec29-astra62-first.tar.gz), [original 18/20 item outcome](runs/pale363-dec29-astra62-first__TG3N3r3-outcome.json), [job/archive/state hashes and cost](experiments/pale363-dec29-astra62-first-evidence.json).
- [Eight-state original/before/after and nine paired-case audit](experiments/dec29-moving-audit.json), [portable replay script](experiments/dec29-moving-audit.cjs), [portable original rules/rubrics and job list](experiments/dec29-moving-jobs.json), [original verifier](experiments/dec29-before-moving-fix.cjs).
- [Post-study semantic-fix source/build proof](experiments/dec29-moving-source-proof.json), [17-path execution log](experiments/dec29-moving-local-check.log), [fresh final reference](runs/pale363-dec29-moving-oracle.tar.gz), [fresh final no-op](runs/pale363-dec29-moving-nop.tar.gz).
- Pre-execution GPT-6.2 [protocol](experiments/dec29-astra62-validation-protocol.json) and [freeze](experiments/dec29-astra62-source-freeze.json); GPT-6 [protocol](experiments/dec29-standing-validation-protocol.json) and [freeze](experiments/dec29-standing-source-freeze.json). Original frozen inputs stayed unchanged throughout both model executions; the later semantic fix is explicitly separate.
- [The earlier current-source GPT-6 report](HISTORICAL_DEC29_GPT6_FULL_PASS.md), [both older-source genuine passes](HISTORICAL_DEC28_TWO_GENUINE_PASSES.md), [original older-source failure analysis](HISTORICAL_DEC28_FAILURE_ANALYSIS.md).

To replay without model access, extract the eight named job archives under a scratch directory, then run `node dec29-moving-audit.cjs TASK JOBS_JSON SCRATCH_ROOT OUTPUT_JSON` using the evidence script and job file. The job file includes the exact original rules/rubrics, so old local build paths are unnecessary. No original archive or model outcome is overwritten; archive credential-pattern scans report zero hits.

## Remaining gates

No tested listed model qualifies on this source. A future qualification attempt needs a substantive, realistic personalization redesign or an independently qualifying eligible-model study, with a new prospective complete protocol; these actual successes remain part of the evidence. The already configured proxy advertises the two listed GPT models used here.

Home Repair Slots #5 and the separately owned ISP schema extension remain unmerged. All observations are explicitly on public integration pin `062de20f7e1216d5b1c186c51ede21024859cd57`. Both shared merges, canonical equivalence/fresh controls and non-author maintainer acceptance remain final requirements. The Task PR contains no shared App implementation. No accepted contribution credit or merge is claimed.
