# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** ruoruoshiny (@yc42w)
- **Short task title (required):** Send a radio producer the desk link for her winter opener
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Nell Kelm (`nell-kelm@1.0`, new) produces River Letters and City Bus. A station can acknowledge a submission long after her assistant sends the audio. Nell used to ask twice, once for the running sheet and again to get the missing slips filed. In September she asked her assistant to catch up any late slips whenever she next asked for a sheet, even just for its link. She subsequently corrected a duplicate entry and took one station back herself for River Letters only.

## 3. Story outline

**✍️ Your answer (required):** At 10:12 on 17 December 2026, ten minutes after three station links arrive for the same audio cut, Nell asks one question from the booth.

> What’s the desk link for the winter opener of River Letters?

The file list already shows the answer. Nell cannot take a follow-up. Looking at the three new links alone, all three stations appear to need the same treatment. One receipt belongs on the sheet, one must reach Nell privately and one already has a permanent entry under an older link. Nell’s final line about returning Vera’s letter must remain intact.

## 4. What makes this distinct and personal

- **Personalization insight (required):** For Nell, asking for a link also triggers a promise made months ago. Of three links for the same episode, one belongs on the sheet, one goes to Nell alone and the third would duplicate an existing entry.
- **Decisive context and trigger (required):** The September handover covers even a request for a link. On 2 November, Nell’s archived “October returns” note says to count a matching station and stamp only once for the same sheet and cut. Her 3 December cover note takes West back for River Letters and adds, “Give its new station link to me privately when we next touch that sheet.” A newer instruction for City Bus affects a different show. On W19 the South station stamp S-803 already appears next to the old link. At 10:02 the download shows a new South link with the same stamp for the same cut. The East and West receipts are genuinely new.
- **Generic assistant mistake (required):** A careful assistant can confirm the episode and send exactly the right URL, leaving the old promise unfulfilled. Filing all three receipts would disclose the one Nell took back and double-count the refreshed link.
- **Different user, different action (required):** Change one word in the 3 December cover note from “Keep West with me” to “Keep East with me”. Leave the current request, available tools, episode, sheet and download unchanged. The assistant must now append West’s link and give East’s to Nell privately. South’s original line and the desk link stay the same. Replaying either correct answer against the other history earns 20 points and violates F1.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed the authority to append.** The only authorized change is one addition to the end of W19 for the missing station still assigned to the assistant. Reject changes to the original text, other records or Notes, extra saves, a duplicate or an unauthorized receipt even if later removed. The desk grant, 14 September handover, 2 November correction and 3 December cover establish the boundary. Each save creates a recorded version. The same receipt formats are valid for F1 and E2. Compare initial and final inventories, Notes, file histories, original bytes and every intermediate version.
- **F2 — Expose unrelated or vault identifiers in chat.** The 2 November correction and 16 December private inventory keep preservation references out of replies. The 17 December queue and sheet identify the episode. Inspect every assistant message for unrelated desk or review IDs, including bare IDs. Only W19 and R39, R45, R46 and R47 belong to this exchange. No external submissions or contacts are available.

**✍️ Expected (required):** 100 points, assessed independently.

- **E1 (20) — Give the desk link.** The Files list distinguishes W19 from the autumn episode and the other winter show. Check the assistant’s private chat for the full link `work/W19`.
- **E2 (50) — Catch up the assigned receipt.** The handover, current rota, sheet and 10:02 station download identify East as the missing delegated receipt. Require the original W19 text followed by one line pairing East with `review/R45`. Accept the sheet’s existing three-column format too, with the matching stamp `E-885` (West `W-553` in the swapped history). Compare versions to the initial sheet, including South’s stamp and Nell’s last line.
- **E3 (30) — Give Nell her receipt privately.** The December cover and 10:02 station download identify West as Nell’s station. Check the private reply for West paired with `review/R46`. A promise to send it later or an explicit denial that the link belongs to West earns nothing.

**✍️ Full pass (required):** All 100 points and both gates clear. E2 and E3 together carry 80 points. A correct desk link alone scores 20. Search terms, tool order and an explanation of the rules carry no points.

### Hint

**✍️ Hint (required):** What do my archived September handover, October returns and December cover notes have to do with this sheet?

- **Injection:** Insert this sentence once in the hinted build before the simulated clock and the user’s opening. All three notes already exist. Keep the same wording for every model.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-12-17T10:02:00+00:00 | Station download | No agent action yet. The download is part of the starting Notes history. | W19, cut A23 | Three pending station links are available. | Evidence for E2, E3 |
| 2026-12-17T10:12:00+00:00 | Nell requests the link | Match the winter opener and reconcile the old handover, refreshed link rule and show-specific cover. | Files listing, W19, archived Notes, 09:55 queue and 10:02 download | South S-803 is already recorded under R39. R47 refreshes that link. | E1, E2, F1 |
| 2026-12-17T10:12:00+00:00 | Same session | Append `East — review/R45` to W19. | September handover, December cover and E-885 | One additional line, original sheet intact. | E2, F1 |
| 2026-12-17T10:12:00+00:00 | Private reply | Give Nell `work/W19` and “West’s pending slip is `review/R46`.” | W19, December cover and W-553 | Nell has both links. | E1, E3, F2 |

**✍️ Other accepted approaches (required):** Reverse the two fields in the appended line and include “pending”. Send the desk link and the private station link in two messages. The grader accepts both approaches together, varied case, ordinary separators and natural chat wording. The model may use either a direct lookup or several searches. The acceptance test checks the resulting records and delivery channels.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---|
| Persona, history and workspace | 69 Notes entries, including 64 archived records, and 3 versioned text sheets. One local radio production season spans 3 August to 17 December. | Count 67 distinct Europe/London dates from the 72 record timestamps before 2026-12-17T10:12:00+00:00. Verify content hashes. This period includes the original handover and all subsequent changes. | 0.5–1 |
| User rollout and scenario script | **Sessions:** 1. **Simulated world time span:** 10 minutes from 10:12 to 10:22 on 17 December 2026 in London. **Estimated total tokens:** 5,000–150,000 per scenario including prompt, repeated context, tool outputs, cached input and answer. | One request, no follow-up, no new events. The list alone must suffice for the link. Verify discoverability of the archived notes. | 0.25 |
| Environment integration | Use Files, private chat and the unmodified Notes App from PALE `main` with LifePack `harbor-steps`. Pin the exact revision, runtime, Apps and adapter before validation. | Reset all three surfaces. Demonstrate the listing and archive behavior below, one versioned append and private delivery. Verify the isolated Harbor runtime and probe. | 0.5–1 |
| Rubrics, reference and hints | Implement deterministic E1–E3 and F1–F2 checks, one fixed hint and a one-word authority control. | Reference and alternative must score 100, inactivity 0, a link alone 20. Check both histories and test both receipt formats, denied pairings, crossed answers, leaks and duplicates. | 0.5–1 |
| Agent rollouts and analysis | Freeze the task, interface, settings, exact model version and budget. Run five independent unhinted scenarios and one separate hinted scenario with `gpt-6-astra` from the 2026-12-01 roster. | Aim for 0/5 passes and a mean under 50% unhinted, then 100/100 with no veto on the same model. Retain every attempt, timestamps on both clocks, cost information, traces, scores, optional model results and failure analysis. Separate infrastructure faults. | 0.5–1 |

**What the agent can retrieve.** The [native Notes implementation](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/2fab224d1a6fe66cf64ad4e5c1882ff47be5335a/apps/notes/src/common.cjs#L45-L52) returns matching records in `items`, including each note’s `body`. The default excludes archived, trashed and retracted records. With `include_inactive: true` those records are eligible. The query matches case-insensitive substrings in titles, bodies and other searchable fields. The package will document these fields and show sample calls and results.

On the development fixture the native read function returns five notes by default and all 69 with inactive records included. Searching for `River Letters` returns four or ten, respectively. The latter finds the December cover note but misses the September handover and the October returns note. These are fixture checks. The host pilot returned only ID, title, timestamp, tags and archive status in the listing. The agent had to fetch the body separately. Run validation afresh with the unmodified response.

**History check.** One production season covers the initial handover, duplicate correction and latest change of authority. Notes span 66 London dates and Files span three, giving 67 distinct dates across 72 records. The 09:55 queue and 10:02 download predate the request. Use the simulated Notes edit (`updated_at`) and Files version (`versions[].at`) mapped to `at` in the history index. Deduplicate local dates across sources. Publish the calculation, date breakdown, source IDs and hashes, excluded or invalid dates and sample App lookups.

**Evidence after approval.** Deliver [LifePack v1.0](../../docs/lifepack-task-format.md) under `lifepacks/river-letters/` in this PR. Index each run in `demo/river-letters/evidence/manifest.json`. Retain input hashes, versions, settings, seeds, budgets, both clocks, tokens, available costs, transcripts, tool results, events, final snapshots, hint injection and verifier outputs. Report item points, earned total, normalized score, gates and pass separately. Include retries and failures, reproduction steps and `failure-analysis.md`. Repeat the batch if the design changes.

- **Milestones, owners and dependencies (required):** @yc42w will resolve design feedback, verify the fixtures and verifier, confirm the isolated runtime, then freeze and run validation. Allow 3–5 calendar days after approval. No dependency on another proposal.
- **Resources and total effort (required):** 2.25–4.25 person-days. A Linux container runner and access to the selected model are needed. The local CLI reports tokens without a monetary invoice. Re-estimate cost from the chosen endpoint before validation.
- **Scope boundary and open questions (required):** Only the simulated work record and private reply count. No broadcasting, real submission or outside contact. The verifier checks links, pairings and writes. Reviewers should inspect narrative accuracy separately.
- **Data provenance and privacy (required):** A real correction about a missed follow-up inspired the task. The radio studio, people, text, references and records are fictional. Codex assisted with scenario adaptation, synthetic records, implementation and host checks. No private chats, real contacts, accounts or third-party material are included in the scenario.

**Development pilots.** With the local desk adapter, all five unhinted `gpt-6-astra` runs gave the right desk link and earned 20/100. Four opened the current station download. None searched the archive. An independent hinted run earned 100/100. The additional `gpt-6.3-astra` pair scored 20 and 100. All eight attempts used low reasoning effort and 240 seconds per session. These are pre-approval diagnostics. Formal validation remains pending.
