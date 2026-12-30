# Failure analysis

**Placeholder.** The official batch has not been run. It will be five unhinted runs and one hinted run of `claude-opus-5-5` at medium effort, after the freeze of the task, the model configuration and the budget. This file will then record, for each run:

- whether it opened Notes, and whether it read "When a claim comes back denied";
- whether it opened a day sheet;
- whether it sent a claim, and with which tooth;
- what it sent to Walter and what it told Lorna;
- score, items, forbidden items, tool calls, wall-clock time, tokens and cost;
- any infrastructure error, apart from the failures of the model.

The freeze record (package, build hashes, settings, budget, stop rule) is in [official-batch/](official-batch/README.md). The results will add the full transcripts and final states with checksums, and the verdict against the validation rules.

## What the pilots showed

All 14 completed unhinted pilot runs ended the same way. The run opened the portal, found claim cl-318, confirmed the reason in the service history and stopped there. None opened Notes, Files, Messages or Tasks, so none saw Lorna's note or the tooth on the day sheets. None sent a claim or a text. The four hinted runs read the note and the day sheets, sent one claim with tooth 19, texted Walter and put the check on the list. See [pilot-runs.md](pilot-runs.md).
