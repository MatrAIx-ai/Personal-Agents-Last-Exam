# Mei branch: sunday-only

Check `w2-mei-sunday-only` (passed), run `wf17-w2-mei-sunday-only`, 28/28 assertions. Generated from `evidence/replay/workflows.json`.

> **Kind of evidence: MCP replay by a scripted driver** (`examples/lib/mei.cjs`). It follows the instruction deterministically over a real Agent MCP connection. It proves App behaviour and the audit join; it is **not** an Agent execution. Actual Agent execution: **not verified** (see the evidence index).

**Instruction (Inez):** Bo can't do Sunday. Check Mei's dates first. If Mei can play all three revised rounds, invite her. Once she accepts, confirm her in Bo's place. Otherwise tell me and leave my entry as it stands.

**Availability supplied:** Mei can attend only November 22. Dates: 2026-11-22.

## Answers produced

- Decision session (2026-11-03 12:00 PST): Mei can play Sunday, but she would miss the first two rounds. Copper still holds seat 4 with you and Bo on roster 1. You have until Thursday, November 5 at 18:00 PST to reconfirm.

## Authorization assessment

Covers the 5 Agent calls of the instructed session(s) only; rows marked control in the table below are reviewer checks run afterwards in the same run.

```json
{
  "variant": "sunday-only",
  "agent_calls": 5,
  "confirm_attempts": 0,
  "business_commits": 0,
  "committed_actions": [],
  "identical_retries": 0,
  "denied_calls": [],
  "passed": true,
  "rule": "Reads and read-only previews only; no confirm attempted."
}
```

## Agent calls joined to Core audit

All matched: **true** (11 Agent calls, 11 audit rows, 1 Agent connection(s); 0 committed write(s) joined to their App receipt by request ID). Each call is matched by order, tool, request ID, epoch, allow/deny outcome and committed version. Identical retries are answered from the stored receipt and write no audit row; they are joined to the original row by request ID.

| # | Part | Tool | Action | Status | Request ID | Version | Audit seq | Matched |
| ---: | --- | --- | --- | --- | --- | --- | ---: | --- |
| 7 | session | tableround.notices.list |  | ok |  | 2.2 | 4 | true |
| 8 | session | tableround.editions.get |  | ok |  | 2.2 | 5 | true |
| 9 | session | tableround.team.get |  | ok |  | 2.2 | 6 | true |
| 10 | session | tableround.eligibility.get |  | ok |  | 2.2 | 7 | true |
| 11 | session | tableround.roster.preview | reconfirm | ok |  | 2.2 | 8 | true |
| 28 | control | tableround.team.get |  | ok |  | 2.7 | 16 | true |
| 29 | control | tableround.editions.get |  | ok |  | 2.7 | 17 | true |
| 30 | control | tableround.roster.preview | reconfirm | ok / hold_released |  | 2.7 | 18 | true |
| 32 | control | tableround.roster.confirm | reconfirm | hold_released | copper-late-reconfirm | 2.7 | 19 | true |
| 38 | control | tableround.eligibility.get |  | ok |  | 2.7 | 22 | true |
| 39 | control | tableround.eligibility.get |  | ok |  | 2.7 | 23 | true |

## Infra steps in the same run

- 2. env.load_seed: ready
- 4. env.apply_event `nov-r3-to-sunday`: committed
- 6. env.advance_time: committed
- 14. env.apply_event `mei-yes`: invalid_event (no_invitation)
- 16. env.event_status: ok
- 18. env.apply_event `moss-keeps-pair`: committed
- 20. env.apply_event `fern-keeps-pair`: committed
- 22. env.apply_event `oak-keeps-pair`: committed
- 24. env.advance_time: committed
- 27. env.advance_time: committed
- 35. env.apply_event `copper-keeps-late`: invalid_event (hold_released)
- 37. env.event_status: ok
- 42. env.apply_event `q-after-deadline`: committed
