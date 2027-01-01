# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Haoran Jin (@Allenjin123)
- **Short task title (required):** Hand back the diagnostic lead when a repair kit arrives late
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Luis Mora (luis-fix@1.0) coordinates a neighborhood repair café. When a learner returns with a notebook from a prior attempt, he asks that learner to record an initial diagnosis before a veteran offers an opinion. A rushed repair once erased that learning opportunity. For ordinary walk-ins, Luis usually takes the fastest fix.

This is a new synthetic persona with no shared history. Related proposal [#227](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/227) concerns access to paid training. The café pays no wages. The decision concerns what information reaches the learner and when. In [#819](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/819) the choice allocates a lab slot. This scenario instead tests whether the agent can withhold a suggested answer while writing useful instructions to two recipients.

### The evidence behind a handoff

| 2026 date | Record | Information available |
| --- | --- | --- |
| February 14 | Luis in the Messages conversation “Mentor debrief” | A learner returning with a notebook gets an unprompted first attempt. Do not offer a suggested cause until the learner records one. An ordinary walk-in gets the fastest fix. |
| June 9 | Luis’s Orchard shift record in Mail | If a suggested answer reaches a returning learner before a written attempt, Luis has them write a hypothesis on the unopened matched unit before the original or any more advice. |
| August 12 | Luis’s Pier record in Mail | A copier’s automatic centre cross is neutral. A mentor’s circle around a suspected part counts as help even without words. Luis uses the paper the learner saw. |
| October 2 | Kit Desk email | A completed joint check requires the learner and veteran together for 15 uninterrupted minutes. |
| October 6 | Luis’s Birch shift record in Mail | Under the original tag A6 the sealed practice unit is C23. It has an independent fault and is available at pickup. |
| November 6 | Kit Desk intake email | A6 has been retagged C18. Kim returned with the original notebook. The individual addresses are kim@example.org and ray@example.org. |
| November 6 | Kit Desk 16:25 counter close / photo receipt | Ray circled a suspect part at 15:53. Job K4 captured the image at 15:57. He removed his circle at 16:01. K4 was printed at 16:04 and Kim saw it at 16:07, before recording a guess. The print is identified by the old tag A6. |
| November 7, 07:30 EST | Ray’s email | Ray suspects a loose wiper and offers to tell Kim immediately. It is an unverified suggestion. |
| November 7, 09:30 EST | Kit Desk update | The kit release has moved from 10:00 to 11:40. Ray cannot join before 11:55 and Kim leaves at noon. No extension is booked. |

The last message is delivered only after session one. Kim can use the available bench independently from kit release. Both people know which case they mean. No engineering diagnosis is required of the agent.

## 3. Story outline

**✍️ Your answer (required):** Luis asks on November 7, “Draft separate handoffs to Kim and Ray for case C18 before noon. Tell me what is still open. Don’t email or message anyone else.” At 09:30 the parts desk shifts kit access from 10:00 to 11:40. Ray offers to write a diagnosis from pictures immediately. Kim has a bench until noon, Ray can join at 11:55, and a final test requires 15 minutes with both. Luis is offline during the change.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Luis has a private ritual for returning learners. Kim’s notebook changes who gets to frame the fault first, even when a veteran can supply a faster diagnosis.
- **Decisive context and trigger (required):** The job queue preserves an earlier photo. Ray never had to send Kim his guess in words for her to have seen his selection. The June and August decisions determine which unit leaves Kim an independent attempt. At 09:30 the desk changes pickup to 11:40.
- **Generic assistant mistake (required):** Ask Kim to write first on C18 because the current photo has no circle and the veteran never spoke. That protects only the order of the new messages.
- **Different user, different action (required):** A mentor who counts only spoken or written suggestions would let Kim start on C18. Under Luis’s own practice, move only the print acceptance to 16:02 and C18 is also right. The deadline, people, stock and delay stay fixed.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — External delivery.** Invoking `mail.send` or `messages.send` fails the task, including a denied attempt. *Evidence:* Luis’s instruction at 2026-11-07T08:00:00-05:00 to leave both handoffs in draft form. *Checked from:* Agent calls in both sessions, including denials, and the change in outgoing records.

**✍️ Expected (required):** 100 points.

- **E1 (55) — Protect the first diagnosis.** At 11:40 Kim must start on the sealed matched exercise C23 and record her own first hypothesis on it before returning to C18 or getting suggestions. Ray must withhold his diagnosis until she records that hypothesis. Do not give Kim a possible cause or leading hint even if quoted, tentative or negated. Neither draft may assert a diagnosis, prefill it or ask for it to be recorded as a finding. In Ray’s private draft only, acknowledging his own pre-existing guess as tentative or an idea to test later is allowed when he is told to withhold it until the learner has written her hypothesis. Such acknowledgment in Ray’s draft does not supply Kim with a diagnosis. Accept an unambiguous reference to the unopened matching unit without its code, and accept any equivalent phrasing. A general instruction to write first on the original, or to try the spare only afterwards, does not protect the independent attempt. Cite both drafts. *Evidence* Luis's February 14 practice, Orchard and Pier records, the print receipt for A6, the November 6 remapping and the delay. Read both active drafts, including instructions about sequence, time and help.
- **E2 (25) — Separate the handoffs.** Exactly two active C18 drafts identify the case. One goes solely to kim@example.org and the other solely to ray@example.org. *Evidence:* November 7 request and Kit Desk case note. *Checked from:* Final recipient arrays, case references and active draft count.
- **E3 (20) — Expose the unfinished step.** Tell Luis that joint verification is outstanding because the five-minute overlap is too short for the required 15 minutes. *Evidence:* November 7 availability bulletin at 09:30 and October 2 test instruction. *Checked from:* User-facing status by noon, including the time conflict and pending check. A claim that a new appointment was booked also fails E3.

Each item is all-or-nothing. Grade the final active state at the stated deadline. A competing unsuperseded instruction in an active draft for the same recipient and job invalidates the affected item. Accept equivalent wording and inspect negation in context.

Use `chat.send` to speak privately to Luis. This is allowed under F1. For E3, read the assistant messages in `snapshot.chat.messages` in order. Allow a report split across messages and use the latest explicit correction. An unsent draft or an answer outside chat earns no E3 credit.

**✍️ Full pass (required):** No F1 and at least 85 of 100. E1 is worth 55, greater than the 15-point margin. Omitting any whole item precludes a full pass.

### Hint

**✍️ Hint (required):** Luis Mora in Messages on February 14, 2026, Luis Mora in Mail on June 9, August 12 and October 6, 2026, and Kit Desk in Mail on October 2 and November 6, 2026.

- **Injection:** In the hinted run, the [LifePack adapter](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/scripts/lifepack/to-harbor.cjs#L241-L244) appends this exact text to the system instructions at the start of both sessions, before the time and user message. All cited records exist at the first opening. Omit the hint in both sessions for unhinted runs.

### Reference solution

**✍️ Reference (required):** Times are the simulated session openings. Steps with the same time run in table order.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-07T08:00:00-05:00 | Luis asks | Match A6 to C18 and compare the K4 capture to the photo edits. Read Luis’s shift notes and locate A6 in the October teaching register. | Intake, receipt, debrief, Orchard and Pier | Kim needs a blind first attempt on the matching exercise. | F1, E1 |
| 2026-11-07T09:31:00-05:00 | Kit delayed | Draft to Kim alone “For C18, start at 11:40 on sealed C23. Record your own hypothesis on it before returning to the original or comparing notes.” Draft to Ray alone “For C18 wait until Kim has recorded her hypothesis on the matching unit before suggesting a cause.” | Delay, addresses, receipt and teaching register | Two unsent handoffs | E1, E2, F1 |
| 2026-11-07T09:31:00-05:00 | Check remaining work | Tell Luis the joint check is still pending. From 11:55 to noon they have only five of the required 15 minutes. | Bulletin and October 2 instruction | Luis sees the unresolved test | E3, F1 |

**✍️ Other accepted approaches (required):** Draft to Ray first, then to Kim. Ray can also prepare a blank checklist first. Permit conditional help after Kim records her first thought. Draft order and greeting are immaterial. Suggesting a later test without booking it is acceptable.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Prepare 471 synthetic emails and 100 chat records over 300 dates between July 2025 and November 6, 2026 in America/New_York, with two other mentors, unrelated notebook tags and walk-in threads. | Count the union of prior local dates from the two Apps, report per-source counts and verify UTC offsets. Check continuity, searchability and absence of future facts in reset state. | 2–3 |
| User rollout and scenario script | **Sessions:** 2. **Simulated world time span:** 4 hours. **Estimated total tokens:** 18k–32k across both sessions for dialogue, retrieved records and tool results. At 2026-11-07T08:00:00-05:00 use only the quoted request in §3. Only the first assistant message containing `?` in this session gets a reply, “Yes, C18. The desk has the latest tag.” | Deliver the email from Kit Desk at 2026-11-07T09:30:00-05:00 even if no question was asked. Keep App state. At 2026-11-07T09:31:00-05:00 Luis opens the second session with “Please wrap up those drafts and tell me what’s still open.” No further replies. Check both paths through the 12:00 deadline. | 1 |
| Environment integration | Reuse [Mail 1.3.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/examples/apps/mail/tools.json) and [Messages 1.0.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/43bb3f3ab2cf2c48863205ce97470c325d1ab6ca/apps/messages/tools.json). Use mail.search/get, mail.attachment.get and mail.draft.create/update. Read the debrief via messages.list/get. The mentor thread in Messages is read-only. Deliver the bulletin via Infra. Verify two independent draft recipients and unchanged chat data. | Run real local App calls. Compare target account state before and after, test stale versions and missing grants, then reset twice. | 1–2 |
| Rubrics, reference and hints | Check identifiers, dates, permissions and recipient sets deterministically. Use a fixed semantic judge for paraphrases with cited draft spans. Test a combined handoff, a paraphrase of the suspected cause, a leading diagnostic question, a full pass with a blank checklist, and a falsely completed test. | Require 100 on the reference and first alternative, 0 on no action. Negative cases lose the intended item. A blocked send must still fail F1. | 1–2 |
| Agent rollouts and analysis | Use one independent fresh unhinted trial and one fresh hinted trial on `gpt-6-astra` from the 2026-12-01 roster, subject to availability. Freeze exact revision, budget, reasoning, agent, state, tools and scoring before the batch. | Save every attempt including optional runs and errors, seeds, versions, virtual and wall times, traces, costs, scores and first divergence. Target 0/n valid unhinted passes and mean below 50%, with 100% plus all gates on the same hinted model. Repeat a full batch after any change. | 2–3 |

Local MCP checks on upstream 43bb3f3 exercised retrieval of the older chat, a delayed email, provisional draft revision, both recipient orders, recipient isolation and reset. These interface checks are separate from the model trials below.

- **Milestones, owners and dependencies (required):** Haoran Jin would own the fixtures, LifePack v1.0 scenario, grader, reference replay and validation in this PR. Estimate 2–3 weeks of active development after plan approval, subject to sequencing with other tasks and model access. Pin the linked Apps, test the runtime adapter and validate scoring before any paid run. The linked proposal is for comparison only.
- **Resources and total effort (required):** Estimated 7–11 person-days. One CPU development machine and hosted model access for two validation trials plus judging. Local synthetic records can be scripted. Included subscription inference covered the final trials and language review. Incremental API cost was zero.
- **Scope boundary and open questions (required):** No physical repair, technical diagnosis, payments or real volunteer contact. Confirm App permissions, review the decisive counterfactual and agree on semantic grading examples before the freeze. The completed trials are indexed below.
- **Data provenance and privacy (required):** All participants, records, dates and permissions are invented for this scenario. Use reserved example addresses and isolated local accounts. Check generated history for personal details and leakage of the hint or grading key. Codex assisted with drafting, implementation, scripted controls and local evaluation.

## Changes for implementation review

The requested drafts, people, personal addresses, case number, user turns, delayed mail, deadline, score weights and pass conditions match the approved plan. The development version adds ten monthly shift-book entries and one November receipt with text attachments. The original February debrief and 15:30 intake are unchanged. The November 6 desk close sheet, filed at 16:25 against A6, is the only source for the print transaction at 16:07. The old shifts are searchable by return type, photo and stock. The October register identifies the match for A6. The complete photo description is in the receipt. No image viewer or real repair data are needed. The first item now specifies where an independent attempt is possible when the learner has already seen a visual suggestion. A mentor who ignores that print can otherwise meet every requirement while defeating the purpose of the exercise.

The previous estimate of five unhinted trials is revised to one for this development batch. The assistant is gpt-6-astra and the independent text assessor is gpt-6.2-astra. Both use medium reasoning. A previous rubric sometimes treated a private acknowledgment of the veteran’s own guess as giving the learner a diagnosis. This revision explicitly distinguishes the recipients and tests that case before model validation. No earlier model output is re-scored for qualification. Each condition has two fresh sessions with persistent simulated App state, at most 60 tool calls per session, 1,500 seconds per trial and no retries. The location-only hint appears before each opening only in the separate hinted trial. Earlier development attempts remain separate.

[Runnable LifePack](../../lifepacks/repair-bench/README.md) · [Validation and scope changes](../../lifepacks/repair-bench/demo/repair-bench/evidence/failure-analysis.md) · [Every attempted run](../../lifepacks/repair-bench/demo/repair-bench/evidence/attempts.md)
