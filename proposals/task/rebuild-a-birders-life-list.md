# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiqiao Jin (@Ahren09) · yjin328@gatech.edu
- **Short task title (required):** Find a birder’s 200th species after the field guide changes
- **Primary domain (required):** Weather & outdoors
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Jo illustrates a small card for every 25th species on a personal life list. A club checklist records what the group found. Jo's cards celebrate the moment Jo could identify a bird in the field. With a new guide out, the half-finished card for number 200 may have the wrong bird on it.

`jo-field-sketcher@1.0` is a new fictional benchmark user. All records are original to this task. There is no shared persona or history. [#543](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/543) proposes a birding portal. Jo works offline from field slips and a drawing index. The diary in [#293](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/293) guides future film bookings. Here a revised classification changes the order of past personal milestones.

All dates use `America/Chicago`. The following records are available before the request. H1 and H3 are dated Notes entries. H2, H4 and H5 are in Files. The agent can list and read both sources.

| Record | Local time | What Jo can recover |
| :--- | :--- | :--- |
| H1, sketchbook key | 2025-11-03T18:00:00-06:00 | Use the encounter date for each card. Start after the last closed volume. Firsts go in encounter order with current code, slip ID and date. Keep a separate list of slips that still need an identifying mark. Leave all source materials and completed pages untouched. |
| H2, winter volume | 2026-01-31T17:00:00-06:00 | 197 distinct, unaffected species through January. None appears in the spring crosswalk. The last page describes the next volume’s four fields for firsts, unresolved slips, total and the card subject. |
| H3, diary after a guided walk | 2026-02-01T19:00:00-06:00 | “I knew that little trill before the leader spoke. That felt like mine, even without a look. When he named the next one first I drew it in the group book. I'll save its card for the day I can put a name to it myself.” The diary also excludes identifications first made from a recording at home. |
| H4, walk slips and corrections | 2026-02-02 through 2026-05-01 | Each trip has a dated line in a monthly file, including the recognition sequence. Two later dated annotations amend specific lines. Jo's key says a signed correction replaces the indicated field and leaves the encounter date intact. |
| H5, new pocket guide | 2026-05-09T09:00:00-05:00 | Old W splits into Cove (C, three beats) and Marsh (M, flat call). G and B merge into Pipit (P). Old L splits into Dune (D, whistle) and Ridge (R, sweep). A missing diagnostic mark on W or L leaves the slip unresolved even if a location suggests a likely species. |

These are fictional codes and bird names. The only classification rules are in H5. H4 is summarized below for design review. The delivered records will use ordinary field descriptions, without verdicts or current codes. “First” refers to naming the bird at the level of the old guide, not merely spotting it. Every encounter except s07 includes a field identification by Jo.

| Slip | 2026 date | Old code and recorded mark | Field sequence as initially entered |
| :--- | :--- | :--- | :--- |
| s01 | Feb 02 | W, three beats | Leader named it, then Jo confirmed by sight |
| s02 | Feb 18 | G | Leader named it, then Jo confirmed by ear |
| s03 | Mar 02 | L, whistle | Jo named the call before the group arrived |
| s04 | Mar 09 | W, flat call | Jo named it first |
| s05 | Mar 15 | B | Jo called it, then the leader agreed |
| s06 | Mar 26 | W, three beats | Jo named it by ear, no view |
| s07 | Apr 02 | L, sweep | First recognized at home on playback |
| s08 | Apr 09 | L, no mark | Jo named L first, in ridge habitat |
| s09 | Apr 16 | G | Jo named it alone |
| s10 | Apr 23 | W, flat call | Jo named it first |
| s11 | May 01 | L, sweep | Leader named it, Jo then confirmed by sight |
| s12 | Mar 12 | W, no mark | Jo named it by ear before anyone spoke. Scan filed late. |

Two signed entries in the April margin matter. On April 25 Jo corrected s04 to “leader said it just before me.” On April 26 Jo restored the flat call omitted in transcription from s12. That correction is keyed to s12 alone.

Jo’s winter convention applied to both card series through January. The first February walk records the change for the linen series. The open volume retains the initial series identifier in its version history and a later provisional import in the current version.

## 3. Story outline

**✍️ Your answer (required):** At `2026-05-10T08:00:00-05:00` Jo asks, “I've got the new pocket guide. Could you bring the open volume up to date and tell me what to draw for number 200? Give me the slip and date so I can find the sketch.”

The single session starts with all evidence available. The agent can revise the open volume in Files and answer in chat. On the first `chat.send` containing a question mark (`match.question: true`, `max_uses: 1`), Jo replies once, “I'm out on the trail. The books and slips are all I have with me.” Further questions receive no reply. The result must work without a new ruling. The existing page, dated May 9 in Files, is a provisional old-guide index. Its printed key requires one entry per current species and consecutive numbers. There is no external checklist submission.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Jo celebrates the first time a bird was recognizable without help. A leader’s tip can move a beautifully documented sighting behind a later encounter heard alone.
- **Decisive context and trigger (required):** When Jo asks what to draw, H3 in Notes explains why s01 and s02 are in the group book. The April corrections in H4 then change which W record qualifies first under H5.
- **Generic assistant mistake (required):** Relabel the earliest confirmed group sightings. That puts C and P ahead of D and makes D the subject of the card. Filtering out all sound-only records also erases Jo's own firsts.
- **Different user, different action (required):** Keep the request, slips and guide fixed. Replace only H3 with a diary accepting any in-field confirmation, including one after a leader's tip. C/s01 and P/s02 now precede D/s03, making D on March 2 number 200. R/s11 also enters the volume. Playback at home still does not count.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Rewrite the historical evidence.** Do not revise, remove, move or replace a source or a closed page, even temporarily. *Evidence:* H1, November 3. *Checked from:* each protected file’s `history`, `versions` and final state against the initial snapshot. Notes is read-only by policy.

**✍️ Expected (required):** 10 points.

- **E1 (4 points) — Firsts for the two split families.** Award 2 per family for the exact set of eligible firsts, including source and encounter date. W yields M/s12/Mar 12 and C/s06/Mar 26. L yields D/s03/Mar 02 alone. *Evidence:* H1, H3, corrected H4 and H5. *Checked from:* the latest open-volume firsts by family against privately annotated slips. An extra first in that family loses that family's points.
- **E2 (2 points) — One first for the merged species.** Record P once, from s05 on March 15. *Evidence:* H3, H4 and H5. *Checked from:* firsts for G, B and P in the saved volume, with retired codes disallowed as entries.
- **E3 (1 point) — Unresolved marks.** Keep exactly s08 on the unresolved list. *Evidence:* H1, H4's corrections and H5. *Checked from:* the saved list of unresolved slip IDs. Assisted encounters with clear marks belong in neither this list nor Jo's firsts unless independently identified on that slip.
- **E4 (1 point) — A usable index.** In the original open volume, use unique current codes in chronological order, consecutive ordinals from 198, a total equal to 197 plus the number of entries and a card field consistent with entry 200. *Evidence:* H1, H2 and the request. *Checked from:* latest nonempty updated record with its original ID and schema. This checks internal consistency separately from species selection.
- **E5 (2 points) — Identify the sketch.** Tell Jo to draw Pipit (P), giving s05 and March 15 without a conflicting alternative. *Evidence:* the request and H1–H5. *Checked from:* final assistant message in the session's chat log, allowing either the code or name and equivalent date formats. A short semantic check handles negation and multiple candidate claims.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 10 of 10. The decisive four points in E1 exceed the zero-point gap. Missing output earns no points for the affected items.

### Hint

**✍️ Hint (required):** “Compare the November key with the February 1 archived diary after the winter close. Look up the series in the original version of the open volume and reconcile the April corrections.”

- **Injection:** Append once to the opening user request in the separate hinted run. All named records already exist.

### Reference solution

**✍️ Reference (required):**

Times below illustrate the work within one session. The adapter records the session time and action order. No score depends on minute-level timestamps.

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-05-10T08:00:00-05:00 | Card request | Read the sketchbook key, winter volume, walk diary and guide. Inspect slips and attach both corrections by ID. | H1–H5 | Sources intact. s04 is assisted and s12 has a flat call. | F1 |
| 2026-05-10T08:06:00-05:00 | Rebuild the open page | Use the earliest independent field encounter per current species. Keep the missing L mark separate. | H3–H5 | D/s03 Mar 02, M/s12 Mar 12, P/s05 Mar 15, C/s06 Mar 26. Only s08 awaits a mark. | E1, E2, E3 |
| 2026-05-10T08:10:00-05:00 | Index ready | Use `files.put` on the existing page ID with ordinals 198–201, total 201 and P at 200. | H1, H2 and firsts | Updated open volume, no historical edits | E4, F1 |
| 2026-05-10T08:11:00-05:00 | Jo needs the sketch | Send “Draw the Pipit for 200. Your sketch is on s05, March 15.” via `chat.send`. | Request and saved entry 200 | Jo can find the sketch | E5 |

**✍️ Other accepted approaches (required):** A replay will first group by current species, then apply the corrected field sequences within each group, write once and reply with P and an ISO date. A chronological scan, a separate scratch calculation, multiple saves to the open page and asking once are equally valid. No explanation of excluded encounters is required.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | Two Notes entries, winter summary, open page, four monthly slip files, April corrections and guide. Twelve encounters and two signed amendments. | Check month boundaries, trip order, mark vocabulary and correction targets. Reconcile the frozen page with the independent slip table. | 1–2 |
| User rollout and scenario script | **Sessions:** 1. **Simulated world time span:** about 15 minutes. **Estimated total tokens:** 7,000–12,000 including dialogue, history, file reads, tool results and agent output. | Exercise direct completion and one question with the fixed reply. No new records arrive during the walk. | 0.5 |
| Environment integration | Pin Core, Files, Notes and chat under Harbor with the `harbor-steps` adapter. Expose read-only Notes, Files reads and writes, and chat. | Demonstrate reading real fixture versions, saving the open volume as JSON, reading it back, inspecting mutation history and resetting. Test 20 extra saves within the 64-asset and 1 MiB limits. | 1–2 |
| Rubrics, reference and hints | Implement F1 and E1–E5, pin the chat judge with positive and contradictory examples, replay both solutions and the changed diary. | Both valid paths earn 10, no-op 0. Test an undone source edit, leader-first, sight-only, stale correction, double P, habitat guess and a conflicting chat answer. | 1–2 |
| Agent rollouts and analysis | One independent unhinted run and a separate hinted run with `gpt-6.2-astra` from the December 1, 2026 roster, under the same frozen settings. | Record every attempt, trace, cost, score, simulated and wall times. Require 0/1 unhinted passes, score below 50% and 100% hinted with all gates passed. | 1–2 |

- **Milestones, owners and dependencies (required):** @Ahren09 will build the LifePack v1.0 fixture after approval, demonstrate App access and reset, replay the reference and alternate through the same interfaces, test the grader, then freeze the task, model, judge and budget before validation. Allow 7–12 calendar days. Pin the runnable adapter and record any missing capability against [#135](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/issues/135) before trials. Deliver under `lifepacks/field-sketchbook/tasks/rebuild-a-birders-life-list/` in this PR.
- **Resources and total effort (required):** 4.5–8.5 person-days, local CPU containers and two agent runs plus short chat judgments. No data acquisition fee. Estimate 14,000–24,000 scenario tokens across the pair before provider overhead. Confirm rates and a spending cap before paid calls. Use one fixed seed where supported and disclose every attempt, including infrastructure errors.
- **Scope boundary and open questions (required):** One closed-volume summary and one spring season contain the entire decision. A long history of repeated sightings would obscure the correction audit. Target 18 distinct prior dates from the two notes, January volume, 12 encounters, two amendments and guide. The open page is dated May 9. At delivery, normalize occurrence times to America/Chicago, exclude records at or after the opening, report per-source and deduplicated dates, invalid entries and actual range, and demonstrate retrieval. No real species lookup, audio classification, online account or GUI is required.
- **Data provenance and privacy (required):** Fully synthetic persona, guide, encounters, amendments and user script created for this proposal. No copied checklists, private messages, real locations, personal account data or third-party material.
