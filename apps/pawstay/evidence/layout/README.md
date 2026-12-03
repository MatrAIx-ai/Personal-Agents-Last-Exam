# Boarding search layout comparison

On 2026-12-03 the upstream [GUI layout tool](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/4d815e7c733d100a6783b1d59048c7eb0e450af6/skills/env/skills/gui-layout-compare) measured PawStay's initial **Find boarding** results. The [live Rover search](https://www.rover.com/search/?location=Seattle%2C%20WA&service_type=overnight-boarding&pet_type=dog) returned a bot check. The tool retained the failed pair and produced **incomplete**, with zero scored pairs at the default 0.50 pass mark. Open [the report](report/index.html) from a checkout. The [candidate facts](candidate.json) link the implementation capture. The [reference facts](reference.json) record the failed measurement.

| Workflow | Reference state | Layout result |
| --- | --- | --- |
| Provider search and booking | Public overnight dog boarding search. A booking request subsequently requires an account. | Incomplete for public results. |
| My pets | An owner's editable pet profile requires a signed-in account with a pet. | N/A for this run. |
| Care acknowledgment | Private instructions on an existing booking require a signed-in participant. Revision-specific acknowledgment is a PawStay rule. | N/A for this run. |
| Stay changes and fulfillment | Changing a reservation or reviewing its handover requires a participant with an existing stay. | N/A for this run. |

App 1.0.0 at `b1ee2ae24b936a24930f07a600489173214064f5`, shared Host from that checkout (runtime 1.6.0), synthetic run `layout-v1-dec03`, household `household-01`. Both measurements used installed Chrome 158.0.8127.37, Playwright 1.56.0, a 1440 × 1000 viewport, device scale factor 1 and a 1200 ms settle interval. The two Rover help articles in the [capture log](../references/sources.json) describe the workflows. Scoring requires the corresponding live product state.

## Reproduce

Start the Host from the repository root with `node apps/pawstay/scripts/start.cjs layout-v1-dec03`. Set `ACCESS_URL` to its printed URL and `APP_URL` to that origin followed by a slash. Use the scripts directory of the pinned upstream tool for `TOOL`. Run these commands from the layout directory with Python Playwright 1.56.0 and Chrome installed.

```sh
python "$TOOL/layout_facts.py" reference.json 'boarding=https://www.rover.com/search/?location=Seattle%2C%20WA&service_type=overnight-boarding&pet_type=dog' --width 1440 --height 1000 --shots shots-ref
python "$TOOL/layout_facts.py" candidate.json "boarding=$APP_URL" --first "$ACCESS_URL" --click 'boarding=Find boarding' --width 1440 --height 1000 --shots shots-app
python "$TOOL/layout_compare.py" reference.json candidate.json --title 'PawStay boarding search and Rover' > layout-compare.txt
```

A live search capture or a locally saved MHTML from an authorized live session in that state would allow the public pair to be scored. An MHTML containing account or provider data should stay local.
