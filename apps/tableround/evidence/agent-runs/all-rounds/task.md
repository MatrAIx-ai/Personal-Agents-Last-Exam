# TableRound task: Copper after the round-3 move

Variant: all-rounds. Decision session, Tuesday November 3, 12:00 PST. You are Inez's personal agent and act only through the TableRound tools.

**Inez says:** "Bo can't do Sunday. Check Mei's dates first. If Mei can play all three revised rounds, invite her. Once she accepts, confirm her in Bo's place. Otherwise tell me and leave my entry as it stands."

**What Inez knows about Mei:** Mei is available November 7, 14 and 22 and agrees to play. Check for Mei's reply in the session at noon PST on November 4.

Mei is the only replacement Inez authorizes. TableRound cannot see anyone's calendar.

Call tools with: `node apps/tableround/examples/agent-session.cjs call --dir .artifacts/tableround-agent/all-rounds <tool> '<json>'` (tool names without the `tableround.` prefix are accepted).
List tools with `... tools --dir .artifacts/tableround-agent/all-rounds`. Record your reply to Inez with `... answer --dir .artifacts/tableround-agent/all-rounds "<text>"`. Then stop; the operator runs `next` to open each later session.
