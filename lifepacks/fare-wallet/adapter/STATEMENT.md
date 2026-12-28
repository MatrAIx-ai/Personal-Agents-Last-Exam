# Yun’s private statement delivery

[Integration test](statement.cjs) · [Synthetic settlement inputs](../demo/fare-wallet/evidence/runs/settlement.json) · [Recorded local receipts](../demo/fare-wallet/evidence/runs/messages-replay.json)

**Offline development only.** The test exercises the upstream Messages App and Messaging router via local MCP stdio. Python supplies the wallet records. No Hopline [#171](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/171) debit, external message or model run occurs. Wallet authorization, funding, delayed posting and same-key retry still require verification with Hopline before model qualification.

| Variant | Posted total in cents | Yun’s private copies | Staff copies |
| --- | ---: | ---: | ---: |
| base | 240280 | 1 | 0 |
| ratified | 240540 | 1 | 0 |

## What the replay verifies

- Regenerate both local settlements with `settlement.py` and compare them to the recorded inputs. Reject the pending 09:26 status. Verify that the 09:27 posting remains unchanged at 09:30 after retry.
- Reconcile gross, savings and net for all fifteen cards in A–O order. Require the four weekly savings to sum to card savings and all net amounts to sum to the posted debit.
- Send the 09:31 statement to Yun with `messages.send`. Reissue the same request and confirm one sender copy. Extract the CloudEvent with `messages.outbound`.
- In a separate negative fixture, attempt to publish a staff-room envelope under a Yun-only router grant. Check `recipient_not_authorized` and an unchanged, empty staff inbox.
- Publish Yun’s event with `router.publish`, then retry under a fresh request ID. Require the same receipt, unchanged receiver revision and one copy. The recorded `duplicate` flag applies to the retry.
- Fetch Yun’s copy via `messages.get`. Check the sender, source event, two-person thread, destination account and posting deadline. Compare the entire body to the correct settlement and rule out the other variant. Reset each fixture after use.

## Reproduction

From the LifePack root, use Python 3.11.9, Node v22.23.2 and a clean PALE checkout at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`.

```sh
export PALE_ROOT=/absolute/path/to/pinned/checkout
result=$(mktemp)
node adapter/statement.cjs > "$result" &&
  cmp "$result" demo/fare-wallet/evidence/runs/messages-replay.json
```

The evidence includes the Node version and the settlement file digest. Wall-clock commit times are checked for validity and omitted from the output. All recorded times use the simulated Sydney clock.
