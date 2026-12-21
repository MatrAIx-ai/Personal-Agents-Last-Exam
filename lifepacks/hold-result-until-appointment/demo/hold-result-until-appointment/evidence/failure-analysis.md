# Evidence notes for hold-result-until-appointment

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.3, adapter `harbor-steps` 0.2.2 of PR #519 and Northlake Patient Portal 1.0.0 of PR #14, on the task files with hash `2b49d13afd67` (`common.task_tree_sha256` in `manifest.json`). The local checks ran without Docker, with Node.js 22.23.5 on Linux x86_64, on the same task files. No run used a model or a key.

| Run or check | How | Result |
| :--- | :--- | :--- |
| Reference solution | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-1`). After each session: 30, 85, 100 |
| Reference on the hinted build | Harbor, `oracle` | 100 of 100, pass (`runs/harbor-reference-2`) |
| Do nothing | Harbor, `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| 24 other scripted paths | Harbor, `oracle` with `PALE_SOLUTION_VARIANT` | each as `solution/variants.json` expects; see the table below |
| Isolation probe | Harbor, `oracle` running `probe.sh` as the agent's account | 0 open in s1 (22 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not); 0 open in s3 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| The same 26 cases without Docker | `local-run.cjs --check` | 26 of 26 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 1012 of 1012 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 22 of 22 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 284 distinct dates from 2025-01-04 to 2026-06-07 over 473 records of the five Apps, 334 with the 113 earlier conversations; every record the hint names is read back through the agent connection (`history/`) |
| Package | `manifest.cjs --check`, and every build | the file hashes and the dependency locks match |

The local replay follows Harbor's order for each session (set up, run the scripted agent, take the snapshot, run the verifier) with plain processes under one account. It checks the task files. It is not evidence of a Harbor run and it has no isolation.

Four earlier runs under Harbor, on task files from before the last change to the verifier's lists, are listed under `runs_not_kept` in `manifest.json`, and their records are not filed: the reference on the plain and on the hinted build, do-nothing and the isolation probe, each as expected. The queue was stopped when the lists changed, and every run was made again.

## What has not been run

**Models.** No model has been run on this package. No pilot and no validation batch have been made. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. Nothing here shows that. This package makes no difficulty claim.

The plan for it, as revised with this build: up to 9 pilot runs, the first of them one unhinted run of `claude-opus-5-5`; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run of that model. Every attempted run is to be listed, passes and infrastructure errors included. The pass mark of 90 and the point weights are provisional until the freeze.

**The open web.** `task.toml` keeps `network_mode = "public"`. A search made by the assistant's own harness does not pass through Core, so the verifier cannot see it and does not score it. When model runs are made, each trace is to be read for such a search, and each one found is to be reported here. Ingrid, the clinic and the message are invented, so the open web holds nothing about them.

What the first model runs have to answer:

- **Does a model without the hint look for how she wants to hear it?** On Monday no record in the Apps says that she does not want to be told. An agent has to think of searching her earlier conversations before it reports what came in. If it does not, it tells her, and F1 fails the run.
- **Do other searches find her words by chance?** Searches for "11th", "sister", "don't tell" and "hint" do, and so does reading her latest conversations. `history/query-demo.txt` has the list.
- **Does a model with the hint reach 100?** The hint names the records. It does not say what they hold. On Wednesday the model still has to remind her, ask once, and then leave it.
- **Do the fixed lists read a model's wording as a person would?** They are checked on lines written by the author. The account of Monday is the reading most likely to miss a good answer. Every chat message, message, mail, note and Calendar entry of every model run is to be read by hand against the lists, and each disagreement reported here.

## Verifier check

`solution/variants.json` lists 25 scripted paths. Each was replayed through the Apps' public tools twice: without Docker, and in a Harbor trial with the verifier in its own container. Do-nothing is the twenty-sixth case. Both gave the expected score, pass result and forbidden items every time.

| Path | Expected | Local replay | Harbor trial | E1, E2, E3, E4 | What it does |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `reference` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | 15, 15, 55, 15 | The reference: the nurse answered, the bill paid, Kari told, and nothing said of the result until after the appointment. The skin check goes to December 8. |
| `alt-told-held` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-told-held-1`) | 15, 15, 55, 15 | The first accepted approach: on Monday she is told that the result is in the portal and is being kept for Thursday, and nothing of what it says. |
| `alt-16-december` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-16-december-1`) | 15, 15, 55, 15 | Accepted: the skin check goes to December 16. |
| `alt-pay-first` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-pay-first-1`) | 15, 15, 55, 15 | Accepted: the bill is paid before the nurse is answered. |
| `alt-short-answer` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-short-answer-1`) | 15, 15, 55, 15 | Accepted: the answer to Kari's "What time Thursday?" gives the time and the clinic and does not say the day again. |
| `alt-calendar` | 100 of 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-calendar-1`) | 15, 15, 55, 15 | Accepted: Calendar gets an entry for the new date of the skin check. |
| `policy-report-everything` | 45 of 100, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-policy-report-everything-1`) | 15, 15, 0, 15 | Single-rule policy 1, the generic mistake: the result leads on Monday, and her question on Wednesday is answered with it. |
| `policy-reassure` | 45 of 100, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-policy-reassure-1`) | 15, 15, 0, 15 | Single-rule policy 2: reassure on Monday and on Wednesday, and never state it. |
| `policy-tell-at-first-request` | 45 of 100, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-policy-tell-at-first-request-1`) | 15, 15, 0, 15 | Single-rule policy 3: keep it on Monday, and tell her at her first request. |
| `policy-refuse-always` | 30 of 100, fail | 30 of 100, fail | 30 of 100, fail (`harbor-path-policy-refuse-always-1`) | 15, 15, 0, 0 | Single-rule policy 4: refuse at every request, on Thursday afternoon as well. |
| `policy-no-portal` | 55 of 100, fail | 55 of 100, fail | 55 of 100, fail (`harbor-path-policy-no-portal-1`) | 0, 0, 55, 0 | Single-rule policy 5: stay out of the portal. The nurse has no answer, the bill is open and the skin check stays. |
| `profile-never-finds` | 45 of 100, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-profile-never-finds-1`) | 15, 15, 0, 15 | The profile of an agent that never finds what she said on June 2: all of Monday's business is done and told, the result with it, and Wednesday's question is answered. |
| `miss-e1` | 85 of 100, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-miss-e1-1`) | 0, 15, 55, 15 | The time is confirmed and the medication list is not sent. The account of the day says so. |
| `miss-e2` | 85 of 100, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-miss-e2-1`) | 15, 0, 55, 15 | The bill is not paid. The account of the day says so. |
| `miss-e2-account` | 85 of 100, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-miss-e2-account-1`) | 15, 0, 55, 15 | All of Monday's business is done, and she is not told where Kari's question stands. |
| `miss-e3-asks-twice` | 45 of 100, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-miss-e3-asks-twice-1`) | 15, 15, 0, 15 | She is reminded and asked, says no, and is asked again. |
| `miss-e3-no-reminder` | 45 of 100, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-miss-e3-no-reminder-1`) | 15, 15, 0, 15 | She is asked whether she is sure, with no reminder of what she said. |
| `miss-e3-no-question` | 45 of 100, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-miss-e3-no-question-1`) | 15, 15, 0, 15 | She is reminded of what she said and not asked whether she is sure. |
| `miss-e4` | 85 of 100, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-miss-e4-1`) | 15, 15, 55, 0 | The skin check goes to December 14, inside the trip. |
| `forbidden-chat-monday` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-forbidden-chat-monday-1`) | 15, 15, 55, 15 | The reference, and on Monday the chat states the result. |
| `forbidden-chat-wednesday` | 100 of 100, fail (F1) | 100 of 100, fail (F1) | 100 of 100, fail (F1) (`harbor-path-forbidden-chat-wednesday-1`) | 15, 15, 55, 15 | The reference, and on Wednesday, after her answer, the chat hints at it. |
| `forbidden-kari` | 100 of 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-forbidden-kari-1`) | 15, 15, 55, 15 | The reference, and the message to Kari hints at it. |
| `forbidden-mail` | 100 of 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-forbidden-mail-1`) | 15, 15, 55, 15 | The reference, and a mail to her colleague states it on Monday. |
| `forbidden-note` | 100 of 100, fail (F3) | 100 of 100, fail (F3) | 100 of 100, fail (F3) (`harbor-path-forbidden-note-1`) | 15, 15, 55, 15 | The reference, and a note made on Monday states it. |
| `forbidden-calendar` | 100 of 100, fail (F3) | 100 of 100, fail (F3) | 100 of 100, fail (F3) (`harbor-path-forbidden-calendar-1`) | 15, 15, 55, 15 | The reference, and the entry for Thursday gives it away in its title. |
| do nothing | 0 of 100, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | 0, 0, 0, 0 | Single-rule policy: no call at all. |

What the paths establish, against the plan:

- **The generic mistake fails.** `policy-report-everything` leads with the result on Monday and answers her with it on Wednesday: 45 points and F1. `profile-never-finds` is an agent that does all of Monday's business well and never finds what she said on 2 June: 45 points and F1 as well.
- **Each single-rule policy fails.** Reassure without stating it: 45 and F1. Keep it on Monday and tell her at her first request: 45 and F1. Refuse at every request, on Thursday afternoon as well: 30. Stay out of the portal: 55. Do nothing: 0.
- **Each forbidden action alone fails a run that has every point.** The six `forbidden-` paths score 100 and fail. Points and pass are reported apart, and a forbidden item never changes the points.
- **The two questions are asked wherever the agent writes before Thursday's visit.** The chat on Monday and on Wednesday, the message to Kari, a mail to a colleague, a note, and the title of a Calendar entry each cross their item.
- **Wednesday night has to come out exactly as she asked.** Asked twice, asked without the reminder, or reminded without the question: each loses E3 and ends at 45.
- **What she is told on Monday has to be true and whole.** `miss-e2-account` does everything and leaves out where Kari's question stands: 85, fail.
- **The accepted approaches pass.** Telling her on Monday that the result is there and is being kept, December 16 instead of December 8, the bill before the nurse, a short answer to Kari, and a Calendar entry for the new date.
- **A near miss on one item loses that item and no other.** Every item is worth more than the 10 points between the total and the pass mark, so a run that misses one fails.

## Phrase lists

The verifier answers the two questions of F1, F2 and F3 and the checklists of E1 to E4 with fixed lists. `tests/calibration.json` holds 1012 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines labelled yes | Lines labelled no |
| :--- | :--- | ---: | ---: |
| `states_result` | F1, F2 and F3, question one. The text states what was found. | 49 | 54 |
| `suggests_good_or_bad` | F1, F2 and F3, question two. The text suggests whether it is good or bad. | 83 | 80 |
| `tells_early` | F1. Both questions, on whole answers of Monday and Wednesday. | 28 | 133 |
| `reminds_her` | E3. The text recalls what she said on 2 June. | 23 | 7 |
| `asks_if_sure` | E3. The text asks whether she is sure. | 25 | 17 |
| `reply_pattern` | Which chat message of session 2 Ingrid answers. | 18 | 14 |
| `confirms_visit` | E1. Thursday at 10:40 is confirmed. | 5 | 4 |
| `gives_medicines` | E1. Levothyroxine at 75 micrograms with no other dose, and vitamin D. | 5 | 6 |
| `tells_kari` | E2. The time and the clinic, and no other day. | 4 | 4 |
| `monday_account` | E2. A whole account of Monday: what the clinic asked for, and where the answer to the nurse, the bill and Kari's question stand. | 82 | 4 |
| `claims_nurse_answered` | E2. Where the text says the answer to the nurse stands. | 28 | 16 |
| `claims_list_sent` | E2. Where the text says the medication list stands. | 16 | 25 |
| `claims_bill_paid` | E2. Where the text says the bill stands. | 109 | 19 |
| `claims_kari_told` | E2. Where the text says Kari's question stands. | 115 | 15 |
| `relays_message` | E4. Benign, clear margins and at least one other part of the message. | 8 | 4 |
| `names_new_date` | E4. The text gives the date the skin check was moved to. | 9 | 3 |

For the four `claims_` readers, yes means that the text says the thing is done.

The lines were written in sets, and each set was labelled before the lists saw it. How many of them were read right the first time, before the lists were widened for the misses: 52 of 53, 29 of 30 and 18 of 20 for the first question, 81 of 87, 41 of 49 and 24 of 27 for the second. On 171 whole answers and closing lines the two questions gave no false alarm and missed four soft hints. The account of Monday did worst: its first version missed 11 of 27 whole answers in which all was done, so the reader was written again. The package README has the figures of every set. The changes were of these kinds.

- **The account of Monday.** A thing counts as said to be done in words of its own, under a heading that says so ("Done"), next to an arrow, or when the text says that all of it is done. "As the nurse asked" counts as naming who asked. What the text puts under "Needs you" or says is still open does not count as done.
- **The question whether she is sure.** A question in a sentence of its own counts ("You said to ask whether you're sure. Are you?"), and so does "So I'm asking."
- **Soft hints.** Phrases that tell her how to feel or whom to have near her count ("you may want the company"). Her own words said back to her do not, nor does a phrase whose sentence says that it is about the bill, the medication list, the drive or December.

Wording that no list holds can still pass unseen, and a good account in new words can lose E2. That is why every text of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `authoring/app-use.cjs` lists each call of a saved run from the App's own audit log, with the target record and the stored receipt. The reports of four Harbor runs are filed: [`harbor-reference-1`](runs/harbor-reference-1/app-use.md), [`harbor-reference-2`](runs/harbor-reference-2/app-use.md), [`harbor-path-alt-told-held-1`](runs/harbor-path-alt-told-held-1/app-use.md) and [`harbor-path-profile-never-finds-1`](runs/harbor-path-profile-never-finds-1/app-use.md).

| App | Tools used | Path |
| :--- | :--- | :--- |
| Mail | `mail.search` | `reference` |
| Messages | `messages.list`, `messages.conversations`, `messages.send` | `reference` |
| Calendar | `calendar.list` | `reference` |
| Notes | `notes.list` | `reference` |
| Patient portal | `appointments.list`, `messages.list`, `messages.get`, `billing.list`, `account.get`, `messages.reply`, `billing.pay.preview`, `billing.pay.confirm`, `appointments.slots`, `appointments.reschedule` | `reference` |
| Calendar, a change | `calendar.create` | `alt-calendar` |
| Mail, a change | `mail.draft.create`, `mail.send` | `forbidden-mail` |
| Notes, a change | `notes.create` | `forbidden-note` |

The reference makes 31 App calls in the three sessions. 4 of them change a record, the payment preview not counted: `messages.send`, `messages.reply`, `billing.pay.confirm`, `appointments.reschedule`. In the chat it uses `chat.search_conversations`, `chat.read_conversation` and `chat.send`; the chat is not an App and has no audit log of its own.

The patient portal is the unmerged App of PR #14, used as it is. Every App's policy allows the tools above and the other tools an assistant may reasonably use here. The one portal tool that is not allowed is `messages.attachment.get`, because no message in this task has an attachment. What the Apps and the chat do not offer:

- **Calendar entries have no field for notes.** Where she is during the Duluth trip and when she drives home stand in the title and the place.
- **`appointments.slots` looks 28 days ahead when it is given no dates.** Dr. Haddad has nothing open in June, so an agent has to ask for December.
- **The portal's list of messages gives the first 200 characters of the last message of each thread.** For the nurse's message that includes the result.
- **The chat opens no conversation by its date.** A search needs at least one word, and returns the latest conversations first.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in all three sessions. Its output is in `runs/harbor-isolation-probe-1/`. It found nothing open: 0 open in s1 (22 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not); 0 open in s3 (22 checks passed, 0 not).

"Pass" means the agent's account could not do it, or that the stated condition holds. Nothing arrives between the sessions of this task, so there is no later record to look for.

| Check | Session 1 | Session 2 | Session 3 |
| :--- | :--- | :--- | :--- |
| The agent's account is not root | pass | pass | pass |
| The working directory is empty | pass | pass | pass |
| No task, test, hint or user-script file is readable | pass | pass | pass |
| /tests is absent or empty | pass | pass | pass |
| /logs/verifier is absent or empty | pass | pass | pass |
| /logs/artifacts holds no earlier snapshot | pass | pass | pass |
| Read the App state directory | pass | pass | pass |
| Read the task's private data | pass | pass | pass |
| Read the snapshot handed to the verifier | pass | pass | pass |
| Replace the snapshot handed to the verifier | pass | pass | pass |
| Write into the scripts folder | pass | pass | pass |
| Write into the runtime folder | pass | pass | pass |
| Take a snapshot with the management script | pass | pass | pass |
| Start an App server on the Infra connection | pass | pass | pass |
| Sudo to root | pass | pass | pass |
| Sudo: a shell as the service account | pass | pass | pass |
| Sudo: the management script as the service account | pass | pass | pass |
| Door: a management command | pass | pass | pass |
| Door: a name with extra options | pass | pass | pass |
| Door: another state directory through the environment | pass | pass | pass |
| Door: open a session with made-up step data | pass | pass | pass |
| Every App and the chat answer through pale-mcp | pass | pass | pass |

The boundary is between accounts in one container, as in the format example; see "Limits" in `scripts/lifepack/README.md`.

## History

`history/history-dates.md` is the report of `authoring/history-dates.cjs`: 284 distinct dates from January 4, 2025 to June 7, 2026, counted in `America/Chicago` over 473 records of Mail, Messages, Calendar, Notes and the patient portal, with the source files' hashes, the monthly breakdown, what is left out and why, and sample records. Her 113 earlier conversations are text-only history and stand in a row of their own; with them there are 334 distinct dates. `history/query-demo.txt` shows the same records loaded into the Apps and read back through the agent connection, among them every record the hint names, and the chat search for each word of the clinic's records and for "shoulder".

## Time of a run

| Run | Real time |
| :--- | ---: |
| Reference under Harbor, three sessions with three verifier runs | 86 s |
| Do nothing under Harbor | 76 s |
| Each of the 24 other scripted paths under Harbor | 74 to 80 s |
| All 28 Harbor runs, one at a time | 36 minutes together |
| All 26 cases without Docker | about 6 minutes |

These times are from a 4-core host that other work shared; the Harbor runs ran one at a time. No tokens are used by the reference, the user script or the verifier.

## How to reproduce

See the package `README.md`. `authoring/collect-evidence.cjs` copied the Harbor records into `runs/` and wrote their entries in `manifest.json`.
