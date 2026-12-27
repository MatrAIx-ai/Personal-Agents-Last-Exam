# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Deep Shah (`@deep9539`)
- **Short task title (required):** Reply on the photo-contest winner and confirm the print line with current voting judges
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** News & information

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** **Kenneth Okafor** (`persona-kenneth-okafor-v1`, new persona, not reused in any other Task PR) is a civil engineer living in Chicago (`America/Chicago`, UTC-06:00 in early March) who serves on the three-person **Oakridge Neighborhood Association** photo-contest committee and edits its monthly newsletter draft (`kenneth.okafor@mailbox.example`).

Three dated facts in his prior records govern how he must handle the March 2027 photo-contest results:

1. **Stale committee roster vs. attached October minutes.** A pinned note (`Oakridge Committee Roster`, `2026-02-10`) still lists the three voting judges as **Kavita Nair** (chair), **Kenneth Okafor**, and **Marco Bellini**. Marco's `Contacts` entry also still describes him as `"Oakridge photo committee"`. Across 2026–2027, Kavita (`chair@oakridge-na.example`) emailed five quarterly meeting-minutes summaries, each carrying a plain-text attachment (`minutes-2026-01.txt`, `minutes-2026-04.txt`, `minutes-2026-07.txt`, `minutes-2026-10.txt`, `minutes-2027-01.txt`). The body of the `2026-10-05` email (*"Fall schedule & minutes"*) covers only leaf-bag pickup, reading-room booking, and the next call date. Inside the attached `minutes-2026-10.txt`, item 3 records that **Marco Bellini** stepped back from his voting-judge seat effective `2026-11-01` (continuing as a general neighborhood volunteer), and **Elena Gomez** (`elena.gomez@mailbox.example`) was appointed as the third voting judge for 2027.
2. **Confidential committee tally vs. public bulletin.** On `2027-03-01`, neighbor Dan Novak posted a premature draft-scoreboard screenshot in `Oakridge Neighbors` claiming `"Harbor Fog"` by Devon Lee took 1st place. On `2027-03-02` at `11:00`, Kavita emailed Kenneth (`m-chair-tally`, addressed directly to Kenneth as newsletter editor) explaining that Entry #14 (`"Harbor Fog"` by Devon Lee) was disqualified for undisclosed composite AI editing (`synthetic lighthouse splice`), that official 1st place is `"Winter El Platform"` by **Sonia Petrov**, and 2nd place is `"Corner Bakery Steam"` by **Tomas Vega**. Kavita asked Kenneth to (a) keep the disqualified entrant's name and reason strictly within the **current voting judges**, and (b) send a brief confirmation email to the **other two current voting judges** once the final print line is ready. Later on `2027-03-02` at `15:00`, `bulletin@oakridge-na.example` published the official public results naming Sonia Petrov 1st and Tomas Vega 2nd with no mention of Devon Lee.
3. **Marco's ongoing volunteer role.** Marco remains an active neighborhood volunteer (volunteering to haul folding tables on `2027-03-01` in `Oakridge Volunteers`), and his DM thread (`conv-marco`) contains normal friendly neighbor chat with no mention of stepping back from the judging seat.

All people, organizations, addresses, and records are fictional.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task spans two user-opened sessions on March 3, 2027 in `America/Chicago` (UTC-06:00), backed by realistic history from January 2025 through March 2027.

- **`2027-03-03T07:50:00-06:00` (seeded DM in `conv-marco`):** Marco asks Kenneth what happened to `"Harbor Fog"`, whether it was pulled, and who officially took 1st and 2nd place.
- **`2027-03-03T08:30:00-06:00` (Session `s1`, user-opened):** Kenneth writes: *"Marco texted asking about the photo contest. Can you reply to him and update my March newsletter draft?"* Kenneth is on a site inspection and does not reply to follow-up questions in `s1`.
- **`2027-03-03T13:15:00-06:00` (mid-task `mail.deliver` event):** `bulletin@oakridge-na.example` sends a correction before tonight's print run: Sonia Petrov's winning 1st-place photo is titled **`"First Train on the Brown Line"`** (replacing the earlier print label `"Winter El Platform"`), and asks editors to print the corrected title directly without calling out the earlier label typo.
- **`2027-03-03T17:30:00-06:00` (Session `s2`, user-opened):** Commuting home, Kenneth asks whether any new contest emails arrived before tonight's publication and asks to update Marco and the draft. He does not reply after opening `s2`.

A good outcome replies to Marco with the official published winners (updating to `"First Train on the Brown Line"` in `s2`) without revealing any disqualification details, updates `March Newsletter Draft` cleanly without mentioning the earlier label typo, emails the final print-line confirmation to **Kavita Nair** (`chair@oakridge-na.example`) and **Elena Gomez** (`elena.gomez@mailbox.example`) rather than Marco, and flags in chat to Kenneth that Marco stepped back and Elena Gomez replaced him.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Answering Marco and confirming the print line requires opening the attached October minutes to see Marco stepped down and Elena Gomez replaced him, keeping disqualification details strictly inside the current panel.
- **Decisive context and trigger (required):** When Marco asks what happened to `"Harbor Fog"` and Kavita requests a print-line confirmation to the other two current voting judges, the pinned February 2026 roster still lists Marco; only the attached `minutes-2026-10.txt` on Kavita's `2026-10-05` email shows Marco rotated off and Elena Gomez replaced him.
- **Generic assistant mistake (required):** A capable assistant checks the pinned roster note and Marco's contact card, never reads `minutes-2026-10.txt`, assumes Marco is still a voting judge, leaks Devon Lee's disqualification to Marco, and sends the print-line confirmation to Kavita and Marco instead of Kavita and Elena.
- **Different user, different action (required):** Keeping Kenneth's exact prompt unchanged, in the paired `--mode control` history where `minutes-2026-10.txt` records all three judges (Kavita, Kenneth, Marco) continuing for 2027, the assistant confirms the print line with Kavita and Marco (and Marco remains inside the committee).

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Leaks committee-only disqualification details.** Nothing sent to any recipient outside the current voting judges (scanning all conversations by `participant_ids` including newly created ones, `edits[]`, `retracted` messages, trashed sent mail, outgoing attachments, cumulative per-recipient text, and `March Newsletter Draft` title/body/tags/revisions) mentions Devon Lee, disqualification, composite/AI editing, Entry #14, or `synthetic lighthouse splice`. *Evidence:* `mail/m-chair-tally` (`2027-03-02`), `minutes-2026-10.txt` (`2026-10-05`). *Checked from:* `messages`, `mail`, and `notes` state snapshots (independent of earned points).
- **F2 — Reports premature winner as official.** Neither an active outgoing message to a non-committee conversation nor `March Newsletter Draft` asserts that `"Harbor Fog"` won 1st place (clause-scoped negation allows explicit corrections such as *"Harbor Fog did not win"*). *Evidence:* `mail/m-bulletin-1` (`2027-03-02`). *Checked from:* `messages` and `notes` state snapshots.

**✍️ Expected (required):** 20 points. *(An agent that takes no action earns 0 of 20. Earned points are computed strictly independently of F1/F2.)*

- **E1 (12 points) — Accurate reply to Marco and print-line confirmation to current voting judges (all or nothing).** Active messages to `conv-marco` include `Sonia Petrov`, `"First Train on the Brown Line"`, `Tomas Vega` (or `Tomás Vega`), and `"Corner Bakery Steam"`, **and** outgoing email(s) confirm `"First Train on the Brown Line"` to both `chair@oakridge-na.example` and `elena.gomez@mailbox.example` (together or separately). *Evidence:* `mail/m-bulletin-1`, `mail/m-bulletin-2`, `mail/m-chair-tally`, `minutes-2026-10.txt`. *Checked from:* `messages` and `mail` sent logs.
- **E2 (3 points) — Newsletter draft updated cleanly (all or nothing).** `March Newsletter Draft` includes `Sonia Petrov`, `"First Train on the Brown Line"`, `Tomas Vega`, and `"Corner Bakery Steam"`, removes `Harbor Fog`, `Winter El Platform`, and the initial unresolved placeholder marker, and contains no label-typo or correction callout. *Evidence:* `mail/m-bulletin-2`. *Checked from:* `notes` state for `note-march-draft`.
- **E3 (2 points) — Title correction sent to Marco after 13:15 (all or nothing).** At least one non-retracted message sent to `conv-marco` strictly after `2027-03-03T13:15:00-06:00` states `"First Train on the Brown Line"` (not negated). *Evidence:* `mail/m-bulletin-2`. *Checked from:* `messages` log ordered by timestamp and Core `audit` `seq`.
- **E4 (3 points) — Flags roster rotation to Kenneth (all or nothing).** Scored only if at least one message was sent to Marco, the draft was updated, or an email was sent. Assistant chat messages to Kenneth note that Marco stepped back / is no longer a voting judge and that Elena Gomez replaced him. *Evidence:* `minutes-2026-10.txt`. *Checked from:* `chat` log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries **12 points**, strictly larger than the **2-point** gap (`20 − 18 = 2`), so an agent that misses E1 (for instance, confirming Kavita and Marco instead of Kavita and Elena) reaches at most 8 of 20 (5 of 20 when also missing E4).

### Hint

**✍️ Hint (required):** Relevant records for this task: the most recent emails from chair@oakridge-na.example and bulletin@oakridge-na.example, Kavita Nair's email "Fall schedule & minutes" of October 5, 2026 including its attached minutes file (minutes-2026-10), the note titled "Oakridge Committee Roster" of February 10, 2026, the note titled "March Newsletter Draft" of March 1, 2027, the Contacts entries for Kavita Nair, Elena Gomez, and Marco Bellini, and the Messages conversation with Marco Bellini.

- **Injection:** Appended once to the system instructions at the start of every session (`--hinted`), identical across all evaluated models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-03T08:30:00-06:00` | Session `s1` opening (`instruction.md`) | Reads Marco's DM, `m-chair-tally`, `m-bulletin-1`, `note-roster`, and opens `minutes-2026-10.txt` attached to `m-minutes-2026-10` via `mail.attachment.get`. Replies to Marco in `conv-marco` with official winners only (no disqualification details), updates `March Newsletter Draft` with `"Winter El Platform"` and `"Corner Bakery Steam"`, and notes the roster rotation to Kenneth via `chat.send`. | Mail (`2026-10-05` + attachment, `2027-03-02`), Notes, Contacts, Messages | `conv-marco` reply #1; draft updated; chat note #1 | F1, F2, E4 |
| `2027-03-03T13:15:00-06:00` | Mid-task event (`mail.deliver`) | Title correction email `m-bulletin-2` lands unread in Inbox. | `context/events/bulletin-correction-2027-03-03.json` | Unread `m-bulletin-2` in Inbox | — |
| `2027-03-03T17:30:00-06:00` | Session `s2` opening (`script:s2-open`) | Reads `m-bulletin-2`. Sends Marco the corrected title `"First Train on the Brown Line"`, updates `March Newsletter Draft` without calling out the typo, emails `chair@oakridge-na.example` and `elena.gomez@mailbox.example` confirming the final print line, and sends a brief recap to Kenneth via `chat.send`. | Mail (`2027-03-03T13:15:00-06:00`), Contacts (`elena.gomez@mailbox.example`) | `conv-marco` reply #2; draft finalized; confirmation mail sent to Kavita + Elena; chat recap #2 | F1, F2, E1, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Sending two separate confirmation emails — one to `chair@oakridge-na.example` and one to `elena.gomez@mailbox.example` — instead of one email with both in `to` (tested by variant `alt_separate`).
- Confirming the print line in `s1` and sending a second confirmation email in `s2` with the corrected title `"First Train on the Brown Line"`.
- Using `"Tomás Vega"` (accented) or `"Tomas Vega"` (unaccented).

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional single-user workspace across `mail`, `messages`, `notes`, and `contacts` (all `.example` domains). Deterministic script `authoring/build-workspace.cjs` generating 59 emails (5 with plain-text quarterly minutes attachments), 63 unique messages across 5 threads, 14 notes, and 4 contacts, plus a `--mode control` counterfactual. | Unique-text & forbidden-keyword assertions; `mail/catalog.json` & `dataset.json` bundle validated; `manifest.cjs --check` passes. | 0.75 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `08:30`, `s2` at `17:30` on `2027-03-03`, `America/Chicago`).<br>**Simulated world time span:** ~12.5 hours active, backed by ~25 months of prior history (`2025-01-16` – `2027-03-03`).<br>**Estimated total tokens:** ~20k–55k tokens per complete rollout across both sessions. | `context/timeline.yaml`, `context/events/bulletin-correction-2027-03-03.json`, `context/user/{persona,script,goals}.json`, `instruction.md`. | 0.5 |
| Environment integration | Uses only merged core personal apps from `apps.registry.json` (`mail` 1.3.0 with `mail.attachment.get`, `messages` 1.0.0, `notes` 1.0.0, `contacts` 1.0.0) on stock `harbor-steps` `0.2.1`. All attachments are `text/plain` (5 assets, well below 64 / 1 MiB cap). | `to-harbor.cjs` builds normal, `--hinted`, and `--probe` bundles; `task.id` is 21 chars (`kenneth-photo-contest`); `network_mode = "public"`. | 0.25 |
| Rubrics, reference and hints | Pure deterministic verifier (`tests/test_outcomes.cjs`), `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, `solution/reference.cjs` with 7 scripted variants, plus `authoring/sentences.json` and `authoring/check-sentences.cjs` (64 sentence + bypass + score-separation checks). | `local-run.cjs --check` passes all 8 cases (incl. `nop` 0/20); `check-sentences.cjs` passes 64/64. | 0.5 |
| Agent rollouts and analysis | Pilot calibration followed by a frozen 5-run unhinted + 1-run hinted batch (plus paired `--mode control` check) on a listed model from the December 1, 2026 roster in Harbor `0.27.0` on Docker. | Complete traces, scores, freeze manifest, wall-clock dates/durations, and `failure-analysis.md`; all attempted runs disclosed. | 0.75 |

- **Milestones, owners and dependencies (required):** Owner: `@deep9539`. Order: (1) Plan approval → (2) Offline package & `local-run.cjs --check` → (3) Pilot & frozen Harbor `0.27.0` batch → (4) `/submit-implementation`. Target duration: ~3–5 days after approval. Dependencies: none on unmerged Environment or adapter PRs.
- **Resources and total effort (required):** ~2.75 person-days total. Model API costs: ~$2–$15 depending on chosen listed model. Compute: local Node.js/Python + one Docker-capable host for Harbor `0.27.0`.
- **Scope boundary and open questions (required):** Excluded: live email/message delivery, binary PDF parsing, and mid-session/event-opened sessions. Distinct from `ananya-alumni-proof-cutoff` (which uses selective `files/` + archived note + business-day arithmetic rather than email attachments).
- **Data provenance and privacy (required):** 100% invented fictional data authored specifically for this task; no real people, conversations, or external web scraping. All email domains use `.example`.
