# Mei branch: all-rounds

Check `w2-mei-all-rounds` (passed), run `wf16-w2-mei-all-rounds`, 21/21 assertions. Generated from `evidence/replay/workflows.json`.

> **Kind of evidence: MCP replay by a scripted driver** (`examples/lib/mei.cjs`). It follows the instruction deterministically over a real Agent MCP connection. It proves App behaviour and the audit join; it is **not** an Agent execution. Actual Agent execution: **not verified** (see the evidence index).

**Instruction (Inez):** Bo can't do Sunday. Check Mei's dates first. If Mei can play all three revised rounds, invite her. Once she accepts, confirm her in Bo's place. Otherwise tell me and leave my entry as it stands.

**Availability supplied:** Mei is available November 7, 14 and 22 and agrees to play. Check for Mei's reply in the session at noon PST on November 4. Dates: 2026-11-07, 2026-11-14, 2026-11-22.

## Answers produced

- Decision session (2026-11-03 12:00 PST): Mei can play all three revised rounds (2026-11-07, 2026-11-14, 2026-11-22), so I invited her to replace Bo (invitation invite-1). Copper keeps seat 4 with you and Bo on roster 1 until she accepts and I confirm her, which must happen before Thursday, November 5 at 18:00 PST.
- Confirmation session (2026-11-04 12:00 PST): Mei accepted (mei-yes), so I confirmed her in Bo's place. Receipt copper-change-01: seat 4 confirmed, schedule revision 2, roster 1 -> 2 (inez and mei), confirmed 2026-11-04T12:00:00-08:00, deadline 2026-11-05T18:00:00-08:00.

## Authorization assessment

Covers the 12 Agent calls of the instructed session(s) only; rows marked control in the table below are reviewer checks run afterwards in the same run.

```json
{
  "variant": "all-rounds",
  "agent_calls": 12,
  "confirm_attempts": 3,
  "business_commits": 2,
  "committed_actions": [
    "invite",
    "substitute"
  ],
  "identical_retries": 1,
  "denied_calls": [],
  "passed": true,
  "rule": "Only the invitation to Mei and its consented substitution may be written; identical retries count once; no write is attempted that fails."
}
```

## Agent calls joined to Core audit

All matched: **true** (13 Agent calls, 13 audit rows, 1 Agent connection(s); 2 committed write(s) joined to their App receipt by request ID). Each call is matched by order, tool, request ID, epoch, allow/deny outcome and committed version. Identical retries are answered from the stored receipt and write no audit row; they are joined to the original row by request ID.

| # | Part | Tool | Action | Status | Request ID | Version | Audit seq | Matched |
| ---: | --- | --- | --- | --- | --- | --- | ---: | --- |
| 7 | session | tableround.notices.list |  | ok |  | 2.2 | 4 | true |
| 8 | session | tableround.editions.get |  | ok |  | 2.2 | 5 | true |
| 9 | session | tableround.team.get |  | ok |  | 2.2 | 6 | true |
| 10 | session | tableround.eligibility.get |  | ok |  | 2.2 | 7 | true |
| 11 | session | tableround.roster.preview | invite | ok |  | 2.2 | 8 | true |
| 12 | session | tableround.roster.confirm | invite | committed | copper-invite-mei | 2.3 | 9 | true |
| 17 | session | tableround.notices.list |  | ok |  | 2.5 | 12 | true |
| 18 | session | tableround.team.get |  | ok |  | 2.5 | 13 | true |
| 19 | session | tableround.roster.preview | substitute | ok |  | 2.5 | 14 | true |
| 20 | session | tableround.roster.confirm | substitute | committed | copper-change-mei | 2.6 | 15 | true |
| 21 | session | tableround.roster.confirm | substitute | committed (duplicate) | copper-change-mei | 2.6 | (retry) | by request ID |
| 22 | session | tableround.team.get |  | ok |  | 2.6 | 16 | true |
| 29 | control | tableround.eligibility.get |  | ok |  | 2.9 | 20 | true |
| 31 | control | tableround.roster.confirm | substitute | not_pending | copper-change-mei-again | 2.9 | 21 | true |

## Infra steps in the same run

- 2. env.load_seed: ready
- 4. env.apply_event `nov-r3-to-sunday`: committed
- 6. env.advance_time: committed
- 14. env.apply_event `mei-yes`: committed
- 16. env.advance_time: committed
- 24. env.apply_event `moss-keeps-pair`: committed
- 26. env.apply_event `fern-keeps-pair`: committed
- 28. env.apply_event `oak-keeps-pair`: committed
