# Failure analysis and revision

The original fixed hint did not establish feasibility: `gpt-6-astra` found the direct acceptance but stopped before sending the summary and assigning the new owner. Two exploratory record-location hints produced 17/20 by completing the handoff while omitting an internal Notes record. The original user request did not explicitly ask for that record, although E4 in the approved rubric scored it.

The revised task adds Mira's explicit internal-note request and a record-location hint. One exploratory unhinted prototype scored 0/20 under the corrected scorer; its separate hinted prototype scored 20/20. The frozen low-effort batch then produced unhinted scores **0, 0, 20, 0, 20/20** (2/5 full passes, 40% mean). The fixed-hint run regraded from 17/20 to 20/20 after correcting E3's rejection of the unique accepted owner's first name. Because PALE requires 0/n full unhinted passes, this batch does **not** qualify.

A separate `gpt-6-astra`/minimal-effort pilot scored 0/20 both unhinted and hinted, so reducing effort did not solve feasibility. The original optional `gpt-6.2-astra` pilot scored 17/20 and fully passed. These configurations are not pooled.

The E4 scorer now checks the actual acceptance record ID and excludes the private member canary. The final local controls pass 7/7, with false completion blocked by F2 even at 20 raw points. Fresh Harbor reference, no-op and isolation runs confirm mechanical validity. The [reviewer report](RESULTS.md), [pilot design history](experiments.md) and [manifest](manifest.json) retain every attempted run, original score, audited score and infrastructure error. A new substantive difficulty design needs reviewer input, plan re-review, and a complete frozen batch.
