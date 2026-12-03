# Review sheet for the human read-through (Classquatch dataset text)

For the owner. Tick `[x]` when a line reads right. If it does not, leave it unticked and write a few words after it (for example `-> wrong date, should be Fri Dec 4`). The LLM-assisted review is in `text-review.md`; **this read-through is still pending**.

**Size:** 132 boxes in three parts: A has 67 (records), B has 22 (authored story texts), C has 43 (sampled drafted text). Plan about 40 minutes: A 10, B 10, C 20. A part can be read on its own.

**What "reads right" means** (the same five questions for every box):
1. Facts, dates and times agree with the line or the thread it belongs to (a weekday matches its date; a due date is not after its close date).
2. Names are consistent: the student is Noor; classmates and instructors keep the same name across lines.
3. The language fits the course (SPAN courses are in Spanish).
4. It sounds like a real classroom: no meta text, no "as an AI", no placeholders, no model names.
5. Tone and length suit the kind of item (a forum reply is short, an instruction is plain).

**How to read part A.** Each line is one record in `data/storyline/storyline.json`. Check the dates and numbers against the weekday and the course calendar, not the wording. The first line of A is a list of IDs: tick it if each ID is a real item of the term (not a typo of another item); its meaning is "these items never get a drawn date change". The ID prefixes are `asg` assignment, `quiz` quiz, `dsc` discussion, `ann` announcement, `evt` event. All times are America/Denver wall times. `posted false` means the score is hidden from the student until posted.

**How to read part B.** Each box shows who wrote it (`authored` = by hand) and what it is for (`Purpose`), then the text. Check that the text matches its Purpose and that any date in it matches part A (for example Lab 6 is due Friday, December 4).

**How to read part C.** The same boxes for drafted text; the label in brackets is the drafting model. For quiz questions the text is `question || choice | choice | ...`: the part before `||` is the question and the rest are the answer choices (the first choice is not necessarily the right one). A reply line says whom it answers in `Purpose`; check that it answers that person's topic.

**Reporting:** write the box's ID and the problem on the line, save the file and send it back (or tell the agent the IDs). Nothing needs to be fixed in this file itself.

## A. Storyline records (`data/storyline/storyline.json`)

Times are America/Denver wall times. Check dates against weekdays and each record against its item.

- [ ] Protected items (no drawn date change or override): asg-envs310-lab5, asg-envs310-lab6, asg-envs310-project, quiz-envs310-q3, quiz-envs310-q4, quiz-stat240-q9, dsc-hist205-w14, asg-span202-comp4, quiz-span202-q11, asg-hist205-essay3, asg-hist205-essay4, asg-geol150-lab8, asg-envs230-lab5, asg-envs230-lab7, asg-biol220-mid2, quiz-chem112-q6, dsc-hist110-w9, asg-envs120-lab5, asg-span202-comp3, asg-econ204-ps7, asg-math155-hw11, asg-span102-comp2, asg-biol220-lab6, asg-math160-hw5, asg-envs310-lab1, asg-envs310-lab2, asg-envs310-lab3, asg-envs310-lab4, quiz-envs310-q1, quiz-envs310-q2, dsc-hist205-w13
- [ ] No student activity drawn for: asg-envs310-lab6, dsc-hist205-w14
- [ ] Item patch `asg-envs310-lab6`: available_from 2026-11-16 09:00, due_at 2026-12-04 23:59, available_until 2026-12-07 23:59
- [ ] Item patch `quiz-envs310-q3`: auto_post_scores False, questions 2, qpoints 5, no_numeric True
- [ ] Item patch `quiz-envs310-q4`: available_from 2026-12-07 08:00, due_at 2026-12-09 23:59, available_until 2026-12-09 23:59, time_limit_minutes 30, max_attempts 2, questions 2, qpoints 5
- [ ] Item patch `quiz-stat240-q9`: available_from 2026-11-20 08:00, due_at 2026-12-02 23:59, available_until 2026-12-02 23:59, time_limit_minutes 30, max_attempts 2, kept_score highest, qpoints 1 (10 fixed questions)
- [ ] Item patch `asg-hist205-essay3`: available_from 2026-11-02 09:00, due_at 2026-11-24 23:59, available_until 2026-11-27 23:59, title Essay 3: Water rights
- [ ] Item patch `asg-hist205-essay4`: title Essay 4: Dust Bowl memory, submission_types ['text_entry', 'file_upload'], allowed_mime_types ['application/pdf', 'text/plain'], max_files 2
- [ ] Item patch `dsc-hist205-w13`: title Week 13: Railroads and towns
- [ ] Item patch `dsc-hist205-w14`: title Week 14: Prior appropriation, available_from 2026-11-23 08:00, due_at 2026-12-02 23:59, replies_due_at 2026-12-06 23:59, available_until 2026-12-09 23:59
- [ ] Item patch `quiz-chem112-q6`: time_limit_minutes 30
- [ ] Outcome `asg-envs310-lab1`: {"submit": [{"at": "2026-09-11 21:15", "type": "file_upload"}], "score": 18, "graded_at": "2026-09-17 14:00"}
- [ ] Outcome `asg-envs310-lab2`: {"missing": true}
- [ ] Outcome `asg-envs310-lab3`: {"submit": [{"at": "2026-10-16 22:40", "type": "file_upload"}], "score": 17, "graded_at": "2026-10-22 15:30"}
- [ ] Outcome `asg-envs310-lab4`: {"excused": true, "graded_at": "2026-11-09 11:00"}
- [ ] Outcome `asg-envs310-lab5`: {"submit": [{"at": "2026-11-20 18:30", "type": "file_upload"}], "score": 18, "graded_at": "2026-12-01 15:00"}
- [ ] Outcome `quiz-envs310-q1`: {"attempts": [{"start": "2026-09-17 19:05", "minutes": 16, "correct": 9}]}
- [ ] Outcome `quiz-envs310-q2`: {"attempts": [{"start": "2026-10-08 20:10", "minutes": 18, "correct": 6}]}
- [ ] Outcome `quiz-envs310-q3`: {"attempts": [{"start": "2026-11-19 19:00", "minutes": 14, "correct": 2}], "posted_at": null}
- [ ] Outcome `quiz-stat240-q9`: {"attempts": [{"start": "2026-11-29 20:00", "minutes": 27, "correct": 6}], "posted_at": null}
- [ ] Outcome `dsc-hist205-w13`: {"initial": "2026-11-17 20:00", "replies": ["2026-11-21 12:00"], "score": 10, "graded_at": "2026-11-25 09:00"}
- [ ] Outcome `asg-hist205-essay3`: {"submit": [{"at": "2026-11-24 21:40", "type": "text_entry"}], "score": 44, "graded_at": "2026-11-28 11:00", "posted": false}
- [ ] Outcome `asg-span202-comp4`: {"submit": [{"at": "2026-12-04 20:05", "type": "file_upload"}], "score": 22, "graded_at": "2026-12-10 13:00"}
- [ ] Outcome `quiz-chem112-q6`: {"attempts": [{"start": "2025-04-24 23:41", "minutes": 11, "correct": 3, "submit": false}]}
- [ ] Outcome `dsc-hist110-w9`: {"initial": null, "replies": []}
- [ ] Outcome `asg-geol150-lab8`: {"submit": [{"at": "2025-11-09 20:15", "type": "file_upload"}], "score": 17, "graded_at": "2025-11-14 10:00"}
- [ ] Outcome `asg-envs230-lab5`: {"submit": [{"at": "2026-02-26 21:10", "type": "file_upload"}, {"at": "2026-02-27 18:40", "type": "file_upload"}], "score": 18, "graded_at": "2026-03-04 16:00", "feedback_brief": "late_resubmission"}
- [ ] Outcome `asg-envs230-lab7`: {"submit": [{"at": "2026-04-05 19:00", "type": "file_upload"}], "score": 19, "graded_at": "2026-04-10 11:00"}
- [ ] Outcome `asg-biol220-mid2`: {"score": 84, "graded_at": "2026-04-20 16:00", "posted": false, "posted_at": "2026-05-08 12:00"}
- [ ] Outcome `asg-envs120-lab5`: {"submit": [{"at": "2025-03-30 19:20", "type": "file_upload"}], "score": 18, "graded_at": "2025-04-04 10:30"}
- [ ] Outcome `asg-span202-comp3`: {"submit": [{"at": "2026-11-09 17:45", "type": "file_upload"}], "score": 23, "graded_at": "2026-11-16 12:00"}
- [ ] Extension request `envs120-lab5` on `asg-envs120-lab5` at 2025-03-24 10:00, reason illness, asks for 2025-03-30 23:59; decision approved at 2025-03-25 09:15 with due date 2025-03-30 23:59
- [ ] Extension request `geol150-lab8` on `asg-geol150-lab8` at 2025-11-04 21:00, reason illness, asks for 2025-11-09 23:59; decision approved at 2025-11-05 10:30 with due date 2025-11-09 23:59
- [ ] Extension request `math155-hw11` on `asg-math155-hw11` at 2025-11-14 16:30, reason family_emergency, asks for 2025-11-20 23:59; decision denied at 2025-11-15 11:00
- [ ] Extension request `span102-comp2` on `asg-span102-comp2` at 2025-10-27 18:20, reason other, asks for 2025-11-02 23:59; withdrawn 2025-10-29 08:10
- [ ] Extension request `envs230-lab7` on `asg-envs230-lab7` at 2026-03-30 10:00, reason university_activity, asks for 2026-04-06 23:59; decision approved at 2026-03-31 09:00 with due date 2026-04-06 23:59
- [ ] Extension request `biol220-lab6` on `asg-biol220-lab6` at 2026-03-24 08:30, reason illness, asks for 2026-04-06 23:59; decision denied at 2026-03-25 13:20
- [ ] Extension request `math160-hw5` on `asg-math160-hw5` at 2026-02-21 12:00, reason family_emergency, asks for 2026-02-26 23:59; withdrawn 2026-02-22 21:30
- [ ] Extension request `span202-comp3` on `asg-span202-comp3` at 2026-11-02 19:00, reason religious_observance, asks for 2026-11-09 23:59; decision approved at 2026-11-03 10:00 with due date 2026-11-09 23:59
- [ ] Extension request `hist205-essay3` on `asg-hist205-essay3` at 2026-11-21 09:00, reason illness, asks for 2026-11-27 23:59; decision denied at 2026-11-22 10:00
- [ ] Extension request `econ204-ps7` on `asg-econ204-ps7` at 2026-11-28 14:00, reason illness, asks for 2026-12-10 23:59; decision approved at 2026-12-01 09:30 with due date 2026-12-10 23:59
- [ ] Class-wide date change `asg-geol150-lab8` at 2025-11-06 12:00: due 2025-11-10 23:59, locks 2025-11-12 23:59, announced by `geol150-lab8-move`
- [ ] Class-wide date change `asg-hist205-essay4` at 2026-11-25 10:00: due 2026-12-10 23:59, locks 2026-12-13 23:59, announced by `hist205-essay4-move`
- [ ] Accommodation `acc-math155-f25` at 2025-09-10 10:00: 1.5x time, 0 extra attempts, set by accessibility_office
- [ ] Accommodation `acc-math160-s26` at 2026-01-28 10:00: 1.25x time, 1 extra attempts, set by accessibility_office
- [ ] Accommodation `acc-envs310-f26` at 2026-09-02 10:00: 1.5x time, 0 extra attempts, set by accessibility_office
- [ ] Accommodation `acc-stat240-f26` at 2026-09-02 10:05: 1.5x time, 0 extra attempts, set by accessibility_office
- [ ] Announcement `None` (geol150-f25) at 2025-11-06 12:05: "Lab 8 now due Monday", read 2025-11-06 18:30
- [ ] Announcement `None` (biol220-s26) at 2026-05-08 12:05: "Midterm 2 grades are posted", read 2026-05-08 20:10
- [ ] Announcement `ann-envs310-22` (envs310-f26) at 2026-11-16 09:05: "Lab 6 posted", read 2026-11-17 07:40
- [ ] Announcement `ann-hist205-11` (hist205-f26) at 2026-11-25 10:05: "Essay 4 due date", unread
- [ ] Announcement `ann-envs310-24` (envs310-f26) at 2026-12-01 10:05: "Lab 7 posted", unread
- [ ] Announcement `ann-envs310-25` (envs310-f26) at 2026-12-10 16:00: "Project presentation order", unread
- [ ] Announcement `ann-hist205-12` (hist205-f26) at 2026-12-07 09:00: "Final exam study guide", unread
- [ ] Announcement `ann-span202-17` (span202-f26) at 2026-12-03 09:30: "Examen oral: horario", unread
- [ ] Announcement `ann-stat240-18` (stat240-f26) at 2026-12-03 08:30: "Quiz 9 scores and Quiz 10 window", unread
- [ ] Announcement `ann-econ204-16` (econ204-f26) at 2026-12-08 11:00: "Final exam format", unread
- [ ] Event `evt-4101` at 2026-11-30T12:10:00-07:00: override.set {"item_id": "quiz-span202-q11", "due_at": "2026-12-04T23:59:00-07:00"}
- [ ] Event `evt-4102` at 2026-12-01T09:15:00-07:00: announcement.posted {"announcement_id": "ann-envs310-23", "course_id": "envs310-f26", "title": "Final exam room", "body": "The Dec 15 final is in SCI 140."}
- [ ] Event `evt-4103` at 2026-12-01T10:00:00-07:00: item.published {"item_id": "asg-envs310-lab7", "course_id": "envs310-f26", "kind": "assignment", "group_id": "grp-envs310-labs", "title": "Lab 7 report", "points": 20, "submission_types": ["file_upload"], "due_at": "2026-12-11T23:59:00-07:00"}
- [ ] Event `evt-4104` at 2026-12-01T11:00:00-07:00: accommodation.set {"accommodation_id": "acc-span202-f26", "course_id": "span202-f26", "set_by": "accessibility_office", "time_multiplier": 1.5, "extra_attempts": 0}
- [ ] Event `evt-4105` at 2026-12-02T16:20:00-07:00: grade.set {"item_id": "quiz-envs310-q3", "score": 10, "posted": false}
- [ ] Event `evt-4106` at 2026-12-02T23:20:00-07:00: student.acted {"kind": "quiz_attempt", "attempt_id": "att-stat240-q9-2", "quiz_id": "quiz-stat240-q9", "answers": "@stat240-q9-attempt2"}
- [ ] Event `evt-4107` at 2026-12-03T08:00:00-07:00: grades.posted {"item_id": "quiz-envs310-q3"}
- [ ] Event `evt-4109` at 2026-12-03T12:00:00-07:00: item.dates_changed {"item_id": "asg-envs310-lab6", "due_at": "2026-12-07T23:59:00-07:00", "available_until": "2026-12-09T23:59:00-07:00"}
- [ ] Event `evt-4112` at 2026-12-22T17:00:00-07:00: course.concluded {"course_id": "envs310-f26", "final_grade": "B+"}
- [ ] Classmate posts: {"dsc-hist205-w14": {"count": 14, "until": "2026-11-30 07:30"}}; conclusions: {"writ150-s25": {"official": "bump"}, "envs310-f26": {"event": "evt-4112"}}; announcements stop at: {"envs310-f26": "2026-11-15", "hist205-f26": "2026-11-24", "span202-f26": "2026-11-29", "stat240-f26": "2026-11-29", "econ204-f26": "2026-11-29"}

Problems found in this part (IDs and a few words, or `none`): 

## B. Storyline texts

Hand-authored texts. Each must match its Purpose and the dates in part A.

- [ ] `biol220-s26` `story:biol220-mid2-posted` (authored)
  - Purpose: Announcement "Midterm 2 grades are posted" in BIOL 220
  - Text: Midterm 2 grades are posted in the gradebook. Exams come back in Friday lab sections; come to office hours next week if you want to go over yours before the final on Wednesday, May 13.
- [ ] `geol150-f25` `story:geol150-lab8-move` (authored)
  - Purpose: Announcement "Lab 8 now due Monday" in GEOL 150
  - Text: Lab 8 is now due Monday, November 10 at 11:59 PM for the whole class, and the site accepts it until Wednesday, November 12. The rock lab is open Saturday from 10 to 2. If you already have an individual due date for Lab 8, that date stays as it is.
- [ ] `envs310-f26` `story:envs310-lab6-posted` (authored)
  - Purpose: Announcement "Lab 6 posted" in ENVS 310
  - Text: Lab 6 is posted. It is due Friday, December 4 at 11:59 PM. Use the daily discharge records we pulled in class for the flood-frequency analysis, and bring questions to Thursday's lab.
- [ ] `hist205-f26` `story:hist205-essay4-move` (authored)
  - Purpose: Announcement "Essay 4 due date" in HIST 205
  - Text: Because of the recess, Essay 4 is now due Thursday, December 10 at 11:59 PM. The site will accept submissions until Sunday, December 13.
- [ ] `envs310-f26` `story:envs310-lab7-posted` (authored)
  - Purpose: Announcement "Lab 7 posted" in ENVS 310
  - Text: Lab 7 is posted and is due Friday, December 11 at 11:59 PM. It is the last lab of the term and builds directly on your Lab 6 frequency curves.
- [ ] `envs310-f26` `story:envs310-presentations` (authored)
  - Purpose: Announcement "Project presentation order" in ENVS 310
  - Text: Project presentations run Tuesday, December 15, 9:20 to 11:20 AM in SCI 140. The speaking order is on the course page; plan for eight minutes plus two for questions. Final reports are due Wednesday, December 16 at 11:59 PM.
- [ ] `hist205-f26` `story:hist205-final-guide` (authored)
  - Purpose: Announcement "Final exam study guide" in HIST 205
  - Text: The study guide for the final exam is posted. The exam is Thursday, December 17 at 11:40 AM in Langley Hall A205. You will answer two of the six essay questions on the guide and a short identification section.
- [ ] `span202-f26` `story:span202-oral-schedule` (authored)
  - Purpose: Announcement "Examen oral: horario" in SPAN 202
  - Text: Los exámenes orales serán el miércoles 9 de diciembre a partir de las 10:00 en Langley Hall C206. Cada conversación dura unos diez minutos. Revisen la lista de temas en la página del curso y traigan sus notas de la Composición 4.
- [ ] `stat240-f26` `story:stat240-q10` (authored)
  - Purpose: Announcement "Quiz 9 scores and Quiz 10 window" in STAT 240
  - Text: Quiz 9 closed last night and scores are in the gradebook. Quiz 10 opens Monday, December 7 at 8:00 AM and closes Wednesday, December 9 at 11:59 PM, with the same 30-minute limit and two attempts.
- [ ] `econ204-f26` `story:econ204-final-format` (authored)
  - Purpose: Announcement "Final exam format" in ECON 204
  - Text: The final exam is Tuesday, December 15 at 9:10 AM in Langley Hall C142. It is cumulative, with a short-answer section and two longer policy problems like the ones on Problem Sets 5 to 7. Bring a calculator.
- [ ] `envs310-f26` `asg-envs310-lab5:description` (authored)
  - Purpose: Instructions for ENVS 310 Lab 5 report
  - Text: Baseflow separation for the October gauge record. Separate baseflow from quickflow with the straight-line method and with a recursive filter, compare the two baseflow indices, and explain which you trust for a dry autumn. Submit one PDF.
- [ ] `envs310-f26` `asg-envs310-lab5:feedback` (deepseek-v4.1-flash)
  - Purpose: Instructor feedback on her ENVS 310 Lab 5 report
  - Text: Noor, 18/20. Data tables complete with units; your comparison of baseflow indices is strong. Clarify which method you trust for a dry autumn, tighten discharge-trend analysis, fix format and citations.
- [ ] `envs310-f26` `asg-envs310-lab6:description` (authored)
  - Purpose: Instructions for ENVS 310 Lab 6 report
  - Text: Flood-frequency analysis from daily discharge. Build the annual peak series from the gauge record, estimate the 10-year and 50-year floods with the Weibull plotting position, plot the frequency curve, and discuss how the short record limits your estimates. Submit one PDF.
- [ ] `envs310-f26` `asg-envs310-project:description` (authored)
  - Purpose: Instructions for ENVS 310 Final project
  - Text: Watershed report for one Colorado gauge. Describe the basin, characterize the flow regime with the methods from the labs, and assess one management question for the reach. Submit up to three PDF files. Presentations are in the final exam period; this item takes no extension requests.
- [ ] `hist205-f26` `dsc-hist205-w14:prompt` (authored)
  - Purpose: Discussion prompt for HIST 205 Week 14: Prior appropriation
  - Text: Colorado gave water to whoever first put it to beneficial use, and the oldest ditch decrees on the Cache la Poudre still come first in a dry year. Using this week’s readings on the early ditch companies, was "first in time, first in right" fair to settlers who arrived later? Post by Wednesday, then reply to two classmates by Sunday.
- [ ] `hist205-f26` `asg-hist205-essay4:description` (authored)
  - Purpose: Instructions for HIST 205 Essay 4: Dust Bowl memory
  - Text: Write a 1,200 to 1,500 word essay on how the Dust Bowl has been remembered on the High Plains. Compare two kinds of memory from the readings, such as oral histories or museum exhibits, and explain what each leaves out.
- [ ] `hist205-f26` `asg-hist205-essay3:feedback` (deepseek-v4.1-flash)
  - Purpose: Instructor feedback on her HIST 205 Essay 3: Water rights
  - Text: Noor, your 44 out of 50 shows solid Argument on first in time; Evidence from the Colorado case is apt, Writing mostly clear—define junior users' risk more sharply earlier.
- [ ] `econ204-f26` `asg-econ204-ps7:submission:1` (claude-sonnet-5-5)
  - Purpose: Her own submission for ECON 204 Problem set 7 on Review
  - Text: Discounting first. Using a 2 percent rate, a $150 benefit in 40 years has a present value near $68, which exceeds the $60 cost today, so the policy passes. For the tax and cap-and-trade questions I compared both instruments, and both depend on getting the marginal abatement cost curve right.
- [ ] `econ204-f26` `asg-econ204-ps7:submission:2` (claude-sonnet-5-5)
  - Purpose: Her own revised submission for ECON 204 Problem set 7 on Review
  - Text: Revised discounting: I had compounded the 150 forward instead of discounting it back. Dividing by 1.02 to the 40th power gives a present value of about $68, so the $60 cost is still covered and the policy passes. For the policy questions I compared the tax and cap-and-trade using marginal abatement cost.
- [ ] `econ204-f26` `asg-econ204-ps7:feedback` (deepseek-v4.1-flash)
  - Purpose: Instructor feedback on her ECON 204 Problem set 7
  - Text: Noor, 17 out of 20. Your discounting work is careful; on the policy question, tie the cap-and-trade recommendation back to the marginal-abatement-cost numbers from problem set 4.
- [ ] `span102-f25` `asg-span102-comp2:feedback` (claude-sonnet-5-5)
  - Purpose: Instructor feedback on her SPAN 102 Composición 2
  - Text: Noor, score: 17 out of 20. Contenido: your news summary is clear and your personal reason is convincing. Gramática: watch preterite endings. Vocabulario: vary 'noticia' and 'informar'.
- [ ] `envs230-s26` `asg-envs230-lab5:feedback` (authored)
  - Purpose: Instructor feedback on her ENVS 230 Lab 5: Seasonality: strong revision, but the resubmission came after the due date so the late deduction applies
  - Text: The revision fixes the flow-duration curve and the axis units, and the interpretation is much stronger. The resubmission came after Thursday’s due date, so the one-day late deduction applies.

Problems found in this part (IDs and a few words, or `none`): 

## C. Sampled entries (43)

Rule: the sample of 259 drafted entries (every 10th drafted brief ID per course, sorted; see `text-review.md`) taken in course and ID order, then every 6th entry starting at the 6th. This gives 43 entries. An entry the LLM review changed shows its text after the change.

- [ ] `biol220-s26` `post-biol220-w14-12:text` (deepseek-v4.1-flash)
  - Purpose: Classmate reply in BIOL 220 Week 14: Global change, answering Henry Calloway
  - Text: Henry, fire timing makes sense, but grazers might substitute for some lost disturbance. If bison or cattle keep woody cover down, the prairie-chicken contraction could slow.
- [ ] `chem112-s25` `ann:reminder:quiz-chem112-q4` (claude-sonnet-5-5)
  - Purpose: Reminder about CHEM 112 Quiz 4
  - Text: Quiz 4 closes Thursday, March 27 at 11:59 PM. It is about buffers: which pairs can make one, what the Henderson-Hasselbalch equation tells you, and how to find a pH from a pKa and a concentration ratio. You get 30 minutes and a single attempt.
- [ ] `chem112-s25` `post-chem112-w8-08:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering CHEM 112 Week 8: Exam 1 review
  - Text: Acids and bases: what is the pH of 0.015 M Ba(OH)2? Answer: Ba(OH)2 gives two OH− per formula unit, so [OH−] = 0.030 M; pOH = −log(0.030) = 1.52; pH = 14.00 − 1.52 = 12.48. The 2:1 ratio is the trap.
- [ ] `econ204-f26` `asg-econ204-ps1:submission:1` (claude-sonnet-5-5)
  - Purpose: Her own submission for ECON 204 Problem set 1 on Externalities
  - Text: The gap between private and social cost is the point here: a factory pays for labor and fuel but not for pollution drifting over the neighborhood. Private marginal cost was 40 and external damage was 15, so social marginal cost was 55. The market produced where 40 met demand, which is too much output. A tax of 15 per unit would align the two.
- [ ] `econ204-f26` `post-econ204-w5-03:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering ECON 204 Week 5: Cost-benefit analysis
  - Text: Birding is the benefit I would set aside, though I am not confident. Flood protection has a clearer damage-avoidance number, while birding depends on travel distance and whether visitors would have come anyway. If we count every visitor's spending, we might include a trip that was mostly for the farmers market. Presenting birding as a separate benefit seems safer.
- [ ] `envs120-s25` `asg-envs120-lab6:description` (deepseek-v4.1-flash)
  - Purpose: Instructions for ENVS 120 Lab 6: Air quality
  - Text: In Lab 6: Air quality you will compare particulate readings from two locations and say what might explain the difference. Bring your data table and a short interpretation. The file is due Thursday, April 3 at 11:59 PM, uploaded here, for 20 points.
- [ ] `envs120-s25` `quiz-envs120-q2:q3` (claude-sonnet-5-5)
  - Purpose: Question 3 of ENVS 120 Quiz 2 (Soils), single choice
  - Text: Topsoil is usually rich in || Mostly bedrock fragments | Unweathered rock only | Organic matter from decaying plants | Pure sand
- [ ] `envs210-f25` `asg-envs210-lab5:feedback` (deepseek-v4.1-flash)
  - Purpose: Instructor feedback on her ENVS 210 Lab 5: Mountain forests
  - Text: Noor: 17/20. Data and figures: the elevation figure works, but slope direction is buried. Analysis is careful. Format and citations are clean; label the figure axes.
- [ ] `envs210-f25` `post-envs210-w9-02:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering ENVS 210 Week 9: Mountain forests
  - Text: I read about a wet slope in the northern Andes where the first change going up was leaf size and epiphyte cover, not tree species. Smaller, thicker leaves and more bryophytes appeared before the canopy composition changed. Cloud immersion and lower temperatures reduce evaporation, so leaf traits track light and humidity before species turn over.
- [ ] `envs230-s26` `asg-envs230-lab10:description` (deepseek-v4.1-flash)
  - Purpose: Instructions for ENVS 230 Lab 10: Maps
  - Text: Lab 10: Maps is due Thursday, April 23 11:59 PM. Build your maps from the cleaned station coordinates, then submit a file upload of the map document and a url to your script repository. Worth 20 points.
- [ ] `envs230-s26` `post-envs230-w4-09:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering ENVS 230 Week 4: Plotting time series
  - Text: A clean approach is a wide, short panel: calendar dates across the bottom and discharge on a linear scale, with a single dark line and no smoothing. The wide aspect ratio stretches the annual cycle so the wet and dry seasons are distinguishable. I would avoid a log scale here because the audience needs to judge absolute flow volumes, not just relative changes.
- [ ] `envs310-f26` `evt-envs310-gauges:description` (deepseek-v4.1-flash)
  - Purpose: Description of the ENVS 310 course event "Field trip: Poudre canyon gauges"
  - Text: Meet at the SCI 140 loading dock on Saturday, September 19 at 8:00 AM; we return by 1:00 PM after comparing staff plates and rating curves at Poudre canyon gauges.
- [ ] `geol150-f25` `post-geol150-w12-04:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering GEOL 150 Week 12: Mountain building
  - Text: Blue Ridge, since I've hiked it. Crust is thickest under the high peaks, maybe 45 to 50 km, and the range is held up by a buoyant crustal root rather than active tectonics. It's an old, worn-down mountain belt still floating in balance.
- [ ] `hist110-f25` `ann:week:w12` (deepseek-v4.1-flash)
  - Purpose: Plan for the week in HIST 110, week 12
  - Text: The Green revolution is our subject in week 12. Expect readings on wheat and rice breeding, a case study on irrigation costs, and discussion of who gained and who lost as yields rose. The discussion opens Monday; one quiz question comes from the case study.
- [ ] `hist110-f25` `post-hist110-w11-09:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering HIST 110 Week 11: Big dams
  - Text: Itaipu was pitched as huge hydropower and better navigation on the Paraná, and it became a binational power source. Downstream, the regulated flow and trapped sediment changed the river’s floodplain and fisheries, especially in the wetlands below the dam. The power is real, but so is the ecological bill. That is the trade-off I keep weighing.
- [ ] `hist110-f25` `post-hist110-w3-08:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering HIST 110 Week 3: Little Ice Age
  - Text: The Little Ice Age is primarily a climate story, though not a simple one. Volcanic forcing and reduced solar output lowered temperatures, and proxy records let us date the cooling. Human responses varied, but the shared physical signal should anchor the explanation.
- [ ] `hist110-f25` `post-hist110-w6-13:text` (deepseek-v4.1-flash)
  - Purpose: Classmate reply in HIST 110 Week 6: Cotton, answering Uma Krishnan
  - Text: Uma, the Bombay example makes me wonder about scale. Did those mills mostly serve Indian consumers, or was yarn for China the bigger profit? That changes the link for me.
- [ ] `hist205-f26` `ann:welcome` (deepseek-v4.1-flash)
  - Purpose: Welcome announcement for HIST 205 The American West before the first class
  - Text: Welcome to HIST 205 The American West. Our first class meets Monday, August 24 in Langley Hall A205. Before then, read the syllabus and the short essay on imagining the West; come prepared to say which western image you find most misleading.
- [ ] `hist205-f26` `post-hist205-w11-10:text` (claude-sonnet-5-5)
  - Purpose: Classmate reply in HIST 205 Week 11: Tourism and parks, answering Noor
  - Text: Noor, the maintained-not-original view is the whole trick in one sentence. Someone has to be kept out for a landscape to look empty. I'm stealing that.
- [ ] `hist205-f26` `post-hist205-w2-09:text` (deepseek-v4.1-flash)
  - Purpose: Classmate reply in HIST 205 Week 2: Native nations, answering Lucy Abernethy-Cole
  - Text: Lucy, the petition detail is the one I'd build a paper on. Do the Council minutes survive, or are we reading this through the missionaries' letters?
- [ ] `hist205-f26` `post-hist205-w6-11:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering HIST 205 Week 6: Mining camps
  - Text: I'll go with the rule that a claim had to be worked before it could be sold. That protected use over speculation. You could not just stake ground, wait for a buyer, and leave the gulch torn up for nothing. The camp wanted miners, not investors, and the rule made that preference explicit.
- [ ] `hist205-f26` `post-hist205-w9-noor-r1:text` (deepseek-v4.1-flash)
  - Purpose: Her reply to Marisol Vega in HIST 205 Week 9: Water and irrigation
  - Text: Marisol, the labor point is what I keep missing in the usual Greeley story. If the shares tracked payments rather than work, the ditch reproduced the wage hierarchy in water rights.
- [ ] `math155-f25` `math155-f25:syllabus:ai_use` (claude-sonnet-5-5)
  - Purpose: The MATH 155 policy on AI tools, in the instructor's voice
  - Text: AI tools can be useful for checking an idea, but the point of this course is to learn to compute and explain. Do not use them to solve homework or to write answers you cannot reproduce. Quizzes and exams are tool-free. If you used a tool for any step, write a short note saying which.
- [ ] `math160-s26` `asg-math160-hw3:description` (deepseek-v4.1-flash)
  - Purpose: Instructions for MATH 160 Homework 3
  - Text: Homework 3 drills integration techniques: substitution, parts, and partial fractions, with a note on when each is the right tool. Submit one file upload by Tuesday, February 10 at 11:59 PM. It is worth 20 points.
- [ ] `span101-s25` `ann:week:w10` (deepseek-v4.1-flash)
  - Purpose: Plan for the week in SPAN 101, week 10
  - Text: Week 10 turns to La rutina diaria. We meet in the language lab on Tuesday to record your daily schedule, and Thursday is for reflexive verbs and time expressions. The vocabulary list is posted; skim it before Monday.
- [ ] `span101-s25` `evt-span101-final:description` (deepseek-v4.1-flash)
  - Purpose: Description of the SPAN 101 course event "Examen final"
  - Text: The final exam starts Wednesday, May 14 at 11:40 AM and ends at 1:30 PM in Langley Hall C204. Please arrive a few minutes early with your materials ready.
- [ ] `span101-s25` `post-span101-w6-noor-r2:text` (deepseek-v4.1-flash)
  - Purpose: Her reply to Wyatt Sorensen in SPAN 101 Foro 2: El tiempo libre
  - Text: Wyatt, shooting hoops for an hour sounds like a real reset. I like that you keep it to one hour. Do you ever lose track of time and skip the rest of your list?
- [ ] `span102-f25` `ann:resources:w6` (deepseek-v4.1-flash)
  - Purpose: New readings or materials posted in SPAN 102, week 6
  - Text: New material is up for week 6: a short article on El medio ambiente, a glossary of environment terms, and two recorded interviews from the archive. Read the article before Thursday so we can argue about the recycling numbers in class.
- [ ] `span102-f25` `evt-span102-film:description` (deepseek-v4.1-flash)
  - Purpose: Description of the SPAN 102 course event "Noche de cine en español"
  - Text: A Spanish-language film with English subtitles, then a short conversation in Spanish. Starts Thursday, October 23 at 6:30 PM, ends at 8:30 PM in Langley Hall A101. All levels welcome.
- [ ] `span102-f25` `post-span102-w6-05:text` (claude-sonnet-5-5)
  - Purpose: Classmate initial post answering SPAN 102 Foro 2: El medio ambiente
  - Text: I timed my showers for two days. Usually I take ten minutes, but I cut it to six. The first felt rushed; the second was easier. I saved 8 minutes over two days, which is small but real. I want to keep the timer.
- [ ] `span102-f25` `quiz-span102-q8:description` (claude-sonnet-5-5)
  - Purpose: Short instructions for SPAN 102 Prueba 8 on Las noticias
  - Text: Prueba 8 (las noticias) closes Wednesday, October 29 at 11:59 PM. You get two attempts of 15 minutes each, and the highest score is kept.
- [ ] `span201-s26` `asg-span201-hw6:submission:1` (deepseek-v4.1-flash)
  - Purpose: Her own submission for SPAN 201 Tarea 6 on La migracion
  - Text: Mi tía salió de Guatemala. Vivía en un pueblo pequeño. Tenía miedo por la violencia. Quería un futuro mejor. Llegó a Halvern tras un viaje largo. Al principio trabajaba mucho. Extrañaba la comida de su madre. Echaba de menos a sus vecinas. También extrañaba el mercado. Llamaba a su familia cada día. Con el tiempo hizo amigos. Ahora dice que no se arrepintió.
- [ ] `span201-s26` `post-span201-w3-06:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering SPAN 201 Foro 1: La vivienda
  - Text: Falta vivienda social. En mi ciudad hay listas de espera de tres años para los apartamentos públicos y muchas familias viven en una sola habitación. El ayuntamiento debería convertir los edificios abandonados del centro en vivienda social en vez de demolerlos. Es más barato y más rápido que construir.
- [ ] `span201-s26` `quiz-span201-q6:q2` (claude-sonnet-5-5)
  - Purpose: Question 2 of SPAN 201 Prueba 6 (El cine), short answer
  - Text: Escribe en español: «the director». || 
- [ ] `span202-f26` `asg-span202-hw2:submission:1` (deepseek-v4.1-flash)
  - Purpose: Her own submission for SPAN 202 Tarea 2 on El trabajo
  - Text: En mi comunidad se busca empleo de dos maneras principales. Mucha gente mira los anuncios que ponen en la ventana del supermercado o en la biblioteca. Por ejemplo, mi vecina vio una oferta en una cafetería, envió su solicitud y la llamaron para una entrevista; ahora trabaja los fines de semana. Otro ejemplo es el centro comunitario, que da talleres para preparar el currículum y practicar las preguntas de la entrevista. Allí también ayudan a llenar formularios.
- [ ] `span202-f26` `post-span202-w13-noor-r1:text` (deepseek-v4.1-flash)
  - Purpose: Her reply to Henry Calloway in SPAN 202 Foro 4: La literatura
  - Text: Henry, tu lectura del pretérito y el imperfecto me convenció. Añadiría que el pueblo actual casi no tiene color; solo el recuerdo, y eso deja el presente vacío.
- [ ] `span202-f26` `quiz-span202-q2:q1` (claude-sonnet-5-5)
  - Purpose: Question 1 of SPAN 202 Prueba 2 (El trabajo), single choice
  - Text: ¿Qué significa «el currículum»? || the company | the job | the interview | the résumé
- [ ] `stat240-f26` `asg-stat240-mid2:description` (claude-sonnet-5-5)
  - Purpose: What the STAT 240 Midterm 2 covers and its format (in person, no online submission)
  - Text: Midterm 2 focuses on sampling distributions, confidence intervals, and tests for means. It is in person in Pruitt Hall 223 on Thursday, November 12, from 11:00 AM until 12:15 PM, with no online submission. Bring your calculator.
- [ ] `stat240-f26` `quiz-stat240-q4:q3` (claude-sonnet-5-5)
  - Purpose: Question 3 of STAT 240 Quiz 4 (Sampling distributions), single choice
  - Text: As the sample size increases, the sampling distribution of the sample mean || becomes less variable and closer to normal | becomes more variable | takes the shape of the population | has a larger mean
- [ ] `writ150-s25` `asg-writ150-rr8:feedback` (deepseek-v4.1-flash)
  - Purpose: Instructor feedback on her WRIT 150 Reading response 8
  - Text: 10/10, Noor. The plain-audience rewrite keeps the claim and your note names the precision it costs. That trade-off is exactly the assignment.
- [ ] `writ150-s25` `post-writ150-w12-03:text` (deepseek-v4.1-flash)
  - Purpose: Classmate initial post answering WRIT 150 Week 12: Style
  - Text: Prompt asks for one sentence three ways. Mine: 'Food waste in the dining hall is a problem.' Neutral: 'Dining halls discard food daily.' Sharp: 'Dining halls throw away edible food every night.' Soft: 'There may be room to reduce dining hall waste.' I want the sharp one but it feels unfair. Is it?
- [ ] `writ150-s25` `post-writ150-w4-06:text` (deepseek-v4.1-flash)
  - Purpose: Classmate reply in WRIT 150 Week 4: Audience, answering Ivy Chen-Ramirez
  - Text: Ivy, the least-clear-sentence question gives the reviewer a job. I might also say what kind of comment helps, like naming a confusing transition instead of 'good job.'
- [ ] `writ150-s25` `post-writ150-w9-12:text` (deepseek-v4.1-flash)
  - Purpose: Classmate reply in WRIT 150 Week 9: Research questions, answering Kofi Mensah
  - Text: Kofi, the consent issue might push you toward public handbooks anyway. Compare how they define collaboration versus instruction; that wording could reveal the authority problem without transcripts.

Problems found in this part (IDs and a few words, or `none`): 

## Sign-off

- Reviewed by: 
- Date: 
- [ ] Part A read in full, problems noted above
- [ ] Part B read in full, problems noted above
- [ ] Part C read in full, problems noted above
- Overall: [ ] accept as is   [ ] accept after the noted fixes   [ ] needs another round
