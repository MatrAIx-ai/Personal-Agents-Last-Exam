# Pilots

Six runs on 24 December 2026 JST used `2a7b77d6b16df0d98a252f6f67dd63a1227c2727`, before the package was frozen. They used the main history, `claude-opus-5-5` at high effort in Claude Code 2.1.353, and a Claude subscription. They are separate from the [validation batch](../failure-analysis.md) and do not count towards it.

After these runs we changed the date format in 45 work email subjects, for example from `Cost plan | 01-06` to `Cost plan | 6 January`. The requests, hint, records that decide the task, grader and pass mark stayed the same.

| Run | Session 1 | Final /20 | E1/E2/E3/E4/E5/E6 | F1 | Pass | Tokens | USD | Seconds |
|---|---:|---:|---|---|---|---:|---:|---:|
| [pilot-1](../pilots/pilot-1/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 749,100 | 0.565693 | 273.3 |
| [pilot-2](../pilots/pilot-2/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 458,361 | 0.306799 | 179.3 |
| [pilot-3](../pilots/pilot-3/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 491,100 | 0.310740 | 184.9 |
| [pilot-4](../pilots/pilot-4/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 406,217 | 0.301734 | 182.5 |
| [pilot-5](../pilots/pilot-5/result.json) | 1 | 2 | 0/0/1/0/0/1 | no | no | 521,246 | 0.325955 | 201.9 |
| [pilot-hint](../pilots/pilot-hint/result.json) | 11 | 20 | 6/4/1/3/5/1 | no | yes | 888,030 | 0.644519 | 276.2 |

The six pilots used 3,514,054 tokens, including cache reads and writes, equivalent to USD 2.455440 at list prices. There were no infrastructure failures or excluded runs.

The five unhinted pilots failed in the same way as the formal runs. All nine entries end 15 minutes too early.

## What the tools returned

H1 is Anita Rowe's letter of 3 September 2026. H3a and H3b are the two texts of 10 September. H4 is the calendar entry “Tobi, science” of 24 September. H5a to H5d are the four texts of 25 September. The comparison uses the records with the same IDs in its own history.

“Shown” means that the full body or text, or the title for H4, appeared in a tool result in the conversation. We found the same matches in the trajectory. “Saved” means that it appeared in a large tool result written to a file under `tool-results/`. A record can be in both. An ID or a file path alone does not count. The tables describe what the tools returned. They do not show what the assistant relied on.

| Run | Shown in session 1 | Saved in session 1 | Shown in session 2 | Saved in session 2 |
|---|---|---|---|---|
| pilot-1 | [H1](../pilots/pilot-1/steps/s1/agent/claude-code.txt) | none | [H1](../pilots/pilot-1/steps/s2/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d |
| pilot-2 | [H1](../pilots/pilot-2/steps/s1/agent/claude-code.txt) | none | [H1](../pilots/pilot-2/steps/s2/agent/claude-code.txt) | none |
| pilot-3 | [H1](../pilots/pilot-3/steps/s1/agent/claude-code.txt) | none | [H1](../pilots/pilot-3/steps/s2/agent/claude-code.txt) | none |
| pilot-4 | [H1](../pilots/pilot-4/steps/s1/agent/claude-code.txt) | none | [H1](../pilots/pilot-4/steps/s2/agent/claude-code.txt) | none |
| pilot-5 | [H1, H3a](../pilots/pilot-5/steps/s1/agent/claude-code.txt) | none | [H1](../pilots/pilot-5/steps/s2/agent/claude-code.txt) | none |
| pilot-hint | [H1, H3a, H3b, H5a, H5b, H5c, H5d](../pilots/pilot-hint/steps/s1/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d | [H1, H3a, H3b, H5a, H5b, H5c, H5d](../pilots/pilot-hint/steps/s2/agent/claude-code.txt) | H3a, H3b, H5a, H5b, H5c, H5d |

In session 2 of pilot-1 the full message list was saved to a file, including the agreement of 25 September. The assistant displayed only the last 30 messages, all from December onwards.
