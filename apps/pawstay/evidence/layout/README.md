# Search and sitter detail · December 22, 2026

**2/2 pages measured. Average 0.69, above the 0.50 tool threshold.** [HTML report](report/index.html) · [Text](layout-compare.txt) · [Reference facts](reference.json) · [App facts](candidate.json)

| Pair | Live reference, redacted | PawStay sandbox | Score |
| --- | --- | --- | ---: |
| Boarding search | [Seattle boarding](shots-reference/boarding-87713743bce6bb3c51ffad8be72e728c323bf158234dd06584de2fdca8b0aed9.jpg) | [Cedar Bay results](shots-app/boarding-87713743bce6bb3c51ffad8be72e728c323bf158234dd06584de2fdca8b0aed9.jpg) | 0.71 |
| First sitter | [Public profile](shots-reference/sitter-a545704a18fbf93bbc7ec59697b894d625786676eb5b767a02ca4768dcabaf51.jpg) | [Profile and quote](shots-app/sitter-a545704a18fbf93bbc7ec59697b894d625786676eb5b767a02ca4768dcabaf51.jpg) | 0.67 |

Both live views were inspected at 1280 × 900 and saved separately in signed-out Chrome via **Webpage, Single File**. The [public Seattle query](https://www.rover.com/search/?location=Seattle%2C%20WA&service_type=overnight-boarding&pet_type=dog) was opened with its introductory dialog dismissed. I opened the first result. Neither a user account nor a bypass of the earlier automated access checks was used. These are measurements of local live-session archives using [the official skill at a5d737b](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a5d737b532bbe3713d831ac755a0a163953011ff/skills/env/skills/gui-layout-compare). The measurements precede screenshot-only masks covering names, faces, locations, maps, prose and other identifying content. The file URLs were reduced to neutral basenames and screenshots visually checked. Raw MHTML stays outside Git.

The comparison measures layout. The references show an unsigned visitor without dates. PawStay uses Maple, January 10–12, 2027 in a simulated city. It shows the fee, quote and cancellation terms up front. Both show a first page of 20 results. The references do not establish permission to distribute the directory. **Re-run the comparison and workflow captures with actual public records once permitted.** The [provenance check](../data/real-data-report.md) remains open.

## Visual review against the live pages

| Point | Change or reason for difference |
| --- | --- |
| First page | [Color band and search](../screenshots/home-1280.png), service description, request steps and stay guidance replace the photo hero and sitter strip. One fixed boarding service avoids an inert selector. Other services and review quotations are outside scope. |
| Search | Service, location, dates and dogs share a bordered bar. The round filters control opens care, fee range, policy and saved-sitter filters. A separate Search action applies edited dates and location together. |
| Results | Both lists have two-column layouts with the first column 657 vs 658 px wide. Rows measure 232 vs 247 px. Number and name share a line, nightly rates use whole dollars where exact and location includes area, city, state and ZIP. ZIPs are test values. |
| Reputation | Rating, count and repeat clients sit under the name block. No copied review text, invented external verification, Star Sitter status or claim of a live calendar update. Hearts save a temporary shortlist until reload. |
| Banner and right column | An icon and tinted fee banner precede results. The undated reference prompts visitors for dates. The approved map exclusion leaves room for selectable neighborhoods and starting prices. |
| Profile | Both have a 61 px header and 764 px main column. The portrait, name, return link, heart and Contact precede the gallery. Contact starts a local stay request. The price card includes selected dates and dogs, price breakdown and policy. |
| Gallery | Five clickable illustrations with a viewer plus location and reputation tiles replace the repeated room image. Each sitter has a distinct portrait. Six sets of dog and home scenes are reused across the simulation. The tool counts the thumbnail grid as cards and undercounts CSS backgrounds. Picture share is 8% vs 17%. |
| Further down | Highlights, home facts, experience, qualifications, schedule, host constraints, services and calendar are present. The [expanded view](../screenshots/27-zip-profile.png) shows a different city. The page is shorter because it lacks individual reviews and advertising. |
| Footer | Navigation and local help remain. The sandbox has no newsletter or social destinations. |
| My pets | N/A. A saved profile requires account access. |
| Version-specific care | N/A. No public counterpart for the exact revision acknowledgment. |
| Stay changes and Timeline | N/A. Private reservation, billing and service records are required. |

## Reproduce

Set `TOOLS` to the upstream layout skill directory. Set `OUT` to a temporary folder and re-score the published facts from the repository root:

```sh
D=apps/pawstay/evidence/layout
python "$TOOLS/scripts/layout_compare.py" "$D/reference.json" "$D/candidate.json" --report "$OUT/report"
```

To measure the App again, start a fresh sandbox as in the [App README](../../README.md). Use its loopback origin as `HOST`, its private access URL as `ACCESS` and an empty output directory as `OUT`.

```sh
python "$TOOLS/scripts/layout_facts.py" "$OUT/candidate.json" \
  "boarding=$HOST/#/search?dogs=pet-01&from=2027-01-10&to=2027-01-12" \
  "sitter=$HOST/#/sitter?item=provider-01&dogs=pet-01&from=2027-01-10&to=2027-01-12" \
  --first "$ACCESS" --width 1280 --height 900 --shots "$OUT/shots-app"
```

With permitted local Chrome archives, measure `boarding=file:///…/boarding.mhtml` and `sitter=file:///…/sitter.mhtml` at the same viewport. Keep the originals private. Redact before publication and check each picture by eye. Search order, counts and availability can change.
