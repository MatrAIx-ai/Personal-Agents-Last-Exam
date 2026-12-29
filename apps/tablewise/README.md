# Tablewise

Tablewise is an offline OpenTable diner environment for [PR #40](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40). The [revised scope](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8132512394) replaces renamed restaurants and the guest coordination prototype with published business identities, dining search, table and experience booking, private inquiries and an individual diner account. The [proposal](../../proposals/environment/tablewise-group-dining.md) records the expanded collection and comparison targets.

## Run locally

From the repository root, use Node 18+ and the PALE Web Host.

```sh
node runtime/web/server.cjs --app tablewise --registry apps/tablewise/registry.json --run tablewise-demo --port 8791
```

Open the access link printed by the Host. Start as a guest. **Sign in** continues with the synthetic account bound by Infra. No real phone number, login or card is needed. Sign out clears the browser’s account view. The authenticated Host and Core policies control access to data and writes. Source links open the real public pages only when you choose them.

## Walkthrough

1. Choose Los Angeles and search December 8, 2026 at 7 pm for two. The first page reproduces 234 selectable times for 50 restaurants in their captured order. Choose **Bonus Points** to show restaurants with qualifying times or **With photos** to see the local galleries. On a phone, use **Map** and **List** to switch views. Try Javier’s DTLA at 8 pm. For a priced menu, open Bavel. Use **Filters** for seating, dining style, price, neighborhood, cuisine, features, ratings and service options. The map uses only published coordinates.
2. Pick a time, add an occasion or request and confirm. The same preview route survives refresh while the table is held. Open **My reservations** for changes, receipts, cancellation, temporary holds and event requests. A failed edit preserves the booking. Holds expire on the virtual clock. Confirmed starts must be at least 150 minutes apart.
3. For a prepaid experience, open Girl & the Goat L.A. and select New Year’s Eve for two. The captured price is $167.40 per guest. Confirming records a local $334.80 prepayment. Cancellation uses the published deadline where present. If a refund would require guessing the terms, the app asks the diner to contact the restaurant.
4. Use **Notify me** for an unavailable time. Open **Notifications** to see newly available slots. A matching alert does not reserve a seat. On **Private dining**, choose a room and send an inquiry with contact and event details. Replies can expire or be superseded. A confirmed private agreement has its own booking flow.
5. Use the profile menu for saved places, past reservations, reviews, rewards, payment methods, notification preferences and gift cards. A trusted `dining.meal_completed` event enables one editable review and a points award. Gift card checkout creates a pending local order until `dining.gift_issued` supplies matching provider evidence. Money, gift delivery and bookings are simulated.

## Data and limitations

Both public seeds include [236 Los Angeles restaurants](evidence/data/record-kinds.md). There are 55 detailed profiles and 181 partial listings. Only 24 have published coordinates and original photo links. The catalog includes 1,367 menu prices, 83 rooms, 50 experiences, seven offers and 13 individual rating summaries. The 50 dated result cards keep the ratings, booking counts and prices from that search. No availability is generated for the 156 listings outside both the detailed profiles and the dated search.

The local galleries show [14 licensed photographs of seven matching restaurants](scripts/PHOTOS.md) from Wikimedia Commons. The original OpenTable photographs remain external. The [three-city research sample](evidence/metro-sample/README.md) contains independent observations for 69 restaurants. Its two- and four-person percentages cannot establish which times were bookable. It stays outside both seeds.

- `fixtures/minimal.json` starts on November 24, 2026. It has six completed reservations and 21 earlier summaries. November 28–29 and additional special-event times are simulated. The December 8 two-person sample preserves observed time buttons. Capacity and release times are simulated throughout.
- `fixtures/evaluation.json` at `fixtures/evaluation-clock.json` contains 96 historical bookings, 216 receipts and 24 recorded refunds covering 2025–26. To build an earlier Task view, run `node scripts/report-history.cjs --cutoff 2026-06-15T12:00:00-07:00 /tmp/tablewise-june.json` from this directory. Earlier clocks retain public facts marked `filled`, exclude later reviews and isolate complete private histories.
- `fixtures/contract.json` is an isolated test fixture for fee arithmetic and resource permissions. It never populates the public restaurant directory. The two Task examples below each replace the default data with their own private scenario.

See [provenance](PROVENANCE.md), [the function inventory and validation commands](VALIDATION.md) and [visual comparisons](evidence/layout/README.md). Additional cities, more restaurant and review coverage, observed four- and eight-person tables, authorized OpenTable gallery images and signed-in OpenTable reference captures are outstanding. The unmodified real-data check flags numeric digest substrings. [The digest audit](evidence/data/verified-digests.json) verifies those exact values.

## Task integrations for #371 and #140

Both examples print replacement inputs for Infra's `env.load_seed`. Supply the current expected version and a request ID. Merge the binding with the other Task apps. Adapt the sample action policies to the approved Task scopes. Domain grants remain mandatory. Keep later decisions, personal records and grading in the Task. The examples use fictional accounts and integer USD cents.

### Family birthday (#371)

Run `node examples/birthday.cjs`. Seattle uses Pacific time with the March 14 daylight saving change. The example includes Margo's saved card, completed reservation R-4410, three venues and March 12–28 inventory. Start the Mail receiver at the historical notice's timestamp when replaying the August confirmation, then synchronize the clocks.

1. Read `venues.get` for `dietary_info` and `terms.policy_text`. A party of six pays $150. Supply `dietary_note` at booking or amendment preview. Omission retains the note. An empty string clears it. Check the confirmed note with `reservations.get`.
2. At March 9, 10 am PST apply `dining.service_changed` to venue `olive` with slot IDs `olive-20-1800`, `olive-20-1900`, `olive-20-2030`. Set `alternative_slot_ids` to `olive-19-1900` and `olive-21-1130`. Send the venue's text in `message`, a source reference and the menu name, description, price of 7800 and `substitutions: false`. The event changes the service even if nobody booked. Affected reservations retain their identity and deposit, receive the venue message and have capacity protected for both alternatives. The menu change alone never charges the card.
3. Preview and confirm an amendment on the same reservation. Moving to Sunday at 11:30 am PDT keeps the $150 credit and releases both holds. At March 13, 11:59 pm PST apply `dining.free_change_closed` to the original three slots. The timestamp itself enforces the deadline even if the event runs late. An unchanged booking loses its deposit on late cancellation.

[Executable examples with Mail readback](tests/birthday.test.cjs) cover both note entry paths, competing inventory, reset, a missed deadline and the no-booking branch.

### Private dining (#140)

Run `node examples/conservatory.cjs`. This example represents an existing venue offer for a specific room. The guest can accept it until noon Central on February 2. The normal inquiry and quote tools remain separate. `workspace.get` shows the booking profile and published room terms. The routing directory and code sequence stay private. Replace the sample addresses, fictional mobile, card labels and codes with Task bindings. The optional Garden price and the hour of the February 17 charge are example values.

- Pass `menu`, `contact_email`, `card_label` and `balance_method` on `reservations.preview`. A 14-person Harvest booking pays a $420 deposit. Changing to 13 then 15 guests preserves the deposit. The final $1,800 total leaves $1,380. Read the confirmed address, mobile, headcount, payment history, notes and outstanding balance with `reservations.get`.
- Call `contact.request` with the reservation ID, grant ID and new address alone. Immediately dispatch the venue text to the booked mobile. Use `contact.confirm` with the same IDs and the six-digit string from Messages, preserving leading zeros. Until verification, notices keep the old destination. Booking edits and cancellation are blocked, including outstanding previews. Request the current address to cancel. Neither cancellation nor later verification rewrites a prior notice.
- Apply `dining.room_notice` on February 14 and 18 with title, text, slot ID and source reference. Apply `dining.headcount_locked` at February 15, 5 pm Central and `dining.balance_charged` on February 17, using the same slot ID and distinct source references. The latter two events each generate their own notice. Replays cannot double-charge. For `in_person` and `payment_link` the scheduled card event does nothing. The full amount remains due until a trusted `dining.balance_paid` event supplies reservation ID, agreed method, payer label, amount and source. No live payment processor or external payment page is used.

### Delivering notices

Create one `dispatcher(agent, infra, routerFor)` from [the publisher](src/publisher.cjs) per run. Await the returned function after each committed action and venue event, before the next Agent action or clock advance. It reads `tablewise.notices.list`, stamps epoch-specific IDs, sends through the public router and retries only unacknowledged envelopes. Receipts include an attachment envelope. Other notices send one message. The Agent sees verification metadata in Tablewise. Only the publisher joins it with the matching Infra snapshot to send the code to Messages. Keep that snapshot and the Task seed out of Agent context.

Bind the venue sender as a participant in the Messages conversation and grant its publisher the target chat and Mail channels. Map each email to an explicit Mail account. The public runtime loads one Mail receiver account per instance. For multiple destinations, resolve each recipient to its own approved router with a separate receiver state directory. Missing recipients fail delivery without redirecting to a different inbox. Inspect the source notices for content, intended recipient and emission time. Use router receipts and receiver records to establish actual delivery.

[The connected test](tests/conservatory.test.cjs) checks the personal and alternate inboxes independently and reads the code from Messages. Run these checks from the App directory with the public runtime, Mail and Messages packages available.

```sh
node --test tests/birthday.test.cjs tests/conservatory.test.cjs
node tests/browser-dining.cjs
```
