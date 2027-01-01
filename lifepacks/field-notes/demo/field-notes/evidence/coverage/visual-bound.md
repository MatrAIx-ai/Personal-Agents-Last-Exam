# How far could a different visual booking be from the reference?

On the original individual-image worksheet, any other valid visual booking would reassign **at least 16 of 144 images**. In particular, no exchange limited to any two visual judges is possible, even if it changes more than 16 images. This extends the [earlier six-image check](README.md) on the same inputs. It leaves the existence of a more distant booking open. There is no claim of universal E3 coverage.

[Reproducible checker](../../../../adapter/visual_bound.py) · [Counts and witnesses](visual-bound.json) · [Original worksheet generator](../../../../adapter/scenario.py)

## Why the bound holds

A visual judge receives two images per night and per zone, hence 24 in total. All three columns of workload caps sum to the entire worksheet load. Every judge must reach each cap exactly. A changed judge therefore loses and gains the same number of images and has zero net change in each workload column.

1. **Exactly two changed judges.** For each of the 15 pairs, freeze all other judges. Every night has four images assigned to this pair. Choose the two for the first judge, discard conflicts for either judge, and record the first judge’s change in all twelve zone counts and all three loads. The second judge has the opposite changes. Count all first-half and second-half profiles with opposite net changes. Multiplicities are retained because different assignments can have the same totals. Each pair admits just the original assignment.
2. **Individual changes.** For each judge, enumerate losses of one through five of their original images. The replacement images must have exactly the same multiset of nights and exactly the same multiset of zones. Pair the lost nights with every permutation of the lost zones, allowing only distinct, eligible images the judge did not previously have. Test all three loads. The first local match at a given loss count is sufficient to stop checking that count. A local match alone need not extend to a full booking.
3. **Combine the bounds.** Judges 1 and 3 each need at least five changes. Each of the other four needs at least six. Any different booking changes at least three judges by the first test. Each moved image is lost by exactly one judge. The smallest possible sum of three lower bounds is 5 + 5 + 6 = 16.

The JSON uses zero-based image indices and one-based judge labels. Permutation counts can include repeated pairings. Only emptiness is used to exclude a loss count.

## Unrestricted search

An additional [solver run](repeat-search.json) with the original individual-image constraints, two workers, seed 2027 and 155 seconds returned `UNKNOWN`. It produced no visual challenge and no exhaustion certificate. The [original search](solver.json) and [separate packet pilot](packet-pilot.md) remain available. No worksheet, hint, prompt, grading rule or live booking has changed. This development check does not establish qualification or shared App integration.

## Reproduce

From the LifePack root on Python 3.11, run the exact local check and compare its deterministic output. The optional second command group repeats only the time-limited search with cached OR-Tools 9.15.6755. Runtime and branch counts may vary.

```bash
set -eo pipefail
out=$(mktemp -d)
python3 -B adapter/visual_bound.py > "$out/visual-bound.json"
cmp "$out/visual-bound.json" demo/field-notes/evidence/coverage/visual-bound.json

cp adapter/scenario.py "$out/"
sed -e 's/num_workers = 4/num_workers = 2/g' -e 's/threads=4/threads=2/g' \
  -e 's/random_seed = 672/random_seed = 2027/' -e 's/budget = 123/budget = 155/' \
  adapter/cover.py > "$out/repeat.py"
(cd "$out" && uv run --offline --no-project --with ortools==9.15.6755 python -B repeat.py)
```
