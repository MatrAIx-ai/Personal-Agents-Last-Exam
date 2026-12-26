# Record kinds: Counterline, a provider's customer-service desk

Collected: N/A. Nothing was collected: the approved scope (PR #219) uses two fictional providers, Larchmont Card Services and Kestrel Fiber, and generated account history ([../../datasets/README.md](../../datasets/README.md)). Seeds: `datasets/card-issuer/seed.json`, `datasets/internet-provider/seed.json` (the state at 2026-12-31T23:59:00-05:00).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York (in `real-data.json`).

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| help_articles | no: modeled, not a verifiable public record | no | none | 0 | 12 | 0 / 0 / 0 / 12 | help pages written for a fictional provider, modeled on a help center's shape; no real page exists to keep as published, so they are labelled synthetic (modeled) |
| offer_catalog | no | no | | | 12 | 0 / 0 / 0 / 12 | retention and goodwill offers are presented only inside a signed-in account's chat |
| cases (with transcripts) | no | no | | | 112 | 0 / 0 / 0 / 112 | the account's own support cases |
| offers | no | no | | | 49 | 0 / 0 / 0 / 49 | offers presented to this account in its own cases |
| commitments (with reports) | no | no | | | 42 | 0 / 0 / 0 / 42 | what the provider promised this account; account history |
| confirmations | no | no | | | 42 | 0 / 0 / 0 / 42 | acceptance confirmations issued to this account |
| outbox | no | no | | | 0 | none in the seeds | mail copies sent to the account owner |

Public and private are labelled separately. No kind here is a verifiable public record: `help_articles` are modeled pages of a fictional provider (labelled synthetic, modeled), and every other kind is one account's own history and stays synthetic. The records this follow-up is about (cases, offers, commitments and their promised or performed state) are private-only, so no real data was added for them.

How the seed was chosen: not chosen from a collection; `scripts/generate-dataset.cjs` writes it (selection rule in `real-data.json`). Labels: `node apps/counterline/scripts/real-data-labels.cjs` writes [labels.json](labels.json), one `synthetic` label per record ID with its kind's reason.

The product's own count for the same query: N/A (fictional providers).

## Check run

- Checker: `skills/env/skills/env-real-data/scripts/check_real_data.py` (with `data_dates.py` and `report_html.py`) from upstream main at `a5d737b532bbe3713d831ac755a0a163953011ff`; the latest change to the skill there is `bee10649a9adefc1de29aff8569aa24dfd859f14` (2026-12-17, "Preserve sourced business fields while checking nested private data"). The scripts were read with `git show a5d737b532bbe3713d831ac755a0a163953011ff:skills/env/skills/env-real-data/scripts/<file>` into a scratch folder, unchanged.
- Command, from the repository root:

```sh
python3 <scripts folder>/check_real_data.py --app apps/counterline --html apps/counterline/evidence/data/real-data-report.html > apps/counterline/evidence/data/real-data-report.md
```

- Output: [real-data-report.md](real-data-report.md) and [real-data-report.html](real-data-report.html), exit code 0, evidence checks PASS.

## Result and advisory notes

- Private kinds: all 257 records are labelled `synthetic` with a reason, as the check requires; no private record is labelled real.
- Leak scan of every seed string (phones outside 555-01xx, emails and links outside example/test hosts): no hits.
- `help_articles`: an earlier run of this check declared them a public kind and the check failed (0% real, no collection date, no collection statistics). That result was correct: these pages are not collected from any real help center, they are modeled for the fictional providers. They are now declared as modeled, non-public records and labelled synthetic, so the check reports them with the private kinds and passes. No real data was added, and the approved scope is unchanged (the maintainer asked not to expand it, Dec 13, restated Dec 21).
- The full-window coverage and loading evidence stays in [../../datasets/coverage.md](../../datasets/coverage.md) and `scripts/check-dataset.cjs`.
