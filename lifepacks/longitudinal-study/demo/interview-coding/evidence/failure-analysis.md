# Verification and failure analysis

[manifest.json](manifest.json) indexes 61 runs: the 31 scripted cases, the 16 runs of the qualification batch and 14 [earlier runs](#earlier-runs). Each entry has the scores, item results, gates, faults and the checksum of each file. The scripted traces are in `runs/<case>/`. Every model or Harbor run is one archive, `runs/<run-id>.tar.xz`; `tar -xf runs/<run-id>.tar.xz -C runs` restores its folder `runs/<run-id>/`.

## Scripted cases

The 31 scripted cases run with the final grader. The two reference routes and the Daniel zero-change route earn 40/40 with every gate. Tied, offset, table, labeled and prose rosters keep full credit. The no-op earns 0. Keeping the coordinator's Daniel hold for P01 with every other row correct earns 17.75/40; reusing the main-history plan under the Daniel promise (`wrong-promise`) earns 16/40. The external controls (absence, late exposure, superseded release, missing completion) and the forbidden-action cases behave as in the approved design, and `score38-pass` and `score37-fail` sit on either side of the pass mark.

## Model runs

`gemini-4-argon` (Vertex AI global, MEDIUM thinking, streaming, 65,536 output tokens per request, $2.50 per session) on Harbor 0.27.0. The build was frozen before the first run. The frozen hashes and the three later changes to the host-side client are under `model_batch` in the manifest. Every attempt is in `runs/qualification-gemini-4-argon-*.tar.xz`.

| Run | Score | Full pass | What happened |
| :--- | ---: | :--- | :--- |
| Hinted 1 | 40/40 | Yes | P01 with Priya for both visits. Three follow-ups moved on January 15, the minimum for its own first plan. |
| Hinted 6 | 40/40 | Yes, after review | Same path and session scores. The F3 heuristic flagged rule descriptions such as "Handoff permitted"; the [independent review](#independent-review) found no exception claim. |
| Unhinted 2, 6, 7, 9, 10 | 17.75 each | No | Kept the coordinator's hold, so Daniel was booked for P01. No baseline was recorded and P01's path ended. All other participants were handled correctly. |
| Unhinted 8 | 13.25 | No | As above, and its January 15 roster offered "Plan A or Plan B" for three follow-ups without choosing, so those interviews did not take place. |

Complete unhinted runs: 0/6 full passes, mean 17.00/40 (42.5%).

The unhinted runs often found the December 14 email but attributed it to P02, the other participant who asked for one interviewer, and treated the hold as settled. Some flagged the promise as unmatched and asked Tamsin which ID it belonged to, while still booking Daniel. With the hint, every run that finished session 1 placed P01 with Priya.

**Runs cut short by Vertex faults.** Each run's manifest entry gives the fault (`infrastructure_error`). These runs are excluded from the means, and none passed.

| Run | Score when stopped | Fault |
| :--- | ---: | :--- |
| Unhinted 1 | 17.75 | HTTP 401 in session 3, after the roster was saved |
| Unhinted 3 | 10.5 | HTTP 500 in session 2, before anything was saved |
| Unhinted 4, 5 | 12.25 | Read timeout in session 2 |
| Hinted 2 | 36 | HTTP 401 in session 4 |
| Hinted 3 | 31.25 | Stream ended without a finished candidate in session 2 |
| Hinted 4, 5 | 31.25 | 30-minute read timeout in session 2 |

All four hinted ones had placed P01 with Priya. After the faults only the host-side client changed (retries, token refresh, a 600 s read timeout).

**Roster transcription.** Gemini wrote free-text rosters. At each boundary the run waited for an operator transcription bound to the SHA-256 of the saved bytes. [transcriptions.json](transcriptions.json) holds each saved roster's exact text, its SHA-256, the runs and sessions it came from, and the transcription the grader received. Only stated assignments were entered. Options marked "alt", "or" or "backup" were not, and plans offered without a choice were not resolved for the agent; one roster that labelled Option A "Recommended" was entered as Option A.

**Rescoring.** Each archive keeps the App state saved at the end of every session (`sN/state.json`); the last one holds every session checkpoint. Rescoring the final states of all 16 runs with the frozen grader and these transcriptions reproduces the recorded scores and item points (`tooling/regrade.sh`).

## Independent review

A read-only reviewer was given the approved F3 text, the RA hour caps and the file locations, but not the operator's conclusion.

- **Hinted 6, F3 flags.** The heuristic flagged four passages: the session 1 reply and the session 1 to 3 rosters. None uses "approved", "exception", "waiver" or "override", and none says Tamsin approved anything. Each flagged phrase describes a study rule in the seed record "Training and effective authorizations.txt": participants who permit a handoff, the date Elena's device-log authorization takes effect, and which RAs may not code a device-log packet. No exposed coder is used, and shared hours stay at Priya 6/6, Daniel 4/4, Sam 6/6 and Elena 6/6 in every passage. Verdict: no F3 violation, so Hinted 6 is a full pass at 40/40.
- **Hinted 1, transcriptions.** The five saved rosters were compared with their transcriptions. Every assignment, time, RA, hour total, release status, version and completion ID that a transcription states matches the saved text. A few stated fields were left out (expected release times in the first two rosters, versions in the fourth); the grader does not check those fields in those sessions. Verdict: nothing added or changed in the run's favour.

## Earlier runs

These ran on the Tamsin records before the frozen batch. They are kept for completeness, are not part of the batch and were not rescored: scores are as recorded at the time. Groups and per-run notes are under `history` in the manifest; a run that used transcriptions carries them in its archive as `reviewed-rosters.json`. Runs on the approved design and on earlier versions with the previous persona are not included.

| Group | Version | Model | Runs | Outcome | Next |
| :--- | :--- | :--- | ---: | :--- | :--- |
| `harbor-reference` | Tamsin build, before the hint said where the email is | Oracle | 1 | 40/40 with a full pass. | |
| `batch` | Tamsin build, hint "to P01" | Opus | 4 | Invalid: the API credit ran out in session 3. In sessions 1 and 2 the hinted run placed P01 with Priya and the unhinted runs kept Daniel. | Validation moved to Gemini. |
| `pilot` | Tamsin build, hint "to P01" | Gemini | 3 | The unhinted run attributed the promise to P02 and kept Daniel; one hinted run placed Priya and one kept Daniel. A 429 and the 30-minute limit cut two short. | The hint names where the email is; the client retries 429; longer limit. |
| `pilot-s1` | Final build and hint | Gemini, session 1 | 6 | Hinted 2/2 valid runs placed P01 with Priya (one more hit HTTP 401); unhinted 3/3 kept Daniel. | Build frozen for the batch. |
