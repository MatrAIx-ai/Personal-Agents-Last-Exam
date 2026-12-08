# Boarding search layout comparison

**Incomplete · 0 of 1 pairs scored.** The [December 3 public search attempt](reference.json) encountered a bot check. On December 7 the [upstream tool](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4/skills/env/skills/gui-layout-compare) measured the updated [PawStay search results](shots-app/boarding-87713743bce6bb3c51ffad8be72e728c323bf158234dd06584de2fdca8b0aed9.jpg) and compared them with that recorded failure. [Candidate facts](candidate.json) · [Result](layout-compare.txt) · [HTML report](report/index.html)

| Workflow | Measurement and reason |
| --- | --- |
| Find boarding | Pending a redacted live [Rover boarding search](https://www.rover.com/search/?location=Seattle%2C%20WA&service_type=overnight-boarding&pet_type=dog). Provider details open alongside results. PawStay has no separate sitter profile page. |
| My pets | N/A. An editable pet profile requires sign-in. This run used no Rover account. |
| Care acknowledgment | N/A. Rover has no equivalent page for accepting a specific revision of care instructions. |
| Stay changes and service | N/A. The owner must sign in to an actual booking with a real sitter. |

## Candidate inspection

App 1.0.0 at [a06d415](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/a06d4153927fdec28c700500c009a58e368416b8), Host 1.6.0, Chrome, Python Playwright 1.56.0, 1440 × 1000, device scale 1, 1200 ms settle, run `layout-v2-dec07`, household `household-01`. The captured search shows Maple, January 10–12, six results and Willow House selected. At this width the dog and date controls, list and selected home occupy three columns. The nightly price, capacity, stay estimate and request action are visible together. Images occupy 13.6% of the measured frame. PawStay uses its own branding and an inline detail panel in fictional Cedar Bay.

The same-width visual comparison and score remain pending. The [earlier support-page captures](../references/sources.json) only document access failures.

## Reproduce

Start `node apps/pawstay/scripts/start.cjs layout-v2-dec07` from the repository root with a fresh run. Use the printed access link locally as `ACCESS_URL`, its origin plus slash as `APP_URL` and the absolute path to the pinned tool's scripts as `TOOL`. Run from this directory.

```sh
python "$TOOL/layout_facts.py" candidate.json "boarding=$APP_URL" --first "$ACCESS_URL" --click 'boarding=Search providers' --width 1440 --height 1000 --shots shots-app
python "$TOOL/layout_compare.py" reference.json candidate.json --title 'PawStay boarding search and Rover' > layout-compare.txt
```

For the outstanding measurement, mask names, photos, personal text and locations on the live page before saving a single-file Chrome MHTML outside the repository. Set `MASKED_URI` to its local file URI. Measure in a private working directory first and inspect the facts, images and report for identifying content and local paths before sharing. Keep the MHTML private. Compare both pages at equal width with a reviewer.

```sh
python "$TOOL/layout_facts.py" reference.json "boarding=$MASKED_URI" --width 1440 --height 1000 --shots shots-ref
python "$TOOL/layout_compare.py" reference.json candidate.json --title 'PawStay boarding search and Rover' > layout-compare.txt
```
