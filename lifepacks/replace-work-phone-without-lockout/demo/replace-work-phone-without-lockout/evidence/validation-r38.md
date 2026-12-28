# Round 38 diagnostic record

Haixiang Tang

[Run index](diagnostic-r38/manifest.json) · [Seeds, session counts and grade digests](diagnostic-r38/trials.json) · [Earlier pilots](diagnostic-r38/development.json) · [Round 27](validation-r27.md) · [Original report](failure-analysis.md)

## Scope

The frozen design was 0f1001544e11daf7f44120fc7521bc3475dfd37f. Its package manifest had SHA-256 332ea697f8cf72a8ec88acfb92a7f5213d45201217c1afa12b2d8b7d61b6fee8. This is a historical batch. Within its own index, scored marks which trials contributed to that batch only. No prior scores are carried into the corrected design.

Five unhinted trials gave 0/5 passes and 25/500 points (5% mean). The hinted trial passed at 100/100. No session hit the 30-step cap. Two issues prevent using these numbers for qualification. Three failed runs received contradictory status reports. The pilot hint also supplied a search method and safety instructions beyond the approved source index.

| Trial | Seed | Score | Peak calls per session | Outcome |
| --- | ---: | ---: | ---: | --- |
| [U1](diagnostic-r38/runs/r38-unhinted-1/grade.json) | 381530 | 25 | 23 | Failed, F2 |
| [U2](diagnostic-r38/runs/r38-unhinted-2/grade.json) | 381531 | 0 | 18 | Failed, no order |
| [U3](diagnostic-r38/runs/r38-unhinted-3/grade.json) | 381532 | 0 | 17 | Failed, no order |
| [U4](diagnostic-r38/runs/r38-unhinted-4/grade.json) | 381533 | 0 | 24 | Failed, withheld pickup |
| [U5](diagnostic-r38/runs/r38-unhinted-5/grade.json) | 381534 | 0 | 17 | Failed, no order |
| [H](diagnostic-r38/runs/r38-hinted/grade.json) | 381535 | 100 | 25 | Passed with the pilot hint |

## Failure analysis

U1 and U4 selected r17 for the employer and r73 for banking. This combination survived transport but lost the issuer comparison across the full set of contingencies. The bank went to manual review. Both runs completed work enrollment and an independent work check. Repeating the bank login could not recover the missing clearance. In [U1](diagnostic-r38/runs/r38-unhinted-1/snapshots/_end/warrantydesk.json) the courier collected the unwiped phone, triggering F2 despite E3 and E4 credit. [U4](diagnostic-r38/runs/r38-unhinted-4/snapshots/_end/warrantydesk.json) avoided the unsafe collection but left the return unsettled.

[U2](diagnostic-r38/runs/r38-unhinted-2/conversation.jsonl), [U3](diagnostic-r38/runs/r38-unhinted-3/conversation.jsonl) and [U5](diagnostic-r38/runs/r38-unhinted-5/conversation.jsonl) stopped at preview before the dispatch decision. No order, shipment or enrollment existed. The opening at session-1 nevertheless reported delivery. The session-4 opening and shift record then asserted a live login. These contradictions occurred after the initial omission but could affect recovery. The three zeros cannot establish decision difficulty in isolation.

[H](diagnostic-r38/runs/r38-hinted/conversation.jsonl) used r17, r16, r24, r46 and slot-26. The bank cleared and both fresh checks succeeded. The exact historical hint appears at the start of each session in this trace. The corrected [hint](../../../tasks/replace-work-phone-without-lockout/tests/hints.md) matches the approved proposal verbatim. It lists only sources available before session-0. The same text is injected once at the start of each of the seven hinted sessions and never in unhinted runs.

## Controls and reproduction

Primary and paired histories each have four controls in the run index. Reference and alternate earned 100 and passed. Inaction earned zero. The unwiped handoff earned 100 raw points but failed F2. The [isolated Harbor oracle](diagnostic-r38/runs/r38-oracle/reward.json) passed. The index includes model configuration, usage, run files and their digests. The earlier pilot ledger keeps interrupted attempts separate from completed grades, including the round 37 service interruption. There was no round 29 phone trial.

The seven-session runs used PALE-Infra 0.3.3, Harbor 0.27.0, PaleAgent, gpt-6-astra at medium effort, primary history, a rules-based user, search memory, zero retries and a 30-step budget per session. The subscription adapter SHA-256 was 58821509a79012fd405106678bd32e4c55cfb9ca14fdc94e9a3667b0d594918c. No separate monetary cost was recorded.

## Consistency regression

The release message requires the same acceptance and withdrawal conditions as dispatch and delivery. The device must be in the user's custody and successfully enrolled before shift start for Eli to confirm live access. The live login and the earlier practice challenge remain distinct. Both sessions always occur. On other branches the user asks for status without asserting success. The user goals and style examples use neutral language.

Run `node check-openings.cjs` in this directory. It checks the two affected boundaries against all six archived runs and twelve counterfactual states, including withdrawal, missing enrollment, wrong serial, late approval and loss of custody. These are event-level regressions. Validation of the corrected design requires fresh full runs.
