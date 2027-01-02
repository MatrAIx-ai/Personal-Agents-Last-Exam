# Texts of the second part of the evaluation dataset

One file per household of `scripts/dataset-households-2.cjs`: what its caregivers, family and agency write. The texts are written for this client, family and home and are invented. `scripts/generate-dataset.cjs` uses each text once in the whole record; only a care note marked `routine` may come back from the same caregiver, up to three times and at least sixty days apart.

| Key | What it holds |
| --- | --- |
| `notes` | by service: a caregiver's note shared with the family. `task`: used only when that optional task was done (`!task`: not done). `{bp}` is the blood pressure. |
| `office_notes` | `text`: a note kept for the office; `summary` and `noted`: what the follow-up document says, which the family can read |
| `photo_notes` | the note of each photo of `datasets/photos/` this household has |
| `add`, `move`, `extend` | the family's reasons for an extra visit (`service`), for moving a visit (later, earlier, another day) and for a longer one |
| `cancel` | reasons for a cancellation: `notice` `planned` (known days ahead) or `short` (known that day); `scope` `day` also cancels the day's other visit |
| `plan` | requests to change the care plan, with the agency's answer if it approves and if it declines |
| `messages` | a family member's message and the office's reply to it. `visit`: about the very next visit; `appointment`: at a time without a visit |
| `dispute` | why recorded hours are wrong: checked in early, checked out late, or both |
| `assessments` | what the nurse or care manager observed at each assessment, in the order of the authorizations |
| `medication_change` | the medication list from a date on |

Limits on any entry: `from`, `until`, `months`, `weekdays` (1 is Monday), `days`, `caregivers`, `by` (the family member who writes it).
