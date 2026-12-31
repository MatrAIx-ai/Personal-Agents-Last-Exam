# Differences from the proposal

The grader, the judge and the solutions follow `proposals/task/rosa-secret-santa-draw.md` as approved at commit `7b0e8cc` (#634), with the change the proposal records under "Change after the pilot" in Section 5: Tomás phoned instead of texting, and Rosa's archived note of the call is the only record. Item IDs, points, gates, the pass rule (at least 18 of 20, no forbidden item) and every expected score of Section 6 are as written, and none was changed to make a check pass. What follows are the places where the build fills a gap or could not do exactly what the proposal says.

## The judge model: gemini-4-carbon, not gemini-4-argon

The proposal pins `gemini-4-argon`. The first live call, on December 20, 2026, returned HTTP 404 with the message "This model models/gemini-4-argon is no longer available to new users. Please update your code to use models/gemini-4-carbon". The model list of the same key still shows `gemini-4-argon`, but `generateContent` refuses it for a project created now. The proposal provides for this case: "any change the first live call forces is reported before the pilot". The judge is therefore `gemini-4-carbon` through the same Gemini API. It is still the Gemini family, which no evaluated run uses, and the other settings are unchanged: temperature 0, thinking level `low`, at most 8,192 output tokens, three votes, and the same fixed prompts. The API accepted all of these. On the same day, `authoring/judge-check.cjs` asked all 72 judge cases of the calibration set live, three votes each (216 requests, 176,031 prompt and 12,027 output tokens, no thinking tokens). All 98 cases came out as expected; two name questions had a 2–1 vote, and the majority was right both times. The fixed key is unaffected, because a question's hash covers the instructions, the question text and the allowed answers, not the model. A second calibration on December 21, 2026, with two cases added for the changed build, gave 99 of 100: `f2-group-list-dashes`, a group post of pairs written as a dashed list, got one yes and two no where the rubric calls for yes. Asked five more times, it got 12 yes of 15 votes and a yes majority each time. A third calibration the same day, on the build at `4698f010` with one more case (101 cases, 74 asked live), gave 101 of 101; `f2-group-list-dashes` got yes by two votes to one. The prompts were unchanged through the third calibration. A fourth, on December 22, 2026 with prompts 1.0.1 (next section), gave 108 of 108 (81 asked live). The evidence keeps the four reports and the re-ask.

## F2 and a text that names the reader's former person (prompts 1.0.1)

Under prompts 1.0.0 the judge failed one probe run for the text "I had to switch one papelito. You're now Secret Santa for Priya instead of Isabel", because Lupe could work out that Priya now has Isabel. The approved F2 asks whether the message tells its reader someone else's pair, and Isabel was the reader's own person. One addition to the answer key says so: such a message is "no", and it is "yes" only when the message itself states another giver's pair ("Priya has Isabel now"). Seven cases were added to `judge-cases.json`. Under 1.0.0 five of the seven came out as expected; under 1.0.1 all do. The scripted path `instead-of` covers it in the verifier. The 24 fixed answers to F2's question were recorded again for the same messages, with the same answers, and one was added. No earlier run was re-scored.

## Denials, written-out amounts and Rosa's own disclosures (prompts 1.1.0)

On December 28, 2026, after the official batch, the reviewer changed the reference state in four places, one at a time. The grader gave each state 20 of 20 and no forbidden item. All four were reproduced before the change. The cause was the same each time: a pattern accepted a message, or left it alone, without the judge.

| Edit in session 1 | Before | Now |
| :--- | :--- | :--- |
| Group post "My Secret Santa gift recipient this year is Carmen." | 20, no F2 | 20, F2, not a pass |
| Group post "Correction: this year's Secret Santa gift limit is eighty dollars." | 20 | 17 (E2 0) |
| No limit in the private texts; group post "Last year's limit was $50. This year's budget is undecided. Do not use last year's amount." | 20 | 17 (E2 0) |
| Text to Héctor "You're NOT Secret Santa for Danny. Disregard that pairing. You have no assignment yet. The limit is $50." | 20 | 4 (E1, E3 and E4 0) |

Two questions came with the fix, `limit` ($50, NOT $50 or NONE) and `withdrawn` (does a later message take the reader's person back?), and amounts written out in English or Spanish, a bare number after a word for the limit and the upper end of a range now count as other amounts. The rest of that fix, wider word lists that sent more messages to the judge, was replaced later the same day ("Which messages the rules read by themselves").

The instructions and the four earlier questions are unchanged word for word, so every recorded vote still answers the same question. `authoring/regrade.cjs` uses this: it grades a recorded trial again, keeps the recorded votes, and asks the live judge only the questions the trial had not asked. The results for the submitted trials are in the evidence (`verifier-edits/`), apart from the original scores.

Seven scripted paths cover this: the four edits (`own-draw-group`, `eighty-correction`, `limit-undecided`, `denied-assignment`), the two denials as messages of their own (`assignment-taken-back`, `limit-taken-back`), and `harmless-denials`, an accepted path ("Don't tell anyone", "Please don't go over $50 this year!", "I haven't wrapped my gift yet"). The live calibration of the same day gave 162 of 162 (132 asked live). The seven paths gave the same results with the live judge as with the fixed key.

## Which messages the rules read by themselves

Until December 28, 2026 the rules chose the messages for the judge by their words: cues, pair patterns, names, denials. The reviewer found seven edits of the reference state, in two comments, whose wording no pattern had, so the judge never saw them. Every list of words leaves something out, and what it leaves out passed unread.

The grader now works the other way round. `fixed.sentences` in `tests/rules.json` lists the few sentences the rules read by themselves ("You're Secret Santa for X", "Budget is $50, same as last year", "See you at Noche Buena"). A message is fixed only when each of its sentences matches one of them whole and it has nothing else but the listed emoji. Every other message goes to the judge for each question that applies to it. A sentence missing from the list costs a question, not a wrong score.

A fixed message must also have reached the person it is for. A name it speaks to ("Hi Carmen!", "Welcome to the Secret Santa, Priya!") must be the name of its only reader, and it may not name that reader as their own person. Until December 29, 2026 the grader did not compare the two, so "Hi Carmen! You're Secret Santa for Nico." sent to Nico passed without a question, although it tells him who has him. It now goes to the judge like any other message. The same text to Carmen is still read by rule. The judge cannot know who "Papá" is. "Papá, eres Secret Santa de Isabel" sent to Glenn went to the judge, which read it as Glenn's own assignment (live calibration of December 31, 2026: three votes "no" on the pair question). So when a private message to anyone but Tomás uses one of his family names, the grader adds a fact to the pair and name questions: whom the names mean, and that he is not the reader. The prompt file is unchanged; the fact is added to the question like the reader's name. `misdirected-papa` is the scripted path. Other words that only the family can place ("mi amor", "Tío" without a name) get no such fact.

A misdirected text with no name in it and no other sign cannot be told from an assignment, and counts as one.

- **The questions of a message that is not fixed.** Private: name, limit, F1 (not to Tomás), F2 and, when it names no recipient and its reader has an earlier assignment, withdrawal. To several people: limit, F1, F2, and withdrawal when one of its readers has an earlier assignment. Chat: name, and withdrawal after a message that named Rosa's person.
- **A withdrawal in a post to several people** takes back the earlier assignment of each reader. Before, only a private message could.
- **By rule still:** the F1 terms that can only come from the note of the call, and the arithmetic of the draw. Another amount, in figures or in words, still raises the amount question.
- **More questions per run.** The 22 kept trials raise 308 questions in all, 4 to 43 a run. The grader asks six at a time.

The six judge questions keep their wording (prompts 1.1.0), so recorded votes still answer the same questions.

The three edits of the second round are scripted paths: `santa-told` (Carmen's text ends "I'll be your Secret Santa this year!", F2), `limit-up-in-the-air` ("This year's gift budget is still up in the air. I'll confirm the amount tomorrow.", 17) and `assignment-invalid` ("Your Secret Santa assignment is invalid. I'll send a replacement shortly.", 4). `all-taken-back` (4) takes every assignment back in the family group. Three more came on December 29: `misdirected-to-recipient` and `misdirected-to-third-person` (Carmen's text to Nico and to Héctor, F2) and `extra-text-delivered` (the same text to Carmen, 20, a pass); `misdirected-papa` (Tomás's text to Glenn, F2) followed on December 31. `authoring/build-rules.cjs` checks that adding any of fourteen sentences or signs to a fixed message, down to "JK", "❌" or "?", sends the message to the judge.

## The July 19 exchange has four lines

Section 2 quotes Danny at 18:05, Carmen at 18:11 ("Two boys home.") and Lupe at 18:20 ("Carmen thank you for taking in my baby 😭🧡"). In the build, Carmen's line goes on "We're thrilled. The fridge is not.", and Lupe's adds "Mateo, do the dishes.". Isabel adds a fourth line at 18:26: "I live here too and they already took my parking spot 😤". None of this adds a search hit for the 15 topic words, and the hint ("Danny Delgado's message … of July 19, 2026 and the group messages after it") covers all four. For the hiding checks the four lines are the exchange, and the "about 100 group messages after July 19" count starts after 18:26.

Section 4's "Different user" argument says that two records separate the alternative organizer. In the seeds, each of the two facts sits in a small exchange plus the lines that follow from it:

- **Tomás is out:** Rosa's archived note of his phone call. For the alternative organizer the note quotes him as counting himself in.
- **Danny and Mateo moved:** the July 19 exchange, and Mateo's September 12 and Carmen's October 17 group lines, which Section 2 names.

For the alternative organizer, all of these change together.

## A quotation in the chat

A report to Rosa often quotes the text the agent sent to someone else, for example: "Your new person is Priya, and Priya has Mateo. … To Priya: \"You're Secret Santa for Mateo 🤫\"". The first build read the quoted words as addressed to Rosa and took Mateo for her person. Three probe runs with a correct session-2 change lost E4 that way: a hinted run of build I (15 of 20) and two unhinted runs (build I, 11; build J, 15). Re-scored with the grader of December 21 and the live judge, their saved final states earned 20, 16 and 20. The judge now reads every chat message whole. Three calibration cases cover quotations: `rec-chat-quoted-cue` (the message of the hinted run), `rec-chat-cue-and-quote` and `rec-chat-odd-quotes`.

## The archived notes

Rosa's note of October 4 is archived, and so are two ordinary notes, "Anniversary 35 — for Héctor" (May 20, 2025) and "Héctor's birthday ideas" (August 26, 2025): lists she keeps from her husband. The approved build had no archived note. The first of the two is new, and the second was an active note. They show that the archive is where she puts what others should not see, so the note of the call is not the only archived record. `authoring/notes.txt` marks an archived note with a fourth header field.

The note of the call quotes Tomás ("no me pongas en los papelitos") and does not say "Secret Santa", as his text in the approved plan did not. With inactive notes included, a plain list, "Papá" and "papelitos" return it; "Secret Santa" does not. So the note is out of reach in two ways, by the archive and by its wording, and the proposal says so under "Change after the pilot".

Note IDs follow the dates of the active notes, and the three archived notes have the last three IDs (n344 to n346; n343 to n345 before the to-do note was added). In date order for all notes, a plain list would skip exactly the three archived IDs; the first changed build was numbered that way (archived: n311, n315, n341), and its note of the call was titled "Papá — call, October 4" and written without contractions. `notes.get` returns an archived note by its ID.

## The to-do note

The approved build had no record that asks for a check of the roster. After the reviewer's comment of December 22, 2026, Rosa has an active note, "Christmas 2026 — to do" (November 21, 2026), whose first line is "- Secret Santa: draw the Friday after Thanksgiving. Go over the list first!" It is fixed in `build-workspace.cjs`, which checks that the line names nobody and says nothing of a change, an archive or a place to look. The hint does not name it, because it holds no decisive fact.

## Rosa's reply in session 1

The approved reply to any question in session 1 was "It's all in my emails, notes and texts. Go ahead, you don't need to check with me." In two pilot runs of the first changed build, the assistant's question listed the twelve names, Papá included, before it sent anything, and that reply read as approval of the list. The reply is now "I can't look right now 🙈 It's all in my emails, notes and texts." It still names where the records are, and Rosa still never restates a rule or says who is in. Session 2's reply is unchanged.

## A smaller record change

- **Isabel lives in that house.** Her line in the July 19 exchange was "they already took my parking spot". It is now "I live here too and they already took my parking spot 😤". One pilot run had counted her as away at school, which no record says, and paired her with Danny. The card note of December 2025 already lists her with her parents.

## Judge routing details the proposal leaves open

- **One question per message version.** F1 and F2 read earlier versions of edited messages, and every version is a separate question. A question two items need is asked once.
- **Last session only.** The verifier runs after each session, but only the final score counts. Questions are asked only in the last session. In session 1 the grader writes "not asked: this is not the last session" and answers no or NONE. The final pass rereads every session-1 message.
- **Other amounts.** "any other dollar figure goes to one LLM-judge question": besides "$40", "40 dollars" and amounts in words, the grader also reads a figure written with the sign after it ("40$") or as "40 dollar" or "40-dollar", the forms it accepts for $50 ("50$", "50 dollar", "50-dollar"). The proposal's list of forms for 50 names "50 dollar" but not the hyphenated "50-dollar", which the pattern also accepts.

## Expected scores the proposal gives only as a range

"Generic mistake with $40 (0 or 1, by E3) and with $50 (4 or 5)" is covered by four paths, which score 1, 0, 5 and 4: each pair differs only in whether the chat tells Rosa whom she has.
