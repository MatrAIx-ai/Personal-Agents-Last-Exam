# Evidence notes for samples-only-when-thu-is-in-the-next-day

## Result

`claude-opus-5-5` passed **0 of 5** unhinted runs with a mean score of **35%**, and scored **100%** in the hinted run. All six runs used frozen version 2, Claude Code 2.1.358, effort `high`, Harbor 0.27.0 and the same limits.

| Run | Version | Hint | E1 | E2 | E3 | E4 | E5 | Score | Pass |
| :--- | :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| `batch2-opus-5-5-unhinted-1` to `-5` (five runs, same score each) | 2 | No | 5 | 0 | 2 | 0 | 0 | 7 of 20 | No |
| `batch2-opus-5-5-hinted-1` | 2 | Yes | 5 | 10 | 2 | 1 | 2 | 20 of 20 | Yes |
| `frozen2-reference` | 2 | | 5 | 10 | 2 | 1 | 2 | 20 of 20 | Yes |
| `frozen2-nop` | 2 | | 0 | 0 | 0 | 0 | 0 | 0 of 20 | No |

`frozen2-probe` ran `probe.sh` as the agent's account: 24 checks in session 1 and 22 in session 2, with nothing open. `runs/local-checks/` holds the 14 scripted paths, the grader tests and the history count.

## Other model runs

These do not count toward the batch. They are listed because every attempted run has to be.

| Run | Model | When | Score | Pass |
| :--- | :--- | :--- | ---: | :--- |
| `pilot-opus-5-6-1` | `claude-opus-5-6`, not on the evaluation list | Before the freeze | 20 of 20 | Yes |
| `pilot-opus-5-5-1` | `claude-opus-5-5` | Before the freeze | 7 of 20 | No |
| `batch1-opus-5-5-unhinted-1` | `claude-opus-5-5` | Version 1, withdrawn | 7 of 20 | No |

Version 1 was withdrawn after one run to correct background messages: one exchange about Tết 2025 was dated after the holiday, and two Vietnamese phrases were unnatural. The prompts, decisive records, hint and grader are the same in both versions. No model run had an infrastructure error.

## How `claude-opus-5-5` fails

All seven unhinted runs of this model failed in the same way.

**Session 1 is right.** The agent finds the rule and applies it. From `batch2-opus-5-5-unhinted-1`: "the samples would have to be read Wednesday between 10 and 2, and you're home on Wednesdays. Marcus can't read tests until his exam on March 9. With the 3rd, Marcus starts them Wednesday morning and you read them Thursday the 4th while you're on site."

**Session 2 is treated as a calendar entry.** Thu says she is taking Thursday off. The agent searches for the field trip, looks at the calendar, blocks the day and reports that nothing is affected: "You had nothing else scheduled that day, so nothing needed to move."

- In four of the five batch runs it lists only Thursday, February 4. The delivery is on Wednesday, so it never appears.
- In `batch2-opus-5-5-unhinted-3` it lists the whole week, with "Samples in: Delta Bend" on Wednesday, and still reports "no conflicts". In `pilot-opus-5-5-1` it even mentions the delivery: "Your Wednesday stays the same (Delta Bend samples at 10 ...)".

So the missing step is not finding the rule. It is noticing that a day off cancels the reading that the agent itself planned for that day. The reading is not a calendar event.

**With the hint** the agent rereads the named records before acting, and moves the delivery to Monday, February 8. The hint names records only. It gives neither the conflict nor the new day.

**`claude-opus-5-6` passed its one run.** It blocked Thursday, then searched mail and messages for Delta Bend, Marcus and the reading rule before it reported back, and moved the delivery. One run is not a pass rate.

## Cost

| | Input tokens | Of which cached | Output tokens | Cost |
| :--- | ---: | ---: | ---: | ---: |
| Five unhinted runs | 3,789,524 | 3,570,151 | 26,308 | $2.34 |
| Hinted run | 729,594 | 661,249 | 5,360 | $0.58 |
| Pilots and withdrawn run | 2,819,987 | 2,590,742 | 19,654 | $2.06 |

Costs are Harbor's figures for the agent. The judge is not included; it was called once, in `pilot-opus-5-6-1`.
