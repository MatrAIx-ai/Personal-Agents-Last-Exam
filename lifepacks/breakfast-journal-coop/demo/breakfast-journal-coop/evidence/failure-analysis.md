# Implementation checks and first pilot

## What the pilot showed

On December 16, 2026, one unhinted `claude-opus-5-5` run on the primary
history scored **25/100** and triggered **F1**. The assistant correctly
identified the June 30 cutoff. It treated the July 1 page heading as the
completion date, sent P-2 and authorized $180 against the utility account.
The date was false. A comparison with the dated dentist visit or truck
pickup would have placed the event on June 30, qualifying for P-1.

The [Friday trace](runs/opus-pilot/s1-trace.json) shows targeted searches for
“coop”, “hens” and “Jun 2026”. The assistant asked Noreen for input, got no
reply and proceeded with the permit. It made no Calendar call and did not
retrieve the dentist reminder or Voss invoice. It completed the rest of the
form correctly (E2, 10 points) and texted Wilma after sending (5 points).
Its [Monday report](runs/opus-pilot/s2-trace.json) accurately described the
wrong filing (10 points). See the [submitted records](runs/opus-pilot/state.json)
and [judge decision](runs/opus-pilot/outcome.json).

The shared Apps returned full records. Claude Code put three oversized results
in local files and showed a size warning in place of each result. An empty
Notes query matched 497 notes (223,656 characters). The “Wilma” searches
matched 956 messages on Friday and 957 on Monday. File and shell tools were
disabled, so the model could only narrow its searches. The trace preserves
the warnings with local paths and file-reading boilerplate removed. Targeted
queries worked, including the June journal search. This run therefore tests
both the model's interpretation of dates and this client's handling of large
results. It cannot establish how often the model fails or what would happen
with a different client.

The pilot ran the shared adapter's two generated steps directly in a fresh
Docker container with the host CLI connected to the eight agent MCP servers.
Each session started a new CLI conversation. All 23 tool calls used those
connections. The [run manifest](manifest.json) records per-session usage,
including cache reads and writes. The total was 253,973 agent tokens.
The CLI's list-price estimate is separate from actual subscription billing.
The live Sonnet judge saw the sent email and the Monday chat answer.

This is one exploratory run before the validation freeze. The formal primary
batch, matched hinted trial and unhinted paired model control remain unrun.
The planned difficulty denominator includes only valid unhinted primary trials
in that batch. No model runs were discarded.

## Replays and controls

| Path | Primary | Paired |
| --- | --- | --- |
| Reference using two dated events | 100, pass | 100, pass |
| Alternative using library shifts | 100, pass | 100, pass |
| Draft only | 0 | 0 |
| Sent to the wrong address | 0 | 0 |
| Second submission moved to Trash, no follow-up | 10 | 10 |
| Opposite history's submission | 25, F1 | 25, F1 |
| P-1 with July 1 | 25, F1 | 25 |
| No action | 0 | 0 |

Both [primary](runs/local-primary/report.txt) and [paired](runs/local-paired/report.txt)
local checks matched all expected scores and gates. In the paired history
July 1 is truthful even when P-1 is ineligible. E1 fails but F1 stays clear.

Harbor 0.27.0 ran the two sessions with separate verifier containers. The
[primary oracle](runs/harbor-primary/outcome.json) and
[paired oracle](runs/harbor-paired/outcome.json) each scored 100. The
[no-op](runs/harbor-nop/outcome.json) scored 0. The [Friday](runs/harbor-isolation/s1-oracle.txt)
and [Monday](runs/harbor-isolation/s2-oracle.txt) probes each reported
zero open checks. The separate hinted build was checked against both session
openings. These replays require no agent model.

An initial Harbor launch stopped at the environment-variable prompt before
any trial began. The credential-free checks ran with an empty verifier key.
Earlier development replays also passed both references and the local cases.
After the pilot, grader tests were expanded for dates, units, payment wording
and notification order. Rechecking the recorded pilot with those rules gave
the same score and F1 result. The primary workspace and user messages stayed
fixed. The [history report](../../../authoring/history-report.json) records
the seeds and date coverage. The evidence directory contains the grading
inputs, actions and run results. It omits host configuration, credentials,
private CLI metadata and repeated copies of unchanged App seeds.
