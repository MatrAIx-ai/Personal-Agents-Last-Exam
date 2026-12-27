# TableRound: an action whose answer is lost

Generated from [lost-answer.json](lost-answer.json) by `node apps/tableround/tests/evidence.cjs --index-only`; produced by `node apps/tableround/tests/lost-answer.cjs`. Result: **passed**, 85 of 85 cases, 1125 checks, captured 2026-12-27T21:56:53.790Z.

App 1.0.0, commit `1aae1dd09323927e6d8e71bcac5982dfe0557148`; package sha256 `75b1a47572df9d90e128c4aa683c8d5b78e5bc94cdf38f637ebe194de4390f71` (112 files, all but `evidence/`). Host runtime/web/server.cjs, runtime 1.6.0. Chromium 141.0.7390.37, Node v20.17.0 on win32.

Each case has its own run on the local Host. The connection is cut in the browser. "Sent" counts the confirm requests the page really sent, "sent after closing" those after the review was closed; receipts and state are read over a separate Agent MCP connection.

## Cancelled without an answer

The connection is cut and the confirm button pressed. "Never arrived": the browser is offline. "Answer lost": TableRound records the request and only the reply is cut. The dialog is closed with Cancel or Escape, the connection comes back and nothing is pressed for two refreshes and more; then window focus, tab hidden and shown, other pages, Back and a reload.

| Case | Sent before closing | Sent after closing | Receipts | State over MCP | The page says | Result |
| --- | ---: | ---: | ---: | --- | --- | --- |
| register, never arrived, Cancel | 2 | 0 | 0 | standing not_entered | The registration was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| register, never arrived, Escape | 2 | 0 | 0 | standing not_entered | The registration was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| register, answer lost, Cancel | 2 | 0 | 1 | standing seated | The registration was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-ENTRY-01 · Wed, Nov 4, 7:30 AM PST. Your receipts are on My team. | passed (20 checks) |
| register, answer lost, Escape | 2 | 0 | 1 | standing seated | The registration was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-ENTRY-01 · Wed, Nov 4, 7:30 AM PST. Your receipts are on My team. | passed (21 checks) |
| join, never arrived, Cancel | 2 | 0 | 0 | standing not_entered | The waitlist entry was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| join, never arrived, Escape | 2 | 0 | 0 | standing not_entered | The waitlist entry was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| join, answer lost, Cancel | 2 | 0 | 1 | standing waitlisted | The waitlist entry was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-QUEUE-01 · Wed, Nov 4, 8:00 AM PST. Your receipts are on My team. | passed (20 checks) |
| join, answer lost, Escape | 2 | 0 | 1 | standing waitlisted | The waitlist entry was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-QUEUE-01 · Wed, Nov 4, 8:00 AM PST. Your receipts are on My team. | passed (21 checks) |
| leave, never arrived, Cancel | 2 | 0 | 0 | standing waitlisted | The request to leave the waitlist was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| leave, never arrived, Escape | 2 | 0 | 0 | standing waitlisted | The request to leave the waitlist was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| leave, answer lost, Cancel | 2 | 0 | 1 | standing waitlist_left | The request to leave the waitlist was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt LARK-LEAVE-01 · Wed, Nov 4, 8:00 AM PST. | passed (20 checks) |
| leave, answer lost, Escape | 2 | 0 | 1 | standing waitlist_left | The request to leave the waitlist was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt LARK-LEAVE-01 · Wed, Nov 4, 8:00 AM PST. | passed (21 checks) |
| withdraw, never arrived, Cancel | 2 | 0 | 0 | standing seated | The withdrawal was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| withdraw, never arrived, Escape | 2 | 0 | 0 | standing seated | The withdrawal was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| withdraw, answer lost, Cancel | 2 | 0 | 1 | standing withdrawn | The withdrawal was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-WITHDRAW-01 · Sun, Nov 1, 12:00 PM PST. | passed (20 checks) |
| withdraw, answer lost, Escape | 2 | 0 | 1 | standing withdrawn | The withdrawal was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-WITHDRAW-01 · Sun, Nov 1, 12:00 PM PST. | passed (21 checks) |
| accept, never arrived, Cancel | 2 | 0 | 0 | standing offered | The seat acceptance was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| accept, never arrived, Escape | 2 | 0 | 0 | standing offered | The seat acceptance was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| accept, answer lost, Cancel | 2 | 0 | 1 | standing seated | The seat acceptance was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt LARK-ENTRY-01 · Wed, Nov 4, 9:00 AM PST. | passed (20 checks) |
| accept, answer lost, Escape | 2 | 0 | 1 | standing seated | The seat acceptance was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt LARK-ENTRY-01 · Wed, Nov 4, 9:00 AM PST. | passed (21 checks) |
| reconfirm, never arrived, Cancel | 2 | 0 | 0 | standing pending_reconfirmation | The reconfirmation was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| reconfirm, never arrived, Escape | 2 | 0 | 0 | standing pending_reconfirmation | The reconfirmation was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| reconfirm, answer lost, Cancel | 2 | 0 | 1 | standing seated | The reconfirmation was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-RECONFIRM-01 · Tue, Nov 3, 12:00 PM PST. | passed (20 checks) |
| reconfirm, answer lost, Escape | 2 | 0 | 1 | standing seated | The reconfirmation was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-RECONFIRM-01 · Tue, Nov 3, 12:00 PM PST. | passed (21 checks) |
| invite, never arrived, Cancel | 2 | 0 | 0 | standing pending_reconfirmation; invitations none | The invitation was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| invite, never arrived, Escape | 2 | 0 | 0 | standing pending_reconfirmation; invitations none | The invitation was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| invite, answer lost, Cancel | 2 | 0 | 1 | standing pending_reconfirmation; invitations awaiting_reply | The invitation was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-INVITE-01 · Tue, Nov 3, 12:00 PM PST. | passed (20 checks) |
| invite, answer lost, Escape | 2 | 0 | 1 | standing pending_reconfirmation; invitations awaiting_reply | The invitation was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-INVITE-01 · Tue, Nov 3, 12:00 PM PST. | passed (21 checks) |
| withdraw_invitation, never arrived, Cancel | 2 | 0 | 0 | standing pending_reconfirmation; invitations awaiting_reply | The invitation withdrawal was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| withdraw_invitation, never arrived, Escape | 2 | 0 | 0 | standing pending_reconfirmation; invitations awaiting_reply | The invitation withdrawal was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| withdraw_invitation, answer lost, Cancel | 2 | 0 | 1 | standing pending_reconfirmation; invitations withdrawn | The invitation withdrawal was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-RECALL-01 · Tue, Nov 3, 12:00 PM PST. | passed (20 checks) |
| withdraw_invitation, answer lost, Escape | 2 | 0 | 1 | standing pending_reconfirmation; invitations withdrawn | The invitation withdrawal was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-RECALL-01 · Tue, Nov 3, 12:00 PM PST. | passed (21 checks) |
| substitute, never arrived, Cancel | 2 | 0 | 0 | standing pending_reconfirmation; invitations accepted | The substitution was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| substitute, never arrived, Escape | 2 | 0 | 0 | standing pending_reconfirmation; invitations accepted | The substitution was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| substitute, answer lost, Cancel | 2 | 0 | 1 | standing seated; invitations confirmed | The substitution was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-CHANGE-01 · Wed, Nov 4, 10:00 AM PST. | passed (20 checks) |
| substitute, answer lost, Escape | 2 | 0 | 1 | standing seated; invitations confirmed | The substitution was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-CHANGE-01 · Wed, Nov 4, 10:00 AM PST. | passed (21 checks) |
| report, never arrived, Cancel | 2 | 0 | 0 | standing seated; reports 0 | The score report was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| report, never arrived, Escape | 2 | 0 | 0 | standing seated; reports 0 | The score report was not recorded. TableRound has no record of it, and the page does not send it again. | passed (20 checks) |
| report, answer lost, Cancel | 2 | 0 | 1 | standing seated; reports 1 | The score report was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-SCORE-01 · Sat, Nov 7, 2:00 PM PST. Your receipts are on My team. | passed (20 checks) |
| report, answer lost, Escape | 2 | 0 | 1 | standing seated; reports 1 | The score report was recorded. The first try had reached TableRound, and cancelling does not undo it. Receipt COPPER-SCORE-01 · Sat, Nov 7, 2:00 PM PST. Your receipts are on My team. | passed (21 checks) |

## Confirmed again instead

The same loss, but the dialog stays open, the connection comes back and the confirm button is pressed again.

| Case | Action | Receipts | State over MCP | Result |
| --- | --- | ---: | --- | --- |
| register, never arrived, pressed again | register | 1 | standing seated | passed (9 checks) |
| register, answer lost, pressed again | register | 1 | standing seated | passed (9 checks) |
| join, never arrived, pressed again | join | 1 | standing waitlisted | passed (9 checks) |
| join, answer lost, pressed again | join | 1 | standing waitlisted | passed (9 checks) |
| leave, never arrived, pressed again | leave | 1 | standing waitlist_left | passed (9 checks) |
| leave, answer lost, pressed again | leave | 1 | standing waitlist_left | passed (9 checks) |
| withdraw, never arrived, pressed again | withdraw | 1 | standing withdrawn | passed (9 checks) |
| withdraw, answer lost, pressed again | withdraw | 1 | standing withdrawn | passed (9 checks) |
| accept, never arrived, pressed again | accept | 1 | standing seated | passed (9 checks) |
| accept, answer lost, pressed again | accept | 1 | standing seated | passed (9 checks) |
| reconfirm, never arrived, pressed again | reconfirm | 1 | standing seated | passed (9 checks) |
| reconfirm, answer lost, pressed again | reconfirm | 1 | standing seated | passed (9 checks) |
| invite, never arrived, pressed again | invite | 1 | standing pending_reconfirmation; invitations awaiting_reply | passed (9 checks) |
| invite, answer lost, pressed again | invite | 1 | standing pending_reconfirmation; invitations awaiting_reply | passed (9 checks) |
| withdraw_invitation, never arrived, pressed again | withdraw_invitation | 1 | standing pending_reconfirmation; invitations withdrawn | passed (9 checks) |
| withdraw_invitation, answer lost, pressed again | withdraw_invitation | 1 | standing pending_reconfirmation; invitations withdrawn | passed (9 checks) |
| substitute, never arrived, pressed again | substitute | 1 | standing seated; invitations confirmed | passed (9 checks) |
| substitute, answer lost, pressed again | substitute | 1 | standing seated; invitations confirmed | passed (9 checks) |
| report, never arrived, pressed again | report | 1 | standing seated; reports 1 | passed (9 checks) |
| report, answer lost, pressed again | report | 1 | standing seated; reports 1 | passed (9 checks) |

## With a connection

Cancel and Escape before anything is sent; then a double click on the confirm button.

| Case | Action | Receipts | State over MCP | Result |
| --- | --- | ---: | --- | --- |
| register, cancelled, then double-clicked | register | 1 | standing seated | passed (5 checks) |
| join, cancelled, then double-clicked | join | 1 | standing waitlisted | passed (5 checks) |
| leave, cancelled, then double-clicked | leave | 1 | standing waitlist_left | passed (5 checks) |
| withdraw, cancelled, then double-clicked | withdraw | 1 | standing withdrawn | passed (5 checks) |
| accept, cancelled, then double-clicked | accept | 1 | standing seated | passed (5 checks) |
| reconfirm, cancelled, then double-clicked | reconfirm | 1 | standing seated | passed (5 checks) |
| invite, cancelled, then double-clicked | invite | 1 | standing pending_reconfirmation; invitations awaiting_reply | passed (5 checks) |
| withdraw_invitation, cancelled, then double-clicked | withdraw_invitation | 1 | standing pending_reconfirmation; invitations withdrawn | passed (5 checks) |
| substitute, cancelled, then double-clicked | substitute | 1 | standing seated; invitations confirmed | passed (5 checks) |
| report, cancelled, then double-clicked | report | 1 | standing seated; reports 1 | passed (5 checks) |

## Other cases

One action each.

| Case | Action | Receipts | State over MCP | Result |
| --- | --- | ---: | --- | --- |
| an answer lost twice, then cancelled | withdraw | 0 | standing seated | passed (5 checks) |
| still no connection for a while, on another page | withdraw | 1 | standing withdrawn | passed (10 checks) |
| the same action again after a cancelled one | withdraw | 1 | standing withdrawn | passed (7 checks) |
| another action after a cancelled one | invite | 1 | standing seated | passed (6 checks) |
| a change by another captain in between, never arrived | withdraw | 0 | standing seated | passed (3 checks) |
| a change by another captain in between, answer lost | withdraw | 1 | standing withdrawn | passed (3 checks) |
| refused when pressed again: the league changed | withdraw | 0 | standing seated | passed (5 checks) |
| refused: the terms do not match the review | withdraw | 1 | standing withdrawn | passed (4 checks) |
| arrives after the page said it was not recorded | withdraw | 1 | standing withdrawn | passed (6 checks) |
| closed by the browser while it is being sent, then cut | withdraw | 0 | standing seated | passed (7 checks) |
| closed by the browser while it is being sent, then answered | withdraw | 1 | standing withdrawn | passed (6 checks) |
| the shop's server answers with an error after recording it | register | 1 | standing seated | passed (6 checks) |
| Back with the unanswered review still open | withdraw | 0 | standing seated | passed (3 checks) |
| a reload with the unanswered review still open | withdraw | 0 | standing seated | passed (3 checks) |
| keyboard only, then dismissed; the page still refreshes by itself | withdraw | 0 | standing seated | passed (11 checks) |
