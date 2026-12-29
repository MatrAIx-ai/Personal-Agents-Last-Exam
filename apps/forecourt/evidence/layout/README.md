# Inventory, vehicle detail and review comparison

[HTML with paired screenshots](report/index.html) · [Scores](layout-compare.txt) · [Reference facts](reference.json) · [App facts](candidate.json)

The implementation was recaptured at [3b8e86d14](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/3b8e86d14e51e1033a8ae78f2c639a029d9a28bb/apps/forecourt) using the retained Cars4Us measurements and reference images. Both sides were captured on 29 December 2026 in Sydney, Chrome 159, 1280 × 900 CSS pixels, scale 1 and 2,100 ms settle. All three pairs scored, **0.75 average** against the standard 0.50 threshold. The detail view places the sourced figures next to the offers. Presentation tests included an earlier single-column offer stack at 0.51 and placing offers in a separate row at 0.40. The final design keeps the offer column, with three specification tiles below the vehicle photograph.

| Page | Public Australian inventory comparison | Local action | Score |
| --- | --- | --- | ---: |
| Inventory | [Cars4Us Tesla inventory](https://www.cars4us.com.au/buy-a-car/tesla) | Browse the dealer list | 0.61 |
| Detail | [Model 3 ID 77750](https://www.cars4us.com.au/vehicles/77750) | Open F04 | 0.82 |
| Review | Same public vehicle, open Reserve Now | Open Review hold on F04 | 0.82 |

The original [Tesla Australia inventory](https://www.tesla.com/en_au/inventory/new/my) returned HTTP 403 in the previous browser attempt. Its [public archive](https://web.archive.org/web/20260720015806/https://www.tesla.com/en_au/inventory/new/my) returned HTML but rendered only a cookie notice and no vehicles. The [review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/555#issuecomment-8149318117) explicitly allows a comparable public dealer in this case. No manual user-browser capture is claimed. These screenshots show the alternative. The reference opens an empty enquiry form. Forecourt already has a synthetic buyer, so its dialog reviews terms. No real customer details were supplied, no form was submitted and no real vehicle was reserved. Reference screenshots are for review only, outside the App's served assets. The dealer retains its own site and photography rights.

Comparison, private account changes, conflicts, recovery and the multi-VIN release have no safe public counterpart in the inspected flow. Their local tests and captures are listed in the [evidence index](../README.md). The score covers layout only.

## Repeat

From a public checkout, start `npm --prefix apps/forecourt run web`. Keep the temporary access URL and loopback origin in shell variables ACCESS and ORIGIN. Use the repository comparison tools in a new output directory. Public inventory can change.

```sh
S="$PWD/skills/env/skills/gui-layout-compare/scripts"
cd "$(mktemp -d)"
python3 "$S/layout_facts.py" reference.json --width 1280 --height 900 --settle-ms 2100 --shots shots-reference --click 'Review=Reserve Now' Inventory=https://www.cars4us.com.au/buy-a-car/tesla Detail=https://www.cars4us.com.au/vehicles/77750 Review=https://www.cars4us.com.au/vehicles/77750
python3 "$S/layout_facts.py" candidate.json --width 1280 --height 900 --settle-ms 2100 --shots shots-app --first "$ACCESS" --click 'Review=Review hold' "Inventory=$ORIGIN/" "Detail=$ORIGIN/vehicle?id=F04" "Review=$ORIGIN/vehicle?id=F04"
python3 "$S/layout_compare.py" reference.json candidate.json
```
