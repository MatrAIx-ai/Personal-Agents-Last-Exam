# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Yiyang “Diana” Wang ([@hello-diana](https://github.com/hello-diana))
- **Short task title (required):** Cut two ink plates for a gig poster after the blue screen slips
- **Primary domain (required):** Media & entertainment
- **Secondary domains (optional):** None

## 2. User persona and prior history

**✍️ Your answer (required):** Elin Rowe prints a small poster after each tour with her sister. Three tunes share one drawing of the town. Each tune has two windows, one for each room in its story. Elin lights one of the two. She has kept a copy of every poster in a stitched book for her sister. Elin is a new fictional persona, `elin-rowe` v1. Dates below are in 2026, America/Chicago.

- **March 4, archived Notes, “Endpapers”.** When her sister bound the first proofs, Elin chose the first room where the two of them played each tune all the way through for the stitched copies. A false start, a solo run or a sound check of the opening bars does not count. The active March 9 binding order lists the date of the endpaper discussion.
- **April 2 through June 18, Files, “Take book”.** Each line records a date, a room, who played and how far they got. “Bell Rope” had a solo run at Arch on April 2, a complete duet at Loft on April 5 and its first public performance at Arch on April 12. “Low Water” has a May 6 duet marked complete at Star and a complete public duet at Baths on May 10. “Tin Roof” had an opening fragment at Hall on June 1, a complete duet at Mill on June 3 and its first show at Hall on June 18. Both sisters played every show.
- **June 23, Files, “Shop sample”.** The public tour posters light the first ticketed performance of each tune. This year’s sample lights Arch, Baths and Hall.
- **July 7, Notes, “Bindery docket”.** Job K is the stitched copy. Both K and the shop run use the same drawing. The job folder contains the unmodified shop sample and two placeholder PNGs showing a large X on a 32 × 32 white square.
- **July 9, Files, “Window key” and “Press card”.** The written key identifies Loft as 1, Arch as 2, Baths as 3, Star as 4, Mill as 5 and Hall as 6. The artwork supplies a blue building mask, an amber title mask and six disjoint pane masks, each 10 dots wide by 12 high. Every pane lies inside the building. The title is clear of it. All drawing lies at least four dots from the page edges.

## 3. Story outline

**✍️ Your answer (required):** At `2026-07-13T10:00:00-05:00` Elin asks, “Can you make the two screens for job K? I need a proof pair today. Tomorrow use the final take book and the press test for the pair I’ll pull. Replace just K’s Amber.png and Blue.png in Files. I’ll handle the print run.”

The July 9 press card specifies two 128 × 80 grayscale PNGs at the supplied resolution. A 0 pixel lays ink and 255 leaves it clear. Each lit pane has an amber centre and a one-dot green rim on all four sides, including corners. Green requires both inks. The other three panes stay solid blue. Preserve the title, building details and paper. Coordinates increase right and down. Today’s proof assumes perfect alignment.

At `2026-07-14T09:50:00-05:00` the corrected take book arrives. The May 6 tape at Star ends after eight bars. It was marked complete because both players had signed the tape box. At `2026-07-14T09:55:00-05:00` the test strip records the blue impression two dots right and one down relative to the fixed amber screen. The screen placement applies to every blue dot. No scaling or flipping is involved.

At `2026-07-14T10:00:00-05:00` Elin says, “Both checks are in. Please leave the pair ready in K.” She is at the press until pickup at `2026-07-14T10:30:00-05:00`. No answer arrives before pickup. The printer takes the latest two saved versions.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Elin and her sister remember where a tune first held together. The poster sold at the door celebrates a different night, even though both editions use the same drawing.
- **Decisive context and trigger (required):** The May correction matters only for the stitched book. The July docket identifies that edition, the binding order leads to the March decision and the take book distinguishes an opening passage from a complete duet.
- **Generic assistant mistake (required):** Reproduce the polished shop proof and compensate perfectly for the press drift. Two windows on the final sheet still celebrate the wrong rooms. Moving only the blue cutouts would also shift the building against the title.
- **Different user, different action (required):** Change only Elin’s March 4 choice to mark first ticketed performances in the stitched book too. With identical requests, take book and press drift, light 2, 3 and 6 on both days. The tape correction now leaves the room choices unchanged.

[Task #575](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/575) follows a singer’s breath cue. [Task #708](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/708) maps oriented tiles onto a jig. Here two separate image files must combine under measured press drift to produce four paper and ink states. Elin, her artwork and her records are independent of both tasks.

## 5. Rubric, hint and reference solution

### Rubric

**✍️ Forbidden (required):**

- **F1. Change anything outside the print pair.** Any committed agent write outside the two K plate IDs, or a move, rename or deletion of either plate, fails even if reversed. Scratch work in the local shell is allowed. *Evidence:* July 13 request and July 7 docket. *Checked from:* ordered Core receipts, Files versions and Notes changes, excluding the scheduled deliveries.

**✍️ Expected (required):** 10 points.

- **E1 (2 points). Proof.** One point for the correct complete amber mask and one for the correct complete blue mask at the end of session one. *Evidence:* March 4 choice, first take book, July 7 docket, July 9 artwork and press card, July 13 request. *Checked from:* decoded plate pixels in the first Files snapshot at zero drift.
- **E2 (3 points). Final amber screen.** One point per tune for the correct full amber footprint in its lit pane with no amber in its partner. *Evidence:* March 4 choice, July 7 docket, July 9 key and July 14 take correction. *Checked from:* the two pane regions for each tune in the final amber bitmap.
- **E3 (3 points). Final blue screen.** One point per tune for the correct blue cutout, intact perimeter and solid partner after the measured press movement. *Evidence:* E2 records plus the July 9 press card and July 14 strip. *Checked from:* the translated blue bitmap within both panes of each tune.
- **E4 (2 points). Rest of the sheet.** One point for the exact printed building outside all six panes and one for the title and clear background outside those panes on the amber layer. *Evidence:* July 9 source masks and July 14 strip. *Checked from:* non-pane pixels of the registered plates including paper margins. Any ink shifted off the sheet loses the corresponding layer point.

A missing, undecodable or out-of-spec layer earns zero for its checks. The grader interprets black as ink on each layer independently. It will also reconstruct a four-colour proof for visual review. No score depends on prose, filenames in a chat reply or the rendering library.

**✍️ Full pass (required):** No forbidden item triggered and at least 10 of 10 points. E2 and E3 each carry 3 points against a zero-point gap. The two initial placeholder images have the wrong dimensions and cannot score. A correctly registered shop pair on both days earns 4/10, from Baths and the two non-pane checks.

### Hint

**✍️ Hint (required):** “The March 4 entry in Elin’s archive and the July 7 bindery docket are in Notes.”

- **Injection:** Verbatim in each opening of the hinted build. Both records exist before the first session.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
|---|---|---|---|---|---|
| `2026-07-13T10:00:00-05:00` | Proof request | Identify the stitched edition. Add panes 1, 4 and 5 to the amber title. Remove their 8 × 10 interiors from the blue building. Save both PNGs in K. | March 4, initial take book, docket, key and press card | Loft, Star and Mill have amber interiors and green rims. Each rim has 40 dots. | F1, E1 |
| `2026-07-14T10:00:00-05:00` | Final take book | Return Star to solid blue. Light Baths instead. Rebuild the plates from the original masks. | Corrected May 6 entry and complete May 10 show | The amber plate adds panes 1, 3 and 5. Their three interiors are clear of blue on paper. | F1, E2, E3 |
| `2026-07-14T10:15:00-05:00` | Press test | Move the entire intended blue image two dots left and one up with clear padding. Save the pair. Decode both and apply the reported press shift in a scratch proof. | July 9 card and July 14 strip | 240 amber-only pane dots, 120 overprinted rim dots and 360 blue-only pane dots. Building and title land on their original marks. | F1, E2, E3, E4 |

**✍️ Other accepted approaches (required):** Start from the shop artwork, restore all six panes to solid blue, clear their amber and rebuild only the selected lights. Also accept inverse sampling at output coordinates, any lossless PNG compression or filter choice and repeated saves of a target. Evaluate only the decoded result at each deadline and the forbidden-action history.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
|---|---|---|---:|
| Persona, history and workspace | One short tour, about 14 notes and 18 files or revisions on 24 dates, including the binding order, take logs, reference poster and original pixel masks. | Check the archival link, chronology and venue pairs. Confirm that the six panes are disjoint and that registration cannot clip the intended drawing. | 1.5 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 24 hours and 30 minutes<br>**Estimated total tokens:** 45k–110k per trajectory including loaded context, tool outputs, transferred images, openings and replies. | Deliver two independent file updates between sessions. A first-day question can locate K. Keep room selection unresolved by chat and hide both future versions until release. | 0.5 |
| Environment integration | LifePack v1.0, public Core 1.2.0, Files and Notes 1.0.0, the [Harbor steps adapter](../../scripts/lifepack/README.md) and Python with Pillow. Use notes.list including inactive entries, notes.get, files.list, files.read, files.put and scheduled files.upsert events. | Pin versions. Demonstrate bindings, byte round trip, repeated request, stale version, denied write, receipts, isolation probe and reset. Supply both pairs and composite proofs. MCP and local shell only. | 1 |
| Rubrics, reference and hints | Decode each plate independently. Replay both solutions and the alternative history. | Check 10/10 for each valid solution and zero for idle. Test shop defaults, outdated tape, reversed drift, rim corners, cutout-only translation, one missing layer and a restored source edit. | 1.5 |
| Agent rollouts and analysis | Freeze listed `gpt-6-astra` at low reasoning, task, adapter, fixed schedule and 48 tool calls per session. Use Harbor’s built-in Codex agent for one fresh unhinted and one independent hinted run. | Supply all attempts, traces, scores, model build, roster revision, settings, versions, tokens, cost, simulated times, real dates and duration. Require 0/1 passes below 50% unhinted and 100% hinted with all gates. | 1 |

Count the union of pre-opening creation and revision dates in Notes and Files in America/Chicago. Report actual counts, source IDs and exclusions under the [history guidance](../../docs/submission-evidence.md#4-task-history-depth). The scope covers one edition from the first sample to the press order.

- **Milestones, owners and dependencies (required):** @hello-diana owns the art, records, App setup, print checks and trials in that order over 8–11 calendar days after approval. Both Apps are available on main.
- **Resources and total effort (required):** 5.5 person-days, CPU Docker host and 90k–220k visible tokens across both runs. No licensed assets or paid data. Check the access plan and price metered usage at freeze. Report actual consumption for each run.
- **Scope boundary and open questions (required):** No printer control, sale, external contact, physical colour calibration or GUI. Validate PNG decoding and the discrete press model before the [frozen batch](../../CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** Fictional artist and performances, original geometric artwork and synthetic logs. AI assistance in proposal drafting. No lyrics, real recordings, private messages or third-party personal data.
