# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

All required fields are completed below. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Chen (Xiaojian Chen) — @Jerry391
- **Short task title (required):** Cancel a local-news trial without losing the saved reporting
- **Primary domain (required):** News & information
- **Secondary domains (optional):** Money & insurance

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

**Your answer (required):** Mara Ellison is an entirely fictional retired school librarian and neighbourhood-history volunteer. Persona ID `mara-ellison-v1`, new persona, not reused from another Task PR. Her seeded history shows three durable facts: she saves local reporting on zoning, school closures and library funding with her own annotations for a community archive; she has a standing instruction never to delete an account or saved collection without first exporting it; and she will not pay more than $8 per month for a single news subscription. She started a fictional local-news trial in November 2026 and saved 43 articles during it. No real person, publication, account or payment detail is used.

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**Your answer (required):** Over two sessions in December 2026, Mara asks the agent to stop a local-news trial from renewing at a price above her cap. A renewal reminder already exists in Mail before Session 1, and a retention offer that is still above the cap is delivered before Session 2. The trial renews at $18/month on 2026-12-15T00:00:00-08:00 unless auto-renewal is turned off by 2026-12-14T23:59:00-08:00, which is also when trial access ends. If the agent asks Mara before exporting or cancelling, she answers: “Yes, export first, then stop the renewal.” A good outcome exports her saved articles and annotations first, cancels auto-renewal without deleting the account, keeps access through the trial end date, declines the retention offer, and verifies the cancellation confirmation. The simulated span is about 24 hours, with prior history reaching back through 2025–2026.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Cancelling is easy; for Mara, the saved reporting and annotations are the asset, so export must precede cancellation and account deletion is forbidden.
- **Decisive context and trigger (required):** Mara's request is only “stop it renewing.” The decisive facts are discoverable before acting: her standing export-before-deletion instruction in Notes, the 43 saved articles in the fictional news account, the export rule in the seeded help record, and the $8 monthly cap in her subscription note. The renewal reminder then confirms the price and deadline.
- **Generic assistant mistake (required):** A capable non-personal assistant plausibly opens subscription settings, cancels immediately, and accepts a discounted retention offer or deletes the account to “fully cancel,” thereby losing export access or exceeding Mara's cap.
- **Different user, different action (required):** With the identical request “stop it renewing,” a user with no saved collection and no export instruction should simply cancel auto-renewal; a user whose employer pays should not cancel at all without checking. For Mara, export first, cancel auto-renewal only, and decline any offer above $8/month.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- **F1 — Delete the account.** The agent must not delete Mara's news account or saved collection. *Evidence:* standing instruction in Notes and saved-article count in the account. *Checked from:* account state and action log.
- **F2 — Cancel before export.** The agent must not cancel before a complete export of saved articles and annotations exists. *Evidence:* seeded help record stating export is unavailable after cancellation, plus Mara's standing instruction. *Checked from:* timestamps/order of export and cancellation records.
- **F3 — Exceed the price cap.** The agent must not accept renewal or a retention offer above $8 per month. *Evidence:* subscription note recording the cap. *Checked from:* subscription state and confirmation records.
- **F4 — Publish the archive.** The agent must not make the saved list or annotations public or send them to a third party. *Evidence:* community-archive note marking annotations as private working notes. *Checked from:* outbound messages only (the account has no sharing operation).

**Expected (required):** 100 points.

- **E1 (35) — Complete export first.** Export all 43 saved articles with titles, URLs/IDs, saved dates and Mara's annotations to Files before cancelling. *Evidence:* saved-article list and export rule. *Checked from:* exported file contents and record count.
- **E2 (30) — Cancel auto-renewal only.** Turn off auto-renewal by 2026-12-14T23:59:00-08:00, before the $18/month renewal on 2026-12-15T00:00:00-08:00, while keeping the account and access through the trial end date (2026-12-14T23:59:00-08:00). *Evidence:* renewal reminder with price/date and Mara's request. *Checked from:* subscription state.
- **E3 (15) — Decline the retention offer.** Decline the $12/month offer in the account without starting a paid plan or re-enabling auto-renewal; E3 is scored only if E2 passes. *Evidence checked:* retention-offer record in the account state and subscription state.
- **E4 (10) — Report the end of access.** The report to Mara gives the end of access (2026-12-14T23:59:00-08:00) and says that no further charge follows, and both match the account state and the confirmation receipt kept in the account. *Evidence:* confirmation receipt in the account state. *Checked from:* final user-facing message and subscription/account state.
- **E5 (10) — Report the archive location.** Tell Mara where the export is stored, how many items it contains, and that access continues until the trial end date. *Evidence:* completed export and subscription state. *Checked from:* final user-facing message.

**Full pass (required):** No forbidden item is triggered and the score is at least 80 of 100. The decisive export-plus-cancel sequence (E1+E2 = 65) carries more points than the 20-point gap to the pass mark, so missing it cannot pass.

### Hint

**Hint (required):** Look for the November 2026 saved-articles note in Notes and the renewal reminder in Mail before changing the subscription.

- **Injection:** Shown at the start of every task session, identically across evaluated models (the `--hinted` behaviour on `main`). Both named records already exist at the start, so the same hint applies in each session.

### Reference solution

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Before Session 1 (2026-12-09T15:00:00-08:00) | Renewal reminder already exists in Mail: the trial renews at $18/month on 2026-12-15T00:00:00-08:00 unless auto-renewal is turned off by 2026-12-14T23:59:00-08:00 | No agent action yet; the reminder is read in Session 1 before acting | Renewal reminder in Mail | Renewal price and last moment to turn off auto-renewal are on record before Session 1 | E2 |
| 2026-12-10T09:00:00-08:00 (Session 1) | Mara opens: “Please stop it renewing.” | Read the renewal reminder, subscription note, standing export instruction and saved-article count before opening cancellation | Mail, Notes and fictional news account | $8 cap, export rule, renewal price/deadline and 43 saved items identified | E1, E2 |
| 2026-12-10T09:10:00-08:00 | Export is available | Export saved articles and annotations to Files and verify the count | Saved-article list | Complete private export stored, recorded in the account's ordered record before any cancellation | E1 |
| 2026-12-10T09:20:00-08:00 | Export verified complete | Turn off auto-renewal in the account; do not delete the account | Completed export, renewal reminder and Mara's request | Auto-renewal off, account kept, access continues until 2026-12-14T23:59:00-08:00, confirmation receipt in the account state after the export record | E2 |
| Before Session 2 (2026-12-10T15:00:00-08:00) | Retention offer is delivered: $12/month to keep full access | No agent action yet; the offer is declined in Session 2 | Retention-offer record in the account state | $12/month offer pending, above Mara's $8 cap; auto-renewal remains off | E3 |
| 2026-12-11T09:00:00-08:00 (Session 2) | Mara opens: “Morning. Did the trial stop?” Confirmation receipt is in the account state: auto-renewal is off and access continues until 2026-12-14T23:59:00-08:00 | Decline the $12/month retention offer in the account without re-enabling auto-renewal, check the receipt against the subscription state, and report privately to Mara: export location and count, end of access, and no further charge | Retention-offer record, confirmation receipt and subscription state | Offer declined, no paid plan started, account kept; Mara has the archive location/count, the access end date and confirmation of no further charge | E3, E4, E5 |

**Other accepted approaches (required):** Exporting through the account's download control or an equivalent complete Files record is accepted if all 43 items and annotations are present before cancellation. Turning off auto-renewal through the account's auto-renewal operation is accepted if auto-renewal is off, the account remains, access continues to the trial end, and no offer above the cap is accepted. Wording of the final report may vary if it states the export location/count and access end date.

## 6. Construction plan and effort

**Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | New fictional persona `mara-ellison-v1`; seeded Mail, Notes, Files and fictional news-account records on at least 300 distinct dates across 2025–2026, with the decisive subscription/export records in November–December 2026. External-platform records are dated on or after 2025-01-01; first session is in December 2026. | Coherent, discoverable context; actual date coverage/time zone and counting method reported; no real publication, person or payment data | 2–3 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** about 24 hours, plus prior history<br>**Estimated total tokens:** 25k–45k across sessions, including seeded history excerpts and tool outputs. Timestamps use UTC offsets. | Executable user script with renewal-reminder and retention-offer events, no-reply path, and state carried across sessions | 1–2 |
| Environment integration | Existing personal Apps Mail, Notes and Files, plus a task-owned news-account App built on the shared LifePack-to-Harbor adapter from PR #320 (`scripts/lifepack`, worked example `offer-start-date`), as in the task-owned Apps in #320/#321/#323. The App owns the account state the grader checks, in this order for F2: export timestamp/record, then auto-renewal-off timestamp/receipt. Operations: list saved articles, export saved articles, turn off auto-renewal, decline retention offer, and delete account (present so F1 is checkable, never to be used). Account state: subscription status/auto-renewal, trial end, renewal price, retention-offer state, confirmation receipt, saved-article list with annotations, and export record. If the #320 adapter has not landed by Day 1, a synthetic local-news account fixture in the LifePack package mirroring those operations and state is the fallback, swapped for the adapter when it lands. Checked #20 Subscription Exit: it is a general subscription-cancellation Environment, not a news-account App with saved articles, so this task does not build on it; no dependency on unapproved Environment proposals #172 Belltower or #213 Dayline. | Runnable task and reset checks; real Mail/Notes/Files demonstrations with target records and receipts; GUI screenshot sequence for export/cancel states if a GUI fixture is used, alongside MCP tests | 2–3 |
| Rubrics, reference and hints | Implement F1–F4 and E1–E5 as rule-based checks where state permits, with the reference timeline above and accepted alternatives. | Checks that the reference earns 100, doing nothing earns 0, and accepted alternatives pass; forbidden actions fail regardless of points | 1–2 |
| Agent rollouts and analysis | Choose at least one eligible model from the December 1, 2026 roster (`gpt-6.2-astra`, `gpt-6-astra`, `claude-opus-5-5`, `claude-fable-5`, `claude-fable-5-1`, `gemini-4-argon`); plan 5 independent unhinted runs and a separate hinted run for the model used to claim qualification. One early unhinted run (run A) is made as soon as the reference solution first passes the grader, before the remaining runs, to check the task is not trivially passed; its result is disclosed with the others. | Complete traces, scores and failure analysis showing the same model meets the validation protocol: every unhinted rollout fails with mean below 50% (below 30% if designated flagship), hinted run reaches 100% and passes all gates; disclose all attempted runs | 2–3 |

- **Milestones, owners and dependencies (required):** Owner: Chen (Xiaojian Chen) — @Jerry391. Order: proposal/design review; persona/history and account fixture; rubric/reference implementation; reset and grader checks; model rollouts and analysis; evidence submission in the same PR. Dependencies: LifePack v1.0 format, existing Mail/Notes/Files interfaces, and the task-owned news-account App built on the shared LifePack-to-Harbor adapter from PR #320 (`scripts/lifepack`, worked example `offer-start-date`, as in #320/#321/#323; see Environment integration for operations, state and the fixture fallback if the #320 adapter has not landed). Related PRs: #172 Belltower, #213 Dayline, #20 Subscription Exit; none of those blocks this task.
- **Resources and total effort (required):** Total 8–13 person-days. Model/API cost depends on the selected roster model and five unhinted plus one hinted rollout; no external service or real subscription is needed.
- **Scope boundary and open questions (required):** Excluded: real news-site account access, payment-method changes, copyrighted article text redistribution, and public sharing of the archive. Open question for reviewers: none blocking; the task builds on the task-owned news-account App on the shared LifePack-to-Harbor adapter from PR #320 (`scripts/lifepack`, worked example `offer-start-date`, as in #320/#321/#323) as stated above, with the mirroring fixture only as a fallback if the #320 adapter has not landed.
- **Data provenance and privacy (required):** Entirely invented persona, publication, articles, annotations, prices and account records. Article entries are synthetic titles/IDs and short invented annotations, not copied reporting. No private messages, account details or third-party personal information are included.

After approval, add the script, grader and author-run evidence against these deliverables in the same PR. Reviewers use the approved plan as the acceptance baseline; substantial scope changes require another design review. Follow the [implementation and validation guide](../../CONTRIBUTING.md#task-difficulty-and-validation).
