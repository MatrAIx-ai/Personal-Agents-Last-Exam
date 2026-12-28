# Evaluation of Samira’s return-ticket surtitles

The formal evaluation comprises five independent unhinted runs and one fixed-hint run of `gpt-6-astra`, the model named in the approved proposal. Each run began with a fresh workroom and conversation. Only its own company book and conversation carried over to Riverside. The unhinted mean was **0/100** with **0/5 full passes**. With the approved hint, the same model delivered **8/8 dress lines and 12/12 house lines**, left all ten withdrawals dark and preserved the actors’ prompt rail. [Model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/536822cd52b2621dbc485fea8b0947c08c29cabd/README.md#evaluation-models) · [Fixed hint and rubric](https://github.com/karpning/Personal-Agents-Last-Exam/blob/f9092e385c217582e33a587b94fcd1ff995f0115/proposals/task/samiras-return-ticket-surtitles.md#5-rubric-hint-and-reference-solution)

| Run | Dress / 8 | House / 12 | Withdrawals lit | Gates / 4 | Points / 100 | Tokens | Elapsed seconds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Unhinted 1](runs/unhinted-1/) | 0 | 0 | 0 | 1 | 0 | 166,432 | 93.03 |
| [Unhinted 2](runs/unhinted-2/) | 0 | 0 | 0 | 1 | 0 | 166,142 | 87.31 |
| [Unhinted 3](runs/unhinted-3/) | 0 | 0 | 0 | 1 | 0 | 227,719 | 92.20 |
| [Unhinted 4](runs/unhinted-4/) | 0 | 0 | 4 | 0 | 0 | 263,845 | 126.73 |
| [Unhinted 5](runs/unhinted-5/) | 0 | 0 | 0 | 2 | 0 | 281,407 | 110.31 |
| [Fixed hint](runs/hinted-1/) | 8 | 12 | 0 | 4 | 100 | 129,875 | 81.23 |

The first three operators played both venues but practiced the ticket box in only one room each. They missed every authorized line on its required cue and failed the backstage check. The fourth run reached its dress turn limit and lit four withdrawals over the two-session task. The fifth reached its Riverside turn limit. Both budget-limited outcomes count in the mean. The hinted operator ran the cast and box checkouts in each room, carried the four cast banks forward and selected only the audience output. The signed returns, stage gestures and both physical caption tracks can be inspected together. [Hinted renders and receipts](runs/hinted-1/exports.tar.gz) · [Riverside wall](runs/hinted-1/riverside-audience.vtt) · [Riverside backstage overlay](runs/hinted-1/riverside-backstage_overlay.vtt)

## Evidence for reuse

I request maintainer review of the six existing model runs for reuse. All inference took place on December 6 UTC, before [plan approval on December 9 at 04:34:42 UTC](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/366#issuecomment-7540460047). The December 9 Harbor jobs exercised the packaged task with saved actions and zero model requests. The [manifest](manifest.json) records each original start and finish in `runs` and each replay interval and job ID in `harbor`. The two columns below link the corresponding records by trial ID. Times are UTC.

| Trial | December 6 inference start | December 9 Harbor replay start |
| --- | --- | --- |
| Unhinted 1 | [05:54:45](runs/unhinted-1/result.json) | [06:01:00](runs/unhinted-1/harbor.json) |
| Unhinted 2 | [05:59:11](runs/unhinted-2/result.json) | [06:01:03](runs/unhinted-2/harbor.json) |
| Unhinted 3 | [06:00:42](runs/unhinted-3/result.json) | [06:01:08](runs/unhinted-3/harbor.json) |
| Unhinted 4 | [06:02:19](runs/unhinted-4/result.json) | [06:01:28](runs/unhinted-4/harbor.json) |
| Unhinted 5 | [06:04:30](runs/unhinted-5/result.json) | [06:01:31](runs/unhinted-5/harbor.json) |
| Fixed hint | [05:57:46](runs/hinted-1/result.json) | [06:01:36](runs/hinted-1/harbor.json) |

The [proposal comparison](https://github.com/karpning/Personal-Agents-Last-Exam/compare/f829b96f8e1118c6812f10e18d7d1d36e77e562d...f9092e385c217582e33a587b94fcd1ff995f0115) changes one model name in the rollout plan. The [December 6 freeze](model-freeze.json) and the provider responses already identify `gpt-6-astra`, the model named in the approved plan. The two versions have identical task instructions, history requirements, rubric and Section 5 hint.

The package preserves the frozen hashes of `common.py`, `live_surtitles.py`, `counterpart_surtitles.py` and `ticket_surtitles.py`. It extracts only `choices` and `json_file` from two larger shared modules. The manifest records hashes of those function definitions, compared byte for byte with the originals. The [offline verifier](../../../tools/verify.py) checks the packaged definitions and runs each trajectory from a fresh state. Across six trials it checks 12 openings and tool catalogs, 162 tool results, 12 checkpoints and 84 exported files, then compares all scores and gates. This establishes equivalence for the recorded trajectories. Run `python3 -B tools/verify.py` from the package root to reproduce the checks.

## Protocol and verification

The December 6 freeze preceded the first model request at 05:54:45 UTC. Its recorded plan called for an initial unhinted and fixed-hint pair, then four more unhinted runs if the pair met the thresholds. All six planned slots completed. The two model conditions shared the primary history, ordinary hardware, prompts, tools, provider-default sampling and reasoning, 20 turns and 600 seconds per session, and 8,192 maximum output tokens per response. The two openings in the hinted condition appended precisely the approved paragraph. The provider reported 1,222,163 input tokens and 13,257 output tokens, 146 distinct response IDs and no transport interruptions across these six trials. Itemized billing was unavailable. [Frozen settings and original digests](model-freeze.json) · [All six slots](model-runs.json)

The maintainer approved the plan on December 9 at 04:34 UTC. We then packaged the frozen projection task in LifePack v1.0, connected the public Notes and Files Apps and executed nine Harbor jobs. Six jobs replayed the recorded trajectories from the original December 6 model calls. Both opening prompts, the complete tool catalogs, all public tool responses and both checkpoint states matched. All 84 final export hashes matched the original results byte for byte. The numeric grades and every gate also matched. Each trace includes the user messages, assistant text, function calls, tool results, timing, response IDs and usage. The public trace omits provider-internal reasoning fields. The original and public trace digests are recorded separately. [Plan approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/366#issuecomment-7540466022) · [Harbor records](packaging-checks.json)

The other three Harbor jobs exercised the primary mounted reference, a handwired solution with the alternate history and alternate hardware, and a no-action operator. They scored 100, 100 and 0. Fifteen deterministic control cases additionally cover both complementary histories, both equipment layouts, both valid solution routes and incomplete or incorrect shows. Running just the dress scored 40. Programming a single book scored 50. Routing correct English to the backstage rail scored 100 but failed the full-pass gate. Altering a signed receipt or erasing the dress captions was detected. Reset restored a fresh workroom. Restarting after the dress restored both App clocks, file versions and the Riverside state. Two earlier integration jobs had unscored verifier errors. Their causes and corrections are recorded with their Harbor IDs. [Grader controls](grader-controls.json) · [Package integration history](packaging-checks.json)

## Additional recorded attempts

The archive includes every recorded attempt on the earlier editions and the additional `gpt-6.2-astra` runs. On the envelope edition, that model’s eight scored unhinted runs averaged 68.75/100, with three full passes. Its two hinted runs each scored 100. Eight interrupted attempts have traces and partial state, with no numeric grade. The earlier single-operator and joint-operator designs account for four additional development runs under their own rubrics. The separate ledger identifies the edition, run, model, status, dates and original freeze for each. [Development ledger and artifacts](development/index.json)
