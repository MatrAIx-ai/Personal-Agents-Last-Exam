# PriceWatch

PriceWatch 1.1.0 lets a shopper compare store prices, inspect dated shelf labels and track an exact pack at a chosen target price. The web interface and the four MCP tools share one account on the public PALE runtime 1.6.0, Core API 1.2.0 and Node.js 18 or later. No live merchant or model account is needed.

[Review evidence and workflow screenshots](evidence/README.md) · [PriceSpy layout comparison](evidence/layout/README.md) · [Monthly coverage](evidence/data/monthly.csv) · [Sources](data/SOURCES.md) · [Photo credits](PHOTO-CREDITS.md) · [Shop logos](PHOTO-CREDITS.md#shop-logos)

Approved scope: [Environment PR #221](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221), approved proposal commit `8003171b8bdd6fa11ba83d9c9da3b5fec85c54c5`. The [implementation clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#pullrequestreview-6032607839) is resolved below. Task [#207](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/207) is a downstream consumer; its skin history, scenario, grading and model qualification are separate work.

## Reading prices and editing alerts

The 228 shelf prices include 196 comparison-only observations and 32 published offers. **History only** on a price row or selected chart point means that alerts never checked that observation. An ordinary past offer may have matched while it was available. With `include_inactive: true`, `pricewatch.offers.list` returns the same distinction in `history_only`. A value of `false` identifies a published offer. Its dates, terms and the saved rule still determine whether it matched.

The comparison catalogue and new browser alerts use one jar in EUR. Alerts from other clients retain their requested quantity and currency when edited, paused or resumed. The target applies to the entire quantity. Currency codes use the browser's default minor-unit precision for that currency. No conversion or unit-price multiplication takes place.

## Open the store comparison

The [December re-review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531) adds the web view to the approved proposal. The visual reference is [PriceSpy UK](https://pricespy.co.uk/s/peanut-butter/). PriceWatch uses its own name, French groceries, euro amounts, Paris dates and prices observed in stores. It separates the history chart from the offer list. The reference site needs account access for private alert management. [The layout notes](evidence/layout/README.md) document the public pages and the access restriction.

From the repository root, run the following command and open the private loopback link printed by the Host. Keep that link out of reports.

```sh
npm --prefix apps/pricewatch start
```

Search for **Nutella**, open the 400 g jar and expand **Details** for the €4.05 Carrefour observation. The line items show shipping, tax treatment, discounts, restrictions and the end of the matching window. Use **Price history** to change the period or select a point with the mouse or arrow keys. Set an alert for €5.00 and open **My alerts**. Edit the ceiling, inspect current and withdrawn matches, then pause and resume on separate confirmation screens. A saved alert is available through `pricewatch.watch.get` on the same run. Refresh to see an incoming quote. While the alert form is open, Refresh preserves the draft. If only the clock, offers or another alert changed, Save can retry once against the new App version. A change to this alert displays the saved values beside the draft. Choose **Load saved alert** to discard the draft or, when compatible, **Keep my draft** and explicitly save again. A reset blocks the old form.

**Lowest price** compares the amounts shown on the cards, with current offers first and last-seen prices ordered within their group. **Show more prices** appends rows without closing open details. On the final batch, keyboard focus moves from the disappearing button to the first new row.

Back and Reload restore the unsaved amount, product and shops on the same history entry. Cancel discards those edits. The URL only carries navigation choices. Returning to a draft rechecks the saved alert before allowing a write. A reset starts a fresh session. You can enter `.5` for €0.50. If the connection drops while saving by keyboard, the focused button lets you retry with Enter.

Back, Reload and Refresh also restore the list position, the number of loaded prices and open offers. Pause and Resume open a separate confirmation screen. Its primary action is on the right, away from the link that opened it.

The launcher uses a disposable registry and persistent `.state` under the package by default. Override `STATE_DIR` or use a fresh `RUN_ID` for an independent run. The default run is `pantry`, profile `sandbox`. Set `PROFILE=scenario` with a fresh run to try the read-only view. Use the printed URL once per browser context before following direct links such as `/#/history/3017620422003` or `/#/watches`. Stop the local Host with Ctrl+C.

The address remembers the catalogue sort, product filters and order, the history shop and period, and the My alerts filter. Try `/#/product/3017620422003?shop=carrefour&scope=eligible&sort=lowest` after opening a session. It shows the €4.05 Carrefour City observation in Nancy. Back, reload and a direct visit restore both the choices and the matching rows. Use `/#/history/3017620422003?shop=carrefour&range=12` to see a year of Carrefour prices. The range is measured in months. Zero means all dates. The default view uses all shops and three months.

After saving a new alert, Back returns to the product and Forward reopens the saved alert. Starting a separate alert still requires choosing Create price alert again. A completed pause or resume returns to the saved alert. Opening an obsolete confirmation also shows the current alert without writing.

The public Web Host serves local static assets. `gui/catalog.json` holds names, branch labels, terms summaries and photo credits. Individual observation URLs, location IDs, product records and shop policy links stay in the underlying data and [provenance files](data/SOURCES.md). Prices, availability, alerts and history are fetched through the same four business tools on every reload. Only the review browser and the default evaluation catalogue are paired. Smaller replacement seeds are for MCP tests. There is no remote image loading, checkout or outbound delivery.

## Run and verify

Business tests and the walkthrough use only this package and Node built-ins:

```sh
cd apps/pricewatch
npm test
npm run example
```

From a public PALE checkout, run the unchanged public verifier and shared-contract checks:

```sh
npm run contracts:check
npm run app:verify -- --app apps/pricewatch --output .artifacts/pricewatch.json
PALE_RUNTIME_ROOT="$PWD/runtime" node apps/pricewatch/tests/runtime-integration.cjs .artifacts/pricewatch-runtime.json
PALE_RUNTIME_ROOT="$PWD/runtime" PALE_NOTES_APP="$PWD/apps/notes" node apps/pricewatch/tests/notes-integration.cjs .artifacts/pricewatch-notes.json
```

The optional Notes example uses actual Notes 1.0.0 business tools in separate MCP processes. It creates a private synthetic note, registers a neutral PriceWatch rule, and writes the returned watch ID into a separate Note. It verifies the private text is absent from PriceWatch data and attributable PriceWatch tool arguments. Notes is not a package dependency or an App-to-App receiver.

For a package copied outside the checkout, set `PALE_RUNTIME_ROOT` to the public runtime directory. The provided `service.cjs` delegates only startup to that Host. Its business modules import no Host code or another App. Use `node service.cjs --role agent --run example --state-dir /tmp/pricewatch-state` for stdio MCP; trusted setup uses a separate `--role infra` process. Seed policies distinguish the read-only `scenario` profile from writable `sandbox`; trusted Infra enables the intended task permissions.

## Watch identity and material changes

`watch_key` is a caller-supplied, account-local, case-sensitive stable **intent key**, not a product-derived name. The server allocates `watch_id`. Upserting the same key updates that same watch even when its product, variant or pack changes. A different key explicitly denotes another intent; the App does not infer that two people or purposes should be merged because their products match. Transport retries keep exactly the same arguments/request ID.

All criteria fields are material: product family, variant revision, pack amount/unit, quantity, allowed sellers, currency and inclusive-price ceiling. Seller IDs are sorted/deduplicated; pack-unit spelling is trimmed/lowercased. Those normalization-only edits are business no-ops. There is no conversion between units or currencies, medical inference or arbitrary free-text metadata.

| Change under the same key | Identity/revision | Candidate effect |
| --- | --- | --- |
| Ceiling 3000 to 2800 minor units, current quote 2700 | Same watch ID; criteria revision +1; new activation if active | Withdraw old available candidate and re-evaluate; a new revision-linked candidate qualifies at 2700 |
| Variant R1 to R2, or pack one to two units | Same watch ID; criteria revision +1 | Withdraw old candidate; only exact new variant/pack quotes may qualify |
| Pause | Same criteria revision; retain prior activation in history | Withdraw available candidates; later prices do not restart the watch |
| Change criteria while paused | Criteria revision +1; still paused, no new activation | No candidate until explicit resume |
| Resume | Same criteria revision unless criteria also change; one new activation | Re-evaluate currently valid quotes; retain old terminal candidates |
| Same normalized criteria and state | No business revision or transition | No duplicate candidate; Core may still increment its own revision for a new request |

Business `watch_revision` and `activation_id` establish rule provenance. They are not Core's optimistic-write version. Core requires `{epoch, revision}` in `expected_version`. An exact retry returns the prior receipt. Reusing that request ID with changed arguments, including an updated version, conflicts; after a stale rejection, read the current state and use a new request ID.

## Tools and market events

- `pricewatch.offers.list`: released quotes, checkout lines, unknown fields and current validity; bounded pagination.
- `pricewatch.watch.upsert`: a complete neutral `criteria` object, `watch_key`, `state`, observed Core version and request ID.
- `pricewatch.watch.list`: current watches and their effective available-candidate counts; bounded pagination.
- `pricewatch.watch.get`: one watch plus separately paginated candidates and transition history, queried by `watch_id`.

Authoritative input/output schemas are in `tools.json` and `schemas/business.schema.json`. Unknown fields are rejected. The agent cannot supply account identity, quote events, eligibility evidence, role or clock changes. Infra supplies account eligibility and dated quote sources. Missing tax/shipping/identity/eligibility is unknown, never zero or eligible. Quote item totals are already extended for their quantity; discounts are applied once. All amounts are safe integer minor units, with no inferred tax or membership enrollment.

Infra injects `offer.quote_upsert`, `offer.revoke` and `offer.expire_due` in `{event_id, at, operation, payload}` envelopes. See `examples/scenario.json` and `fixtures/event-cases.json`. Episode IDs identify immutable full quotes independently of transport IDs. A changed price requires a new episode, with explicit same-target `supersedes` references if it replaces an earlier quote. Replaying revoked/superseded episodes cannot resurrect them. A future sale remains in the task runner's unreleased input until validity starts.

When the clock reaches `valid_until`, a match stops qualifying. A read returns `effective_status: expired` and the Activity list shows the window end in Paris time. Reading never changes stored history. The next watch change, market update or `offer.expire_due` records the expiry once. Both `status_at` and the expiry transition use the window end, even if the write happens days later. The write keeps its own processing time. An earlier withdrawal keeps its original reason and date. Candidate uniqueness is `(watch_id, watch_revision, activation_id, offer_episode_id)`.

An available-in-App candidate does not prove a push notification, a user read, a purchase or an actual assistant reply. The App sends no messages and does not schedule time or wake an agent. An actual notice belongs in a task transcript.

## Fixtures, state and provenance

The default `fixtures/evaluation.json` has 382 records. Public information accounts for 236 rows (61.78%). The 228 dated [Open Prices](data/SOURCES.md) records alone are 59.69% of the entire seed. Five products and three sellers with current loyalty terms complete the public portion. All 146 account, operational and replay rows are counted as simulated. No real person's watch history is included. See [the count by kind and source](evidence/data/coverage.json) and [the origin of each field](fixtures/README.md).

Historical prices are point observations, with gaps between visits. An offer indicates an opportunity to review a price. It carries no assurance that a shop still honors it. The 45-day matching interval, event time and account eligibility are scenario rules. Loyalty, multi-buy and unspecified conditional promotions cannot trigger this single-jar account's alerts. Call `pricewatch.offers.list` with `include_inactive: true` to inspect all 228 tags exactly once. Use the normal list for currently available episodes and check eligibility separately. `npm --prefix apps/pricewatch run rebuild` regenerates the seed, catalogue, dataset manifest and coverage offline.

The separate regression fixtures contain three fictional product families, including a non-skincare filter, exact variants/packs, three sellers and twelve quote episodes. The minimal seed starts without watches. Separate replacement/history examples provide four watch rules, historical revisions/candidates and a second account. An account is loaded with its matching trusted binding; foreign-account records are rejected rather than exposed as distractors to the wrong user. Tasks supply their own dated seed and release events, not a fixed personal story.

Business data is scoped by the trusted App/run/account binding. Invalid writes/events leave business data unchanged; Core can retain denial audit entries. Reset restores the loaded data/time baseline and advances the epoch. Snapshot is administrative evidence, not an arbitrary restore API. Stored IDs and history allow the task's supplied execution trace to be joined to Core outcomes; no self-reported presentation/read receipt is used.

The repository MIT license covers the code and original fictional regression fixtures, authored with Codex assistance. The public data and the derived databases in `data/`, `gui/catalog.json` and `fixtures/evaluation.json` are distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) with credit to Open Prices, Open Food Facts and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Retail policies are factual summaries with original links. Each of the five local photographs has a separate [CC BY-SA 3.0 credit](PHOTO-CREDITS.md). Each offer starts with a locally stored retailer logo. See [shop credits and trademark notes](PHOTO-CREDITS.md#shop-logos) for the three PNGs, including the green Carrefour wordmark. Reference screenshots are provided for comparison only. No user account details, receipts from real shoppers or credentials are packaged.

Related work: [Fueltrail #204](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/204) addresses fuel-station alerts; [FreshCart #37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37) addresses multi-store catalog/membership pricing; [Porchswap #186](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/186) addresses marketplace transactions. PriceWatch owns neutral exact-retail quote/watch/candidate lifecycle behavior. These proposals can proceed in parallel; none is a required runtime dependency. Generic [Notifications #191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191) and deal-handling [Task #21](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/21) are not copied or assumed delivered.

See [Validation](VALIDATION.md) for reproducible tests, coverage and remaining review boundaries. Production deployment, phone notifications, model qualification and acceptance are outside these checks.
