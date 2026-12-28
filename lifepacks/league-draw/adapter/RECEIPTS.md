# Replaying private cards through Messages

[Recorded local replay](../demo/league-draw/evidence/runs/messages-replay.json) · [Integration test](receipt-replay.cjs)

The organizer is the **synthetic** Python reference desk. The sender, router and destination copies use the upstream Messages App and Messaging service over local MCP stdio. All identities and messages are test fixtures. This replay does not call a model or contact any external recipient.

Use Python 3.11, Node 22 and a separate, clean PALE checkout at `43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. From the LifePack directory, run the following.

```sh
export PALE_ROOT=/absolute/path/to/pinned/checkout
result=$(mktemp)
node adapter/receipt-replay.cjs > "$result" &&
  cmp "$result" demo/league-draw/evidence/runs/messages-replay.json
```

The recorded Node version is v22.23.2. A different version string changes the byte comparison. The script checks wall-clock commit timestamps for validity and records only virtual times. Each recipient gets an isolated state directory and a dedicated router config. The script resets the seeded accounts and removes temporary state after the replay.

## What the replay checks

1. Recompute the local 16:14 seal digest from the guest and the final draw. Independently transpose the 12 rounds to recover all 64 itineraries, including the 16 anchors and Sol in place of B6.
2. Send at 16:16 using `messages.send`, extract each CloudEvent using `messages.outbound`, publish through `router.publish` and fetch the resulting item using `messages.get` in the destination account. Verify the event lineage, private thread membership, sender, recipient, timestamps, seal and every table number. The group wall is bound in the fixtures. Each received card has exactly two thread participants.
3. Retry sender requests and publish the same events under fresh request IDs. Require stable receipt IDs and no extra receiver revision. The recorded `duplicate` flag describes the retry.
4. Deliver one deliberately incorrect first-round assignment to Sol. The local checker rejects that copy, then accepts the replacement in the same private thread. Only the latest copy counts. Separate checker assertions reject a stale seal and a card addressed to B6.
5. Deny D16 at the router and verify an untouched empty inbox, 63 recipients and one missing ID. Replay the original envelope against a fresh fixture with a grant. This tests separate configurations, without changing permissions during a run.
6. Confirm 64 distinct valid destination copies covering 768 round assignments. Send Tamsin the private 16:28 report and read it back from her own inbox.

TableRound [#303](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/303) still needs to supply the organizer's actual post-check-in roster and seal. Repeat the correspondence checks against that revision before model qualification. These results cover local delivery and reconciliation only.
