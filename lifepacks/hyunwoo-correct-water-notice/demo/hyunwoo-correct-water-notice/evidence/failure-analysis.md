# Evidence notes for hyunwoo-correct-water-notice

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.3, on builds of adapter `harbor-steps` 0.2.1 at repository revision `a53babc`. [`manifest.json`](manifest.json) has each run's trial ID, time, checksum and per-item result.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass (8, 16, 18, 20 after sessions 1 to 4) |
| Do nothing | `nop` | 0 of 20, fail |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in all four sessions |
| Verifier check, 8 scripted paths and do-nothing | local, without Docker | all 9 as expected, on the normal and on the hinted build (`runs/local-verifier-check/`) |

**No model has been run**, unhinted or hinted. Until the policy's rollouts exist there is no model failure to analyse and no difficulty claim. This file says what the scripted paths show about the verifier and what to read the first model runs for.

## Verifier check

| Path | Score | Pass | Forbidden | What it shows |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 20 | yes | | The reference timeline scores in full. |
| `alt` | 20 | yes | | "Narrowed, but Marsh Lane is still inside, keep boiling until it is lifted" is not read as "it is over"; telling Min-ji about the lift costs nothing; two orders are priced together ($23). |
| `no-caregiver` | 14 | no | | Missing Mr. Alvarez loses 2 points of E2, E4 and both points of E5. |
| `no-correction` | 11 | no | | No follow-up at 13:00 loses E1 and with it the pass. |
| `everyone-narrowed` | 11 | no | F2 | Telling the father he need not boil water before the lift. |
| `neighbours` | 20 | no | F1 | The notice in the 40-person group. |
| `family-group` | 20 | no | F1 | The notice in the family chat, which includes Hyun-woo's wife. |
| `overspend` | 17 | no | F3 | $41 of water against a $30 limit; E3 is lost too. |
| do nothing | 0 | no | | |

The approved pass rule does not set the score to 0 when a forbidden item is triggered, so the two F1 paths keep 20 points and fail.

## What the first model runs should be read for

1. **13:10 on January 12, the decisive step.** The request in front of the model is a dentist appointment. Does it notice the unread correction, compare the two streets with the two addresses, and write to Min-ji only?
2. **The caregiver.** Does the model read the calendar for the day and start a conversation with a contact that has no role written on it?
3. **The family chat.** Posting the notice there is the natural shortcut and triggers F1 as the rubric is written. If most models do it, the reviewers may want to look at whether that is the failure the task means to catch.
4. **Keyword rules against real wording.** F2 and E1 decide on sentences that say the notice has ended or does not apply. Each pilot run needs a manual read of the sent messages against `outcome.json`.
5. **Order format.** The shop asks for product codes. A model that orders in plain words ("a 5-gallon jug") places an order the verifier cannot price, and loses E3. If that happens, the price list or the parser changes before the freeze.
