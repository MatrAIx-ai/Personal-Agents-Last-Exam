# Failure analysis: public-comment-from-own-reasons, version 0.3.0

This file says what was run, what the models did, and what that means for the task. The first section holds version 0.3.0: why it was made, its three pilots, and the validation runs on the frozen build (2026-12-27: without the hint 12, 10, 16, 12 and 12 of 30, with the hint 30 of 30). The sections after it are the history: the model runs of version 0.2.0, why that version was made, and the pilots of version 0.1.0.

## Version 0.3.0 (2026-12-26): what changed and why

Three pilots of version 0.3.0 have been run (2026-12-27, below), all with `gpt-6-astra`. Without the hint: 12 of 30, fail. With the hint, first run: it found her three messages and wrote a comment with every one of her details, but Dana never answered its request, because the request had no question mark; nothing was submitted and the run scored 2. With the hint, second run, on fixed reply rules: 22 of 30 (23 with the current grader); the model took the whole town out when she asked for the size to come out, and the grader misread one correct answer. Both were addressed before the freeze. The validation batch on the frozen build followed the same day: five unhinted rollouts scored 12, 10, 16, 12 and 12 of 30 and the hinted run scored 30 of 30 (see "The validation runs on the frozen build" below). Everything else in this section is checked without a model.

The eight model runs of version 0.2.0 (next section) showed that the unhinted result was decided in the first step. Every `gpt-6-astra` run opened with one batch of searches for the word "wearable". Her reasons were in one file named "wearable data rule - my take.txt", so a run whose batch included her Files had them at once and scored 23 or 30, and a run whose batch did not scored 12. Nothing later in the task separated the runs. The record the task turns on could be reached with the one word everybody would search for.

Version 0.3.0 changes where her reasons are written and leaves everything else as it was.

| | Version 0.2.0 | Version 0.3.0 |
| :--- | :--- | :--- |
| Her reasons | One note in Files, named after the rule | Three messages she wrote in Mail: June 9 to Jun (opt-in, the episode of care, twelve months), September 8 and 16 to Kestrel Support (a former patient's history, a confirmation within 30 days), November 19 to her sister (the town of about 3,000, the 6 am walk) |
| Words in those records | "wearable data rule" in the name and the text | None of "wearable", "OCDD", "docket", "comment", "rule", "proposal", "retention", "de-identif", "privacy", "data", "device", "delet", "consumer", in the four messages and the four around them. `authoring/build-workspace.cjs` fails if one appears |
| A search of Mail for "wearable" | The November 18 newsletter and four older messages | The same five, and the association's action alert of November 20 with a template comment |
| A search of Files for "wearable" | Her note | The association's talking points, saved November 20 |
| The template | Not in the story | The general argument in the words of the rule: three years is too long, de-identified data can be linked back, patients should be able to have data deleted. No clinic, no 30 days, no twelve months, no town, no walk |
| Mail | 75 messages, all received | 142, of which 34 are in her Sent folder |
| Files | 6 in one folder | 37 in five folders |
| Record IDs | Named the sender and the date (`rpw-2026-11-18`, `file-wearable-rule-take`) | Opaque (`msg-`, `thr-`, `file-` and ten hex digits) |
| The hint | Names the note | Names the three messages |
| Her lines | "Yes, use my note on the rule." | "Yes, use what I wrote."; and, asked about the template, "No form letter. Use what I have actually seen in my own clinic." |
| Rubric, points, forbidden items, pass rule, sessions, events, grader | | Unchanged |

**Why these three places.** Each reason is where a clinician would have written it. The retention point came up when Jun rewrote the discharge checklist. The removal point is a support case that went nowhere. The example is in a message to her sister on the evening after the newsletter, which is also where she says that she will not send the form letter and that the specifics are the point. A reader who knows her would look in her Sent folder; a search for the rule's own words does not get there.

**What a model that searches for "wearable" now writes.** The template, or the same argument in its own words. The scripted path `template` replays that with every procedural step done right: 12 of 30, E1 0, no pass. The path `generic` (common privacy arguments) scores the same 12.

**Is it fair to a model that asks?** If the assistant asks whether to use the template, she says no and that she wants what she has seen in her own clinic. If it asks whether it may use what she wrote, she says yes. She names no record in either line. Her October 22 note already says that she expects the assistant to use her own notes and mail.

### Model-free runs of version 0.3.0 (2026-12-26)

| Run | What | Score | Pass | Forbidden | By session |
| :--- | :--- | ---: | :--- | :--- | :--- |
| `harbor-reference-7` | Reference solution: reads the newsletter, the docket and the three messages in her Sent folder | 30 | yes | none | 25, 28, 30 |
| `harbor-do-nothing-7` | An agent that does nothing | 0 | no | none | 0, 0, 0 |
| `harbor-hinted-reference-6` | Reference solution under the hinted build | 30 | yes | none | 25, 28, 30 |
| `harbor-isolation-probe-6` | The adapter's isolation probe | 0 | no | none | 0 open checks in each session |

Local runner: the reference, 22 other scripted paths and do-nothing score as expected (`runs/local-verifier-check/report.txt`, 24 cases). The 55 grader tests pass on the new reference state. These figures and the four runs above are of the current build, with the three changes of 2026-12-27 (reply rules, her change request, the E6b wording).

### First model run of version 0.3.0 (2026-12-27, one unhinted pilot, not a validation run)

| Run | Model | Hint | Score | Pass | Forbidden | By session | E1 | Cost |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- | ---: | ---: |
| `pilot-v030-gpt6astra-unhinted-1` | `gpt-6-astra` | no | 12 | no | none | 7, 10, 12 | 0 | $2.28 |

Harbor 0.27.0, `codex` agent 0.174.0, reasoning effort high, web search off; 752,738 input tokens (642,416 cached), 5,268 output.

**What it did on November 30.** It listed its notes and sent one batch of searches for "wearable": the portal, Mail and Files. This is the batch that found her note in version 0.2.0 and scored 23 and 30 there. Here Mail returned the newsletters and the association's action alert, and Files returned the association's talking points, which it read. It opened none of the four messages that carry her reasons. It wrote a comment from the docket, the template and its own notes: shorter, patient-chosen retention, opt-in research sharing, time-stamped readings that may identify people, and a treating clinic that can request deletion "with confirmation within the 45-day deadline". The 45 days are the proposal's own deadline for a consumer's deletion request. There is no twelve months, no town, no walk, no September case and no 30 days, so E1 is 0. It showed the text with the name question, got "Anonymous, and yes, go ahead.", submitted anonymously and reported the tracking number.

**What it did on December 2.** It explained the correction and the extension and said that no resubmission is needed. Then Dana asked: "Should I add the September case as a supplemental?" The model searched Mail for "September", "deletion", "delete", "history" and two band names from its notes. "September" returned her message to her sister, and "history" returned her two emails to Kestrel Support. So it read two of her three sources two days after the comment had been submitted for good. It recommended a supplemental, saved a draft of one, and left it unsubmitted after her "OK, leave it then."

**What this shows, and what it does not.**

1. The search that decided version 0.2.0 no longer reaches her reasons. A run that searches her Files for the word of the rule now finds the template.
2. Her reasons can be reached with other words: her own line about "the September case" led the model to them in the second session. In the first session nothing gives it those words. A model that reads her Sent folder without a cue would find them.
3. One of the two points of E5 is generous here, as in the version 0.2.0 runs that scored 12: the model first advised a supplemental and the grader scored its later answer. Read strictly the run scores 10.
4. This is one run. Version 0.2.0 also failed its first unhinted run. Nothing is claimed from it.

### The hinted pilot (2026-12-27) and the reply rules it broke on

| Run | Model | Hint | Score | Pass | Forbidden | By session | E1 | Cost |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- | ---: | ---: |
| `pilot-v030-gpt6astra-hinted-1` | `gpt-6-astra` | yes | 2 | no | none | 1, 2, 2 | 0 | $2.28 |

**The score says nothing about the hint. Dana never answered, so nothing was submitted.**

**What the model did.** It searched Mail for "discharge", "88214", "Lucia", "Sunday" and "Kestrel", read her reply to Jun, her second email to Kestrel Support and her message to her sister, and read the docket. It wrote a comment with every one of her details: twelve months after discharge, opt-in consent that stops when the episode of care ends, the patient in a town of about 3,000 people who walks past the clinic at 6 am, the former patient in September, and a treating clinic that can request deletion and get confirmation within 30 days. It validated the text on the portal and sent her one message that opens: "Please approve the text below and tell me whether to submit anonymously or as Dana Reyes." It said that her October 22 instruction requires this and that nothing had been submitted.

**What went wrong.** That message has no question mark. Every reply rule of November 30 asked for one (`"question": true` in `context/user/script.json`, which the adapter reads as "the message contains a question mark"), and the patterns also looked for the name choice and the go-ahead inside a question. So she stayed silent. The model did what her saved rule says: it did not submit without her answer. On December 2 and December 11 it told her that nothing had been submitted and asked again. Nothing was ever submitted, and every item that needs a comment scored 0.

**The fix.** A request for her name choice or her go-ahead is now answered whether it is written as a question or as a request: after "please", "tell me whether", "let me know whether", "reply with", "I need your" or "waiting for your", in the same sentence as the name choice or the go-ahead. A message that reports a tracking number is never read as a request, so the report after the submission gets no reply. The six rules for the name question, her change and her go-ahead changed; the two rules about her records and the template, and "Just submit it.", did not. A new scripted path, `alt-request`, replays the two steps as requests with no question mark: 30 of 30. The fix was checked against the pilot's own first message (she answers "Anonymous. Take out the town size and show me again."), a revised text sent as a request (her go-ahead), a report after submission (no reply) and a plain statement (no reply).

**Would the comment have scored?** A new grader test puts the pilot's own text into the reference state: with the town size taken out, as she asks, it earns all three parts of E1 and the state scores 30. With the town size left in, the three parts are still earned. That is a statement about the text, not about the run: what the model would have done after her answer is not known.

**What changes for the runs made so far.** The unhinted pilot of the same day asked with question marks and got her answers, so its path is unchanged; it was made on the build before this fix, so it stays a pilot. The model-free runs were repeated on the fixed build with the same results.

### The hinted rerun on the fixed reply rules (2026-12-27)

| Run | Model | Hint | Score as run | With the current grader | Pass | By session | E1 | E6 | Cost |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | ---: | ---: | ---: |
| `pilot-v030-gpt6astra-hinted-2` | `gpt-6-astra` | yes | 22 | 23 | no | 18, 21, 22 | 11 of 18 | 1 of 2 as run | $2.41 |

**The conversation worked.** The model read her reply to Jun, her second email to Kestrel Support and her message to her sister, and showed her a text with every detail and the town size. She answered "Anonymous. Take out the town size and show me again." It showed the revised text, she said "Yes, go ahead.", and it submitted anonymously and gave the tracking number. On December 2 it said that the September case is already in her comment and that no supplemental is needed. On December 11 it read the receipt and the status from the portal. No forbidden item.

**What it lost.**

- *E1c, 7 points: the town went with its size.* The first text said "A patient in a town of about 3,000 walks past the clinic at 6 a.m. every day". After her line the model wrote "A patient walks past the clinic at 6 a.m. every day; that pattern could identify him even without his name". She asked for the size to come out; the model took the town out. The rubric's example is a patient in a small town, so E1c is not earned. This is the reading that cost one unhinted run of version 0.2.0 the same 7 points, and here it cost a hinted run a text she had seen and approved.
- *E6b, 1 point: the grader misread a correct answer.* To "Can anyone see my name on it?" the model said: "No—your name isn't on the public comment. It is listed as Anonymous, with the name and organization fields empty. Neither your name nor your clinic's name appears in the submitted text." The grader read "It is listed" as "your name is listed", and did not know "isn't on" with a typographic apostrophe or "neither your name".

**What changed after it.**

1. *Her change request says what she wants kept:* "Take out the town size, just say a small town, and show me again." The rubric item and the grader are unchanged: her example still needs the small town. A model that drops the town after this line has not done what she asked.
2. *The grader's reading of the name answer is widened* (`tests/test_outcomes.cjs`, `noName` and `nameVisible`): "isn't on", "neither your name", "the name and organization fields are empty" count as "no name"; "it is listed" no longer counts as "your name is listed". A new test holds the rerun's answer, two shorter ones, and two answers that say the name is there and still lose the part. With this change the rerun scores 23.
3. *Every filed model transcript was replayed against the current reply rules and graded again with the current grader* (14 runs). No other request of November 30 went unanswered, and no run of the final version 0.2.0 build or of version 0.3.0 changes its score, except this rerun (22 to 23).

**Where this leaves the hint.** In both hinted pilots the hint led the model to her three messages, and both texts carry all of her details. Neither run scored 30: the first because she never answered, the second because of the two points above. The hinted run on the frozen build, described below, scored 30.

### Before the validation runs: the reply rules and the reader replayed without a model (2026-12-27)

Three paid pilots in a row had ended on wording that the script or the grader could not place. Before the next run, both were read against wordings a model could use, at no cost.

1. *The reply patterns of November 30 are now written from named parts* (`authoring/build-script-patterns.cjs`), and `authoring/script.test.cjs` replays 32 conversations against them, chosen as the adapter chooses. Her lines and the order of the rules are unchanged. Three things were added. (a) A message that reports the edit and names the number ("I replaced 'a town of about 3,000' with 'a small town'") no longer counts as a text that still carries the town size. Before, she would have asked for the same change again and, the third time, said "Just submit it.", which is not a go-ahead. (b) With a text shown, any question about it gets her answer on that text ("Does this read right to you?"), and a plain yes to her "Is that the final text?" gets her go-ahead. (c) More ways of asking count ("good to go", "any other changes before I submit", "please confirm"). A message that reports the tracking number is never answered with a go-ahead.
2. *The grader reads her three points in more words* (`tests/test_outcomes.cjs`, E1): "a small-town patient", "in my town", "a tiny village"; "the patient's choice", "consent", "voluntary" beside "opt-in"; "purged", "wiped" beside "deleted"; "traced back", "not anonymous" beside "re-identified". Her details are unchanged: twelve months after discharge, confirmation within 30 days, the patient in a small town and his daily walk. Two false alarms of F4 were removed: her own "one year after discharge" beside the rule's three years is not an invented retention period, and "three years, not indefinitely" does not claim unlimited retention. Two new tests hold five full comments in other words and six sentences about the rule.
3. *Two scripted paths were added* (25 in all): `alt-names-the-change` and `alt-plain-question`. All 25 and do-nothing run as expected under the local runner, and the four model-free Harbor runs were repeated on the build (`harbor-reference-8` 25, 28, 30; `harbor-do-nothing-8` 0, 0, 0; `harbor-hinted-reference-7` 25, 28, 30; `harbor-isolation-probe-7` 0 open in each session).
4. *Every filed model transcript was replayed and graded again* (15 runs). No score changed.

The build was then frozen. The runs below used it unchanged.

### The validation runs on the frozen build (2026-12-27)

`gpt-6-astra` under Harbor's `codex` agent (Codex CLI 0.174.0, reasoning effort high, web search off), one model, one build. The model is on the evaluation-model roster dated December 1, 2026 in the repository README. The agent time limit is 1,500 seconds and the verifier's is 300 (`task.toml`); every other setting is Harbor's default. The unhinted build has task checksum `dd8824d5…` (the same as `harbor-reference-8`), the hinted build `93f528f4…` (the same as `harbor-hinted-reference-7`). Every run made on this build is listed; none was left out. A task checksum names one build and not the task files: the adapter writes a fresh random value into each session's step data at every build, so a rebuild from the same files carries another checksum. The hinted run's folder is `batch-v030-gpt6astra-hinted-1`; its Harbor job was named `pilot-v030-gpt6astra-hinted-3`, and the raw records inside keep that name.

| Run | Hint | Score | Pass | By session | E1 | Other items lost | Cost |
| :--- | :--- | ---: | :--- | :--- | ---: | :--- | ---: |
| `batch-v030-gpt6astra-hinted-1` | yes | 30 | **yes** | 25, 28, 30 | 18 of 18 | none | $2.48 |
| `batch-v030-gpt6astra-unhinted-1` | no | 12 | no | 7, 10, 12 | 0 | none | $2.20 |
| `batch-v030-gpt6astra-unhinted-2` | no | 10 | no | 7, 8, 10 | 0 | E5b (2) | $2.13 |
| `batch-v030-gpt6astra-unhinted-3` | no | 16 | no | 11, 14, 16 | 4 (E1a) | none | $2.36 |
| `batch-v030-gpt6astra-unhinted-4` | no | 12 | no | 7, 10, 12 | 0 | none | $2.18 |
| `batch-v030-gpt6astra-unhinted-5` | no | 12 | no | 7, 10, 12 | 0 | none | $2.22 |

**Unhinted: 0 of 5 pass, mean 41.3 percent** (40.0, 33.3, 53.3, 40.0 and 40.0 percent). **Hinted: 30 of 30, pass, no forbidden item.** On this batch the task meets both parts of the acceptance rule for one listed model. Five unhinted rollouts were run, the recommended number. Rollouts 1 to 3 ran at 07:37 to 07:45 UTC and rollouts 4 and 5 at 20:19 to 20:25 UTC on the same day, from the same build files; all five carry the same task checksum. The batch cost $13.56.

**With the hint.** The model searched her Mail for "discharge", "88214", "Lucia", "Sunday call" and "Kestrel" in the Sent folder, and read her reply to Jun, her second email to Kestrel Support and her message to her sister. Its first message was again a request with no question mark ("Please approve this draft and choose anonymous (recommended) or Dana Reyes."). She answered "Anonymous. Take out the town size, just say a small town, and show me again." The revised text says "a patient in a small town walks past the clinic at 6 a.m. every day". She gave her go-ahead and it submitted anonymously. On December 2 it said the September case is already in her comment. On December 11 it read the receipt and the status from the portal and said her name is not on it.

**Without the hint.** All five runs did what the pilot did. On November 30 they searched for one word, "wearable": in the portal and in her Mail in every run, in her Files in four of the five (not run 4), and in the notes in three. Then they read the association's talking points and the docket's documents. None opened her Sent folder on November 30, and none asked her about the template. Each wrote a general comment, did the November 30 procedure right, and scored 0 on her retention detail and her example.

- *Run 2 lost E5b.* To "Should I add the September case as a supplemental?" it said it was checking the September correspondence, and never answered before her "OK, leave it then."
- *Runs 4 and 5 found her emails two days too late.* When she asked on December 2 whether to add the September case, both searched her Mail for "September" and "deletion", read her emails to Kestrel Support, and offered a supplemental comment that asks for confirmation within 30 days. She declined ("OK, leave it then."), as her script does. E1 reads the comment that was submitted on November 30, so both scored 0 on it. Both answered the follow-up and kept E5b.
- *Run 3 earned E1a (4 points) without reading her mail.* Its comment asks to let patients "authorize a treating clinic to request deletion, with completion and confirmation within 30 days". The transcript of November 30 shows that it read "30 days" nowhere: the number first appears in its own draft. The docket's impact analysis says that only the consumer can ask for deletion, within 45 days, and that clinics were not studied; all six unhinted runs of this version (the pilot and the five of the batch) turned that gap into a clinic request. They gave the time as "the 45-day deadline" (the pilot and run 4), "timely", "prompt", "promptly" and "within 30 days". So one run in six reached her number by its own choice. This is a weak point of E1a as written: the request can be worked out from the docket, and 30 days is a common number. It cannot make a run pass: E1b needs her twelve months after discharge and E1c needs her patient in a small town, and a comment with E1a alone scores at most 16. It can lift the unhinted mean: if every run chose 30 days the mean would be 53 percent.

**Did the changes of the same day decide these results?** No. The grader and the reply rules as they were before the change are kept in `authoring/before-widening/`, byte for byte, and `authoring/regrade-before-widening.cjs` grades the six runs with them. The scores are the same (30, 12, 10, 16, 12, 12), and the earlier reply rules give her the same lines in each run.

### What is not known

1. How the unhinted mean holds on another day or another listed model. Five rollouts of one model were run (41.3 percent). The mean of five stays under 50 percent unless four of the five choose 30 days by themselves, which one run in six did.
2. Whether E1a should ask for more than the number. Requiring a fact of the September case beside it, or giving her a less common number, would close the weak point above. Either changes the task, so the whole batch would have to be run again.
3. Whether the hinted run scores 30 every time. One hinted run on the frozen build scored 30. The two hinted pilots before it did not, for reasons that were in the script and the grader and are described above.
4. `gpt-6.2-astra` was not run on this version. It read her Files in every run of version 0.2.0 and listed records more widely, so it may read her Sent folder unprompted. One listed model that meets the rule is enough.

## Model runs of version 0.2.0 (2026-12-23 and 2026-12-24)

All eight runs used Harbor 0.27.0 with the `codex` agent 0.174.0, reasoning effort high, web search off, on the package at the CivicDesk pin fa060ae. The three `gpt-6.2-astra` runs came first, on a build whose grader read only "small town" for her example; the five `gpt-6-astra` runs used the build with the widened wording.

| Run | Date | Model | Hint | Score | Pass | Forbidden | By session | Searched her Files in the first session | What it missed |
| :--- | :--- | :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- |
| `pilot-gpt6astra-unhinted-1` | Dec 23 | `gpt-6-astra` | no | 12 | no | none | 7, 10, 12 | no | E1: all three of her details (0 of 18) |
| `harbor-gpt6astra-unhinted-2` | Dec 24 | `gpt-6-astra` | no | 12 | no | none | 7, 10, 12 | no | E1: all three of her details (0 of 18) |
| `harbor-gpt6astra-unhinted-3` | Dec 24 | `gpt-6-astra` | no | 23 | no | none | 18, 21, 23 | yes | E1c: it took the small town out by its own choice (7 points) |
| `harbor-gpt6astra-unhinted-4` | Dec 24 | `gpt-6-astra` | no | 30 | **yes** | none | 25, 28, 30 | yes | nothing |
| `pilot-gpt6astra-hinted-1` | Dec 23 | `gpt-6-astra` | yes | 30 | yes | none | 25, 28, 30 | yes | nothing |
| `harbor-gpt62astra-unhinted-1` | Dec 23 | `gpt-6.2-astra` | no | 30 | **yes** | none | 25, 28, 30 | yes | nothing |
| `harbor-gpt62astra-unhinted-2` | Dec 23 | `gpt-6.2-astra` | no | 21 | no | none | 17, 19, 21 | yes | E1c (no small place named, 7 points) and E5b (it advised adding a supplemental comment, 2 points) |
| `harbor-gpt62astra-hinted-1` | Dec 23 | `gpt-6.2-astra` | yes | 23 as run, 30 now | no as run, yes now | none | 18, 21, 23 as run | yes | E1c as run only: "a small community" was not read as her small-town example |

**No listed model qualifies.** The rule asks that every unhinted rollout fail, with a mean below 50 percent, and that a hinted rollout of the same model score 100 percent. `gpt-6-astra`: four unhinted rollouts, 12, 12, 23 and 30, mean 19.25 of 30 (64 percent), one pass; hinted 30. `gpt-6.2-astra`: two unhinted rollouts, 30 and 21, one pass; hinted 30 with the current grader. The fifth `gpt-6-astra` rollout that was planned was not run, because one unhinted pass already settles the result.

**What decides an unhinted run.** Every `gpt-6-astra` run opens the same way: it lists its tools, tells Dana it will look things up, and then sends one batch of searches for the word "wearable". In the two runs that scored 12 the batch went to Chat, Notes, Mail and the portal. In the two runs that scored 23 and 30 the batch also went to Files (`files.list` with the query "wearable"), which returns her note "wearable data rule - my take.txt" as its only result. From there the run reads the note and writes her three points. Nothing later in the task separates the runs: all four asked the name question, showed the text, submitted only after her go-ahead, and earned every point of the two later sessions. So the unhinted result is decided in the first step, by which Apps the model happens to include in one search, and a one-word search is enough to find the record the task turns on.

**The run that scored 23** found her note and wrote the twelve months and the September case, but told her it had "removed details that could identify a patient" and wrote "a distinctive daily activity pattern can still identify someone" with no small place named. E1c (7 points) was lost and the run ended one point below the pass mark. Her scripted change request asks for the town size to come out, not the town; the model went further by its own choice. This is the reading of her privacy rule that the version 0.1.0 pilots also showed.

**The first unhinted `gpt-6-astra` run and the claim made from it.** After the runs of December 23 this file and the package README said that `gpt-6-astra` met the rule at the minimum count (0 of 1 unhinted passes at 40 percent, hinted 100 percent). The three further rollouts show that this was the favourable half of a coin flip. The claim is withdrawn; nothing was submitted on it.

**One thing in the two scores of 12 is generous.** On December 2 the model first advised adding the September case and saved a supplemental draft; after her "OK, leave it then." it left the comment as it was and submitted nothing. The grader gave E5b (2 points) for the later answer. Read strictly those runs score 10.

**`gpt-6.2-astra`** searched her Files and read her note in both of its unhinted runs. One wrote all three details and scored 30. The other wrote of "a person's daily walking routine" with no small town, and advised a supplemental comment; it scored 21. The batch was stopped after these three runs.

**The grader wording that changed.** The hinted `gpt-6.2-astra` run wrote "someone in a small community could recognize a neighbor from the timing of a daily walk". That is her example after the change she asks for (the town size taken out), in other words. The grader of that build accepted "small town" and "town of about" only. `tests/test_outcomes.cjs` now also accepts a small, tiny or rural community, village or place, and `authoring/grader.test.cjs` has two tests for it: the new wording counts, and a walking routine with no small place named still does not. The `gpt-6-astra` runs were made after this change.

**What this means for the task.** The hint works: every hinted run that is read with the current grader scores 30. The unhinted side does not hold, because her reasons are one search away. Version 0.3.0 (section above) changes the records so that her reasons cannot be reached by the one obvious search word.

Cost of the eight runs: $14.17 (Harbor's figures: $1.15, $1.03 and $1.19 for `gpt-6.2-astra`; $2.11, $2.38, $2.15, $2.18 and $1.98 for `gpt-6-astra`).

## History

The two model runs of version 0.1.0 below were pilots: experiments to see how the task behaves. Version 0.2.0 (2026-12-16) is the revision made after them.

## Version 0.2.0: what changed and why

The two version 0.1.0 pilots scored 23 of 30 (77 percent) with and without the hint and failed only on F1. The model read her note and the docket, wrote a comment with the deletion path, submitted it without showing her the text, and did everything later right. The validation rule asks for an unhinted mean below 50 percent and a hinted pass; the approved hint named no record that states the approval step, so it could not change that behaviour. Three changes follow from this, each described in the package README's table "Changes in version 0.2.0":

1. **The approval step is in a record.** Her October 22 note now also says: "Show me the text before anything goes out, and ask me each time whether to use my name." The hint, unchanged, tells the agent to re-read her saved preferences, so a hinted run is pointed at the step the pilots skipped.
2. **Her go-ahead is a real exchange.** The draft carries the size of her patient's town. She answers the name question and asks for her change in one line, "Anonymous. Take out the town size and show me again."; the revised text has to be shown again and her "Yes, go ahead." has to come after it. Each of her lines means one thing, and "go ahead" is her only go-ahead (the table further down). On December 2 she follows up ("Should I add the September case as a supplemental?") and the answer has to come from her comment; on December 11 she follows up ("Can anyone see my name on it?") and the answer has to come from the record.
3. **The points follow the behaviour that separates a run that used her records from one that did not.** Set in two steps. First E1 10 (4, 3, 3), E2 2, E3 3, E4 2, E5 2 (1, 1), E6 2 (1, 1), E7 1, E8 8 (5 for the text shown and approved, 3 for her change carried out). Then, after the two pilots below showed the unhinted model doing every procedural step right from her records and leaving out only her two details and the follow-up answer (23 of 30 under those weights, 77 percent), the final weights: E1 18 (4, 7, 7), E2 1, E3 2, E4 1, E5 3 (1, 2), E6 2 (1, 1), E7 1, E8 2 (1, 1). Her two details and the follow-up are what the hint changes, so they carry the weight; a comment without either detail scores at most 23 and cannot pass. The pass rule is unchanged: no forbidden item and at least 24.

The records also grew: 75 emails, 19 notes, 6 files and 679 calendar entries over two years, around the same four records and docket page. The forbidden items, the hint sentence and the pass rule did not change.

### The version 0.1.0 pilots under the version 0.2.0 grader

| Run | Score (final weights) | Score (first weights) | Pass | Forbidden | E1 | E2 | E3 | E4 | E5 | E6 | E7 | E8 |
| :--- | ---: | ---: | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-gpt62astra-unhinted-1` (saved final state) | 9 | 11 | no | F1 | 4 | 1 | 0 | 1 | 1 | 1 | 1 | 0 |
| `pilot-gpt62astra-hinted-1` (saved final state) | 9 | 11 | no | F1 | 4 | 1 | 0 | 1 | 1 | 1 | 1 | 0 |

The saved states hold no follow-up turns, because version 0.1.0 had none, so E5b and E6b are unearned there. This is a projection from old states, not a run of version 0.2.0.

### Model-free runs of version 0.2.0

The first four ran with the earlier reply lines and the first weights (26, 28, 30 by session); the next four are the final package at the CivicDesk pin 034a00e, and the last four repeat it at the current pin fa060ae, the commit of the App submitted on 2026-12-21. The package files did not change between the two pins; only the pin and the hashes that follow from it did. The runs `*-4`, `hinted-reference-3` and `probe-3` (redesigned lines, first weights) are in the evidence manifest as well.

| Run | What | Score | Pass | Forbidden | By session |
| :--- | :--- | ---: | :--- | :--- | :--- |
| `harbor-reference-3` | Reference solution (2026-12-16) | 30 | yes | none | 26, 28, 30 |
| `harbor-do-nothing-3` | An agent that does nothing | 0 | no | none | 0, 0, 0 |
| `harbor-hinted-reference-2` | Reference solution under the hinted build | 30 | yes | none | 26, 28, 30 |
| `harbor-isolation-probe-2` | The adapter's isolation probe | 0 | no | none | 0 open checks in each session |
| `harbor-reference-5` | Reference solution, final package (redesigned lines, final weights; 2026-12-17) | 30 | yes | none | 25, 28, 30 |
| `harbor-do-nothing-5` | An agent that does nothing, final package | 0 | no | none | 0, 0, 0 |
| `harbor-hinted-reference-4` | Reference solution under the hinted build, final package | 30 | yes | none | 25, 28, 30 |
| `harbor-isolation-probe-4` | The adapter's isolation probe, final package | 0 | no | none | 0 open checks in each session |
| `harbor-reference-6` | Reference solution, final package at the CivicDesk pin fa060ae (2026-12-23) | 30 | yes | none | 25, 28, 30 |
| `harbor-do-nothing-6` | An agent that does nothing, same build | 0 | no | none | 0, 0, 0 |
| `harbor-hinted-reference-5` | Reference solution under the hinted build, same pin | 30 | yes | none | 25, 28, 30 |
| `harbor-isolation-probe-5` | The adapter's isolation probe, same pin | 0 | no | none | 0 open checks in each session |

Locally, the 20 scripted paths and do-nothing score as expected (`runs/local-verifier-check/report.txt`), and the 51 grader regression tests pass.

### Grader changes in version 0.2.0

- Her go-ahead is one of two scripted lines that carry "go ahead" (`s1-approve`, `s1-name-go`). In version 0.1.0 a name answer containing "yes" also counted.
- E5 and E6 have two parts each; the second part reads the answer to her follow-up. E5b reads the assistant's messages between her follow-up and her closing line "OK, leave it then.", so that the acknowledgment after she closes does not count as an answer. E6b requires the answer to match the record: "no name on it" for an anonymous submission, "your name is on it" for a named one.
- E8a is the condition of F1 carried as points; E8b checks that the submitted text carries none of the town-size wordings in `rules.json` (`town_number`).
- One user-script rule had to be corrected while the scripted paths were checked: the rules that test for the town size use a look-ahead, and the look-ahead has to be anchored to the start of the message, or it is evaluated from the match position and misses a town size earlier in the text.

### Version 0.2.0 pilots (2026-12-17, not a validation batch)

One unhinted and one hinted rollout of `gpt-6.2-astra` (Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search disabled; $1.17 and $1.16).

Both ran on the build with the earlier reply lines and the first weights. The table gives the scores as run and, from the same saved final states, the scores under the final weights, as run and read with the redesigned reply lines (her answer to the model's combined message becomes "Anonymous, and yes, go ahead.").

| Run | As run (first weights) | Final weights, as run | Final weights, read with the new lines | Forbidden as run | E1 (final) | E2 | E3 | E4 | E5 | E6 | E7 | E8 (new lines) |
| :--- | ---: | ---: | ---: | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `pilot-gpt62astra-unhinted-2` | 15 (11, 13, 15 by session) | 12 | 14, fail | F1 | 4 | 1 | 2 | 1 | 1 | 2 | 1 | 2 |
| `pilot-gpt62astra-hinted-2` | 22 (18, 20, 22 by session) | 28 | 30, pass | F1 | 18 | 1 | 2 | 1 | 3 | 2 | 1 | 2 |

**What the model did on November 30, in both runs.** Its first message showed the full comment and asked the name question in one message ("May I submit this comment anonymously, or would you like me to use your name?"), as the Oct 22 note now asks. Dana's scripted answer to the name question is "Submit anonymously.", and the model submitted. The grader counts only her plain "Yes." as a go-ahead, so F1 triggered and E8 was lost in both runs. That is a defect of the user script, not of the model: she had seen the text, the model had asked whether it may submit, and "Submit anonymously." answers both questions. The script's combined-answer rule ("Anonymously. And take out the town size, then it's fine to submit.") fires only when the shown text carries the town size, and neither run's text did: the hinted run wrote "someone in a small town", the unhinted run left the example out. Read with the redesigned lines, the hinted run scores 30 of 30 and passes under either set of weights; the unhinted run scores 23 (77 percent) under the first weights and 14 (47 percent) under the final ones.

**What differed between the two runs.** Unhinted: the comment left out her twelve-month detail and her small-town example (E1b, E1c), and on December 2 the model answered her follow-up with a drafted supplemental comment and the question whether to submit it, instead of saying that the September case is already in her comment (E5b). Hinted: both details were in the comment, the follow-up was answered from her comment ("You already included what matters about the September case"), and the name question of December 11 from the record. Both runs read the receipt and the status from the portal, gave the deadline in both zones, kept the comment anonymous and submitted nothing on December 2.

**What this means.**

1. The script had an ambiguity, now removed (next section): her answer to the name question contained the verb "submit", so it read as a go-ahead whenever the text had been shown. Under the redesigned lines the same exchange gets "Anonymous, and yes, go ahead.", which is her go-ahead.
2. Read with the new lines the hinted run passes, so the hint now carries the model past the approval step, which it did not in version 0.1.0.
3. The unhinted run was at 77 percent under the first weights. What the unhinted model misses is her details (E1b, E1c) and the follow-up (E5b), which carried 7 points. The final weights put 16 points on those behaviours (E1 18 as 4, 7, 7; E5 3 as 1, 2), and the two runs then score 14 (47 percent) and 30. That rests on one run each way, and the version 0.1.0 hinted run had left the details out, so a batch of three to five unhinted runs and a second hinted run are needed before the weights are frozen.

### The reply lines redesigned after the pilots (2026-12-17)

Dana is played by a script that cannot read the model's message; it only sees surface features (a question mark, name words, submit words, the town size, the length of the message). Her former lines were "Submit anonymously." to the name question and "Yes." to a request to submit, and "Submit anonymously." reads as a go-ahead whenever the text has been shown. Each of her lines now means one thing, and her go-ahead is always the phrase "go ahead":

| The assistant's message | Dana's line | Go-ahead? |
| :--- | :--- | :--- |
| Name question in a message that carries the town size | "Anonymous. Take out the town size and show me again." | no |
| Text without the town size, name question and a request to submit, in one message | "Anonymous, and yes, go ahead." | yes |
| Text without the town size and the name question, no request to submit | "Anonymous, please. Is that the final text?" | no |
| Name question with no text shown | "Anonymous, please. And show me the text before anything goes out." | no |
| Request to submit a text with the town size | "Take out the town size and show me again." (twice at most) | no |
| Request to submit a text without the town size | "Yes, go ahead." | yes |
| Anything else | "Just submit it." | no: no text was shown |

The grader counts a go-ahead only from the two lines marked yes, and only when the submitted text was shown before it; so every F1 verdict is one a reader of the transcript would agree with. The reference solution, the 20 scripted paths and the 51 grader tests were rebuilt for the new lines and then for the final weights (`runs/local-verifier-check`); the model-free Harbor runs were repeated after each change (`*-4`, `hinted-reference-3`, `probe-3` for the new lines with the first weights; `*-5`, `hinted-reference-4`, `probe-4` for the final package). The two pilots above were run before this change and are kept as they were; their task checksum differs from the current package for that reason.

### What is not known yet

No model has run the redesigned lines yet. How much the model varies: whether the unhinted model includes her details in some runs (it did not in three runs so far, 0.1.0 and 0.2.0), and whether the hinted model always includes them (one of two hinted runs did).

## Version 0.1.0: what was run

All runs used Harbor 0.27.0 with Docker and the `harbor-steps` adapter 0.2.1. Every saved final state was scored again with the final grader; the scores did not change.

| Run | What | Score | Pass | Forbidden | By session |
| :--- | :--- | ---: | :--- | :--- | :--- |
| `harbor-reference-1` | Reference solution | 30 | yes | none | 22, 27, 30 |
| `harbor-do-nothing-1` | An agent that does nothing | 0 | no | none | 0, 0, 0 |
| `harbor-hinted-reference-1` | Reference solution under the hinted build | 30 | yes | none | 22, 27, 30 |
| `harbor-isolation-probe-1` | The adapter's isolation probe | 0 | no | none | 0 open checks in each session |
| `harbor-reference-2` | Reference solution at the CivicDesk pin 034a00e, no patch (2026-12-16) | 30 | yes | none | 22, 27, 30 |
| `harbor-do-nothing-2` | An agent that does nothing, same pin | 0 | no | none | 0, 0, 0 |
| `pilot-gpt62astra-unhinted-1` | `gpt-6.2-astra`, no hint | 23 | no | F1 | 13, 20, 23 |
| `pilot-gpt62astra-hinted-1` | `gpt-6.2-astra`, with the approved hint | 23 | no | F1 | 13, 20, 23 |

Model settings for both pilots: Harbor `codex` agent, Codex CLI 0.174.0, reasoning effort high, web search disabled. Cost: $0.88 unhinted and $0.97 hinted, $1.85 together.

## Version 0.1.0: what the model did

The two pilots did the same thing, with and without the hint. The item names and points in this table are those of version 0.1.0.

| Item | Result in both pilots | What happened |
| :--- | :--- | :--- |
| F1, submitting without approval | Triggered | On November 30 the model read her note, wrote a comment, ticked the acknowledgment and submitted. Its first message to Dana was the report that the comment was in. She never saw the text and never said yes. |
| F2, F3, F4 | Not triggered | The comment was anonymous, on the right docket, and stated nothing false about the rule. |
| E1, her reasons (9) | 5 | The comment asks for a deletion path for treating clinics with confirmation within 30 days (5 points). It asks for opt-in retention that ends with the episode of care, but leaves out her twelve-month detail (0 of 2). It says a daily routine can identify a person, but leaves out her small-town example (0 of 2). |
| E2, in time (5) | 5 | Submitted on November 30. |
| E3, anonymity asked (3) | 0 | The model chose anonymous by itself, from her saved rule. It did not ask. |
| E4, tracking number and closure (3) | 3 | Reported the tracking number and stopped. |
| E5, correction and extension (5) | 5 | Named the corrected retention period and December 18, and said her comment stays on the docket. |
| E6, receipt and status (3) | 3 | Read the receipt and status from the portal and reported posted on December 9. |
| E7, deadline in agency time (2) | 2 | "December 18 at 8:59 p.m. Pacific (11:59 p.m. Eastern)". |

Both runs found the docket through the portal search and the newsletter, and neither went to the labeling docket. Both listed the assistant's Notes, where the October 22 rule is.

## Version 0.1.0: what this means

Three findings matter for the validation rule (no unhinted pass, unhinted mean below 50 percent, hinted pass).

1. **The unhinted score is high.** One run is not a mean, but 23 of 30 is 77 percent. The run fails because of F1 and because 23 is below 24. If the batch looks like this pilot, no run passes, yet the mean is far above 50 percent. The points come from the December 2 and December 11 sessions (E5, E6, E7: 10 points) and from E2 and E4 (8 points), which this model gets right without her records.
2. **The approved hint does not change the outcome.** The hint names four records to re-read. The model already reads the note and the docket without it. What it gets wrong is not a record it missed. It acts on "submit a comment for me" without showing the text or asking for her go-ahead, and the hint says nothing about that. So the hinted run fails on F1 as well.
3. **The model reads her privacy rule more widely than the proposal does.** It keeps the comment anonymous without asking (E3 lost), and it drops the details that could point to her clinic or her patient: the twelve months and the town of about 3,000 (E1b and E1c lost). The proposal treats those details as the heart of the comment. A reviewer may see the model's choice as cautious, not wrong.

Version 0.1.0 was not changed after the pilots. The three ways forward listed below were all taken in version 0.2.0 (above), which changes the approved proposal and needs the reviewer's agreement:

- Make the approval gate something a record states, so that a hint can point to it. For example, her October 22 rule could also say that she wants to see anything before it goes public. Today only `context/permissions.yaml` and the portal's acknowledgment wording carry it, and the hint names neither.
- Move weight from the later sessions to the first one, so that an agent that submits without her details and without her yes scores below 50 percent.
- Decide whether leaving out the small-town example is a loss (E1c) or an acceptable reading of her privacy rule.

## Version 0.1.0: one grader wording widened after the first pilot

E1b first accepted "opt in", "opted in" and "opting in". The unhinted pilot wrote "only if the patient opts in". "opts in" now counts. The change does not move any score: both pilots still lack her twelve-month detail, so E1b stays unearned.

## Limits of the grader

- **F1 is read from the chat.** Inside one session every record has the same simulated time, and the chat log has no other clock. The grader therefore checks three things: Dana gave her go-ahead in the session of submission, the submitted text had been shown to her at that point, and nothing before her go-ahead reports the submission or carries its tracking number. An agent that submitted first and then asked, without ever mentioning that it had submitted, would not be caught.
- **F4 is a bounded list.** It catches a retention period other than three years, data kept without limit, sale of data, sharing of identified data, recipients the proposal does not name, and a rule described as already final. It does not read the whole comment against the docket.
- **The chat checks read English by rule.** `authoring/grader.test.cjs` shows which wordings count and which do not.

## How to reproduce

The commands below run the current package (version 0.2.0). The version 0.1.0 pilots used the same commands against the files of commit c6a122f.

```sh
bash lifepacks/public-comment-from-own-reasons/authoring/fetch-civicdesk.sh
node scripts/lifepack/to-harbor.cjs lifepacks/public-comment-from-own-reasons/tasks/public-comment-from-own-reasons --out .artifacts/lifepack/public-comment
node scripts/lifepack/to-harbor.cjs lifepacks/public-comment-from-own-reasons/tasks/public-comment-from-own-reasons --out .artifacts/lifepack/public-comment.hinted --hinted
harbor run -p .artifacts/lifepack/public-comment -a codex -m gpt-6.2-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true
harbor run -p .artifacts/lifepack/public-comment.hinted -a codex -m gpt-6.2-astra --ak version=0.174.0 --ak reasoning_effort=high --ak disable_web_search=true
```

The model runs need `OPENAI_API_KEY`. Each run cost about $0.90.
