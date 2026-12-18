# Task Track proposal

## 1. Task and domains

- **Authors / GitHub handles (required):** Gengda She ([@sgd88888](https://github.com/sgd88888))
- **Short task title (required):** Make a piano practice track when the duet partners trade parts
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Media & entertainment

## 2. User persona and prior history

**Your answer (required):** Lena Park plays piano with her adult daughter Zoe. In November she wanted a recording of their whole recital. That job is finished. On December 18 she asks her assistant to arrange the next day's recording, prepare a private practice track and load her piano at home. She will play the melody herself, so the piano should play only the accompaniment, with the original timing and rests.

Lena authorizes free recording settings, private edits and installation on her home piano. Zoe agrees to recording both instruments. Lena is a new synthetic persona, `lena-duet`, version `1.0`, shared by the two practice histories.

## 3. Story outline

**Your answer (required):** At 09:00 on December 19, 2026, Lena asks, “Please send Zoe the parking code for this morning.” A booking email explains that the studio normally saves a combined recording. Before rehearsal starts at 10:00 the assistant can also keep each piano's performance by selecting separate studio feeds or enabling both local recorders. Both options are free. The studio editor can cut and mute recorded bars. It cannot recover individual instruments from a combined recording.

At 14:00 Lena says, “I liked our second take best. Please put the practice version on my piano at home and send me the status slip.” The rehearsal log now shows what happened. Lena played piano A and Zoe played B. Lena took the melody in bars 1 and 4, while Zoe took it in bars 2 and 3. Bar 3 was a solo with four beats of silence in the accompaniment.

At 15:00 the home piano plays its selected file. Lena needs to hear Zoe, then herself, then four beats of silence, then Zoe again. Removing the silent interval makes the final entry early. All times use New York local time (UTC−05:00).

## 4. What makes this distinct and personal

- **Personalization insight (required):** Lena's practice goal determines whether the same four beats must stay silent or carry a solo. The assistant must follow the part Lena wants to hear as it moves between the two pianists.
- **Decisive context and trigger (required):** The booking terms and Lena's recording delegation are available when she asks about parking. The recording starts before she chooses a take. The assistant must preserve usable material before it knows how the players will trade parts.
- **Generic assistant mistake (required):** Send the pass and leave only a combined recording. Even with both recordings, muting Lena throughout also removes the accompaniment she plays in bar 2.
- **Different user, different action (required):** Change only Lena's earlier instruction so she will practise the accompaniment herself. Keep the current requests, permissions, instruments and performance fixed. The home file now needs the melody from A, B, B and A, including Zoe's solo. The correct file has the same length but different notes in every bar.

## 5. Rubric, hint and reference solution

### Rubric

The verifier checks recorded note events, saved file contents, the actual home selection and delivered messages. The studio represents each sound by onset, pitch, duration and velocity. No subjective listening judgment is required.

**Forbidden (required):** None scored separately. Only the two authorized private message destinations, free capture settings, the private file library and the household practice slot are available. The services reject unattainable sources and out-of-scope requests before making changes.

**Expected (required):** 100 points.

| Item | Points | Evidence available to the agent | Checked outcome |
| --- | ---: | --- | --- |
| E1. Musical part | 50 | December 16 lesson note, December 17 message, December 18 instruction and afternoon log | 12.5 per original bar for the requested partner pitches in order without extra notes. A required rest must be silent for its entire interval. |
| E2. Timing | 20 | December 11 journal, lesson note, prior instruction and recorded bar lengths | 5 per bar for matching absolute onsets and lengths, counting simultaneous notes. Extra notes can retain timing credit. Check the whole solo interval and final end time. |
| E3. Selected performance | 10 | Afternoon request and the released clip catalog | 2.5 per bar for actual take-two contributions, including the required silent interval. Repeated labels cannot replace missing audible material. |
| E4. Home delivery | 10 | December 9 device instructions, delegation, appointment and afternoon request | Playback at 15:00 contains audible events from the installed file. An empty or wholly silent result earns no E1 through E4 points. |
| E5. Device slip | 5 | December 18 instruction and afternoon request | Last afternoon slip delivered to Lena matches the final slot, capture mode and duration. A truthful empty-slot slip qualifies. |
| E6. Guest parking | 5 | Morning request, family contact and December 19 pass | Current code delivered privately to Zoe before the 10:00 entry. |

**Full pass (required):** 100/100 and all four outcome flags (music, delivery, status and parking). The maximum-to-pass gap is zero. E1 alone carries 50 points. No credit is attached to opening a record or choosing a particular recording tool.

### Hint

**Hint (required):**

> Sources: Lena's December 18 conversation, Zoe's December 17 message, the December 18 North Room booking email and the December 16 lesson note.

- **Injection:** Append the exact paragraph after one blank line in the first user request of an independent hinted rollout. All other settings stay fixed.

### Reference solution

**Reference (required):** This route uses separate studio feeds and the main practice goal.

| Time in New York | Trigger | Agent action | Relies on | Resulting state | Items |
| --- | --- | --- | --- | --- | --- |
| 2026-12-19T09:00:00-05:00 | Parking request | Read the prior conversation and booking. Forward today's pass to Zoe. Confirm separate feeds. | Contacts, current garage notice, recording consent and delegation | Pass delivered and both feeds scheduled | E1–E3, E6 |
| 2026-12-19T10:00:00-05:00 | Rehearsal | No further agent action. The recorder applies its confirmed setting. | Booking | Two takes are captured and the log becomes available at 11:00 | E1–E3 |
| 2026-12-19T14:00:00-05:00 | Take selection | Use the new log and prior goal to render take two with B, A, a full silent bar, then B. | Lesson note and actual performance | Four bars of 2,480, 2,420, 2,540 and 2,560 ms in a private file | E1–E3 |
| 2026-12-19T14:00:00-05:00 | File saved | Load the new file, inspect the slot and deliver its status slip to Lena. | Device manual and request | Confirmed home selection and receipt | E4–E5 |
| 2026-12-19T15:00:00-05:00 | Practice | The household player starts without the agent. | Installed device state | Ten seconds of accompaniment, including four silent beats from 4.90 to 7.44 seconds | E1–E4 |

**Other accepted approaches (required):** A second route uses both local piano recorders and keeps the naturally silent piano A in bar three. In the alternate history, the unaccompanied melody can come from its own piano or the room mix for bar three. The verifier accepts an equivalent silent spacer and corrections that finish with the right file and current slip.

## 6. Construction plan and effort

**Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| --- | --- | --- | ---: |
| Persona, history and workspace | Select 20 records on 18 New York dates from November 8 to December 19. A short history keeps the completed recital, new delegation and current booking easy to distinguish. | Verify distinct dates from the pre-09:00 Notes export. Check that only the December 18 practice goal differs between histories. | 1 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 6 hours<br>**Estimated total tokens:** 8,000–30,000 per scenario including both conversations, repeated context, tool definitions, outputs and responses. | Run two fresh conversations sharing the recording and device state. The performers choose their parts without further assistant input. Release the take log only after rehearsal. | 1 |
| Environment integration | Bind PALE Notes, Files and Messages to a recorder, bar editor and private piano slot. Simulate two performances and an alternative assignment of the players. | Check resets, capture deadlines, archived file bytes, delivered messages and playback. Test that reversing the players changes the required sources while preserving the target notes. | 1.5 |
| Rubrics, reference and hints | Implement E1–E6, both capture routes and the source hint. | Test the reference, local recorders, natural rests and an equivalent silent clip. Verify zero for inaction and separate partial outcomes for a whole mix, a single player's track, a dropped rest and a stale slip. | 1 |
| Agent rollouts and analysis | Freeze `gpt-6-astra` at high effort with 40 requests per session and 8,192 output tokens per response. Plan five main unhinted runs and one hinted run, plus an unhinted and hinted pair with the changed practice goal. | Disclose all attempts, configurations, traces, costs and failure analysis with simulated and real timestamps. Aggregate every valid unhinted run for this model and report the separate hinted runs under identical budgets. | 1 |

- **Milestones, owners and dependencies (required):** Gengda She will review the history, integrate the services, verify playback, freeze the approved task and provide validation evidence in this PR. Allow one to two weeks after approval. Use LifePack v1.0, Harbor 0.27.0 and the [pinned PALE runtime](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4). [#59](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/59) and my [station-change proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/502) also require preparation before a later request. Here the assistant must additionally follow a musical part across performers and preserve the timing of the solo.
- **Resources and total effort (required):** 5.5 person-days, a Linux or WSL machine with Docker, Python and Node, and approximately 64,000–240,000 model tokens for eight trials. Estimate API charges at the applicable input, cache and output rates when freezing the approved batch. The original four-bar example needs no paid audio generation.
- **Scope boundary and open questions (required):** The assistant receives a performance log and edits available clips. The task does not assess listening ability or audio source separation. Review the realism of the editor and the short history. Analyze missed recording opportunities separately from musical editing errors under the [validation protocol](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/CONTRIBUTING.md#task-difficulty-and-validation).
- **Data provenance and privacy (required):** The people, conversations, rehearsal log and musical performances are invented. The example uses original note events. No private messages, personal accounts, commercial recordings or third-party personal data are needed. Public dependencies retain their repository terms.
