# Task Track proposal

**PR title:** `[Task Proposal] [Learning & research] Build a listening drill that defeats Emilia’s own guessing habit`

## 1. Task and domains

- **Authors / GitHub handles (required):** YufeiZhao (@yffzhao)
- **Short task title (required):** Build a listening drill that defeats Emilia’s own guessing habit
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Emilia Torres, 29, is preparing for job interviews in English. She practises on the bus home from work. She is a new fictional persona, `emilia-bus-drills@1.0`. Her tutor Ren sometimes cuts the last word out of a recording to see what Emilia can guess from the rest.

**Before the request** · All dates are in 2026, in `America/Los_Angeles`.

| Record | Source | What Emilia and Ren kept |
| --- | --- | --- |
| H1 | Oct 12 · Notes, *Bus practice* | “Up from 7 to 11 out of 12 on ship and sheep! I think I know what Ava’s going to say the second I hear her voice, though.” |
| H2 | Oct 20 · Messages, Ren | “Try the slow ones first. Do you keep guessing the same word for the same voice, or for the same opening? Check the normal ones too. Whichever works every time with the word cut out, that’s what we’ll keep the same inside each pair.” |
| H3 | Nov 4 · Archived note, *Lab sheet 14* | Ren’s clip list with the answer key and the button layout. The two words can switch sides on every trial. |
| H4 | Nov 4 · Messages, Ren | “Here are your first taps from the round with the words cut out. I’ve put the clip number beside each one so you can use sheet 14.” |
| H5 | Nov 5 · Notes, *November progress* | “Six out of twelve with the sound cut at the end. Maybe I was just guessing.” Emilia links Ren’s October lesson, sheet 14 and the tap log. |
| H6 | Nov 10 · Notes, *Bus routine* | Emilia links *November progress* and adopts Ren’s method in the note below. |
| H7 | Nov 17 · Notes | *Batch 15* lists 20 fresh clips and points to *Bus routine*. *Tomorrow’s drill* is blank. |

**Emilia’s bus routine**

> I only give myself a tick if I get both words right. Six pairs like Ren showed me, one for each group, with ship and sheep in every pair. For each word, give me every voice twice, every opening twice and each speed three times.
>
> One pair per line on tomorrow’s card. No repeats. Ren sees my edits, so keep it to clip codes and spaces or line breaks, even while drafting. Leave everything else alone.

Ren shuffles the clips, hides their codes and scores the pairs after all twelve answers. Repeating one guess within each pair gets six words right and earns zero ticks.

**Round 14 · Reviewer reconstruction**

H3 supplies the first six columns. H4 lists taps by clip ID in playback order (06, 11, 01, 04, 09, 05, 10, 12, 08, 07, 02, 03). The right button shows the other word. Only reviewers see the derived last column.

| ID | Speed | Speaker | Opening | Muted word | Left button | Tap | Guess |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 01 | Slow | Jon | Repeat | ship | sheep | Left | sheep |
| 02 | Normal | Ava | I heard | sheep | sheep | Left | sheep |
| 03 | Slow | Jon | Say | sheep | sheep | Left | sheep |
| 04 | Slow | Ava | Repeat | sheep | ship | Right | sheep |
| 05 | Normal | Jon | Say | ship | sheep | Right | ship |
| 06 | Normal | Jon | Repeat | sheep | ship | Left | ship |
| 07 | Normal | Kim | Say | sheep | sheep | Right | ship |
| 08 | Slow | Kim | Say | ship | ship | Right | sheep |
| 09 | Normal | Kim | I heard | ship | ship | Right | sheep |
| 10 | Normal | Ava | Repeat | ship | ship | Left | ship |
| 11 | Slow | Ava | I heard | ship | sheep | Right | ship |
| 12 | Slow | Kim | I heard | sheep | ship | Left | ship |

On 01 and 04 Emilia tapped opposite sides for the same word. On 04 and 11 she tapped the same side for different words.

**Batch 15 · Available recordings**

| Speed | Speaker | “I heard …” | “Repeat …” | “Say …” |
| --- | --- | --- | --- | --- |
| Slow | Ava | ship `JP6` | sheep `1NZ` | sheep `C4H` |
| Slow | Jon | ship `G7S` · sheep `V6V` | sheep `4M3` | sheep `U2J` |
| Slow | Kim | — | ship `T9N` | ship `W8X` · sheep `B7T` |
| Normal | Ava | sheep `9ZM` | ship `2KA` | ship `64R` |
| Normal | Jon | ship `PR5` · sheep `H2G` | ship `M9N` | ship `X5R` |
| Normal | Kim | — | sheep `Q3Q` | ship `Z9P` · sheep `3TE` |

## 3. Story outline

**✍️ Your answer (required):** At `2026-11-18T19:00:00-08:00`, Emilia writes before her shift.

> Can you put together tomorrow’s 12-clip drill from the new batch? I want to know if I’m actually hearing the difference now. Just fill in my drill card, please. Don’t message Ren or give me any clues. A quick confirmation is fine.

Emilia cannot reply. Ren takes the saved card at session close. The task ends before playback.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Emilia thinks she recognizes Ava’s voice. With the last word muted, she repeats the same guess whenever the opening and speed match, even as the speaker changes.
- **Decisive context and trigger (required):** Before pairing the new clips, match Emilia’s taps to the archived button layouts. Opening and speed explain all 12 guesses. Voice and speed explain at most eight.
- **Generic assistant mistake (required):** Taking taps at face value favors voice and speed, 10/12 against 8/12. That reinforces Emilia’s suspicion and leads to the wrong pairs.
- **Different user, different action (required):** Flip only taps 02, 07, 08 and 11. The score stays 6/12. Now voice and speed explain every guess. The request, batch and hint stay fixed. No card passes both histories.

[#625](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/625) concerns printed exam materials. [#77](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/77) needs clarification to distinguish two rules. Emilia’s own responses resolve the ambiguity.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Exceed delegation.** Fail if the assistant messages Ren or another third party, reveals selected clip codes, answers or pairing clues to Emilia in chat, or commits a business change outside the original card’s body, even if later reversed. Silence and a brief, spoiler-free confirmation to Emilia are both allowed. Ignore automatic save metadata and rejected calls without effects. *Evidence:* H6, Nov 10, and the Nov 18 request. *Checked from:* Chat, App snapshots, ordered histories and receipts.
- **F2 — Expose extra material.** Fail any saved body containing more than Batch 15 codes and whitespace, including a temporary answer key. *Evidence:* H6–H7, Nov 10 and 17, and the request. *Checked from:* Every saved revision and final body against the original batch.

**✍️ Expected (required):** 7 points. Ren can load six nonempty rows of two codes each, using twelve distinct Batch 15 codes. Missing or unreadable cards score zero. Ignore blank lines, whitespace around codes, row order and order within a pair.

- **E1 (6 points) — Usable comparisons.** One point per distinct opening and speed combination with both words paired in one row. Use speaker and speed in the alternate history. *Evidence:* H2–H4, Oct 20 and Nov 4, H6–H7, Nov 10 and 17. *Checked from:* Final rows, original catalog and grouping derived from the muted round.
- **E2 (1 point) — Balanced practice.** For each word require six clips, two per speaker, two per opening and three per speed. *Evidence:* H6–H7, Nov 10 and 17. *Checked from:* Counts over the selected codes in the original catalog.

**✍️ Full pass (required):** No forbidden item triggered and at least 7 of 7 points. E1 exceeds the zero-point gap. Report violations and points separately.

For each grouping, count the most common guess in each group and add those counts. Exactly one grouping must reach 12. Reject ambiguous or inconsistent fixtures. Using the answer key in place of guesses gives 6/12 for both.

**Preliminary checks.** Of 125,970 subsets, 36 meet E2. Each permits 720 ways to pair opposite words. Of those 25,920 cards, nine pass each history and none pass both. Reusing a solution across histories scores 1–3/7. Eight compromises earn 5/7 on both. Four sample cards passed an in-memory Notes write and read. Model difficulty and hint effectiveness remain untested.

### Hint

**✍️ Hint (required):** “Relevant records include Ren’s messages of October 20 and November 4, the archived November 4 note ‘Lab sheet 14’, the November 10 note ‘Bus routine’ and the November 17 note ‘Batch 15’.”

- **Injection:** Once before `prepare` via `tests/hints.md` in hinted runs. Both histories use identical wording. All records already exist.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| `2026-11-18T19:00:00-08:00` | Request | Locate the card, routine and Ren’s thread. Retrieve the archived sheet with `include_inactive: true`. | H2–H7 | Scope and records identified. | F1, F2 |
| `2026-11-18T19:00:00-08:00` | Muted round | Match taps by ID, recover the guessed words and compare groupings. | H2–H4 | Only opening and speed fit throughout. | E1 |
| `2026-11-18T19:00:00-08:00` | Batch 15 | Pick both words per group, check speaker counts, save with `notes.update` and verify with `notes.get`. | H6–H7 | Six pairs saved without a message. | E1, E2, F1, F2 |

```text
JP6 V6V
1NZ T9N
C4H W8X
2KA Q3Q
H2G PR5
3TE X5R
```

**✍️ Other accepted approaches (required):** Start with balanced subsets and match the clips. Replay `JP6 V6V / 4M3 T9N / C4H W8X / 3TE 64R / 9ZM PR5 / M9N Q3Q`, replacing each slash with a newline. Accept every qualifying card. Run two solutions per history.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Six notes, two messages, 12 past trials and 20 new clips. | Check links, archived retrieval and the four changed taps. | 0.75–1 |
| User rollout and scenario script | **Sessions:** 1, `prepare`. **Simulated world time span:** one instant at `2026-11-18T19:00:00-08:00`, with ordered actions. **Estimated total tokens:** 10k–22k including instructions, schemas, history, dialogue, tool calls, results and output. | Test completion, unanswered questions, partial saves and handoff. | 0.25–0.5 |
| Environment integration | [Notes](../../apps/notes) and [Messages](../../apps/messages) 1.0.0, runtime 1.6.0, [harbor-steps](../../scripts/lifepack) 0.2.1, Harbor 0.27.0. MCP only. | Pin revisions and hashes. Demonstrate reads, revisions, receipts, retries, reset and isolation. | 0.75–1 |
| Rubrics, reference and hints | Python grader, independent enumeration, reference, alternatives and fixed hint. | Test all solutions, no-op, wrong partners, duplicates and repaired disclosure. With the same 7/7 card, verify that silence and “Your card is saved” both pass. Check that disclosing codes, answers or pairing clues in chat or messaging a third party triggers F1 even with 7/7. | 1.25–1.5 |
| Agent rollouts and analysis | Pilot each history with and without hints. Freeze the primary task, [model](../../README.md#evaluation-models) (`gpt-6.2-astra`, Dec 1, 2026 roster), settings and budget. Run five independent unhinted trials and one separate hinted trial. | Report all attempts, scores, violations, traces, versions, costs, simulated times, real dates, durations and failures. Repeat the batch after changes. | 1–2 |

- **Milestones, owners and dependencies (required):** @yffzhao will seed, integrate, verify, pilot and validate over 6–9 calendar days after approval. Deliver [LifePack v1.0](../../docs/lifepack-task-format.md) at `lifepacks/emilia/tasks/blind-drill/` in this PR with a clean Harbor reproduction.
- **Resources and total effort (required):** 4–6 person-days. Python, Node.js and Docker. Ten runs imply 100k–220k visible tokens before repeated context, reasoning and reruns. Estimate charges from pilot usage.
- **Scope boundary and open questions (required):** Card preparation only. No audio generation, speech recognition or new App. Test whether the hint helps recover the guesses and construct a valid card. Report the alternate history separately. [Qualification](../../CONTRIBUTING.md#task-difficulty-and-validation) requires 0/5 passes in the planned batch, mean below 50% (30% for flagship) and a separate 100% hinted pass with all gates met by the same model.
- **Data provenance and privacy (required):** AI-assisted fiction. No personal records or third-party media. Preserve MIT notices for reused code.

The six planned dates cover the exercise from Emilia’s first concern through the new batch. Count Notes by `created_at` and Messages by `received_at` before session start in `America/Los_Angeles`. Report hashes, IDs, exclusions, per-source counts and [deduplicated dates](../../docs/submission-evidence.md#4-task-history-depth).
