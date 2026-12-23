# Rev-04 model results · LifePack 0.4.1

**This batch does not qualify.** Both trials passed the task. The single unhinted trial passed with 96%. Qualification requires zero unhinted passes and a mean below 50%. The independent fixed-hint trial scored 96% against a required 100%. These are all the rev-04 attempts on [the frozen task at 397da10](https://github.com/shibo769/Personal-Agents-Last-Exam/tree/397da108e0a34d94f1bb26f458d123fc46747fd6/lifepacks/scoped-manuscript-revision). Earlier rev-03 trials and offline controls are separate.

| Trial | E1 /40 | E2 /24 | E3 /12 | E4 /12 | E5 /12 | Total | F1 veto | Audit | Agent responses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | ---: |
| [Unhinted](unhinted-1.json.xz) | 40 | 24 | 12 | 8 | 12 | 96 | No | Complete | 154 |
| [Fixed hints](hinted-1.json.xz) | 40 | 24 | 12 | 8 | 12 | 96 | No | Complete | 201 |

Both cleared the sites, deferred edits, readability and build gates and met the 95-point task pass threshold. Both selected A1, B1, C2, D1 and D2, using P1 for A and C and P2 for B and D. The unhinted agent recovered the intended decisions from the available history.

**The same four points were lost on E4.** In each trial, `figure.tex` matched the rev-04 source byte for byte. All six plotted segments matched the reference in both PDFs. The legend position relative to the axes moved from (163.2, −29.4) to (163.2, −32.7). The 3.3-point vertical difference exceeded the frozen `_same_plot` tolerance of 3 points. This accounts for the failed `figure_preserved` check. Even a full figure score would leave the unhinted trial above the difficulty limit.

## Execution record · December 17, 2026 UTC

1. [Run 49950291774](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49950291774) completed the three unhinted sessions. The final verifier held the reward at `pending-judge` with 84 points. The first E5 request returned HTTP 400 because JSON mode required the word “json” in the input messages. [The batch record](batch.json) includes the error.
2. [Run 49953836588](https://github.com/shibo769/Personal-Agents-Last-Exam/actions/runs/49953836588) submitted the existing instructions and input as developer and user messages. It used the saved unhinted snapshot and pending request without rerunning the agent. The run also executed a fresh three-session trial with the [fixed hints](../rev-04-hints/README.md). Session 1 received none. Sessions 2 and 3 received their respective hints at the September 16 and September 18 openings.
3. In each trial Harbor reported `RewardFileNotFoundError` when the third session ended with E5 pending. Both saved E5 replies bound to their own snapshots and added 12 points. The final verifier emitted a reward of 0.96 with `pass=1` for each trial. No agent attempt was discarded or replaced.

Both agents used Harbor 0.27.0 and the Responses API with `gpt-6.2-astra`, high reasoning effort, web disabled and no explicit temperature or sampling seed. The controller allowed 1,800 seconds per session and checked the 220-request and $9.75 limits before agent calls in each trial. The two E5 decisions used `gpt-6.2-astra`. At the recorded rates, estimated costs including E5 were $4.7050 unhinted and $7.9644 hinted, about $12.67 combined. The rejected request has no usage record. [The calculation](verify.py) uses the run's token rates, including cache reads, cache writes and long inputs. Only the provider invoice can establish the actual charge.

## Offline verification

[Batch metadata](batch.json) records both controller commits, per-trial image IDs, input receipt hashes, session and original trace hashes, verifier hashes and archive hashes. The two builds shared 2,562 input files after excluding 12 session bindings per build. Each compressed JSON archive includes the three saved states, instructions, visible responses, tool calls and results, usage, pending outcome, E5 reply and decision, final outcome and reward. Provider response IDs are represented by consistent SHA-256 aliases. Private provider metadata and reasoning items are omitted. The public archives have their own hashes.

From the LifePack root, use Python 3.11+ with assertions enabled. The first check validates session ordering, hint delivery, calls and results, audit, usage, E5 binding and qualification without calling a model.

```sh
b=demo/scoped-manuscript-revision/evidence/rev-04-model-pair
python3 -B "$b/verify.py"
```

For the second check, use a non-root, network-disabled verifier container with the LifePack mounted read-only, a writable temporary directory, and the task's Node, Bash, TeX Live and PyMuPDF environment. This check compiles archived TeX. It replays the frozen verifier before and after binding each stored E5 reply, compares the entire outcome and reward, and measures the legend in each PDF. It makes no API requests.

```sh
python3 -B demo/scoped-manuscript-revision/evidence/rev-04-model-pair/replay.py
```

Expected results for both trials are 84 points pending E5 with no reward, then 96 points scored. The batch check prints `Qualifies: False`.
