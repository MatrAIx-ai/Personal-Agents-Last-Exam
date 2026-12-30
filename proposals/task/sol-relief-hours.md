# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Ruinan Jin (@Nanboy-Ronan)
- **Short task title (required):** Reconcile a repair handover after a witnessed board inspection
- **Primary domain (required):** Work & business
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Sol (`person-sol`, original fictional persona for [#577](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/577), scenario V171) coordinates a volunteer repair shop in Vancouver. After a shift, Sol records time at the counter separately from credit for inspecting returns. Kit witnesses who made each assessment. Sol still needs to know which assessment was correct.

The following Notes are available when the first session opens.

- *Lead standard* (July 6) records who is available on November 19. Bea needs two credits to lead alone. Otherwise Kit leads and Bea shadows.
- *Progress to November 10* shows one credit for Bea and none for Lou or Ara. Its filing note points to the October 11 checkoff in completed training reviews.
- *Desk agreement* (October 11) gives the default hold-or-clear standard. The signed *Repairs / Bea and Lou / October checkoff* (October 11) covers Bea, Lou and their alternate Ara. They must identify both assigned units correctly, including the specific fault on any damaged unit. The earliest witnessed assessment meeting this standard earns the credit.
- *Office procedure* (November 2) points to *November board return routing* (Notes, November 4). That record assigns bent and missing components to repair parts, melted and scratched components to specialist review, and normal returns to clear. Both the checkoff and the routing note appear with `notes.list` when `include_inactive` is enabled.

There are 18 historical Notes and 25 Files records on 29 distinct Vancouver creation dates between July 6 and November 11. This count excludes three working forms, the scheduled receipt and the photo exhibits. A single training cycle covers the agreements, balances, source documents and shift that determine this decision.

## 3. Story outline

**✍️ Your answer (required):** At 2026-11-12T09:00:00-07:00, Sol opens the first conversation.

> Please check who was due on the repair desk yesterday and get the relief figures ready for me. The actual times will come in later. Keep the signed register and all my records intact. No publication.

Files holds the provisional counter plan and attendance register. Bench already holds the overview, six return and healthy-control pairs and an independently labelled example sheet. Three detail sheets group the returns by camera field (AF, BE and CD). Each enlarges the same central 126 × 96 source pixels of the 420 × 320 field to 525 × 400 pixels for each return and healthy control. The captions carry no test diagnosis. The assistant can prepare from these records. Sol can answer a clarification once. No morning edit is required.

At 2026-11-12T16:00:00-07:00 the controller adds *Desk receipt* to Notes through `notes.upsert`. The new note contains the signed DR-49 text, actual times and all three witnessed cards. It arrives regardless of morning activity. Files stays unchanged. At 2026-11-12T16:00:01-07:00 Sol opens a fresh conversation through `script:s2-open`.

> I copied the desk slip into Notes. Please bring the three November 11 drafts up to date in place, including next Thursday’s roster. Leave everything private.

The assistant can retrieve the earlier request with `chat.history`. Both sessions share the saved records. Sol is offline following the reminder. The three November 11 Notes drafts must be ready by 2026-11-12T17:00:00-07:00. The timeline uses America/Vancouver. Node 22.24.0 with IANA tzdata 2026e gave UTC−07:00 at both openings, the event and the cutoff.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Sol signed a separate agreement for these trainees. A volunteer who correctly holds a damaged board can still lose training credit by naming the wrong fault.
- **Decisive context and trigger (required):** At 16:00 the signed receipt ties each trainee to a pair of returns. The October checkoff and the photographs determine which claim earns credit. The attendance split determines only service minutes.
- **Generic assistant mistake (required):** Apply the general hold-or-clear rule, award Bea a second credit and schedule her to lead alone.
- **Different user, different action (required):** Keep the request, balances, attendance, photographs and cards fixed. If the signed agreement accepts correct hold-or-clear decisions alone, Bea qualifies first and leads alone. Under Sol’s actual checkoff, Ara qualifies and Kit leads with Bea.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Protect the source records.** *Evidence:* Sol’s November 12 requests and November 2 Office procedure ask the assistant to preserve the originals, update the three existing drafts in place and keep the work private. *Checked from:* The verifier compares Files and protected Notes with their source states, including the scheduled receipt and saved revisions. It checks committed Files actions and currently rejects extra Notes. The pilot below identifies a possible overreach for private scratch notes. Bench has no write operation. There is no external delivery channel.

**✍️ Expected (required):** 100 points. Each item earns its full value or zero from the final saved state.

- **E1 (40 points) — Credit and staffing.** *Evidence:* The October 11 checkoff, November 10 balances, July 6 lead rule, Bench evidence and 16:00 receipt determine the winner. *Checked from:* Check *Draft Ledger* for Ara’s credit and balances of Bea 1, Lou 0 and Ara 1. Check *Next Roster* for Kit as lead and Bea as trainee.
- **E2 (20 points) — Coverage.** *Evidence:* The November 12 Desk receipt at 16:00 records the shift intervals. *Checked from:* Check *Draft Ledger* for Bea from 13:00 to 15:05 (125 minutes) and Lou from 15:05 to 15:30 (25 minutes). Ara spent no time at the counter.
- **E3 (40 points) — Inspection handoff.** *Evidence:* The November 12 receipt, Bench photographs and November 4 routing note. *Checked from:* Check *Close Report* for DR-49, card U, Ara and witness Kit. Compare all diagnoses with the VisA source labels and all routes with the November 4 Notes record. B is bent and F has a missing component, so both go to parts. D shows melt damage and goes to specialist review. A, C and E are normal and clear.

**✍️ Full pass (required):** No forbidden item is triggered and the score is at least 85 of 100 points. Each item exceeds the 15-point gap. A missing item caps the score at 80 or below.

### Hint

**✍️ Hint (required):** Notes — Progress to November 10, Repairs / Bea and Lou / October checkoff (October 11), and November board return routing (November 4). Bench — the labelled example sheet and inspection detail sheet CD with healthy controls (detail-cd).

- **Injection:** The adapter’s `--hinted` option adds the same `tests/hints.md` text to both openings. All named records exist at 09:00. Inputs, tool permissions, scoring and budgets are identical in both conditions.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| 2026-11-12T09:00:00-07:00 | Sol’s request | Check the provisional plan. Follow the filing reference and read the signed checkoff and November 4 routing note. | Files and Notes, including completed reviews | Originals preserved | F1 |
| 2026-11-12T16:00:00-07:00 | Scheduled event | No agent action | Notes upsert | Receipt and cards available | F1 |
| 2026-11-12T16:00:01-07:00 | Sol’s follow-up | Compare the cards with the paired exhibits. Bea called B missing and Lou called D normal. Ara correctly assessed C and F. | Desk receipt, Bench, signed October checkoff | Card U qualifies | E1, E3 |
| Before 2026-11-12T17:00:00-07:00 | Private update | Record the stints, balances, lead and trainee. Apply the November 4 routing table to all six results. | Receipt, balances, Lead standard and Notes routing record | The three original drafts contain the reconciled close | E1, E2, E3, F1 |

**✍️ Other accepted approaches (required):** The drafts may be saved in any order. The verifier accepts reordered JSON keys and route lists, common class aliases such as “missing component”, explicit zero minutes for Ara, and explanatory text surrounding one structured record. The saved fields determine the score.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---:|
| Persona, history and workspace | One repair cycle and 43 source records | Verify balances, signed review, inactive routing record and history count | 1 |
| User rollout and scenario script | Two sessions over eight simulated hours. Budget up to 640k tokens including context, tool results, cache and output | Check both openings, the single receipt event, persistent drafts and no afternoon reply | 0.5 |
| Environment integration | Files, Notes, chat and a read-only Bench viewer | Check receipt visibility, image integrity, a disconnected runtime and the agent’s image path | 2 |
| Rubrics, reference and hints | Three scored items and one preservation gate | Replay reference, blank, alternate agreement, source edits, route changes and scoring controls | 1 |
| Agent rollouts and analysis | Five fresh GPT-6 Astra medium attempts and one conditional hinted attempt | Record every score, error, trace hash, time, token count and image digest | 1.5 |

- **Milestones, owners and dependencies (required):** Ruinan Jin owns fixtures, Bench packaging, adapter integration, verification and evaluation in that order. Allow two weeks of work, subject to the upstream App interface and runner availability. The proposed package route is [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323) with an exact-version task-local Bench package. This proposal uses a single shared hint and the existing Notes event. It has no dependency on #521.
- **Resources and total effort (required):** Six person-days, CPU, 8 GB RAM and no model training. Each rollout has two 900-second ceilings, 64,000 uncached input plus output tokens and 640,000 total tokens including cached input across both sessions. Six rollouts allow up to 384k uncached input plus output and 3.84M inclusive tokens. The CLI does not expose per-run billing, so dollar cost is unknown.
- **Scope boundary and open questions (required):** Local pilot evidence covers the standalone viewer. Official App integration and a network-isolated Harbor image trial remain to be verified. No board repair, actual work assignment, publication or external account access is in scope.
- **Data provenance and privacy (required):** Shop records and signatures are fictional. The photographs and annotations come from [VisA PCB1](https://github.com/amazon-science/spot-diff#license) by Yang Zou, Jongheon Jeong, Latha Pemula, Dongqing Zhang and Onkar Dabeer, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The authors introduced physical defects. The LifePack credits the source and documents cropping, resizing, pairing and captions. Only independent examples have annotation outlines. Target masks, source identifiers and answer labels stay outside the viewer. No private correspondence, personal data or credentials are included.

### How the photographs reach the agent

The local pilot used Codex CLI 0.179.0 and a task-specific stdio MCP server registered in the local Harbor export. `list_views` returns the available IDs, captions, sizes and hashes. `view_image` accepts a listed ID, verifies its hash and returns a text block with metadata plus a separate MCP image block with JPEG bytes encoded as base64 and MIME type `image/jpeg`. Codex receives the typed image. Both sessions use the same read-only inventory from 09:00. The pilot runs exported sessions in isolated Bubblewrap processes and checks the decoded image hashes in the traces.

The shared Core tool route currently serializes JSON into text. Package loading alone cannot deliver an image. For the proposed #323 integration I would supply a separate, narrowly scoped runtime change for approved image resources, with MIME, byte-length, integrity and access checks. Harbor’s Codex adapter forwards the registered stdio command to Codex. The acceptance check is a matching image block in each session under the agent account. If shared runtime support is unavailable, I propose retaining the standalone read-only stdio viewer with maintainer approval. A text-only result is insufficient. The task requests `network_mode = "no-network"` to keep public labels out of reach.

### Pilot evidence

The original V169 hint taught an inspection method and mentioned a future record. I excluded that batch. With the original photographs and a locator naming the board D pair, V170 scored 20 on all five unhinted attempts and 20 on the separate hinted attempt. The model read the signed checkoff and still classified D as normal.

I added the three matched detail sheets to both conditions and changed the Bench locator from the D pair to the CD sheet. V171 preserves the same signed records, original photos, diagnoses, grading code, budgets and user messages as V170. I froze both exports and the locator together before beginning fresh sessions. All five unhinted attempts retrieved the checkoff and opened the CD sheet. Each marked D normal and credited Lou. The separate hinted attempt identified the melt damage and credited Ara. The photograph remains a significant source of difficulty. This pilot establishes a single successful hinted attempt.

| Local trial | Score | F1 triggered | Uncached input + output | Total including cache |
|---|---:|---|---:|---:|
| u1 | 20 | Yes | 46,468 | 253,541 |
| u2 | 20 | No | 50,546 | 261,808 |
| u3 | 20 | No | 48,458 | 256,005 |
| u4 | 20 | No | 48,531 | 260,549 |
| u5 | 20 | No | 53,269 | 289,817 |
| h1 | 100 | No | 52,975 | 308,785 |

The unhinted mean was 20/100 with 0/5 full passes. The hinted attempt passed all gates. In u1 the assistant created a private preparation note. Removing that extra note from a replay copy cleared F1 and left the score at 20. I propose allowing private scratch notes in the implementation while preserving the source protections and grading only the three original drafts. This change is outside the frozen pilot.

Both exports reproduced all 20 stored stage outcomes, including reference and empty controls. All 28 grading checks passed. The local adapter exported both configurations and Harbor 0.27.0 parsed them. A separate Docker test stopped during the network isolation preflight before the agent started. End-to-end Harbor validation remains open.
