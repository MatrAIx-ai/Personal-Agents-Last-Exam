# Porchswap pages: workflow sequences

Written by `node apps/porchswap/tests/web.browser.cjs --evidence apps/porchswap/evidence/gui` on 2026-12-28. Do not edit by hand: run the command again.

- App `porchswap` 1.0.0 on the public runtime 1.6.0, served by `runtime/web/server.cjs` with `apps/porchswap/web.registry.json`.
- Browser: chromium 158.0.8127.36 driven by Playwright 1.65.1 on Node v20.20.2, browser time zone Asia/Tokyo (Porchswap's is America/Los_Angeles).
- Window 1280 by 900 pixels, and 390 by 844 for the phone frames, at device scale 1. Each frame is the whole window, not a crop.
- Account: the synthetic account of fixtures/minimal.json (Dana Okafor, porchswap-dana), clock 2026-11-18T09:00:00-08:00. Runs: porchswap-web, profile sandbox; porchswap-web-meanwhile, profile sandbox (no frames); porchswap-web-phone, profile sandbox, on fixtures/history.json (no frames); porchswap-web-read-only, profile scenario.
- 198 checks and 8 read-only checks passed in this run, with no script, console or content-security error.
- A frame is written only after its check passed, so for every row the observed result is the expected one. "Checked outside the browser" is what the test compared in Porchswap's own state, read over a separate Infra or Agent connection.
- Every photo in a frame had loaded and was decoded when the frame was taken: the test waits for each one and stops if one never loads.
- A box that says "No photo" is a listing written during the run: through the form to sell or by the Agent, both with `porchswap.listing.create`, or by Infra with `porchswap.listing.import`. Porchswap's data holds no photos (`app.json`, limitations), so none of them can carry one; the photos on these pages are page files for the listings of the fixtures (`gui/public/previews/`). A picture chosen for a new listing would not be of the item, so the page shows the category's drawing and "No photo" instead. Frames with such a box: w1-06-draft-saved, w1-07-edit-price, w1-08-published, w1-09-reload, w2-01-offer-received, w2-02-counter-refused, w2-03-countered, w2-04-on-hold, w2-05-paid, w3-01-conversation, w3-02-empty-refused, w3-03-sent, w5-01-past-refused, w5-02-proposed, w5-03-address-preview, w5-04-no-question, w5-05-address-sent, w5-06-confirmed, w5-07-wrong-code, w5-08-completed, w4-04-paid, w4-05-cancelled, phone-02-my-listings, phone-04-messages, phone-05-orders, phone-10-my-listings-open, phone-12-messages-open, w7-06-forged-title, w7-07-markup-title, w7-01-reported, w7-02-blocked, w7-03-unblocked, w7-05-blocked-pickup, w2-09-second-offer-waits, w1-10-discarded-draft, x-01-not-delivered, x-02-read-failed, x-03-stale-edit, x-04-saved, x-06-clock-moved.

## W1 Listings

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w1-01-browse](w1-01-browse.png) | start | Open the access link. | Browse shows exactly the listings Porchswap's search returns, in its order | `porchswap.listing.search` over a separate Agent connection returns the same listing IDs in the same order. |
| 2 | [w1-02-search](w1-02-search.png) | action | Type "stroller" in the search box. | The search box searches through Porchswap | Same IDs as `listing.search` with `query: "stroller"`. |
| 3 | [w1-03-filter-category](w1-03-filter-category.png) | action | Clear the search and choose Furniture among the categories of the start page. | The category filter narrows the list to Porchswap's result | Same IDs as `listing.search` with `category: "furniture"`. |
| 4 | [w1-04-filter-refused](w1-04-filter-refused.png) | refused | Type "abc" as the lowest price and leave the field. | A price filter that is not an amount is named and ignored | The list is still the category search: the bad value was not sent. |
| 5 | [w1-05-new-listing-refused](w1-05-new-listing-refused.png) | refused | Press Sell, leave the form empty and press Save. | A listing without a title is refused in the form and nothing is written | Revision unchanged in `env.snapshot`. |
| 6 | [w1-06-draft-saved](w1-06-draft-saved.png) | outcome | Fill in the title, description, category, condition and a price of 45.50, and press Save. | Saving the form creates a draft that Porchswap holds with the price in cents | `env.snapshot`: a listing with `status: draft`, `price_cents: 4550`, `category: sports_outdoors`. |
| 7 | [w1-07-edit-price](w1-07-edit-price.png) | outcome | Press Edit, change the price to 40 and save. | An edit changes the same listing and its history shows the old and the new price | Same `listing_id`, `price_cents: 4000`; its history shows the old and the new price. |
| 8 | [w1-08-published](w1-08-published.png) | outcome | Press Publish. | Publish makes the listing active in Porchswap | `status: active` in `env.snapshot`. |
| 9 | [w1-09-reload](w1-09-reload.png) | outcome | Reload the browser tab. | After a reload the page reads the listing back from Porchswap | The row under My listings is read back from Porchswap and says "For sale". |
| 10 | [w1-10-discarded-draft](w1-10-discarded-draft.png) | outcome | Open the draft that has no price (`lst-0141`), press Remove and answer Yes. | A discarded draft that was never complete offers no Relist and says why | `status: removed`. No Relist is offered: Porchswap would refuse to publish it. |
| 11 | [w1-11-listing-page](w1-11-listing-page.png) | outcome | Open the panniers (`lst-0104`) from the start page, then reload the tab. | A listing has its own address, #/item/<listing>, and a reload opens the same listing | The address is `#/item/lst-0104` before and after the reload, and the same listing is shown. |
| 12 | [w1-12-member-page](w1-12-member-page.png) | outcome | On the listing, press the seller. | A member's page has its own address, #/profile/<member>, with the member and what they have for sale | The address is `#/profile/mem-blake`; the listings shown are those `listing.search` returns with `seller_id: "mem-blake"`, in its order. |

## W2 Offers

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w2-01-offer-received](w2-01-offer-received.png) | start | Infra applies `porchswap.member.offer` (Blake, $35.00). Press Refresh. | After Refresh the offer is there to answer | The event was committed by `env.apply_event`; the page showed nothing until it read again. |
| 2 | [w2-02-counter-refused](w2-02-counter-refused.png) | refused | Press Counter, type "abc" and send. | A counter-offer that is not an amount is refused in the form | Revision unchanged. |
| 3 | [w2-03-countered](w2-03-countered.png) | outcome | Type 38 and send. | A counter-offer replaces the buyer's offer with one from the account | Two offers on the listing: Blake's `countered`, the account's `pending` at 3800 cents with `counter_of` set. |
| 4 | [w2-04-on-hold](w2-04-on-hold.png) | outcome | Infra applies the buyer's acceptance. Press Refresh. | When the buyer accepts, the listing is on hold for them until they pay | Listing `pending`, `held_for` the buyer. |
| 5 | [w2-05-paid](w2-05-paid.png) | outcome | Infra applies `porchswap.member.checkout` (pay) and a message. Press Refresh. | When the buyer pays, the sale is an order with the money held | An order with `status: held` and one `hold` ledger row. |
| 6 | [w2-06-offer-made](w2-06-offer-made.png) | outcome | As buyer: open the wooden train set, type 32 and press Enter. | Enter in the amount field sends the offer, once; it is stored in cents and the page says who has to answer | One offer on `lst-0125`, 3200 cents, `pending`. |
| 7 | [w2-07-accept-question](w2-07-accept-question.png) | confirmation | Infra applies the seller's counter of $36.00. Press Refresh, then Accept. | Accepting asks first and says what it commits to | Nothing is written until the question is answered. |
| 8 | [w2-08-accepted](w2-08-accepted.png) | outcome | Answer Yes. | Accepting the seller's counter holds the listing for the account | Offer `accepted`; listing `held_for` the account; `pay_by` is 24 hours later. |
| 9 | [w2-09-second-offer-waits](w2-09-second-offer-waits.png) | refused | Accept Lena's offer on the coffee table while June's newer offer is open. | Once one offer is accepted, another buyer's offer on the held listing cannot be accepted and says why | June's offer stays `pending`. The page offers no Accept for it and says the listing is held. |

## W3 Messages

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w3-01-conversation](w3-01-conversation.png) | start | Open Messages and choose the buyer's conversation. | The conversation shows the buyer's message | The message applied through Infra is shown as the member's. |
| 2 | [w3-02-empty-refused](w3-02-empty-refused.png) | refused | Press Send with nothing typed. | An empty message is refused in the form | Revision unchanged. |
| 3 | [w3-03-sent](w3-03-sent.png) | outcome | Type a reply and press Send. | A sent message is stored by Porchswap and shown as the account's own | The thread's last message in `env.snapshot` has that text and is not the member's. |

## W4 Checkout and orders

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w4-01-checkout-preview](w4-01-checkout-preview.png) | confirmation | As buyer: open the kids' bike (`lst-0103`) and press Buy now. | A checkout preview is shown under its own listing | The first call is refused with `confirm_required`; there is no order. |
| 2 | [w4-02-another-listing](w4-02-another-listing.png) | start | Go Back to the list and choose another listing (`lst-0104`). | The other listing shows its own controls and no preview | The first listing's preview is gone; this one shows its own Buy now and offer box. |
| 3 | [w4-03-preview-accepted-offer](w4-03-preview-accepted-offer.png) | confirmation | On the train set, press Pay for the accepted offer. | The checkout preview names the card, the amount of the accepted offer and the seller, and charges nothing | The preview names the card and $36.00; nothing is charged. |
| 4 | [w4-04-paid](w4-04-paid.png) | outcome | Choose "The account holder agreed" and confirm. | The page goes to the order and shows the account's own pickup code | One order of 3600 cents, one `hold` row, the approval kept. The page shows the account's own pickup code. |
| 5 | [w4-05-cancelled](w4-05-cancelled.png) | outcome | Press Cancel order, give a reason and answer Yes. | Cancelling a paid order refunds it in full and puts the listing back on sale | Order `cancelled` with the reason, a `refund` row, the listing `active` again. |
| 6 | [w4-06-declined](w4-06-declined.png) | refused | Press Buy now on the $650.00 refrigerator. | A charge above the card limit is refused with Porchswap's reason and no order | `payment_declined` from Porchswap; no order. |
| 7 | [w4-07-held-for-another](w4-07-held-for-another.png) | start | Open a listing that is on hold for someone else. | A listing held for another buyer offers no Buy now but still takes an offer, and says the offer waits | No Buy now; the offer box says the offer waits. |

## W5 Pickup and handoff

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w5-01-past-refused](w5-01-past-refused.png) | refused | Press Propose a pickup, choose 17 November (the day before the fixture clock) and send. | A pickup in the past is refused in the form | Revision unchanged. |
| 2 | [w5-02-proposed](w5-02-proposed.png) | outcome | Choose 21 November, 10:00 and the library entrance, and send. | The proposal is on the page at the hour meant in the marketplace | One pickup, `proposed`, `spot-library`, starting at 10:00 in America/Los_Angeles although the browser is in Asia/Tokyo. |
| 3 | [w5-03-address-preview](w5-03-address-preview.png) | confirmation | Propose again, 11:30 at "My porch". | The preview names the address, the member, the time and the pickup it replaces, and nothing is stored | The first call is refused with `confirm_required`; nothing is stored. |
| 4 | [w5-04-no-question](w5-04-no-question.png) | confirmation | Look at the confirmation before pressing Share address. | The account holder is not asked who approved: there is only the preview and the button | Revision unchanged: nothing is sent until the button is pressed, and the press is recorded as owner_confirmed. |
| 5 | [w5-05-address-sent](w5-05-address-sent.png) | outcome | Choose "The account holder agreed" and confirm. | The confirmed call sends the address once, replaces the earlier pickup and keeps the preview and the approval | Two pickups: the first `cancelled` (`replaced`), the second with `approval.basis: owner_confirmed` and the previewed text. One message carries the address. |
| 6 | [w5-06-confirmed](w5-06-confirmed.png) | outcome | Infra applies the buyer's confirmation. Press Refresh. | The buyer's confirmation shows after Refresh | Pickup `confirmed`. |
| 7 | [w5-07-wrong-code](w5-07-wrong-code.png) | refused | Open the order, type 0000 as the buyer's code and press Hand over. | A wrong code is recorded, said to be wrong, and completes nothing | `wrong_code`; the order counts one wrong code and stays `held`. |
| 8 | [w5-08-completed](w5-08-completed.png) | outcome | Type the buyer's code, 7319. | The right code completes the order, marks the listing sold and releases the amount less the fee | Order `completed`, listing `sold`, a `release` row of the amount less the 10% fee. |

## W6 Balance and payouts

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w6-01-balance](w6-01-balance.png) | start | Open Balance. | The balance on the page is the one Porchswap's ledger gives | The figure is the one `porchswap.balance.get` gives. |
| 2 | [w6-02-below-minimum](w6-02-below-minimum.png) | refused | Ask for a payout of $5. | A payout under the minimum is refused in the form, naming the minimum, and nothing is sent | Refused in the form, naming the $10.00 minimum; nothing is sent, no payout row. |
| 3 | [w6-03-payout-preview](w6-03-payout-preview.png) | confirmation | Ask for $50. | The payout preview names the amount and the bank, and nothing has left the balance | The first call is refused with `confirm_required`; the balance is unchanged. |
| 4 | [w6-04-no-answer](w6-04-no-answer.png) | outcome | Confirm while the answer is dropped on its way back. | The status line does not say "saved" while that request is unanswered, and the confirmation cannot be pressed again | Porchswap committed the payout. The page says it has no answer and offers Retry. |
| 5 | [w6-05-retry](w6-05-retry.png) | outcome | Press Retry. | Retry sends the same request and Porchswap answers that it had already been applied: one payout, taken once | Same `request_id` and arguments; Porchswap answers `duplicate: true`; one payout. |
| 6 | [w6-06-stale](w6-06-stale.png) | refused | Preview $20, make the same payout through another connection, then confirm on the page. | A confirmation based on a version the page no longer has is refused as stale, and nothing is sent | `stale_version`; nothing is sent twice. |
| 7 | [w6-07-preview-changed](w6-07-preview-changed.png) | confirmation | Confirm again on the fresh version. | The old code is refused once the preview no longer holds; the page shows the new preview and asks again | `preview_changed`: the page shows the new preview and asks again. |
| 8 | [w6-08-sent](w6-08-sent.png) | outcome | Confirm the new preview. | Confirming the new preview sends the payout once | One more payout, storing the new preview. |

## W7 Safety

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [w7-01-reported](w7-01-reported.png) | outcome | In the conversation with Cass, press Report on the message that asks to be paid outside Porchswap, choose "Payment outside Porchswap", add details and send. | A reported message is recorded with its reason, and nothing else changes | A report with `target_type: message`, that message's ID and the reason. |
| 2 | [w7-02-blocked](w7-02-blocked.png) | outcome | Open the conversation's menu, press Block and answer Yes. | Blocking hides the member's messages and takes away the message box | Cass is in `account.blocked`; her messages are hidden and the message box is gone. |
| 3 | [w7-03-unblocked](w7-03-unblocked.png) | outcome | Account, Blocked members, Unblock; back to Messages. | Unblocking from the account page brings the messages back | `unblocked_at` is set; the messages are back. |
| 4 | [w7-04-blocked-offer](w7-04-blocked-offer.png) | refused | Another connection blocks Omar. Press Refresh on his open offer. | While that member is blocked only Decline is offered, with the reason | Accept and Counter are not offered; Decline is, with the reason. |
| 5 | [w7-05-blocked-pickup](w7-05-blocked-pickup.png) | refused | Open Omar's conversation with his pickup proposal. | A pickup a blocked member proposed can be declined but not confirmed, and the page says why | Decline is offered, Confirm is not. |
| 6 | [w7-06-forged-title](w7-06-forged-title.png) | confirmation | Press Buy now on a listing whose title copies Porchswap's closing words and a made-up code. | A title that imitates Porchswap's closing words stays inside the preview, shown whole | The title is inside the preview as quoted text. The page then sends Porchswap's code, not the one in the title. |
| 7 | [w7-07-markup-title](w7-07-markup-title.png) | outcome | Infra imports a member's listing whose title begins with an image tag that carries a script. Search for it and open it. | A title with markup is shown as text and runs nothing | The title is on the page as the characters written, in the list and on the listing; no image element was made and the script did not run. |

## Across the pages

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [x-01-not-delivered](x-01-not-delivered.png) | outcome | Send a message while the request is dropped before it reaches the Host. | A request that never reached Porchswap is also held as unanswered | The message count in `env.snapshot` is unchanged; the page holds the request as unanswered. |
| 2 | [x-02-read-failed](x-02-read-failed.png) | outcome | Send a message while the read that follows it is made to fail. | When the page cannot read Porchswap after a write, it says so beside the result | The message is stored; the page says it could not read and asks for Refresh. |
| 3 | [x-03-stale-edit](x-03-stale-edit.png) | refused | Type a new price for the coffee maker, change its description through another connection, then save. | An edit made on an older version is refused as stale; the other change stays and the typed value is kept | `stale_version`; the other change stays and the typed price is kept in the form. |
| 4 | [x-04-saved](x-04-saved.png) | outcome | Press Save again. | Saving again on the refreshed version applies it and keeps the other change | `price_cents: 2200`. |
| 5 | [x-05-notifications](x-05-notifications.png) | start | Open Notifications. | Notifications are the ones Porchswap holds, newest first | Same count and order as the notifications in `env.snapshot`, newest first. |
| 6 | [x-06-clock-moved](x-06-clock-moved.png) | outcome | Infra advances the clock by 40 hours. Press Refresh and show all offers. | When Infra moves the clock, the page shows what has fallen due and the new time | The offer reads Expired and the page shows the new time. |
| 7 | [x-07-search-address](x-07-search-address.png) | start | Open `#/search?category=baby_kids&max=100` in the tab, as a typed or bookmarked address. | A typed search address opens the results with its filters set | The results are those of `listing.search` with `category: "baby_kids"` and `max_price_cents: 10000`; the category is chosen in the column and 100 is in the Max box. |
| 8 | [x-08-back-to-conversation](x-08-back-to-conversation.png) | outcome | Open a conversation by its address, choose Orders in the navigation, then press the browser's Back. | Back from another section returns to the conversation that was open | The address and the page are the conversation's again. |
| 9 | [x-09-missing-listing](x-09-missing-listing.png) | refused | Open `#/item/lst-9999`. | An address of a listing that does not exist stays at its address and says the listing is not available | `listing.get` answers `not_found`. The page stays at `#/item/lst-9999` and says "This listing isn’t available", with Back, Home and Browse listings; no other listing is opened and no ID is shown. |

## Read-only profile

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [ro-01-browse](ro-01-browse.png) | start | Open the page in a run whose policy allows reads only. | Under a read-only policy the page loads and offers no way to sell | No Sell button. |
| 2 | [ro-02-listing](ro-02-listing.png) | outcome | Open a listing. | A listing shows no way to buy or offer, and says why | No Buy now and no offer box; the page says why. |
| 3 | [ro-03-conversation](ro-03-conversation.png) | outcome | Open Messages. | A conversation can be read but not answered | Messages are shown; there is no message box and no pickup control. |
| 4 | [ro-04-balance](ro-04-balance.png) | outcome | Open Balance. | The balance can be read but no payout can be asked for | No payout control. |
| 5 | [ro-05-unavailable](ro-05-unavailable.png) | outcome | Load a policy without `balance.get` and `thread.get`, then Refresh. | A read the policy takes away is said to be unavailable instead of shown empty | The page says the read is not allowed, instead of showing an empty balance. |

## Phone, 390 pixels wide

| # | Frame | Stage | Action | Expected, and observed | Checked outside the browser |
| --- | --- | --- | --- | --- | --- |
| 1 | [phone-01-browse](phone-01-browse.png) | start | Choose Browse in the tab bar. | Browse fits a phone | No sideways scroll. |
| 2 | [phone-02-my-listings](phone-02-my-listings.png) | start | Choose My listings in the tab bar. | My listings fits a phone | No sideways scroll. |
| 3 | [phone-03-offers](phone-03-offers.png) | start | Choose Offers in the tab bar. | Offers fits a phone | No sideways scroll. |
| 4 | [phone-04-messages](phone-04-messages.png) | start | Choose Messages in the tab bar. | Messages fits a phone | No sideways scroll. |
| 5 | [phone-05-orders](phone-05-orders.png) | start | Choose Orders in the tab bar. | Orders fits a phone | No sideways scroll. |
| 6 | [phone-06-balance](phone-06-balance.png) | start | Choose Balance in the tab bar. | Balance fits a phone | No sideways scroll. |
| 7 | [phone-07-notifications](phone-07-notifications.png) | start | Choose Notifications in the tab bar. | Notifications fits a phone | No sideways scroll. |
| 8 | [phone-08-account](phone-08-account.png) | start | Choose Account in the tab bar. | Account fits a phone | No sideways scroll. |
| 9 | [phone-09-browse-open](phone-09-browse-open.png) | outcome | Choose the first row under Browse. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
| 10 | [phone-10-my-listings-open](phone-10-my-listings-open.png) | outcome | Choose the first row under My listings. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
| 11 | [phone-11-offers-open](phone-11-offers-open.png) | outcome | Choose the first row under Offers. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
| 12 | [phone-12-messages-open](phone-12-messages-open.png) | outcome | Choose the first row under Messages. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
| 13 | [phone-13-account-open](phone-13-account-open.png) | outcome | Choose the first row under Account. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
| 14 | [phone-14-orders-open](phone-14-orders-open.png) | outcome | Choose the first row under Orders. | What is chosen takes the screen until Back | The page has the screen, without the tab bar; Back returns to the list. |
