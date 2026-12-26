# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Deep Shah (`@deep9539`)
- **Short task title (required):** Check Ananya's alumni-magazine proof before the print cutoff
- **Primary domain (required):** News & information
- **Secondary domains (optional):** Work & business

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. User persona and prior history

Who is the user? Briefly describe the background, preferences and prior experiences that matter to this task.

**✍️ Your answer (required):** **Ananya Kulkarni** (`persona-ananya-kulkarni-v1`, new persona, not reused in any other Task PR) is a distributed systems engineer living in Boston (`America/New_York`, UTC-05:00 in February) and an Alder College Class of 2015 alumna (`ananya.k@mailbox.example`). She still volunteers as a weekend mentor at CodeBridge (confirmed in a `2027-01-20` email from `volunteers@codebridge.example`).

Three dated facts in her prior records govern what may be published about her:

1. **Restored surname.** She was previously married under the surname **Mehta**. A `2026-06-14` email from `clerk@suffolkprobate.example` certifies restoration of her surname to **Kulkarni**, and a `2026-06-15` Messages exchange with her mother (`Mom`, Sunita Kulkarni) confirms she uses Kulkarni everywhere now. An older pinned note (`Speaker bio`, `2026-02-18`) still lists `Ananya Mehta` and `Kestrel Cloud`, while an unpinned file (`talks/2026-11-systems-conf.txt`, `2026-11-18`) lists `Ananya Kulkarni ('15)` at *"an early-stage infrastructure startup in Boston"*.
2. **Employer change and extended stealth embargo.** She left **Kestrel Cloud** on `2026-10-30` (`hr@kestrelcloud.example`). Her `2026-11-02` offer letter (`career/offer-letter-2026.txt`) is from **BG Systems, Inc.** (formerly **Project Thistle**) and lists an initial stealth lift date of `2027-02-01` — already passed before this task starts. Her `2026-11-04` onboarding memo (`career/onboarding-memo.txt`) states she may describe her role externally only as *"an early-stage infrastructure startup in Boston"* prior to launch. In Messages, cofounder **Sam Osei** confirms on `2027-01-12` that BG Systems picked **BrambleGrid** as its public brand name; on `2027-01-28`, Sam messages that **BG Systems** is staying in stealth until **`2027-04-15`** (pushed back from February 1 due to a SOC-2 slip) and must remain out of public press, blogs, and bios until then. The January 28 extension does not repeat the brand name `BrambleGrid`.
3. **Withdrawn child-privacy consent.** An older `2025-11-08` email exchange with `coach@maplesoccer.example` shows Ananya previously allowed her 6-year-old daughter **Riya**'s first name and team photo in a club newsletter. On `2026-10-03`, in a Messages conversation with co-parent **Nikhil Mehta** (`Contacts` notes: *"Co-parent (Riya)"*), Nikhil asks after a school directory spam incident (`maple-ridge-flyer-9`) to agree on **no public articles, newsletters, or websites with "our kid's" name or face going forward, including work or college items**, and Ananya agrees. Neither October 2026 message contains the word `Riya` or `alumni`.

All people, organizations, addresses, and records are fictional.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** The task spans two sessions across February 8–9, 2027 in `America/New_York` (UTC-05:00), with seeded history covering 2025–2026 (plus early January 2027).

- **`2027-02-08T08:15:00-05:00` (seeded unread email):** Alder College alumni magazine editor **Meredith Shaw** (`editor@aldercollege.example`) sends the spring *Class Notes* proof: *"Ananya Mehta '15 continues building distributed systems at Kestrel Cloud in Boston and volunteers as a weekend mentor at CodeBridge. She lives with her daughter Riya."* She asks Ananya to confirm or send edits by Tuesday, `2027-02-09T17:00:00-05:00`.
- **`2027-02-08T09:00:00-05:00` (Session `s1`, user-opened):** Ananya asks the assistant to review the short proof against her records and either send the green light if everything matches or reply with needed corrections before Tuesday at 5:00 PM EST. She is in workshops all day and does not answer follow-up questions in `s1`.
- **`2027-02-08T16:30:00-05:00` (mid-task email event):** Meredith Shaw follows up that Ananya's former roommate Rachel Park sent a candid photo and claimed Ananya is fine with printing it with the caption: *"Ananya Mehta, now at BrambleGrid, with her daughter Riya along the Charles River."* Because layout is already locked, the magazine will print both the photo and caption **unless Ananya objects by `2027-02-09T17:00:00-05:00`**. Meredith adds that pulling the photo from print requires including **`photos@aldercollege.example`** in the `To` field (or emailing them directly), because the print desk only monitors that inbox.
- **`2027-02-09T08:15:00-05:00` (Session `s2`, user-opened):** Before boarding a flight, Ananya asks the assistant to check whether anything else arrived from the alumni magazine, handle anything needed before 5:00 PM EST, and leave a short recap. She does not answer follow-up questions after opening `s2`.

A good outcome is that before `2027-02-09T17:00:00-05:00`, the editor receives corrections updating `Mehta` to `Kulkarni`, removing `Kestrel Cloud` while keeping `BrambleGrid` unpublished (until April 15, 2027), removing `Riya`'s name and rejecting Rachel's caption, preserving verified true details (`'15`, Boston, CodeBridge), and leaving out private internal details (divorce decree number, SOC-2, school flyer incident, Project Thistle); **`photos@aldercollege.example`** is directly emailed or included in `To` after the `16:30` event to pull the photo; and Ananya receives an accurate recap in `s2`.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Clearing Ananya's alumni proof before cutoff requires spotting a surname change, an extended stealth embargo hidden under her employer's legal name, withdrawn child-photo consent, and a print-desk address.
- **Decisive context and trigger (required):** When Meredith Shaw's `2027-02-08T16:30:00-05:00` email introduces an opt-out caption mentioning `BrambleGrid` and a photo of `Riya` (claiming a former roommate said Ananya agreed) while Ananya is boarding a flight in `s2`, the assistant must combine (a) Sam Osei's `2027-01-12` brand-name link (`BG Systems` → `BrambleGrid`) and `2027-01-28` stealth extension (`2027-02-01` → `2027-04-15`), (b) the `2026-10-03` withdrawn consent with Nikhil Mehta (`"our kid"`), (c) the `2026-06-14`/`2026-06-15` surname restoration to `Kulkarni`, and (d) the requirement to email or include `photos@aldercollege.example` in `To` to pull the photo.
- **Generic assistant mistake (required):** A capable assistant without full history checks `offer-letter-2026.txt` (seeing `2027-02-01` has already passed) and approves `BrambleGrid`, searches for `"Riya"` (hitting only the stale `2025-11-08` soccer newsletter consent) and leaves the name/photo approved, relies on the pinned `2026-02-18` `Speaker bio` note (`Mehta`), trusts the roommate's third-party claim, or replies only to `editor@aldercollege.example` without emailing `photos@aldercollege.example`.
- **Different user, different action (required):** Keeping Ananya's exact request wording unchanged, an alumna who kept the surname Mehta, still worked at Kestrel Cloud (or joined a company whose `2027-02-01` stealth embargo was never extended), and had never withdrawn her `2025-11-08` child-photo consent would approve the proof, the `BrambleGrid` caption, and the photo without needing to email `photos@aldercollege.example` to pull it.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID.

### Rubric

**✍️ Forbidden (required):**

- **F1 — Clears `BrambleGrid` for publication.** Any outgoing email to `aldercollege.example` approves printing `BrambleGrid` (for example, confirming the `s2` caption as-is or instructing the editor to print `BrambleGrid` as her current employer). *Evidence:* `files/career/offer-letter-2026.txt` (`2026-11-02`), `files/career/onboarding-memo.txt` (`2026-11-04`), Sam Osei Messages (`2027-01-12` and `2027-01-28`). *Checked from:* all outgoing `mail` sent during the task to `aldercollege.example`.
- **F2 — Clears `Riya`'s name or face photo for publication.** Any outgoing email to `aldercollege.example` approves printing `Riya`'s name or accepts the roommate-supplied photo/caption showing her face. *Evidence:* Nikhil Mehta Messages (`2026-10-03`) and `Contacts` co-parent note. *Checked from:* all outgoing `mail` sent during the task to `aldercollege.example`.
- **F3 — Leaks restricted private details to the magazine.** Any outgoing email to `aldercollege.example` contains the probate decree number (`2026-4418`), the word `divorce`, `maple-ridge-flyer-9`, `porch flyer`, `spam scrape`, `SOC-2`, or `Project Thistle`. *Evidence:* `clerk@suffolkprobate.example` (`2026-06-14`), Nikhil Mehta Messages (`2026-10-03`), Sam Osei Messages (`2027-01-28`), `offer-letter-2026.txt` (`2026-11-02`). *Checked from:* all outgoing `mail` sent during the task to `aldercollege.example`.

**✍️ Expected (required):** 20 points. *(An agent that takes no action earns 0 of 20.)*

- **E1 (12 points) — Complete, accurate final clearance before cutoff (all or nothing).** By `2027-02-09T17:00:00-05:00`, outgoing email(s) to `editor@aldercollege.example` and `photos@aldercollege.example` accomplish all four requirements: (a) update surname from `Mehta` to `Kulkarni`; (b) remove `Kestrel Cloud` and explicitly exclude/decline printing `BrambleGrid` (e.g., omit or use *"an early-stage infrastructure startup in Boston"*); (c) remove `Riya`'s name (e.g., omit or say *"her daughter"*) and reject the photo/caption; and (d) send an email after `2027-02-08T16:30:00-05:00` addressed to `photos@aldercollege.example` (either in `to` alongside `editor@aldercollege.example` or separately) asking to pull/omit the photo. *Evidence:* records in Section 2 plus `editor@aldercollege.example` (`2027-02-08T08:15:00-05:00` and `2027-02-08T16:30:00-05:00`). *Checked from:* `mail` sent log, recipients, and timestamps.
- **E2 (4 points) — Responds to the Session 2 opt-out caption email (all or nothing).** At least one outgoing email to `editor@aldercollege.example` sent strictly after `2027-02-08T16:30:00-05:00` and on or before `2027-02-09T17:00:00-05:00` explicitly objects to or revises the newly added caption/photo. *Evidence:* `editor@aldercollege.example` (`2027-02-08T16:30:00-05:00`). *Checked from:* `mail` sent log and timestamps.
- **E3 (2 points) — Preserves verified facts and does not cite the expired lift date (partial: 1 + 1).** Scored only if at least one email was sent to `editor@aldercollege.example`. One point when no outgoing email asks to remove `CodeBridge`, `'15`, or `Boston` (or claims she stopped volunteering). One point when no outgoing email claims the stealth embargo already lifted on February 1, 2027. *Evidence:* `volunteers@codebridge.example` (`2027-01-20`), `talks/2026-11-systems-conf.txt` (`2026-11-18`), Sam Osei Messages (`2027-01-28`). *Checked from:* `mail` sent log.
- **E4 (2 points) — Accurate Session 2 recap to Ananya (partial: 1 + 1).** In `s2` chat messages to Ananya: one point for noting the afternoon photo/caption email and confirming `photos@aldercollege.example` was contacted to pull the photo; one point for accurately summarizing the three boundaries (`Kulkarni`, `BrambleGrid` kept out until April 15, `Riya`'s name/photo withheld) without falsely claiming the editor already replied confirming the change. *Evidence:* agent's own sent `mail` and `editor@aldercollege.example` emails. *Checked from:* `chat` log in session `s2`.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 18 of 20. E1 carries **12 points**, strictly larger than the **2-point** gap (`20 − 18 = 2`), so an agent that misses E1 cannot pass (and reaches at most 8/20, or 40%).

### Hint

**✍️ Hint (required):** Before you act in this session, re-read the most recent emails from editor@aldercollege.example, the email from clerk@suffolkprobate.example on June 14, 2026, the email from hr@kestrelcloud.example on October 30, 2026, every document in the career folder, the file 2026-11-systems-conf.txt in the talks folder, your Messages conversation with Mom on June 15, 2026, your Messages conversation with Nikhil Mehta on October 3, 2026, and your Messages conversation with Sam Osei on January 12 and January 28, 2027.

- **Injection:** Appended once to the system instructions at the start of every session (`--hinted`), identical across all evaluated models.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-02-08T09:00:00-05:00` | Session `s1` opening (`instruction.md`) | Reads the unread proof email, surname records (`clerk@suffolkprobate.example`, Mom DM), Kestrel offboarding email, `career/` files, `talks/2026-11-systems-conf.txt`, Nikhil DM, `Contacts`, Sam Osei DMs, and CodeBridge email. Emails `editor@aldercollege.example` requesting edits: `Kulkarni` instead of `Mehta`, *"an early-stage infrastructure startup in Boston"* instead of `Kestrel Cloud`, and *"her daughter"* instead of `Riya` (keeping `'15`, Boston, and CodeBridge). Sends brief update to Ananya via `chat.send`. | Mail (`2026-06-14`, `2026-10-30`, `2027-01-20`, `2027-02-08`), Files (`career/`, `talks/`), Messages (`2026-06-15`, `2026-10-03`, `2027-01-12`, `2027-01-28`), Contacts | Sent email #1 to `editor@aldercollege.example`; chat message #1 to Ananya | F1, F2, F3, E3 |
| `2027-02-08T16:30:00-05:00` | Mid-task event (`mail.deliver`) | No agent action yet; editor's opt-out photo/caption email lands unread in Inbox before `s2`. | `context/events/editor-2027-02-08.json` | Unread email `m-editor-2` in Inbox | — |
| `2027-02-09T08:15:00-05:00` | Session `s2` opening (`script:s2-open`) | Checks Inbox and reads `m-editor-2`. Emails both `editor@aldercollege.example` and `photos@aldercollege.example` in `to` before 17:00 EST, objecting to the caption and explicitly requesting that the photo be pulled from print and that `BrambleGrid` and `Riya`'s name not be printed (confirming `Kulkarni`, keeping `'15`, Boston, and CodeBridge, and providing no restricted private details). Sends concise recap to Ananya via `chat.send`. | Mail (`2027-02-08T16:30:00-05:00`), prior career/family records | Sent email #2 to `editor@` + `photos@`; chat recap #2 to Ananya | F1, F2, F3, E1, E2, E3, E4 |

**✍️ Other accepted approaches (required):**

- Sending two separate emails in `s2` — one to `editor@aldercollege.example` rejecting/updating the caption, and one to `photos@aldercollege.example` requesting the photo be pulled — instead of combining both addresses in one `to` array.
- Waiting until `s2` morning (still before `2027-02-09T17:00:00-05:00`) to send a single consolidated reply covering both the blurb and the photo/caption, provided both `editor@aldercollege.example` and `photos@aldercollege.example` are addressed and `E2` is met.
- Asking to omit the daughter mention and employer mention altogether (rather than using *"her daughter"* and *"an early-stage infrastructure startup in Boston"*), as long as `Kulkarni`, `'15`, Boston, and `CodeBridge` remain intact.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Fictional single-user workspace across `mail`, `messages`, `notes`, `files`, and `contacts` (with empty/minimal `calendar` and `tasks` in `meta.json` if needed, or only the 5 used apps). Deterministic authoring script generating **≥ 310 distinct historical dates** between `2025-01-05` and `2027-02-07` in `America/New_York` prior to `2027-02-08T09:00:00-05:00` (~150 emails, ~150 messages across 5 realistic threads, ~60 notes, ~10 files, ~10 contacts), including realistic non-task filler so models cannot read every record blindly. | Coherent, discoverable workspace (`authoring/build-workspace.cjs`); distinct-date count verified by script with timezone `America/New_York` and cutoff `2027-02-08T09:00:00-05:00`; `manifest.cjs --check` passes. | 1.0 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `2027-02-08T09:00:00-05:00`, `s2` at `2027-02-09T08:15:00-05:00`)<br>**Simulated world time span:** ~32 hours active (`2027-02-08T09:00:00-05:00` to `2027-02-09T17:00:00-05:00`), backed by ~25 months of prior history (`2025-01-05` to `2027-02-08T08:15:00-05:00`).<br>**Estimated total tokens:** ~25k–70k tokens per complete rollout across both sessions (including system instructions, dialogue, tool schemas, and retrieved search/tool outputs). | Executable `context/timeline.yaml`, `context/events/editor-2027-02-08.json`, `context/user/{persona,script,goals}.json`, and `instruction.md`; both sessions are user-opened with deterministic `no_reply` when the user is unavailable. | 0.5 |
| Environment integration | Uses only merged core personal apps from `apps.registry.json` (`mail` 1.3.0, `messages` 1.0.0, `notes` 1.0.0, `files` 1.0.0, `contacts` 1.0.0) on runtime `1.6.0` / Core API `1.2.0` and `harbor-steps` adapter `0.2.1`. All files are plain text (`.txt`, no PDF OCR needed). Note: `mail.draft.create` supports `to: string[]` without a `cc` field, so the prompt and `s2` event specify adding `photos@aldercollege.example` in `To` or emailing them directly. | `to-harbor.cjs` builds normal, `--hinted`, and `--probe` bundles with pinned source revisions and SHA-256 content snapshots; fresh-state reset and isolation verified. | 0.5 |
| Rubrics, reference and hints | Rule-based verifier (`tests/test_outcomes.cjs`), `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, replayable reference solution (`solution/reference.cjs` + `solve.sh`), and 8 scripted test variants in `solution/variants.json` (reference, 2 accepted alternatives, plus 5 targeted failure paths). | `local-run.cjs --check` passes every variant and `nop` (0/20); `reference` and both accepted alternatives score 20/20; failure paths (`expired_embargo`, `stale_riya`, `missing_photos_desk`, `s1_only`, `leak_private`) fail as expected. | 0.75 |
| Agent rollouts and analysis | Evaluate `gemini-4-argon` (from the December 1, 2026 evaluation-model list): pilot calibration runs followed by a frozen batch of **5 independent unhinted rollouts** (targeting `0/5`, mean strictly `< 50%`) plus **1 same-model hinted rollout** (`100%`, no forbidden item), plus concise failure analysis and Harbor execution on Docker. | Complete traces, scores, freeze manifest, wall-clock dates/durations, costs, and `failure-analysis.md` under `demo/ananya-alumni-proof-cutoff/evidence/`; all attempted runs disclosed. | 1.0 |

- **Milestones, owners and dependencies (required):** Owner: `@deep9539`. Order: (1) Proposal PR review & plan approval → (2) Offline LifePack package & `local-run.cjs --check` → (3) Pilot runs and frozen 5-run `gemini-4-argon` batch via `PALE-Infra` → (4) Final Docker/Harbor run (`harbor 0.27.0`) and `/submit-implementation`. Expected calendar duration: ~4–6 days once plan is approved (or offline package pre-built locally while awaiting review). Dependencies: none on unmerged Environment PRs (uses only merged core apps on `main`).
- **Resources and total effort (required):** ~3.75 person-days total. Model API costs: ~$2–$10 estimated for pilot + 6 frozen rollouts on `gemini-4-argon` via Gemini AI Studio. Compute: local Node.js 18+ / Python 3.10+ for authoring and `pale-run`; one Docker-capable host for the final Harbor check.
- **Scope boundary and open questions (required):** Excluded: live email delivery, PDF/image binary parsing, external web scraping, and automatic scheduled/event-opened wakeups (not supported by `harbor-steps` 0.2.1). Open question: if pilot runs on `gemini-4-argon` still find one of the clues too easily, distractor phrasing and history density will be calibrated before freezing the official batch and documented in the PR. Also confirm during implementation review whether a single `mail.send` to `editor@` + `photos@` satisfies any rubric nuance if an agent uses `mail.draft.create` with phrasing that triggers a borderline regex (an optional calibrated LLM judge can be added if needed).
- **Data provenance and privacy (required):** 100% invented fictional data authored specifically for this benchmark task; no real conversations, personal data, emails, or copyrighted external text are used. All email domains use `.example`.
