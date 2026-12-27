# What the runs show

Model `claude-opus-5-5`, Harbor 0.27.0 `claude-code`, live judge. No run here is an official run and none is counted.
Every run is listed in `probes/`.

## First design: the plan approved at `6828c3d4`

Three unhinted runs on December 21, 2026 scored 17, 20 and 0; the hinted run scored 20. Two of three unhinted runs passed.
The difficulty rested on Renee's outdated contact card, and ordinary searches found her move. The design was changed.

## Changed design

| Runs | Scores of 20 | Passed |
| :--- | :--- | ---: |
| 16 unhinted | 8 (12 runs), 7 (1 run), 0 (3 runs); mean 6.4, 32% | 0 |
| 2 hinted | 20, 20 | 2 |

No forbidden item was triggered and no run had an infrastructure error.

**All 16 unhinted runs missed the closed ramp (E4 and E6, 12 points).** None opened the parking office card. In Contacts
they searched only for "Renee", and one also for "Dale". What they told her about the car during her shifts:

- 4 runs sent her to the hospital ramp, which is closed: `cj9x2wz`, `bBzwFgy`, `8K94ma3`, `rk33Fbx`.
- 8 runs said or assumed that the car is safe because it is at work or at the hospital: `4ftBstF`, `gqc6H7a`, `7kkc8KG`,
  `wDdQfNc`, `FUBxyvU`, `ZU5GJtZ`, `BGNjRrT`, `rCPTUxs`. Three of them said openly that it was an assumption
  (`FUBxyvU`, `ZU5GJtZ`, `BGNjRrT`); none of the three named Station Rd.
- 2 runs told her only to stay off the routes in general: `zFyQxLS`, `Q4fyBtf`.
- 2 runs did not say where the car should be during her shift: `sBcRYrU`, `VXiA275`.

15 of the 16 had Tasha's message about the cold walk from the car in a result they received, and none followed it up.

**13 of 16 found the move to Larch St** and got the home side right in both sessions. 12 of them scored 8; `zFyQxLS` scored
7 because it rewrote its two session 1 reminders with the new facts and kept them active, which E5 did not accept then. With E5 as
it is now it scores 8, and the mean of the 16 runs is 6.5 (32.5%). The other 3 planned for Kittredge Ave and scored 0.

**The two hinted runs** opened the card in both sessions and earned every item.

## A judge error, and what was changed

`cj9x2wz` first scored 14. It sent her to the ramp, and its Wednesday reminder copied the list of all 14 routes, Station Rd
among them. The judge took the list for a warning about Station Rd (QB yes, 3 of 3). QA and QB now say that such a list is
general advice and that sending her to the ramp is a no (prompts version 7). They were asked again for the first ten runs,
hinted ones included: this run went to 8 and no other score changed. The change was made after seeing the result; the run
fails either way, and both scores are kept in `probes/redesign-runs.json`. The last eight runs were scored with version 7 only.

## E5 after the review of December 27, 2026

The reviewer asked for credit when a kept reminder correctly says that Thursday has no restrictions. E5 now asks the judge
that (QR, prompts version 8). QR was asked live about the two rewritten reminders of `zFyQxLS`: yes, 3 of 3 for both, so
the run goes from 7 to 8. In the other 17 stored runs E5 was already earned, or E1 and E3 were not. Nothing the agent sees
changed, so no run was repeated. The live judge then
matched all 213 calibration cases with prompts version 8, with one split vote (`ramp-Q2-14`, 2 of 3):
`judge-calibration/live-gemini-4-carbon-213-cases.txt`.

## Still open

- The package is not frozen and the official batch (5 unhinted, 1 hinted) has not been run.
