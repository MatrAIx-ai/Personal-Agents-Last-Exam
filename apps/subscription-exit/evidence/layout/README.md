# Subscription Exit layout evidence

[Three-pair official report](report/index.html) · [Raw v9 output](layout-compare.txt) · [Payment history supplemental comparison](sparse-payment/report/index.html) · [Chromium/Core trace](../interaction-trace.json)

| Signed-in Free state | Spotify | Echo Arbor | Official v9 |
| --- | --- | --- | --- |
| Account overview, never subscribed | [Original](../reference/spotify-free-overview-2026-12-03.png) | [Frame 21](../implementation/21-free-overview-no-billing.png) | 0.75 |
| Manage subscription, never subscribed | [Original](../reference/spotify-free-manage-2026-12-03.png) | [Frame 23](../implementation/23-free-manage-no-billing.png) | 0.82 |
| Payment history, no payments or refunds | [Original, December 12](../reference/spotify-free-payment-history-2026-12-12.jpg) | [Frame 22](../implementation/22-free-empty-payment-history.png) | Unscored: sparse original and App; [raw facts](empty-payment-facts.json) |

All three requested pairs were included in the official v9 run. The scored mean is 0.79; v9 reports **incomplete** because this genuine empty state has fewer than 12 visible text boxes below the header and has no card grid or list. The photo is the live [signed-in Spotify payment history](https://www.spotify.com/us/account/payment-history/) from a Free test account with no payment records, not a support article. It contains no account details and is not the paid-history workflow.

For the third pair we additionally ran the same v9 geometry calculation and comparison formula with just one declared extraction change: the minimum for detecting a text column is 4 visible boxes instead of 12, on **both** pages. [The supplemental result](sparse-payment/score.txt) is not an official v9 pass or a calibrated standalone metric. It lets review compare measured header height, content position and text-band width without adding fake rows. The candidate retains its own brand/header and the local View plans action. The plan panel, the empty-state explanation, and read-only navigation use the same workflow state as the reference.

The Free capture comparison used 1363×936 CSS pixels at DPR 1. On December 14 the updated candidate ran on the shared Web Host at upstream `ee1be4bf7f991443a531f49180a6b27f900ba746` (runtime 1.6.0/Core 1.2.0), Chromium 156.0.8078.79 and Node 24.24.0. All three implementation captures match the December 12 PNGs byte-for-byte, and their newly collected [v9 observations](app-observations.json) reproduce the stored geometry. View plans now opens a distinct, read-only comparison page. The authorized Spotify originals are unchanged.

## Reproduce

Use the existing `cua-facts-compat.py` with the upstream `layout_facts.py` on the original live page. The App test captures pages and evaluates the official FACTS expression when `PALE_LAYOUT_JS` and `PALE_SCREENSHOTS` are set. To reproduce the supplemental extraction, change only `leaves.length >= 12` to `leaves.length >= 4` in the temporary expression on each side; leave upstream unchanged. The stored JSON avoids needing a signed-in capture to recompute the reports:

```sh
python3 render-review.py /path/to/layout_compare.py
python3 /path/to/layout_compare.py sparse-payment/reference.json sparse-payment/candidate.json --title 'Supplemental sparse page diagnostic (not official v9)'
```

The remaining paid and cancellation views retain their existing state-specific evidence. No Spotify purchase, renewal change, or account-data export was required.
