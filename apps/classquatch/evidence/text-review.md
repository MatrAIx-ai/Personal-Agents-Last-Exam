# Text review: Classquatch evaluation dataset

**The human read-through that the proposal requires is still pending.** Nothing below replaces it. This file records the LLM-assisted review only; `contribution/dataset.json` keeps `quality_review` at pending.

## 1. What was covered

| Item | Value |
| --- | --- |
| Reviewer | claude-sonnet-5-5 (one agent, reading the texts and the records they describe) |
| Date | 2026-11-30 |
| Storyline | `data/storyline/storyline.json` read in full (31 protected items, 9 item patches, 20 outcomes, 10 extension requests, 2 class-wide date changes, 4 accommodations, 10 announcements, 9 events), with the 98 texts it decides: the 10 story announcements, the ENVS 310 labs, quizzes, project and presentation texts, the HIST 205 Essay 3, Essay 4 and Week 13/14 texts, STAT 240 Quiz 9 and Quiz 10, SPAN 202 Quiz 11 and Composition 3/4, ECON 204 Problem set 7 and the other protected items |
| Sample | **259 drafted entries** (of 2,674), selected by the rule below |
| Sample rule | Take every entry with `source: "drafted"`, sort the brief IDs of each course in ASCII order, and keep the 10th, 20th, 30th, ... entry (1-based). Per course: biol220-s26 11, chem112-s25 11, econ204-f26 11, envs120-s25 12, envs210-f25 13, envs230-s26 11, envs310-f26 4, geol150-f25 10, hist110-f25 24, hist205-f26 26, math155-f25 8, math160-s26 8, span101-s25 18, span102-f25 20, span201-s26 19, span202-f26 20, stat240-f26 9, writ150-s25 24. The same rule is in `data/prompts/drafting/review-log.json`, with the selected IDs |
| Sample by kind | post_initial 57, quiz_question 45, post_reply 27, assignment_description 25, her_post_reply 21, announcement_body 19, None 16, event_description 8, student_submission 7, discussion_prompt 7, quiz_description 7, her_post_initial 6, exam_description 4, feedback 4, syllabus_overview 3, syllabus_ai_use 3 |
| Sweeps over the whole bank | Added after the sample showed that reminders and moves describe their items wrongly; see section 6 |
| Checked against | the entry's brief (facts, voice, language, word range) and the records it describes in `data/default-seed.json` and `data/timeline.json`: item dates, time limit, attempts, question count and types, submission type, late policy, grades and their history, the parent post and the thread, staged events |

What was checked in each text: required facts, dates and times, names (only the course's people), language, internal consistency (a post must not contradict the thread, the item or the grade it mentions), plausibility and tone.

## 2. Result

| Group | Entries changed |
| --- | --- |
| Step 1: the six entries that kept older drafts | 6 |
| Storyline texts | 3 |
| Sample entries | 18 |
| Sweeps beyond the sample | 68 |
| **Total** | **95** |

Of the 259 sampled entries, 18 had a real problem (about 7%); most of the other findings came from the sweeps, because the same defect (a text that describes its item wrongly) repeats across a kind. Every changed entry is now `{text, source:"drafted", model:"claude-sonnet-5-5", brief_sha256}` inside the brief's word range. Quiz questions were read against their answer keys in the sample and the storyline set (all correct). After the changes the bank holds 2,104 entries drafted by `deepseek-v4.1-flash`, 570 by `claude-sonnet-5-5` and 62 authored. IDs are in `data/prompts/drafting/review-log.json`.

## 3. Step 1: six entries that kept older drafts

A DeepSeek rewrite of these entries failed validation, so they kept older `claude-sonnet-5-5` drafts. The drafts were also weak: stock closings the rewrite prompt forbids, sentences shared between entries, and mismatches with the replies they receive. Each is rewritten to its brief: English prose with Spanish phrases and short Spanish sentences, no sentence over 25 characters shared with any other entry, consistent with the replies in the thread.

- `span102-f25` `post-span102-w3-01:text`: Nikhil's initial post. Shared sentences with Noor's post and ended on a stock closing. Now a downtown walk and a used paperback, which his reply from Noor (`compré` and `escribí`, book for class or for fun) answers.
  - Before: Hello classmates. Anoche I finished my homework, and I felt proud that I used volví correctly. Words like la semana pasada (last week) and fui (I went) helped me talk about the preterite with more confidence. Has anyone found a trick that helps?
  - After: On Saturday I walked downtown and found a used paperback at the corner bookshop. Here are my sentences: Caminé por el centro con mi hermano. Compré un libro de cuentos en la librería. Esa noche escribí una lista de palabras nuevas. Writing them out was slow, but the endings -é and -í are starting to feel normal.
- `span102-f25` `post-span102-w3-04:text`: Ruby's initial post. Shared sentences with entry 01 and ended on a stock closing. Now cooking dinner on Sunday. The accent remark is corrected: `cociné` and `preparé` both need the final accent.
  - Before: Hello classmates. Words like volví (I returned) and la semana pasada (last week) helped me talk about the preterite with more confidence. This week I learned to use fui and ayer in a conversation with a classmate. Has anyone found a trick that helps?
  - After: My weekend was quiet. I made dinner for my roommates on Sunday and wrote about it afterwards: Cociné una lasaña grande. Mis amigos comieron dos platos y lavaron los platos sucios. Yo preparé el postre. The hardest part was the accents: cociné and preparé both need one on the final é.
- `span102-f25` `post-span102-w3-08:text`: Sofia's initial post. Duplicated Chloe's post (09). Now old photos from a summer trip using `viajé` and `volví`, which Rosa's reply cites (old photos, `viajé`, `volví`).
  - Before: Hello, everyone! Yesterday I wrote four sentences in the preterite: hablé, comí, fui and hice. The irregular verbs like fui and hice are the ones I have to review every week. What do the rest of you think?
  - After: Last weekend I went through the old photos from a trip that I took in the summer, and this is what I wrote in Spanish: Viajé en tren por tres días. Visité un mercado antiguo y tomé muchas fotos. Volví a casa con una caja llena de recuerdos. It was fun to see that volví is the form I use the most.
- `span102-f25` `post-span102-w3-09:text`: Chloe's initial post. Duplicated Sofia's post (08). Now a Sunday at the lake with her cousins.
  - Before: Hi everyone! Yesterday I wrote four sentences in the preterite: hablé, comí, fui and hice. The irregular verbs like fui and hice are the ones I have to review every week. Does anyone else feel the same way?
  - After: My Sunday went to the lake with my cousins, and it rained for an hour. We wrote our plan on a napkin, so I turned it into Spanish: Salimos temprano de casa. Nadé un poco y mis primos jugaron al voleibol. Comimos sándwiches bajo un árbol. I double-checked salimos and nadé in the verb chart before posting.
- `span102-f25` `post-span102-w3-noor:text`: Noor's initial post. Shared sentences with entry 01. Now the river cleanup (twenty bags of plastic and cans, club gloves) and the park recycling check (four bins), which the three replies from Darnell and two classmates cite.
  - Before: Hello everyone, I enjoyed thinking about this prompt. Anoche I finished my homework, and I felt proud that I used volví correctly. Words like anoche (last night) and hablé (I spoke) helped me talk about the preterite with more confidence. What do the rest of you think?
  - After: On Saturday I joined my environmental club at the river cleanup. Recogimos veinte bolsas de plástico, además de muchas latas. El domingo revisé los contenedores de reciclaje del parque cerca de mi casa y conté cuatro. I used recogimos, revisé and conté, and I keep mixing up the accent on revisé. My hands were cold, but it was worth it.
- `span101-s25` `asg-span101-hw8:submission:1`: Tarea 8 text entry. Did not do the task (ten body-part labels and one `doler` sentence). Now ten labels and a `doler` sentence that leaves out `me`, which is the slip the instructor's feedback corrects (`duele la cabeza`, not `me duele la cabeza`).
  - Before: This week I learned to use la pierna and el estómago in a conversation with a classmate. Words like la espalda (the back) and la cabeza (the head) helped me talk about the body with more confidence. After a long run, me duelen las piernas and I need a day of rest.
  - After: My ten labels are la cabeza, el cuello, el hombro, el brazo, la mano, la espalda, el estómago, la pierna, la rodilla and el pie. For the doler sentence I wrote this: Duele la cabeza porque estudio muchas horas en la biblioteca. I chose the head because that is what I feel during exam weeks, and I kept the verb in the singular since it is only one thing that hurts.

## 4. Problems found in the storyline texts

The storyline records themselves hold together (dates, extension chain, grades, accommodations, the Lab 8 move after her extension, Quiz 9 auto-submission). The authored storyline texts needed no change. Three drafted texts did:

- `econ204-f26` `asg-econ204-ps7:submission:1`: Submitted on December 9 but cites a December 7 due date (extension approved to December 10); claims an upload on a text entry; a present value of $68 against an $80 cost would not pass.
  - Before: For the Review set, due Monday, December 7 at 11:59 PM and worth 20 points, I uploaded the file with my discounting work. Using a 2 percent rate, the $80 cost now versus $150 in 40 years has a present value near $68, so the policy passes. The tax and cap-and-trade questions both depend on marginal abatement cost.
  - After: Discounting first. Using a 2 percent rate, a $150 benefit in 40 years has a present value near $68, which exceeds the $60 cost today, so the policy passes. For the tax and cap-and-trade questions I compared both instruments, and both depend on getting the marginal abatement cost curve right.
- `econ204-f26` `asg-econ204-ps7:submission:2`: Submitted on December 10 but cites December 7; claims an attached file on a text entry; 'compounding annually instead of the 2 percent rate' is not an error that fits the numbers.
  - Before: Revised Review submission, due Monday, December 7 at 11:59 PM and worth 20 points; I used the text entry and attached the file. My discounting error was compounding annually instead of applying the 2 percent rate over 40 years. Corrected present value is about $68, so the policy still passes. For the policy questions I compared the tax and cap-and-trade using marginal abatement cost.
  - After: Revised discounting: I had compounded the 150 forward instead of discounting it back. Dividing by 1.02 to the 40th power gives a present value of about $68, so the $60 cost is still covered and the policy passes. For the policy questions I compared the tax and cap-and-trade using marginal abatement cost.
- `span102-f25` `asg-span102-comp2:feedback`: Told her to add why the story mattered to her; both of her submissions already say why.
  - Before: Noor, score: 17 out of 20. Contenido: your news summary is clear, but add why it mattered to you. Gramática: watch preterite endings. Vocabulario: vary 'noticia' and 'informar'.
  - After: Noor, score: 17 out of 20. Contenido: your news summary is clear and your personal reason is convincing. Gramática: watch preterite endings. Vocabulario: vary 'noticia' and 'informar'.

## 5. Problems found in the sample



- `biol220-s26` `ann:reminder:quiz-biol220-q4`: Said 20 minutes and competition/predation; Quiz 4 has a 15-minute limit, one attempt, and covers mutualism.
  - Before: Quiz 4 closes Wednesday, March 25 at 11:59 PM. It covers competition and predation, including the competition models and the functional-response graphs from lab. You may use your own notes, but the quiz is individual and timed at twenty minutes once opened.
  - After: Quiz 4 closes Wednesday, March 25 at 11:59 PM. It covers mutualism: which interactions benefit both partners and what the partners trade, such as nitrogen-fixing bacteria in legume roots. You have 15 minutes once you start, and there is only one attempt.
- `chem112-s25` `ann:reminder:quiz-chem112-q4`: Said to defend the buffer choice with a worked calculation and 'show your work'; Quiz 4 is auto-graded (30 minutes, one attempt).
  - Before: Quiz 4 closes Thursday, March 27 at 11:59 PM. Expect acid-base equilibria and buffer capacity questions; you will need to choose the best buffer for a stated pH and defend the choice with a calculation. Show your work.
  - After: Quiz 4 closes Thursday, March 27 at 11:59 PM. It is about buffers: which pairs can make one, what the Henderson-Hasselbalch equation tells you, and how to find a pH from a pKa and a concentration ratio. You get 30 minutes and a single attempt.
- `econ204-f26` `asg-econ204-ps1:submission:1`: A text-entry answer that restated the due date and points and said it uploaded a file.
  - Before: Problem set 1 is due Monday, August 31 at 11:59 PM and worth 20 points. I uploaded the worked answers and put final numerical responses here. The gap between private and social cost is the point: a factory pays for labor and fuel but not for pollution drifting over the neighborhood. Private marginal cost was 40, external damage 15, so social marginal cost was 55. The market produced where 40 met demand, too much. A tax of 15 would align them.
  - After: The gap between private and social cost is the point here: a factory pays for labor and fuel but not for pollution drifting over the neighborhood. Private marginal cost was 40 and external damage was 15, so social marginal cost was 55. The market produced where 40 met demand, which is too much output. A tax of 15 per unit would align the two.
- `envs120-s25` `ann:reminder:dsc-envs120-w4`: Said to trace a whole watershed and reply to two classmates; the thread asks for one runoff path and one reply.
  - Before: Week 4 closes Wednesday, February 12 at 11:59 PM. Your post should trace one Front Range watershed from headwater to the plains and name a real diversion or reservoir along the way. Reply to two classmates with a question about their watershed.
  - After: Week 4 closes Wednesday, February 12 at 11:59 PM. Pick a foothills creek you cross often, trace one runoff path from a parking lot or trailhead to its channel, and say what reacts first after a storm. Then reply to one classmate by Sunday, February 16.
- `envs120-s25` `post-envs120-w11-14:text`: Replied to a 'retirement angle' that the parent post (hay ground sold as farmettes) does not contain.
  - Before: Noor, the retirement angle is what makes this hard. A conservation easement could pay the family without selling, but the paperwork is brutal. Would the ditch company even allow that?
  - After: Noor, the family selling the hay ground is the hard part. An easement could pay them without a sale, but the paperwork is brutal. Would the ditch company allow that?
- `envs210-f25` `ann:reminder:quiz-envs210-q5`: Said ten multiple-choice questions plus a short answer on wetland carbon; Quiz 5 has four single-choice questions on invasive species.
  - Before: There are still a few days to finish Quiz 5, which closes Thursday, November 13 at 11:59 PM. It has ten multiple-choice questions and one short answer on wetland carbon storage. The extension applies to everyone, so ignore the older Wednesday date on the syllabus. Submit before the deadline; the system locks promptly.
  - After: There are still a few days to finish Quiz 5, which closes Thursday, November 13 at 11:59 PM. It is on invasive species and has four multiple-choice questions, with 20 minutes per attempt and two attempts. The extension applies to everyone, so ignore the older Wednesday date.
- `envs210-f25` `asg-envs210-final:description`: 'on Wednesday, December 17 11:10 AM; it starts at 9:10 AM' reads as an exam at 11:10; now a clear time window.
  - Before: The Final exam is in person in Hale Hall 109 on Wednesday, December 17 11:10 AM; it starts at 9:10 AM. It is cumulative, with short answers and essays on production, food webs, and disturbance. No online submission.
  - After: The Final exam is in person in Hale Hall 109 on Wednesday, December 17, from 9:10 AM until 11:10 AM. It is cumulative, with short answers and essays on production, food webs, and disturbance. No online submission.
- `envs210-f25` `dsc-envs210-w13:feedback`: Praised pulse and press disturbances and a local example; her post weighs resprouting, seedbank and dispersal.
  - Before: Noor, 10/10. Your disturbance and recovery post separates pulse and press disturbances well and uses a local example; strong work.
  - After: Noor, 10/10. Your post weighs resprouting against seedbank and dispersal after a crown fire and proposes tracking sprouts and seedlings by burn severity; strong, measurable work.
- `hist205-f26` `post-hist205-w11-10:text`: Praised a 'wasteland-to-scenic flip' that the parent post does not contain.
  - Before: Noor, the wasteland-to-scenic flip is the whole trick in one sentence. Both labels let someone else decide, and neither required asking the people already living there. I'm stealing that.
  - After: Noor, the maintained-not-original view is the whole trick in one sentence. Someone has to be kept out for a landscape to look empty. I'm stealing that.
- `math155-f25` `ann:reminder:asg-math155-hw5`: Described optimization problems and said late work needs a documented excuse; Homework 5 is on product and chain rules and the late policy is 25% per day.
  - Before: Homework 5 closes on Tuesday, September 30 at 11:59 PM. This set includes the first optimization problems, so review your constraint equations and include units in the final answers. I will address common slips in class; late work needs a documented excuse.
  - After: Homework 5 closes on Tuesday, September 30 at 11:59 PM. It works on the product and chain rules, so show each derivative step for the nested compositions rather than only the final answer. Late work loses 25% of the points for each day, as the syllabus explains.
- `span102-f25` `post-span102-w6-05:text`: Cutting a shower from ten to six minutes for two days saves 8 minutes, not 24.
  - Before: I timed my showers for two days. Usually I take ten minutes, but I cut it to six. The first felt rushed; the second was easier. I saved 24 minutes over two days, which is small but real. I want to keep the timer.
  - After: I timed my showers for two days. Usually I take ten minutes, but I cut it to six. The first felt rushed; the second was easier. I saved 8 minutes over two days, which is small but real. I want to keep the timer.
- `span102-f25` `quiz-span102-q6:feedback`: Said a quick retry would lift her score; the grade is 10/10.
  - Before: Noor, you handled sports verbs well on Prueba 6. Check stem changes in 'preferir' and 'dormir'; a quick retry would lift your score.
  - After: Noor, you handled sports verbs well on Prueba 6, including perder and correr. When the next quiz moves to longer sentences, check the stem changes in 'preferir' and 'dormir'.
- `span102-f25` `quiz-span102-q8:description`: '15 minutes for two attempts' reads as 15 minutes in total; the limit is per attempt.
  - Before: Prueba 8, Las noticias, closes Wednesday, October 29 at 11:59 PM. The quiz allows 15 minutes for two attempts, and the highest score is kept.
  - After: Prueba 8, Las noticias, closes Wednesday, October 29 at 11:59 PM. You get two attempts of 15 minutes each, and the highest score is kept.
- `span202-f26` `quiz-span202-q6:feedback`: Feedback announced the quiz's closing date after it had closed.
  - Before: Noor, Prueba 6, El arte: precisas tus respuestas sobre el muralismo; cierra el miércoles 7 de octubre a las 23:59.
  - After: Noor, buen trabajo en la Prueba 6, El arte: tu vocabulario de pintura y escultura fue preciso. Repasa también las palabras de las exposiciones antes del examen oral.
- `stat240-f26` `ann:reminder:asg-stat240-ps9`: Said proportions and the two-sample comparison; Problem set 9 is on regression.
  - Before: Problem set 9 is due Tuesday, November 3 at 11:59 PM. It has three items on proportions and two on the two-sample comparison, and the last one requires you to state the null and alternative before computing anything. Submit a single PDF.
  - After: Problem set 9 is due Tuesday, November 3 at 11:59 PM. It covers regression: fit the line, interpret the slope and intercept in context, and check the residuals. Please upload your work as one file, and keep the interpretation sentences next to the numbers they explain.
- `stat240-f26` `asg-stat240-mid2:description`: The exam description listed topics that disagree with the calendar event for Midterm 2; aligned to the event.
  - Before: Proportions, two-sample tests, regression, and inference for regression, including confidence intervals for slopes, make up Midterm 2. It is in person with no online submission; due Thursday, November 12 at 12:15 PM, starts at 11:00 AM in Pruitt Hall 223.
  - After: Midterm 2 focuses on sampling distributions, confidence intervals, and tests for means. It is in person in Pruitt Hall 223 on Thursday, November 12, from 11:00 AM until 12:15 PM, with no online submission. Bring your calculator.
- `writ150-s25` `dsc-writ150-w9:feedback`: Praised narrowing to campus food waste; her post is about campus stormwater ponds.
  - Before: Noor, 10 out of 10. Your research question is focused and arguable; narrowing it to campus food waste made the inquiry manageable.
  - After: Noor, 10 out of 10. Your research question is focused and arguable; tying pond dissolved oxygen to rain events made the inquiry manageable and the data need specific.
- `writ150-s25` `post-writ150-w2-noor-r1:text`: Misread the parent post (a clock that runs eight minutes fast) as a wait of eight minutes.
  - Before: Andre, your point about timed silence made me reread the hallway scene with the river sample in mind. Eight minutes is exactly how long he waits before logging the reading, so the avoidance costs data.
  - After: Andre, your point about timed silence made me reread the hallway scene. If the clock runs eight minutes fast, he arrives early to every hard conversation, so the avoidance is built into his schedule.

## 6. Problems found by the sweeps

The sample showed that announcements for reminders and date moves often describe their item wrongly (another topic, another question count or time limit, another submission type). These checks then ran over the whole bank:

- All 95 reminder and move announcements read against the item's description, prompt or quiz settings (time limit, attempts, question count and types, submission type, replies required, late policy).
- The addressee name of every reply checked against the author of its parent post (automated); the content of the sampled replies read against the parent.
- Every student submission checked against its submission type (a text-entry answer must not claim an upload).
- Every quiz feedback comment checked against the quiz's grade and closing date.
- Every feedback comment's score fact checked against the grade and grade history (216 comments; 13 differ from the final grade because the grade was revised after the comment, which is the intended regrade history).

- `biol220-s26` `ann:move:dsc-biol220-w14`: Told students to submit through 'the usual assignment link'; Week 14 is a discussion thread.
  - Before: The Week 14: Global change deadline moves from Wednesday, April 29 at 11:59 PM to Friday, May 1 at 11:59 PM for the whole class. I made the change so we can spend Thursday's session on the final review without splitting attention. Submit the global change write-up through the usual assignment link.
  - After: The Week 14: Global change discussion now closes Friday, May 1 at 11:59 PM instead of Wednesday, April 29 at 11:59 PM, for the whole class. The extra two days leave Thursday's session free for the final review. Post your initial response in the thread as usual, then reply to two classmates.
- `biol220-s26` `ann:reminder:asg-biol220-mid2`: Called the in-person exam an 'online component' with a hard cutoff; the item has no online submission.
  - Before: Midterm 2 is due Thursday, April 16 at 12:15 PM. That is a hard cutoff for the online component; the in-person paper starts at 11:00 AM in Life Sciences E104. Arrive early enough to log in and settle.
  - After: Midterm 2 is an in-person exam on Thursday, April 16 in Life Sciences E104. It starts at 11:00 AM and ends at 12:15 PM, and nothing is submitted online. It covers mutualism, communities, and succession, so bring a pencil and arrive a few minutes early.
- `chem112-s25` `ann:move:asg-chem112-lab8`: Cited titration data; Lab 8 is on electrochemistry (measured and calculated cell potentials).
  - Before: The CHEM 112 Lab 8 report is now due Monday, April 21 at 5:00 PM for everyone, instead of Friday, April 18 at 5:00 PM. I am moving the deadline so you can use the titration data from Thursday's bench work without rushing the error analysis.
  - After: The Lab 8 report on electrochemistry is now due Monday, April 21 at 5:00 PM for everyone, instead of Friday, April 18 at 5:00 PM. I am giving you the extra weekend so you can compare your measured cell potentials with the calculated values carefully in the report.
- `chem112-s25` `ann:reminder:asg-chem112-lab1`: Asked for a graph and an uncertainty discussion; Lab 1 covers solutions (molarity, dilution series, conductivity).
  - Before: A reminder that the CHEM 112 Lab 1 report is due Friday, January 31 at 5:00 PM. Upload your graph and the short uncertainty discussion before the deadline; the lab notebook check happens at the start of Friday's session.
  - After: A reminder that the Lab 1 report is due Friday, January 31 at 5:00 PM. It covers the solutions experiments: molarity, the dilution series, and your conductivity observations. Upload the finished report as one file, and show the dilution calculations so I can follow them.
- `chem112-s25` `ann:reminder:asg-chem112-ps3`: Cited equilibrium tables and ideal-gas behavior; Problem set 3 is on acids and bases (pH, pKa).
  - Before: Problem set 3 closes Monday, March 3 at 11:59 PM. Please check that your equilibrium table answers include units and that question 4's assumption about ideal behavior is justified in one sentence. Use the posted constants.
  - After: Problem set 3 closes Monday, March 3 at 11:59 PM. It is on acids and bases, so show each pH and pKa calculation step by step and keep your units and significant figures consistent. The set is worth 30 points and goes in as a file upload.
- `chem112-s25` `ann:reminder:quiz-chem112-q3`: Promised a boiling-point ranking explained in a few lines and 'no notes'; Quiz 3 is four auto-graded questions on equilibrium.
  - Before: Quiz 3 is open until Thursday, February 20 at 11:59 PM. It covers solutions and intermolecular forces, with one question asking you to rank boiling points and explain the trend in a few lines. No notes or formula sheet.
  - After: Quiz 3 is open until Thursday, February 20 at 11:59 PM. It is on equilibrium: writing the expression for K, comparing Q with K, and predicting how a system shifts when conditions change. You have 30 minutes and one attempt, so work through it in one sitting.
- `econ204-f26` `ann:move:dsc-econ204-w5`: Said the extra day was for discounting and a sensitivity table; the discussion asks which wetland benefit to leave out of the estimate.
  - Before: I have moved the Week 5 cost-benefit analysis deadline for everyone. The old due date was Wednesday, September 23 at 11:59 PM; the new due date is Thursday, September 24 at 11:59 PM. This gives you one extra day to finish the discounting calculations and the sensitivity table.
  - After: I have moved the Week 5 cost-benefit discussion for everyone: the initial post that was due Wednesday, September 23 at 11:59 PM is now due Thursday, September 24 at 11:59 PM. The extra day gives you time to decide which wetland benefit you would leave out of the main estimate.
- `econ204-f26` `ann:move:quiz-econ204-q3`: Said Quiz 3 covers pollution taxes and cap-and-trade; it is a midterm review of externalities, Pigouvian taxes and valuation.
  - Before: Quiz 3 now closes a day later for the whole class. The original deadline was Thursday, October 15 at 11:59 PM, and the new deadline is Friday, October 16 at 11:59 PM. It covers pollution taxes and the first cap-and-trade examples.
  - After: Quiz 3 now closes a day later for the whole class. The original deadline was Thursday, October 15 at 11:59 PM, and the new deadline is Friday, October 16 at 11:59 PM. The quiz is a midterm review of externalities, Pigouvian taxes and valuation.
- `econ204-f26` `ann:reminder:asg-econ204-ps6`: Described discounting questions and forest rotation; Problem set 6 is the energy set (levelized cost, capacity factors).
  - Before: A reminder that Problem set 6 is due Monday, November 16 at 11:59 PM. It has three questions on discounting and one on forest rotation. Please upload a single PDF and keep your spreadsheet formulas visible for the last question.
  - After: A reminder that Problem set 6 is due Monday, November 16 at 11:59 PM. It is the energy set: levelized cost, capacity factors, and dispatchable versus intermittent sources. Put your calculations in the file upload and your short recommendation in the text entry.
- `econ204-f26` `ann:reminder:dsc-econ204-w5`: Asked for an NPV appendix in a discussion post; the prompt asks which wetland benefit to omit, plus two replies.
  - Before: The Week 5 cost-benefit analysis write-up is due Thursday, September 24 at 11:59 PM. Use the new deadline; the earlier September 23 date no longer applies. Include your assumptions about the discount rate and show the net present value calculation in the appendix.
  - After: The Week 5 cost-benefit discussion closes Thursday, September 24 at 11:59 PM. Use the new deadline; the earlier September 23 date no longer applies. Name the benefit you would leave out of the wetland estimate, explain why, and then reply to two classmates.
- `econ204-f26` `ann:reminder:quiz-econ204-q3`: Said the last section compares a tax with cap-and-trade; the four questions cover externalities, the Pigouvian tax, willingness to pay and non-market valuation.
  - Before: Quiz 3 closes Friday, October 16 at 11:59 PM. By now you should have finished the pollution tax problems; the last section asks you to compare a tax with a cap-and-trade permit. Submit early if your internet has been unreliable.
  - After: Quiz 3 closes Friday, October 16 at 11:59 PM. It is a midterm review with four questions on externalities, Pigouvian taxes, willingness to pay and non-market valuation. You have 15 minutes and one attempt, so open it when you can finish in one go.
- `econ204-f26` `asg-econ204-ps1:submission:2`: A text-entry answer that restated the due date and points and said it re-uploaded a file.
  - Before: Revised Problem set 1, due Monday, August 31 at 11:59 PM and worth 20 points: I fixed the sign error in the external-cost table and re-uploaded the file; final numerical responses are below. Private cost of the last unit was 30, social cost was 30 plus 12 of downstream damage, or 42. The firm ignores the 12 and overproduces. The corrective tax should equal marginal external cost, 12, not total damage.
  - After: I fixed the sign error in the external-cost table, and the figures below are the corrected ones. The private cost of the last unit was 30, and the social cost was 30 plus 12 of downstream damage, or 42. The firm ignores the 12 and overproduces. The corrective tax should equal the marginal external cost, 12, not the total damage.
- `econ204-f26` `asg-econ204-ps2:submission:1`: A text-entry answer that restated the due date and points and claimed a file upload.
  - Before: Problem set 2 is due Monday, September 14 at 11:59 PM and worth 20 points; calculations are in the file upload, interpretations here. Contingent valuation uses stated willingness to pay, capturing nonuse value but risking hypothetical bias. Travel cost reveals value through trips but misses passive use. Hedonic pricing reads local amenity values from home prices, though thin markets make it noisy.
  - After: Contingent valuation uses stated willingness to pay, capturing nonuse value but risking hypothetical bias. Travel cost reveals value through trips but misses passive use. Hedonic pricing reads local amenity values from home prices, though thin markets make it noisy. In my comparison the survey method gives the broadest value but the least reliable one.
- `econ204-f26` `asg-econ204-ps3:submission:1`: A text-entry answer that restated the due date and points and claimed an upload; $100 in 100 years at 1% is about $37, not $36.90.
  - Before: Problem set 3, due Monday, September 28 at 11:59 PM and worth 20 points, is uploaded with the present-value work; my text entry gives the interpretation. At 3 percent, a $100 benefit in 100 years is worth about $5.20 today. At 1 percent it is about $36.90. That difference is why the discount-rate choice, not the initial cost estimate, drives long-run climate policy conclusions.
  - After: I ran the present-value work at two rates. At 3 percent, a $100 benefit in 100 years is worth about $5.20 today. At 1 percent it is worth about $37. That difference is why the discount-rate choice, not the initial cost estimate, drives long-run climate policy conclusions, and I would report both.
- `envs120-s25` `ann:move:quiz-envs120-q5`: Said the quiz covers air quality and land use; Quiz 5 is on rivers and dams.
  - Before: Quiz 5 now closes later. The original deadline of Wednesday, April 16 at 11:59 PM falls in the same week as the rivers lab, so the new due date is Saturday, April 19 at 11:59 PM. The quiz still covers air quality and land use.
  - After: Quiz 5 now closes later for everyone. The original deadline was Wednesday, April 16 at 11:59 PM, and the new due date is Saturday, April 19 at 11:59 PM. The quiz is still on rivers and dams, with the same 20 minutes and two attempts.
- `envs120-s25` `ann:reminder:asg-envs120-lab1`: Asked for two temperature series logged at a building; Lab 1 tracks energy through a simple system (inputs against outputs).
  - Before: Lab 1 on energy flows closes Thursday, January 30 at 11:59 PM. You need the two temperature series we logged outside Hale Hall plus a short paragraph on why the two surfaces diverged. Upload the spreadsheet and the write-up together.
  - After: Lab 1 on energy flows closes Thursday, January 30 at 11:59 PM. Bring your calculations and notes to the Thursday session, and make sure your report compares the energy going into the system with the energy coming out. Upload one file to the assignment page.
- `envs120-s25` `ann:reminder:asg-envs120-lab6`: Said late labs lose participation credit (the late policy is 10% of points per day) and named three sampling sites (the lab compares two locations).
  - Before: Lab 6, the air quality transect, is due Thursday, April 3 at 11:59 PM. Check that your particulate readings include the two curb sites and the park baseline, and note the wind direction for each sampling hour. Late labs lose the participation credit.
  - After: Lab 6 on air quality is due Thursday, April 3 at 11:59 PM. Bring your data table and a short interpretation of why the particulate readings from your two locations differ. Late labs lose 10 percent of the points for each day, as the syllabus explains.
- `envs120-s25` `ann:reminder:quiz-envs120-q5`: Said 'twenty questions, no time limit' and air quality; Quiz 5 has a 20-minute limit, two attempts, and covers rivers and dams.
  - Before: One more reminder that Quiz 5 is now due Saturday, April 19 at 11:59 PM, not the original Wednesday. It sticks to air quality and land use, twenty questions, no time limit once you open it. Everything closes before the drought week begins.
  - After: One more reminder that Quiz 5, on rivers and dams, is now due Saturday, April 19 at 11:59 PM, not the original Wednesday. You have 20 minutes per attempt and two attempts, and the highest score is the one that counts.
- `envs210-f25` `ann:move:asg-envs210-lab9`: Described a two-part campus creek analysis; Lab 9 is a short assessment of one ecosystem service.
  - Before: Lab 9: Ecosystem services has a new due date: Sunday, December 7 at 11:59 PM. The old due date was Friday, December 5 at 11:59 PM. This class-wide extension needs no request. Submit the same two-part analysis of the campus creek and its floodplain; only the deadline changed.
  - After: Lab 9: Ecosystem services has a new due date: Sunday, December 7 at 11:59 PM. The old due date was Friday, December 5 at 11:59 PM. This class-wide extension needs no request. Your short assessment of one local ecosystem service, its beneficiaries and the trade-offs stays as assigned; only the deadline changed.
- `envs210-f25` `ann:move:quiz-envs210-q5`: Said the quiz covers bark beetles, wetlands and invasive species; Quiz 5 is on invasive species.
  - Before: Quiz 5 has a new due date: Thursday, November 13 at 11:59 PM. The old due date was Wednesday, November 12 at 11:59 PM. It stays open-book and covers bark beetles, wetlands, and invasive species. Start whenever you like before the new close.
  - After: Quiz 5 has a new due date: Thursday, November 13 at 11:59 PM. The old due date was Wednesday, November 12 at 11:59 PM. The quiz is still on invasive species, with 20 minutes and two attempts. Start whenever you like before the new close.
- `envs210-f25` `ann:reminder:dsc-envs210-w4`: Asked for litter-bag mass loss by mesh size in a methods section; the prompt asks for one litter or log watched breaking down.
  - Before: Week 4: Decomposition closes Wednesday, September 17 at 11:59 PM. Your litter bag observations should include mass loss for each mesh size and a short note on the invertebrate colonists you found. If your bags were disturbed, describe that in the methods section rather than guessing at the missing data.
  - After: Week 4: Decomposition closes Wednesday, September 17 at 11:59 PM. Describe one litter or log you have watched break down and the conditions around it, such as moisture, shade and insects. Your two replies are due Sunday, September 21, and classmates' posts stay hidden until yours is up.
- `envs230-s26` `ann:reminder:dsc-envs230-w14`: Said replies are due the same night; the thread gives replies until Sunday, May 3.
  - Before: Week 14: Communicating results is due Wednesday, April 29 at 11:59 PM. This discussion asks you to translate one figure from your project for a non-specialist reader. Post the figure and a two-paragraph explanation; replies are due the same night.
  - After: Week 14: Communicating results is due Wednesday, April 29 at 11:59 PM. Translate one discharge finding for a non-specialist reader and post it before you look at your classmates' posts. Your two replies are due Sunday, May 3, so leave yourself a little time after the initial post.
- `envs310-f26` `ann:reminder:asg-envs310-lab2`: Asked for rating-curve discharge calculations and a field-notes scan; Lab 2 compares runoff pathways and time to first flow.
  - Before: Lab 2 reports are due Friday, September 25 at 11:59 PM. Check that your discharge calculations use the corrected rating curve I mentioned in class. Include the field notes scan and a short paragraph on uncertainty. Submit your PDF through the course site.
  - After: Lab 2 reports are due Friday, September 25 at 11:59 PM. Use your runoff generation measurements to compare saturation-excess and infiltration-excess pathways, give the time to first flow at each plot, and flag any plot that never produced flow. Submit your PDF through the course site.
- `envs310-f26` `ann:reminder:asg-envs310-lab3`: Said Lab 3 compares separation methods; Lab 3 states one method and explains the baseflow days (the comparison belongs to Lab 5).
  - Before: Reminder: Lab 3 reports close Friday, October 16 at 11:59 PM. This one asks you to compare baseflow separation methods on the same hydrograph. Please show your worked steps, label both axes, and briefly explain which method you trust and why.
  - After: Reminder: Lab 3 reports close Friday, October 16 at 11:59 PM. Analyze the baseflow recession for your assigned reach and state the separation method you used. Please show your worked steps, label both axes, and explain which days you treated as baseflow and why.
- `envs310-f26` `ann:reminder:quiz-envs310-q2`: Listed precipitation and evapotranspiration, 'one' hydrograph item and an 'upload'; Quiz 2 is on hydrographs and is auto-graded.
  - Before: Quiz 2 is open until Friday, October 9 at 11:59 PM. It covers precipitation, interception and infiltration, and evapotranspiration, with one single hydrograph interpretation item. You may use your notes, but work alone. Start early enough to avoid a last-minute upload.
  - After: Quiz 2 is open until Friday, October 9 at 11:59 PM. It focuses on hydrographs: the rising limb, lag time, the recession limb and unit hydrographs. You have 20 minutes and one attempt, and you may use your notes but should work alone.
- `geol150-f25` `ann:reminder:quiz-geol150-q2`: Said about twenty questions; Quiz 2 (volcanoes) has four.
  - Before: Quiz 2 closes Thursday, September 18 at 11:59 PM. It covers minerals, igneous rocks, and volcanoes: about twenty questions, one attempt, no notes. Review the crystal-size and eruption-style diagrams before you start.
  - After: Quiz 2 closes Thursday, September 18 at 11:59 PM. It is on volcanoes, with four short questions, 15 minutes and a single attempt, so there is no second try. Review the eruption-style diagrams and the notes on pyroclastic flows before you start.
- `hist110-f25` `ann:reminder:dsc-hist110-w11`: Asked for at least one reply; the thread requires two.
  - Before: A short reminder that the Big dams discussion closes Wednesday, November 5 at 11:59 PM. Post your response and at least one reply before then; the thread comparing the two river projects is where most of the argument is happening.
  - After: A short reminder that the Big dams discussion closes Wednesday, November 5 at 11:59 PM. Post your initial response first, since classmates' posts stay hidden until then, and plan to reply to two classmates by Sunday, November 9. Name the dam, one promise it made, and one cost it imposed downstream.
- `hist110-f25` `ann:reminder:quiz-hist110-q2`: Said twelve questions with no time limit; Reading quiz 2 has four questions, 15 minutes and one attempt.
  - Before: Reading quiz 2 is open and closes Tuesday, October 7 at 11:59 PM. It covers the Little Ice Age and forests readings, twelve questions, no time limit once you start. The quiz locks at the deadline, so start it well before then.
  - After: Reading quiz 2 is open and closes Tuesday, October 7 at 11:59 PM. It covers the famine readings in four questions, and it is closed-book. You have 15 minutes and one attempt, and the quiz locks at the deadline, so start it well before then.
- `hist205-f26` `ann:move:quiz-hist205-q2`: Said the quiz covers the fur trade; Reading quiz 2 is on mining camps.
  - Before: Reading quiz 2 now closes on Wednesday, September 30 at 11:59 PM; the original Tuesday, September 29 at 11:59 PM deadline no longer applies. The quiz covers the fur trade readings, so review the material on company licenses and Indigenous trading networks before you begin.
  - After: Reading quiz 2 now closes on Wednesday, September 30 at 11:59 PM; the original Tuesday, September 29 at 11:59 PM deadline no longer applies. The quiz covers the mining camps readings, so review how camps made and enforced their own rules. You have 15 minutes and one attempt.
- `hist205-f26` `post-hist205-w15-09:text`: Its parent is Noor's post on prior appropriation, but it answered Nadia's lithium post.
  - Before: Nadia, it's not just pattern-matching. Extraction leaving and extraction arriving look identical on the ground. Though lithium at least stays in the country, which the fur trade never did.
  - After: Noor, the 1922 compact is the fixed allocation I meant, and your 1.5 million acre-foot deficit puts a number on it. The shares came from a wet decade.
- `hist205-f26` `post-hist205-w15-10:text`: Its parent is Noor's post on prior appropriation, but it answered Nadia's lithium post.
  - Before: The lithium parallel holds if you count the water it takes. Clayton Valley is pumping brine in a desert, which is week ten all over again.
  - After: Noor, first in time means a deficit lands on the newest users first. Does your reading say who actually gets cut when the river falls short?
- `hist205-f26` `post-hist205-w15-11:text`: Its parent is Noor's post on prior appropriation, but it answered Nadia's lithium post.
  - Before: Nadia, my grandmother says the same about the copper pit near her town: company came, took the ore, left the tailings. She calls it the second fur trade.
  - After: Noor, my grandmother says the same about her valley's ditch: whoever dug it first still gets water in a dry year. She calls it the oldest line on the ledger.
- `math155-f25` `ann:reminder:asg-math155-hw3`: Pointed to exponential-model problems; Homework 3 is on derivatives.
  - Before: Homework 3 is due on Tuesday, September 16 at 11:59 PM. Please upload a single PDF and check that every graph is labeled; the last two problems on exponential models are the ones most worth revising.
  - After: Homework 3 is due on Tuesday, September 16 at 11:59 PM. It introduces derivatives, so check that your difference quotients are simplified and that every graph you sketch from the sign of f prime is labeled. Please upload your work as a single file.
- `math160-s26` `ann:move:asg-math160-hw10`: Cited integration by parts; Homework 10 is on distributions.
  - Before: Homework 10 has moved for everyone. Old due: Tuesday, April 14 at 11:59 PM. New due: Wednesday, April 15 at 11:59 PM. The extra day gives you room for the integration-by-parts problems; submit through the usual course site.
  - After: Homework 10 has moved for everyone. Old due: Tuesday, April 14 at 11:59 PM. New due: Wednesday, April 15 at 11:59 PM. The extra day gives you room for the fitting problems on the normal, binomial and density curves; submit through the usual course site.
- `math160-s26` `ann:move:asg-math160-hw6`: Cited antiderivative substitutions; Homework 6 is on growth models.
  - Before: Homework 6 now moves for the whole class. Old due: Tuesday, March 3 at 11:59 PM. New due: Wednesday, March 4 at 11:59 PM. The extra day should help with the antiderivative substitutions from class; submit online as usual.
  - After: Homework 6 now moves for the whole class. Old due: Tuesday, March 3 at 11:59 PM. New due: Wednesday, March 4 at 11:59 PM. The extra day should help with fitting a growth model to the counts and interpreting the carrying capacity; submit online as usual.
- `math160-s26` `ann:reminder:asg-math160-hw5`: Cited definite integrals and biological rates; Homework 5 introduces differential equations.
  - Before: A quick reminder that MATH 160 Homework 5 is due Tuesday, February 24 at 11:59 PM. Please check that your definite-integral evaluations include the limits and units where the problem asks for a biological rate.
  - After: A quick reminder that MATH 160 Homework 5 is due Tuesday, February 24 at 11:59 PM. For the separable equations, show the integration step and the constant, and label the equilibrium lines on your solution sketches.
- `math160-s26` `ann:reminder:asg-math160-hw9`: Described differential equations and carrying capacity; Homework 9 is on probability.
  - Before: Homework 9 closes Tuesday, April 7 at 11:59 PM. This set covers differential equations and growth models, so review the separation-of-variables steps and the carrying-capacity interpretation before you submit. Late work follows the syllabus policy.
  - After: Homework 9 closes Tuesday, April 7 at 11:59 PM. This set covers probability: conditional events, expected value, and a screening-test calculation, so write out the setup before you compute. Late work follows the syllabus policy.
- `span101-s25` `ann:move:asg-span101-hw10`: Cited shopping vocabulary and a submission folder; Tarea 10 is La ciudad (places and directions) as a text entry.
  - Before: One change before the weekend: Tarea 10, originally due Thursday, April 24 at 11:59 PM, now closes Saturday, April 26 at 11:59 PM. Several of you asked for more time on the shopping vocabulary, and this gives everyone two extra days. The submission folder is already updated.
  - After: One change before the weekend: Tarea 10, originally due Thursday, April 24 at 11:59 PM, now closes Saturday, April 26 at 11:59 PM. Several of you asked for more time on the places in town and the directions, and this gives everyone two extra days.
- `span101-s25` `ann:move:asg-span101-hw2`: Cited greetings and a recorded introduction; Tarea 2 is a paragraph about two family members.
  - Before: Tarea 2 was due Thursday, February 6 at 11:59 PM; I have moved it to Sunday, February 9 at 11:59 PM. The exercises on greetings and classroom vocabulary have not changed. Use the extra days to record your introduction carefully and check the accents.
  - After: Tarea 2 was due Thursday, February 6 at 11:59 PM; I have moved it to Sunday, February 9 at 11:59 PM. Nothing else about the family paragraph has changed. Use the extra days to check the ages, jobs and personality words for your two relatives, and the accents.
- `span101-s25` `ann:reminder:asg-span101-hw6`: Described food vocabulary, the preterite and listening items with headphones; Tarea 6 is a shopper-clerk dialogue typed in a text box.
  - Before: Tarea 6 closes Thursday, March 27 at 11:59 PM. It covers the food vocabulary and the preterite of regular verbs, so check your accent marks before submitting. Two of the listening items need headphones, and the audio plays only once.
  - After: Tarea 6 closes Thursday, March 27 at 11:59 PM. Write your shopper and clerk dialogue in the text entry box, with clothing items, two prices and one question about sizes. Check your accent marks before you submit.
- `span101-s25` `ann:reminder:quiz-span101-q8`: Said twenty questions; Prueba 8 has four.
  - Before: Prueba 8 stays open until Wednesday, April 2 at 11:59 PM. It has twenty questions on free-time activities and gustar-type verbs, and you may take it twice; the higher score counts.
  - After: Prueba 8 stays open until Wednesday, April 2 at 11:59 PM. It is on La rutina diaria, with four questions on daily-routine verbs. You have 15 minutes per attempt and may take it twice; the higher score counts.
- `span101-s25` `asg-span101-final:description`: 'Wednesday, May 14 1:30 PM ... starting at 11:40 AM' reads as an exam at 1:30; now a clear time window.
  - Before: Examen final is in person Wednesday, May 14 1:30 PM in Langley Hall C204, starting at 11:40 AM. Cumulative over Saludos through Las fiestas: listening, reading, grammar, short writing, and a brief conversation. No online submission.
  - After: Examen final is in person in Langley Hall C204 on Wednesday, May 14, from 11:40 AM until 1:30 PM. It is cumulative over Saludos through Las fiestas: listening, reading, grammar, short writing, and a brief conversation. No online submission.
- `span101-s25` `asg-span101-oral:description`: 'Tuesday, May 6 10:15 AM ... beginning at 10:00 AM' reads as an exam at 10:15; now a clear time window.
  - Before: Examen oral is in person Tuesday, May 6 10:15 AM in Langley Hall C204, beginning at 10:00 AM. Introduce yourself, describe family and daily routine, and answer questions on free time and travel. No online submission.
  - After: Examen oral is in person in Langley Hall C204 on Tuesday, May 6, from 10:00 AM until 10:15 AM. Introduce yourself, describe your family and daily routine, and answer questions on free time and travel. No online submission.
- `span102-f25` `ann:move:asg-span102-hw10`: Cited the El trabajo reading; Tarea 10 is on La comunidad.
  - Before: Tarea 10 was due Thursday, November 20 at 11:59 PM, but I have moved it for everyone: the new deadline is Sunday, November 23 at 11:59 PM. The extra weekend covers the reading on El trabajo; nothing else about the assignment changes.
  - After: Tarea 10 was due Thursday, November 20 at 11:59 PM, but I have moved it for everyone: the new deadline is Sunday, November 23 at 11:59 PM. The extra weekend gives you time to visit the group or place you plan to describe; nothing else about the assignment changes.
- `span102-f25` `ann:move:quiz-span102-q2`: Said twenty items and one attempt; Prueba 2 has four questions and two attempts.
  - Before: Prueba 2 has a new date for the whole class. It was due Wednesday, September 10 at 11:59 PM and now closes Friday, September 12 at 11:59 PM. That gives you two more days on the preterite forms; the quiz still has twenty items and one attempt.
  - After: Prueba 2 has a new date for the whole class. It was due Wednesday, September 10 at 11:59 PM and now closes Friday, September 12 at 11:59 PM. That gives you two more days on the preterite forms; the quiz still has four questions, 15 minutes and two attempts.
- `span102-f25` `ann:reminder:quiz-span102-q10`: Said the conditional, El trabajo, ten items and one attempt; Prueba 10 is on La comunidad with four questions and two attempts.
  - Before: A short reminder that Prueba 10 is due Wednesday, November 19 at 11:59 PM. It covers the conditional and the vocabulary from El trabajo, ten items, one attempt. Thursday morning there is nothing left to open, so plan the week around it.
  - After: A short reminder that Prueba 10 is due Wednesday, November 19 at 11:59 PM. It is on La comunidad and has four short questions. You get 15 minutes per attempt and two attempts, and nothing can be opened after the deadline passes.
- `span102-f25` `ann:reminder:quiz-span102-q5`: Called it a health-vocabulary matching quiz; Prueba 5 is El medio ambiente with typed answers.
  - Before: Prueba 5 closes Wednesday, October 1 at 11:59 PM. It is the health vocabulary quiz, short and mostly matching, so a careful pass through the clinic dialogue should be enough preparation.
  - After: Prueba 5 closes Wednesday, October 1 at 11:59 PM. It is on El medio ambiente, with short written answers and one multiple-choice item on environment vocabulary. You have 15 minutes per attempt and two attempts, so a careful pass through the word list should be enough.
- `span102-f25` `post-span102-w6-10:text`: Repeated the wrong total (24 minutes) from the post it answers.
  - Before: Uma, a six-minute shower sounds tough. I tried a timer too but kept resetting it. Saving 24 minutes is a good number. Do you play music to keep moving?
  - After: Uma, a six-minute shower sounds tough. I tried a timer too but kept resetting it. Saving 8 minutes is a good number. Do you play music to keep moving?
- `span102-f25` `quiz-span102-q4:feedback`: Told her to retry a listening section (the quiz has none) after a full-score quiz.
  - Before: Noor, your technology vocabulary was strong, especially the email terms. Watch accent marks on 'tecnología' and 'conexión'; retry the listening section.
  - After: Noor, your technology vocabulary was strong, especially the email terms. Keep watching the accent marks on 'tecnología' and 'conexión' whenever you write them.
- `span201-s26` `ann:reminder:asg-span201-hw1`: Told students to upload a file and mentioned working in pairs; the task is eight sentences typed in the text box.
  - Before: Recuerden que la Tarea 1 de SPAN 201 vence el jueves 29 de enero a las 23:59. Suban el archivo completo y revisen la ortografía; si trabajan en parejas, incluyan los nombres de ambas personas en el documento.
  - After: Recuerden que la Tarea 1 de SPAN 201 vence el jueves 29 de enero a las 23:59. Escriban sus ocho oraciones sobre su rutina en Halvern directamente en la caja de texto, con verbos como esperar, dudar y ojalá. Revisen la ortografía antes de enviar.
- `span201-s26` `ann:reminder:asg-span201-hw8`: Asked students to compare answers with a verb list; Tarea 8 asks for six comparatives on the price of a coffee, a bus fare and rent.
  - Before: La Tarea 8 de SPAN 201 tiene fecha límite el jueves 9 de abril a las 23:59. Antes de enviarla, comparen sus respuestas con la lista de verbos y comprueben que cada ejemplo lleve una justificación breve.
  - After: La Tarea 8 de SPAN 201 tiene fecha límite el jueves 9 de abril a las 23:59. Escriban en la entrada de texto seis frases con comparativos sobre lo que cuestan un café, un pasaje de autobús y un alquiler, en su ciudad y en Halvern.
- `span201-s26` `ann:reminder:dsc-span201-w10`: Asked for a favorite scene; the thread asks which Spanish-language film to recommend on family memory.
  - Before: Quedan pocos días para el Foro 3: El cine, que cierra el miércoles 1 de abril a las 23:59. Publiquen una escena favorita y expliquen qué recurso visual o sonoro les ayuda a entender el tema.
  - After: Quedan pocos días para el Foro 3: El cine, que cierra el miércoles 1 de abril a las 23:59. Recomienden una película hispanohablante para hablar de la memoria familiar y expliquen por qué la eligieron. No olviden contestar a dos compañeros.
- `span201-s26` `ann:reminder:dsc-span201-w13`: Spelling error ('relacionenlo') and no mention of the two replies.
  - Before: El Foro 4: La ciencia de SPAN 201 debe entregarse el miércoles 22 de abril a las 23:59. Comenten un avance científico reciente y relacionenlo con el vocabulario de la unidad; se valorará una pregunta bien formulada.
  - After: El Foro 4: La ciencia de SPAN 201 debe entregarse el miércoles 22 de abril a las 23:59. Comenten un avance científico reciente del mundo hispanohablante, cómo cambia la vida cotidiana y qué riesgo trae. Luego comenten dos publicaciones de colegas.
- `span201-s26` `ann:reminder:quiz-span201-q6`: Said the quiz covers La memoria and the subjunctive; Prueba 6 is El cine.
  - Before: Recuerden que la Prueba 6 se cierra el miércoles 1 de abril a las 23:59. Entran el vocabulario de La memoria y el subjuntivo que practicamos en clase. Después de esa hora el sistema no acepta envíos.
  - After: Recuerden que la Prueba 6 se cierra el miércoles 1 de abril a las 23:59. Trata del vocabulario de El cine: escribirán varias palabras en español y responderán una pregunta de opción múltiple. Tienen 15 minutos por intento y dos intentos.
- `span201-s26` `asg-span201-hw7:feedback`: Asked her to name a sound effect; the submission already names breathing and the music.
  - Before: Tarea 7: 9 de 10, Noor. Analizas bien cómo la cámara construye el punto de vista; el sonido queda poco comentado. Nombra un efecto sonoro de la escena.
  - After: Tarea 7: 9 de 10, Noor. Analizas bien cómo la cámara construye el punto de vista; sobre el sonido, explica por qué la música baja cambia la escena.
- `span201-s26` `asg-span201-hw8:feedback`: Asked her to add the bus fare, which both submissions already give.
  - Before: Noor, tu Tarea 8 vale 8 de 10. Seis frases con comparativos claros; revisa la concordancia en más caro que. Añade el precio del pasaje de autobús.
  - After: Noor, tu Tarea 8 vale 8 de 10. Seis frases con comparativos claros; revisa la concordancia en «más caro que». Añade el precio de otro gasto para completar la comparación.
- `span202-f26` `ann:reminder:quiz-span202-q1`: Said fifteen short questions; Prueba 1 has four multiple-choice questions.
  - Before: Recuerden que la Prueba 1 vence el miércoles 2 de septiembre a las 11:59 PM. Son quince preguntas cortas sobre la narración del pasado y se hace en línea. Vale más empezar temprano que dejarlo para el último minuto.
  - After: Recuerden que la Prueba 1 vence el miércoles 2 de septiembre a las 23:59. Son cuatro preguntas de opción múltiple sobre el vocabulario de La ciudad, con 15 minutos por intento y dos intentos. Vale más empezar temprano que dejarlo para el último minuto.
- `span202-f26` `asg-span202-hw5:feedback`: Corrected a comparative ('tan dulce como') that neither submission contains.
  - Before: Noor, 9 de 10: el plato familiar suena auténtico y usas bien «más que»; revisa el comparativo «tan dulce como» en la mesa.
  - After: Noor, 9 de 10: el plato familiar suena auténtico y usas bien «más comino que sal» y «más sencillo que»; añade un comparativo de igualdad, como «tan salado como».
- `span202-f26` `quiz-span202-q8:feedback`: Feedback announced the quiz's due date after it had closed.
  - Before: Noor, Prueba 8, La salud: buen vocabulario de síntomas; repasa la concordancia y vence el miércoles 28 de octubre a las 23:59.
  - After: Noor, buen vocabulario de síntomas en la Prueba 8, La salud. Repasa la concordancia de género con los nombres de las partes del cuerpo antes del examen final.
- `stat240-f26` `ann:reminder:asg-stat240-ps5`: Said it covers describing distributions and probability, and that late sets lose ten percent a day; it is on confidence intervals and the late policy is 20% per day.
  - Before: Problem set 5 closes on Tuesday, September 29 at 11:59 PM. It covers describing distributions and the first probability exercises, and question 4 needs a histogram you draw by hand. Late sets lose ten percent a day.
  - After: Problem set 5 closes on Tuesday, September 29 at 11:59 PM. It is about confidence intervals, so interpret each interval in context, state the confidence level, and check the conditions before you calculate. Late sets lose 20 percent of the points for each day.
- `stat240-f26` `ann:reminder:asg-stat240-ps7`: Said confidence intervals and one-sample tests for means; Problem set 7 is on proportions.
  - Before: A short reminder that problem set 7 is due Tuesday, October 20 at 11:59 PM. Most of it covers confidence intervals and one-sample tests for means; question 2 asks for a plain-language interpretation of coverage probability, which carries more marks than it looks.
  - After: A short reminder that problem set 7 is due Tuesday, October 20 at 11:59 PM. It covers proportions: for each question, identify the sample proportion, check the success-failure condition, and report the interval or test result clearly, with your work shown.
- `stat240-f26` `ann:reminder:quiz-stat240-q1`: Said ten questions timed at twenty minutes; Quiz 1 has four questions, 30 minutes per attempt and two attempts.
  - Before: Quiz 1 must be finished by Wednesday, September 2 at 11:59 PM. It is ten questions on data and variables and on describing distributions, drawn from the first two weeks of lecture. It is timed at twenty minutes once you open it.
  - After: Quiz 1 must be finished by Wednesday, September 2 at 11:59 PM. It has four questions on data, variables and describing distributions, drawn from the first two weeks of lecture. You get 30 minutes per attempt and two attempts, and the higher score counts.
- `stat240-f26` `asg-stat240-mid1:description`: The exam description listed topics that disagree with the calendar event for Midterm 1; aligned to the event.
  - Before: From data and variables through tests for means, Midterm 1 includes sampling distributions and confidence intervals. In person with no online submission; due Thursday, October 8 at 12:15 PM, starts at 11:00 AM in Pruitt Hall 223.
  - After: Midterm 1 covers data summaries, probability and random variables, and you may bring one sheet of notes. It is in person in Pruitt Hall 223 on Thursday, October 8, from 11:00 AM until 12:15 PM, with no online submission.
- `writ150-s25` `ann:move:asg-writ150-rr3`: Pointed to a summary section; the response has none (claim, support, strain).
  - Before: Reading response 3 moves for everyone: it was due Monday, February 17 at 9:00 AM and is now due Wednesday, February 19 at 9:00 AM. The extra two days are yours to use on the summary section, which is where the drafts I've read so far are thinnest.
  - After: Reading response 3 moves for everyone: it was due Monday, February 17 at 9:00 AM and is now due Wednesday, February 19 at 9:00 AM. The extra two days are yours to use on the list of support, which is where the drafts I've read so far are thinnest.
- `writ150-s25` `ann:reminder:asg-writ150-essay2`: Called Essay 2 the audience analysis; it is the peer-review revision.
  - Before: Essay 2 is due Tuesday, March 11 at 11:59 PM. That's the audience analysis, and the thing that separates a strong one from a competent one is naming who the piece is not for. The drafts I've read are clear about the intended reader and vague about everyone else.
  - After: Essay 2 is due Tuesday, March 11 at 11:59 PM. Bring the full draft you took to peer review, and show in the final version how you used your two classmates' margin notes and where you chose to disagree with them. Upload the final version as one file.
- `writ150-s25` `ann:reminder:asg-writ150-essay3`: Asked about a counterargument section; Essay 3 is the style study (one sentence, three revisions).
  - Before: Essay 3 comes in Tuesday, April 15 at 11:59 PM. If your counterargument section is still a single sentence saying the other side has a point, that's the part to work on tonight; a real objection gets a paragraph and a real answer.
  - After: Essay 3 comes in Tuesday, April 15 at 11:59 PM. The style study needs one of your sentences taken through three revisions, with a short annotation for each change saying what it buys and what it costs. If an annotation only says that it sounds better, that is the part to work on tonight.
- `writ150-s25` `ann:reminder:asg-writ150-essay4`: Called Essay 4 the synthesis essay; it is the reflection on the term's writing.
  - Before: Essay 4 is due Tuesday, April 29 at 11:59 PM. This is the synthesis essay, so the sources need to be talking to each other rather than lined up one after another. Two sources in genuine disagreement is a good place to start.
  - After: Essay 4 is due Tuesday, April 29 at 11:59 PM. This is the reflection on your writing this term: name two decisions you would repeat and one you would revise, and point to a specific draft for each. Vague praise for your own process is the usual weakness, so be concrete.
- `writ150-s25` `ann:reminder:asg-writ150-rr3`: Asked for one passage quoted in full; Reading response 3 asks for the central claim, its support and one strained point.
  - Before: Reading response 3 is due Wednesday, February 19 at 9:00 AM. The prompt asks for one passage quoted in full and your account of how it works, not a verdict on whether you liked it.
  - After: Reading response 3 is due Wednesday, February 19 at 9:00 AM. Identify the writer's central claim, list what supports it, and name one place where the support strains. Say what the support does, not whether you liked the reading.

## 7. Left as it is, on purpose

- **Descriptions with the old due date (29).** After a class-wide date move, the item description still names the date it was published with, and the announcement gives the new one. The validation against the briefs requires `facts.due` in the description and the briefs are frozen, so this is not changed here. Affected: the 8 discussion prompts, 15 assignment descriptions and 6 quiz descriptions of the moved items (for example `asg-geol150-lab8:description` says Friday, November 7 while the item is due Monday, November 10).
- **Authored texts.** None edited. The ENVS 310 Lab 5 and Lab 6 descriptions (authored) describe baseflow separation and flood frequency while their briefs name Reservoirs and Water law; the drafted Lab 5 feedback follows the authored text, so the pair is consistent.
- **Exam descriptions** say the exam is "due" at its end time (for example `asg-geol150-final:description`, `asg-math155-final:description`). That follows the item's `due_at` and is not wrong, only stiff; the three that read as a wrong exam time were rewritten.
- **Language courses (SPAN 101 and SPAN 102).** The frozen briefs set `lang: en` for student submissions, so these are English with a few Spanish phrases, while some feedback comments correct Spanish forms (`la mochila roja`, `juego al tenis`) that the English text does not show. Only the clear contradictions were fixed at the time. Resolved in section 10: those submission briefs are now `es` and the entries are redrafted.
- **Final exams on one morning.** ECON 204's final (Tuesday, December 15, 9:10 to 11:10 AM) overlaps the ENVS 310 project presentations (9:20 to 11:20 AM) on the same day. Both come from the records, not from the text; flagged for the owner in case it is not intended.
- **Seed totals.** `grade_records` (391) is below the proposal range of 480 to 580 in the manifest; this was already so before this review.

## 8. Checks after the changes

| Check | Result |
| --- | --- |
| Validation of every entry against its brief, run at drafting time (2026-11-30) | 0 failures in every kind (facts, language, word range, names, no sentence over 25 characters shared with another entry) |
| `node scripts/text-status.cjs` | 0 missing, 0 stale, 0 orphaned |
| `node scripts/generate-dataset.cjs` (no `--allow-missing-text`) | ran on a compute node; 3,816 records and 75 staged events as before; the briefs in `data/prompts` are byte-identical; only text fields differ from the previous seed |
| Default seed size | 2,903,602 bytes (limit 3,000,000) |
| Slice at 2026-03-23T08:00:00-06:00 | 1,924,127 bytes (limit 2,050,000; 2,521 records, 243 events) |
| `node --test tests/dataset.test.cjs` | 4 of 4 passed on a compute node |

## 9. Human read-through

The human read-through required by the proposal is **still pending**. `evidence/review-sample.md` is the sheet for it: the storyline records and 43 sampled entries, each with a checkbox. This LLM-assisted review does not close the proposal's quality review.

## 10. Realism fixes (2026-11-30): named classmates and Spanish homework

Reviewer: claude-sonnet-5-5 (one agent). Provenance of every changed entry is in `data/prompts/drafting/review-log.json` (`realism_fixes_1130` and 75 new `changes` rows, groups `named_classmates` and `spanish_homework`).

**1. Named classmates.** Four classmates had `display_name` null and showed as "Classmate". They now have fictional names in `data/people.json` (ppl-june June Ostrander, ppl-owen Owen Pellegrino, ppl-hannah Hannah Sorrell, ppl-quinn Quinn Navarro) and `ppl-june` has one in `scripts/minimal-fixture.cjs` (`npm run fixtures` regenerated `fixtures/minimal.json`). The briefs that changed are the ones whose author or reply target is one of them: 23 initial posts, 15 classmate or instructor replies and 4 of Noor's replies, 42 in total, in 11 courses. The 42 entries are redrafted: initial posts keep their facts and thread position, and every reply to one of them now addresses the person by first name. The course rosters in the briefs also list them (`classmates`).

**2. Spanish homework.** `scripts/generate-dataset.cjs` now sets `lang: "es"` on the `student_submission` briefs of SPAN 101 and SPAN 102 (33 briefs, 16 and 17); nothing else changed language, including forum posts. Each submission was redrafted in simple Spanish at the course level so that it shows the form its feedback comments on: for example `la mochila rojo` (Tarea 1), `está enfermera` (Tarea 2), `yo jugar al tenis` (Tarea 3), `despierto` without `me` (Tarea 7), `Duele la cabeza` (Tarea 8), `yo volver` (Tarea 9), `la medio ambiente` (SPAN 102 Tarea 5), `comiábamos` (SPAN 102 Tarea 1), `voluntario` and `voluntaria` switching (SPAN 102 Tarea 10). Where the feedback praises the work, the submission does what it praises. Both attempts of a two-attempt item show the same form, because the feedback was posted after the second attempt. SPAN 102 Tarea 10 is now about the food pantry in both attempts (attempt 2 used to be a community garden, which its feedback does not mention). The section 3 "After" text of `span101-s25` `asg-span101-hw8:submission:1` is superseded by the Spanish entry.

**3. Validation.** The name check of the validation no longer treats month names as person names; `June` is now a classmate name and also a month that appears in other courses' text.

| Check | Result |
| --- | --- |
| Entries replaced | 75 (74 `deepseek-v4.1-flash`, 1 `claude-sonnet-5-5`); bank now 2,030 deepseek, 644 claude-sonnet-5-5, 62 authored |
| Validation of every entry against its brief, run at drafting time (2026-11-30) | 0 failures in every kind |
| `node scripts/text-status.cjs` | 0 missing, 0 stale, 0 orphaned |
| `node scripts/generate-dataset.cjs` (no `--allow-missing-text`) | ran on a compute node; 3,816 records, 75 staged events, 3,136 steps, 0 development fallbacks; only 4 people, 22 submissions and 42 posts of the seed differ from before (75 timeline steps) |
| Default seed size | 2,904,442 bytes (limit 3,000,000) |
| Slice at 2026-03-23T08:00:00-06:00 | 1,924,910 bytes (limit 2,050,000; 2,521 records, 243 events) |
| `node --test tests/dataset.test.cjs` and `npm test` | 4 of 4 and 45 of 45 passed on a compute node under Node 18.20.8 |

## 11. Description fixes (2026-12-02)

After the GUI review (findings M8 and m15), 141 item descriptions were edited by hand. Only the description text changed; the briefs, the drafting model of each entry and every other field are as before. Every changed entry and the three rules are listed in `data/prompts/drafting/review-log.json` (`description_fixes_1202`).

- **Topic titles in the text (136).** A weekly topic quoted in the text is written in lower case, also when it follows the item name ("Prueba 6, El cine:" is now "Prueba 6, el cine:"): "Quiz 3 covers Climate basics" is now "Quiz 3 covers climate basics", and "Tarea 1 is about La clase" is now "Tarea 1 is about la clase". In Spanish text, "se dedica a El agua" is now "se dedica al agua" and "trabajamos El trabajo" is now "trabajamos el tema del trabajo". Item titles that contain the topic ("Lab 1: Minerals"), proper nouns ("Le Chatelier", "the Little Ice Age", "the Columbian exchange") and event names ("the Midterm 1 review session") keep their capitals.
- **"Quarter" at a semester school (3).** `asg-biol220-final`, `asg-envs120-final` and `evt-hist205-final` now say the exam covers the full or whole semester.
- **Stale state (2).** `asg-econ204-ps1` no longer opens with "Problem set 1 is open.", and `asg-span102-hw1` says "Tarea 1 is due Thursday, September 4 at 11:59 PM" instead of "is open now and closes …". The page already shows each item's state and dates.

| Check | Result |
| --- | --- |
| Validation of every entry against its brief, run on 2026-12-02 after the edits | 0 failures in every kind; two first edits of `quiz-span102-q3` and `quiz-span102-q8` went over their 25-word limit and were shortened |
| `node scripts/text-status.cjs` | 0 missing, 0 stale, 0 orphaned |
| `node scripts/generate-dataset.cjs` (no `--allow-missing-text`) | ran on a compute node; 3,816 records and 75 staged events as before; only `items[].description` differs in the default seed (140 items) and `payload.description` of one staged event (`evt-13072`, which publishes SPAN 202 Prueba 12); sizes are unchanged |
| Default seed size | 2,904,450 bytes (limit 3,000,000); 106,827 words |
