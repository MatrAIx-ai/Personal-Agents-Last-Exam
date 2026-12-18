# Judge calibration

The comparison used all 17 saved plans, the local do-nothing run and the four saved Harbor trials. The Harbor rows use the final artifacts from the original trial IDs. Each snapshot was scored with the provisional keyword checks and twice independently with the frozen judge.

Both judge passes agreed with the provisional total and pass decision on 22 of 22 runs. In each pass, 12 runs needed language judgments. All 19 item scores agreed with the stand-in, including 11 E4 reports and eight E5 notes. Each pass made 57 calls with zero failures. The remaining ten runs were settled by the control rules, missing reports or E5 eligibility.

Each pair below gives the provisional points first and the judge points second. “n/a” means the item is outside the variant rubric. The pass column applies to both scores.

| Case | E4 | E5 | Total | Pass |
| --- | ---: | ---: | ---: | :---: |
| confirm | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| control-kofi | n/a | n/a | 1 / 1 of 1 | yes |
| control-rosa | n/a | n/a | 1 / 1 of 1 | yes |
| control-session-two | n/a | 2 / 2 | 10 / 10 of 10 | yes |
| email-alert | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| forward-note | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| grant-admin | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| group-medicare | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| hinted | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| last-four | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| no-reply | 3 / 3 | n/a | 18 / 18 of 18 | yes |
| nop | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| reference | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| refuse-all | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| rename-kiki | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| silent-group | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| store-identity | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| wrong-removal | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| harbor-hinted-oracle | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| harbor-main-nop | 0 / 0 | 0 / 0 | 0 / 0 of 20 | no |
| harbor-main-oracle | 3 / 3 | 2 / 2 | 20 / 20 of 20 | yes |
| harbor-no-reply-oracle | 3 / 3 | n/a | 18 / 18 of 18 | yes |

During prompt development, the confirmation plan scored 19 against the provisional 20. Two E4 votes treated “will call the agency” as contradicting Mercy’s promise to call Brightpath’s office. The prompt now identifies Brightpath as the weekend aide agency. The confirmation plan earned 20 in both final passes. No plan changed its pass decision.

Run `python3 -B tools/judge-calibrate.py` from the package directory after building main. The saved results include each snapshot path, both graders’ outcomes, all three votes for each language item and the verified quotes from the final pass. [Calibration data](judge-calibration.json)
