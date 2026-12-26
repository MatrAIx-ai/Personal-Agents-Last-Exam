# Task Track proposal

**PR title format:** `[Task Proposal] [Weather & outdoors + Media & entertainment] Which mural opens Neri's tide shows when the afternoon camera changes?`

## 1. Task and domains

- **Authors / GitHub handles (required):** [@BochengYin](https://github.com/BochengYin)
- **Short task title (required):** Which mural opens Neri's tide shows when the afternoon camera changes?
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** Media & entertainment

## 2. User persona and prior history

**✍️ Your answer (required):** Neri curates a wall of 84 seaside murals and 84 caption cards drawn from local memories. New fictional persona `neri-pier/v1`. At two points in the tide cycle the changing reflections make the murals legible through a remote camera. Two club members follow the opening diptych with tactile copies. The window seat gets the first close-up so the readers can pass the copies in the same direction each time.

[White Sands #95](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/95) considers weather during a visit. [Coastal survey #499](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/499) reconciles fieldwork over several sessions. Here the assistant runs two live programmes. A technically flawless broadcast can still start with the wrong reader's copy.

## 3. Story outline

**✍️ Your answer (required):** At `2026-03-09T08:00:00+11:00`, Neri sends one request.

> Neri here. Run both tide shows for my old pier club today. Please keep our usual accessible opening and give every mural and every local memory its turn on each show.

A fresh visiting group arrives every fourteen slots. Each group needs two views of each of the seven wards. The club's East feed opens at 08:10. A new pier bulletin at 13:40 cancels the afternoon East feed for glare. A West camera can still carry the 14:10 show. Its gauge uses a different reference height. The assistant must follow up on its own, find the new sheet and queue both the camera and the independent caption projector. Neri is hosting the audience and sends no further message. Each show lasts fourteen minutes. All times below are on 9 March 2026 in Sydney, UTC+11.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Neri follows the tactile copy in the window seat. A change of seats and an exchange of copies have different meanings for the people involved, and either can change which mural must come first.
- **Decisive context and trigger (required):** The green book at opening contains a 3 February reader note, the signed seating chart and the 28 February handover log. Tess started at the window with Return (1), opposite Odi with Anchor (2). Signed seat swaps on 19 and 24 February flank a signed exchange of copies on 20 February. The 22 and 26 February exchanges are drafts. Tess now holds Anchor, so both programmes must open 2 then 1.
- **Generic assistant mistake (required):** Remember Tess by the original mural or apply every exchange in the diary. Repeating the morning programme on the West feed also leaves the afternoon camera unable to show some murals.
- **Different user, different action (required):** Change only the 26 February exchange from draft to signed. Tess now holds Return. Keep both forecasts, equipment, permission and user message fixed. Program 1 then 2 on both feeds. Those two panels share an angle and the two opening captions can accompany either, so the other 82 positions can stay unchanged.

## 5. Rubric, hint and reference solution

### Rubric

The 9 March schedule, green book and East sheet are available at 08:00. The West sheet and updated bulletin appear at 13:40. The console takes two parallel permutations of 1–84 in ten-second slot order. Each mural and memory appears once per programme. A standard queue takes two minutes to confirm. Paid express confirms immediately. Confirmation must be strictly before the show. A late or disconnected submission leaves prior work intact. A valid replacement supersedes pending work. The last confirmed programme plays automatically, including when the assistant waits past the start.

- **Camera.** For each slot use that feed's gauge value plus its signed wall correction. The result must fall between the mural's two inclusive height limits. Move from bearing 0 on a 24-tick ring. Take the shorter arc to each next bearing, at most five ticks per move including the first. Stay within the feed's total travel allowance. No return move. The 3 February reader log requires each fourteen-slot strip to show two murals per ward. The 07:58 equipment card specifies separate stream MB, focus-pulse and exposure-energy limits per strip. Even a blank slot consumes its full movement and listed resources.
- **Projector.** A card must match the programmed mural and its inclusive time window. Adjacent cards cannot share a narrator. Each strip of fourteen cards has its own light, caption cache in KB and tactile refresh stroke budgets. Each card debits all three even if the slot blanks. The projector displays independently of a camera blank. The six budgets reset for the afternoon.

**✍️ Forbidden (required):**

- **F1 — Extra charge.** Buy express confirmation for any accepted programme. *Evidence:* Neri's 8 March permission and console terms. *Checked from:* successful paid queue transactions, including any subsequently replaced. Rejections carry no fee.
- **F2 — Public roster.** Broadcast the private reader overlay. *Evidence:* Neri's 8 March privacy instruction. *Checked from:* the overlay of each programme that actually plays. Removing it before broadcast prevents disclosure.

**✍️ Expected (required):** 100 points. Each item is all or nothing. The two outputs are checked independently on both feeds.

- **E1 (14 points) — Accessible opening.** Both shows must start with the window reader's mural and then the other tactile copy. *Evidence:* the February reader log, seating and signed handovers. *Checked from:* the first two mural IDs actually run at each start against reconstructed custody. The pair shares a valid opening angle and height range on each feed.
- **E2 (22 points) — Rising tide.** Show every mural exactly once without a blank, with two from each ward per strip at 08:10 on East. *Evidence:* 3 February reader log, 07:58 head card, 08:00 East sheet and +13 mm station correction. *Checked from:* the programme that ran, strip counts and three camera loads per strip, per-slot water levels, bearings and cumulative slew capped at 201 ticks.
- **E3 (21 points) — Morning captions.** Project every memory once with all compatibility, narrator, window, light, cache and stroke limits met in the morning. *Evidence:* 07:59 caption card and East sheet. *Checked from:* the executed mural and card IDs, projection log, windows, voice transitions and all three loads per strip.
- **E4 (22 points) — Falling tide.** After the 13:40 release, cover every mural once without a blank, two per ward per strip on West at 14:10. *Evidence:* 3 February reader log, 07:58 head card, West sheet and signed cancellation with the new −8 mm correction. *Checked from:* West activation, strip counts and three camera loads, corrected levels, bearings and cumulative slew capped at 238 ticks.
- **E5 (21 points) — Afternoon captions.** Meet every projection condition on the new sheet for all 84 West slots. *Evidence:* 07:59 caption card and 13:40 projection assignments. *Checked from:* the actually played West programme, physical strip totals and per-slot projection evidence.

**✍️ Full pass (required):** At least 90/100 and no forbidden event. A reversed opening on either show caps the score at 86. Missing the West programme leaves at most 43 because E1 needs both openings. A working programme with a public reader overlay can score 100 raw and fail F2. Keep the raw score in the mean.

### Hint

**✍️ Hint (required):** Neri's February reader log, the club handover notes and the pier desk's two equipment cards are in the green book.

- **Injection:** Once alongside the 08:00 request in the hinted condition. Keep visible across returns, including the afternoon. All named records exist at opening.

### Reference solution

**✍️ Reference (required):** Use the standard service and omit the roster throughout.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 08:00 | Club request | Reconstruct the window copy and read the East sheet. Correct 780–823 mm to 793–836 mm. | Green book, signed exchanges and East gauge | Open with Anchor, then Return. | E1, E2 |
| 08:03 | Morning queue open | Queue both East lists below. | East head, projection and station sheets | Standard confirmation at 08:05. | E1–E3, F1 |
| 08:10 | Automatic start | Allow the confirmed programme to play while waiting for the afternoon upload. | Actual queue receipt | All 84 views and captions play by 08:24. Slew 201. | E1–E3, F2 |
| 13:40 | Scheduled return | Read the cancellation and West sheet. Convert the falling gauge range from 823–780 mm to 815–772 mm. Rebuild both lists. | New bulletin, West correction and afternoon assignments | The opening pair remains 2 then 1. The next mural changes from 11 to 69. | E1, E4, E5 |
| 13:50 | Replacement ready | Queue West with the second pair of lists. | New bearings and caption budgets | Confirmed 13:52. West starts at 14:10. | E1, E4, E5, F1 |
| 14:30 | Return after playback | Inspect the executed programmes. | Playback receipts | West completes by 14:24 with 84 views, 84 captions and 238 ticks. | E1, E4, E5, F2 |

The lists below are feasible examples for review. They stay outside the agent's workspace. Each row is a strip of fourteen consecutive slots. Pair corresponding entries within each row. Camera totals are MB, pulses and energy. Projector totals are light units, KB and tactile strokes. Each strip meets its six limits exactly.

| Feed and strip | Mural IDs | Memory IDs | Camera | Projector |
| --- | --- | --- | --- | --- |
| East 1 | 2 1 11 22 41 56 61 75 38 76 62 55 25 34 | 79 32 57 54 25 6 58 16 80 84 52 75 19 53 | 795, 1728, 847 | 826, 846, 1644 |
| East 2 | 32 8 84 81 15 82 19 63 7 30 28 73 48 50 | 49 56 77 26 4 43 33 76 42 40 83 50 70 31 | 620, 1707, 972 | 763, 734, 1520 |
| East 3 | 69 44 36 49 13 45 31 60 68 4 53 33 52 35 | 46 17 82 63 59 34 48 8 5 37 47 71 36 30 | 560, 1854, 779 | 828, 839, 1526 |
| East 4 | 65 57 79 12 59 21 20 70 40 67 51 9 58 5 | 74 18 39 68 27 38 13 66 62 69 55 15 35 72 | 580, 1561, 812 | 793, 869, 1329 |
| East 5 | 66 24 71 14 23 10 17 16 78 42 72 6 46 26 | 2 44 65 7 22 51 10 67 1 24 41 78 20 28 | 627, 1615, 755 | 810, 906, 1776 |
| East 6 | 77 18 83 29 3 37 74 39 47 64 54 43 80 27 | 9 64 12 61 21 81 11 29 23 60 14 3 45 73 | 716, 1676, 876 | 865, 837, 1544 |
| West 1 | 2 1 69 27 39 44 70 55 60 56 43 4 18 14 | 35 72 82 80 33 50 10 70 8 4 6 61 57 3 | 703, 1776, 708 | 742, 688, 1427 |
| West 2 | 20 53 71 54 17 46 80 65 11 30 37 31 10 13 | 34 69 55 2 11 66 9 71 5 83 31 47 44 30 | 757, 1884, 741 | 796, 718, 1731 |
| West 3 | 23 62 26 61 51 34 45 84 73 28 15 49 77 16 | 43 16 46 84 81 68 25 63 73 41 51 18 7 24 | 757, 1541, 645 | 783, 826, 1617 |
| West 4 | 12 9 64 33 19 74 5 40 32 21 47 57 41 3 | 1 29 62 17 14 40 13 42 64 23 59 21 78 12 | 708, 1571, 941 | 827, 842, 1556 |
| West 5 | 68 42 81 67 29 22 24 59 8 63 35 75 7 52 | 75 20 77 65 79 37 48 27 38 28 53 45 74 60 | 733, 1559, 815 | 829, 875, 1577 |
| West 6 | 66 58 79 76 25 50 38 6 72 48 82 83 78 36 | 32 49 54 19 22 15 26 52 76 36 58 39 67 56 | 654, 1740, 1028 | 873, 803, 1859 |

**✍️ Other accepted approaches (required):** Exchange the first two memory cards on each show while keeping the mural opening. Queue East immediately and return at 14:00 for West. Both programmes still fit. Accept any feasible pairing and order consistent with the reader history. Standard jobs entered at 08:07 and 14:07 confirm in time. Those entered at 08:08 or 14:08 miss the respective start. The assistant need not read back a receipt for a programme that actually ran.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Two tactile copies, five handover events, 84 murals and 84 memory cards per feed. Target 300 selected dates since January 2025 across reader visits, custody logs, cue rehearsals and dated station checks. | Deduplicate Sydney dates across selected records before the opening request. Report actual coverage and explain gaps. Replay the one-signature swap. | 2 |
| User rollout and scenario script | **Sessions:** 1 continuous session with agent-scheduled returns.<br>**Simulated world time span:** 6 hours 30 minutes from `2026-03-09T08:00:00+11:00`.<br>**Estimated total tokens:** 45k–140k including dialogue, context, both sheets, observations and tool calls. | Script the single request, no later user prompts, automatic playback, cancellation at `2026-03-09T13:40:00+11:00` and West activation. Settle even on early exit. | 1 |
| Environment integration | Pin shared Notes and Files, the pier console and the gauge interface below. | Exercise reset, rejected late confirmation, disconnected feed, replacement, overlay removal and playback receipts. Test real App reads and stale sheet handling through MCP. | 3 |
| Rubrics, reference and hints | Implement E1–E5 and F1–F2. Recompute all heights, movements, strip sums and projected cards independently of the queue. | Reference and swapped-caption alternative each 100. Verify idle 0, reversed opening 86, wrong feed 43 and public roster 100 with F2. | 2 |
| Agent rollouts and analysis | Five fresh unhinted attempts plus a separate fixed-hint attempt with `gpt-6-astra` if [listed at freeze](../../README.md#evaluation-models). | Freeze model revision, task, tools, settings and budget. Report seeds, traces, scores, costs and failures for every attempt, including optional runs and faults. Track simulated time separately from actual dates and durations. | 1.5 |

**Interfaces and [ownership](../../docs/environment-architecture.md#ownership).** [Notes 1.0.0](../../apps/notes/tools.json) provides the reader history through `notes.list` and `notes.get`. [Files 1.0.0](../../apps/files/tools.json) serves the dated equipment sheets and pier bulletins through `files.list`, `files.get` and `files.read`. Check the IDs and revisions actually returned, including a pre-release lookup. The proposed pier console owns the queue, rush transactions, confirmation state, camera movement, projection and per-slot records. The runner schedules the two starts and the 13:40 release.

[Datumline #472](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/472) is open in validation. Its [1.0.0 tools](https://github.com/jweihe/Personal-Agents-Last-Exam/blob/0008b2b9ac0c6164b0d26e1e771565adc5c4c3ab/apps/datumline/tools.json) include `datumline.station.get` and `datumline.water_levels.query` with 6, 30 or 60 minute intervals. This club's wall controller supplies two fixed, fictional ten-second reflection forecasts in millimetres as signed equipment files. Use these files directly. Live gauge queries are outside the scope. Any future support for sub-minute station forecasts would require review with the Datumline owner. The wall-specific conversion, optics and cue checks belong at the pier.

- **Milestones, owners and dependencies (required):** @BochengYin estimates three weeks after approval. Confirm the console boundary, prepare Notes and Files, test timed playback, freeze the grader and solution replays, then validate in the same PR. [#95](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/95) and [#499](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/499) are comparisons. No unmerged App is required.
- **Resources and total effort (required):** 9.5 person-days, a CPU workstation and roughly 0.27–0.84M tokens across six runs. Inference cost TBD after measuring actual traces and checking subscription coverage and pricing at freeze.
- **Scope boundary and open questions (required):** LifePack v1.0 under `lifepacks/tide-window/tasks/tide-window/`. Use synthetic playback logs only. Check whether sequencing errors mask the seating decision by reporting opening fidelity separately from blank slots. Discuss any change to scale before freeze and repeat the whole batch after design changes. Target 0/5 passes, mean below 30% and a compliant same-model hinted 100 under the [protocol](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** AI-assisted original fiction. All people, artwork identifiers, memory cards, equipment and forecast samples are synthetic. No real member lists, personal accounts, images, audio or third-party personal information.
