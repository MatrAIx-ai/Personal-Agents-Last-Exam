# Mendline history provenance

[Repository check](real-data-report.md) · [HTML report](real-data-report.html) · [Seed hashes, local dates and monthly counts](linked-records.json)

The historical launcher loads one of four independent private accounts. All four
use the clock 2026-12-31 23:59:59 in America/New_York. Each account has requests
in all 24 months of 2025 and 2026. The 120 creation timestamps span 119 distinct
local dates from January 3, 2025 to December 9, 2026. This measures coverage
by request creation, independent of settlement dates. It does not imply daily activity.

| Kind | Count | Reason for private synthetic classification |
| --- | ---: | --- |
| Items | 48 | Household possessions and rented textiles entrusted to an account |
| Parts | 124 | Physical identity and condition of each textile's components |
| Jobs | 120 | Customer briefs, saved constraints and custody histories |
| Quotes | 253 | Individual assessments and offered terms for a specific item |
| Tickets | 97 | Current work instructions and their authorization status |
| Production | 100 | Current and superseded work on those tickets |
| Returns | 120 | Account bookings and return progress |
| Obligations | 107 | Individual charges and balances |
| Cases | 22 | Customer reports and workshop responses |
| Recoveries | 6 | Return attempts attached to material cases |

The repository checker scans the four actual seed files. Its rows are the 48
items and 120 jobs. Job IDs restart in each isolated account. The checker's
bare-ID lookup therefore uses 78 synthetic label keys (48 item IDs and 30
job IDs). To identify a particular record, use its seed path and ID together.
The companion count includes 829 nested records, giving 997 in total.
It counts each nested object once at the same level as the published
[coverage file](../../dataset/coverage.json). Event logs, notifications, cost
lines, attachments and simulator rules are excluded. It checks the original
counts, membership and monthly coverage without modifying the seeds.

The [public observations](../../research/public-sources.json) from around
November 2026 inform workflow design. There is no public catalogue in the
fictional workshop. No provider's private orders, prices, terms or customers
were collected. All stored text and transactions come from the authored
source in [dataset metadata](../../contribution/dataset.json). The generated
initial-condition images have [separate provenance](../../dataset/photos/provenance.json).
There are no public records to sample or fill. Automated checks cannot establish
human realism, copyright clearance or the absence of every identifier.
Independent review remains open.

## Reproduce

Use Python 3.10+ from the repository root. Run on a disposable checkout to
regenerate the evidence. The checker comes from the target branch at
`43bb3f3ab2cf2c48863205ce97470c325d1ab6ca`. Its scripts can be extracted
separately when the PR base predates the checker.

```sh
set -eu
tools=$(mktemp -d)
git archive 43bb3f3ab2cf2c48863205ce97470c325d1ab6ca skills/env/skills/env-real-data/scripts | tar -x -C "$tools"
python3 apps/mendline/dataset/provenance.py
python3 "$tools/skills/env/skills/env-real-data/scripts/check_real_data.py" \
  --app apps/mendline --html apps/mendline/evidence/data/real-data-report.html \
  > apps/mendline/evidence/data/real-data-report.md
```
