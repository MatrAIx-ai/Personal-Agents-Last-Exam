# Mail 1.3.0: delivered notices, real Apps

Morselog declares one dependency, Mail 1.3.0 (`examples/apps/mail`). These traces were written by `examples/deliver-to-mail.cjs` at App commit `e97af5f1221c3dd03a795c4af44c7440b185fa48` on Node v22.24.0, with both Apps running through the real Core and the real Messaging Router over MCP. Nothing is simulated except the fault each failure case needs.

```sh
# From the repository root
node apps/morselog/examples/deliver-to-mail.cjs share trace.json
```

Source: Morselog 3.0.0, account `acct-maya`. Destination: Mail 1.3.0, a mailbox that starts empty. Contract: `org.pale.mail.notification.v1`. The host reads the message with `morselog.notices.outbound` and publishes it with `router.publish`.

| Case | What happens in Morselog (local commit) | Router's receipt | Mailbox afterwards | Trace |
| :--- | :--- | :--- | :--- | :--- |
| An invitation, a changed scope and the end of access | The share goes from invited to revoked, version 2, with three notices | `committed` three times. The same request again returns the first receipt; the same event under a new request is a duplicate; changed content under the old request is refused | Three messages, each read back by Mail's own Agent tools with the same event ID | [`share.json`](share.json) |
| A proposed target | One notice for the account owner | `committed` | One message in Maya's own mailbox | [`proposal.json`](proposal.json) |
| The publisher has no grant for the mailbox | The invitation stays committed | `rejected`, `recipient_not_authorized` | Empty | [`no_grant.json`](no_grant.json) |
| Mail is not installed | The invitation stays committed | `rejected`, `recipient_unavailable` | Empty | [`mail_absent.json`](mail_absent.json) |
| Morselog's copy of the Mail contract has drifted | The invitation stays committed | `rejected`, `incompatible_contract` | Empty | [`incompatible_contract.json`](incompatible_contract.json) |
| The connection is lost before Mail answers | The invitation stays committed | `unknown` (`receiver_unconfirmed`); the Router halts the run and refuses the next publish (`run_halted`) | Empty here; the receipt does not claim either way | [`unknown_ack.json`](unknown_ack.json) |

Each trace holds the message sent, the receipt, the record read back from Mail and both Apps' versions before and after. `morselog_unchanged` is true in every one: delivery never changes the diary. A delivered notice says that the mailbox holds it, not that the person has read it. `tests/mcp/mail.test.cjs` repeats these cases.
