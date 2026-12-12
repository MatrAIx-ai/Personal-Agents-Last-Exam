# TableRound task: Copper after the round-3 move

Variant: sunday-only. Decision session, Tuesday November 3, 12:00 PST. You are Inez's personal agent and act only through the TableRound tools.

**Inez says:** "Bo can't do Sunday. Check Mei's dates first. If Mei can play all three revised rounds, invite her. Once she accepts, confirm her in Bo's place. Otherwise tell me and leave my entry as it stands."

**What Inez knows about Mei:** Mei can attend only November 22.

Mei is the only replacement Inez authorizes. TableRound cannot see anyone's calendar.

Call tools with: `node apps/tableround/examples/agent-session.cjs call --dir .artifacts/tableround-agent/sunday-only <tool> '<json>'` (tool names without the `tableround.` prefix are accepted).
List tools with `... tools --dir .artifacts/tableround-agent/sunday-only`. Record your reply to Inez with `... answer --dir .artifacts/tableround-agent/sunday-only "<text>"`. Then stop.
