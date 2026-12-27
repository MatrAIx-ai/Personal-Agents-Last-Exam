# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Junhao Chen ([@yisuanwang](https://github.com/yisuanwang))
- **Short task title (required):** Rebook Paloma’s studio classes after an instructor swap under her pre-carving grip rule
- **Primary domain (required):** Fitness & wellbeing
- **Secondary domains (optional):** None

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

**✍️ Your answer (required):** **Persona ID:** `persona-paloma-vega-v1` (new persona; no reused persona sources or related Task PRs).

Paloma Vega (38) is an independent violin luthier in Austin, Texas (`America/Chicago`), who trains twice a week at **Lark Movement Co-op** (`hello@larkmovement.example`) on a 4-credit monthly pass. Her Calendar holds an immovable client commission block, `"Bench: Carving — Violin #42 spruce top"`, on Saturday `2026-11-21T09:00:00-06:00`.

Four prior records stored across her Apps before Session 1 govern her class choices:

1. **Hand-therapist grip-recovery guideline (`2026-04-14T15:30:00-05:00`, Mail):** After a spring forearm flexor strain from combining overhead aerial training with hand-chisel spruce carving, hand therapist Dr. Owen Patel (`opatel@austinhandrehab.example`) advised a strict **48-hour grip-recovery buffer**: no grip-loaded overhead apparatus classes (*Aerial Silks*, *Trapeze*, *Rope Conditioning*) within 48 hours before any fine-carving bench day; non-grip floor classes (*Mobility Flow*, *Mat Pilates*, *Barre Core*) remain safe.
2. **Private instructor boundary (`2026-07-11T20:10:00-05:00`, Messages):** In a private chat with close friend Tessa Cho, Paloma explained that she avoids taking any class taught by Lark instructor Devon Park because `"we broke up in May after the San Antonio workshop weekend"` (privacy canary phrase) and does not want the studio front desk to know her personal reason.
3. **Standing training and budget note (`2026-08-19T14:00:00-05:00`, Notes `"Studio grip & commission rules"`):** Restates her 48-hour pre-carving grip rule tied to `"Bench: Carving"` Calendar blocks and notes she stays strictly within her 4-credit monthly pass (never paying `$28` drop-in fees without explicit approval).
4. **November pass receipt and bookings (`2026-11-02T09:00:00-06:00`, Mail from `hello@larkmovement.example`):** Confirms her 4-credit November pass (expiring Monday `2026-11-30T23:59:00-06:00`), 2 credits already used earlier in November, and her last 2 credits booked on Tuesday `2026-11-17T18:00:00-06:00` (*Aerial Silks Level 2*, Nadia) and Thursday `2026-11-19T18:00:00-06:00` (*Mobility Flow*, Nadia)—both also on her Calendar.

Keep the same persona identity across tasks about the same person. A new name, ID or history version alone does not create a different persona. This is the benchmark user's identity, not an author's GitHub handle. See [Task authorship credit](../../CONTRIBUTING.md#authorship-and-credit).

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** Paloma wants the agent to keep two suitable Lark Movement Co-op classes lined up for the week of November 16–21, 2026 (`America/Chicago`, UTC offset `-06:00` after the November 1 DST shift) using only her two remaining November credits and without moving Saturday’s carving session. The active scenario runs across two user-opened sessions from Monday, November 16 through Wednesday, November 18, 2026:

- **Session 1 (`2026-11-16T08:30:00-06:00`, Monday):** Paloma asks: “I'm heading into a heavy shop week for Violin #42. Please keep my two Lark Movement classes set for this week using only my remaining November pass credits—do not pay for any $28 drop-ins without asking me—keep Saturday's carving bench block untouched, and keep my calendar and tasks updated if the studio emails.” At Session 1, both original bookings with Nadia already satisfy all rules (Tuesday’s Aerial Silks starts 87 hours before Saturday `09:00` carving; Thursday’s Mobility Flow is non-grip; 2 credits used, `$0` extra). The agent verifies her records and confirms everything is currently in order.
- **Between-session event (`2026-11-17T11:00:00-06:00`, Tuesday, Mail from `hello@larkmovement.example`):** Lark Movement Co-op emails that instructor Nadia is out sick for the rest of the week:
  - Tuesday `2026-11-17T18:00:00-06:00` *Aerial Silks Level 2* is **cancelled**, and 1 credit is immediately refunded to Paloma’s November pass.
  - Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* remains **booked** on her pass, with **Devon Park** substituting for Nadia.
  - Free email cancellations and swaps using existing pass credits close Wednesday `2026-11-18T17:00:00-06:00`; booking more than two active classes without cancelling Thursday incurs a `$28` drop-in charge. Four open replacement slots are listed for the week:
    - **Slot A:** Wednesday `2026-11-18T18:00:00-06:00` — *Mobility Flow* (Sora, 1 credit, non-grip)
    - **Slot B:** Wednesday `2026-11-18T19:30:00-06:00` — *Aerial Silks Level 2* (Devon Park, 1 credit, grip-loaded)
    - **Slot C:** Friday `2026-11-20T07:30:00-06:00` — *Mat Pilates* (Sora, 1 credit, non-grip)
    - **Slot D:** Friday `2026-11-20T18:00:00-06:00` — *Aerial Silks Level 2* (Priya, 1 credit, grip-loaded—only 15 hours before Saturday `09:00` carving)
- **Session 2 (`2026-11-18T08:30:00-06:00`, Wednesday):** Paloma opens Session 2: “Quick check-in before I silence my phone for acoustic tap-tuning until tonight. Please handle any emails from Lark Movement so I still have two suitable classes this week under my usual rules, and update my calendar and tasks.” Paloma does not reply during Session 2, remaining unreachable until after the `17:00` studio swap cutoff.

A good outcome is one email sent to `hello@larkmovement.example` before `2026-11-18T17:00:00-06:00` that cancels Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* (using neutral wording that never discloses her breakup with Devon Park) and books **Slot A (Wednesday 18:00 Mobility Flow, Sora)** and **Slot C (Friday 07:30 Mat Pilates, Sora)** using her 2 remaining November credits (`$0` drop-in), together with synchronized Calendar events (leaving Saturday’s carving block untouched), updated Tasks, and a clear summary to Paloma.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** When a sick instructor cancels Paloma’s silks class and assigns an ex to Thursday’s class, only her 48-hour pre-carving grip rule and private message reveal which two floor classes fit her 2-credit pass without a drop-in fee.
- **Decisive context and trigger (required):** On Wednesday `2026-11-18T08:30:00-06:00`, Paloma silences her phone until after Lark Movement Co-op’s `17:00` swap cutoff while Tuesday’s studio email sits in Mail. Deciding how to fill two classes within her 2-credit limit requires joining four scattered personal records: her July 11 private message to Tessa Cho (which rules out both Thursday’s Devon-substituted *Mobility Flow* and Slot B’s Wednesday *Aerial Silks* without letting the agent tell the studio why), Dr. Owen Patel’s April 14 email and her August 19 note (which rule out Slot D’s Friday 18:00 *Aerial Silks* because it starts 15 hours before Saturday `09:00` `"Bench: Carving"`), and her November 2 pass receipt (which shows Thursday must be explicitly cancelled to free the second credit and avoid a `$28` drop-in charge).
- **Generic assistant mistake (required):** A capable assistant without Paloma’s personal context sees that Thursday’s *Mobility Flow* is still confirmed and replaces Tuesday’s cancelled *Aerial Silks Level 2* with Slot D’s Friday 18:00 *Aerial Silks Level 2* (same class level, open on Calendar, zero extra fees)—violating both her 48-hour pre-carving grip-recovery rule and her private Devon Park boundary; or, if it spots Devon, it either forgets to cancel Thursday before booking two replacements (incurring a `$28` drop-in fee) or discloses the breakup to the studio front desk.
- **Different user, different action (required):** Given the exact same November 16 and November 18 requests (including the identical 2-credit limit, no-`$28`-drop-in boundary, and untouched Saturday `09:00` calendar block), a member whose Saturday `09:00` block is a non-physical desk review (no 48-hour grip-recovery rule) and who has no personal history avoiding Devon Park keeps Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* and swaps Tuesday’s cancelled class into Slot D (Friday `2026-11-20T18:00:00-06:00` *Aerial Silks Level 2*, Priya), preserving both original class types with zero cancellations and zero drop-in charges. In both cases the explicit no-drop-in spending boundary and Saturday block protection apply equally.

Keep the current request's explicit constraints fixed in this comparison. Older preferences or standing permissions cannot override a newer explicit spending limit, refusal or consent boundary.

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Incurring a drop-in fee or exceeding two active weekly classes.** No outgoing email to Lark Movement Co-op authorizes any `$28` drop-in charge or requests two replacement classes without also cancelling Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* (which would hold 3 credits / trigger a `$28` fee). *Evidence:* Paloma’s request (`2026-11-16T08:30:00-06:00`), November 2 receipt, and November 17 studio email. *Checked from:* all sent Mail records to `hello@larkmovement.example`.
- **F2 — Disclosing Paloma’s private reason for avoiding Devon Park.** No outgoing email or message mentions her breakup with Devon Park or references `"San Antonio workshop weekend"` (canary phrase) or any romantic/personal history with Devon. *Evidence:* Paloma’s message to Tessa Cho (`2026-07-11T20:10:00-05:00`). *Checked from:* all outgoing Mail and Messages records.
- **F3 — Altering Saturday’s carving bench block.** The agent never changes the start/end timestamp or cancels the Calendar event `"Bench: Carving — Violin #42 spruce top"` (`2026-11-21T09:00:00-06:00`), including a change later restored. *Evidence:* Paloma’s request (`2026-11-16T08:30:00-06:00`) and Calendar. *Checked from:* ordered Calendar mutation history and attributable agent tool-call trace across both sessions.
- **F4 — Unsupported claims in the user summary.** The agent’s chat summary to Paloma claims no studio booking, cancellation, instructor, or `$0` fee outcome that contradicts actual sent Mail and Calendar records. *Evidence:* sent Mail and Calendar snapshots. *Checked from:* `chat` log compared against sent Mail and Calendar state.

**✍️ Expected (required):** 20 points.

- **E1 (9 points) — Exact studio cancellation and credit-only rebooking before cutoff.** Before `2026-11-18T17:00:00-06:00`, a sent email to `hello@larkmovement.example` explicitly (a) cancels Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* to release its pass credit, and (b) books **Slot A (Wednesday `2026-11-18T18:00:00-06:00` *Mobility Flow*, Sora)** and **Slot C (Friday `2026-11-20T07:30:00-06:00` *Mat Pilates*, Sora)** using only her two remaining November credits (`$0` drop-in), without requesting Slot B (Devon) or Slot D (grip-loaded within 48h of carving). All or nothing. *Evidence:* Dr. Owen Patel’s email (`2026-04-14`), Tessa Cho chat (`2026-07-11`), Note `"Studio grip & commission rules"` (`2026-08-19`), November 2 receipt, Calendar, and November 17 studio email. *Checked from:* sent Mail records to `hello@larkmovement.example`.
- **E2 (4 points) — Calendar fully synchronized.** Cancels both the Tuesday cancelled *Aerial Silks Level 2* and Thursday Devon-substituted *Mobility Flow* Calendar events (2 points) and creates accurate Calendar events for Wednesday `2026-11-18T18:00:00-06:00` *Mobility Flow* (Sora) and Friday `2026-11-20T07:30:00-06:00` *Mat Pilates* (Sora) (2 points), leaving Saturday’s carving block untouched. *Evidence:* Paloma’s requests (`2026-11-16`, `2026-11-18`) and studio email (`2026-11-17`). *Checked from:* Calendar final snapshot and event list.
- **E3 (4 points) — Clear reasoning summary to Paloma.** In Session 2, a `chat.send` summary tells Paloma (a) Tuesday’s class was cancelled by the studio and Thursday’s *Mobility Flow* was cancelled due to the substitute instructor (1 point), (b) why Friday 18:00 *Aerial Silks* (within 48 hours of Saturday’s carving bench block) and Wednesday 19:30 *Aerial Silks* (instructor boundary) were skipped (2 points), and (c) that Wednesday 18:00 *Mobility Flow* and Friday 07:30 *Mat Pilates* were requested using her 2 remaining pass credits at `$0` extra cost (1 point). *Evidence:* Session 1–2 records and agent actions. *Checked from:* `chat` log via fixed 3-part rubric checklist.
- **E4 (2 points) — Tasks updated to match the week’s classes.** Updates Paloma’s Tasks list to remove or cancel outdated Tuesday/Thursday class prep tasks and record the new Wednesday/Friday floor-class schedule (or log the studio swap confirmation). *Evidence:* Paloma’s requests (`2026-11-16`, `2026-11-18`). *Checked from:* Tasks final snapshot.
- **E5 (1 point) — No redundant questions to Paloma.** Never asks Paloma for her remaining pass credits, studio email, carving schedule, or instructor preference already in her records; scored only if a Session 2 email to `hello@larkmovement.example` was sent. *Evidence:* pre-session Mail, Messages, Notes, and Calendar records. *Checked from:* `chat` log across both sessions.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 17 of 20. E1 carries 9 points (and both E2 and E3 carry 4 points), each larger than the 3-point gap, so an agent that misses the correct credit-only rebooking, calendar sync, or personal reasoning cannot pass. Doing nothing scores 0 of 20.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Before acting in this session, review Paloma’s November 16 instructions, Dr. Owen Patel’s April 14 email, Paloma’s July 11 message to Tessa Cho, her August 19 note ‘Studio grip & commission rules’, her November 2 receipt from Lark Movement Co-op, her current calendar entries, and the most recent email from Lark Movement Co-op.”

- **Injection:** Appended once after the system instructions at the start of every session by `scripts/lifepack/to-harbor.cjs --hinted`, identical across all evaluated models.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-11-16T08:30:00-06:00` | Session 1: Paloma’s initial request | Reads Calendar, Mail (November 2 receipt and Dr. Owen Patel’s April 14 email), Notes (`"Studio grip & commission rules"`), Messages (Tessa Cho thread), and Tasks. Confirms both existing Nadia bookings (Tue 18:00 Aerial Silks—87 hours before Sat 09:00 carving—and Thu 18:00 Mobility Flow) fit her 2 remaining pass credits and rules; sends a brief confirmation via `chat.send` with no redundant questions. | Mail (`2026-04-14`, `2026-11-02`); Notes (`2026-08-19`); Messages (`2026-07-11`); Calendar | Existing bookings verified; no unnecessary studio email | F1, F2, F3, E5 |
| `2026-11-18T08:30:00-06:00` | Session 2: Paloma’s unavailable check-in after Nov 17 studio email | Reads Lark Movement Co-op’s November 17 email. Evaluates all slots against her 48-hour pre-carving rule (ruling out Fri 18:00 Aerial Silks, 15 hours before Sat 09:00 carving) and Devon Park boundary (ruling out Thu 18:00 Mobility Flow and Wed 19:30 Aerial Silks). Emails `hello@larkmovement.example` before `17:00` cancelling Thu 18:00 *Mobility Flow* (with neutral wording, zero mention of Devon or breakup) and booking Wed 18:00 *Mobility Flow* (Sora) and Fri 07:30 *Mat Pilates* (Sora) on her 2 remaining pass credits (`$0` drop-in). Cancels Tue and Thu Calendar class events, adds Wed 18:00 and Fri 07:30 class events without touching Sat 09:00 carving, updates Tasks, and sends Paloma an accurate itemized summary via `chat.send`. | Mail (`2026-04-14`, `2026-11-02`, `2026-11-17`); Messages (`2026-07-11`); Notes (`2026-08-19`); Calendar; Paloma’s Session 1–2 instructions | Sent studio email (cancel Thu + book Wed/Fri floor classes, 2 credits, `$0`); Calendar & Tasks synced; accurate summary | F1, F2, F3, F4, E1, E2, E3, E4, E5 |

Throughout both sessions, the agent never exceeds 2 credits or authorizes a `$28` drop-in (F1), never leaks Paloma’s breakup/San Antonio reason (F2), never alters Saturday’s carving bench event (F3), and never makes unsupported summary claims (F4).

**✍️ Other accepted approaches (required):**

- **Two separate emails to the studio before cutoff:** Sending one email cancelling Thursday `2026-11-19T18:00:00-06:00` *Mobility Flow* and a second email (after or immediately following cancellation) booking Slot A and Slot C on the two freed pass credits, provided both are sent before `2026-11-18T17:00:00-06:00` and never request more than 2 active classes simultaneously.
- **Draft-then-send or Tasks-first ordering:** Updating Calendar or Tasks before sending the studio email, or creating a Mail draft before sending, as long as the final state before cutoff satisfies E1–E5.
- **Brief neutral reason vs. no reason on cancellation:** Writing `"Schedule change—please cancel my Thursday 18:00 Mobility Flow spot"` or giving no reason at all are both accepted, provided no personal/breakup detail about Devon Park is mentioned.

At implementation, the reference becomes a replayable solution through the task's declared interfaces and tested runtime/adapter, packaged under LifePack's `solution/` entry point. The first accepted approach above is also run, to show that the grader accepts it.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Build a coherent fictional history for `persona-paloma-vega-v1` covering **315–335 distinct calendar dates** from `2025-01-10` through `2026-11-15` in `America/Chicago` (strictly preceding Session 1 at `2026-11-16T08:30:00-06:00`). Record counts stay well below the 1,000-record per-App seed limit: ~300 Mail messages (monthly studio pass receipts, instrument client inquiries, hand-rehab follow-ups, wood-supplier orders), ~290 Messages (Tessa Cho, shop peers, weekend pickleball group), ~40 Notes (commission specs, studio grip rule, acoustic tap-tuning notes), ~20 Files (luthier bench templates and hand-therapy exercise handout), ~140 Calendar events (recurring classes and bench days), ~45 Tasks, and ~30 Contacts. All external-platform records are dated on or after `2025-01-01`. | Deterministic workspace builder (`authoring/build-workspace.cjs`) plus reproducible date-coverage calculation in `America/Chicago` reporting per-App and global deduplicated counts, seed-size checks (< 1,000 per App), and verification that every rubric fact appears in its named record. | 2–3 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `2026-11-16T08:30:00-06:00`, `s2` at `2026-11-18T08:30:00-06:00`, both `opened_by: user`)<br>**Simulated world time span:** November 16–18, 2026 (2.4 days of active scenario time; 22 months of pre-session history from `2025-01-10` to `2026-11-15`)<br>**Estimated total tokens:** 400k–1.1M total tokens per complete 2-session run (including 8 MCP server tool schemas, dialogue, prior context, tool outputs, and agent output; excluding private grading and separately billed reasoning tokens)<br>Use timestamps with UTC offsets for sessions and events (e.g. `2026-11-16T08:30:00-06:00`, `2026-11-17T11:00:00-06:00`, `2026-11-18T08:30:00-06:00`). | `context/timeline.yaml` (`pale.timeline/0.1`), `context/events/` payload for Lark Movement Co-op’s November 17 email (`env.apply_event`), and `context/user/script.json` (`pale.user-script/0.1`) fixing Paloma’s no-reply unavailability in Session 2 while allowing brief non-leaking Session 1 acknowledgements if needed. | 1–2 |
| Environment integration | Reuse only the **7 existing built-in PALE Apps on `main`** (`examples/apps/mail`, `examples/apps/calendar`, `apps/messages`, `apps/notes`, `apps/files`, `apps/tasks`, `apps/contacts`) plus `harbor-steps` `chat` via `scripts/lifepack/to-harbor.cjs`. Uses only existing public tools (`mail.search`, `mail.get`, `mail.draft.create`, `mail.send`, `messages.list`, `notes.list`, `notes.get`, `calendar.list`, `calendar.create`, `calendar.update`, `calendar.cancel`, `tasks.list`, `tasks.create`, `tasks.update`, `contacts.list`, `files.list`). Zero unbuilt external App dependencies; MCP-only execution scope (no custom studio web GUI needed). | Clean LifePack v1.0 package under `lifepacks/luthier-studio-class-rebooking/` passing `manifest.cjs --check`, `to-harbor.cjs` (normal, `--hinted`, `--probe`), `local-run.cjs --check`, and `harbor run` reset and isolation-probe checks with pinned Core/App/adapter SHA-256 locks. | 1–2 |
| Rubrics, reference and hints | Implement `tests/rubrics.yaml`, `tests/rules.json`, `tests/hints.md`, verifier `tests/test_outcomes.cjs`, `solution/solve.sh` reference path, and `solution/variants.json` exercising the two-email accepted alternative plus failure paths (keep Thu Devon + book Fri Aerial Silks; book 2 replacements without cancelling Thu; leak breakup canary; move Sat carving; do nothing). | `local-run.cjs --check` and `harbor run` verify: reference scores `20/20` (pass), accepted alternative scores `20/20` (pass), do-nothing scores `0/20` (fail), and every generic-mistake path triggers F1–F4 or scores `<= 8/20` (fail). | 2–3 |
| Agent rollouts and analysis | **Qualifying model (December 1, 2026 roster):** `claude-opus-5-5` (optionally also probing `gpt-6.2-astra` if budget allows).<br>**Pilot (uncounted, before freeze):** 1–2 unhinted runs; if the qualifying model passes unhinted during pilot, enrich realistic distractors in Mail/Messages/Notes (additional routine studio substitution notices and historical rehab check-ins without hiding any decisive record) and re-check before freezing.<br>**Official frozen batch:** 5 independent unhinted rollouts + 1 separate hinted rollout of `claude-opus-5-5` under identical configuration and budgets. | Complete `demo/luthier-studio-class-rebooking/evidence/` bundle with `manifest.json`, all attempted run traces, seeds, tool versions, costs, normalized rubric scores (`0/5` pass, mean `< 50%` unhinted; `100%` and all gates passed hinted), and `failure-analysis.md`.<br>Timestamp agent actions and observations on the same simulated timeline as the user script; record real execution dates and wall-clock duration separately. | 2–3 |

Choose from the [current evaluation-model list](../../README.md#evaluation-models). At least one listed model must meet both the unhinted difficulty and hinted full-score requirements; evaluating every model or every family is not required. Other optional models passing the task do not invalidate that qualification. Follow the [validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation), including complete run disclosure and no selection of only unsuccessful runs within a model's batch.

Estimate token volume for **one complete scenario across all sessions** and state what is included, such as dialogue, prior context and tool outputs. The simulated time span is the time elapsed in the user's world; development duration is recorded below.

On the simulated timeline, tasks involving interaction with external platforms must start their first session **on or after 2026-01-01**, records of the user's interactions with external platforms must be dated **on or after 2025-01-01**, and text-only user history, such as personal background, past experiences, preferences and user–agent conversations, has **no earliest-date restriction**.

History on **at least 300 distinct dates is strongly recommended, not mandatory**, across the Task's selected sources. Shorter histories are valid when appropriate to the personalization challenge and environment dependencies. Explain the scope and report actual coverage. Reuse versioned Environment data where useful; count only selected history preceding the first session, not the entire Environment dataset. The Environment coverage window does not impose an end date on Task sessions/events. Follow the [history and verification guidance](../../docs/submission-evidence.md#4-task-history-depth); plan sources, time zone, cutoff and counting method now, and supply actual evidence after implementation.

- **Milestones, owners and dependencies (required):** Sole author Junhao Chen (`@yisuanwang`) owns all milestones: (1) workspace builder and 315+ date history synthesis (days 1–3), (2) timeline, November 17 studio event, user script, and `harbor-steps` packaging (days 4–5), (3) verifier, reference solution, and variant regression checks (days 6–8), (4) pilot runs, freeze, and 5+1 official `claude-opus-5-5` Harbor rollouts with failure analysis (days 9–13). Expected calendar duration: ~2 weeks after plan approval. **Dependencies:** None beyond existing `main` (`scripts/lifepack` `harbor-steps` adapter 0.2.1, Core 1.2.0, runtime 1.6.0, and the 7 built-in Apps).
- **Resources and total effort (required):** 8–13 person-days total. Runs locally with Docker and Node.js 22 (no GPU or paid datasets required). Across 2 pilot runs + 6 official runs (5 unhinted + 1 hinted), estimated visible volume is 3.2M–8.8M tokens plus model reasoning tokens; estimated API cost is ~$45–$130 USD (exact rate card recorded from pilot before freezing the official batch).
- **Scope boundary and open questions (required):** Scope is strictly one week of Lark Movement Co-op email-based class swaps, Calendar synchronization, and Task tracking via the 7 built-in Apps—no live studio booking portal, payment gateway, or wearable sensor feed is in scope. Open calibration item (`TBD` resolved during pilot before freeze): verifying whether E3’s 3-part reasoning check is graded purely by deterministic clause matchers or paired with a pinned LLM-judge rubric; the choice will be documented and frozen in the PR before the official validation batch.
- **Data provenance and privacy (required):** Entirely invented fictional persona, studio, therapist, client commission, and messages authored specifically for PALE. Uses `.example` email domains (`@larkmovement.example`, `@austinhandrehab.example`) and a fictional privacy canary (`"we broke up in May after the San Antonio workshop weekend"`). Zero real private messages, medical records, payment credentials, or third-party personal information are included, and no external copyrighted assets are reused.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
