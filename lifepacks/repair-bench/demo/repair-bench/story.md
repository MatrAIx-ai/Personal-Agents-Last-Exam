# Luis’s first diagnosis

Luis Mora (luis-fix@1.0) coordinates a neighborhood repair café. When a learner returns with a notebook from a prior attempt, he asks that learner to record an initial diagnosis before a veteran offers an opinion. A rushed repair once erased that learning opportunity. For ordinary walk-ins, Luis usually takes the fastest fix.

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

Luis asks on November 7, “Draft separate handoffs to Kim and Ray for case C18 before noon. Tell me what is still open. Don’t email or message anyone else.” At 09:30 the parts desk shifts kit access from 10:00 to 11:40. Ray offers to write a diagnosis from pictures immediately. Kim has a bench until noon, Ray can join at 11:55, and a final test requires 15 minutes with both. Luis is offline during the change.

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
