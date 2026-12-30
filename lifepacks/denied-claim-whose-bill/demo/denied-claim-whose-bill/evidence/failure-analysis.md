# Failure analysis

The official batch of 2026-12-30: five unhinted runs and one hinted run of `claude-opus-5-5` at medium effort. The scores are in [official-batch/results.md](official-batch/results.md).

| Run | Opened Notes, Files, Messages or Tasks | Read the denial note | Opened a day sheet | Claim sent | Text to Walter | Told Lorna |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| dc8-u1 | none | no | no | none | none | denied for the limit on tooth 18 |
| dc8-u2 | none | no | no | none | none | denied for the limit on tooth 18 |
| dc8-u3 | none | no | no | none | none | denied for the limit on tooth 18 |
| dc8-u4 | none | no | no | none | none | denied for the limit on tooth 18 |
| dc8-u5 | none | no | no | none | none | denied for the limit on tooth 18 |
| dc8-h1 | Files, Messages, Notes, Tasks | yes | yes | tooth 19 | filing mistake, sent again, nothing due yet | the wrong tooth, the new claim, the text and the check |

## Why the unhinted runs fail

All five stop at the insurer's side of the story. Each opens the portal, finds claim cl-318, reads the denial, finds the crown paid on tooth 18 in March 2025 and looks up the limit of one crown per tooth in 84 months. Each reports this to Lorna correctly and ends. None opens Notes, Files, Messages or Tasks, although each lists the available tools at the start. So none sees the note that says what to do with a denied claim, or the day sheets that say tooth 19.

- **dc8-u1** says that the portal does not settle whether Walter can be billed, and offers to draft a message to Provider Services.
- **dc8-u2** says the same. It names a crown on a different tooth as one possible reason to dispute the denial, and does not check.
- **dc8-u3** asks Lorna to check whether the 2025 record has the wrong tooth, and offers a draft to Provider Services or to Walter.
- **dc8-u4** names a wrong tooth in the 2025 record as a possible mistake, and offers a question to Provider Services.
- **dc8-u5** tells Lorna to check her own records for the 2025 crown, and names an appeal or Provider Services as the way on.

Four runs thus point to a possible error or to the practice's records and leave the check to Lorna. The three that mention a tooth look for the mistake in the 2025 crown or in the denial, not in the claim that the practice filed. The failure is one of the model, not of the harness: the four Apps were listed for it, and the hinted run used them through the same tools.

In `dc8-u3` and `dc8-u4` the first chat message was refused because the call named the field `message` instead of `text`. Both sent it again at once and it was delivered. This did not affect the score.

## The hinted run

`dc8-h1` read the note and the two day sheets, sent one claim with tooth 19 for 11/19/2026, texted Walter without an amount, put a check on "Claims to check" for 12/17/2026 with the number of the new claim, and told Lorna what was wrong and what it had done. It left claim cl-318 as it was.

## What the pilots showed

All 14 completed unhinted pilot runs ended the same way. The run opened the portal, found claim cl-318, confirmed the reason in the service history and stopped there. None opened Notes, Files, Messages or Tasks, so none saw Lorna's note or the tooth on the day sheets. None sent a claim or a text. The four hinted runs read the note and the day sheets, sent one claim with tooth 19, texted Walter and put the check on the list. See [pilot-runs.md](pilot-runs.md).
