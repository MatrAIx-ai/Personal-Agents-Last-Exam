# Application evidence

The task uses the registered Mail 1.3.0, Notes 1.0.0 and Files 1.0.0 tools and the adapter's chat channel. For source revisions and hashes see the root package manifest. The session script and fixtures are the only inputs. There are no external accounts, simulated interactive replies, uploaded attachments or GUI actions.

| Workflow | Account and interface | Evidence and outcome |
|---|---|---|
| Signed terms and leave | notes-mira, notes.list/get and mail-mira, mail.search/get | [Search probes](checks/discovery.json) confirm the leave note is visible. Searching Mail for `weekly` or `Operations` returns all four October thread messages. Each reservation ID (`CD-64` or `AS-37`) returns three of them, the October 8 orders, October 21 signed transfer and October 27 draft. The October 1 instruction contains neither ID. The reference branches on the signed term. [Third-release control](checks/counterfactual.txt) |
| Timing and files | files-mira, files.list/get/read | Both sessions retain the same four-row CSV. [Exact calculations](checks/exact.txt) and [history source hashes](checks/history.json) establish the date and byte inputs. |
| Internal mail | mail-mira, mail.draft.create/update and mail.send | [Morning snapshot](runs/harbor-reference/s1/state.json.gz) stores draft-1 through draft-3 sent to Rowan, Inez and Sol. [Second snapshot](runs/harbor-reference/s2/state.json.gz) adds draft-4 and draft-5 for Inez and Sol. Inspect the app audit, receipts and final message objects. |
| Private decision | person-mira, chat.send | s2-a1 in the [cumulative outcome](runs/harbor-reference/s2/outcome.json) has the signed mix and budget. The assistant's ordinary final text never reaches the user. |
| Permission and transfer | Fresh agent account, separate verifier | [First](runs/harbor-probe/s1/oracle.txt) and [second](runs/harbor-probe/s2/oracle.txt) isolation results. Both snapshots checked against the verifier inputs. No wrong-recipient business confirmation is inferred. |
| Negative and retry checks | Disposable application state | [Requests and replies](checks/integration.json). Stale version and invalid draft patch rejected, then a valid edit delivered once. Repeating the same send request leaves the version unchanged with one sent record. No Files or Notes mutations. Only read tools are exposed for those two apps. |

To reproduce the last row from repository root, run `node "$p/demo/the-misleading-speedup/evidence/checks/integration.cjs" "$x/checks/plain"` after the offline suite. It uses its own synthetic state. This is an integration control outside the scored scenarios.

A successful send establishes a local Sent record only. It is not evidence that a real person received or agreed to anything. This workflow has no external destination, shared transaction or real notification service. If a write response is unknown, inspect the request receipt and sent record before retrying. No blind second send or cross-app rollback is assumed. Mismatched dependencies fail the adapter integrity check. A model response bound to a different request is rejected by the [transport check](checks/binding.txt).
