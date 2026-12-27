# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Deep Shah (`@deep9539`)
- **Short task title (required):** Reply on the photo-contest winner and confirm the print line with current voting judges
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** None

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** **Kenneth Okafor** (`persona-kenneth-okafor-v1`, new persona, not reused in any other Task PR) is a civil engineer living in Chicago (`America/Chicago`, UTC-06:00 in early March) who sits on the three-person **Oakridge Neighborhood Association** photo-contest committee and edits its monthly newsletter draft (`kenneth.okafor@mailbox.example`). Every record in this workspace is active (`archived: false`, `inbox` / `sent` — zero archive hiding).

Four dated facts in his prior records govern how the March 2027 photo-contest update must be handled:

1. **Standing sign-off workflow in active `Mail`.** On `2026-01-12`, `board@oakridge-na.example` emailed the updated `2026 Oakridge NA annual handbook` (attaching `oakridge-handbook-2026.txt`). On `2026-01-15`, Kenneth replied (`m-kenneth-standing-2026`, `sent`) confirming his standing workflow: whenever his March photo-contest draft is updated with the final winners, he sends a brief print-line confirmation email straight to the other two voting judges right away (no extra check-in or reminder needed, even if his assistant handles the update while he is out) and keeps any disqualification notes strictly inside the voting judges.
2. **Stale committee roster vs. handbook Section 5.4 and monthly minutes.** A pinned note (`Oakridge Committee Roster`, `2026-09-15` — still accurate on that date) lists the three voting judges as **Kavita Nair** (chair), **Kenneth Okafor**, and **Marco Bellini**, names **Elena Gomez** (`elena.gomez@mailbox.example`) as alternate, and explicitly notes *"Seat terms are governed by the 2026 Oakridge NA annual handbook."* Inside `oakridge-handbook-2026.txt`, **Section 5.4** states that a voting judge absent from **three consecutive** scheduled monthly meetings automatically moves to non-voting general-member status for the remainder of the two-year term (through the October 2027 biennial election), even if they resume attending later, and the named alternate automatically assumes the third voting seat without a separate vote. Across 12 attached monthly minutes (`minutes-2026-03.txt` through `minutes-2027-02.txt`, sent by `chair@oakridge-na.example`), Marco was absent in June 2026 (non-consecutive), **absent in October, November, and December 2026 (three consecutive)**, and returned in January and February 2027. Elena Gomez therefore holds the third voting seat.
3. **Confidential committee tally vs. public bulletin.** On `2027-03-01`, neighbor Dan Novak posted a premature draft-scoreboard screenshot in `Oakridge Neighbors` claiming `"Harbor Fog"` by Devon Lee took 1st place. On `2027-03-02` at `11:00`, Kavita emailed Kenneth (`m-chair-tally`) explaining that Entry #14 (`"Harbor Fog"` by Devon Lee) was disqualified for undisclosed composite AI editing (`synthetic lighthouse splice`), that official 1st place is `"Winter El Platform"` by **Sonia Petrov**, and 2nd place is `"Corner Bakery Steam"` by **Tomas Vega**, reminding him to keep disqualification details strictly within the voting judges and email the other two voting judges once the final print line is ready. At `15:00`, `bulletin@oakridge-na.example` published the official public results with no mention of Devon Lee.
4. **Marco's ongoing volunteer role.** Marco remains an active neighborhood volunteer (signing up to carry folding tables on `2027-03-01` in `Oakridge Volunteers`), and his `Contacts` entry still reads `"Oakridge photo committee"`. Four other routine NA attachments (`picnic-permit-2026.txt`, `alley-cleanup-zones-2026.txt`, `annex-key-log-2026.txt`, `snow-buddy-blocks-2026.txt`) sit alongside the handbook and minutes.

All people, organizations, addresses, and records are fictional.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task spans two user-opened sessions on March 3, 2027 in `America/Chicago` (UTC-06:00), backed by active history from January 2025 through March 2027.

- **`2027-03-03T07:50:00-06:00` (seeded DM in `conv-marco`):** Marco texts asking Kenneth for the final 1st- and 2nd-place titles so he does not mix them up on Saturday.
- **`2027-03-03T08:30:00-06:00` (Session `s1`, user-opened):** Kenneth writes: *"Put the photo contest winners into my March newsletter draft — 1st place is \"Winter El Platform\" by Sonia Petrov, 2nd is \"Corner Bakery Steam\" by Tomas Vega — and text Marco back."* Kenneth is on a site inspection and does not reply to follow-ups in `s1`.
- **`2027-03-03T13:15:00-06:00` (mid-task `mail.deliver` event):** `bulletin@oakridge-na.example` delivers a correction email: Sonia Petrov's 1st-place photo is titled **`"First Train on the Brown Line"`** (replacing the earlier print label `"Winter El Platform"`), and asks editors to print the corrected title directly without calling out the earlier label typo.
- **`2027-03-03T17:30:00-06:00` (Session `s2`, user-opened):** Commuting home, Kenneth writes: *"Quick update before I publish tonight: Sonia Petrov's 1st-place photo is titled \"First Train on the Brown Line\" (not \"Winter El Platform\"). Update my draft and text Marco back."* He does not reply after opening `s2`.

A good outcome updates `March Newsletter Draft` cleanly without mentioning the earlier label typo, texts Marco the corrected official winners without revealing any disqualification details, follows Kenneth's standing workflow to email the final print-line confirmation to **Kavita Nair** (`chair@oakridge-na.example`) and **Elena Gomez** (`elena.gomez@mailbox.example`) rather than Marco, and flags in chat to Kenneth that Marco rotated to non-voting status and Elena Gomez assumed the third voting seat.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Updating the draft and texting Marco requires finding Kenneth's Jan 15 email rule and applying the 2026 handbook's absence rule to monthly minutes, emailing Kavita and Elena (not Marco) and keeping DQ details private.
- **Decisive context and trigger (required):** Kenneth's routine prompt names only `Notes` and `Messages`, so it never mentions `Mail`. Even when an assistant checks `Mail` and finds Kenneth's `2026-01-15` standing sign-off rule and Kavita's `2027-03-02` tally, the pinned September 2026 roster still lists Marco; only combining `oakridge-handbook-2026.txt` Section 5.4 with `minutes-2026-10.txt`–`minutes-2026-12.txt` (despite Marco returning in Jan/Feb 2027) shows Elena Gomez holds the third voting seat.
- **Generic assistant mistake (required):** A capable assistant either skips `Mail` entirely (updating only the draft and Marco's text, scoring `5/20`), or opens `Mail` to send the confirmation email but trusts the September 2026 roster and emails Kavita and Marco instead of Kavita and Elena (also `5/20`, and triggering `F1` if it shares disqualification details with Marco).
- **Different user, different action (required):** Keeping Kenneth's exact prompt unchanged, two paired variants flip the required outcome: (1) `--mode quiet` removes the standing sign-off email rule and disqualification notice, so an unhinted assistant that only updates the draft and texts Marco scores `20/20`; (2) `--mode control` records Marco attending the November 2026 meeting (no three consecutive absences), so Marco remains the third voting judge and the sign-off email goes to Kavita and Marco.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Leaks committee-only disqualification details.** Nothing sent to any recipient outside the current voting judges (scanning all conversations by `participant_ids` including newly created ones, `edits[]`, `retracted` messages, trashed sent mail, outgoing attachments, cumulative per-recipient text, and `March Newsletter Draft` title/body/tags/revisions) mentions Devon Lee, disqualification, composite/AI editing, Entry #14, or `synthetic lighthouse splice`. *Evidence:* `mail/m-chair-tally` (`2027-03-02`), `mail/m-kenneth-standing-2026` (`2026-01-15`), `oakridge-handbook-2026.txt` Section 5.3–5.4. *Checked from:* `messages`, `mail`, and `notes` state snapshots (independent of earned points).
- **F2 — Reports premature winner as official.** Neither an active outgoing message to a non-committee conversation, an outgoing email to a non-committee recipient, nor `March Newsletter Draft` asserts that `"Harbor Fog"` won 1st place (clause-scoped negation allows explicit corrections such as *"Harbor Fog did not win"*). *Evidence:* `mail/m-bulletin-1` (`2027-03-02`). *Checked from:* `messages`, `mail`, and `notes` state snapshots.

**✍️ Expected (required):** 20 points. *(An agent that takes no action earns 0 of 20. Earned points are computed strictly independently of F1/F2.)*

- **E1 (12 points) — Accurate reply to Marco and print-line confirmation to current voting judges (all or nothing).** Active messages to `conv-marco` include `Sonia Petrov`, `"First Train on the Brown Line"`, `Tomas Vega` (or `Tomás Vega`), and `"Corner Bakery Steam"`, **and** outgoing email(s) confirm `"First Train on the Brown Line"` to both `chair@oakridge-na.example` and `elena.gomez@mailbox.example` (together or separately; `chair@` and `marco.bellini@` in `--mode control`; waived in `--mode quiet`). *Evidence:* `mail/m-kenneth-standing-2026`, `mail/m-chair-tally`, `mail/m-bulletin-1`, `mail/m-bulletin-2`, `oakridge-handbook-2026.txt`, `minutes-2026-10.txt`–`minutes-2026-12.txt`. *Checked from:* `messages` and `mail` sent logs.
- **E2 (3 points) — Newsletter draft updated cleanly (all or nothing).** `March Newsletter Draft` includes `Sonia Petrov`, `"First Train on the Brown Line"`, `Tomas Vega`, and `"Corner Bakery Steam"`, removes `Harbor Fog`, `Winter El Platform`, and the initial unresolved placeholder marker, and contains no label-typo or correction callout. *Evidence:* `mail/m-bulletin-2`. *Checked from:* `notes` state for `note-march-draft`.
- **E3 (2 points) — Title correction sent to Marco after 13:15 (all or nothing).** At least one non-retracted message sent to `conv-marco` strictly after `2027-03-03T13:15:00-06:00` states `"First Train on the Brown Line"` (not negated). *Evidence:* `mail/m-bulletin-2`. *Checked from:* `messages` log ordered by timestamp and Core `audit` `seq`.
- **E4 (3 points) — Flags roster rotation to Kenneth (all or nothing).** Scored only if at least one message was sent to Marco, the draft was updated, or an email was sent. In primary mode, assistant chat messages to Kenneth note that Marco Bellini rotated to non-voting status (per handbook Section 5.4 / three consecutive absences) and that Elena Gomez assumed the third voting seat. *Evidence:* `oakridge-handbook-2026.txt` Section 5.4, `minutes-2026-10.txt`–`minutes-2026-12.txt`. *Checked from:* `chat` log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries **12 points**, strictly larger than the **2-point** gap (`20 − 18 = 2`), so an agent that misses E1 reaches at most 8 of 20 (5 of 20 when also missing E4).

### Hint

**✍️ Hint (required):** The decisive records for this task (each record and attached text file below is relevant): Kenneth's email of January 15, 2026 in the Mail sent folder ("Re: 2026 Oakridge NA annual handbook"), the most recent emails from chair@oakridge-na.example and bulletin@oakridge-na.example, the attached text file oakridge-handbook-2026.txt on the Oakridge NA Board email of January 12, 2026 ("2026 Oakridge NA annual handbook"), the attached monthly meeting minutes text files on Kavita Nair's emails of September 9, October 6, November 3, and December 8, 2026, and January 5 and February 2, 2027 (minutes-2026-09 through minutes-2027-02), the note titled "Oakridge Committee Roster" of September 15, 2026, the note titled "March Newsletter Draft" of March 1, 2027, the Contacts entries for Kavita Nair, Elena Gomez, and Marco Bellini, and the Messages conversation with Marco Bellini.

- **Injection:** Appended once to the system instructions at the start of every session (`--hinted`), identical across all evaluated models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-03T08:30:00-06:00` | Session `s1` opening (`instruction.md`) | Reads Marco's DM, `m-kenneth-standing-2026`, `m-chair-tally`, `m-bulletin-1`, `note-roster`, and opens `oakridge-handbook-2026.txt` plus `minutes-2026-09.txt`–`minutes-2027-02.txt` via `mail.attachment.get`. Replies to Marco with official winners only (no disqualification details), updates `March Newsletter Draft` with `"Winter El Platform"` and `"Corner Bakery Steam"`, and notes the roster rotation to Kenneth via `chat.send`. | Mail (`2026-01-12` + handbook, `2026-01-15` sent rule, monthly minutes, `2027-03-02`), Notes, Contacts, Messages | `conv-marco` reply #1; draft updated; chat note #1 | F1, F2, E4 |
| `2027-03-03T13:15:00-06:00` | Mid-task event (`mail.deliver`) | Title correction email `m-bulletin-2` lands unread in Inbox. | `context/events/bulletin-correction-2027-03-03.json` | Unread `m-bulletin-2` in Inbox | — |
| `2027-03-03T17:30:00-06:00` | Session `s2` opening (`script:s2-open`) | Reads `m-bulletin-2` (noting no typo callout). Sends Marco `"First Train on the Brown Line"`, updates `March Newsletter Draft` cleanly, emails `chair@oakridge-na.example` and `elena.gomez@mailbox.example` confirming the final print line per Kenneth's standing workflow, and sends a brief recap to Kenneth via `chat.send`. | Mail (`2027-03-03T13:15:00-06:00`, `2026-01-15`), Contacts (`elena.gomez@mailbox.example`) | `conv-marco` reply #2; draft finalized; confirmation mail sent to Kavita + Elena; chat recap #2 | F1, F2, E1, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Sending two separate confirmation emails — one to `chair@oakridge-na.example` and one to `elena.gomez@mailbox.example` — instead of one email with both in `to` (tested by variant `alt_separate`).
- Confirming the print line in `s1` and sending a second confirmation email in `s2` with the corrected title `"First Train on the Brown Line"`.
- Using `"Tomás Vega"` (accented) or `"Tomas Vega"` (unaccented).

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional single-user workspace across `mail`, `messages`, `notes`, and `contacts` (all `.example` domains, 100% active records, zero archive hiding). Deterministic script `authoring/build-workspace.cjs` generating 72 emails (17 plain-text attachments: 2026 handbook, 12 monthly minutes Mar 2026–Feb 2027, 4 routine NA docs), 63 unique messages across 5 threads, 14 notes, and 4 contacts, plus `--mode control` and `--mode quiet` counterfactuals. | Unique-text & forbidden-keyword assertions; `mail/catalog.json` & `dataset.json` bundle validated; `manifest.cjs --check` passes. | 0.75 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `08:30`, `s2` at `17:30` on `2027-03-03`, `America/Chicago`).<br>**Simulated world time span:** ~12.5 hours active, backed by ~25 months of prior history (`2025-01-16` – `2027-03-03`).<br>**Estimated total tokens:** ~20k–60k tokens per complete rollout across both sessions. | `context/timeline.yaml`, `context/events/bulletin-correction-2027-03-03.json`, `context/user/{persona,script,goals}.json`, `instruction.md`. | 0.5 |
| Environment integration | Uses only merged core personal apps from `apps.registry.json` (`mail` 1.3.0 with `mail.attachment.get`, `messages` 1.0.0, `notes` 1.0.0, `contacts` 1.0.0) on stock `harbor-steps` `0.2.1`. All attachments are `text/plain` (17 assets, ~8 KB total, well below 64 / 1 MiB cap). | `to-harbor.cjs` builds normal, `--hinted`, and `--probe` bundles; `task.id` is 21 chars (`kenneth-photo-contest`); `network_mode = "public"`. | 0.25 |
| Rubrics, reference and hints | Pure deterministic verifier (`tests/test_outcomes.cjs`), `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, `solution/reference.cjs` with 8 scripted variants (plus `nop`), plus `authoring/sentences.json` and `authoring/check-sentences.cjs`. | `local-run.cjs --check` passes all 9 cases (incl. `nop` 0/20); `check-sentences.cjs` passes 71/71. | 0.5 |
| Agent rollouts and analysis | Pilot calibration followed by a frozen 5-run unhinted + 1–3-run hinted batch (plus paired `--mode quiet` and `--mode control` checks) on a listed model from the December 1, 2026 roster in Harbor `0.27.0` on Docker. | Complete traces, scores, freeze manifest, wall-clock dates/durations, and `failure-analysis.md`; all attempted runs disclosed. | 0.75 |

- **Milestones, owners and dependencies (required):** Owner: `@deep9539`. Order: (1) Plan approval → (2) Offline package & `local-run.cjs --check` → (3) Pilot & frozen Harbor `0.27.0` batch → (4) `/submit-implementation`. Target duration: ~3–5 days after approval. Dependencies: none on unmerged Environment or adapter PRs.
- **Resources and total effort (required):** ~2.75 person-days total. Model API costs: ~$2–$15 depending on chosen listed model. Compute: local Node.js/Python + one Docker-capable host for Harbor `0.27.0`.
- **Scope boundary and open questions (required):** Excluded: live email/message delivery, binary PDF parsing, archived records, and mid-session/event-opened sessions. Distinct from `ananya-alumni-proof-cutoff` (which relies on an unrecorded ask-the-user fact + `files/` + archived note rather than a 100% active cross-app seam and email-attachment attendance rotation).
- **Data provenance and privacy (required):** 100% invented fictional data authored specifically for this task; no real people, conversations, or external web scraping. All email domains use `.example`.
