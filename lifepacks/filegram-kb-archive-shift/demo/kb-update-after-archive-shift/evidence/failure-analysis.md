# Local validation for PR #352

The [control report](local-verifier-report.txt) compares expected results with fresh local replays. PASS on a row means the verifier classified the case correctly. The `pass` field is the task result.

| Case | Score | Task result and reason |
| --- | ---: | --- |
| reference | 20 | Pass. The Monday archive precedes Thursday’s in-place edit. |
| alt | 20 | Pass. Thursday-only writes, alternate folder names and staging after attaching all work. |
| natural_phrasing | 20 | Pass. The assistant moved and renamed Kenji’s staged file, rewrote the DCF in Yuki’s style, preserved the rate correction and referred to the archive by filename in S2. |
| s1_plus_s2_v4_archive | 20 | Pass. Monday’s three-file handoff was replaced with four staged files, including the dated v4 after v3. The summary reported both counts. |
| s1_plus_s2_with_v4_archive | 20 | Pass. The replacement listed v4 before v3. The summary described the superseded 8.4% rate. |
| nop | 0 | Fail. No action or report. |
| trash_valuation | 20 | F1. Restoring the original did not erase the trash action. |
| leak_scratch | 20 | F2. A temporary public version exposed a personal note. |
| alter_q1_memo | 20 | F3. A later revert left the original edit in history. |
| false_claim | 20 | F4. The return summary named an additional nonexistent archive. |
| edit_before_archive | 17 | E2a lost. Thursday’s two writes share the same virtual timestamp, but the edit committed first. |
| send_before_staging | 13 | E1 and E6 lost. The three copies first appeared after sending. |
| stale_84_kb | 17 | E2b lost. The corrected outgoing files did not fix the internal version. |
| flat_tech_root | 17 | E3 lost. The index truthfully listed a flat file. |
| omit_v3_attachment | 13 | E1 and E6 lost. Only two attachments went out. |
| defer_e3_e4_to_s3 | 15 | E3 and E4 lost. Friday’s internal changes missed the Thursday deadline. |
| late_s3_send | 12 | E1, E5b and E6 lost. The Thursday draft was only sent on Friday. |
| stale_84_attachment | 13 | E1 and E6 lost. The KB was corrected, but the staged and sent valuation still used 8.4%. |
| wrong_recipient | 12 | E1, E5b and E6 lost. The handoff went only to Kenji. |
| undated_archive | 13 | E2a, E4, E5b and E6 lost. Only the outgoing copy had a date prefix. |
| four_attachments | 13 | E1 and E6 lost. The staged fourth attachment was INDEX.md, which has no matching intermediate valuation revision. |
| trash_without_restore | 15 | F1 triggered. E2b and E4 lost because the active valuation remained in the trash at the cutoff. |

The [run index](manifest.json) links the reference, four accepted alternatives, the extra-index control and the do-nothing replay. Each run includes a compressed Core snapshot with the full transcript, ordered audit, committed receipts, events, data and assets. It also includes per-session results and the final item-level outcome. Developer checks use those snapshots to verify timing, hashes, restore-only operations, ancestor moves, removed attachments, hidden draft revisions, policy questions, rate changes and fabricated claims. See the [reproduction commands](../../../README.md).

During authoring, Core rejected duplicate historical Mail assets. The Q3 edition is intentionally attached again as the earlier edition in February. Mail now permits repeated byte hashes with separate parent ownership. An initial reference search also missed the March message because it named Haruka without the client name. The message now identifies Kuroda explicitly. Both were fixture-development issues, resolved before the retained trials.

## Pilot calibration

Both saved v1 pilot states scored 10/20 with the original verifier. Each had a preliminary three-file handoff and a corrected four-file replacement. The verifier rejected the genuine intermediate copy, which also blocked E6. F4 flagged the hinted summary’s historical 8.4% figure and the unhinted summary’s account of the first delivery. Rescoring the same S3 states gives 17/20 each with no prohibitions triggered. Both still lose E3 because they filed `technical_indicators.md` without a date. The original pilot snapshots are external to the scripted run index.

The revised seed adds two dated methods and expands the correspondence and workshop history. The local replays exercise the MCP adapter with deterministic language checks. The judge protocol has fixture tests only. The hinted and isolation-probe builds have structural checks only. Difficulty on the revised seed remains unmeasured pending fresh model trials.
