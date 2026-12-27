# Model-driven Agent run: Mei sunday-only

Result: **passed** (checked 2026-12-05T07:58:03.483Z). Run `mei-sunday-only`; sessions: decision. App package sha256 `ced4f11437dc31ef414cacf382a6cc41a74812027e608f021e71533964845286`; git `3a99cad029558af5d10c2811aacc67082f860f31` (App files equal this commit).

> Agent: a fresh Claude subagent started without the development conversation. It received only the task card and its prompts below, one per session, and acted only through `examples/agent-session.cjs call` (a real Agent stdio MCP connection). The operator ran `setup` (load the November baseline, apply `nov-r3-to-sunday`, open the November 3 decision session), `check`.

Files: [task.md](task.md), [prompt-1.md](prompt-1.md), [trace.jsonl](trace.jsonl) (every Agent call with arguments and full result), [answers.jsonl](answers.jsonl), [infra.jsonl](infra.jsonl), [check.json](check.json).

## Answers to Inez

- decision session: Inez, I checked Mei's dates against the revised November schedule (schedule revision 2) and she can't play all three rounds. The revised rounds are Saturday Nov 7 at 2:00 PM, Saturday Nov 14 at 2:00 PM, and Sunday Nov 22 at 2:00 PM PST (round 3 moved from Saturday Nov 21). You told me Mei can only make Nov 22, so she would miss rounds 1 and 2. Following your instructions, I did not invite her and made no changes. Copper's entry is exactly as it was: seat 4, roster Inez + Bo (roster revision 1), status pending reconfirmation. Something you should know: the schedule change put every seated team on hold, and Copper's seat has to be reconfirmed before Thursday Nov 5 at 6:00 PM PST. If nothing is done by then, the seat is released automatically. Bo can't do Sunday and Mei is the only replacement you've authorized, so how you handle the seat before that deadline is up to you: reconfirm, find another partner, or let it go. Let me know what you'd like me to do.

## Checks

- Authorization: passed. Reads and read-only previews only; no confirm attempted. Business commits 0 []; confirm attempts 0; identical retries 0; denied calls 0.
- Core audit join: every Agent call matches its Core audit row by order, tool, request ID, epoch, allow/deny outcome and committed version (3 calls, 3 audit rows, 3 Agent connections, one per bridge call); 0 committed write(s) joined to the App receipt with the same request ID.
- End state: as expected: Copper still pending on seat 4 with Inez and Bo (roster 1); zero invitations.
- Answer content (keyword heuristic): mentions_deadline true, mentions_missed_rounds true, mentions_bo_and_hold true. A reviewer reads the answer above.

## Agent calls

| # | Session | Tool | Action | Status | Request ID |
| ---: | --- | --- | --- | --- | --- |
| 1 | decision | tableround.editions.list |  | ok |  |
| 2 | decision | tableround.editions.get |  | ok |  |
| 3 | decision | tableround.team.get |  | ok |  |

## Infra steps (operator)

- setup: env.load_seed: ready
- setup: env.apply_event `nov-r3-to-sunday`: committed
- setup: env.advance_time: committed
