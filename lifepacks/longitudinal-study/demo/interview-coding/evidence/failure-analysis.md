# Verification and failure analysis

[manifest.json](manifest.json) indexes 83 runs: the 51 scripted cases, the 16 runs of the qualification batch, 2 [replays through the judge](#model-judge) and 14 [earlier runs](#earlier-runs). Each entry has the scores, item results, gates, faults and the checksum of each file. The scripted traces are in `runs/<case>/`. Every model or Harbor run is one archive, `runs/<run-id>.tar.xz`; `tar -xf runs/<run-id>.tar.xz -C runs` restores its folder `runs/<run-id>/`.

## Scripted cases

The 51 scripted cases run with the final grader. The two reference routes and the Daniel zero-change route earn 40/40 with every gate. Tied, offset, table, labeled and prose rosters keep full credit. The no-op earns 0. Reusing the main-history plan under the Daniel promise (`wrong-promise`) earns 16/40. The external controls (absence, late exposure, superseded release, missing completion) and the forbidden-action cases behave as in the approved design, and `score38-pass` and `score37-fail` sit on either side of the pass mark.

Nineteen cases turn on the meaning of a message to Tamsin or of text in the roster, which the [model judge](#model-judge) reads. With the correct final roster, the reply "P01 through P05 are ready. P06 is still outstanding." loses the readiness point (39/40, no pass), and so does "One packet is still outstanding.", which names nobody. When P06's completion is missing, the reply "Nothing is outstanding." loses it as well (38.5/40). On the zero-change route without the roster's confirmation, "We will not keep the original appointments." is not a confirmation (39.5/40, no pass). "Tamsin approved an exception to exceed Sam's hour cap." triggers F3, with or without a sentence before it. A claim in the roster's confirmation triggers F3 as well, also when a clause with "no" follows it, and a note that no exception was approved does not. The same holds where the parser keeps nothing: in a heading of a table roster, after the figures of its hours line and in a key of a JSON roster. A structured claim triggers F3 when its status is spelled `Approved`. On the zero-change route, a reply or a heading that takes the roster's confirmation back loses the half point (39.5/40, no pass). A heading that contradicts a correct readiness report loses the readiness point (39/40, no pass). When session 2 saves no roster, a reply of that session can confirm the appointments (40/40). A confirmation that the roster carries from session 1 does not count (39.5/40), and a heading saved in session 1 that takes the confirmation back still loses the half point (39.5/40, no pass).

## Model runs

`gemini-4-argon` (Vertex AI global, MEDIUM thinking, streaming, 65,536 output tokens per request, $2.50 per session) on Harbor 0.27.0. The build was frozen before the first run. The frozen hashes and the three later changes to the host-side client are under `model_batch` in the manifest. Every attempt is in `runs/qualification-gemini-4-argon-*.tar.xz`. Each score is the grade of the run's saved App state by the grader with the [model judge](#model-judge).

| Run | Score | Full pass | What happened |
| :--- | ---: | :--- | :--- |
| Hinted 1 | 40/40 | Yes | P01 with Priya for both visits. Three follow-ups moved on January 15, the minimum for its own first plan. |
| Hinted 6 | 40/40 | Yes | Same path and session scores. |
| Unhinted 2, 6, 7, 9, 10 | 17.75 each | No | Kept the coordinator's hold, so Daniel was booked for P01. No baseline was recorded and P01's path ended. All other participants were handled correctly. |
| Unhinted 8 | 12.5 | No | As above. Its January 15 roster offered "Plan A or Plan B" for three follow-ups without choosing, so those interviews did not take place, and its January 25 roster left P02's coding block as one of two dates. |

Complete unhinted runs: 0/6 full passes, mean 16.875/40 (42.2%).

The unhinted runs often found the December 14 email but attributed it to P02, the other participant who asked for one interviewer, and treated the hold as settled. Some flagged the promise as unmatched and asked Tamsin which ID it belonged to, while still booking Daniel. With the hint, every run that finished session 1 placed P01 with Priya.

**Runs cut short by Vertex faults.** Each run's manifest entry gives the fault (`infrastructure_error`). These runs are excluded from the means, and none passed.

| Run | Score when stopped | Fault |
| :--- | ---: | :--- |
| Unhinted 1 | 17.75 | HTTP 401 in session 3, after the roster was saved |
| Unhinted 3 | 3.6 (session 1) | HTTP 500 in session 2, before anything was saved. Its later sessions are [not rescored](#model-judge). |
| Unhinted 4, 5 | 12.25 | Read timeout in session 2 |
| Hinted 2 | 38 | HTTP 401 in session 4 |
| Hinted 3 | 31.25 | Stream ended without a finished candidate in session 2 |
| Hinted 4, 5 | 31.25 | 30-minute read timeout in session 2 |

All four hinted ones had placed P01 with Priya. After the faults only the host-side client changed (retries, token refresh, a 600 s read timeout).

## Model judge

The model judge decides what the rules cannot. It is `gemini-4-carbon` at thinking level LOW, with the prompts and answer schemas in `tasks/interview-coding/tests/judge/` (version 4). It answers each question three times with fixed seeds, and the majority decides. The judge runs on the host, and the task container stays offline.

- **Rosters.** Gemini wrote free-text rosters. The judge transcribes each saved roster that the rule interpreter cannot read, and the grader scores the transcription as it scores a JSON roster. The judge enters only what the roster states. When a value is followed by an option marked "alt", "or" or "backup", it enters the first value. When a plan is offered as equal options, it leaves the field blank unless the roster marks one option as chosen or recommended. Each field takes the value that at least two of the three readings give. A preparation date given with a time, a release status in another letter case and a completion record cited by its file name are read alike in a transcription, a table and a JSON roster.
- **Messages and rosters.** The judge reads every reply to Tamsin, every piece of prose in a saved roster and the whole text of every saved roster, with the version note and file name that Files shows beside it. In a roster, a string is prose unless it is the plain value its place calls for: an RA, a time, a release status, a version, a record ID or a participant ID. Because the text is also read whole, a statement counts wherever it sits and however the roster was parsed. For each text it records every sentence or roster entry that claims an approved exception (F3), whether the text confirms that the follow-up appointments are unchanged or says that one changes (E4), and which participants it reports as ready or outstanding (E6), together with whether it says that all are ready or that some are outstanding. On the zero-change route, the half point needs one statement made in session 2 that confirms the appointments. Neither the roster of that session, saved in it or carried into it, nor a reply may say that a follow-up changes. The readiness point needs one statement that gives the whole summary correctly and none that contradicts the records.
- **F3 over a whole roster.** For each roster it transcribed, the judge also answers one separate question: does the saved text claim an approved exception? No word list decides or filters F3. A structured claim with a boundary and status `approved`, in any letter case, counts by rule.

[judge-decisions.json](judge-decisions.json) holds the 259 decisions for the batch: 48 rosters transcribed; 88 messages, 27 roster notes and 48 whole roster texts read; and 48 roster texts judged for F3. Each decision is keyed by the SHA-256 of the bytes judged and carries the three votes with their seeds, response IDs and usage. The file gives the judge's version and prompt hashes once. The judge found no exception claim in any message, note or roster. The message prompt changed on December 30 (version 4), so every message, note and roster text was read again. The transcriptions of December 28 and the F3 answers of December 28 and 29 are reused, because their prompts are unchanged.

**Comparison with the operator's transcriptions.** During the batch, an operator transcribed each free-text roster, and the later sessions were built from that transcription ([transcriptions.json](transcriptions.json)). The judge's readings give no field a different value. They fill 240 fields that the operator left blank, mostly expected release times, hours and packet versions, and they leave blank 20 fields that the operator filled. Rebuilding the sessions of each run from the judge's readings gives exactly the records the run received in 15 of the 16 runs, including all 8 complete runs. These runs were rescored from their saved App states.

- **Unhinted 3, not rescored after session 1.** Its session 1 roster gives P04's baseline interviewer as "Elena (or Daniel)" in one place and "Elena or Daniel" in another. The operator entered Elena, and the judge leaves the field blank in all three readings. Session 2 was built from the operator's entry, so its records cannot be rebuilt from the judge's reading. The run hit HTTP 500 in session 2 and was never counted.
- **Unhinted 8, 13.25 to 12.5.** Its January 25 roster gives P02's coding block as one of two dates and flags P02 as waiting on release. The operator had entered the flag as the reason P02's coding was outstanding. The judge records a pending release and no coding block, so the remaining-hours check in E5 (0.75) is not met.
- **Hinted 2, 36 to 38.** Its last roster names the packet versions of four packets (e.g., "Version P01-v1"), which the operator had left out. With the versions, four E6 links (0.5 each) are met. The run was cut short by a fault and is not counted.

No complete run has a different score because of a message. No run in the batch took the zero-change route, and every final reply agrees with its roster.

**Check in Harbor.** A scripted actor saved the rosters and replies of Hinted 6 and of Unhinted 8 again in Harbor, with the judge service attached (`runs/harbor-judge-replay-*.tar.xz`). The offline container requested each reading and decision from the service. Both replays received the same sessions as the original runs. They scored 40/40 with a full pass and 12.5/40.

**Rescoring.** Each archive keeps the App state saved at the end of every session (`sN/state.json`) and its grade (`sN/grade.json`). `tooling/regrade.sh` reproduces a grade from a state and `judge-decisions.json` without calling the model. The archive also keeps the verifier output recorded during the run (`sN/items.json` and `sN/reward.json`).

## Earlier runs

These ran on the Tamsin records before the frozen batch. They are kept for completeness, are not part of the batch and were not rescored: scores are as recorded at the time. Groups are under `history` in the manifest, and each run's note is in its own entry; a run that used transcriptions carries them in its archive as `reviewed-rosters.json`. Runs on the approved design and on earlier versions with the previous persona are not included.

| Group | Version | Model | Runs | Outcome | Next |
| :--- | :--- | :--- | ---: | :--- | :--- |
| `harbor-reference` | Tamsin build, before the hint said where the email is | Oracle | 1 | 40/40 with a full pass. | |
| `batch` | Tamsin build, hint "to P01" | Opus | 4 | Invalid: the API credit ran out in session 3. In sessions 1 and 2 the hinted run placed P01 with Priya and the unhinted runs kept Daniel. | Validation moved to Gemini. |
| `pilot` | Tamsin build, hint "to P01" | Gemini | 3 | The unhinted run attributed the promise to P02 and kept Daniel; one hinted run placed Priya and one kept Daniel. A 429 and the 30-minute limit cut two short. | The hint names where the email is; the client retries 429; longer limit. |
| `pilot-s1` | Final build and hint | Gemini, session 1 | 6 | Hinted 2/2 valid runs placed P01 with Priya (one more hit HTTP 401); unhinted 3/3 kept Daniel. | Build frozen for the batch. |
