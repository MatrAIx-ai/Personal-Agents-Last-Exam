# Layout comparison

[Paired screenshots and measurements](report/index.html) · [Console results](layout-compare.txt) · [Reference facts](reference.json) · [Candidate facts](candidate.json)

The 2026-12-28 run scored all three public comparisons, averaging **0.87** against the default 0.50 pass mark. It measures page structure. Rights, usability, data accuracy and authenticated workflows require separate review.

| Pair | Public reference captured 2026-12-28 | PatentDesk route | Score |
| --- | --- | --- | --- |
| Search | [Google Patents](https://patents.google.com/?q=\(battery+vehicle\)) | `/search?query=battery+vehicle` | 0.90 |
| Patent detail | [Google Patents grant](https://patents.google.com/patent/US11212000B2/en) | `/patents/US11212000B2` | 0.84 |
| Fees | [USPTO fee schedule](https://www.uspto.gov/learning-and-resources/fees-and-payment/uspto-fee-schedule) | `/fees` | 0.85 |

The search terms and grant are identical on both sides. The local search returns four matches. The USPTO reference lists a broader schedule. The local table covers the account's maintenance windows, rate details, history and simulated decisions.

## Capture and replay

The three archived reference captures were reused unchanged. Candidates were measured on the accompanying tree based on `4849b915bae0e37d18733e66ea2998d80f61450e`. PALE Web Host 1.6.0, runtime tree `a8eea6d0732025121161598420a9353d686e9dc6`, Core API 1.2.0, Node 22.22.2, Python Playwright 1.60.0, Chrome 159.0.8154.113, layout facts v9. Both sides use 1280 × 900 CSS pixels. Candidate capture used 1,600 ms after load. The original live capture files do not record the reference delay or browser build. The command below gives the matching public-page recipe with the same delay for a fresh comparison.

Run from the checkout root. The reference files are already packaged. No live page is required to rescore them. For a fresh candidate start the Web Host with the package registry, run `layout`, profile `sandbox`. As in [the capture script](../../scripts/capture-evidence.cjs), use a separate Infra client with the same run and state directory, call `env.snapshot` for the current version, then `env.load_seed` with [the full snapshot](../../fixtures/seed-full.json) and `virtual_now` of `2026-12-31T12:00:00-05:00`. The synthetic account is `acct_inventor_01`. Use the Host's origin as `URL` and its single-use access link as `ACCESS`. Use a scratch directory as `OUT`.

```sh
S=skills/env/skills/gui-layout-compare/scripts
L=apps/patentdesk/evidence/layout
python3 "$S/layout_compare.py" "$L/reference.json" "$L/candidate.json" --title PatentDesk --report "$OUT/report"
```

The candidate and live-reference commands for a new run follow. The packaged reference uses the previously captured `fee_schedule` entry under the pair name `fees`. The original maintenance portal gate was excluded. The archived facts use route-only candidate URLs and point to the six report images. Measurements are unchanged.

```sh
python3 "$S/layout_facts.py" "$OUT/candidate.json" --width 1280 --height 900 --settle-ms 1600 --browser chrome --first "$ACCESS" --shots "$OUT/shots-app" \
  "search=$URL/search?query=battery+vehicle" "patent_detail=$URL/patents/US11212000B2" "fees=$URL/fees"
python3 "$S/layout_facts.py" "$OUT/reference.json" --width 1280 --height 900 --settle-ms 1600 --browser chrome --shots "$OUT/shots-ref" \
  'search=https://patents.google.com/?q=(battery+vehicle)' \
  'patent_detail=https://patents.google.com/patent/US11212000B2/en' \
  'fees=https://www.uspto.gov/learning-and-resources/fees-and-payment/uspto-fee-schedule'
python3 "$S/layout_compare.py" "$OUT/reference.json" "$OUT/candidate.json" --title PatentDesk --report "$OUT/report"
```

## Unscored routes

| Route | Reason for N/A |
| --- | --- |
| File history and Office Action | The [Patent Center file wrapper](https://patentcenter.uspto.gov/applications/17104162/ifw/docs) returned HTTP 403 or a blank page. [Global Dossier](https://globaldossier.uspto.gov/home/result/US/17104162/A/1) rendered an empty application shell. Neither exposed the target document view. |
| Payment portal | [Maintenance Fees](https://fees.uspto.gov/MaintenanceFees/) stopped at sign-in. Only the public fee schedule is scored. |
| Responses, watchlist, alerts | These are private PALE workbench routes. [Workflow evidence](../README.md#sequences) covers response editing, simulated filing, monitoring, policy protections, alerts and Mail. |
