# Porchswap: delivery evidence

This directory holds what `docs/submission-evidence.md` asks a delivery to show beside its tests: the pages next to the product they follow, the pages working step by step, and where the data falls in 2025 and 2026. Every command and its result is recorded in [`contribution/evidence.md`](../contribution/evidence.md); this file is the index into the pictures and the reports.

| | |
| --- | --- |
| App | Porchswap 1.0.0 on the public runtime 1.6.0, served by the shared Web Host (`runtime/web/server.cjs`) with `apps/porchswap/web.registry.json` |
| Code | the commit that holds this file; the frames in `gui/` were written by the browser test run on that tree |
| Browser | Chromium 149.0.7827.55 driven by Playwright 1.65.1 on Node v20.20.2. Window 1280 by 900, and 390 by 844 for the phone frames, device scale 1. Browser time zone Asia/Tokyo; Porchswap's is America/Los_Angeles |
| Account | the synthetic account of `fixtures/minimal.json` (Dana Okafor), clock 2026-11-18 09:00 -08:00, in the runs `porchswap-web` (profile `sandbox`) and `porchswap-web-read-only` (profile `scenario`) |
| Scope | The approved plan is MCP only and lists a GUI as out of scope. The pages were added afterwards and are delivered, so they are shown here the way the contract asks of a GUI. Reviewer agreement to that addition is asked for in the PR. |

## Delivery evidence index

B is `tests/business.test.cjs`, M is `tests/mcp.test.cjs` (real Core, router and Mail over MCP stdio), W is `tests/web.browser.cjs` (real Chromium). Sequences are in [`gui/SEQUENCES.md`](gui/SEQUENCES.md), one row per frame.

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence | Business and MCP tests | Dependency result | Date report | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 Listings: browse, search, sell | required; runtime 1.6.0 | [home](reference/offerup-01-home.png), [search](reference/offerup-02-search.png), [category](reference/offerup-03-category.png), [posting form](reference/appstore-offerup-02-post-item.jpg), [the form filled in and listed](reference/video-mercari-sell-01-form.png), [the seller's own listings](reference/appstore-mercari-08-selling.jpg) | [W1](gui/SEQUENCES.md#w1-listings), 10 frames | B "W1 ..." (3), M "Core" | none | not a Task | passed |
| W2 Offers | required | [listing with Make offer](reference/offerup-04-listing.png), [the offer sheet](reference/appstore-mercari-01-make-offer.jpg), [a price agreed in the chat](reference/appstore-offerup-03-chat.jpg); the seller's Accept, Counter and Decline are in no public picture, see below | [W2](gui/SEQUENCES.md#w2-offers), 9 frames | B "W2 ..." (3), B "expiry ..." | none | | passed; one screen by alternative |
| W3 Messages | required | [a conversation](reference/appstore-mercari-06-chat.jpg), [a chat about a listing](reference/appstore-offerup-03-chat.jpg); the inbox list is in no public picture | [W3](gui/SEQUENCES.md#w3-messages), 3 frames | B "W3 ..." (2) | none | | passed; one screen by alternative |
| W4 Checkout and orders | required | [listing with price, fee and the ways to buy](reference/appstore-mercari-02-listing.jpg), [payment method at checkout](reference/appstore-mercari-07-checkout-payment.jpg), [payments taken](reference/appstore-mercari-05-payments.jpg); an order after payment is in no public picture | [W4](gui/SEQUENCES.md#w4-checkout-and-orders), 7 frames | B "W4 ..." (2), B "confirmation ..." (2), M "Core" | none | | passed; one screen by alternative |
| W5 Pickup and handoff | required | [a time agreed in the chat](reference/appstore-offerup-03-chat.jpg), ["Ready for pickup" on a listing](reference/video-offerup-local-02-listing.jpg); the pickup code is Porchswap's own rule and has no screen in the originals | [W5](gui/SEQUENCES.md#w5-pickup-and-handoff), 8 frames | B "W5 ..." (3), B "as buyer ..." (2) | none | | passed |
| W6 Balance and payouts | required | [the balance on the account page](reference/appstore-mercari-04-account-balance.jpg), [what the seller earns from a sale](reference/video-mercari-sell-03-pricing.png); the transfer to a bank is in no public picture | [W6](gui/SEQUENCES.md#w6-balance-and-payouts), 8 frames | B "W6 ...", M "Time" | none | | passed; one screen by alternative |
| W7 Safety: report, block | required | [a member's profile and what is verified](reference/appstore-offerup-05-profile.jpg), [the menu on a conversation](reference/appstore-mercari-06-chat.jpg); what the menu holds is in no public picture | [W7](gui/SEQUENCES.md#w7-safety), 6 frames | B "W7 ..." (2) | none | | passed; by alternative |
| Lost answers, stale forms, the clock | required of every page | not a reference matter | [Across the pages](gui/SEQUENCES.md#across-the-pages), 6 frames | M "Core", M "Time" | none | | passed |
| Read-only profile | required | not a reference matter | [Read-only profile](gui/SEQUENCES.md#read-only-profile), 5 frames | W, 8 read-only checks | none | | passed |
| Phone width | delivered | [home](reference/offerup-05-home-phone.png), [search](reference/offerup-06-search-phone.png), [listing](reference/offerup-07-listing-phone.png), and the apps' own search screens: [OfferUp](reference/appstore-offerup-06-search.jpg), [Mercari](reference/appstore-mercari-09-search.jpg) | [Phone](gui/SEQUENCES.md#phone-390-pixels-wide), 14 frames | W "No page scrolls sideways ..." and the next check | none | | passed |
| Mail notifications | delivered optional; Mail 1.3.0 | no screen | no screen of Porchswap's; Mail's inbox is read through Mail's own Infra | B "Mail sender ...", M "Mail: ..." (9) | real router and real Mail: delivered, duplicate, conflict, rejected, unknown, lifecycle change; see `contribution/evidence.md`, "Messaging" | | passed |
| History, 2025 to 2026 | required of an Environment | no screen | load and read run: [`coverage/query.json`](coverage/query.json) | `tests/history.test.cjs` (7) | none | [`coverage/report.md`](coverage/report.md) | passed; December 2026 is after the clock and has no records |

## Reference comparison

### Which product, and how it was pictured

The plan names Facebook Marketplace, OfferUp and Mercari as the products whose workflows Porchswap follows. There are 27 pictures of them here, of three kinds. For each one [`reference/references.json`](reference/references.json) gives the address, the time, what it shows, what was changed and the file's SHA-256.

- **OfferUp's web pages, signed out (9).** Captures of offerup.com taken on 1 December 2026 by the package author with [`tools/capture-reference.cjs`](tools/capture-reference.cjs), at the same window sizes as Porchswap's frames. They cover what the site shows without an account: home, search, a category, a listing, and the two places where it stops and asks for one.
- **App Store preview images (12).** The pictures OfferUp and Mercari publish on their apps' App Store pages ([OfferUp](https://apps.apple.com/us/app/id468996152), [Mercari](https://apps.apple.com/us/app/id896130944)), fetched the same day at the addresses Apple's lookup service gives, with [`tools/collect-public-references.cjs`](tools/collect-public-references.cjs). They are the apps' own screens for what the web keeps behind an account: the posting form, the offer sheet, a conversation, the payment method at checkout, the seller's own listings, the account page with its balance. Each is the publisher's own composition, a screen with a headline around it; it is kept whole and scaled to 700 pixels wide. The record has the app version each set belongs to, because a store page changes with releases.
- **Stills from the companies' own videos (6).** Four from a short on [Mercari's channel](https://www.youtube.com/@mercari_app), which records the Sell an item form from empty to "Your listing is live", and two from a short film on [OfferUp's channel](https://www.youtube.com/@OfferUp). These are the channels mercari.com and about.offerup.com link to. The videos were played signed out, and a still is the player's picture with its controls hidden.

Masked: in the web captures, members' photos and advertisers' pictures (blurred), the seller's name, picture and rating on a listing (blurred), and the cookie notice (hidden, not accepted); the site's location was set to Seattle, WA, so that the place it guesses from the capturing machine's address is not in the picture. In the store images and the stills, pictures of people are blurred: the portrait in a sample profile, a listing photo that shows people. The names in them are the publishers' sample names and are left as they are. Nothing was typed into any of these sites and nothing was sent to them. The pictures are not under this package's licence: see [`reference/NOTICE`](reference/NOTICE).

Not used, and why. Facebook Marketplace shows a log-in page to a signed-out visitor. Mercari's website, signed out and scripted, answers "No results found" to every search, and its selling page answers with a robot check, which was left alone. The help centres of both products are text without pictures of the screens, so they are cited for the rules of a workflow in `contribution/evidence.md` and not offered as pictures. Of the videos the two channels listed on 1 December 2026, the twelve whose titles are about the product were gone through a second or two at a time; the others are, by their titles, advertisements with actors and stories about sellers.

### Side by side

Each row is one page of the original and the Porchswap frame for the same step. A reference is a workflow comparison: the structure and the content are compared, not the branding.

| OfferUp | Porchswap |
| --- | --- |
| <img src="reference/offerup-01-home.png" width="420"> | <img src="gui/w1-01-browse.png" width="420"> |
| `offerup-01-home`: the signed-out home page, <https://offerup.com/> | [`w1-01-browse`](gui/SEQUENCES.md#w1-listings): W1 step 1, the page as it opens |
| <img src="reference/offerup-02-search.png" width="420"> | <img src="gui/w1-02-search.png" width="420"> |
| `offerup-02-search`: results for "stroller", <https://offerup.com/search?q=stroller> | `w1-02-search`: W1 step 2, "stroller" typed in the search box |
| <img src="reference/offerup-03-category.png" width="420"> | <img src="gui/w1-03-filter-category.png" width="420"> |
| `offerup-03-category`: a search narrowed to one category | `w1-03-filter-category`: W1 step 3, the Furniture filter |
| <img src="reference/offerup-04-listing.png" width="420"> | <img src="gui/w4-02-another-listing.png" width="420"> |
| `offerup-04-listing`: a listing page, found through a search for "bike panniers" | `w4-02-another-listing`: W4 step 2, a listing opened from Browse |
| <img src="reference/offerup-08-make-offer-signed-out.png" width="420"> | <img src="gui/w2-06-offer-made.png" width="420"> |
| `offerup-08-make-offer-signed-out`: Make offer pressed without an account | `w2-06-offer-made`: W2 step 6, an offer made from the listing |
| <img src="reference/offerup-09-post-signed-out.png" width="420"> | <img src="gui/w1-06-draft-saved.png" width="420"> |
| `offerup-09-post-signed-out`: Post pressed without an account | `w1-06-draft-saved`: W1 step 6, the listing form saved as a draft |
| <img src="reference/offerup-05-home-phone.png" width="200"> | <img src="gui/phone-01-browse.png" width="200"> |
| `offerup-05-home-phone`: the home page at 390 pixels | `phone-01-browse` |
| <img src="reference/offerup-06-search-phone.png" width="200"> | <img src="gui/phone-01-browse.png" width="200"> |
| `offerup-06-search-phone`: search results at 390 pixels | `phone-01-browse`: Browse is the result list |
| <img src="reference/offerup-07-listing-phone.png" width="200"> | <img src="gui/phone-09-browse-open.png" width="200"> |
| `offerup-07-listing-phone`: a listing at 390 pixels | `phone-09-browse-open`: a listing opened from Browse on a phone |

### What is the same, and what is different on purpose

| Page | The same | Different, and why |
| --- | --- | --- |
| Browse and home | A header with the name, one search box and the button to sell; a row of sections under it; listings as a grid of tiles, each with a picture area, the price and the title. | OfferUp's home leads with tiles to browse by category and with promoted rows. Porchswap opens on the listings themselves: one town's market of a few dozen listings has no need of a landing page. Porchswap has no photos, because the approved plan has no assets, so a tile shows the drawing of its category where OfferUp shows the member's photo. A tile names the seller and their rating where OfferUp names the place: every Porchswap listing is in the same town. |
| Search and filters | The word searched stays in the box; category, price range and condition narrow the results; results keep the tile layout. | OfferUp puts the filters in a column on the left and adds a sort order. Porchswap puts the same three filters in a row above the grid, and has no sort: `listing.search` returns newest first and takes no other order. A price that is not an amount is named and ignored (`w1-04-filter-refused`). |
| Listing | Price above the title, when it was listed, the condition and the description, the seller with rating and join date, and the ways to ask and to offer. | OfferUp gives a listing its own page with a photo gallery on the left. On a wide window Porchswap opens the listing beside the list, so the next one is a click away, and gives it the whole screen on a phone. There is no gallery. Porchswap has Buy now, because payment is taken in the app and held until the pickup code is entered; a local OfferUp sale is settled in the chat. The offer amount and the message box are on the page, not behind a button. Report and block are in the seller's menu, where OfferUp has a flag. |
| Offer, post | The same entry points: an offer from the listing, a listing from the header's button. | OfferUp stops a signed-out visitor at both and asks for an account. Porchswap's page is already the account holder's own session, opened with the Host's access link, so the step goes through. |
| Phone | One column, the search on top, tiles two across, the listing as a full screen with its actions within reach of the thumb. | OfferUp keeps Ask and Make offer in a bar fixed to the foot of a listing and its sections in a menu. Porchswap has a tab bar of five sections on lists and hides it while a listing or a conversation is open; the listing's actions are in the page under the price. |

### Side by side: the screens behind an account

The originals here are phone screens, so a pair compares what the screen holds and in what order, not the width of the window.

| The original, from its publisher | Porchswap |
| --- | --- |
| <img src="reference/appstore-offerup-02-post-item.jpg" width="220"> <img src="reference/video-mercari-sell-01-form.png" width="220"> | <img src="gui/w1-05-new-listing-refused.png" width="420"> |
| `appstore-offerup-02-post-item`, `video-mercari-sell-01-form`: the posting form in each app, empty | [`w1-05-new-listing-refused`](gui/SEQUENCES.md#w1-listings): W1 step 5, the form, saved empty |
| <img src="reference/video-mercari-sell-02-details.png" width="220"> <img src="reference/video-mercari-sell-03-pricing.png" width="220"> | <img src="gui/w1-06-draft-saved.png" width="420"> |
| `video-mercari-sell-02-details`, `-03-pricing`: the form filled in, then the price and what the seller earns | `w1-06-draft-saved`: W1 step 6, the same fields saved as a draft, with Publish |
| <img src="reference/video-mercari-sell-04-listed.png" width="220"> | <img src="gui/w1-08-published.png" width="420"> |
| `video-mercari-sell-04-listed`: "Your listing is live" | `w1-08-published`: W1 step 8, the listing after Publish |
| <img src="reference/appstore-mercari-08-selling.jpg" width="220"> | <img src="gui/w1-09-reload.png" width="420"> |
| `appstore-mercari-08-selling`: the seller's own listings, with Edit on each | `w1-09-reload`: W1 step 9, My listings with one opened: Edit, Hold for a buyer, Mark as sold, Take down |
| <img src="reference/appstore-mercari-01-make-offer.jpg" width="220"> | <img src="gui/w2-06-offer-made.png" width="420"> |
| `appstore-mercari-01-make-offer`: the offer sheet on someone else's listing | `w2-06-offer-made`: W2 step 6, an offer made from the listing, with Change amount and Withdraw |
| <img src="reference/appstore-mercari-02-listing.jpg" width="220"> <img src="reference/video-offerup-local-02-listing.jpg" width="300"> | <img src="gui/phone-09-browse-open.png" width="220"> |
| `appstore-mercari-02-listing`, `video-offerup-local-02-listing`: a listing in each app, with the ways to buy and to offer | `phone-09-browse-open`: a listing on a phone, with Buy now and the offer field |
| <img src="reference/appstore-mercari-07-checkout-payment.jpg" width="220"> <img src="reference/appstore-mercari-05-payments.jpg" width="220"> | <img src="gui/w4-01-checkout-preview.png" width="420"> |
| `appstore-mercari-07-checkout-payment`, `-05-payments`: the payment method at checkout, and what a listing says about payment | `w4-01-checkout-preview`: W4 step 1, the amount, the card and who holds the money, before anything is charged |
| <img src="reference/appstore-offerup-03-chat.jpg" width="220"> | <img src="gui/w5-06-confirmed.png" width="420"> |
| `appstore-offerup-03-chat`: a price and a time settled in the chat | `w5-06-confirmed`: W5 step 6, the conversation with the confirmed pickup above it |
| <img src="reference/appstore-mercari-06-chat.jpg" width="220"> | <img src="gui/phone-12-messages-open.png" width="220"> |
| `appstore-mercari-06-chat`: a conversation, the listing pinned under the name | `phone-12-messages-open`: a conversation on a phone |
| <img src="reference/appstore-mercari-04-account-balance.jpg" width="220"> | <img src="gui/phone-06-balance.png" width="220"> |
| `appstore-mercari-04-account-balance`: the balance on the account page | `phone-06-balance`: Balance on a phone, with the withdrawal form under the figure |
| <img src="reference/appstore-offerup-05-profile.jpg" width="220"> | <img src="gui/w4-02-another-listing.png" width="420"> |
| `appstore-offerup-05-profile`: a member's profile | `w4-02-another-listing`: the seller on a listing: rating, sales, neighbourhood, join date, and the menu with Report and Block |
| <img src="reference/appstore-offerup-06-search.jpg" width="220"> <img src="reference/appstore-mercari-09-search.jpg" width="220"> | <img src="gui/phone-01-browse.png" width="220"> |
| `appstore-offerup-06-search`, `appstore-mercari-09-search`: search in each app | `phone-01-browse`: Browse on a phone |
| <img src="reference/video-offerup-local-01-search.jpg" width="300"> | <img src="gui/w1-02-search.png" width="420"> |
| `video-offerup-local-01-search`: search results as OfferUp's own film draws them | `w1-02-search`: W1 step 2 |

What these add to the table of differences above. Both apps ask for photos first when posting, and Mercari for a brand and a delivery method; Porchswap's form has neither, because the plan has no assets and every sale is handed over in person. Mercari shows the seller what they will earn while they set the price; Porchswap names the fee where it is taken, on the order at the handoff and beside the ledger row. Mercari's offer sheet suggests three amounts; Porchswap takes the amount typed and says how far it is from the price asked. Both apps keep the listing pinned at the top of a conversation, and so does Porchswap, which adds the pickup above the messages because a pickup is a record there and not only a sentence in the chat. Mercari's checkout chooses among payment methods; Porchswap has the one card on the account and puts the charge, the card and the hold in a sentence the account holder has to confirm.

### Screens behind an account: what is pictured, and what is not

These are the eleven screens a signed-out visitor cannot open. Five are pictured from the publishers' own material above, and the balance of a sixth. For the rest no public picture was found. Making one would take two verified accounts acting on each other, or a real payment with a card and a payout to a bank account, or an account old enough to have an inbox, whose content would then be other members' names and messages. For a reference that cannot be reached `docs/submission-evidence.md` asks for the reason and a reviewed alternative; the table gives both, and the alternatives are put here for that review.

| # | Screen of the original | Porchswap frames | Reference |
| --- | --- | --- | --- |
| 1 | The posting form: title, category, condition, price | `w1-05-new-listing-refused`, `w1-06-draft-saved` | pictured: `appstore-offerup-02-post-item`, `video-mercari-sell-01-form` to `-04-listed` |
| 2 | "Selling": the member's own listings, one opened to edit | `w1-07-edit-price`, `w1-08-published`, `w1-09-reload` | pictured: `appstore-mercari-08-selling` |
| 3 | The offer box on someone else's listing | `w2-06-offer-made`, `w2-07-accept-question` | pictured: `appstore-mercari-01-make-offer` |
| 4 | An offer received on one's own listing: accept, counter, decline | `w2-01-offer-received`, `w2-03-countered` | not public: it exists only between two accounts, one of which has made an offer to the other. Alternative: the buyer's side of the same exchange (`appstore-mercari-01-make-offer`), an offer answered in the chat (`appstore-offerup-03-chat`), and the three answers as Mercari's own help page gives them ([How does Offer work for sellers?](https://www.mercari.com/us/help_center/article/330/)) |
| 5 | The inbox: the list of conversations | `phone-04-messages`, `w3-01-conversation` | not public as a list: a new account's inbox is empty and a used one is other members' names and messages. Alternative: the conversation itself (`appstore-mercari-06-chat`) and the inbox's place in the tab bar (`appstore-offerup-06-search`) |
| 6 | A conversation, with a time and place to meet | `w3-03-sent`, `w5-02-proposed`, `w5-06-confirmed` | pictured: `appstore-offerup-03-chat`, `appstore-mercari-06-chat` |
| 7 | Checkout: the amount, the payment method, the confirmation | `w4-01-checkout-preview`, `w4-03-preview-accepted-offer` | pictured: `appstore-mercari-07-checkout-payment`, `appstore-mercari-02-listing` (price and fee), `appstore-mercari-05-payments` |
| 8 | An order after payment, and after it is completed or cancelled | `w4-04-paid`, `w4-05-cancelled`, `w5-08-completed` | not public: it needs a real purchase paid with a card, and a second one cancelled. Alternative: how Mercari groups a seller's sales by state, "In progress" and "Completed" (`appstore-mercari-08-selling`); Porchswap's states are compared with the stored order in the sequence itself |
| 9 | Balance and payout to a bank account | `w6-01-balance`, `w6-03-payout-preview`, `w6-08-sent` | the balance is pictured (`appstore-mercari-04-account-balance`), and what a sale adds to it (`video-mercari-sell-03-pricing`). The transfer form is not public: it needs a balance from a real sale, a verified identity and a bank card or account. Alternative: Mercari's own account of cashing out a balance, by Instant Pay or by direct deposit ([Getting Paid](https://www.mercari.com/us/help_center/topics/payouts/guides/getting-paid/)) |
| 10 | Notifications | `x-05-notifications` | not public as a list, for the same reason as the inbox. Alternative: none in a picture; Porchswap's page is checked against `env.snapshot`, same count and order |
| 11 | Reporting a message or a member, blocking, the list of blocked members | `w7-01-reported`, `w7-02-blocked`, `w7-03-unblocked` | not public: it needs an account inside a conversation with another member. Alternative: the profile a report or a block starts from (`appstore-offerup-05-profile`) and the menu on a conversation (`appstore-mercari-06-chat`) |

## Workflow sequences

[`gui/SEQUENCES.md`](gui/SEQUENCES.md) is written by the browser test itself (`node apps/porchswap/tests/web.browser.cjs --evidence apps/porchswap/evidence/gui`), with [`gui/sequences.json`](gui/sequences.json) beside it. It has one row per frame, in order within each workflow: the stage (start, action, confirmation, outcome, refused), what was done, what was expected, and what the test compared in Porchswap's own state over a separate Infra or Agent connection. A frame is written only after its check has passed. Each sequence has its refusals in it: a form that is not filled in, an amount that is not an amount, a wrong pickup code, a charge above the card's limit, a stale version, a lost answer and its retry. The steps are named in `tests/web.frames.cjs`.

Every frame is the whole window, not a crop. After a browser write the test reads the same run through Infra (`env.snapshot`); after an event applied through Infra the page shows it only once Refresh is pressed; a reload reads the state back (`w1-09-reload`).

## Data coverage

[`coverage/report.md`](coverage/report.md): the delivered history, `fixtures/history.json`, by source and by month, with its gaps, what is only scheduled after the fixture clock, and its provenance. [`coverage/query.json`](coverage/query.json) is the run that loads it into a real Core and reads it back as the Agent, at the fixture clock and at three earlier instants.

## Making these again

```
npm ci && npx playwright install chromium          # repository root, once
node apps/porchswap/tests/web.browser.cjs --evidence apps/porchswap/evidence/gui
node apps/porchswap/evidence/tools/capture-reference.cjs
node apps/porchswap/evidence/tools/collect-public-references.cjs
node apps/porchswap/scripts/coverage.cjs --build && node apps/porchswap/scripts/coverage.cjs --query
```
