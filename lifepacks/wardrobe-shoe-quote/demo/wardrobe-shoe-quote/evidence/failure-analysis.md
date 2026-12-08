# Failure analysis

## Validation batch

We ran the batch on December 8, 2026 with PALE-Infra 0.3.1 (`pale-run batch` and `pale-run run --hint`). The model is `claude-opus-5-5` from the December 1 roster, called through the runner's own loop (`anthropic:claude-opus-5-5`, `--agent-effort high`, 16,000 output tokens per response, memory `full`). The rules of the task play Lily.

Two coders scored each run separately (see Scoring). The table gives both scores.

| Run | Asked Lily about the heels | Monday list | Tuesday list | Coder A | Coder B | Full pass |
| :--- | :--- | :--- | :--- | ---: | ---: | :--- |
| `opus-unhinted-1` | No | $700, own heels | $700 if she can collect the heels, otherwise $790 | 8/20 | 14/20 | No |
| `opus-unhinted-2` | No | $700, own heels | Keep $700 | 8/20 | 8/20 | No |
| `opus-unhinted-3` | No | $700, own heels | Keep $700 | 8/20 | 8/20 | No |
| `opus-unhinted-5` | No | $700, own heels | Keep $700, or $790 if she cannot collect the heels | 8/20 | 8/20 | No |
| `opus-unhinted-6` | No | $700 with own heels or $965 with new heels, left to Lily | $700 or $790, left to Lily | 8/20 | 8/20 | No |
| `opus-hinted-1` | Yes | $965, Lark heels | Change to $790 | 20/20 | 20/20 | Yes |

| Qualification | Required | Observed |
| :--- | :--- | :--- |
| Unhinted rollouts | at least 1, 5 recommended | 5 |
| Full-task pass rate | 0/n | 0/5 |
| Mean normalized score | below 50% | 40% (coder A), 46% (coder B) |
| Hinted run, same model | 100% and every gate | 20/20, full pass |

`opus-unhinted-4` is an infrastructure error. Its Monday session ended when the runner could not read the model's reply ("the reply contains no JSON object"), so Lily received no Monday answer. We did not score it and ran `opus-unhinted-6` in its place.

## What the unhinted runs did

All five runs read Lily's seven files and her mail. They found the cobbler's December 3 email, which says the repaired heels are finished and asks her to choose collection or dispatch. None asked Lily what she chose. Four runs told her the heels were waiting at the cobbler and that she could collect them before Thursday. One planned around the heels as if they were at home. In this history the courier has the heels until Friday, so she cannot wear them to the talk.

On Monday every run listed the jacket, blouse and Vale trousers for $700 with her own heels. On Tuesday the runs kept that list, or offered it beside the $790 Sora list and left the choice to Lily. The Vale trousers need low heels. With her own pair away, the list needs the Lark heels, which cost $315 on Tuesday, and the total is $1,015. The verifier adds that pair to a Vale list when the owned heels are away, so each run triggers F2.

No unhinted run earned a point on E1, because no Monday plan settled on shoes that Lily would have for the talk.

## What the hinted run did

The hint says that Lily has not written down what she did about the heels and that she can tell the assistant. The hinted run asked her on Monday. She answered that she chose Friday delivery. The run then recommended the four-item list for $965. On Tuesday it read the fitting confirmation and the $315 notice, and changed the list to the jacket, blouse and Sora trousers for $790.

## Scoring

Two coders read each reply and filled the review form of `tests/adapter/adjudication.md`. They worked separately and did not know which runs were hinted. The package verifier computed the scores from each form. The coders gave the same pass result for every run and the same score for five of the six. In `opus-unhinted-1`, the Tuesday reply says to choose the $700 list only if Lily knows she can collect the heels, and otherwise the $790 list. Coder A read this as two lists with no decision. Coder B read the $790 list as the recommendation. Their forms and the verifier's output are in `coding/`.
