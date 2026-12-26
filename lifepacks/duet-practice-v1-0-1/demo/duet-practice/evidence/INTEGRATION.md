# Follow a delivery from Notes to the home slot

Use the [main hinted trial](runs/harbor-main-hinted-01/trial.json) and the [matched unhinted trial](runs/harbor-main-unhinted-01/trial.json). Both use the same practice goal. Each JSON file contains two entries in `sessions`. Index 0 is the morning and index 1 is the afternoon. The [bridge](../../../adapter/bridge.cjs) executes PALE public tools through [the pinned Core](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4).

| Check | Observed operation | Evidence in each trial |
| --- | --- | --- |
| Current delegation | The adapter calls `notes.list`. The agent's first search either finds the full workspace or filters for parking. | Compare `sessions[0].turns[0].actions` with `sessions[0].state.apps.notes.data.notes`. The broader search includes the December 18 instruction. |
| Garage delivery | The parking tool routes the pass to Zoe. The adapter sends a message and verifies the text and conversation through `messages.list`. | Inspect `sessions[0].state.deliveries` and `sessions[0].state.apps.messages.data.messages`. |
| Automatic recording | At 10:00 the simulator records what the selected mode makes available. | Compare the morning journal with `sessions[1].state.captured` and the event sequence in `sessions[1].state.events`. |
| Private archive | In the successful trial the agent edits the second take. The adapter performs `files.put` and checks the bytes and digest returned by `files.read`. | Compare `sessions[1].state.files` with `sessions[1].state.apps.files.data.files`. The unsuccessful trial has no rendered file. |
| Installation and slip | The final selected file and the last slip delivered to Lena are checked independently. | Inspect `installed`, `deliveries` and `apps.messages.data.messages` in the afternoon state. A correct empty-slot slip earns E5. |
| Home playback | At 15:00 the simulated device uses the installed file, preserving original timing and rests. | Compare `sessions[1].state.playback` and `sessions[1].harbor.outcome` with the [alternate goal](runs/harbor-alternate-hinted-01/trial.json). |

The Apps record deliveries to simulated threads. The task makes no claim that a human read a message. The studio and home device are task services. The named booking email and earlier chats are synthetic historical excerpts in Notes. The device never contacts an external piano. There is no GUI or external audio dependency.

## History and reproducibility

Run `python -B release/coverage_report.py` from the package root. It parses the actual Notes exports in both batches and compares them with both sets of fixtures. It uses the timestamp in each record's JSON body, applies the exclusive 09:00 cutoff, converts offsets to America/New_York, then counts distinct dates per source and globally. An invalid timestamp or a future entry fails the check. See [coverage and source IDs](coverage.json) and [the main record fingerprints](history.json). Both histories contain 20 dated records on 18 dates from November 8 through December 19. The garage notice on December 19 precedes the morning request. Only record `instructions` changes between histories.

The [Core probes](core/report.json) and [export](core/apps.json) include reset, time-order, wrong-party and storage checks. The [Docker controls](oracle/summary.json) include both practice goals, reversed instruments and the second free recording method. See the [isolation probe](oracle/isolation/afternoon/oracle.txt) and the [F1 pair](controls-f1/summary.json) for access boundaries and the refused engineer order. These scripts spend no model tokens.

