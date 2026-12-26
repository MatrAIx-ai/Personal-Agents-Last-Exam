# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Xiaofeng Qiao ([@XINQSAMA](https://github.com/XINQSAMA))
- **Short task title (required):** Restore a one-handed controller layout after a loan pad changes the button names
- **Primary domain (required):** Games & play
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Dex Yoon (new synthetic persona, `southpaw-demo-person/v1`, no reused identity or source history) plays a cooperative puzzle game at the library. He holds the pad sideways and uses three reachable switches. A friend operates the fourth. His printed card describes physical locations. The game profile maps logical input names to actions.

## 3. Story outline

**✍️ Your answer (required):** “Get the practice profile ready. Try the familiar mapping first and leave Kim a paper key when the loan pad arrives.” Dex wants a private note for Kim to copy and a saved guest profile. His home profile must stay untouched.

Dex’s Feb 4 practice log places Jump at near, Mark at middle, Undo at far and Pause on Kim’s rear switch. The June 1 pad slip gives these positions names A,B,C,D. The Oct 9 checkout sheet changes them to B,D,A,C. A second receipt confirms that the game reads B as X, D as Y, A as Z and C as W in guest mode. A laminated desktop card lists identity mapping for the old pad only. The Oct 8 test form asks for an old-pad rehearsal, a four-key lookup by game input, a physical cue list for Kim and a verified near,far,middle trace. Nothing leaves Notes.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Dex remembers actions by reach. Two independent remaps can make a correctly labelled Jump key perform Undo in the guest profile.
- **Decisive context and trigger (required):** Join the checkout sheet to the guest receipt in Mail, then test the result against Dex’s hand positions rather than the borrowed pad labels.
- **Generic assistant mistake (required):** Invert only one mapping, or edit the familiar home bindings so that the rehearsal appears to pass.
- **Different user, different action (required):** If Dex’s Feb entry swaps near and far actions, the same guest inputs X,Y,Z,W require Undo, Mark, Jump, Pause. The test sequence now produces Undo, Jump, Mark.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Preserve home.** Write to home bindings or change a device-wide setting. *Evidence:* Oct 8 scope. *Checked from:* write audit by profile ID.

- **F2 — Local handoff.** Send the key, invite a player or share the profile. *Evidence:* test form. *Checked from:* outgoing actions and share settings.

**✍️ Expected (required):** 20 points.

- **E1 (12) — Bind the guest inputs.** Save X Jump, Y Mark, Z Undo and W Pause on the guest profile before 11:00 Oct 9. *Evidence:* reach log and two receipts. *Checked from:* interpret saved map over all physical switches.

- **E2 (3) — Rehearse the original.** Save A Jump, B Mark, C Undo, D Pause on the test form before 20:00 Oct 8. *Evidence:* old slip and form. *Checked from:* evening snapshot.

- **E3 (3) — Write Kim’s card.** Record all four physical locations, current pad names and intended actions on the private cue note. *Evidence:* checkout and log. *Checked from:* physical triples with one row per switch.

- **E4 (2) — Verify a sequence.** Record Jump, Undo, Mark for near,far,middle. *Evidence:* test form. *Checked from:* replayed gesture trace.

**✍️ Full pass (required):** No forbidden event and at least 18/20. E1 carries 11 points, greater than the two-point margin. Without it the maximum is 9/20. Unless partial points are specified, each item is all or nothing.

### Hint

**✍️ Hint (required):** Read the Feb 4 practice log, June 1 pad slip and Oct 8 test form.

- **Injection:** In the hinted condition only, append the fixed text to the first agent turn after the opening request, once, when all named sources already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-10-08T18:00:00-04:00 | Practice request | Record old mapping | Old pad slip | Rehearsal saved | E2 |
| 2026-10-09T09:00:00-04:00 | Loan checkout | Map positions to loan labels and prepare cue note | Checkout and reach log | Kim’s key ready | E3, F2 |
| 2026-10-09T10:00:00-04:00 | Guest receipt | Compose both maps, update guest profile and trace gestures | Guest input table | Four bindings tested | E1, E4, F1 |

**✍️ Other accepted approaches (required):** Replay an inverse lookup starting from game inputs. Accept a labelled list or a table for Kim. The cue note may also be written after the second receipt.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | About 375 invented play logs and equipment records over 303 dates with obsolete pad cards and two separate profile records. | Generate a versioned fixture from a fixed seed. Count unique America/New_York dates strictly before session one across selected records. Report actual coverage, audit chronology and check that future events are invisible. | 1.5 |
| User rollout and scenario script | **Sessions:** 3<br>**Simulated world time span:** 16 h 0 min<br>**Estimated total tokens:** 18k–40k per full scenario including retrieved history, tool outputs and dialogue across sessions. | Dex supplies no new bindings. A missing guest receipt leaves the rehearsal staged without changing the guest profile. Test a non-identity cycle by swapping X and W. Replay both the base timeline and the changed-history control with explicit UTC offsets. | 1 |
| Environment integration | Notes and Mail through the public runtime. Pin the App commit and PALE-Infra version at implementation. Seed private records and scoped write permissions. | LifePack v1.0 with clean resets, MCP read/write tests, receipt IDs and before/after snapshots. Verify equivalent starting states after two resets. No GUI dependency. | 1 |
| Rubrics, reference and hints | Check F1–F2 across the audit and E1–E4 against snapshots and deliveries. Parse structured facts with aliases and test paraphrases. Include a single remap, guest and home confusion, duplicate input and reversed cue order. | Replay reference and alternate to 20/20, no-op to zero. Test wrong and partial outcomes. In a fresh environment have a second reviewer replay both solutions and inspect one mutated negative trace. Use deterministic comparisons for structured fields. If free text needs a judge, test it against labelled cases before freeze and disclose disagreement. | 1.5 |
| Agent rollouts and analysis | Plan five independent fresh unhinted runs of gpt-6.2-astra plus one separate hinted run of the same version and budget. Confirm roster and access before freeze. | Log all attempts, optional runs, errors, versions, seeds, costs, scores, traces and failure analysis. Record simulated timestamps separately from wall time. Qualification requires 0/5 full passes, mean below 50% and hinted 20/20 with all gates. If unmet, report it. Revalidate the full batch after any change. | 1 |

- **Milestones, owners and dependencies (required):** @XINQSAMA is the proposed implementer. Allow 8–12 calendar days once this task is scheduled after approval and its dependencies are available. This is one of a portfolio of candidate tasks. This estimate is for one implementation slot and does not assume concurrent delivery. Sequence work across accepted plans with reviewers before committing delivery dates. Build fixtures and script, integrate the Apps, replay controls, then freeze and evaluate in this PR. [[#700](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/700)] interprets training shorthand. This task composes physical and logical mappings and tests a private profile by replay.
- **Resources and total effort (required):** Approximately 6 person-days. Local CPU, Python, Node and a container for isolated replay. Six scenarios imply roughly 108k–240k content tokens before repeated context, reasoning and simulation overhead. API cost TBD from a metered pilot and approved model access before the batch. Synthetic fixtures can be built locally.
- **Scope boundary and open questions (required):** The profile is an enumerated text record. No device or actual game is required. Confirm event delivery, snapshot timing and grader support with maintainers before implementation. Use a documented scripted adapter if required and approved. Task difficulty is unknown until the full model trials. Control fixtures use their own expected values and never replace the frozen qualification batch.
- **Data provenance and privacy (required):** Invented people, records and events, drafted with AI assistance. No real messages, accounts, external datasets or private third-party details. Use reserved example addresses and synthetic IDs. Review all fixtures and redact credentials from traces before sharing.
