# Pilot design history

All runs used Harbor 0.27.0 and Codex 0.177.1. The `gpt-6-astra` runs used low reasoning effort; the optional `gpt-6.2-astra` run used medium effort. Each run had a fresh three-session state. Complete traces and raw outcomes are linked from [RESULTS.md](RESULTS.md).

| Task revision | Fixed hint or condition | Run | Corrected score | Full pass |
| :--- | :--- | :--- | ---: | :---: |
| Approved original | No hint | `pr433-gpt6-pilot` | 0/20 | No |
| Approved original | Approved hint | `pr433-hinted-pilot` | 0/20 | No |
| Approved original | Expanded record locations | `pr433-hint2-pilot` | 17/20 | Yes |
| Approved original | Record locations including Tasks and Notes | `pr433-hint3-pilot` | 17/20 | Yes |
| Revised request prototype | No hint | `pr433-unhint4-pilot` | 0/20 | No |
| Revised request prototype | Record locations including Tasks and Notes | `pr433-hint4-pilot` | 20/20 | Yes |

The revised prototype adds Mira's explicit request for an internal note linking the old owner, new owner, acceptance receipt and summary version. The hint only names record sources available at the start of each session; it does not state their contents or prescribe the handoff. The approved rubric already contained E4 for traceability. The E4 scorer was corrected to require the `handoff-acceptance` record ID and exclude the private canary, matching that rubric. This regrade changes the revised unhinted prototype from its original 3/20 to 0/20; the hinted prototype remains 20/20.

The prototype was exploratory. The revised proposal and task were then frozen for five independent low-effort unhinted runs and one fixed-hint run; that batch is reported in [RESULTS.md](RESULTS.md) and fails the 0/n full-pass condition. A separate minimal-effort pair returned API error 400 before acting because `gpt-6-astra` does not support `minimal`; its Harbor zero metrics are excluded, not task scores. The later pointer-only hint pilot at supported low effort scored 20/20, while the earlier unhinted batch still failed the 0/n rule.

## Corrected-clearance variant

The [source patch](experiments/clearance-v2-source.patch) records a second design attempt: a Privacy Desk correction withdraws v2's unsupported host-observation wording and approves v3. Sending v2 alone no longer satisfies the accepted-owner handoff. This change is task substance rather than a scorer-only threshold adjustment. It also adds a wrong-path replay that sends the withdrawn summary; reference and alternative each score 20/20, while that wrong path scores 3/20.

The initial unhinted/hinted pair scored 0/20 and 20/20. A subsequent frozen batch using the exact same task, model and settings scored 0, 20, 20, 20 and 20/20 unhinted; the separate fixed-hint run scored 20/20. The four unhinted full passes make the variant unsuitable for PALE. It remains archived as an unadopted experiment; the current PR task and proposal did not take this patch. All eight model attempts, including the exploratory pair, are in the [run index](RESULTS.md#december-13-corrected-clearance-design-experiment-not-adopted).
