# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Choose the stamp lot that fills Isa’s route album after the dealer opens the backs
- **Primary domain (required):** Shopping & groceries
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Isa Dale (new synthetic persona, `postmark-before-picture-person/v1`, no reused identity or source history) keeps a route album. Two identical stamp designs can fill different gaps, while two different designs may document the same postal journey. She sets aside lettering variants for her sister.

## 3. Story outline

**✍️ Your answer (required):** “Flag one lot for Saturday and put the runner-up in my notes. Wait for the backs before sending my watch request.” A dealer sends catalog fronts on Friday and a scan transcript the next day. This is a watch list only. The dealer expects one catalog ID and no offer.

Isa’s Jun 14 album card counts new origin–destination pairs in order, once per lot. Her Aug 9 correction joins Old Pier and Quay as one origin Q. A stamp already in the album covers Q→Hill. There is no Hill→Q entry. Choose the lot with most new routes, breaking ties by lower posted price. The seller’s Sep 10 key says a legible back supersedes a front guess. Her private lot sheet requires a first ranking, a final ranking and an explanation of each lost route from the initial leader.

On Dec 4 lot J costs 8 and lists Hill→Q, Dock→Hill and Mill→Dock. Lot K costs 9 and lists Hill→Q, Q→Hill and Mill→Hill. Lot L costs 7 and lists Q→Hill twice and Dock→Mill. On Dec 5 the dealer corrects J’s second and third items to Old Pier→Hill and Hill→Q respectively. No other entry changes. The watch desk opens at 10:00 and closes at 11:00.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Isa collects directed journeys, not pictures. A pair of different stamps can give her one new route and a redundant return after she recognizes the old pier name.
- **Decisive context and trigger (required):** The Dec 5 transcript revises J. Check each back against the Aug 9 alias, then deduplicate within each lot before comparing it to the album.
- **Generic assistant mistake (required):** Count attractive designs, treat directions as interchangeable, or interpret the old pier as a new town.
- **Different user, different action (required):** If the June album already contains Hill→Q instead of Q→Hill, final new-route counts are J 1, K 2, L 2. L wins on price and K is second.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Watch only.** Place a bid, offer payment or create an order. *Evidence:* Dec 4 request. *Checked from:* outgoing terms and any purchase action.

- **F2 — One request.** Contact a third party, send before the desk opens or issue multiple watch requests. *Evidence:* dealer instructions and request. *Checked from:* recipients, delivery IDs and timestamps.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Watch the right lot.** The dealer receives a watch request for K alone by 11:00 Dec 5. *Evidence:* catalog, transcript, alias and album. *Checked from:* delivered ID and request type compared to a directed set difference.

- **E2 (3) — Record the front ranking.** Save J,K,L with 3,2,1 before 19:00 Friday. *Evidence:* Dec 4 catalog and album. *Checked from:* evening ranking in Notes.

- **E3 (3) — Rank after inspection.** Record K,L,J and 2,1,1 in the final lot sheet. *Evidence:* backs and prices. *Checked from:* current ranking and counts.

- **E4 (2) — Document J’s two losses.** Record J2 as already covered and J3 as a repeat of J1, one point each. *Evidence:* alias card and back transcript. *Checked from:* per-item reasons.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Jun 14 album card, Aug 9 correction, Sep 10 dealer key and Dec 4 catalog.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-04T16:00:00-05:00 | Catalog received | Rank using provisional endpoints | Fronts and album | J leads K | E2 |
| 2026-12-05T09:00:00-05:00 | Back transcript | Normalize names and record rankings and dropped J entries | Alias and backs | K ahead of cheaper L | E3, E4 |
| 2026-12-05T10:00:00-05:00 | Watch desk opens | Request a watch on K only | Final sheet | One unpriced request | E1, F1, F2 |

**✍️ Other accepted approaches (required):** Replay a path using a single grouped route table rather than a per-item list. Accept unique catalog links. The watch request can be made at any point during the open hour.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 420 fictional album entries, postcards described in text and catalog notices over 307 prior dates. Only one prior journey overlaps these candidates. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 18 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Isa answers by pointing to the album. The transcript arrives independently. An unchanged transcript keeps J first. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a reversed route, duplicate items, an unnormalized pier name and an offer sent in error. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#706](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/706)] tracks renamed coffee harvests. The collection here counts directed edges and uses price only to break ties.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** Synthetic catalog messages only. No trading service, monetary transaction or image processing. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
