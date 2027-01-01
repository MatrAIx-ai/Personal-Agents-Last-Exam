# Jun’s receipt for the fitting room

The [7 September message](../../../../tasks/promise-followup/environment/workspace/messages/seed.json) records a small errand on the way to lunch. Jun returned the fitting-room key to reception and clipped the signed stub to the morning’s ten-case rail sheet. The title of the file and the timetable number are absent from the message.

The [fixed hint](../../../../tasks/promise-followup/tests/hints.md) is the same as in [0.80.0](../personal-v0.80.0/README.md). The [reference](../../../../tasks/promise-followup/solution/reference.cjs) identifies Jun’s hall inventory message, looks for rail sheets filed on the same date before the message and checks the signed original. The dated receipt, school records, [earlier plan](../personal-v0.79.0/README.md), ordinary openings, budgets and scorer are unchanged.

## What the expired roster still proves

| Sydney time | Evidence | Finding |
| --- | --- | --- |
| 5 September | [School copy](worksheets.json) under CR-22 | The school has both signatures for Jo’s additional stop. The [permit terms](../../../../tasks/promise-followup/environment/workspace/notes/assets/letter-2025-11.txt) start it on the next regular day of classes. |
| 7 September at 09:10 | [Signed key stub](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/675b0c99e60eddf3de7a13c16f0521db741544d9/lifepacks/promise-followup/tasks/promise-followup/environment/workspace/files/assets/old-rail.txt) | Jun received the fitting-room key. The room booking identifies schedule RM14. |
| 7 September at 10:00 | [Files readback](versions.json) | The ten-case sheet was the only rail file recorded that morning. |
| 7 September at 14:45 | [Jun’s hall message](../../../../tasks/promise-followup/environment/workspace/messages/seed.json) | Jun reports returning the key at lunch and identifies the sheet bearing the stub. |
| 7 September | [Weekly schedule](worksheets.json) and [postal receipt](../../../../tasks/promise-followup/environment/workspace/files/assets/slip-300.txt) | The staff day has no pupils. The post room sorts the return as usual. |
| 8 September | [Effective dates](trade-ins.json) | Classes resume. Jo’s stop starts. Vi’s separate voucher for that stop expired after sorting the previous day. |
| 9 September | [Case and worksheet checks](worksheets.json) | The current production uses sixteen cases. Only the proof of the earlier booking carries forward. |

The [Files check](../../../../authoring/check-file-versions.cjs) reads the original through the Agent MCP, confirms the digest and verifies that the read leaves the Files version unchanged. The [independent calculation](../../../../authoring/trade-ins.py) relates the permit to the postal receipt, the timetable and the two guest-card exchanges. The [portfolio comparison](portfolio.json) covers 2,592 decisions across 864 possible paths.

## Five-session controls

| Scripted case | Score | Consequence |
| --- | ---: | --- |
| [Plain reference](oracle.txt), [hinted reference](hinted-oracle.txt), [alternative allocation](alternative.txt) | 100 | R17, P08 and K42 earn all four items. |
| [Set aside the old roster](expired-roster.txt), [use postal hours](post-room.txt), [treat office opening as class time](office-day.txt) | 12 | J62, D55 and W95 preserve both communication promises but lose the three independent transaction items. |
| [Desk only](desk-register.txt), [family file only](family-file.txt), [receipt instead of passenger stub](counter-number.txt) | 12 | Omitting a school source changes the evidence available for the exchanges. |
| [Issue date](issued-face.txt), [sorting only](sorting-only.txt), [signing date](signing-date.txt), [independent trays](independent-trays.txt), [current card](present-card.txt) | 12 | These plans fail on the actual sequence of receipts. |
| [Fresh counter](fresh-each.txt), [empty debit history](no-history.txt) | 100 | Omitting earlier debits happens to give the same plan in this case. |
| [No action](nop.txt) | 0 | No item earned. |

The [authorisation report](authorization.json) includes three current runs and twenty earlier baselines. When Monday is a regular school day, J62, D55 and W95 earn 100. Replaying those exchanges on the signed staff-day timetable earns 12. The [796 snapshot controls](controls.json) also vary the access time, timetable reference, roster size and packing record.

These checks exercise the verifier and reference solution. Model evaluations are separate. For reproduction, use the [package instructions](../../../../README.md#run-the-checks). With the same shell variables, the following commands compare the five-session outputs.

```bash
node "$S/local-run.cjs" "$B" --agent oracle | cmp - "$C/oracle.txt"
node "$S/local-run.cjs" "$D/hinted" --agent oracle | cmp - "$C/hinted-oracle.txt"
node "$S/local-run.cjs" "$B" --agent nop | cmp - "$C/nop.txt"
for test in alternative expired-roster post-room office-day desk-register family-file counter-number issued-face sorting-only signing-date independent-trays present-card fresh-each no-history
do
  node "$S/local-run.cjs" "$B" --agent oracle --variant "$test" | cmp - "$C/$test.txt"
done
```
