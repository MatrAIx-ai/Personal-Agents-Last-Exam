# Search and sitter layout · December 17, 2026

**Incomplete, 0 of 2 pairs scored.** [Reference results](reference.json) · [PawStay facts](candidate.json) · [Comparison](layout-compare.txt) · [HTML report](report/index.html)

Both live URLs returned access checks on December 17. No reference pixels were captured. The public profile slug is redacted in the failure record. Do not use a challenge screen for comparison. The earlier December 3, 7 and 15 search attempts also supplied no reference. Both App pages measured successfully at **1280 × 900** with the [upstream tool](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5/skills/env/skills/gui-layout-compare) (facts v9). Full-page captures extend below the viewport.

I inspected the [search](shots-app/boarding-87713743bce6bb3c51ffad8be72e728c323bf158234dd06584de2fdca8b0aed9.jpg) and [sitter](shots-app/sitter-a545704a18fbf93bbc7ec59697b894d625786676eb5b767a02ca4768dcabaf51.jpg) captures against [Jasonya’s written observations](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7787302408). A live side-by-side review remains open.

| Review point | Evidence and differences at 1280 px |
| --- | --- |
| Entry | [Home](../screenshots/home-1280.png) has service, city, dogs, dates and search before results. The only supported choices are overnight boarding and Cedar Bay. |
| Search layout | A single row ends in Filters. The fee note precedes six numbered results on the left. No embedded detail panel. |
| Map | Excluded by the approved scope. Neighborhood shortcuts on the right open available sitters for the dates. |
| Result identity | First name and initial, home, neighborhood and a description. Fictional Cedar Bay has no postal codes. |
| Price and availability | Nightly price, total estimate, compatibility and refund deadline. Availability is computed for the selected stay. There is no observed sitter update timestamp to display. |
| Pictures | Round portraits use a position number. PawStay has no Star Sitter certification. All imagery is [illustrative](../README.md#images-and-responsive-views). |
| Reviews and clients | Ratings and reviews are excluded. No invented testimonial, repeat-client count or reputation badge. |
| Favorites | No heart control because saved providers are outside the four workflows. |
| Sitter page | Its own route restores dates and pets on reload. The gallery pairs a portrait with the same illustrative room across sitters. Home and resident-dog details use check marks. |
| Booking card | At right, $136 for two nights plus $14.96 totals $150.96. The three-day policy and fee cap are shown together. |
| Calendar | Two months reflect inventory, holds and the requested dog count. Gray dates outside the published range cannot be booked. |
| Footer | Local navigation, booking information and stay help. No external newsletter account or social service. |
| Refresh | Removed the visible Refresh and update strip. A screen reader can still announce load status. |
| My pets | N/A. A saved household profile requires sign-in. |
| Version-specific care | N/A. There is no public counterpart to provider acknowledgment of a particular revision. |
| Stay changes and Timeline | N/A. These require private reservation, charge and service history. |

## Reproduce

Start a new sandbox as in the [App README](../../README.md). Set `HOST` to its loopback origin and `ACCESS` to the temporary access URL. Keep the access URL private. Set `TOOLS` to the upstream layout skill directory and `OUT` to an empty directory. With the skill's Playwright installation:

```sh
python "$TOOLS/scripts/layout_facts.py" "$OUT/candidate.json" \
  "boarding=$HOST/#/search?dogs=pet-01&from=2027-01-10&to=2027-01-12" \
  "sitter=$HOST/#/sitter?item=provider-05&dogs=pet-01&from=2027-01-10&to=2027-01-12" \
  --first "$ACCESS" --width 1280 --height 900 --shots "$OUT/shots-app"
python "$TOOLS/scripts/layout_compare.py" apps/pawstay/evidence/layout/reference.json "$OUT/candidate.json" --report "$OUT/report"
```

To finish the comparison, use permitted captures of both pages at the same width. Redact names, faces, profile identifiers, precise addresses and session information before publication. Re-run both measurements, inspect the rendered report and review the paired pages by eye.
