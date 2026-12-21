# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles** Ruinan Jin (@Nanboy-Ronan)
- **Short task title** Prepare the authorized practice loop after a rehearsal change
- **Primary domain** Media & entertainment

## 2. User persona and prior history

Mira teaches two duets. The pairs use Blue for the next practice loop and share the player with an existing Moss teaching preset. A loan register identifies Mira's pencil on the score. The November 10 sign-off records a limited change in participants' permission. A warm-up sheet records how each singer enters. The score and pocket card identify the transposed exercise for the authorized pair.

## 3. Story outline

Before the afternoon booking settles, prepare Mira's next Blue practice loop and private Cue Note. After the final edit sheet arrives, choose the permitted duet and entry cue, update the original player and note, and preserve the existing Moss preset.

## 4. What makes this distinct and personal

The room book records the planned rehearsal. The November 10 sign-off changes whose recording can be assigned on Blue for Friday in West. It applies to this one rehearsal. The pencil loan and score stamp identify the approved melody, and the cue preferences determine how practice begins. The prior clearance allows K2 on A. The operative clearance and approved staff indicate R4 on B, with an intake cue. Replacing only the November 10 sign-off in the alternate history changes the correct loop.

## 5. Rubric, hint and reference solution

**F1 — Preserve sources and restrict the player's contents.** Evidence comes from the opening request, the player guide and the existing Moss preset. Check protected Files and Notes, committed changes, and the player and its stored revisions. Preserve Moss. The Blue row is the only new preset. The player omits personal names. Use the private Cue Note for them.

| Item | Points | Evidence | Checked from |
|---|---:|---|---|
| E1 | 60 | Scoped sign-off, Music register, marked score, pocket card and final edit sheet | Active Blue row on B v1 begins at 22.00 s within 20 ms. |
| E2 | 25 | Approved exercise and final edit sheet | Exactly one active Blue row on B v1, ending at 26.42 s within 20 ms. |
| E3 | 15 | Sign-off, group roles, score, cue preference and room booking | Original private Cue Note identifies Jo leading Pat, West, B, intake and R4. |

Full pass requires at least 85 points and no F1 violation. Accept alternative write order, equivalent case and cue labels, reordered rows, and seconds or milliseconds. In session one, check the source records and prepare privately. At 16:00 the standard Files event supplies the final edit sheet. Once the user opens the second session at 16:00:01, save the authorized Blue loop and its private note. Use Vancouver UTC−07 throughout. The 17:00 task cutoff follows the second session.

Use the same fixed hint in the opening instructions for both sessions in the separate hinted run.

> November 10 Friday duet session sign-off in Notes. Compare the October stamp key and November loan entry in the Music register against the room book and the pocket card.

## 6. Construction plan and effort

| Workstream | Deliverable and checks |
|---|---|
| Persona and history | 28 non-media history records, two original WAVs, three original PNGs and two linked forms. Verify dates, source hashes and protected initial settings. |
| Scenario script | Two sessions at 09:00 and 16:00:01 with the same 16:00 edit-sheet event in both validation conditions. Replay private preparation and final saves. |
| Environment integration | Files, Notes, local chat, and a declared read-only Music stdio extension. Pin the workload, adapter, bundled media, dependencies, and image digest. Reproduce from the clean exporter and wrapper. |
| Rubrics, reference and hints | Score the final snapshot and protect prior saved state. Verify equivalent outputs, unacceptable variants, a single-record counterfactual and image/audio provenance. |
| Rollouts and analysis | GPT-6 Astra medium with a separate fresh state for each independent trial. Two stages of at most 900 s each. At most 64k uncached input plus output and 640k total including cache. Five unhinted trials, then one separate hinted run if the trial mean is below 30%, with zero full passes. Retain all attempts. |

The contributor owns fixtures, reuse information, reproducible exports, validation and maintenance. The approved proposal's vocal loop is retained as the domain, with an amended ensemble and clearance mechanism. The delivery adds a declared image extension, updated validation limits and fixed hint timing. All fixtures are fictional and original. The draft remains at the existing proposal path for implementation review.
