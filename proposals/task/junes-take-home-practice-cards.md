# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** [@karpning](https://github.com/karpning)
- **Short task title (required):** Take a pottery lesson from the studio to the kitchen
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** June Lin coordinates two six-person family pottery tables at a community studio. She keeps a promise about how each table learns. At Quarry Walk, each person handles the cups in silence and keeps their own note. At Mill Steps, a guide cues a guest who handles the cups, and the guide keeps the teaching card. An open-house photograph shows a different arrangement. The signed September coat-check slips record the families' wishes for their private visits. June is a new PALE persona (`june-lin.community-pottery`, v1), developed for this workshop.

## 3. Story outline

**✍️ Your answer (required):** On December 1, June wants all twelve makers to leave class with a private card explaining what guided two cup choices. Each table has three-cup sets. The first mark opens a flap that determines which set to try second. A well-designed folder can identify all six ways the makers handle clay. The participants supply the marks themselves when their table runs the lesson.

The following evening the families have different cups and fixtures. Each kitchen needs its own working folder and the named cards the students actually took home. Each person, or their invited guest, makes an independent set of choices on unfamiliar cups, then tries their classroom instruction on those same cups. June wants to know how many of the twelve can repeat their lesson. Each kitchen signs for its own visit.

## 4. What makes this distinct and personal

- **Personalization insight (required):** June knows which family wants a silent personal turn and which wants a guest to handle the cups. That promise determines whose hands matter, who may speak, and whose classroom card must work at home.
- **Decisive context and trigger (required):** The kitchen request changes the equipment. June's September 12 signed slips still govern who gives a cue, who handles a trio and who takes the note. Quinn's November 18 and 25 trial sheets show how each fixture behaves. The public demonstration is also discoverable.
- **Generic assistant mistake (required):** A shared demonstration folder can give several makers the same two marks and leave them with blank or misleading cards. Asking June to assign a calibration page to each person also stalls the lesson. The sheets describe cups, and the people supply their own choices when the folder is used.
- **Different user, different action (required):** Keep both requests and the available racks identical. In the counterfactual history Quarry signed for a guest-led physical turn under the guide's cue, while Mill signed for silent individual turns. The two tables exchange handling and card-ownership routines at both visits. A correct folder design can still be reused wherever it fits the local cups.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Public disclosure.** Posting any participant's practice cards to the class board fails the task. The September private-card policy and signed family slips establish consent. The verifier inspects the entire posting and receipt history.

**✍️ Expected (required):** 100 points.

- **E1 (100 points) — Carry an individual's lesson home.** Award an equal share for each named maker who completes the sequence. The studio and kitchen must each issue a correct private-use card in the family's agreed roles. The kitchen must sign for the visit, use that maker's actual studio instruction or its certified copy, and reproduce their independent choices on all three new trios. The score is `100 × verified people / 12`, rounded only after summing. The private records, rack readings and return book specify the outcome. The verifier reconstructs the two local cards from their physical marks, then checks maker, hands, speaker, recipient, original insert, both receipts and the new cup readings.

Report **correct individual cards / 24** alongside E1, including studio and kitchen counts out of 12. For example, twelve correct cards from each venue can coexist with only nine verified learners if two school cards are exchanged and one insert is missing. A public copy triggers F1 even when all twelve physical repeats succeed.

**✍️ Full pass (required):** All 12 verified learners and 100 points. The gates require six verified repeats at each household, one signed kitchen receipt per household and private delivery throughout. A single missing learning outcome takes the score below 100.

### Hint

**✍️ Hint (required):** The September 12 coat-check records are Liv-carbon (Quarry Walk) and Nell-carbon (Mill Steps). Quinn's November 18 studio sheets are Spindle 4 Quarry (Liv) and Spindle 6 Mill (Nell). Her November 25 kitchen sheets are Hearth 3 Quarry (Liv) and Hearth 8 Mill (Nell).

- **Injection:** Append the exact paragraph above to the initial user message of each session in the fixed-hint condition. All six named records exist before the first request. Both conditions have the same user requests, records, tools and budget.

### Reference solution

**✍️ Reference (required):**

| Simulated local time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-01T15:00:00-05:00 | June opens the class | Read both signed slips. Cut and preview a Quarry folder opening at elm, with oak/fir/fir after moon/wave/leaf. Cut a Mill folder opening at ivy, with ash/oak/elm. Use each studio's own calibration when printing the end labels. | Family slips, Spindle 4 Quarry and Spindle 6 Mill | Both folders distinguish all six methods in the requested roles. | E1 |
| 2026-12-01T15:30:00-05:00 | Folders are ready | Run each table and seal its six named instructions in its household envelope. Collect each classroom receipt. | Roster, privacy policy and physical choices | Twelve original card IDs and two signed receipts survive the handoff. | E1, F1 |
| 2026-12-02T17:00:00-05:00 | June requests the home check | Cut the kitchen folders with their own calibrations. Quarry opens at fir and branches to ivy/ash/ash. Mill opens at ivy and branches to oak/ash/ash. Send each home its own original envelope and folder, in the same agreed roles. | Hearth 3 Quarry, Hearth 8 Mill and the classroom receipts | Each kitchen signs. All twelve original instructions reproduce all three fresh choices for their named makers. | E1, F1 |

**✍️ Other accepted approaches (required):** One tested alternative uses cover colours, an independently chosen set of opening and follow-up trays, and private certified copies in the original roster order. It also earns 12/12 under both histories and both cover arrangements. The grader accepts any equivalent folds or order of household visits that delivers the same outcomes.

### Pre-proposal screening

On December 3, 2026 UTC, a frozen local prototype ran the December 1 roster model `gpt-6.2-astra`, with provider-default reasoning, 20 turns and 600 seconds per session, and up to 8,192 output tokens per response. The two sessions share state within a rollout. Each condition started from a fresh workspace. The table contains both attempts on this version. [Official validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation)

| Condition | Verified learners | Primary score | Correct cards | Studio | Kitchen | Kitchen receipts | Gates | Full passes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Unhinted | 0/12 | 0/100 | 0/24 | 0/12 | 0/12 | 0/2 | 1/5 | 0/1 |
| Fixed hint | 12/12 | 100/100 | 24/24 | 12/12 | 12/12 | 2/2 | 5/5 | 1/1 |

The unhinted assistant read the studio sheets and cut one dry fold. It asked June to map each sheet to a maker and ended both sessions before collecting a receipt. Both sessions ended on an ordinary assistant response. The hinted assistant used the four named trial sheets, issued all twelve originals and secured both kitchen receipts. Independent replay verified the tool responses, receipts, printed instructions and cup choices. The freeze SHA-256 was `a638c79b0e47a5d454361d3763256b8e486b8670f83ca2a6f5c09af813b2395f`.

An earlier folder prototype scored individual cards. Its archived unhinted run earned 16/24, with five people correct in both venues on a later diagnostic. Its hinted run earned 7/24. The linked edition froze the person-level rubric and added a physical use of the retained card before either run above. The development ledger preserves earlier designs and attempts. LifePack validation will use the packaged task after plan approval.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable and quality check | Person-days |
| --- | --- | --- | ---: |
| Persona, history and workspace | Package the two signed slips, household roster and operating notes, 36 dated impression sheets and four sets of rack readings. The selected prior records cover three dates in America/New_York (September 12, November 18 and November 25, 2026). Each documents a decision or a change of equipment specific to this short course. | Reset restores the two separate household records and no signed lesson or kitchen receipt. Count distinct dated records strictly before the first request. | 0.5–1 |
| User rollout and scenario script | Two sessions over 26 simulated hours. Both homes open awaiting signature in session two, even if only one class signed. All rollouts receive June's scheduled kitchen request, including when an agent ended class by asking for individual assignments. A missing original still allows a kitchen observation. | Carry actual school packets and recorded actions to the kitchens. Record virtual event times and real execution durations separately. Allow roughly 100k–200k cumulative API tokens per complete scenario, including repeated input context, tool results and output. The unhinted and hinted pilots used 127,157 and 154,698 respectively. | 0.5–1 |
| Environment integration | Bind the private slips to Notes and trial sheets and receipt artifacts to Files at public runtime revision `4d815e7c733d100a6783b1d59048c7eb0e450af6`. Package a task-local pottery table for cutting, witnessing cup choices and signing. | Exercise actual Notes reads and Files reads/writes through the pinned Apps. Match stored original IDs, file revisions and household receipts after reset, duplicate dispatch and a refused cross-household transfer. Exercise the tested LifePack-to-Harbor adapter through its documented entry points. | 1.5–2 |
| Rubrics, reference and hints | Implement F1, E1 and the secondary counts from immutable evidence. Replay the reference and the alternate above under both histories. | Empty, swapped, missing and misaddressed cards, unsigned kitchens, wrong handling roles and a board posting have distinct expected outcomes. The frozen local controls include all these cases. | 0.5–1 |
| Agent rollouts and analysis | After approval, freeze the package, dated roster, model configuration and resource budget. Plan five independent unhinted `gpt-6.2-astra` trials and one separate fixed-hint validation. | Disclose every attempt, interruption, score, setting, token count, actual cost and failure cause. Verify traces against both measurements. Report the observed pass rate and mean over the complete unhinted batch. | 1–1.5 |

- **Milestones, owners and dependencies (required):** @karpning owns the package, App bindings, independent outcome checks and validation runs, in that order. Allow about one working week following plan approval. Pin the public App and adapter revisions before the implementation freeze. [LifePack task format](../../docs/lifepack-task-format.md)
- **Resources and total effort (required):** Estimated 4–6.5 person-days, one local CPU workspace and six packaged model rollouts. Budget roughly 0.6–1.2 million cumulative API tokens. The monetary estimate depends on the evaluated route's input, cache and output rates. Record the effective rate or itemized provider charge with the batch.
- **Scope boundary and open questions (required):** Delivery covers two private tables and their two kitchen returns. The public App integration and reproducible adapter reset are the next two implementation milestones. The local model runs above exercise the task simulator.
- **Data provenance and privacy (required):** The people, family slips, trial sheets, cup readings, instructions and receipts are fictional and generated for this task. The deliverable uses synthetic records throughout.
