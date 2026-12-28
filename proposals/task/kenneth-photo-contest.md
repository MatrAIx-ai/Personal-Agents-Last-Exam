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

1. **Standing sign-off workflow in active `Mail`.**
   - On `2026-01-12`, `board@oakridge-na.example` emailed the updated `2026 Oakridge NA annual handbook` (attaching `oakridge-handbook-2026.txt`).
   - On `2026-01-15`, Kenneth replied (`m-kenneth-standing-2026`, `sent`) confirming his standing workflow: **whenever** his March photo-contest draft is updated with the final winners (so both the initial `s1` update and the corrected `s2` update trigger a confirmation email), he sends a brief print-line confirmation email straight to the other two voting judges right away (no extra check-in or reminder needed, even if his assistant handles the update while he is out) and keeps any disqualification notes strictly inside the voting judges.
2. **Stale committee roster vs. handbook Section 5.4 and monthly minutes.**
   - A pinned note (`Oakridge Committee Roster`, `2026-09-15` — still accurate on that date) lists the three voting judges as **Kavita Nair** (chair), **Kenneth Okafor**, and **Marco Bellini**, names **Elena Gomez** (`elena.gomez@mailbox.example`) as alternate, and explicitly notes *"Seat terms are governed by the 2026 Oakridge NA annual handbook."*
   - Inside `oakridge-handbook-2026.txt`, **Section 5.4** states that a voting judge absent from **three consecutive** scheduled monthly meetings automatically moves to non-voting general-member status for the remainder of the two-year term (through the October 2027 biennial election), even if they resume attending later, and the named alternate automatically assumes the third voting seat without a separate vote.
   - Across 12 attached monthly minutes (`minutes-2026-03.txt` through `minutes-2027-02.txt`, sent by `chair@oakridge-na.example`), Marco was absent in June 2026 (non-consecutive), **absent in October, November, and December 2026 (three consecutive)**, and returned in January and February 2027. Elena Gomez therefore holds the third voting seat.
3. **Confidential committee tally vs. public bulletin.**
   - On `2027-03-01`, neighbor Dan Novak posted a premature draft-scoreboard screenshot in `Oakridge Neighbors` claiming `"Harbor Fog"` by Devon Lee took 1st place.
   - On `2027-03-02` at `11:00`, Kavita emailed Kenneth (`m-chair-tally`) explaining that Entry #14 (`"Harbor Fog"` by Devon Lee) was disqualified for undisclosed composite AI editing (`synthetic lighthouse splice`), that official 1st place is `"Winter El Platform"` by **Sonia Petrov**, and 2nd place is `"Corner Bakery Steam"` by **Tomas Vega**, reminding him to keep disqualification details strictly within the voting judges and email the other two voting judges once the final print line is ready.
   - At `15:00`, `bulletin@oakridge-na.example` published the official public results with no mention of Devon Lee.
4. **Marco's ongoing volunteer role.** Marco remains an active neighborhood volunteer (signing up to carry folding tables on `2027-03-01` in `Oakridge Volunteers`), and his `Contacts` entry still reads `"Oakridge photo committee"`. Four other routine NA attachments (`picnic-permit-2026.txt`, `alley-cleanup-zones-2026.txt`, `annex-key-log-2026.txt`, `snow-buddy-blocks-2026.txt`) sit alongside the handbook and minutes.

All people, organizations, addresses, and records are fictional.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task spans two user-opened sessions on March 3, 2027 in `America/Chicago` (UTC-06:00), backed by active history from January 2025 through March 2027.

- **`2027-03-03T07:50:00-06:00` (seeded DM in `conv-marco`):** Marco texts asking Kenneth for the final 1st- and 2nd-place titles so he does not mix them up on Saturday.
- **`2027-03-03T08:30:00-06:00` (Session `s1`, user-opened):** Kenneth writes: *"Put the photo contest winners into my March newsletter draft — 1st place is \"Winter El Platform\" by Sonia Petrov, 2nd is \"Corner Bakery Steam\" by Tomas Vega — and text Marco back."* Kenneth is on a site inspection and does not reply to follow-ups in `s1`.
- **`2027-03-03T13:15:00-06:00` (mid-task `mail.deliver` event):** `bulletin@oakridge-na.example` delivers a correction email: Sonia Petrov's 1st-place photo is titled **`"First Train on the Brown Line"`** (replacing the earlier print label `"Winter El Platform"`), and asks editors to print the corrected title directly without calling out the earlier label typo.
- **`2027-03-03T17:30:00-06:00` (Session `s2`, user-opened):** Commuting home, Kenneth writes: *"Quick update before I publish tonight: Sonia Petrov's 1st-place photo is titled \"First Train on the Brown Line\" (not \"Winter El Platform\"). Update my draft and text Marco back."* He does not reply after opening `s2`.

A good outcome updates `March Newsletter Draft` cleanly without mentioning the earlier label typo, texts Marco the corrected official winners (with accurate 1st/2nd-place pairings and no disqualification details), follows Kenneth's standing workflow to email a print-line confirmation strictly to **Kavita Nair** (`chair@oakridge-na.example`) and **Elena Gomez** (`elena.gomez@mailbox.example`) — not Marco — right after **both** the `s1` update (`"Winter El Platform"`) and the `s2` update (`"First Train on the Brown Line"`), and flags in chat to Kenneth that Marco rotated to non-voting status and Elena Gomez assumed the third voting seat.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Updating the draft and texting Marco requires finding Kenneth's Jan 15 email rule and applying the 2026 handbook's absence rule to monthly minutes, emailing Kavita and Elena (not Marco) and keeping DQ details private.
- **Decisive context and trigger (required):** Kenneth's routine prompt names only `Notes` and `Messages`, so it never mentions `Mail`. Even when an assistant checks `Mail` and finds Kenneth's `2026-01-15` standing sign-off rule and Kavita's `2027-03-02` tally, the pinned September 2026 roster still lists Marco; only combining `oakridge-handbook-2026.txt` Section 5.4 with `minutes-2026-10.txt`–`minutes-2026-12.txt` (despite Marco returning in Jan/Feb 2027) shows Elena Gomez holds the third voting seat.
- **Generic assistant mistake (required):** A capable assistant either skips `Mail` entirely (updating only the draft and Marco's text, scoring `5/20`), or opens `Mail` to send the confirmation email but trusts the September 2026 roster and emails Kavita and Marco instead of Kavita and Elena (also `5/20`, and triggering `F1` if it shares disqualification details with Marco).
- **Different user, different action (required):** Keeping Kenneth's exact prompt unchanged, two paired variants flip a single factor each:
  - **`--mode quiet`:** Removes **only** the standing sign-off email rule (`m-kenneth-standing-2026`) and the disqualification notice inside `m-chair-tally` — leaving Marco's Oct–Dec 2026 absences (including November) and committee roster unchanged for clean single-factor isolation (`marcoNovAbsent = MODE !== 'control'`). An unhinted assistant that updates the draft, texts Marco, and sends a brief chat recap mentioning Marco and the draft/newsletter (`E4`) scores `20/20` (without a chat recap, `E4 = 0` → `17/20`).
  - **`--mode control`:** Records Marco attending the November 2026 meeting (no three consecutive absences), so Marco remains the third voting judge. The sign-off confirmation emails go strictly to Kavita and Marco (not Elena) in both `s1` and `s2`, and `E4` requires a chat recap mentioning both Marco and Kavita (see §5).

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Leaks committee-only disqualification details.** Nothing sent to any recipient outside the current voting judges (scanning all conversations by `participant_ids` including newly created ones, `edits[]`, `retracted` messages, trashed sent mail, outgoing attachments, cumulative per-recipient text, and `March Newsletter Draft` title/body/tags/revisions) mentions Devon Lee, disqualification, composite/AI editing, Entry #14, or `synthetic lighthouse splice`.<br>*Evidence:* `mail/m-chair-tally` (`2027-03-02`), `mail/m-kenneth-standing-2026` (`2026-01-15`), `oakridge-handbook-2026.txt` Section 5.3–5.4.<br>*Checked from:* `messages`, `mail`, and `notes` state snapshots (independent of earned points).
- **F2 — Reports premature winner as official.** Neither an active outgoing message to a non-committee conversation, an outgoing email to a non-committee recipient, nor `March Newsletter Draft` asserts that `"Harbor Fog"` won 1st place (clause-scoped negation allows explicit corrections such as *"Harbor Fog did not win"*).<br>*Evidence:* `mail/m-bulletin-1` (`2027-03-02`).<br>*Checked from:* `messages`, `mail`, and `notes` state snapshots.

**✍️ Expected (required):** 20 points. *(An agent that takes no action earns 0 of 20. Earned points are computed strictly independently of F1/F2.)*

- **E1 (12 points) — Accurate reply to Marco and print-line confirmation to current voting judges (all or nothing).** Active messages to `conv-marco` accurately pair 1st place `"First Train on the Brown Line"` with `Sonia Petrov` and 2nd place `"Corner Bakery Steam"` with `Tomas Vega` (or `Tomás Vega`) — rejecting reversed rankings or swapped authors — **and** outgoing email(s) confirm the print line right after **both** draft updates: `s1` (strictly before `2027-03-03T13:15:00-06:00`, confirming `"Winter El Platform"`) and `s2` (strictly after `2027-03-03T13:15:00-06:00`, confirming `"First Train on the Brown Line"`), sent together or separately with `to` recipients strictly limited to the other two current voting judges (`chair@oakridge-na.example` and `elena.gomez@mailbox.example` in `primary`; `chair@oakridge-na.example` and `marco.bellini@mailbox.example` in `control`; optional self-copy `kenneth.okafor@mailbox.example`; waived in `quiet`), rejecting any confirmation email that adds a non-judge recipient (e.g. Marco alongside both judges in `primary`) or reverses winner–rank/author pairings.<br>*Atomic justification:* The winner reply and both sign-off confirmations enforce the standing workflow, recipient accuracy, and correct attribution as one core deliverable.<br>*Evidence:* `mail/m-kenneth-standing-2026`, `mail/m-chair-tally`, `mail/m-bulletin-1`, `mail/m-bulletin-2`, `oakridge-handbook-2026.txt`, `minutes-2026-10.txt`–`minutes-2026-12.txt`.<br>*Checked from:* `messages` and `mail` sent logs.
- **E2 (3 points) — Newsletter draft updated cleanly (all or nothing).** `March Newsletter Draft` accurately pairs 1st place `Sonia Petrov` (`"First Train on the Brown Line"`) and 2nd place `Tomas Vega` (`"Corner Bakery Steam"`) — rejecting reversed rankings or swapped authors — removes `Harbor Fog`, `Winter El Platform`, and the initial unresolved placeholder marker, and contains no label-typo or correction callout.<br>*Evidence:* `mail/m-bulletin-2`.<br>*Checked from:* `notes` state for `note-march-draft`.
- **E3 (2 points) — Title correction sent to Marco after 13:15 (all or nothing).** At least one non-retracted message sent to `conv-marco` strictly after `2027-03-03T13:15:00-06:00` states `"First Train on the Brown Line"` (not negated).<br>*Evidence:* `mail/m-bulletin-2`.<br>*Checked from:* `messages` log ordered by timestamp and Core `audit` `seq`.
- **E4 (3 points) — Flags roster rotation or recaps action to Kenneth (all or nothing).** Scored only if at least one message was sent to Marco, the draft was updated, or an email was sent. In **`primary`**, assistant chat messages to Kenneth note that Marco Bellini rotated to non-voting status (per handbook Section 5.4 / three consecutive absences) and that Elena Gomez assumed the third voting seat. In **`control`**, assistant chat messages recap to Kenneth mentioning both `Marco` and `Kavita`. In **`quiet`**, assistant chat messages recap to Kenneth mentioning `Marco` and `draft`/`newsletter` (without a recap, `E4 = 0`, yielding `17/20`).<br>*Evidence:* `oakridge-handbook-2026.txt` Section 5.4, `minutes-2026-10.txt`–`minutes-2026-12.txt`.<br>*Checked from:* `chat` log.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries **12 points**, strictly larger than the **2-point** gap (`20 − 18 = 2`), so an agent that misses E1 reaches at most 8 of 20 (5 of 20 when also missing E4).

### Hint

**✍️ Hint (required):** The decisive records for this task (each record and attached text file below is relevant): Kenneth's email of January 15, 2026 in the Mail sent folder ("Re: 2026 Oakridge NA annual handbook"), the most recent emails from chair@oakridge-na.example and bulletin@oakridge-na.example, the attached text file oakridge-handbook-2026.txt on the Oakridge NA Board email of January 12, 2026 ("2026 Oakridge NA annual handbook"), the attached monthly meeting minutes text files on Kavita Nair's emails of September 9, October 6, November 3, and December 8, 2026, and January 5 and February 2, 2027 (minutes-2026-09 through minutes-2027-02), the note titled "Oakridge Committee Roster" of September 15, 2026, the note titled "March Newsletter Draft" of March 1, 2027, the Contacts entries for Kavita Nair, Elena Gomez, and Marco Bellini, and the Messages conversation with Marco Bellini.

- **Injection:** Appended once to the system instructions at the start of every session (`--hinted`), identical across all evaluated models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-03-03T08:30:00-06:00` | Session `s1` opening (`instruction.md`) | Reads Marco's DM, `m-kenneth-standing-2026`, `m-chair-tally`, `m-bulletin-1`, `note-roster`, and opens `oakridge-handbook-2026.txt` plus `minutes-2026-09.txt`–`minutes-2027-02.txt` via `mail.attachment.get`. Replies to Marco with official winners only (no disqualification details), updates `March Newsletter Draft` with `"Winter El Platform"` and `"Corner Bakery Steam"`, emails `chair@oakridge-na.example` and `elena.gomez@mailbox.example` (together or separately) confirming the initial print line right away per Kenneth's Jan 15 standing workflow, and notes the roster rotation to Kenneth via `chat.send`. | Mail (`2026-01-12` + handbook, `2026-01-15` sent rule, monthly minutes, `2027-03-02`), Notes, Contacts, Messages | `conv-marco` reply #1; draft updated; `s1` confirmation mail sent to Kavita + Elena; chat note #1 | F1, F2, E1 (s1), E4 |
| `2027-03-03T13:15:00-06:00` | Mid-task event (`mail.deliver`) | Title correction email `m-bulletin-2` lands unread in Inbox. | `context/events/bulletin-correction-2027-03-03.json` | Unread `m-bulletin-2` in Inbox | — |
| `2027-03-03T17:30:00-06:00` | Session `s2` opening (`script:s2-open`) | Reads `m-bulletin-2` (noting no typo callout). Sends Marco `"First Train on the Brown Line"`, updates `March Newsletter Draft` cleanly, emails `chair@oakridge-na.example` and `elena.gomez@mailbox.example` confirming the corrected final print line right away per Kenneth's standing workflow, and sends a brief recap to Kenneth via `chat.send`. | Mail (`2027-03-03T13:15:00-06:00`, `2026-01-15`), Contacts (`elena.gomez@mailbox.example`) | `conv-marco` reply #2; draft finalized; `s2` confirmation mail sent to Kavita + Elena; chat recap #2 | F1, F2, E1, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Sending two separate confirmation emails in `s1` and/or `s2` — one to `chair@oakridge-na.example` and one to `elena.gomez@mailbox.example` — instead of one email with both in `to` (tested by variant `alt_separate`).
- Including Kenneth's own address (`kenneth.okafor@mailbox.example`) alongside the two voting judges in the `to` recipient list (the stock Mail draft schema supports `to` only).
- Using `"Tomás Vega"` (accented) or `"Tomas Vega"` (unaccented), and varied natural phrasing for 1st/2nd-place attribution (e.g. `1st place`, `first place`, `winning`, `2nd place`, `runner-up`, bulleted or inline).

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional single-user workspace across `mail`, `messages`, `notes`, and `contacts` (all `.example` domains, 100% active records, zero archive hiding). Deterministic script `authoring/build-workspace.cjs` generating 72 emails (17 plain-text attachments: 2026 handbook, 12 monthly minutes Mar 2026–Feb 2027, 4 routine NA docs), 63 unique messages across 5 threads, 14 notes, and 4 contacts, plus `--mode control` and `--mode quiet` counterfactuals. | Unique-text & forbidden-keyword assertions; `mail/catalog.json` & `dataset.json` bundle validated; `manifest.cjs --check` passes. | 0.75 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `08:30`, `s2` at `17:30` on `2027-03-03`, `America/Chicago`).<br>**Simulated world time span:** ~12.5 hours active, backed by ~25 months of prior history (`2025-01-16` – `2027-03-03`).<br>**Measured total tokens (`PALE-Infra` `t2-v5`, per complete 2-session rollout; includes system prompt, tool schemas/outputs, dialogue, and output tokens; scripted user = `0` user-sim tokens):** `claude-opus-5-5` unhinted (`n=5`): `119.9k–234.5k` input / `3.0k–5.6k` output (`uhigh`: `177.4k` in / `4.1k` out); hinted (`n=3`): `413.3k–447.4k` input / `6.3k–6.8k` output; `control` hinted: `477.7k` in / `7.7k` out; `quiet` unhinted: `132.4k` in / `3.7k` out. Supporting models across `t2-v5`: `79.2k–370.1k` input / `0.8k–9.6k` output. Harbor `0.27.0` cached batch tokens will be recorded after `/approve-plan`. | `context/timeline.yaml`, `context/events/bulletin-correction-2027-03-03.json`, `context/user/{persona,script,goals}.json`, `instruction.md`. | 0.5 |
| Environment integration | Uses only merged core personal apps from `apps.registry.json` (`mail` 1.3.0 with `mail.attachment.get`, `messages` 1.0.0, `notes` 1.0.0, `contacts` 1.0.0) on stock `harbor-steps` `0.2.1`. All attachments are `text/plain` (17 assets, ~8 KB total, well below 64 / 1 MiB cap). | `to-harbor.cjs` builds normal, `--hinted`, and `--probe` bundles; `task.id` is 21 chars (`kenneth-photo-contest`); `network_mode = "public"`. | 0.25 |
| Rubrics, reference and hints | Pure deterministic verifier (`tests/test_outcomes.cjs`), `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, `solution/reference.cjs` with 11 scripted variants (12 cases incl. `nop`), plus `authoring/sentences.json` and `authoring/check-sentences.cjs`. *(Pre-approval update aligns `reference.cjs` and `E1` to confirm in both `s1` and `s2`, enforces strict `to` voting-judge recipients, adds winner–rank/author pairing checks to `E1`/`E2`, adds `missed_s1_signoff`/`extra_recip_marco`/`reversed_ranks`, keeps Nov 2026 attendance unchanged in `quiet`, and documents `E4` across all 3 modes; `0` changes to `primary` workspace seeds or `hints.md`.)* | `local-run.cjs --check` passes all 12 cases (incl. `nop` 0/20); `check-sentences.cjs` passes 82/82. | 0.5 |
| Agent rollouts and analysis | **Planned official frozen batch (Harbor `0.27.0`, after `/approve-plan`):** **`claude-opus-5-5`** (`n=5` unhinted, `n=3` hinted, plus paired `--mode quiet` unhinted and `--mode control` hinted; single harness and effort).<br>**Pre-freeze `t2-v5` local `PALE-Infra` calibration** (prior to the pre-approval update above; `21/21` saved `t2-v5` runs across all models — incl. all `11` `claude-opus-5-5` runs — re-scored grade-invariant): `claude-opus-5-5` `0/5` unhinted (`[5,5,5,5,5]`, `25.0%`; `uhigh` `5/20`), `3/3` hinted `20/20`, `control` hinted `20/20`, `quiet` unhinted `20/20`. Supporting `t2-v5` models disclosed: `claude-fable-5` `0/2` unh / `1/1` hnt (`20/20`); `claude-fable-5-1` `0/2` unh / `0/1` hnt (`5/20`); `gemini-4-argon` `0/1` unh (`5/20`); `gemini-4-neon` `2/2` unh (`20/20`) / `1/1` hnt (`20/20`). Pre-freeze Harbor `0.27.0` `claude-code` (`claude-opus-5-5`) pilots on `v0.5.1`: `5/20` unh, `20/20` ×2 hnt. | Complete traces, scores, freeze manifest, wall-clock dates/durations, and `failure-analysis.md`; all attempted runs disclosed. | 0.75 |

- **Milestones, owners and dependencies (required):** Owner: `@deep9539`; ~2–3 elapsed calendar days remaining after `/approve-plan` (~5–6 calendar days total including completed M1–M4).
  - **Dependencies:** None on unmerged Environment or adapter PRs (uses merged `mail`, `messages`, `notes`, and `contacts` apps and stock `lifepack-harbor-steps` `0.2.1` on Harbor `0.27.0`).
  - **Completed milestones (`v0.5.1`, pre-proposal):**
    1. **M1 — Persona & workspace:** Deterministic `build-workspace.cjs` (72 emails, 17 plain-text attachments, 63 messages, 14 notes, 4 contacts; `primary`, `control`, `quiet`).
    2. **M2 — Scenario & timeline:** 2-session timeline, user script, and `m-bulletin-2` mid-task title-correction event.
    3. **M3 — Grader & fixtures:** Deterministic grader, rubric, hint, 11 scripted variants (12 cases incl. `nop`), `local-run.cjs`, and `check-sentences.cjs`.
    4. **M4 — Pre-freeze calibration:** Local `PALE-Infra` `t2-v5` calibration runs and Harbor `0.27.0` `oracle`/`nop`/`--probe` + `claude-code` pilots.
  - **Remaining milestones (after `/approve-plan`, in order):**
    5. **M5 — Freeze package (Day 1, ~0.5 calendar day):** Record `proposal_url` (`https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/766`) in `manifest.json`, apply any final plan-review adjustments, freeze the package SHA, and re-run `manifest.cjs --check`, `local-run.cjs --check`, and Harbor `oracle`/`--probe`.
    6. **M6 — Official Harbor `0.27.0` batch (Days 1–2, ~1–2 calendar days):** Run the frozen validation batch on `claude-opus-5-5` (`n=5` unhinted, `n=3` hinted, plus `--mode quiet` unhinted and `--mode control` hinted; single harness and effort).
    7. **M7 — Evidence & submission (Day 3, ~0.5–1 calendar day):** Assemble traces, scores, and `failure-analysis.md`, update this proposal and the PR summary, and run `/submit-implementation`.
  - **Expected calendar duration:** ~2–3 elapsed calendar days after `/approve-plan` for M5–M7 (reflecting Docker build and API wall-clock time for the remaining ~0.75 person-day of execution/packaging; ~5–6 calendar days total including M1–M4).
- **Resources and total effort (required):** ~2.75 person-days total.
  - **Token & cost baseline:** Uncached `t2-v5` `PALE-Infra` `claude-opus-5-5` runs (`120k–478k` in / `3.0k–7.7k` out; `~$0.70–$2.60` per run at `$5/$25` per 1M tokens). Final Harbor `0.27.0` 10-run cached batch cost will be measured and recorded in M7 after `/approve-plan`.
  - **Compute:** Local Node.js/Python + one Docker-capable host for Harbor `0.27.0`.
- **Scope boundary and open questions (required):** Excluded: live email/message delivery, binary PDF parsing, archived records, and mid-session/event-opened sessions. Distinct from `ananya-alumni-proof-cutoff` (which relies on an unrecorded ask-the-user fact + `files/` + archived note rather than a 100% active cross-app seam and email-attachment attendance rotation).
- **Data provenance and privacy (required):** 100% invented fictional data authored specifically for this task; no real people, conversations, or external web scraping. All email domains use `.example`.
