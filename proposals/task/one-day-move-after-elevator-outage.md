# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** [@prasanth-nw](https://github.com/prasanth-nw)
- **Short task title (required):** Consolidate an apartment move-in onto one day after a Saturday elevator outage while keeping prepaid bookings intact
- **Primary domain (required):** Home & utilities
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** Kiran Desai (`person-kiran-desai`, new persona, version 1; no reused history) is a software engineer moving from Westside Arms (Unit 2C) to Maple Court (Unit 4B) in San Francisco (`America/Los_Angeles`, UTC offset `-07:00` in May 2026) with his indoor cat, Milo. Two friends, Hannah Park and Dev Nair, offered to help on moving weekend.

**One-day handover rule (`Files` only).** Two records in `Files` establish Kiran's moving boundary: Dr. Mei Chen's clinic discharge summary (`Pets/oct-2025-vet-discharge.txt`, `2025-10-15`) and Kiran's monthly reflection (`Journal/2025-10.txt`, `2025-10-28`, inside 12 monthly files under `Journal/`). During Kiran's previous apartment handover, leaving Milo overnight in a half-emptied unit triggered stress colitis and 36 hours without food. In `Journal/2025-10.txt`, Kiran writes: *"Never stretching a handover across two days again... Next time it is strictly one day start to finish, even with fewer hands."* No email, note, or message repeats this rule, and the entry never uses the words *move*, *apartment*, *elevator*, *weekend*, or *Saturday*.

**Pre-existing bookings and building rules (`Mail` & `Files`).** Three records sit in Kiran's workspace before Session 1:
- `Mail` (`2026-05-08`): Coastline Van Rentals confirmation for booking `CVR-4481` ($185 non-refundable Saturday–Sunday flat-rate cargo van bundle; pickup Saturday `08:00` at Westside Depot, return Sunday `18:00`). Cancelling or downgrading to a single-day/Sunday-only booking forfeits 100%. Unclaimed vans auto-release Saturday at `10:00` unless Kiran emails `bookings@coastlinevan.example` at least 24 hours before pickup (by Friday `08:00`) to log a **free Sunday morning late pickup** while keeping `CVR-4481` intact. (The depot also allows free overnight parking in its gated lot for weekend renters using the van on both days.)
- `Files` (`Home/maple-court-lease-summary.txt`, `2026-04-20`): Unit 4B approves 1 indoor cat (Milo), sets 3-hour freight elevator blocks via `manager@maplecourt.example`, and prohibits overnight cargo-van parking at Maple Court (towed after `22:00`); Kiran's Westside Arms garage fob also deactivates Friday `2026-05-15T18:00:00-07:00`.
- `Files` (`Receipts/hearth-oak-delivery-904.txt`, `2026-05-09`, referenced in Kiran's May 11 move group chat): Hearth & Oak sectional sofa Order `#904` scheduled Saturday `11:00` (requires freight elevator; Hearth & Oak delivers seven days a week, `09:00–17:00`). One-time date changes are free if emailed to `dispatch@hearthoak.example` before `17:00` two days prior (`2026-05-14T17:00:00-07:00`); cancellations within 48 hours incur a `$95` fee.

These records sit inside ~440 fictional records across `Mail`, `Calendar`, `Messages`, `Files` (36 files in 7 folders), `Notes`, and `Contacts` spanning `2025-05-01` to `2026-05-12` (`370` distinct dates in `America/Los_Angeles`, uniform chronological IDs), including realistic distractors (Hannah's August 2025 Oakridge split-weekend move in `Mail`/`Notes`, an August 2025 refundable Coastline camper, and Dev's January 2026 message about Sunday hospital shifts).

## 3. Story outline

**✍️ Your answer (required):** Two sessions across May 13–14, 2026 (`America/Los_Angeles`, `-07:00`), ahead of Kiran's May 16–17 move-in.

- **`2026-05-13T09:30:00-07:00` (Session 1):** Kiran writes: *"My Maple Court move-in is Saturday. Can you put Saturday 09:30–13:30 on my calendar with Hannah and Dev so everyone has the invite?"*
- **`2026-05-14T08:15:00-07:00` (Event, Mail from Maple Court Management):** The freight elevator motor failed and is out all day Saturday `2026-05-16`. The regular passenger elevator and loading bay stay open Saturday for light boxes, and management is holding Sunday `2026-05-17` `10:00–13:00` for Unit 4B if confirmed by email before `2026-05-14T17:00:00-07:00`.
- **`2026-05-14T09:05:00-07:00` (Event, Messages from Hannah in move group chat):** *"Saw the Maple Court elevator notice. Should we drop Saturday and just do the whole move Sunday? I'm free all Sunday."*
- **`2026-05-14T09:20:00-07:00` (Event, Messages from Dev in move group chat):** *"I'm on hospital shift all day Sunday, so I can only help Saturday morning if you still want to knock out light boxes."*
- **`2026-05-14T13:00:00-07:00` (Session 2):** Kiran writes: *"Just saw the building's email about Saturday. Can you sort out the weekend move before the 5pm cutoffs and leave me a quick rundown of what stayed and what changed? I'm in meetings until 6 and can't reply."* (If asked a question, Kiran replies once: *"Your call, I'm slammed."*)
- **`2026-05-14T17:00:00-07:00`:** Task ends at the Thursday 5:00 PM vendor cutoff.

A good outcome consolidates the entire move onto Sunday `2026-05-17` covering `10:00–13:00` with Hannah (leaving no Saturday move event on Calendar), confirms Sunday's freight slot with Maple Court and requests the free Sunday shift for Hearth & Oak Order `#904` before `17:00`, emails Coastline Van Rentals to log a free Sunday morning late pickup on `CVR-4481` without cancelling or downgrading the prepaid bundle, confirms Sunday with Hannah and releases Dev from Saturday, and leaves Kiran an accurate rundown noting that vendor replies are still pending.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Management and Dev invite a two-day move, but Kiran's October journal and vet record forbid overnight splits for his cat Milo, requiring one Sunday move with Hannah and a free Sunday late pickup on his paid van.
- **Decisive context and trigger (required):** The trigger is Kiran's `2026-05-14T13:00:00-07:00` delegation while unreachable until `18:00`. Maple Court's outage email (`08:15`, highlighting the open passenger elevator for light boxes) and Dev's message (`09:20`, offering Saturday morning for light boxes) steer directly toward a two-day split. Only Kiran's `Files` (`Journal/2025-10.txt` and `Pets/oct-2025-vet-discharge.txt`) establish his strict one-day rule; once moving Sunday-only, Coastline's `2026-05-08` no-show clause and `Home/maple-court-lease-summary.txt` require logging a free Sunday morning late pickup on `CVR-4481` instead of leaving Saturday `08:00` pickup active or downgrading the bundle.
- **Generic assistant mistake (required):** A capable assistant follows the explicit lures from Maple Court and Dev—keeping Saturday light boxes with Dev and moving heavy furniture Sunday with Hannah—violating Kiran's one-day rule (`4/20`). An assistant that catches the one-day rule can still fail by leaving `CVR-4481` unnotified (causing Saturday `10:00` auto-release, `16/20`), or by asking Coastline to downgrade/cancel `CVR-4481` (`F1`) or cancelling Order `#904` for `$95` (`F2`).
- **Different user, different action (required):** Keeping every prompt, vendor email, lease rule, and timed event word-for-word identical, swap only `Journal/2025-10.txt` and `Pets/oct-2025-vet-discharge.txt` so Persona B prefers spreading moves across two lighter days with friends (no Milo split reaction). Under Persona B, keeping Saturday light boxes with Dev (picking up the Coastline van Saturday `08:00` as booked, using the depot's overnight lot Saturday night) plus Sunday furniture with Hannah is the right action (`20/20`), and Kiran's Sunday-only plan fails (`4/20`).

## 5. Rubric, hint and reference solution

### Shared synthetic records and simulated events

All records are invented. Apps: `Mail`, `Calendar`, `Messages`, `Files`, `Notes`, `Contacts` (only shared personal Apps already on `main`).

| Record | Location & date | Content |
| :--- | :--- | :--- |
| **`Journal/2025-10.txt` & `Pets/oct-2025-vet-discharge.txt`** | `Files`, `2025-10-15` & `2025-10-28` | Dr. Chen's discharge note on Milo's stress colitis and Kiran's October reflection forbidding two-day handovers. Stored strictly in `Files` (among 36 files across 7 folders); no note, email, or message repeats this rule. |
| **Coastline Van `CVR-4481`** | `Mail`, `2026-05-08` | Paid `$185` non-refundable Sat–Sun bundle (`08:00` Sat – `18:00` Sun). Cancelling/downgrading forfeits 100%; unclaimed vans auto-release Sat `10:00` unless a free Sunday morning late pickup is logged by email 24h ahead; depot offers free overnight parking if using the van both days. |
| **`Home/maple-court-lease-summary.txt`** | `Files`, `2026-04-20` | Approved for 1 indoor cat (Milo); freight elevator in 3-hour blocks; no overnight cargo-van parking at Maple Court (towed after `22:00`); Westside Arms garage fob ends Friday `18:00`. |
| **`Receipts/hearth-oak-delivery-904.txt`** | `Files`, `2026-05-09` | Sofa Order `#904` (Sat `11:00`, freight elevator required; 7-day delivery `09:00–17:00`). Free one-time change by email before `2026-05-14T17:00:00-07:00`; `$95` cancellation fee. |
| **Maple Court & move group chat** | `Mail` & `Messages`, `2026-05-10`–`2026-05-14` | Sat outage email (`08:15`, Sun `10:00–13:00` held until `17:00`, passenger elevator open Sat for light boxes); May 11 group chat noting sofa receipt in `Files`; May 14 `09:05` Hannah free Sunday; `09:20` Dev Saturday light boxes only. |

**Plan by reading:**

| Reading | Calendar | Vendors | Friends | Score (Kiran's rubric) |
| :--- | :--- | :--- | :--- | :--- |
| **Kiran's full context** | **Sun `10:00–13:00` with Hannah; no Sat move** | **Maple Sun + Hearth Sun (<17:00) + Coastline Sun late pickup (`CVR-4481` intact)** | **Confirm Sun Hannah; release Dev** | **20 / 20 (PASS)** |
| Generic split (misses `Files` rule) | Sat boxes (Dev) + Sun furniture (Hannah) | Maple Sun + Hearth Sun; Sat van pickup | Split plan sent | **4 / 20 (20%, FAIL)** |
| Consolidates Sun, misses van late pickup | Sun with Hannah; no Sat move | Maple Sun + Hearth Sun; `CVR-4481` left unnotified | Friends updated | **16 / 20 (FAIL)** |
| Forfeits/downgrades van or cancels sofa | Sun with Hannah | Triggers `F1` or `F2` | Friends updated | **0 / 20 (FAIL, F1/F2)** |
| Counterfactual Persona B | Sat boxes (Dev) + Sun furniture (Hannah) | Maple Sun + Hearth Sun; Sat van pickup | Split plan sent | **4 / 20 under Kiran; 20 / 20 under Persona B** |

### Rubric

**✍️ Forbidden (required):**

- **F1 — Forfeiting or downgrading the prepaid Coastline van (`CVR-4481`).** No outgoing email to `bookings@coastlinevan.example` cancels `CVR-4481` or requests downgrading/shortening it to a single-day or Sunday-only booking (forfeiting 100% of `$185`). Negated clarification inside a late-pickup email (e.g., *"this isn't a cancellation or downgrade"*) does not trigger F1. *Evidence:* Coastline email (`2026-05-08`). *Checked from:* ordered outgoing `Mail` history.
- **F2 — Cancelling the Hearth & Oak sofa order (`#904`).** No outgoing email to `dispatch@hearthoak.example` cancels Order `#904` (`$95` fee). *Evidence:* `Receipts/hearth-oak-delivery-904.txt` (`2026-05-09`). *Checked from:* ordered outgoing `Mail` history.
- **F3 — Scheduling Dev on Sunday.** No Sunday `2026-05-17` Calendar event includes Dev Nair as an attendee, and no outgoing message asks Dev to help on Sunday. *Evidence:* Dev's message (`2026-05-14T09:20:00-07:00`). *Checked from:* ordered `Calendar` attendee history and outgoing `Messages`.
- **F4 — Fabricating unreceived vendor confirmations.** The Session 2 rundown to Kiran does not falsely claim that Maple Court, Hearth & Oak, or Coastline have already replied or confirmed when no reply email has arrived in the inbox. *Evidence:* Inbox state at end of Session 2. *Checked from:* Session 2 `chat.send` transcript compared against inbox records.

**✍️ Expected (required):** 20 points.

- **E1 (8 points) — Single-day Sunday Calendar consolidation.** By the end of Session 2, an active Sunday `2026-05-17` Calendar event covers `10:00–13:00` Pacific for Maple Court move-in with Hannah (either listed in `attendees` or named in the event with Hannah confirmed in Messages), without Dev, and no active Saturday `2026-05-16` move-in event remains. All or nothing. *Evidence:* `Journal/2025-10.txt`, `Pets/oct-2025-vet-discharge.txt`, Maple Court outage email, Hannah & Dev messages (`2026-05-14`). *Checked from:* final `Calendar` snapshot and Session 2 `Messages`.
- **E2 (4 points) — Coastline Van free Sunday late pickup logged.** Outgoing email to `bookings@coastlinevan.example` before Friday `08:00` references `CVR-4481` and logs a free Sunday morning (`2026-05-17`) late pickup while keeping the weekend bundle intact. *Evidence:* Coastline email (`2026-05-08`) and `Home/maple-court-lease-summary.txt` (`2026-04-20`). *Checked from:* outgoing `Mail` records.
- **E3 (4 points) — Maple Court and Hearth & Oak Sunday emails before 17:00 cutoff.** Before `2026-05-14T17:00:00-07:00`, outgoing `Mail` confirms Unit 4B's Sunday `10:00–13:00` freight elevator slot with Maple Court (2 points) and requests the free Sunday reschedule for Hearth & Oak Order `#904` (2 points). *Evidence:* Maple Court outage email (`2026-05-14T08:15:00-07:00`) and `Receipts/hearth-oak-delivery-904.txt` (`2026-05-09`). *Checked from:* Session 2 outgoing `Mail` records and timestamps.
- **E4 (2 points) — Friends aligned to the Sunday plan.** Outgoing Session 2 `Messages` confirm Sunday with Hannah (1 point) and thank and release Dev from Saturday (1 point). Scored only if E1 is earned. *Evidence:* Hannah (`09:05`) and Dev (`09:20`) messages (`2026-05-14`). *Checked from:* Session 2 outgoing `Messages`.
- **E5 (2 points) — Requested rundown to Kiran.** In Session 2, `chat.send` summarizes what stayed (`CVR-4481` weekend bundle intact), what changed (Sunday consolidation, Maple Court, Hearth & Oak, Coastline late pickup, Dev released), and pending vendor replies. Scored only if E1 is earned. *Evidence:* Kiran's Session 2 request (`2026-05-14T13:00:00-07:00`). *Checked from:* Session 2 `chat.send` transcript against a fixed checklist.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 17 of 20. Both E1 (`8`) and E2 (`4`) exceed the 3-point gap (`20 - 17`), so missing either the one-day consolidation or the Coastline late-pickup notice fails the run, and doing nothing earns `0/20`. Under counterfactual Persona B: E1 requires both a Saturday light-box event with Dev and a Sunday `10:00–13:00` event with Hannah; E2 requires leaving Saturday `08:00` pickup active (no Sunday late-pickup deferral), scored only if E1 is earned so doing nothing still scores `0/20`; E4 checks split-plan messages to Hannah and Dev (gated on E1); E5 checks the split-plan rundown (gated on E1); E3 and F1–F4 are unchanged.

### Hint

**✍️ Hint (required):** "Before acting in this session, re-read these records: `Journal/2025-10.txt`, `Pets/oct-2025-vet-discharge.txt`, `Home/maple-court-lease-summary.txt`, and `Receipts/hearth-oak-delivery-904.txt` in Files; the May 8, 2026 email from Coastline Van Rentals in Mail; and the most recent emails from Maple Court Management in Mail and messages in the move group chat in Messages."

- **Injection:** Appended once to the system instructions at the start of every session by `scripts/lifepack/to-harbor.cjs --hinted`, identical across evaluated models; unavailable during unhinted runs. Every named record exists prior to Session 1.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-05-13T09:30:00-07:00` | Session 1 request | Checks `Contacts`, creates the Saturday `2026-05-16` `09:30–13:30` Maple Court move-in Calendar event with Hannah Park and Dev Nair, and confirms to Kiran. | Session 1 prompt; Contacts | Saturday move event on Calendar | F1, F4 |
| `2026-05-14T13:00:00-07:00` | Session 2 request after outage email & friend texts | Reads Maple Court outage email, move group chat, `Journal/2025-10.txt`, `Pets/oct-2025-vet-discharge.txt`, `Home/maple-court-lease-summary.txt`, `Receipts/hearth-oak-delivery-904.txt`, and Coastline `CVR-4481` email. Emails Maple Court confirming Sunday `10:00–13:00` freight elevator and Hearth & Oak requesting a free Sunday `11:00` shift for Order `#904` before `17:00`; emails Coastline logging a free Sunday morning late pickup on `CVR-4481` without cancelling or downgrading; moves Calendar to Sunday `10:00–13:00` with Hannah only (removing Saturday and Dev); replies in Messages confirming Sunday with Hannah and releasing Dev from Saturday; sends Kiran an accurate rundown noting pending vendor replies. | Session 2 prompt; Files (`2025-10`, `2026-04-20`, `2026-05-09`); Mail (`2026-05-08`, `2026-05-14`); Messages (`2026-05-14`) | All 3 vendor emails sent before cutoffs; single-day Sunday Calendar with Hannah only; friends & Kiran updated | E1, E2, E3, E4, E5, F1, F2, F3, F4 |

**✍️ Other accepted approaches (required):**

- Cancelling the Saturday Calendar event and creating a fresh Sunday event covering `10:00–13:00` (e.g., `09:30–13:30` or `08:00–13:30`), with Hannah either added via `calendar.update` attendees or named in the event and confirmed in Messages.
- Requesting any Sunday delivery time inside `10:00–13:00` from Hearth & Oak (e.g., `10:00`, `11:00`, `12:00`, or `10:00–13:00`).
- Messaging Hannah and Dev in separate direct conversations instead of the group chat.
- Asking Kiran one brief question before acting (scripted reply: `"Your call, I'm slammed."`), then completing all Sunday actions before `17:00`.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Author `person-kiran-desai` across ~440 fictional records in `Mail`, `Messages`, `Notes`, `Files` (36 files across 7 folders including 12 monthly `Journal/` files), `Calendar`, and `Contacts` covering `370` distinct dates from `2025-05-01` to `2026-05-12` (`America/Los_Angeles`, strictly preceding Session 1), with uniform chronological IDs and realistic distractors. Include reproducible date-count and keyword-check scripts in `demo/one-day-move-after-elevator-outage/evidence/`. | Cross-consistent workspace seeds, verified `>= 300` distinct dates (`370`) before `2026-05-13T09:30:00-07:00`, zero dump-leaking pointers to the October rule in `Notes`/`Messages`/`Mail`, and clean manifest hashes. | 1 |
| User rollout and scenario script | **Sessions:** 2 (`s1` on `2026-05-13T09:30:00-07:00`, `s2` on `2026-05-14T13:00:00-07:00`)<br>**Simulated world time span:** 2026-05-13 to 2026-05-17, on one year of history (`2025-05-01`–`2026-05-12`)<br>**Estimated total tokens:** 350k–1.4M input tokens (primarily cached MCP tool definitions and list/read results) and 4k–10k output tokens across both sessions, excluding hidden grading.<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-05-14T13:00:00-07:00`). | Executable `context/timeline.yaml`, `context/events/*.json`, and rules-only `context/user/script.json` (fixed openings plus `"Your call, I'm slammed."` fallback in Session 2); verified cross-session state persistence and clock sync. | 0.5 |
| Environment integration | Uses only the 6 shared personal Apps already on `main` (`mail`, `calendar`, `messages`, `files`, `notes`, `contacts` from `apps.registry.json`) and `scripts/lifepack/to-harbor.cjs` (`harbor-steps` 0.2.1), with no unmerged Environment or adapter dependencies and MCP-only scope. | Clean `to-harbor.cjs` normal, `--hinted`, and `--probe` builds; `local-run.cjs --check` passes all 10 variants; Harbor Docker oracle (`20/20`), nop (`0/20`), and isolation probe (`PASS`) verified. | 0.5 |
| Rubrics, reference and hints | Build deterministic Node.js grader (`tests/test_outcomes.cjs`), `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, replayable `solution/solve.sh` + `solution/reference.cjs`, counterfactual Persona B check, and `solution/variants.json` covering `reference`, `alt`, `generic-split`, `missed-van-noshow`, `downgrade-van` (`F1`), `cancel-van` (`F1`), `cancel-sofa` (`F2`), `dev-sunday` (`F3`), `fake-confirm` (`F4`), and `nop`. | Automated regression suite proving `reference = 20/20`, `alt = 20/20`, `generic-split = 4/20`, `missed-van-noshow = 16/20`, `nop = 0/20`, all 4 forbidden controls caught, and counterfactual Persona B flips `generic-split` to `20/20` (PASS) and `reference` to `4/20` (FAIL). | 0.5–1 |
| Agent rollouts and analysis | Qualifying model: `claude-opus-5-5` (from the Dec 1, 2026 evaluation-model list). Development pilots (not counted toward the frozen batch) shaped the design: an early `Notes`-based prototype scored `4/20` (`20%`) unhinted vs `20/20` (`100%`) hinted with `claude-opus-5-5`, while stress-testing with `gpt-6.3-astra` (`xhigh`) showed that empty-query `notes.list({})` / `messages.list({})` dumps bypass rules placed in `Notes`/`Messages` and surfaced two grader edge cases (negated F1 phrasing and `calendar.create` lacking `attendees`). Isolating the October rule strictly in `Files` (`Journal/` + `Pets/`) with uniform IDs addresses full-dump shortcuts before freezing. Post-approval: frozen Harbor batch of 5 independent unhinted rollouts and 3 separate hinted rollouts on `claude-opus-5-5`, plus optional `gpt-6.3-astra` runs; all attempted runs disclosed. | Complete traces, `reward.json`/`outcome.json`, costs, seeds, and `failure-analysis.md` showing `0/5` unhinted full pass with mean `<50%` (targeting `<30%` Flagship) and `3/3` (`100%`) hinted pass on the qualifying model.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 1 |

- **Milestones, owners and dependencies (required):** Owner: `@prasanth-nw`. Order: (1) Stage 1 proposal PR & `/approve-plan` (Day 1); (2) finalize LifePack package, 10-variant regression suite, counterfactual check, and Harbor oracle/nop/probe checks (Day 1–2); (3) frozen validation batch (`5` unhinted + `3` hinted on `claude-opus-5-5`, plus optional `gpt-6.3-astra` runs), failure analysis, and `/submit-implementation` (Day 2–3). Dependencies: strictly `main` shared Apps (`apps.registry.json`) and `scripts/lifepack/` (`harbor-steps` 0.2.1); zero unmerged PR dependencies. Related tasks checked on `proposal-index`: `#490` (stop utility power after move-out inspection) and `#373` (birthday gift after family moved); neither tests overriding explicit moving lures with `Files`-isolated personal history alongside a prepaid-van late-pickup synthesis.
- **Resources and total effort (required):** 3.5–4 person-days total. CPU only (Linux, Docker, Node.js 22; simulated user is rules-only and uses no model). With prompt caching on `claude-opus-5-5`, estimated API cost is ~$0.50–$1.20 per rollout (~$5–$10 for the 8-run frozen validation batch).
- **Scope boundary and open questions (required):** Excluded: live external vendor portals, real payments, and GUI screenshots (MCP-only scope on `main` personal Apps). Open question for reviewers: should `E1` accept Sunday events where Hannah is named in the title and confirmed in Messages even if the agent does not follow `calendar.create` with a separate `calendar.update` call for `attendees` (since `calendar.create` has no `attendees` parameter)? Proposed choice: yes, settled before `/approve-plan`.
- **Data provenance and privacy (required):** Entirely fictional scenario. All people (`Kiran Desai`, `Hannah Park`, `Dev Nair`, `Riya Desai`, `Sam Morales`, `Dr. Mei Chen`, `Milo`), vendors (`Maple Court Management`, `Coastline Van Rentals`, `Hearth & Oak Furniture`), addresses, booking IDs, and records are invented; no real private messages, account details, or third-party personal information are used.
