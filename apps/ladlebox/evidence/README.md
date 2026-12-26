# Ladlebox evidence index

Runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, Calendar 1.3.0 at this commit. Results below were run on macOS 27.3 with Node 26.13.1 on the default seed `fixtures/lb-hh2.json` unless noted. All commands start from the repository root.

## Checks

| Check | Command | Result (2026-12-25) |
| --- | --- | --- |
| Public verifier | `npm run app:verify -- --app apps/ladlebox` | passed |
| Business tests (smoke fixture) | `node --test apps/ladlebox/tests/business.test.cjs` | 20 of 20 |
| History loading: three households at 2025-09-15, 2026-06-15 and 2026-11-20; fixtures match the generator; photo credits; cooking steps | `node apps/ladlebox/tests/history.cjs` | 14 of 14 |
| Browser control pass, 1440×900, `America/New_York` browser zone | `node apps/ladlebox/tests/browser.cjs` | 68 of 68 |
| Connected run with real Mail | `node apps/ladlebox/tests/mail.integration.cjs` | 16 of 16 |
| README's Calendar pattern with real Calendar | `node apps/ladlebox/tests/calendar-pattern.cjs` | 8 of 8 |
| Package-only copy, without and with Mail | `node apps/ladlebox/tests/package-only.cjs [--with-mail]` | passed |
| Repository tests | `npm test` | 22 of 22 stages |
| Pinned contracts | `npm run contracts:check` | passed |

## Workflows

| Workflow | Pages | Browser steps (in `tests/browser.cjs`) | Business tests |
| --- | --- | --- | --- |
| W1 Choose recipes | `/menu/<week>` | filter, sort, recipe dialog, change the selection, save, read back over MCP; a stale page is refused; a locked week cannot be edited | selection, totals, limits and cutoff errors; chef's choice; ships short |
| W2 Skip or move a delivery | `/deliveries`, `/deliveries/<week>/change` | skip, receipt, unskip, move, address outside the area refused, cancel | cutoff boundaries in Denver and New York; horizon; new cutoff after a move |
| W3 Plan and preferences | `/account/plan`, `/account/preferences` | preview, confirm, exclude an allergen | preview and confirm, dropped recipes, stale previews |
| W4 Pause, cancel, return | `/account/subscription` and its cancel steps | pause, resume, accept an offer, cancel, reactivate | one choice per cancellation; locked boxes still ship; offers |
| W5 Problems, credits, codes | `/deliveries/<week>`, `/deliveries/<week>/report`, `/account/billing` | report, credit, duplicate refused, late-delivery credit, unknown and valid codes | credit policy, 7-day window, cap per box, promo rules |

## Data

- Coverage, counted from the records `env.load_seed` loaded: [`lb-hh2`](data/coverage-lb-hh2.md) (default), [`lb-hh1`](data/coverage-lb-hh1.md), [`lb-hh3`](data/coverage-lb-hh3.md).
- Real: USDA nutrition for every ingredient, and the dish photos (Wikimedia Commons, credited in [`data/photos.json`](../data/photos.json)). Synthetic: recipes, menus, prices and households. Sources are in [`contribution/dataset.json`](../contribution/dataset.json).

## Mail

Ladlebox to Mail 1.3.0 over `channel.email`: commit and `mail.get` read-back, duplicate publish, publish after a Ladlebox reset, missing grant, drifted schema copy, missing Mail. A committed receipt shows that Mail stored the message, not that a person read it.

## Remaining work

| Item | State |
| --- | --- |
| Real menus, recipes, plans and prices (reviewer's point 1) | Open. HelloFresh's Terms of Use forbid copying them; waiting for the reviewer's choice between the alternatives proposed on PR #306. The `env-real-data` report follows that choice. |
| Layout comparison beside HelloFresh | Not run; no reference pages have been captured. Whether saving them is acceptable was asked on PR #306. |
| `box`, `report`, `billing` layout pairs | N/A, as the reviewer asked: no reference is taken from an order the business filled. |
| Skip and pause horizon | The seeded default of 8 weeks has not been compared with the product. |
| Dish photos | 130 of 219 recipes have one; 89 show a titled placeholder because no CC0 or public-domain photo of the right dish was found on Wikimedia Commons (category, title and full-text search, 2026-12-23). CC BY photos were not used; the reviewer asked for CC0 or public domain. |
| Second-person reproduction and human read of recipes and histories | Not done. |
