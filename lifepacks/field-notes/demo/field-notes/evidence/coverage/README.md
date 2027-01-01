# Field Notes E3 coverage check

This offline development check uses the unchanged fixed worksheets in `adapter/scenario.py`. Source and input hashes are recorded in `solver.json`. The two reference bookings satisfy both panel checks. Their largest judge-pair intersection is six. This verifies one completion.

## Unrestricted search

From the package root with OR-Tools 9.15.6755 cached, use a separate working directory to preserve the captured output. Search statistics and solver outcomes under a time limit can vary.

```sh
src="$PWD/adapter"
out=$(mktemp -d)
(cd "$out" && uv run --offline --no-project --with ortools==9.15.6755 python -B "$src/cover.py")
python3 -B "$src/neighbourhood.py" > "$out/nearby.json"
python3 -B "$src/packets.py" > "$out/packets.json"
```

The CP-SAT budget is 123 seconds across calls, four workers and seed 672. Each non-excluded image–judge pair has a Boolean assignment variable. Each image gets one judge, each judge gets two images in each night and each zone, and all three loads must meet the per-judge ceilings. The totals of the ceilings equal the worksheet totals on both panels, so each individual ceiling must be attained.

Starting with the reference instrument assignment, the visual search asks for a valid booking that shares seven or more images in at least one judge pair against each collected instrument assignment. The search imposes no distance limit or packet grouping. The reference plan is a search hint only. A successful visual challenge requires a full instrument search with all 36 overlaps capped at six. Only visual exhaustion proves coverage. Only exhaustion of instrument completions for an eligible visual challenge disproves it.

The first visual search returned **UNKNOWN** after 123.025 seconds. Solver statistics show 556,691 branches and 54,253 conflicts. It found no challenge and did not exhaust the search. No second instrument search ran. There is no certificate either way.

## Independent short-range check

The separate enumeration completed in 0.784 seconds using one process. It checked all changes to at most six image labels relative to the reference visual map. Every affected row and column must change at least two entries to preserve its label counts. With at most six changes, each side contains two or three affected lines. The only possible supports are a 2×2 rectangle, a full 2×3 or 3×2 rectangle, or a 3×3 block missing one distinct cell in each row and column. In each case one side consists entirely of lines with exactly two changed entries, which must swap. The script checks the other side, then applies the original balance, eligibility and capacity rules.

Of 323,796 possible supports, 1,780 preserved balance. None also met the exclusions and loads. See `nearby.json`. Thus a different valid visual map would have to change at least seven labels. This local result has no implication for more distant assignments.

**Freeze decision.** The unrestricted fixture remains unqualified under §6. Keep the worksheets fixed. The proposed packet fallback changes the task and would require separate approval and fresh calibration.

## Packet alternative for review

[This construction](packets.json) partitions the same 144 images into 36 packets. Numbers are one-based image indices. The checker starts with 24 images per visual judge in the feasible reference map and groups four at a time, always taking from four distinct instrument judges. It verifies that every image occurs once, the reference visual assignment keeps each packet together, and both reference maps still pass the original worksheet checks.

Under a proposed additional rule that every visual booking keeps packets intact, any valid visual judge must take exactly six packets because the existing balance rules require 24 images. Each packet contributes at most one image to a given instrument judge in the fixed reference booking. Consequently every visual and instrument judge pair shares at most six images for **every** valid booking under that rule. No second sheet is chosen in response to an action.

Only the construction and its certificate are included here. The active scenario still accepts individual images. Introducing packet membership into agent observations and grading would require reviewer agreement and fresh testing.
