# PriceWatch layout evidence

[Open the side-by-side report](report/index.html) from a checkout. [Structure comparison](layout-compare.txt) · [Reference facts](reference.json) · [Candidate facts](candidate.json) · [Workflow demonstrations](../README.md)

## Measured public workflows

The three expected pairs scored **0.89 / 1.00** on average, above the 0.50 pass mark. Each has a live reference and a screenshot from the running App. The table describes the largest structural differences in the [full output](layout-compare.txt).

| Pair | Layout score | What differs |
| --- | ---: | --- |
| [Browse](report/index.html#browse) | 0.96 | Four cards per row on both sites. The five-item grocery catalog and text filters give pictures 14% of the page, versus 22% with PriceSpy’s longer product grid and category illustrations. |
| [Offers](report/index.html#offers) | 0.79 | Picture share is 4% versus 18%. Each row begins with a [local shop logo](../../PHOTO-CREDITS.md#shop-logos) and includes the city, observation date and eligibility. Details expand in place. There is no store visit button. The price chart has its own tab. The tool detects seven cells versus three, and 78 px rows versus 60 px. |
| [Price history](report/index.html#history) | 0.91 | The Last reported card shows the local shop logo below the price. The tool detects three cells on both pages and row heights of 144 px for PriceWatch and 60 px for the reference, which also includes the shop list. |

Both the original and copied report pictures were checked against SHA-256 hashes. The report contains the six corresponding images. This measures page geometry. Interaction tests and independent MCP checks are documented separately.

## Scope

The visual reference is PriceSpy UK. Public product discovery, price comparison and the price history tab use live pages from a new, signed-out Chrome context. The products and promotions in those captures belong to the reference site. PriceWatch presents its own French grocery observations in euros. The real shopping images in the application have separate attribution in [the asset catalog](../../contribution/assets.catalog.json).

The December 12 reference captures used Chrome 158.0.8127.109. The December 25 candidate captures used Chrome 159.0.8154.113. Both used Playwright 1.56.0, a 1440 × 1000 CSS pixel viewport at device scale 1 and a 2,000 ms settle time on each side. The official script captures up to 2,400 vertical pixels. All three references were captured on 2026-12-12 in America/Chicago. Capture URLs, selected views and the corresponding PriceWatch routes are below. All three PriceWatch 1.1.0 pages were recaptured on 2026-12-25 with the public PALE Web Host from `ee1be4bf7f991443a531f49180a6b27f900ba746`, runtime 1.6.0, Core API 1.2.0, Node 22.16.0 and Python 3.13.2. All candidate routes use isolated run `pricewatch-layout`, `sandbox` profile, account `account-a` and the default evaluation seed at 2026-12-12 12:00 UTC. The signed-out reference captures are unchanged so the two measurements share the same comparison baseline. The App revision is identified in the [delivery evidence](../README.md).

| Workflow | Live PriceSpy UK reference | PriceWatch |
| --- | --- | --- |
| Browse | [Peanut butter results](https://pricespy.co.uk/s/peanut-butter/) | `/#/browse` |
| Offers | [Nutella offers](https://pricespy.co.uk/product.php?p=6668940) | `/#/product/3017620422003` |
| Price history | [Nutella chart](https://pricespy.co.uk/product.php?p=6668940#statistics), reached by selecting **Price history** | `/#/history/3017620422003` |

The reference uses a 3 kg catering pack. The local product is a 400 g jar of the same brand. PriceSpy scrolls to the chart within its product page, so the two product captures share much of their geometry. The history image includes the selected tab, shop selector, time controls, graph and trend panel. The source sites are used only for visual review. No authentication, checkout or alert registration was performed there.

### Private watch screens

**N/A for reference layout measurement** applies to creating, listing, inspecting, editing, pausing or resuming a personal alert and viewing its private match history. PriceSpy UK [retired its logged-in account views](https://pricespy.co.uk/pricespy-is-adopting-a-new-system--ecZPsnlxQAACUAufZ6). On the same product on [Prisjakt Sweden](https://www.prisjakt.nu/produkt.php?p=6668940), selecting the bell labelled **Bevaka pris** opens a [sign-in or account-creation dialog](sign-in.jpg), captured 2026-12-12 at 1440 × 1000. Creating a watch there requires sign-in. Viewing and managing a saved watch also requires the account that owns it. This dialog documents the access boundary and is excluded from both measurement lists. The [workflow evidence](../README.md) shows the corresponding PriceWatch screens with private sandbox data.

## Reproduction

Use the [official comparison scripts](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/ee1be4bf7f991443a531f49180a6b27f900ba746/skills/env/skills/gui-layout-compare/scripts) from the same checkout as the public Web Host. Facts version 9, default pass mark 0.50 and default ceiling 0.97. From the repository root, set `SCRIPTS` and change to the evidence folder. Recompute the offline score and report without contacting any site.

```sh
SCRIPTS="$PWD/skills/env/skills/gui-layout-compare/scripts"
cd apps/pricewatch/evidence/layout
python3 "$SCRIPTS/layout_compare.py" reference.json candidate.json --title "PriceWatch and PriceSpy UK" > layout-compare.txt
```

For a new live measurement use Google Chrome and install the dependency pinned in `tests/gui_layout_compare/requirements.txt`. Reference pages, prices, stock and listings can change.

```sh
python3 "$SCRIPTS/layout_facts.py" reference.json --width 1440 --height 1000 --settle-ms 2000 --shots shots-ref \
  --click 'history=Price history' \
  'browse=https://pricespy.co.uk/s/peanut-butter/' \
  'offers=https://pricespy.co.uk/product.php?p=6668940' \
  'history=https://pricespy.co.uk/product.php?p=6668940'
```

For the candidate, start a fresh sandbox with run ID `pricewatch-layout` on the public Host. The measured run loaded the package using `prepare(appDirectory)` in `runtime/prepare.cjs`, then `start` in `runtime/web/server.cjs` with the returned registry, a new state directory, `app` set to `pricewatch` and `profile` set to `sandbox`. Set `ACCESS` privately to the per-start access link, and `BASE` to the loopback origin without a trailing slash or access fragment. Do not save the access link in the evidence.

```sh
python3 "$SCRIPTS/layout_facts.py" candidate.json --width 1440 --height 1000 --settle-ms 2000 --shots shots-app \
  --first "$ACCESS" \
  "browse=$BASE/#/browse" \
  "offers=$BASE/#/product/3017620422003" \
  "history=$BASE/#/history/3017620422003"
```

Then run the offline comparison above. If a live measurement fails, keep the failed capture and report the error before rerunning the complete set. During collection a browser initially stalled on close after the three reference shots. All three reference URLs were remeasured in a fresh browser, which produced the complete facts and image set used here.
