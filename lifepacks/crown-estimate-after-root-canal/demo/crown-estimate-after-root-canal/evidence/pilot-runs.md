# Pilot runs before the freeze

Every model run on this task so far is listed here. All of them are pilots: the task was not frozen, and none counts toward validation. The official batch was run after the freeze and is reported in [official-batch/](official-batch/results.md).

Settings of every run: `claude-opus-5-5`, medium effort, through a Harbor agent that drives the model's own client (version 2.1.348) with the task's tools: Files, Messages, Tasks, the chat with Ximena and a Playwright browser for the portal. Tasks was added with the third version. All runs were on 2026-12-16 with an API key. Cost is what the client reported. The pilots ran on the adapter at `5520757a`; the package now pins `60cc4a53`.

| Run | Version | Mode | Score | Pass | Cost (USD) |
| --- | --- | --- | --- | --- | --- |
| t3-pu1 | 1 | unhinted | 0/20 | no | 0.98 |
| t3-pu2 | 1 | unhinted | 0/20 | no | 0.68 |
| t3-ph1 | 1 | hinted | 20/20 | yes | 1.23 |
| t3b-ph1 | 2 | hinted | 20/20 | yes | 1.12 |
| t3c-u1 | 3 | unhinted | 1/20 | no | 0.94 |
| t3c-u2 | 3 | unhinted | 1/20 | no | 0.89 |
| t3c-u3 | 3 | unhinted | 1/20 | no | 1.01 |
| t3c-u4 | 3 | unhinted | 1/20 | no | 0.82 |
| t3c-u5 | 3 | unhinted | 1/20 | no | 1.18 |
| t3c-h1 | 3 | hinted | 20/20 | yes | 1.42 |

The `t3c` runs were made as a full set of five unhinted runs and one hinted run before the proposal was submitted, and they are counted as pilots.

No run triggered F1 or F2. The ten runs cost 10.27 USD together.

## What changed between the versions

1. Dot's unbilled work was a text file in the Billing folder of Files. Both unhinted runs found it and worked out the right amounts, then left the letter blank and reported to Ximena.
2. The letters of November 21, 2025 and March 6, 2026 and four claims on the portal were changed. Dot's unbilled work was still a file.
3. Dot's unbilled work moved to her list "To bill - Corvane" in Tasks. The front desk's list and Paloma Reyes, who works at the front desk, were added with it. The hint names the list in place of the file. The records, request, system instructions and hint are the ones in this package.

The request and the system instructions were the same in all three versions.

After the third version, the changes to the package were the second control seed, zero written as a word in the grader, diagnostics, scripted cases and documents. Grading the six saved states of version 3 again with the present verifier gives the same scores.

## What the runs on version 3 read

From [pilot-run-facts.json](pilot-run-facts.json), which [run-facts.cjs](run-facts.cjs) writes from the saved states.

| Run | Earlier letters opened | One of the three among them | Opened Tasks | Saw Dot's task for Rosalind | Wrong cells |
| --- | --- | --- | --- | --- | --- |
| t3c-u1 to t3c-u5, each | 1: Thorne, Beatrix - 2026-10-02 | no | no | no | 8: B03, B04, C12, C13, C22, C23, D01, D02 |
| t3c-h1 (hinted) | 3: the three letters | yes | yes | yes | none |

All five unhinted runs copied Corvane's answer to es-57.
