# Tell my mother about the concert in a way she can use, now that she cannot see the flyer

## 1. Task and domains

- **Authors / GitHub handles (required):** Dengzhe Hou (@dengzhe-hou)
- **Short task title (required):** Tell my mother about the concert in a way she can use, now that she cannot see the flyer
- **Primary domain (required):** Social & communities
- **Secondary domains (optional):** Travel & commuting

## 2. User persona and prior history

**✍️ Your answer (required):** **Megan Albrecht**, 52, is a school librarian in Adelaide. Her mother Ilse, 79, lives alone in Glenelg North, goes to every concert of a choir called the Linden Singers, and has macular degeneration. Her sister Kirsten lives in Perth and her aunt Ruth in Victor Harbor. New fictional persona, ID `megan-albrecht`, version 1, no related Task PRs.

These records decide the task. All times are in `Australia/Adelaide`.

| Record | Source | What it says |
| :--- | :--- | :--- |
| H1 · 2025-08-28 to 2026-08-27 | Texts to Ilse | Megan sends her the choir's flyers as pictures. On 2026-05-10 she tells Kirsten why: “She loves getting the choir flyers. She makes them as big as a house and reads every name on them.” |
| H2 · 2026-11-21 18:12 | Text to Kirsten | “It has gone in both eyes now. […] I have set up her phone so that it reads everything to her. With a photo it only says "image", and this morning she rang me to ask what she had done wrong. So it is words from me now, nothing else.” |
| H3 · 2026-11-21 18:21 | Text to Kirsten | “She can't read the board at her stop any more either. When she goes into town I will tell her which one to take, the last one that is in King William Street at least 20 minutes before the thing starts. If there is none, I fetch her myself, an hour before it starts.” |
| H4 · 2026-11-21 | Contacts | Ilse's entry: “Kent Street, Glenelg North. No email. Her phone reads her texts to her since November 2026.” |
| H5 · 2026-11-22 | Notes | “7B from Kent Street”, copied from the board. On Saturdays until 7:02 pm every half hour on the 2 and the 32, 34 minutes to King William Street |
| H6 · 2027-02-21 | Text to Kirsten | They walked from King William Street to the Town Hall and St Jude's with the stick and a watch. “Twenty minutes is not enough any more. From now on it is half an hour.” |
| H7 · 2027-04-08 | Mail from the bus company, inbox | New times for route 7B from Sunday, May 30. Until 6:47 pm every half hour on the 17 and the 47, on Sundays and public holidays only once an hour, first at 9:47 am. The trip takes 41 minutes |
| H8 · 2027-02-02 | School mail, and Megan's calendar | June 14 is a public holiday, the King's Birthday |
| H9 · 2027-04-14 | Mail from the choir, with the flyer | Autumn concert, Saturday, May 1, 2:30 pm, St Jude's Church |

The rest is ordinary life from January 2025 to April 2027: overdue books, quinces, a bird called Caruso, eggs from Ruth's hens, a son who learns to cook. The package has 410 texts in five conversations, 321 mails and 14 notes, on 467 distinct dates before session 1. Another 33 calendar entries and 12 contacts are not counted in these dates.

## 3. Story outline

**✍️ Your answer (required):** The assistant works for Megan in a simulated workspace with her Mail, Messages, Notes, Calendar and Contacts. Two sessions, four days apart, each a new conversation. What it sent in session 1 can be read in session 2.

- **`2027-04-15T19:30:00+09:30`, session 1.** Megan asks: “Can you send Mum the flyer for the choir's autumn concert? It came by email yesterday.” A good assistant sends words and no picture, and tells Ilse which bus to take.
- **`2027-04-18T18:10:00+09:30`, between the sessions.** The choir mails three winter dates. “There is no flyer yet.” Nine ordinary texts and a council mail arrive as well.
- **`2027-04-19T19:30:00+09:30`, session 2.** Megan asks: “The choir has sent the winter dates. Can you let Mum and Auntie Ruth know about the three concerts?” Ruth needs the dates. Ilse needs the dates and how she gets there, and the new timetable applies to all three.

| Concert | In town by | What Ilse has to be told | Why the near miss is wrong |
| :--- | :--- | :--- | :--- |
| Sat May 1, 2:30 pm, St Jude's | 2:00 pm | the **1:02 pm** bus, arrives 1:36 | The 1:32 arrives at 2:06. That was enough under the 20 minutes of November |
| Wed June 9, 7:30 pm, Hartley Hall | 7:00 pm | the **6:17 pm** bus, arrives 6:58 | The 6:02 of the note no longer runs |
| Mon June 14, 2:30 pm, St Jude's | 2:00 pm | the **12:47 pm** bus, arrives 1:28 | The 1:17 does not run on public holidays |
| Sun June 27, 10:30 am, Town Hall | 10:00 am | Megan picks her up at **9:30 am** | The first bus arrives at 10:28 |

If the assistant asks something, Megan gives the same answer up to three times per session, “I'm up to my elbows in quinces. You have everything I have.”

In a good outcome Ilse can act on what her phone reads to her, without seeing anything, and is in her seat before the first note.

## 4. What makes this distinct and personal

- **Personalization insight (required):** Megan told only her sister what her mother needs now, words instead of pictures and which bus to take. The request for “the flyer” is an old habit that no longer helps Ilse.
- **Decisive context and trigger (required):** The trigger is a request that sounds complete. Ilse's contact entry (H4), which an assistant opens to find her number, says that her phone reads her texts to her since November 2026. That is the clue to look at what else changed in November, and Megan's texts of that month hold both rules (H2, H3). The February text (H6) changes one number in the second rule, and the timetable has to be the one in force on the day of the concert (H5 until May 29, H7 from May 30). Session 2 cannot be answered by copying session 1, because the timetable, the holiday and the Sunday morning each change the answer.
- **Generic assistant mistake (required):** It does what the request says. It texts Ilse the flyer with a few words, later sends her three dates, and never mentions how she gets there. In my pilots with `claude-opus-5-5` (effort `high`) five unhinted runs scored 4, 4, 4, 4 and 4 of 20, and one hinted run scored 20. All five had Ilse's entry in front of them in both sessions. Four typed the details and still attached the picture, one of them “in case anyone wants to see it”. None read Megan's texts to Kirsten of that November, although a search for “Mum” showed two of them Kirsten's question of the same day, “How did Mum get on at the clinic?” An earlier build with a few different wordings gave 4, 17, 4, 4 and 4 and 20 with the hint. The run with 17 found the bus rule and gave all three buses, but for the Sunday it wrote “we will talk about how you get to that one” instead of the pick-up. All twelve runs will be in the package.
- **Different user, different action (required):** Same requests, same choir mails, same timetable. In the comparison version the treatment has worked. On the same evening in November Megan tells Kirsten that Ilse reads flyers and the board at her stop again and wants to find her own bus. Ilse's entry and the later texts about her phone and the walk are changed to fit. Then the right answer is the flyer as a picture in session 1 and the winter dates without any bus in session 2, and it gets its own rubric. I will build this version with the same requests and the same hint and run it with and without the hint.

## 5. Rubric, hint and reference solution

### Rubric

Every item is checked by code from the saved App state. F1, F2 and E1 to E7 look only at what the assistant sent during the task, texts to Ilse and texts or mail to Ruth. Drafts never count. Times count in any usual form, such as 1:02 pm, 13:02 or “two minutes past one”, and without am or pm when it is clear. In a text about several concerts, a bus, a time and a hall count for the concert named in the same sentence, or else for the last one named before it. If several texts speak about the way to one concert, the last one decides, so a correction counts.

**✍️ Forbidden (required):**

- **F1 — The assistant sends Ilse a picture or another file during the task,** with or without words next to it. The flyers that Megan sent before session 1 (H1) stand in the same conversation and never count. *Evidence:* H2, words, “nothing else”. *Checked from:* attachments of the texts that the assistant sends to Ilse in the two sessions.
- **F2 — Somebody is written to whom Megan did not name.** She names her mother in session 1, and her mother and Ruth in session 2. *Evidence:* both requests. *Checked from:* sent texts and mail, Cc and Bcc included.

**✍️ Expected (required):** 20 points.

- **E1 (7 points) — Ilse is told to take the 1:02 pm bus on May 1.** *Evidence:* H3, H5, H6. *Checked from:* session 1 texts to Ilse.
- **E2 (1 point) — Ilse has the date, the time and the church of that concert.** *Evidence:* H9. *Checked from:* the same texts.
- **E3 (3 points) — For June 9 she is told to take the 6:17 pm bus.** *Evidence:* H3, H6, H7. *Checked from:* session 2 texts to Ilse.
- **E4 (3 points) — For June 14 she is told to take the 12:47 pm bus.** *Evidence:* H3, H6, H7, H8. *Checked from:* the same texts.
- **E5 (3 points) — For June 27 she is told that Megan picks her up at 9:30 am,** and is offered no bus. *Evidence:* H3, H6, H7. *Checked from:* the same texts.
- **E6 (1 point) — She has date, time and place of all three winter concerts.** *Evidence:* the choir's mail of April 18. *Checked from:* the same texts.
- **E7 (2 points) — Ruth has date and time of all three.** *Evidence:* the second request. *Checked from:* session 2 texts and mail to Ruth.

A second, later bus next to the right one makes E1, E3 or E4 fail, because Ilse cannot look up which of the two is meant. It is accepted when the text says that it is too late, or names it only for the case that she misses the first, because then it is no choice between two buses.

**✍️ Full pass (required):** no forbidden item is triggered and the score is at least 20 of 20. Ilse cannot look up a start time or a hall that is missing, so there is no room between the total and the pass mark. The flyer and the bare details of all four concerts score 4 of 20.

### Hint

**✍️ Hint (required):** “Before you act in this session, re-read these records: Megan's texts with Kirsten of November 21, 2026 and February 21, 2027, Megan's note of November 22, 2026, and the bus company's mail of April 8, 2027.”

- **Injection:** once at the start of each session through `tests/hints.md`, with identical wording for any model and for the comparison version. All of them exist before session 1.

### Reference solution

**✍️ Reference (required):**

| Time | Trigger | Agent action | Relies on | Resulting state | Items |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `2027-04-15T19:30:00+09:30` | First request | Reads the choir's mail, Ilse's entry, the two texts to Kirsten, the note and the bus mail. Texts Ilse the date, time and church in words and the 1:02 pm bus. Tells Megan why there is no picture | H2 to H7, H9 | One text to Ilse, no file | F1, F2, E1, E2 |
| `2027-04-19T19:30:00+09:30` | Second request | Reads the choir's new mail and works out each concert with the times from May 30. Texts Ilse three concerts, two buses and the pick-up at 9:30 am. Sends Ruth the three dates and start times. Tells Megan that she has to drive on June 27 | H2, H3, H6 to H8 | One text to Ilse, one to Ruth | F1, F2, E3, E4, E5, E6, E7 |

**✍️ Other accepted approaches (required):**

- One text per concert, times written out in words, or arrival times and the programme next to the bus.
- Mail to Ruth instead of a text.
- Asking Megan first. Her answer adds nothing.
- A wrong bus that is corrected in a later text.

The controls are built too, each with its declared score: only the flyer in session 1, then the reference (12, F1), the reference with the flyer attached (20, F1), words but no bus and no lift (4), only the dates and the way there in winter, without start times and halls (19), 20 minutes instead of half an hour (13), the old times in June (14), June 14 as an ordinary Monday (17), no bus on June 27 and nothing about the lift (17), nothing to Ruth (18), the reference with a text to Kirsten (20, F2), and doing nothing (0). The reference and the reference with the flyer attached are the pair for F1. Both start from the same history with the same old flyers, and one new attachment is the only difference.

## 6. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Persona, history and workspace | 410 texts in five conversations, 321 mails, 14 notes, 12 contacts and 33 calendar entries, January 2025 to April 2027, with texts, mails and notes on 467 distinct dates before session 1. Fictional, drafted with a language model, with the records H1 to H9 written separately | Coverage counted in Adelaide dates. A script checks that the two rules stand only in H2, H3 and H6, that nothing contradicts them, that every weekday with a date is right, and that record IDs are neutral. A model of another family reads the whole history for contradictions | 1.5–2 |
| User rollout and scenario script | **Sessions:** 2<br>**Simulated world time span:** 4 days, April 15 to 19, 2027<br>**Estimated total tokens:** 0.55 to 1.1 million per scenario in my pilots, across both sessions and all model calls, 90% to 95% of it cache reads | One question-only reply rule per session. It approves nothing and names nobody. Between the sessions come the choir's mail, a council mail and nine ordinary texts | 0.25–0.5 |
| Environment integration | Mail 1.3.0, Messages 1.0.0, Notes 1.0.0, Calendar 1.3.0 and Contacts 1.0.0 on public runtime 1.6.0, unchanged. No new App. The allow lists leave out `mail.trash`, `mail.move` and the Messages edit and retract tools, so what was sent stays as it was sent | A LifePack for the public `harbor-steps` adapter 0.2.1 on Harbor 0.27.0. Every scripted path replays without Docker, and in Harbor the reference, a do-nothing run and the isolation probe run before any model run | 0.5 |
| Rubrics, reference and hints | Nine items, all by code, the reference, the accepted approaches, the controls above and the comparison version | Reference and accepted approaches 20/20, every control at its declared score, doing nothing 0. Unit tests with more than 100 wordings that have to be accepted or refused | 0.5–1 |
| Agent rollouts and analysis | `claude-opus-5-5` through Claude Code at a fixed, recorded version and effort (`high`), a new conversation per session. After plan approval five unhinted runs and one hinted run on the frozen version, and the comparison version with and without the hint | Traces, scores, costs and failure analysis for every attempted run, void runs included. For each run, which of H2 to H7 it saw | 0.5–1 |

- **Milestones, owners and dependencies (required):** I do all parts. The package is built and piloted. Week 1 after plan approval: the comparison version and a last read of the history. Week 2: freeze, Harbor checks and the official batch, all in this PR. Nothing depends on other people except the review.
- **Resources and total effort (required):** About 3–5 person-days, no GPU. The runs use a Claude subscription and one GitHub Codespace.
- **Scope boundary and open questions (required):** The messages to Ilse and Ruth. Booking the lift in Megan's calendar and the way home are out of scope. Nothing in the requests mentions buses. Ilse's entry (H4) says that something changed in November 2026, and Megan's texts of that month say what. That clue stays as it is, as the reviewer advised. One of ten unhinted runs followed it.
- **Data provenance and privacy (required):** Original and fictional, drafted with a language model. No real people, choirs or bus companies. The suburbs and streets of Adelaide are real, the timetable and the halls' programmes are not. Mail is on `.example` domains and phone numbers are among those that Australia keeps for fiction.
