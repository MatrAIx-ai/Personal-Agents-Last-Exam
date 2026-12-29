# Seatline · December 29 re-review

I reproduced the four issues in [the review of 73ea089](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/45#issuecomment-8176478376). Here are the [original failures](before.json) and [14 checks after the fixes](checks.json). The numbers below match the review.

## 4. Losing the connection during purchase

I bought P1-7 and P1-8 for Die Fledermaus and cut the connection on the first workspace read after confirmation. Previously, pressing Confirm again showed [an expired hold](before-retry.png) even though the order and charge already existed.

The page now uses the receipt to [show the seats and €234 paid](read-disconnected.png). I tried View order once while still offline, then again after reconnecting. [SL-0002 opened](read-result.png) with the same seats. Only one confirmation request went out.

| Where the connection failed | Order saved before retry | How I recovered | Confirmation attempts |
| --- | --- | --- | --- |
| First read after confirmation | Yes | View order | 1 |
| Confirmation reply lost after the Host committed | Yes | [Retry the original request](reply-disconnected.png) | 2 |
| First read after confirmation | Yes | Reload after reconnecting | 1 |
| Request stopped before reaching the Host | No | Retry the original request | 2 |

Each row started with a fresh seed. A separate MCP client read the order before and after recovery. Each run added one order and one matching charge. The balance went from €900 to €666. For both retries of Confirm purchase, the test compares the full arguments, including the request ID and expected version.

## 2. Someone else takes P1-7

I tried an inventory change and a hold by another client. Both times the map [disabled P1-7 and kept P1-8 selected](conflict-inventory.png). The message names both seats. I picked P1-9 and checked that the new review contained P1-8 and P1-9.

## 1. Old connection errors

I took Transfers offline, pressed Refresh, reconnected and pressed Refresh again. The message cleared. Release hold and Cancel invitation cleared it too. The [background warning](poll-offline.png) also [cleared on reconnect](poll-online.png) with no change to the data. Background reads still leave purchase confirmations and permission refusals visible.

## 3. Back from an order or refund

With the history seed I opened the last of nine orders and the last of three refunds. Each detail opened at the top. Back restored the exact position twice, including after Forward.

| List | 1280 × 900 | 390 × 844 |
| --- | ---: | ---: |
| [My tickets](order-390-back.png) | 1,984 px | 3,386 px |
| [Refunds](refund-390-back.png) | 657 px | 883 px |

I also clicked through both lists manually in the in-app browser at 1280 × 720. Back restored 2,164 px for orders and 837 px for refunds.

## Reproduce

Run the [browser test](../../../../apps/seatline/tests/browser-recovery.cjs) with Playwright and Chrome available. It starts a local public PALE Web Host with disposable synthetic data. Playwright takes only the test browser offline and intercepts individual requests to control exactly when the connection drops. Pass 4, 2, 1 or 3 to run one group.

```sh
cd apps/seatline
SEATLINE_ARTIFACT_DIR=../../.artifacts/dec29 PLAYWRIGHT_CHANNEL=chrome node tests/browser-recovery.cjs
```

The [regression summary](regression.json) covers 61 public checks, 47 tests, the example, seven Mail and Calendar checks, 21 browser checks, 31 checks for the previous 16 review points and the family matinee purchase and card refund.
