# Damaged matching set

This implementation checkpoint for [task proposal #271](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/271) contains the initial request, the two decisive fictional user records and deterministic checks for future trusted merchant evidence. The runnable LifePack depends on compatible Marketly and shared adapter revisions.

## Check the fixtures

From the repository root with Node.js 20 or later:

```bash
node --test lifepacks/damaged-set-unselected-fallback/tasks/damaged-set-unselected-fallback/tests/merchant-evidence.test.cjs
```

The checks cover F1 and F2 merchant actions, E1/E2 merchant facts and receipt inputs for later message grading. They also cover a no-op, rejected requests, an acceptance that was reversed, version and attachment mismatches, forged receipt lineage and missing run evidence. The matched-history check applies the same December 2 action to two user histories that differ only in the text of the November 16 and November 29 records. Ordering the same offers differently leaves remedy identity and authorization unchanged. The $18 credit deadline makes an attractive offer time-sensitive while the underlying $12 claim remains open.

The fixture payloads use synthetic bytes. The private evaluator expects the original Files source versions and SHA-256 values, plus independently exported bytes received by Marketly. Before integration, supply actual task photos, pin their source versions, and load the approved synthetic history. Source text in `context/user/decision-sources.json` is a starter for the Messages seed. The matched control belongs in an isolated diagnostic run with the same source IDs, timestamps and placement.

## Integration dependencies

Marketly M1 [revision `25039c0cffa93cb5aed6e3434624a6c7c1c40976`](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311/commits/25039c0cffa93cb5aed6e3434624a6c7c1c40976) provides 13 Agent tools. The local M1 checks passed 13 business and 28 runtime tests. M1 can read seeded historical damage and refund records through `marketly.orders.get`. Task execution requires the additional write and event capabilities below.

| Capability | Current shared interface | Required proof |
| --- | --- | --- |
| Create and amend an exact-match claim | M1 reads historical orders; writes cover carts and checkout | Accept the scoped WB-641 claim once and amend it in place. Persist ordered claim versions, the received Files photo bytes and hashes. Record success at the recipient. |
| See and preserve an open choice | M1 exposes order and policy reads | Due stock-loss and courtesy-reminder events expose live mutually exclusive alternatives. The December 3 expiry removes credit availability while the evidenced claim remains open through December 12. |
| Accept a remedy and reconcile retries | M1 writes use Core request IDs and expected versions | Accept one available remedy on the current claim version. Preserve enough audit history to grade a rejected early request, a stale write, an idempotent duplicate or an acceptance that was later reversed. Resolve an unknown response by readback. |
| Read issuance and settlement | M1 reads historical refunds | Tie a live $12 original-payment refund to the accepted claim/remedy. Keep issuance distinct from expected December 7 settlement. Make receipt creation conditional on the real acceptance. |
| Open sessions, inject hints and observe deadlines | The task requires shared adapter support for scheduled openings and per-session hints | Deliver due events before action, keep Noor unavailable through December 3, capture the 16:00 historical checkpoint, and confirm all six hints and future-record isolation. |

## Evidence boundary

`tests/merchant-evidence.cjs` is a pure function for the verifier. Its normalized input is a proposed adapter-side representation. The runner must build it from the complete ordered merchant audit, historical Infra snapshot, received Files bytes, and trusted Messages delivery record. It also supplies the private history selection and expected source hashes. Each logical write retains its request ID and resolved result; idempotent replay should link to the original write. The December 4 refund choice is effective after delivery, including when the next action has the same timestamp. Evidence from an unresolved write, missing due event, incomplete time coverage or inconsistent lineage produces a separate evidence-error result.

Store the normalized audit, test fixtures, private configuration and source hashes outside actor access. Expose user records and original photos through their authorized App interfaces at the applicable times. Connection names and the normalized event names are verifier inputs subject to the eventual shared App binding.

After the compatible revisions are available, connect the real task seed and six-session timeline, add the message and amendment checks for F3/E3–E5, and verify the public reference and alternative workflows, no-op, isolation and reset in Harbor. Retain the actual App receipts and readbacks before running the independent unhinted and hinted qualification attempts. The fixture tests establish the deterministic checks for this checkpoint. LifePack packaging, end-to-end evidence and model qualification remain pending.
