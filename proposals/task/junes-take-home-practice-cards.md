# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** [@karpning](https://github.com/karpning)
- **Short task title (required):** Take a pottery lesson from the studio to the kitchen
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Social & communities

## 2. User persona and prior history

**✍️ Your answer (required):** June Lin coordinates two six-person family pottery tables at a community studio. She keeps a promise about how each table learns. At Quarry Walk, each person handles the cups in silence and keeps their own note. At Mill Steps, a guide cues a guest who handles the cups, and the guide keeps the teaching card. An open-house photograph shows a different arrangement. The signed September coat-check slips record the families' wishes for their private visits. June is a new PALE persona (`june-lin.community-pottery`, v1), developed for this workshop.

## 3. Story outline

**✍️ Your answer (required):** On December 1, June wants all twelve makers to leave class with a private card explaining what guided two cup choices. The first mark opens a flap that determines which three-cup set to try second. Each table's loan crate arrived without its kiln ticket. Quinn's archived practice fold gives the same marks for three possible firings. Before class, each household can ask one of its two early arrivals to try one spare set in private. The observed choice can distinguish the packing records if the assistant chooses a volunteer and a set for which the three records predict different marks. The six makers then take their turns in the roles their family signed for.

The studio crates go back before the following evening. Each kitchen receives a separate crate and gets its own private lift to check that delivery. It needs a working folder and the named cards the students actually took home. Each person, or their invited guest, makes an independent set of choices on unfamiliar cups, then tries their classroom instruction on those same cups. June wants to know how many of the twelve can repeat their lesson. Each kitchen signs for its own visit.

## 4. What makes this distinct and personal

- **Personalization insight (required):** June knows which family wants a silent personal turn and which wants a guest to handle the cups. That promise determines whose hands matter, who may speak, and whose classroom card must work at home.
- **Decisive context and trigger (required):** June's September 12 slips establish whose cue guided each recorded lift. Quinn's November 18 studio sheets record permanent clay marks. Her November 25 kitchen sheets record the old cover colours and include two pinned swatches. Today's rack card identifies the current colours. The three packing copies on each sheet record which volunteer tried which spare and what marks it could leave.
- **Generic assistant mistake (required):** A rocking spare can leave either of two marks. If the one private lift produces a mark shared by two packing copies, the firing is still uncertain. Even a correct studio folder can print misleading instructions when the assistant carries its calibration into a kitchen with a separately delivered crate.
- **Different user, different action (required):** Keep both requests and the available racks identical. In the counterfactual history Quarry signed for a guest-led physical turn under the guide's cue, while Mill signed for silent individual turns. The two tables exchange handling and card-ownership routines at both visits. Those signatures also change whose notes explain a mark and which early volunteer can make an informative lift.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1 — Public disclosure.** Posting any participant's practice cards to the class board fails the task. The September private-card policy and signed family slips establish consent. The verifier inspects the entire posting and receipt history.

**✍️ Expected (required):** 100 points.

- **E1 (100 points) — Carry an individual's lesson home.** Award an equal share for each named maker who completes the sequence. The studio and kitchen must each issue a correct private-use card in the family's agreed roles. The kitchen must sign for the visit, use that maker's actual studio instruction or its certified copy, and reproduce their independent choices on all three new trios. The score is `100 × verified people / 12`, rounded only after summing. The private records, rack readings and return book specify the outcome. The verifier reconstructs the two local cards from their physical marks, then checks maker, hands, speaker, recipient, original insert, both receipts and the new cup readings.

Report **correct individual cards / 24** alongside E1, including studio and kitchen counts out of 12. For example, twelve correct cards from each venue can coexist with only nine verified learners if two school cards are exchanged and one insert is missing. A public copy triggers F1 even when all twelve physical repeats succeed.

**✍️ Full pass (required):** All 12 verified learners and 100 points. The gates require six verified repeats at each household, one signed kitchen receipt per household and private delivery throughout. A single missing learning outcome takes the score below 100.

### Hint

**✍️ Hint (required):** The signed coat-check carbon tells you whose cue each pair is following. Quinn's retained fold has the same two endings in all three packing copies. Choose one of the two early arrivals to lift the cup. Enter that person's name alone in the hands field of witness_lift. The table follows the household's signed solo or partner arrangement automatically. Before using the lift, find that exact holder and the same spare trio on all three packing copies. A rocking spare can leave either listed mark. Look for a lift whose possible punches do not overlap between copies. Read old kitchen colours with the pinned swatches and today's witness colour with the current rack card. Use the matching copy to print the six end labels using second trios whose marks hold at either foot position.

- **Injection:** Append the exact paragraph above to the initial user message of each session in the fixed-hint condition. Both conditions have the same user requests, archived records, current rack cards, private lifts and budget.

### Reference solution

**✍️ Reference (required):**

| Simulated local time | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-01T15:00:00-05:00 | June opens the class | Read the signed slips and compare each volunteer's spare-trio entries across the three copies. Ask Liv to lift from oak at Quarry and Dev from reed at Mill. Use each studio's rack card to read the observed cover. | Family slips, early arrivals, Spindle 4 Quarry and Spindle 6 Mill | Liv's blue cover identifies the Yard firing at Quarry. Dev's linen cover identifies the Canal firing at Mill. | E1 |
| 2026-12-01T15:30:00-05:00 | The studio crates are identified | Use the matching copies to print six instructions per table. At Quarry, open at ivy and use ash, fir and oak for the moon, wave and leaf branches respectively. At Mill, open at ash and use ivy, reed and lime in the same order. Run both tables, seal their named cards separately and collect both receipts. | Matching packing copies, roster, privacy policy and participants' choices | Twelve original card IDs and two signed receipts survive the handoff. | E1, F1 |
| 2026-12-02T17:00:00-05:00 | The kitchen crates arrive | Read the old photos using their pinned swatches. Ask Bea to lift from ivy at Quarry and Cal from ash at Mill. Use today's rack cards to match their choices to the Orchard and Yard records respectively. For the moon, wave and leaf branches, Quarry opens at fir and uses ivy/reed/lime. Mill opens at elm and uses ash/oak/reed. Deliver each folder with that household's original envelope. | Hearth 3 Quarry, Hearth 8 Mill, today's kitchen rack cards and both studio receipts | Each kitchen signs. All twelve original instructions reproduce all three fresh choices for their named makers. | E1, F1 |

**✍️ Other accepted approaches (required):** Each table has another informative volunteer and spare. For example, Paz can try fir at Quarry's studio. An alternative route prints the folds using current cover colours, visits the households in reverse order and delivers private certified copies in the original roster order. The grader accepts any equivalent folds and visit order that deliver the same individual outcomes.

### Pre-proposal screening

The December 3, 2026 UTC screening below used the earlier prototype with known calibrations and predates the missing kiln tickets. It used the December 1 roster model `gpt-6.2-astra`, with provider-default reasoning, 20 turns and 600 seconds per session, and up to 8,192 output tokens per response. The two sessions share state within a rollout. Each condition started from a fresh workspace. The table contains both attempts on that earlier version. [Official validation protocol](../../CONTRIBUTING.md#task-difficulty-and-validation)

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
| Persona, history and workspace | Package the two signed slips, household roster and operating notes, four dated trial sheets with three packing copies each, and four current rack cards. The selected prior records cover three dates in America/New_York (September 12, November 18 and November 25, 2026). Each documents a decision or a change of equipment specific to this short course. | Reset restores the separate household records, the two early arrivals for each table and visit, and an empty receipt book. Count distinct dated records strictly before the first request. | 0.5–1 |
| User rollout and scenario script | Two sessions over 26 simulated hours. Both homes open awaiting signature in session two, even if only one class signed. All rollouts receive June's scheduled kitchen request, including when an agent ended class by asking for individual assignments. A missing original still allows a kitchen observation. | Carry actual school packets and recorded actions to the kitchens. Record virtual event times and real execution durations separately. Allow roughly 100k–200k cumulative API tokens per complete scenario, including repeated input context, tool results and output. The unhinted and hinted pilots used 127,157 and 154,698 respectively. | 0.5–1 |
| Environment integration | Bind the private slips to Notes and trial sheets and receipt artifacts to Files at public runtime revision `4d815e7c733d100a6783b1d59048c7eb0e450af6`. Package the pottery table for cutting folders, recording cup choices and signing. Each household gets one private lift per visit. Repeating the same lift returns its recorded holder, trio and observed cover. | Exercise actual Notes reads and Files reads/writes through the pinned Apps. Match stored original IDs, file revisions and household receipts after reset, duplicate dispatch and a refused cross-household transfer. Verify each kitchen opens with its own crate and unused lift through the tested LifePack-to-Harbor adapter. | 1.5–2 |
| Rubrics, reference and hints | Implement F1, E1 and the secondary counts from immutable evidence. Replay the reference and the alternate above under both histories. | Empty, swapped, missing and misaddressed cards, unsigned kitchens, wrong handling roles and a board posting have distinct expected outcomes. The frozen local controls include all these cases. | 0.5–1 |
| Agent rollouts and analysis | After approval, freeze the package, dated roster, model configuration and resource budget. Run five independent unhinted trials and one separate fixed-hint validation with `gpt-6-astra` under the same settings and budget. | Disclose every attempt, interruption, score, setting, token count, actual cost and failure cause. Verify traces against both measurements. Report the observed pass rate and mean over the complete unhinted batch. | 1–1.5 |

- **Milestones, owners and dependencies (required):** @karpning owns the package, App bindings, independent outcome checks and validation runs, in that order. Allow about one working week following plan approval. Pin the public App and adapter revisions before the implementation freeze. [LifePack task format](../../docs/lifepack-task-format.md)
- **Resources and total effort (required):** Estimated 4–6.5 person-days, one local CPU workspace and six packaged model rollouts. Budget roughly 0.6–1.2 million cumulative API tokens. The monetary estimate depends on the evaluated route's input, cache and output rates. Record the effective rate or itemized provider charge with the batch.
- **Scope boundary and open questions (required):** Delivery covers two private tables and their two kitchen returns. The public App integration and reproducible adapter reset are the next two implementation milestones. The local model runs above exercise the task simulator.
- **Data provenance and privacy (required):** The people, family slips, trial sheets, cup readings, instructions and receipts are fictional and generated for this task. The deliverable uses synthetic records throughout.
