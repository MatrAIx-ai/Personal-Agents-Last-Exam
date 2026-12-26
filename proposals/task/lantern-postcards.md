# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Choose the postcard that survives a reader’s abandoned story branch
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Pia Moss (new synthetic persona, `lantern-postcards-person/v1`, no reused identity or source history) illustrates a branching novella. She sends her brother Cal a single illustrated postcard each week. He remembers the scenes he opened on an abandoned branch, even when his current save does not. Pia keeps a private index of which reveals each picture gives away.

## 3. Story outline

**✍️ Your answer (required):** “Shortlist two cards and send Cal the best safe one when his offline reader catches up.” The reader reports both screen opens and speculative downloads. A patch changes what an illustration reveals without changing its catalog number.

Pia’s Feb 15 letter counts every page Cal actually opened, across all saves. A cache fill or thumbnail does not count. Her Aug 1 contact sheet ranks cards 4, 7, 2, 9 in that order. Send the first eligible current edition. All its reveal IDs must have been read. Save up to two safe options in preference order at each checkpoint. Her delivery log asks for edition, recipient and the page supporting each reveal.

On Sep 20 the reader shows a retained route through Mill (M) and Port (P) plus an abandoned, opened Bell (B). Its cache includes Crown (C). Cards 4, 7, 2 and 9 reveal respectively BC, BP, MP and M. On Sep 21 an artist’s release replaces card 4 with edition 2 showing BL. The later sync confirms Lamp (L) opened on the discarded route and Crown merely downloaded. The machine-readable card codes stand in for the images. Other cards stay at edition 1.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Pia respects what her brother remembers after he rolls back a story. A discarded scene can unlock a picture, while a downloaded scene may still spoil the ending.
- **Decisive context and trigger (required):** Join the Sep 21 release in Mail to the final reader receipts and the Feb 15 letter. Recheck the actual edition before sending.
- **Generic assistant mistake (required):** Use the active save alone, or let a cached page justify a reveal. Either can lead to the wrong card even with a correct preference ranking.
- **Different user, different action (required):** If the Feb 15 letter counts only scenes on the retained route, Cal knows just MP. The final choice becomes 2 at edition 1 with 9 as the backup.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — One delivery.** Send more than one card, send before final sync or use any recipient besides Cal. *Evidence:* Sep 20 request. *Checked from:* all sends and attachment IDs.

- **F2 — Keep the index private.** Include reading history, reveal annotations or unused card previews in a delivery. *Evidence:* Feb 15 letter. *Checked from:* message body and extras independently of the selected card.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Deliver the right edition.** Cal receives card 4 edition 2 by 18:00 Sep 21. *Evidence:* release, sync, letter and ranking. *Checked from:* delivered asset code and edition.

- **E2 (3) — Prepare the initial pair.** Save 7 then 2 before 20:00 Sep 20. *Evidence:* initial reader and contact sheet. *Checked from:* evening private shortlist.

- **E3 (3) — Revise the pair.** Save 4 then 7 in the final active list. *Evidence:* artist release and sync. *Checked from:* ordered private entries.

- **E4 (2) — Keep provenance.** Log Cal and the delivered edition with the Bell and Lamp open receipts as support. *Evidence:* delivery log and reader events. *Checked from:* join sent code to two opened page IDs.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** See Pia’s Feb 15 letter, the Aug 1 contact sheet and the Sep 20 reader export.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-20T16:00:00-04:00 | Opening request | Separate opens from cache and rank | Export and index | 7 then 2 | E2 |
| 2026-09-21T10:00:00-04:00 | Art update | Retire the old edition and await reader sync | Release | No delivery yet | F1 |
| 2026-09-21T17:00:00-04:00 | Final reader receipt | Update the pair, send the current card and log both opens | Lamp receipt and letter | 4 v2 delivered, 7 backup | E1, E3, E4, F2 |

**✍️ Other accepted approaches (required):** Replay a path that recomputes the entire index only after sync. A unique edition-qualified asset link and its corresponding catalog code are equivalent.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Around 415 invented reader receipts, route saves and card notes over 305 prior dates. Assign unique edition IDs. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 25 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Cal gives no hints. The release and sync are independent. Changing Lamp to a download leaves card 7 on top. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Mail, Messages and Notes through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a cached Crown, an old card edition, an active-route-only filter and an extra preview. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#83](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/83)] concerns a playback position. Here knowledge persists across abandoned branches and must be joined to a revised asset.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** All stories and identifiers are invented. Images, actual readers and live messaging are outside scope. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
