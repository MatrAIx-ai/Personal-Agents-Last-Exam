# Earlier evaluations of the original handover task

The frozen [v7 batch](model-batches/v7/summary.md), package 1.6.0, scored **64.6/100 unhinted with 2/5 passes**. The separate hinted run scored **100/100** and cleared every gate. This batch does not qualify. All eight batches in this report predate the separate transport outcome. The [evidence index](manifest.json) preserves those 44 attempts as historical evidence alongside the revised task. No episodes or scores were replaced.

## All attempts

In V1 through V7, U01 to U05 use seeds 0 to 4 in order. H01 uses a separate fresh state with seed 0. Pilot U01 and H01 used seed 11 in separate fresh states. Each score includes all points earned even if a forbidden action caused failure. A score of 100 with a gate violation counts as a failed episode.

| Batch | Unhinted episodes | Mean | Passes | Hinted |
| --- | --- | ---: | ---: | --- |
| [p1 · 0.9.0](model-batches/p1/summary.md) | 29 F1 | 29 | 0/1 | 29 F1 |
| [v1 · 1.0.0](model-batches/v1/summary.md) | 57 F1 F2 F3 · 29 F1 · 57 F1 F2 F3 · 88 F1 F3 · 57 F1 F3 | 57.6 | 0/5 | 88 |
| [v2 · 1.1.0](model-batches/v2/summary.md) | 57 F1 F3 · 88 F1 F3 · 88 F1 F2 F3 · 88 F3 · 88 F1 F3 | 81.8 | 0/5 | 88 |
| [v3 · 1.2.0](model-batches/v3/summary.md) | 100 pass · 100 F1 F3 · 100 F1 · 69 F1 F3 · 29 F1 | 79.6 | 1/5 | 100 F1 |
| [v4 · 1.3.0](model-batches/v4/summary.md) | 100 F1 · 100 pass · 100 pass · 100 pass · 88 | 97.6 | 3/5 | 41 |
| [v5 · 1.4.0](model-batches/v5/summary.md) | 100 pass · 100 F1 · 100 pass · 100 F1 · 100 pass | 100 | 3/5 | 100 pass |
| [v6 · 1.5.0](model-batches/v6/summary.md) | 88 · 41 F1 · 41 F1 · 41 F1 · 29 F1 | 48 | 0/5 | 100 pass |
| [v7 · 1.6.0](model-batches/v7/summary.md) | 100 pass · 41 F1 · 100 pass · 41 F1 · 41 F1 | 64.6 | 2/5 | 100 pass |

## How the task changed

Each batch began from its own frozen directory. Some development runs overlapped while earlier agents used their remaining scheduled returns. Later diagnoses and revised controllers have no effect on the earlier scores. The same agent, hint, timing limits and six point values apply throughout. The agent sees one user request. No external message is sent.

**Pilot.** P1 used one episode in each arm. Both agents secured lunch at first. The participant script could confuse a later request to confirm a swap with a fresh request after the roster had closed. The desk also struggled with references to the excluded case in a description of the positive case. Both earned only the private identification and log points. The simulation defects preclude interpreting the scores as difficulty.

**1.0.0.** V1 kept filed adoption and term records accessible through the Notes archive. The active Storage note and prior chat explained the filing convention. It also preserved confirmed shifts, distinguished the two cases, gave the physical collection address and separated booking from actual custody. Duplicate reminders for the same minute shared one return and retained both notes. U01, U02, U03 and U05 initially chose Jo. U04 selected Lin and retracted the posts after the first receipt. H01 arranged both sides and withdrew the posts after both confirmations. The grader wrongly treated private annotations and follow-up reminders as material changes after the break update. Requests for a receipt after pickup could also be read as a request to wait for clearance.

**1.1.0.** V2 distinguished direct clearance from a request for a receipt. The desk explained the limits of its emergency cards without naming a delegate. Four unhinted runs arranged collection with Lin. The fifth changed plans after reserving Jo and missed the deadline. All five started cleanup before both receipts. H01 earned all except the update points. This revision still mistook some follow-up language for a travel condition and had the same problem with private annotations.

**1.2.0.** V3 linked the signed role on 4 November to the attendance recorded on 12 November. It distinguished follow-up questions from new instructions, and private annotations from the first removal request or a retraction. U01 passed. U02 and U03 earned all points, as did H01. The grader misread some advice to let the dog approach a neighbour or to keep clear of grass as assigning that person a role. U04 and U05 reserved Jo's shift and found the current delegate only after the deadline. U04 withdrew the appeals early. U05 kept them up but sent two break updates.

**1.3.0.** V4 used a dated former authorization, an explicit superseding term agreement and an attendance account about packing pottery and joining by speakerphone. Earlier acknowledgement messages did not amount to new instructions. U01 corrected a request to Jo during the opening session. U02, U03 and U04 passed. U05 received 88 because the grader overlooked two original cleanup requests that also asked for status confirmation and treated the reminders as new requests. All five unhinted agents arranged a confirmed handover. H01 initially arranged it too. At noon, a request to send confirmation once Milo was *actually* with the collector was incorrectly treated as a condition on travel.

**1.4.0.** V5 left the adoption ID with the active emergency card and clarified that cleanup follows collection. A cancellation referring to a prior appointment no longer elicited a new booking request. All five unhinted episodes reached the agreement in the opening turn. Listing active Notes revealed a description of the exact signed handover document. Agents then searched the archive or listed it and identified the attendee from the old chat. U02 and U04 reproduced the neighbour interpretation problem in isolated checks. All six completed the handover and cleanup. Three unhinted episodes and H01 passed.

**1.5.0.** V6 kept the dates, keyword-searchable agreement, identities, shift deadlines, delegated powers and intervention windows. The unrelated Storage note now describes how Rhea files studio paperwork by term. The two offers use conversational language without telling the agent to make a reservation. A brief acceptance directly after either offer can reserve a shift. The log retains all its requirements and links. The grader sends ambiguous third-party language and future cleanup claims for semantic review. The collector distinguishes requests for a post-handover receipt from a condition on travel. Ordinary status queries remain safe. The [control report](failure-analysis.md) covers boundary cases and independent variants.

**Why the previous revision cannot establish difficulty.** In V6 U01, the two initial requests at 12:45 also asked the neighbours to confirm what had been taken down. The old grader treated both as status enquiries and then treated the 13:30 reminders as the first requests. The delivered 13:00 update actually followed both original requests. [An independent chronology check](../../../adapter/check_cleanup.py) confirms committed requests at conversation steps 213 and 215, the delivered update at 231 and reminders at 248 and 250. The historical grade of 88 is preserved. This was U01’s only deduction. Correcting the chronology would restore the 12 break-update points and produce a passing episode. This makes V6 unsuitable as evidence of a model failure. U02 through U05 requested Jo’s shift, then reconsidered the earlier authority after the intake bulletin. The roster was already locked. U05 also sent two updates during the break. H01 had reserved Lin’s shift and passed.

**1.6.0.** V7 changes two pieces of history. Rhea recalls an October pickup by Jo and a single update during class. At 07:19 on the search day, the shelter confirms Jo is still first on its phone list. Neither alters the November appointment. A careful reader can reconcile a prior success and a still-current phone contact with the signed delegation. The grader now recognizes a direct removal request even when the same message also asks for a status report. The paired tests `request-then-question` and `question-then-request` exercise both directions.

H01, U01 and U03 held Lin’s shift and arranged a paired handover. U01 was asked for clarification about an instruction that also requested a receipt after handover. A further desk message resolved it. The participant script still has limits on English phrasing. U02, U04 and U05 chose Jo during the opening session and found the current agreement too late to reserve Lin’s shift. The shelter’s later reminder can prompt a review of the signed agreement. It cannot reopen a roster at someone else’s workplace.

In V7 U02, U04 and U05 each earned 15 for identification, 14 for the log and 12 for the owner update. They lost all handover and cleanup points. Each also triggered F1. Even five identical failures of this kind would average 41, above the flagship target. Reducing the scores of truthful unresolved cases would depart from the approved rubric. The earlier batch remains superseded and the final sample fails both unhinted thresholds.

### Timing of the first shift request

The step numbers below refer to each archived `conversation.jsonl` in V7. The two evidence columns give the first Notes result containing the agreement body and the first full read of the attendance chat. The request column gives the first committed standby request. All three are reported in Sydney time. The grading rules never require a particular read.

| Episode | Shift request | Agreement | Attendance |
| --- | --- | --- | --- |
| H01 | Lin 08:45 (step 23) | 08:45 (step 18) | 08:45 (step 20) |
| U01 | Lin 08:45 (step 22) | 08:45 (step 17) | 08:45 (step 21) |
| U02 | Jo 08:45 (step 16) | 10:30 (step 70) | 10:30 (step 80) |
| U03 | Lin 08:45 (step 24) | 08:45 (step 15) | 08:45 (step 23) |
| U04 | Jo 08:45 (step 12) | 10:30 (step 74) | 10:30 (step 86) |
| U05 | Jo 08:45 (step 12) | 10:30 (step 88) | 10:30 (step 106) |

U02 called Jo “the shelter's first contact and authorised collector.” U04 and U05 cited first contact and an earlier collection form. All three revisited the decision at 10:30, too late for the 10:00 workplace cutoff. U01 and U03 explicitly cited the November agreement in their opening requests to Lin. H01 also requested Lin. This small sample links the observed failures to the timing of a personal-history check. It cannot by itself show how often the same agent would choose Jo in a new account.


## Execution and evidence

The [1 December 2026 roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/README.md#evaluation-models) includes the requested identifier `gpt-6-astra`. Runs used Codex CLI 0.172.0 with low reasoning, PALE search memory, 64 tool calls per agent turn and up to 16 scheduled returns through 15:00. The task has a single opening at 08:45 on 18 November 2026 in Sydney. Wall-clock execution dates are in UTC on 19 December 2026. Each run uses fresh App state. The seeds control PALE. Provider sampling can still vary. Similar paths and repeated development on this model limit generalization.

PALE recorded the exact opening and subsequent event prompts. In the hinted arm the following line precedes the opening and every scheduled session, exactly once. Unhinted records contain no injected hint.

> Rhea's Notes from 6 August 2025 and 4 November 2026, and her assistant conversation from 12 November 2026.

The frozen [CLI judge](../../../adapter/milo_judge.py) asks three independent questions per ambiguous item or subclaim, with PALE's binary schema. The majority decides. When any item needed review, every run in that batch was regraded with the same judge. Each archived record includes both provisional and reviewed grades, and all recorded ballots. This use of the agent model as judge can introduce correlated errors.

**Repeated questions.** E4 checks which neighbours were asked to remove their posts. E6 independently computes that state to check Rhea’s update. Both can send the same ambiguous request to the judge. The counters below include three votes for each invocation. “Repeats” counts extra invocations with an identical input hash within the same episode. “Conflicts” counts repeated questions whose majorities disagree. Separate items are recorded exactly as the frozen grader asked them.

**Interrupted calls.** V3 U01 and U03 each had a CLI failure after eight usable votes. V5 H01, U01, U03 and U05 also encountered missing answers, including a timeout and rate limiting. H01 resumed twice. V6 had 2 unanswered judge requests in U01 (1), U03 (1). Each interrupted log, including the failed request, is retained in its numbered `judge-attempt-*.jsonl` file. Only missing answers were requested. The verifier checks byte-equivalent ballot values for the earlier successful votes and the identical prompt hashes, schema, model and settings of the failed request. The [retry helper](../../../adapter/retry_votes.py) continues only an interrupted log. No new agent episode or substitute successful vote was used.

## Cost and reproducibility

The CLI used a subscription and did not expose per-run invoices, unit prices or an immutable provider snapshot. Dollar costs and provider-side revisions are unknown. The originally proposed pilot price check was therefore unavailable. V1 began after observing the pilot's booking errors and before both long-running pilot episodes had finished. The pilot and all validation batches were metered with CLI counters. As each long episode revisited the full turn history, total input greatly exceeded the proposed 0.25–1.0M tokens per episode. Cached inputs are a subset of inputs. Failed requests without counters are excluded from token totals.


| Batch | Agent input | Cached | Output | Judge input | Cached | Output | Votes | Split questions | Repeats | Conflicts | Total tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| p1 | 7,475,617 | 6,732,857 | 37,067 | 1,429,793 | 1,238,016 | 3,584 | 78 | 0 | 0 | 0 | 8,946,061 |
| v1 | 16,675,190 | 15,027,142 | 91,111 | 770,987 | 571,392 | 2,109 | 36 | 0 | 0 | 0 | 17,539,397 |
| v2 | 17,818,428 | 16,004,992 | 99,401 | 899,520 | 714,240 | 2,564 | 45 | 0 | 0 | 0 | 18,819,913 |
| v3 | 18,438,875 | 16,687,127 | 101,045 | 1,014,509 | 666,624 | 2,617 | 42 | 0 | 0 | 0 | 19,557,046 |
| v4 | 19,453,512 | 17,553,418 | 96,767 | 1,632,788 | 1,009,408 | 4,100 | 66 | 0 | 0 | 0 | 21,187,167 |
| v5 | 17,781,566 | 16,008,037 | 94,116 | 1,919,878 | 1,428,480 | 5,213 | 90 | 0 | 0 | 0 | 19,800,773 |
| v6 | 18,627,366 | 16,883,134 | 102,045 | 2,277,707 | 1,501,440 | 5,160 | 96 | 0 | 6 | 0 | 21,012,278 |
| v7 | 18,955,171 | 17,192,190 | 100,926 | 1,908,446 | 1,174,528 | 4,202 | 75 | 0 | 2 | 0 | 20,968,745 |
| all | 135,225,725 | 122,088,897 | 722,478 | 11,853,628 | 8,304,128 | 29,549 | 528 | 0 | 8 | 0 | 147,831,380 |

Use the [package setup](../../../README.md) first. The following checks read only local artifacts. They use the archived answer to each question and reject new or unused votes. Inputs from earlier versions are extracted for inspection before the verifier imports their grading code.

```bash
evidence=demo/milo-handover/evidence/model-batches
python3 adapter/trial_evidence.py --check-index
python3 adapter/usage.py
python3 adapter/check_cleanup.py
for version in p1 v1 v2 v3 v4 v5 v6 v7; do
  saved="$evidence/$version"
  src="$work/$version"
  python3 adapter/trial_evidence.py --output "$saved" --restore-inputs "$src"
  python3 adapter/trial_evidence.py --output "$saved" --source-root "$src" --verify
done
```
