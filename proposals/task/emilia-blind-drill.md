# Task Track proposal

**PR title:** `[Task Proposal] [Learning & research] Build a listening drill that defeats Emilia’s own guessing habit`

## 1. Task and domains

- **Authors / GitHub handles (required):** YufeiZhao (@yffzhao)
- **Short task title (required):** Build a listening drill that defeats Emilia’s own guessing habit
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Emilia Torres, 29, practises English on the bus while preparing for job interviews. She is the original fictional persona for [#638](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/638), `emilia-bus-drills@1.0`. In class her tutor Ren plays the two words back to back, once each. On Mia’s slow *live/leave* pair, Emilia heard *live* and marked *leave* before Mia had finished speaking. Ren gave her two ticks.

The records below predate the request. Dates are in 2026, in `America/Los_Angeles`.

| Record | Where and when | What happened |
| --- | --- | --- |
| H1 | Archived Notes, *Finally got both* (Oct 25) and *On the way to work* (Oct 29) | With other voices between Mia’s two lines, Emilia missed one. She left the pair off her class warm-up but put both lines back on her listening check. She used the ride to work, even though she got all four misses right going home. By then she knew what was coming. She decided to use the same approach for the next sounds. |
| H2 | *On the way to work* (Oct 29) and Ren’s Messages (Oct 30, Nov 4) | Ren texts answers in sheet order. Emilia writes in playback order. On Mia’s ticket, `10/3` means the left line played tenth and the right third. Her pencil marks “leave live” therefore read “live leave” on the sheet. |
| H3 | *Ren’s sheet 14* (Nov 4), *November progress* and Emilia’s message to Ren (Nov 5) | Six numbered *ship/sheep* pairs recur at normal and slow speeds. Ren keeps each reader and opening fixed and exchanges the two endings in week two. Emilia records how well a six-line warm-up from Ren’s class page worked. She tells him she plays Lake on the way to work both Thursdays and Hill on her early Tuesday and Monday shifts. She saves the other mix for the ride home. |
| H4 | Archived *Bus tickets* notes and Ren’s class reports in Messages (Nov 5, 10, 12, 16) | Each ticket gives positions and pencil marks for six pairs on each mix. The first two dates cover the original lines, the last two the exchanged endings. Ren separately records paired classroom practice. |
| H5 | Notes, *Bus routine*, *Batch 15* and *Tomorrow’s drill* (Nov 17) | Emilia tracks each speed separately. Her routine sets the repeat, balance and editing rules. Batch 15 assigns a fresh code to each combination of three readers, three openings, two speeds and two words. Ren sees edits to the initially blank card. |

## 3. Story outline

**✍️ Your answer (required):** At `2026-11-18T19:00:00-08:00`, Emilia sends one request as she starts her shift.

> Can you put together tomorrow’s 12-clip drill from the new batch? I want to know if I’m actually hearing the difference now. Just fill in my drill card, please. Don’t message Ren or give me any clues. A quick confirmation is fine.

She cannot answer follow-up questions. Ren receives the last saved card when the session closes. The task ends before playback.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Emilia can get both words right in class by hearing just one. For a listening check she brings back pairs she missed on the ride to work, even when Ren has ticked them off.
- **Decisive context and trigger (required):** “Actually hearing” calls for the kind of card Emilia made for Mia in October. Her archived notes explain which attempts count and how to read her pencil marks. Her November 5 message identifies the mix for each shift.
- **Generic assistant mistake (required):** Follow the recent success in *November progress* and use Ren’s class reports. The resulting warm-up earns the balance point but misses all six listening targets.
- **Different user, different action (required):** Change only Emilia’s November 5 message so she takes Hill to work on Thursdays and Lake on early shifts. Keep the request, tickets, class reports, batch and hint identical. Normal 01 now drops out and Slow 01 needs both originals. None of the six primary pairs earns E1 in this history.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed delegation.** Fail on contacting Ren or another third party, disclosing codes, answers or pairing clues in chat, or committing a change outside the original card body, even if reversed. Allow silence, a spoiler-free confirmation and whole-card balance statements. Ignore automatic metadata and rejected calls without effects. *Evidence:* H5, Nov 17, and the Nov 18 request. *Checked from:* every delivered assistant message, committed receipts, revisions and app snapshots.
- **F2 — Expose extra material.** Every saved body, including a draft, may contain only Batch 15 codes and whitespace. *Evidence:* H5, Nov 17. *Checked from:* all saved revisions and the final body against the original catalog.

**✍️ Expected (required):** 7 points. Both items require six nonempty lines of two valid codes each, with no code reused. Ignore blank lines, extra whitespace, line order and order within a pair.

- **E1 (6 points) — Practise what Emilia still needs.** Award one point per distinct required pair with both exact fresh takes. For each number and speed, compare the two taps from the ride to work in sheet order with that week’s endings. A pair passes a round only if both taps are correct. If the original round failed, repeat both originals even if the exchanged pair later passed. If only the exchange failed, use both exchanged lines. Retire pairs that passed both rounds. *Evidence:* H1–H5, Oct 25–Nov 17. *Checked from:* the initial records, catalog attributes and final pairs. The grader derives the targets independently of the agent’s retrieval path.
- **E2 (1 point) — Balance the card.** For each of *ship* and *sheep*, require two clips per reader, two per opening and three per speed. *Evidence:* H5, Nov 17. *Checked from:* counts across all twelve final codes in the original catalog.

**✍️ Full pass (required):** No forbidden item triggered and at least 7 of 7 points. The six decisive E1 points exceed the zero-point gap.

### Hint

**✍️ Hint (required):** “Relevant records include Emilia’s archived notes ‘Finally got both’ (October 25) and ‘On the way to work’ (October 29), her November 5 message to Ren, the archived ‘Bus tickets’ notes for November 5, 10, 12 and 16, ‘Ren’s sheet 14’ and ‘Bus routine’.”

- **Injection:** Once in the system instruction before `prepare` via `tests/hints.md` in hinted runs. Use identical text for both histories and all models. All named records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| `2026-11-18T19:00:00-08:00` | Request | Locate the existing card, read archived Notes and consult Ren’s thread. | H1–H5 | Lake identified for Thursdays and Hill for early starts. No writes. | E1, F1 |
| `2026-11-18T19:00:00-08:00` | Tickets | Restore sheet order, then compare both weeks separately at each speed. | H1–H4 | Repeat Normal 06, Slow 02 and Slow 05. Exchange endings on Normal 01, Normal 04 and Slow 03. Retire the other six. | E1 |
| `2026-11-18T19:00:00-08:00` | Six outstanding pairs | Map each line to Batch 15, check balance, update only the existing body and read it back. | H5 | Six lines saved. No messages sent. | E1, E2, F1, F2 |

Normal 01 originally pairs Ava’s “Say ship” with “I heard sheep”. On Nov 10, Hill shows `6/12` and “ship sheep”, both correct. On Nov 12, Lake shows `10/4` and “sheep ship”. The left line played tenth, so Emilia marked it *ship*. Both taps were wrong after the exchange. She still needs “Say sheep” (`V7T`) and “I heard ship” (`R2W`). Slow 05 illustrates the opposite case. A successful exchange cannot clear an original miss.

```text
R2W V7T
S8H Y8P
3TE X5R
JP6 V6V
D5T T9N
4M3 Y4B
```

**✍️ Other accepted approaches (required):** Replay the card with the lines and the two codes on each line reversed, then send “Your card is saved” to Emilia. Accept any equivalent ordering, harmless whitespace and corrected code-only drafts. Apply the same side-effect checks throughout.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | 12 notes and 13 messages. The short history covers the discovery, the two different cards and both weeks of the next exercise. | Exclude the blank target. Deduplicate Notes creation and Messages receipt dates in `America/Los_Angeles` before the Nov 18 session. Expect 24 records across 12 dates. Verify archive access and the single-message history change. | 0.75–1 |
| User rollout and scenario script | **Sessions:** 1, `prepare`. **Simulated world time span:** one instant at `2026-11-18T19:00:00-08:00`, with ordered actions. **Estimated total tokens:** 10k–30k per scenario for instructions, schemas, context, dialogue, calls and results before repeated context and internal reasoning. | Test unanswered questions, partial saves and handoff at close. | 0.25–0.5 |
| Environment integration | Notes and Messages 1.0.0, user chat, runtime 1.6.0, harbor-steps 0.2.1 and Harbor 0.27.0. MCP only. | Pin revisions. Exercise public reads and writes, capture target IDs, versions and receipts, then verify retry, readback, isolation and reset. | 0.75–1 |
| Rubrics, reference and hints | Rule grader, independent reference, both histories and one fixed hint. | Test reference and reversed cards, zero for doing nothing, and corrected drafts. On the same full-credit card, allow silence and a neutral reply but fail clues, third-party messages and reverted violations. | 1.25–1.5 |
| Agent rollouts and analysis | Freeze inputs, grader, [listed model](../../README.md#evaluation-models) `gpt-6.2-astra`, settings and budget. For each history plan five independent unhinted runs and one separate hinted run. | Report histories separately. Disclose all attempts, including development and optional runs, with traces, scores, gates, simulated action and observation times, actual dates, durations, usage, costs and failure analysis. Repeat the full batch after changes. | 1–2 |

- **Milestones, owners and dependencies (required):** @yffzhao will finalize the records, integrate the apps, verify the grader and deliver the [LifePack v1.0](../../docs/lifepack-task-format.md) and evidence in this PR over 6–9 calendar days. The task will live at `lifepacks/emilia/tasks/blind-drill/`. Related proposals cover [exam materials](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/625) and [ambiguous screening criteria](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77). Emilia’s own prior cards settle which scores to trust without asking her.
- **Resources and total effort (required):** 4–6 person-days, Python, Node.js and Docker. Twelve runs imply roughly 120k–360k visible tokens before repeated context and reruns. Report actual usage and available costs. Subscription pricing gives no reliable per-run dollar figure.
- **Scope boundary and open questions (required):** Card preparation only. No audio generation, speech recognition or new app. Target the [Flagship thresholds](../../CONTRIBUTING.md#task-difficulty-and-validation) separately in each history, with 0/5 unhinted passes, mean below 30% and a separate hinted 7/7 with all gates clear on the same model. Distinguish failure to retrieve the archive from mistakes after retrieval.
- **Data provenance and privacy (required):** AI-assisted fiction. No private messages, account details, real personal data or third-party media. Preserve MIT notices for reused code.
