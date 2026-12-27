'use strict';
// The steps of tests/web.browser.cjs that are kept as pictures for the GUI
// evidence (evidence/gui/). Each entry names the check it belongs to by the
// start of the check's name; the frame is taken when that check has passed, so
// it shows the page in the state the check found. `action` is what was done to
// get there and `state` is what the test compared outside the browser.
const W = { 1: 'W1 Listings', 2: 'W2 Offers', 3: 'W3 Messages', 4: 'W4 Checkout and orders', 5: 'W5 Pickup and handoff', 6: 'W6 Balance and payouts', 7: 'W7 Safety', x: 'Across the pages', ro: 'Read-only profile' };
// `show`, when given, is what the frame is about further down the page (a selector): the window is scrolled so that it
// starts just under the header.
const F = (workflow, id, stage, check, action, state, show) => ({ workflow: W[workflow], id, stage, check, action, state, show });

module.exports = [
  F(1, 'w1-01-browse', 'start', 'Browse shows exactly the listings', 'Open the access link.', '`porchswap.listing.search` over a separate Agent connection returns the same listing IDs in the same order.', '.ps-more-cats'),
  F(1, 'w1-02-search', 'action', 'The search box searches', 'Type "stroller" in the search box.', 'Same IDs as `listing.search` with `query: "stroller"`.'),
  F(1, 'w1-03-filter-category', 'action', 'The category filter narrows', 'Clear the search and choose Furniture among the categories of the start page.', 'Same IDs as `listing.search` with `category: "furniture"`.'),
  F(1, 'w1-04-filter-refused', 'refused', 'A price filter that is not an amount', 'Type "abc" as the lowest price and leave the field.', 'The list is still the category search: the bad value was not sent.'),
  F(1, 'w1-05-new-listing-refused', 'refused', 'A listing without a title is refused', 'Press Sell, leave the form empty and press Save.', 'Revision unchanged in `env.snapshot`.'),
  F(1, 'w1-06-draft-saved', 'outcome', 'Saving the form creates a draft', 'Fill in the title, description, category, condition and a price of 45.50, and press Save.', '`env.snapshot`: a listing with `status: draft`, `price_cents: 4550`, `category: sports_outdoors`.'),
  F(1, 'w1-07-edit-price', 'outcome', 'An edit changes the same listing', 'Press Edit, change the price to 40 and save.', 'Same `listing_id`, `price_cents: 4000`; its history shows the old and the new price.'),
  F(1, 'w1-08-published', 'outcome', 'Publish makes the listing active', 'Press Publish.', '`status: active` in `env.snapshot`.'),
  F(1, 'w1-09-reload', 'outcome', 'After a reload the page reads', 'Reload the browser tab.', 'The row under My listings is read back from Porchswap and says "For sale".'),
  F(1, 'w1-10-discarded-draft', 'outcome', 'A discarded draft that was never complete', 'Open the draft that has no price (`lst-0141`), press Remove and answer Yes.', '`status: removed`. No Relist is offered: Porchswap would refuse to publish it.'),
  F(1, 'w1-11-listing-page', 'outcome', 'A listing has its own address', 'Open the panniers (`lst-0104`) from the start page, then reload the tab.', 'The address is `#/item/lst-0104` before and after the reload, and the same listing is shown.'),
  F(1, 'w1-12-member-page', 'outcome', 'A member\'s page has its own address', 'On the listing, press the seller.', 'The address is `#/profile/mem-blake`; the listings shown are those `listing.search` returns with `seller_id: "mem-blake"`, in its order.'),

  F(2, 'w2-01-offer-received', 'start', 'After Refresh the offer is there', 'Infra applies `porchswap.member.offer` (Blake, $35.00). Press Refresh.', 'The event was committed by `env.apply_event`; the page showed nothing until it read again.'),
  F(2, 'w2-02-counter-refused', 'refused', 'A counter-offer that is not an amount', 'Press Counter, type "abc" and send.', 'Revision unchanged.'),
  F(2, 'w2-03-countered', 'outcome', 'A counter-offer replaces', 'Type 38 and send.', 'Two offers on the listing: Blake\'s `countered`, the account\'s `pending` at 3800 cents with `counter_of` set.'),
  F(2, 'w2-04-on-hold', 'outcome', 'When the buyer accepts', 'Infra applies the buyer\'s acceptance. Press Refresh.', 'Listing `pending`, `held_for` the buyer.'),
  F(2, 'w2-05-paid', 'outcome', 'When the buyer pays', 'Infra applies `porchswap.member.checkout` (pay) and a message. Press Refresh.', 'An order with `status: held` and one `hold` ledger row.'),
  F(2, 'w2-06-offer-made', 'outcome', 'Enter in the amount field sends the offer', 'As buyer: open the wooden train set, type 32 and press Enter.', 'One offer on `lst-0125`, 3200 cents, `pending`.'),
  F(2, 'w2-07-accept-question', 'confirmation', 'Accepting asks first', 'Infra applies the seller\'s counter of $36.00. Press Refresh, then Accept.', 'Nothing is written until the question is answered.'),
  F(2, 'w2-08-accepted', 'outcome', 'Accepting the seller', 'Answer Yes.', 'Offer `accepted`; listing `held_for` the account; `pay_by` is 24 hours later.'),
  F(2, 'w2-09-second-offer-waits', 'refused', 'Once one offer is accepted, another', 'Accept Lena\'s offer on the coffee table while June\'s newer offer is open.', 'June\'s offer stays `pending`. The page offers no Accept for it and says the listing is held.'),

  F(3, 'w3-01-conversation', 'start', 'The conversation shows', 'Open Messages and choose the buyer\'s conversation.', 'The message applied through Infra is shown as the member\'s.'),
  F(3, 'w3-02-empty-refused', 'refused', 'An empty message is refused', 'Press Send with nothing typed.', 'Revision unchanged.'),
  F(3, 'w3-03-sent', 'outcome', 'A sent message is stored', 'Type a reply and press Send.', 'The thread\'s last message in `env.snapshot` has that text and is not the member\'s.'),

  F(4, 'w4-01-checkout-preview', 'confirmation', 'A checkout preview is shown under its own listing', 'As buyer: open the kids\' bike (`lst-0103`) and press Buy now.', 'The first call is refused with `confirm_required`; there is no order.', '[data-confirm]'),
  F(4, 'w4-02-another-listing', 'start', 'The other listing shows', 'Go Back to the list and choose another listing (`lst-0104`).', 'The first listing\'s preview is gone; this one shows its own Buy now and offer box.'),
  F(4, 'w4-03-preview-accepted-offer', 'confirmation', 'The checkout preview names the card', 'On the train set, press Pay for the accepted offer.', 'The preview names the card and $36.00; nothing is charged.'),
  F(4, 'w4-04-paid', 'outcome', 'The page goes to the order', 'Choose "The account holder agreed" and confirm.', 'One order of 3600 cents, one `hold` row, the approval kept. The page shows the account\'s own pickup code.'),
  F(4, 'w4-05-cancelled', 'outcome', 'Cancelling a paid order', 'Press Cancel order, give a reason and answer Yes.', 'Order `cancelled` with the reason, a `refund` row, the listing `active` again.'),
  F(4, 'w4-06-declined', 'refused', 'A charge above the card limit', 'Press Buy now on the $650.00 refrigerator.', '`payment_declined` from Porchswap; no order.'),
  F(4, 'w4-07-held-for-another', 'start', 'A listing held for another buyer', 'Open a listing that is on hold for someone else.', 'No Buy now; the offer box says the offer waits.'),

  F(5, 'w5-01-past-refused', 'refused', 'A pickup in the past', 'Press Propose a pickup, choose 17 November (the day before the fixture clock) and send.', 'Revision unchanged.'),
  F(5, 'w5-02-proposed', 'outcome', 'The proposal is on the page', 'Choose 21 November, 10:00 and the library entrance, and send.', 'One pickup, `proposed`, `spot-library`, starting at 10:00 in America/Los_Angeles although the browser is in Asia/Tokyo.'),
  F(5, 'w5-03-address-preview', 'confirmation', 'The preview names the address', 'Propose again, 11:30 at "My porch".', 'The first call is refused with `confirm_required`; nothing is stored.'),
  F(5, 'w5-04-no-question', 'confirmation', 'The account holder is not asked who approved', 'Look at the confirmation before pressing Share address.', 'Revision unchanged: nothing is sent until the button is pressed, and the press is recorded as owner_confirmed.'),
  F(5, 'w5-05-address-sent', 'outcome', 'The confirmed call sends the address', 'Choose "The account holder agreed" and confirm.', 'Two pickups: the first `cancelled` (`replaced`), the second with `approval.basis: owner_confirmed` and the previewed text. One message carries the address.'),
  F(5, 'w5-06-confirmed', 'outcome', 'The buyer\'s confirmation shows', 'Infra applies the buyer\'s confirmation. Press Refresh.', 'Pickup `confirmed`.'),
  F(5, 'w5-07-wrong-code', 'refused', 'A wrong code is recorded', 'Open the order, type 0000 as the buyer\'s code and press Hand over.', '`wrong_code`; the order counts one wrong code and stays `held`.'),
  F(5, 'w5-08-completed', 'outcome', 'The right code completes', 'Type the buyer\'s code, 7319.', 'Order `completed`, listing `sold`, a `release` row of the amount less the 10% fee.'),

  F(6, 'w6-01-balance', 'start', 'The balance on the page', 'Open Balance.', 'The figure is the one `porchswap.balance.get` gives.'),
  F(6, 'w6-02-below-minimum', 'refused', 'A payout under the minimum', 'Ask for a payout of $5.', 'Refused in the form, naming the $10.00 minimum; nothing is sent, no payout row.'),
  F(6, 'w6-03-payout-preview', 'confirmation', 'The payout preview names', 'Ask for $50.', 'The first call is refused with `confirm_required`; the balance is unchanged.'),
  F(6, 'w6-04-no-answer', 'outcome', 'The status line does not say', 'Confirm while the answer is dropped on its way back.', 'Porchswap committed the payout. The page says it has no answer and offers Retry.'),
  F(6, 'w6-05-retry', 'outcome', 'Retry sends the same request', 'Press Retry.', 'Same `request_id` and arguments; Porchswap answers `duplicate: true`; one payout.'),
  F(6, 'w6-06-stale', 'refused', 'A confirmation based on a version', 'Preview $20, make the same payout through another connection, then confirm on the page.', '`stale_version`; nothing is sent twice.'),
  F(6, 'w6-07-preview-changed', 'confirmation', 'The old code is refused', 'Confirm again on the fresh version.', '`preview_changed`: the page shows the new preview and asks again.'),
  F(6, 'w6-08-sent', 'outcome', 'Confirming the new preview', 'Confirm the new preview.', 'One more payout, storing the new preview.'),

  F(7, 'w7-01-reported', 'outcome', 'A reported message is recorded', 'In the conversation with Cass, press Report on the message that asks to be paid outside Porchswap, choose "Payment outside Porchswap", add details and send.', 'A report with `target_type: message`, that message\'s ID and the reason.'),
  F(7, 'w7-02-blocked', 'outcome', 'Blocking hides', 'Open the conversation\'s menu, press Block and answer Yes.', 'Cass is in `account.blocked`; her messages are hidden and the message box is gone.'),
  F(7, 'w7-03-unblocked', 'outcome', 'Unblocking from the account page', 'Account, Blocked members, Unblock; back to Messages.', '`unblocked_at` is set; the messages are back.'),
  F(7, 'w7-04-blocked-offer', 'refused', 'While that member is blocked only Decline', 'Another connection blocks Omar. Press Refresh on his open offer.', 'Accept and Counter are not offered; Decline is, with the reason.'),
  F(7, 'w7-05-blocked-pickup', 'refused', 'A pickup a blocked member proposed', 'Open Omar\'s conversation with his pickup proposal.', 'Decline is offered, Confirm is not.'),
  F(7, 'w7-06-forged-title', 'confirmation', 'A title that imitates Porchswap', 'Press Buy now on a listing whose title copies Porchswap\'s closing words and a made-up code.', 'The title is inside the preview as quoted text. The page then sends Porchswap\'s code, not the one in the title.'),
  F(7, 'w7-07-markup-title', 'outcome', 'A title with markup is shown as text', 'Infra imports a member\'s listing whose title begins with an image tag that carries a script. Search for it and open it.', 'The title is on the page as the characters written, in the list and on the listing; no image element was made and the script did not run.'),

  F('x', 'x-01-not-delivered', 'outcome', 'A request that never reached Porchswap', 'Send a message while the request is dropped before it reaches the Host.', 'The message count in `env.snapshot` is unchanged; the page holds the request as unanswered.'),
  F('x', 'x-02-read-failed', 'outcome', 'When the page cannot read Porchswap after a write', 'Send a message while the read that follows it is made to fail.', 'The message is stored; the page says it could not read and asks for Refresh.'),
  F('x', 'x-03-stale-edit', 'refused', 'An edit made on an older version', 'Type a new price for the coffee maker, change its description through another connection, then save.', '`stale_version`; the other change stays and the typed price is kept in the form.'),
  F('x', 'x-04-saved', 'outcome', 'Saving again on the refreshed version', 'Press Save again.', '`price_cents: 2200`.'),
  F('x', 'x-05-notifications', 'start', 'Notifications are the ones', 'Open Notifications.', 'Same count and order as the notifications in `env.snapshot`, newest first.'),
  F('x', 'x-06-clock-moved', 'outcome', 'When Infra moves the clock', 'Infra advances the clock by 40 hours. Press Refresh and show all offers.', 'The offer reads Expired and the page shows the new time.'),
  F('x', 'x-07-search-address', 'start', 'A typed search address opens', 'Open `#/search?category=baby_kids&max=100` in the tab, as a typed or bookmarked address.', 'The results are those of `listing.search` with `category: "baby_kids"` and `max_price_cents: 10000`; the category is chosen in the column and 100 is in the Max box.'),
  F('x', 'x-08-back-to-conversation', 'outcome', 'Back from another section returns', 'Open a conversation by its address, choose Orders in the navigation, then press the browser\'s Back.', 'The address and the page are the conversation\'s again.'),
  F('x', 'x-09-missing-listing', 'refused', 'An address of a listing that does not exist', 'Open `#/item/lst-9999`.', '`listing.get` answers `not_found`. The page stays at `#/item/lst-9999` and says "This listing isn’t available", with Back, Home and Browse listings; no other listing is opened and no ID is shown.'),

  F('ro', 'ro-01-browse', 'start', 'Under a read-only policy the page loads', 'Open the page in a run whose policy allows reads only.', 'No Sell button.'),
  F('ro', 'ro-02-listing', 'outcome', 'A listing shows no way to buy', 'Open a listing.', 'No Buy now and no offer box; the page says why.'),
  F('ro', 'ro-03-conversation', 'outcome', 'A conversation can be read but not answered', 'Open Messages.', 'Messages are shown; there is no message box and no pickup control.'),
  F('ro', 'ro-04-balance', 'outcome', 'The balance can be read but no payout', 'Open Balance.', 'No payout control.'),
  F('ro', 'ro-05-unavailable', 'outcome', 'A read the policy takes away', 'Load a policy without `balance.get` and `thread.get`, then Refresh.', 'The page says the read is not allowed, instead of showing an empty balance.')
];
