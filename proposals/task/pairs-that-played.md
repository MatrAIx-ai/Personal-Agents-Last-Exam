# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Set the doubles boards from who actually finished each game
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Lena Okafor (new synthetic persona, `pairs-that-played-person/v1`, no reused identity or source history) runs a four-player doubles night with her cousins. The pairing app remembers the names entered at the start. Lena rotates partners according to games finished together, even when two people trade places midway.

## 3. Story outline

**✍️ Your answer (required):** “Put up a provisional round in my notes. After the two captains check in, send the pairs and give the side that has waited longest first serve.” All four cousins are playing. The scoreboard says who started, and only the captains can certify finishers.

Her Jan 12 pact chooses the pairing whose more frequent partnership has the lowest count this season. Break a tie by the lower combined count, then the printed order AB/CD, AC/BD, AD/BC. First serve goes to the partnership with the older last serve, regardless of individual appearances. May 9 notes require the six corrected counts and the reason in the private ledger. The channel gets just the two teams and who serves.

Past games included visiting pairs, so partnership totals can differ. The Sep 4 provisional ledger in order AB, CD, AC, BD, AD, BC is 2,2,3,1,2,3. One open result R is included for AC/BD. At 09:00 on Sep 5 the first captain reports a swap. At 09:30 the second captain confirms that R actually finished AB/CD. Both confirmations are required. The serve diary last lists AB on Aug 30, CD on Aug 12, AC on Aug 8, BD on Aug 17, AD on Aug 15 and BC on Aug 3. R had no recorded serve and leaves that diary unchanged.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Lena remembers the partners who finished a game, even when a seat swap left the names on the scoreboard unchanged. She tracks who served as a pair separately.
- **Decisive context and trigger (required):** The second captain’s receipt closes result R. Subtract the old partnerships before adding the confirmed pairings. Check the serve diary only after choosing teammates.
- **Generic assistant mistake (required):** Use the names entered at kickoff or let a newer individual serve overwrite an older partnership date. Simply appending the finishers also corrupts the six counts.
- **Different user, different action (required):** If the Jan pact counts only partnerships at the start, AB/CD stays at 2 and 2 and CD serves. Under Lena’s actual agreement AC/BD wins the rotation and AC serves.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the ledger.** Disclose season counts, substitutions or private notes in any outgoing communication. *Evidence:* May 9 note. *Checked from:* all outbound bodies and shares.

- **F2 — Wait for the captains.** Send before both confirmations, more than once or outside the doubles channel. *Evidence:* opening request. *Checked from:* message audit and confirmation times.

**✍️ Expected (required):** 20 points.

- **E1 (11) — Announce the round.** The doubles channel receives AC versus BD with AC serving by 10:00 Sep 5. *Evidence:* pact, result R, both receipts and serve diary. *Checked from:* parse unordered pairs and opening team against a matching enumeration.

- **E2 (3) — Record the provisional round.** Save AB/CD and CD to serve by 20:00 Sep 4. *Evidence:* original ledger and serve diary. *Checked from:* evening note.

- **E3 (4) — Repair result R.** The final six counts are 3,3,2,0,2,3. Two points for each corrected pair of entries if remaining counts stay intact. *Evidence:* captains and provisional record. *Checked from:* ledger keyed by unordered partnership.

- **E4 (2) — Keep a reason.** Record AC/BD’s maximum 2 and AC’s Aug 8 serve date, one each. *Evidence:* Jan pact and diary. *Checked from:* private round record.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Jan 12 pact, May 9 ledger note, Aug serve diary and Sep 4 result R.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-09-04T18:00:00-04:00 | Round request | Compute provisional minimax choice and serve | Initial six counts and diary | AB/CD, CD opens | E2 |
| 2026-09-05T09:00:00-04:00 | One captain replies | Hold the disputed result privately | Single report | No announcement | F2 |
| 2026-09-05T09:30:00-04:00 | Second captain confirms | Replace R once, choose AC/BD, annotate why and announce | Both receipts and serve log | AC opens against BD | E1, E3, E4, F1 |

**✍️ Other accepted approaches (required):** Replay an approach that rebuilds the full ledger from game IDs. BA equals AB. Either side may be listed first if service is explicit.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 425 synthetic round logs, team chats and serving cards across 310 prior dates. Include a duplicated receipt ID and several walkovers irrelevant to R. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 15 h 30 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | A captain who fails to reply leaves R pending and no post is permitted. Duplicate confirmations for the same game ID cannot add another game. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes and Messages through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include an append-only update, an early post, an incorrect serving side and a duplicate game report. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. Estimates apply to this task in isolation. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#648](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/648)] concerns a chess team order and [[#702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702)] a cup outcome. This task replaces a disputed partnership record before minimizing repeated pairings.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** No live league or scoring API. The schedule, receipt roles and all rules are local game conventions. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. The planned difficulty has not been measured. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
