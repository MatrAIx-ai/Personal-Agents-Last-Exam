# December 18 implementation review

[Validation and reproduction commands](../../VALIDATION.md) · [Browser and independent Core trace](review-trace.json)

These are new Chromium 158.0.8127.0 captures of the local App at the reviewed behaviors. Each row has desktop (1280 px) and mobile (390 px) proof. They are not new captures or measurements of Spotify itself.

| Review check | Desktop | Mobile |
| --- | --- | --- |
| Active February account: next bill on March 1 | [1280 px](review-1280-next-bill.png) | [390 px](review-390-next-bill.png) |
| February 1 renewal at USD 12.99 in order history | [1280 px](review-1280-renewal-payment.png) | [390 px](review-390-renewal-payment.png) |
| Same February renewal in subscription activity | [1280 px](review-1280-renewal-activity.png) | [390 px](review-390-renewal-activity.png) |
| After the available billing dates: consistent, unavailable changes | [1280 px](review-1280-billing-unavailable.png) | [390 px](review-390-billing-unavailable.png) |
| January 26 sign-up at USD 12.99 with no erroneous price rise | [1280 px](review-1280-january-signup.png) | [390 px](review-390-january-signup.png) |
| Track and podcast credits on saved rows, also returned by MCP | [1280 px](review-1280-saved-credits.png) | [390 px](review-390-saved-credits.png) |
