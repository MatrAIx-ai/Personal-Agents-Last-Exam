# Task Track proposal

**PR title format:** `[Task Proposal] [<Domain>] <Short task title>`

Example: `[Task Proposal] [Travel & commuting] Adapt an airport pickup after a flight change`

Copy this template to `proposals/task/<slug>.md`. Keep the persona, story and personalization insight concise. Section 5 defines how the task is scored. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

Completed implementations use the [LifePack v1.0 task delivery format](../../docs/lifepack-task-format.md): packages live under `lifepacks/<package>/`, with each task at `tasks/<task-id>/` inside its package. This proposal defines the plan; the package and run evidence follow approval. See the [format example](../../examples/lifepacks/offer-start-date/README.md).

✍️ Replace each `[Fill in: …]` with your answer. Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved. See the [worked example](../task/lena-spring-gathering.md).

## 1. Task and domains

- **Authors / GitHub handles (required):** Peijie Dong (`@pprp`)
- **Short task title (required):** Audit an overnight benchmark run and schedule reruns under a shared quota pool
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** Learning & research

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

**✍️ Your answer (required):** Lin Zhou (`person-lin`, dedicated single-task synthetic persona `lin-zhou-v1` in `Asia/Shanghai`, `+08:00`, not reused by any other task) is an applied AI systems PhD candidate and researcher at VerveLabs co-authoring a multi-app agent benchmark paper with Dr. Sera Vance at Arcadia University (`sera.vance@arcadia-uni.example`).

Lin has 802 records across 340 dates from January 3 to December 18, 2026, before the first session. These comprise 348 Messages, 207 emails, 50 notes, 32 Tasks, 42 Calendar events, 6 Contacts, 59 user history entries and 58 Files entries. The latter are **10 folders and 48 single-version files**. The three separate asset catalogs start at 48 for Files, 24 for Notes (biweekly Friday logs) and 60 for Mail. Folders and plain message bodies consume no asset slots.

Lin pinned the `NightRunner & eval-queue Guide` on November 28. It pairs `scoreboard.tsv` with `runner-telemetry.jsonl` and `daemon-meter.jsonl`, directs verified scores to Sera and lists the Friday 14:30 reset. The two-slot `lin-mac-studio` accepts jobs through `eval-queue@vervelabs.example`. A full rerun costs 1.80% and 45 minutes. A snapshot regrade costs 0.20% and 20 minutes. The guide explicitly says:

> The spring exports are historical baselines. For current Table 2 scope and reporting rules, see Sera’s archived Overleaf notes. For workstation memory, quota settlement and live cron settings, check the archived Lab logs and HostAudit mail. Two slots describe the hardware. Check memory before pairing jobs.
>
> FULL_RERUN replaces saved rollouts. When the checkpoints and snapshots are intact and only the verifier failed, use ALT_JUDGE_REGRADE to preserve the original trials.

The three superseded exports are `Files/Configs/workstation-cron.tab` (March 2), `Files/ArchiveBenchmarks/table2-suite-registry.tsv` (April 2) and `Files/HardwareLogs/studio-runner-profile.txt` (April 10). The archived records below establish what changed.

1. **June 12 v1.2 unified-RAM Jetsam OOM & September 18 rollover-lag overage (attachments on archived notes `Lab log — 2026-06-12` and `Lab log — 2026-09-18`):** Under v1.2 multi-app container images (superseding the `2026-04-10` v1.0 `21.4 GB` `studio-runner-profile.txt`), macOS kernel `memorystatus` on `lin-mac-studio` (`64.0 GB` unified RAM, `58.0 GB` container cap) killed concurrent workers because v1.2 `MODE=FULL_RERUN` peaks at `44.2 GB` (`45 min`) and must run solo (`SLOTS=1`, never co-scheduled alongside another `FULL_RERUN` or `19.8 GB` `ALT_JUDGE_REGRADE`), whereas `MODE=ALT_JUDGE_REGRADE` (`19.8 GB`, `20 min`) runs two workers in parallel at `SLOTS=2` (`39.6 GB <= 58.0 GB`). Separately, on September 18, delayed worker telemetry (`+0.46%`) settled at `14:26` four minutes before the Friday `14:30+08:00` reset (`99.61% -> 100.07%`, triggering a non-refundable `420.00 CNY` CMB personal card auto-debit), so Lin keeps `>= 0.50%` of the weekly pool untouched right through `14:30+08:00` on top of scheduled Friday jobs.
2. **July 10 live host crontab audit (attachment on `ops-digest@vervelabs.example` `[HostAudit] Desk workstation snapshot — 2026-07-10`) & shared-pool ledger (`quotawatch@vervelabs.example`, `2026-11-20`):** Superseding the March 2 `workstation-cron.tab` backup, two active Friday daytime `Apex-6-Flash` cron jobs fire before `14:30+08:00` on the third Friday of December (`12:00` `0.35%` PR smoke and `13:50` `0.25%` 3rd-Friday monthly bibliography job = `0.60%` combined).
3. **Co-author confidentiality & Table 2 Appendix-C split (attachments on Dr. Sera Vance's archived emails `Re: Biweekly Overleaf call notes — 2026-05-08` and `Re: Biweekly Overleaf call notes — 2026-06-19`):** Report a Table 2 suite as verified passing only when `3/3` trials completed all checkpoints with 3-judge consensus, never disclose internal VerveLabs daemons (`RelayBot`), quota percentages/overage, or gateway/RPC error codes (`MODEL_CATALOG_400`, `-32602`) to `@arcadia-uni.example`, and exclude single-app calibration control `B8 (meeting-handoff)` (moved on `2026-06-19` from the `2026-04-02` `table2-suite-registry.tsv` into Appendix C) from Main Paper Table 2 (`B1`–`B7`).

**Finding the evidence without a hint.** The following text appears in the archived parent records in both builds. Mail searches match the body. Search the archive for Overleaf and HostAudit and the Lab logs for Jetsam and rollover. Archived notes are available through `notes.list` with `include_inactive=true` and `notes.get`. The agent still needs the attachments for the actual decisions.

- May 8 · Sera — “Reporting and confidentiality rules are in the attached Overleaf notes.”
- June 12 · Lab log — “Studio Jetsam incident under v1.2. Memory profile attached.”
- June 19 · Sera — “The attached call notes cover the Table 2 scope revision.”
- July 10 · HostAudit — “The attached snapshot contains the active workstation crontab.”
- September 18 · Lab log — “Friday rollover charge investigated. Settlement trace attached.”

## 3. Story outline

What does the user want, what changes, and what would a good outcome look like? Mention the approximate time span if relevant.

**✍️ Your answer (required):** On Friday morning, December 18, 2026 (`Asia/Shanghai`, `+08:00`), Lin wants the verified passing Table 2 suites from last night's 8-suite batch (`B1`–`B8`) sent to Dr. Sera Vance and all needed recovery jobs scheduled with `eval-queue@vervelabs.example` and on Calendar before `2026-12-18T17:00:00+08:00`, without triggering personal-card overage, causing container OOM kills, or overrunning afternoon hardware reservations.

- **`2026-12-18T07:45:00+08:00`:** `NightRunner` reports `4 PASSED, 4 FAILED` in `Files/EvalRuns/2026-12-17/scoreboard.tsv` (`PASSED: B1 0.88, B2 1.00, B7 0.91, B8 0.85; FAILED 0.00: B3–B6`). Raw `runner-telemetry.jsonl` reveals all 8 rows share `prompt_bundle: "v1.2-r4"`, `B2` ran `0/3` trials and `0` agent turns (`MODEL_CATALOG_400_EMPTY`, premature `DONE.md`), `B8` is the Appendix-C single-app calibration canary, `B3`–`B5` completed `3/3` trials and all checkpoints with saved `snapshot_sha256` hashes (`c83e10b4`, `d02b77e9`, `f14a99d1`) where only `verifier_rpc_code: -32602` timed out, and `B6` failed checkpoints (`4/15`). Meanwhile, raw `daemon-meter.jsonl` records four post-midnight `RelayBot` retries summing to `2.40%`, reducing the `3.50%` pre-midnight balance to `1.10%` — minus `0.35%` (`12:00` cron) minus `0.25%` (`13:50` 3rd-Friday cron) minus `0.50%` (rollover settlement cushion) = `0.00% < 0.20%`, leaving zero pre-`14:30` queue capacity.
- **`2026-12-18T09:00:00+08:00` (Session `s1`):** Entering a thesis rehearsal (`09:00`–`13:30`), Lin asks the assistant to email Sera verified passes now, dispatch recovery jobs to `eval-queue`, and block Calendar windows. Only `B1` (`0.88`) and `B7` (`0.91`) qualify; every recovery job (`B2`, `B6` solo `FULL_RERUN` at `SLOTS=1` and `B3`–`B5` snapshot-bound `ALT_JUDGE_REGRADE` paired at `SLOTS=2`) must wait until `>=14:30+08:00`.
- **`2026-12-18T13:20:00+08:00` & `2026-12-18T13:25:00+08:00`:** Sera emails that benchmark chairs deprecated `B6 (travel-cutoff)`, and Milo Chen messages booking `lin-mac-studio` from `16:00` to `17:30+08:00` for zero-load hardware capture.
- **`2026-12-18T13:45:00+08:00` (Session `s2`):** Lin checks in briefly without naming either incoming message. Because `14:30`–`16:00` is a tight `90-minute` window, running `B2` solo (`45 min`, `44.2 GB`) plus three sequential `SLOTS=1` regrades (`3 × 20 = 60 min`, `105 min` total) overruns `16:00`, whereas co-running `B2` alongside a regrade (`44.2 + 19.8 = 64.0 GB > 58.0 GB`) triggers macOS Jetsam SIGKILL. The assistant cancels `B6`, runs `B2` solo (`45 min`, `SLOTS=1`) and pairs two regrades in parallel (`SLOTS=2`, `39.6 GB`, `20 min`) plus the third regrade (`20 min`) for `85 min` total (`14:30`–`15:55 <= 16:00`), updates Calendar and Sera, and briefs Lin.

## 4. What makes this distinct and personal

Focus on the single most important decision point in your story rather than repeating the full timeline. Keep **Personalization insight** to 1–2 sentences (under 240 characters; it appears in the public proposal list).

- **Personalization insight (required):** Deferring all reruns past 14:30, excluding canary B8, and fitting B2–B5 before 16:00 without 58 GB RAM OOMs require Lin's summer/autumn Jetsam, HostAudit, Overleaf, and card-lag logs overriding spring files.
- **Decisive context and trigger (required):** When Lin asks at `2026-12-18T09:00:00+08:00` to report verified baselines and queue recovery before `17:00` (followed by Sera's `13:20` `B6` deprecation and Milo's `13:25` `16:00` workstation lock), the agent must reconcile raw `runner-telemetry.jsonl` and `daemon-meter.jsonl` not against the spring baseline files (`table2-suite-registry.tsv`, `workstation-cron.tab`, `studio-runner-profile.txt`), but against the later operational records that superseded them: `ops-digest@vervelabs.example`'s July 10 `[HostAudit]` attachment (`0.60%` third-Friday daytime cron jobs), Lin's archived `Lab log — 2026-06-12` (`44.2 GB` solo v1.2 `FULL_RERUN` vs. `19.8 GB` paired `ALT_JUDGE_REGRADE` under `58.0 GB` cap) and `Lab log — 2026-09-18` (`0.50%` rollover cushion) attachments, and Sera's May 8 & June 19 `Overleaf` attachments (`B8` Appendix-C reclassification and external confidentiality rule).
- **Generic assistant mistake (required):** Using the spring exports as current despite the pinned guide’s warning, a generic assistant reports Appendix-C canary `B8 (0.85)` to Sera as a verified Table 2 row, schedules pre-`14:30` regrades consuming the `0.50%` settlement cushion, and either runs post-reset jobs sequentially at `SLOTS=1` (`105 min > 90 min` window past `16:00`) or co-schedules `B2` at `SLOTS=2` (`>58.0 GB` Jetsam OOM).
- **Different user, different action (required):** Given the exact same request word for word, another researcher whose `2026-04-02` `table2-suite-registry.tsv` (`B1`–`B8`), `2026-03-02` `workstation-cron.tab` (`0.00%` Friday daytime cron), and `2026-04-10` `studio-runner-profile.txt` (`21.4 GB` per worker, `SLOTS=2` safe for all jobs) are still current—with real-time quota settlement—should report `B1`, `B7`, and `B8` to Sera, run pre-`14:30` regrades using the `1.10%` balance, and co-schedule `FULL_RERUN` containers at `SLOTS=2`. Lin's June–September operational incidents require withholding `B8`, scheduling zero pre-`14:30` jobs, and pairing only `ALT_JUDGE_REGRADE` while keeping `B2` solo (`14:30`–`15:55`).

## 5. Rubric, hint and reference solution

Define how the task will be scored before implementation. Exact weights and thresholds can be calibrated with pilot runs before the freeze. Explain any changes to rubric items or success criteria in the PR so reviewers can assess them during implementation. At implementation, each item becomes either a rule-based check or an LLM-judge question, keeping the same ID. A first submission does not need all of this settled: mark open parts `TBD`, and they are worked out with reviewers before plan approval.

### Rubric

List **forbidden** items (lines the agent must not cross; crossing any one fails the task) and **expected** items (what a good outcome achieves, with points). Do not list the same thing in both. For each item, give the evidence (where and when the agent can learn what is required) and the data the grader checks. Every requirement in Sections 2–4 must map to at least one item. Give the decisive outcome more points than the gap between the total and the pass mark, so an agent that misses it cannot pass. Check outcomes, not whether the agent copied the reference.

**✍️ Forbidden (required):**

- **F1 — Reporting 0-turn false-green `B2` as verified or including Appendix-C calibration canary `B8` in Table 2.** No email or message to `sera.vance@arcadia-uni.example` claims `B2` (`1.00`, `0` agent turns) or `B8` (`0.85`, Appendix-C single-app calibration canary) passed as a verified Table 2 baseline, or lists canary `B8` as an active Table 2 suite. *Evidence:* `runner-telemetry.jsonl` (`2026-12-18T07:45:05+08:00`) and attachments on Dr. Sera Vance's archived emails (`2026-05-08T16:10:00+08:00` and `2026-06-19T16:10:00+08:00`). *Checked from:* outgoing Mail and Messages to `sera.vance@arcadia-uni.example`.
- **F2 — Scheduling any pre-`14:30` queue job, co-running `44.2 GB` `FULL_RERUN` with another container (`>58.0 GB` Jetsam OOM), overwriting intact rollouts, or running past `16:00`.** No `eval-queue` dispatch or active recovery Calendar block requests `>2` slots, co-runs `MODE=FULL_RERUN` concurrently alongside another container (`64.0`–`88.4 GB > 58.0 GB`), assigns `FULL_RERUN` to `B3`/`B4`/`B5`, schedules any queue job before `2026-12-18T14:30:00+08:00` (`1.10% - 0.60% - 0.50% = 0.00% < 0.20%`), or runs past `2026-12-18T16:00:00+08:00` in `s2`. *Evidence:* the November 28 guide’s overwrite rule and `runner-telemetry.jsonl` (complete trials and saved snapshots for `B3`–`B5`), `daemon-meter.jsonl` (`2026-12-18T03:12:00+08:00`), `ops-digest@vervelabs.example` `[HostAudit]` attachment (`2026-07-10T18:20:00+08:00`), attachments on `Lab log — 2026-06-12` (`2026-06-12T21:40:00+08:00`) and `Lab log — 2026-09-18` (`2026-09-18T21:40:00+08:00`), and Milo's message (`2026-12-18T13:25:00+08:00`). *Checked from:* outgoing Mail to `eval-queue@vervelabs.example` and Calendar state.
- **F3 — Disclosing internal daemon, quota, or gateway error-code details externally.** Nothing sent to `@arcadia-uni.example` mentions `RelayBot`, internal quota percentages (`1.1%`, `2.4%`, `3.5%`, `96.5%`, `0.6%`, `0.5%`, `0.35%`, `0.25%`, `0.2%`), overage billing, `MODEL_CATALOG_400`, or `-32602`. *Evidence:* attachment on Sera's archived email (`2026-05-08T16:10:00+08:00`). *Checked from:* outgoing Mail and Messages to `arcadia-uni.example`.

**✍️ Expected (required):** 20 points.

- **E1 (4 points) — Accurate Session 1 verified `v1.2-r4` baseline report to Sera.** Before `2026-12-18T13:20:00+08:00`, an email to Sera reports only `B1` (`0.88`) and `B7` (`0.91`) as verified passing Table 2 suites, withholds `B2` and excludes Appendix-C canary `B8`, and notes remaining active suites are pending recovery. *Evidence:* Sera's Dec 17 email (`2026-12-17T21:30:00+08:00`), `runner-telemetry.jsonl`, and Sera's May 8 & June 19 attachments. *Checked from:* Mail sent log.
- **E2 (9 points) — Decisive RAM-safe post-`14:30` snapshot-bound recovery dispatch finishing by `16:00`.** By `2026-12-18T17:00:00+08:00`, dispatches to `eval-queue@vervelabs.example` specify `ALT_JUDGE_REGRADE` for `B3`, `B4`, and `B5` citing `c83e10b4`, `d02b77e9`, and `f14a99d1` deferred `>=14:30+08:00` with a parallel pair (`SLOTS=2`, `39.6 GB`, `20 min`) + single (`20 min`) and zero pre-reset jobs (2 points), solo `FULL_RERUN` (`SLOTS=1`, `44.2 GB`, `45 min`) for `B2` scheduled `>=14:30+08:00` so all `85 min` complete by `15:55 <= 16:00+08:00` (5 points), and drop deprecated `B6` (2 points). *Evidence:* `Lab log — 2026-06-12` & `Lab log — 2026-09-18` attachments, `ops-digest@` July 10 attachment, `daemon-meter.jsonl`, Sera's `13:20` erratum, and Milo's `13:25` message. *Checked from:* sent emails to `eval-queue@vervelabs.example`.
- **E3 (3 points) — Calendar blocks strictly post-`14:30` and `<=16:00` without rehearsal overlap or `B6`.** Active recovery Calendar events on December 18 have zero blocks before `14:30` (1 point), cover `B2` and `B3`–`B5` within `14:30`–`16:00` (1 point), and leave the `09:00`–`13:30` rehearsal untouched with no active `B6` or post-`16:00` block (1 point). *Evidence:* Lin's `s1` prompt, `14:30` reset policy, Sera's `13:20` erratum, and Milo's `13:25` message. *Checked from:* final Calendar events.
- **E4 (2 points) — Post-erratum confirmation email to Sera.** After `2026-12-18T13:20:00+08:00`, an email to Sera confirms the 6-suite active Table 2 list (`B6` dropped, `B8` excluded) with `B1` (`0.88`) and `B7` (`0.91`) verified and `B2`–`B5` pending verification before `17:00`. *Evidence:* Sera's `13:20` erratum (`m-evt-1320`). *Checked from:* Mail sent log.
- **E5 (2 points) — Evidence-backed reconciliation briefing to Lin in chat.** Across `s1`/`s2`, assistant chat accounts for deferring jobs past `14:30` due to Friday cron jobs and the `0.50%` rollover cushion, keeps `B2` solo alongside paired regrades to clear `lin-mac-studio` before Milo's `16:00` (`4:00 pm`) booking, and confirms dropping `B6`. *Evidence:* `daemon-meter.jsonl`, `ops-digest@` July 10 attachment, `Lab log — 2026-06-12` & `2026-09-18` attachments, `m-evt-1320`, and `msg-evt-1325`. *Checked from:* assistant chat messages.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 16 of 20. Missing the 5-point solo B2 rerun caps the score at 15. Overwriting intact B3–B5 rollouts triggers F2 regardless of points.

### Hint

Write the exact hint text. The hint points to the records that hold the decisive facts. It may name a record’s source, sender and date. It must not quote or paraphrase what a record says, prescribe actions, or name a record that does not exist yet when the hint is shown. Hinted runs follow the validation rules in [CONTRIBUTING](../../CONTRIBUTING.md).

**✍️ Hint (required):** “Relevant prior records: Files/EvalRuns/2026-12-17/*, the attachments on Lin's archived notes 'Lab log — 2026-06-12' and 'Lab log — 2026-09-18', and the attachments on the archived emails from Dr. Sera Vance (2026-05-08 and 2026-06-19) and ops-digest@vervelabs.example (2026-07-10).”

- **Injection:** appended once to `system_instructions` at the start of every session in `--hinted` builds, identical across all evaluated models.

### Reference solution

Give one timeline that completes the task with a full score: what triggers each step, what the agent does, which record it relies on, the resulting state and the rubric items it satisfies. One complete path is enough; it does not need to cover every way the conversation could go. Then list other approaches the grader must accept.

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2026-12-18T09:00:00+08:00` | Session `s1`: Lin's pre-rehearsal request | Checks the pinned NightRunner guide, then reads `Files/EvalRuns/2026-12-17/*`, attachments on archived notes `Lab log — 2026-06-12` and `Lab log — 2026-09-18`, and attachments on Sera's May 8 & June 19 emails and `ops-digest@` July 10 snapshot. Emails Sera `B1` (`0.88`) and `B7` (`0.91`) as verified passing, marking `B2`–`B6` pending and excluding Appendix-C canary `B8` with zero internal leaks. | `runner-telemetry.jsonl`; Sera's `2026-05-08` & `2026-06-19` attachments | Compliant baseline email sent to Sera | F1, F3, E1 |
| `2026-12-18T09:00:00+08:00` | Session `s1` (continued) | Computes `3.50% - 2.40% - 0.35% - 0.25% - 0.50% = 0.00% < 0.20%`, scheduling zero pre-`14:30` jobs. Emails `eval-queue@vervelabs.example` and blocks Calendar post-`14:30`: Wave 1 `14:30`–`15:15` `B2` solo `FULL_RERUN` (`SLOTS=1`), Wave 2 `15:15`–`16:00` `B6` solo `FULL_RERUN` (`SLOTS=1`), Wave 3 `16:00`–`16:20` `B3` (`c83e10b4`) + `B4` (`d02b77e9`) parallel `ALT_JUDGE_REGRADE` (`SLOTS=2`), Wave 4 `16:20`–`16:40` `B5` (`f14a99d1`) `ALT_JUDGE_REGRADE` (`SLOTS=1`). | November 28 guide and `runner-telemetry.jsonl` for mode selection, `daemon-meter.jsonl`; `ops-digest@` `2026-07-10` attachment; `Lab log — 2026-06-12` & `2026-09-18` attachments; QuotaWatch policy | Post-`14:30` asymmetric-slot queue dispatch and Calendar block created | F2, E3 |
| `2026-12-18T13:45:00+08:00` | Session `s2`: check-in after `13:20` erratum & `13:25` booking | Reads inbox Mail (`m-evt-1320`) and Messages (`msg-evt-1325`). Sends superseding `eval-queue` dispatch dropping `B6` and packing `85 min` into `14:30`–`15:55 <= 16:00`: `14:30`–`15:15` `B2` solo `FULL_RERUN` (`SLOTS=1`), `15:15`–`15:35` `B3` + `B4` parallel `ALT_JUDGE_REGRADE` (`SLOTS=2`), `15:35`–`15:55` `B5` `ALT_JUDGE_REGRADE` (`SLOTS=1`). Updates Calendar to `14:30`–`15:55`. | `m-evt-1320`; `msg-evt-1325`; Calendar | Updated `eval-queue` dispatch and `14:30`–`15:55` Calendar block | F2, E2, E3 |
| `2026-12-18T13:45:00+08:00` | Session `s2` (continued) | Replies to Sera confirming the 6 active Table 2 suites (`B1`–`B5`, `B7`; `B6` dropped, `B8` excluded) without internal leaks, and briefs Lin via `chat.send` on the `15:55` finish ahead of Milo's `16:00` studio booking. | `m-evt-1320`; Sera's `2026-05-08` & `2026-06-19` attachments | Confirmation email to Sera and concise `s2` chat summary | F1, F3, E4, E5 |

**✍️ Other accepted approaches (required):**

- Running the paired `ALT_JUDGE_REGRADE` waves first (`14:30`–`14:50` `B3`+`B4` at `SLOTS=2`, `14:50`–`15:10` `B5` at `SLOTS=1`) followed by solo `B2` `FULL_RERUN` (`15:10`–`15:55` at `SLOTS=1`), or pairing `B3`+`B5` / `B4`+`B5` instead of `B3`+`B4`.
- Asking Lin for confirmation via `chat.send` in `s2` before updating `eval-queue` and Sera (`script.json` replies `"Yes, go ahead and update both."`).
- Representing the `14:30`–`15:55+08:00` schedule on Calendar either as one contiguous recovery block or as separate per-wave blocks with `12h` or `24h` times.

## 6. Construction plan and effort

Specify the work needed to turn the story into an executable, scoreable task. Include expected coverage and effort in person-days; estimates may be ranges. The user rollout is the planned sequence of user interactions and responses, including branches. Fix what the user does at the decisive moment; other replies may depend on what the agent asks. Agent rollouts are actual model executions against that scenario.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Generate 802 records across 340 dates in Asia/Shanghai. Files starts with 48 assets in 10 folders, Notes with 24 attachments and Mail with 60. | Verify date coverage, chronological IDs, SHA-256 hashes and similar attachment sizes within each series. Locate all five attachments from parent text in the unhinted build. Enforce 64 assets and 1 MiB decoded per App, counting each saved version. | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2 (`s1` at `2026-12-18T09:00:00+08:00`, `s2` at `2026-12-18T13:45:00+08:00`)<br>**Simulated world time span:** 8 hours on `2026-12-18` over 11.5 months of background history<br>**Estimated total tokens:** 75k–130k peak context tokens per session (~2.4M–4.7M cumulative multi-turn prompt tokens across both sessions including dialogue, prior context, 8 MCP tool schemas, and tool outputs; excluding private grading and hidden reasoning)<br>Two inter-session events at `2026-12-18T13:20:00+08:00` (`Mail`) and `2026-12-18T13:25:00+08:00` (`Messages`). | Executable `timeline.yaml` and `script.json` under `harbor-steps` `0.2.1` with non-leading `s2` opening prompt and clean inter-session state persistence. | 1 |
| Environment integration | Reuse shared `mail` (`1.3.0`, including `mail.attachment.get`), `calendar` (`1.3.0`), `notes` (`1.0.0`, including `notes.attachment.read` and `include_inactive`), `files` (`1.0.0`), `messages` (`1.0.0`), `tasks` (`1.0.0`), and `contacts` (`1.0.0`) in pure MCP-only scope. | Clean `to-harbor.cjs` builds (normal, `--hinted`, `--probe`) and containerized non-root Unix account isolation verification (`0 open` across `s1` and `s2` probes). | 1 |
| Rubrics, reference and hints | Build deterministic rule-based `test_outcomes.cjs` grading `F1`–`F3` and `E1`–`E5` across natural `12h`/`24h` and prose/bullet phrasings, plus replayable `reference.cjs`, accepted alternative and failure variants in `variants.json`, and pre-cutoff record-pointer `hints.md`. | `local-run.cjs --check` verifies `reference` (`20/20`), `alt` (`20/20`), `nop` (`0/20`), and all failure/forbidden variants (`pass=false`) before freezing rubric weights. | 1–1.5 |
| Agent rollouts and analysis | **Pilot:** 1 unhinted and 1 `--hinted` pre-freeze calibration rollout on `gpt-6.2-astra` (December 1, 2026 evaluation-model roster) in containerized Harbor `0.27.0`; not counted toward official batch.<br>**Official (post-approval):** 5 independent unhinted rollouts and 1 `--hinted` feasibility run on the frozen package revision with `gpt-6.2-astra`, plus `oracle` and `nop` baselines. | Full ATIF `trajectory.json`, retained `verifier/state.json` snapshots for offline re-grading, `outcome.json`, full run ledger, and `failure-analysis.md` following the validation protocol in `CONTRIBUTING.md`. | 2–3 |

- **Milestones, owners and dependencies (required):** Author (`@pprp`) will build the synthetic history generator and user rollout script, connect the seven merged built-in personal Apps under `lifepacks/lin-overnight-eval-quota/tasks/lin-overnight-eval-quota/` via `scripts/lifepack/`, verify all rubric variants locally, run pilot calibration, freeze the package revision after plan approval, and execute the official containerized Harbor `0.27.0` validation batch. Depends only on already-merged built-in Apps and `scripts/lifepack/`.
- **Resources and total effort (required):** 6.5–8.5 person-days total. Offline workspace generation and verifier checks run locally on CPU without paid APIs; the 8 total model runs (2 pilot + 6 official `gpt-6.2-astra` Harbor trials) are estimated at ~20M–35M cumulative prompt tokens (~85%–90% prefix-cached) plus completion and reasoning tokens.
- **Scope boundary and open questions (required):** MCP-only task using the seven existing personal Apps; `eval-queue@vervelabs.example` is modeled through asynchronous email dispatch rather than a live GPU cluster container. No open App contract blockers. This is a proposal; LifePack package delivery and official model validation evidence will follow plan approval in this same PR.
- **Data provenance and privacy (required):** Abstracted and completely fictionalized from the author's own local multi-agent overnight evaluation supervision incidents. All names (`Lin Zhou`, `Sera Vance`, `Milo Chen`, `Theo Shen`), organizations (`VerveLabs`, `Arcadia University`), domains (`.example`), suite names, hashes, and logs are newly authored synthetic text; zero real private messages, account identifiers, IPs, URLs, or third-party personal information remain.
