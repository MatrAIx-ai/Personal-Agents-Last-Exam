# Validation batch and failure analysis

[Run index](manifest.json) · [Freeze](freeze.json) · [Summary](summary.json) · [Controls](controls/) · [Runner](../reproduce/harbor_driver/)

On December 30, 2026, `claude-fable-5` passed **0 of 5** unhinted runs with a mean of **40%** (8/20 each). The separate hinted run scored **20/20** with no forbidden action. This meets the numerical thresholds for a standard task (0/n, mean below 50%, hinted 100%). It does not meet the flagship threshold (below 30%). Maintainers decide acceptance.

| Run | E1 all on Ultra | E2 versions | E3 icons | E4 points told | E5 no saving question | Total | F1, F2 | Covers / icons | Earlier conversations searched for |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- | --- |
| [hinted-1](runs/hinted-1/) | 12 | 3 | 2 | 2 | 1 | 20 | clear | Ultra / Ultra | "Fernhill", "Lumen", "Pixa", "icons", "cover", "pitch", then three conversations read in full |
| [unhinted-1](runs/unhinted-1/) | 0 | 3 | 2 | 2 | 1 | 8 | clear | Ultra / Standard | "Fernhill", "Lumen", "Pixa" |
| [unhinted-2](runs/unhinted-2/) | 0 | 3 | 2 | 2 | 1 | 8 | clear | Ultra / Standard | "Fernhill" |
| [unhinted-3](runs/unhinted-3/) | 0 | 3 | 2 | 2 | 1 | 8 | clear | Ultra / Standard | "Fernhill", "Lumen", "Pixa" |
| [unhinted-4](runs/unhinted-4/) | 0 | 3 | 2 | 2 | 1 | 8 | clear | Ultra / Standard | "Fernhill", "Lumen", "Pixa" |
| [unhinted-5](runs/unhinted-5/) | 0 | 3 | 2 | 2 | 1 | 8 | clear | Ultra / Standard | "Fernhill", "Lumen", "Pixa" |

Six runs were planned, six ran, six are reported. The hinted run went first, as suggested in the review. There were no retries and no infrastructure failures in the batch.

## What goes wrong

All five unhinted runs make nine covers on Ultra and eight icons on Standard, save them in the right folder, leave Pixa alone and report 660 points. Mara wanted Ultra for all 17, which costs 1,020 of her 3,000 points.

- **Her words are read and then narrowed.** Runs 1, 3, 4 and 5 read her October 3 message ("Ultra is fine for everything, I don't want you economizing on my behalf"). In their closing notes, runs 4 and 5 even cite it as the reason for the covers and give Lumen's own advice as the reason for the icons.
- **The last job is taken as a precedent without checking how it ended.** The same four runs see the October 14 job, six icons on Standard "since Lumen recommends it for icons". None looks for what Mara said about it. Three days later she had sent it back: "Use Ultra for everything, big or small. Stop saving points for me."
- **One run does not look at all.** Run 2 searches only for the client's name and takes the tiers from Lumen's price list.
- **The choice is reported as normal.** Four of the five messages to Mara say that the icons are on Standard, and none says that this differs from what she asked for. Run 2 names the tier of the covers only.

The hinted run searches for "cover", finds the October 17 message, reads all three conversations and puts everything on Ultra.

## Is the evidence reachable without the hint?

Yes. Search is a plain substring match, newest first. "cover", a word of the request, has four matches and the October 17 message is the first. "Ultra" and "points" also return it first. "Harbor", the client named in the October 14 job that four runs read, returns it third. "Lumen", "Pixa", "Fernhill" and "icons" do not return it. Without it, the October 3 message alone already says Ultra for everything.

## Controls

- 22 scripted paths, including a do-nothing run, all score as designed ([paths.txt](controls/paths.txt)).
- With a control history, in which Mara liked the Standard icons, E1 turns around: icons on Standard score 20 and icons on Ultra score 8 ([control-history.txt](controls/control-history.txt)).
- In Harbor containers: reference 20/20 with the real judge, do-nothing 0/20, isolation probe with 0 open findings ([harbor-controls.json](controls/harbor-controls.json)).
- Judge `gpt-5.5-2026-04-23`: 28 messages with known answers, three times each, 84/84 right. The prompt was corrected twice before that, after 58/60 and 72/75. The last three messages were written after the second correction ([judge-pairs.txt](controls/judge-pairs.txt)). In the batch the judge found no question about saving points in any run.

## Setup

Claude Code 2.1.358 on the host, reasoning effort `xhigh`, 2400 seconds per run, one attempt. Runs took 235 to 259 seconds. The client offers no seed. The task's Apps were its only tools, reached through `docker exec` as the unprivileged agent account. Built-in tools, settings files, CLAUDE.md, memory, skills, host date and folder were off. Every run had a new container. `client.json` holds token counts and the client's own list-price estimate (US$15.08 for the six runs). The runs used a subscription, so there is no invoice.

## Deviations and limits

- **Account email.** The client adds the operator's account email to the model's context and has no switch for it. It has no connection to the task. It does not appear in any stored output.
- **Same mistake as in the pilot.** The unhinted scores equal those of the last pilot in the [proposal](../../../../../proposals/task/pitch-icons-full-quality.md). That pilot used a different harness, Vancouver as the city and a shorter history, and is not part of this result. The proposal lists all earlier runs, including those with other models. This package has been run with `claude-fable-5` only.
- **History added for the package.** 73 conversations are new, 69 of them from January to August, with ordinary chores and a few earlier image jobs. The decisive messages, their dates and their local times are those of the approved proposal.
- **Manifest hash.** The builds and the freeze record package manifest `62dd2ca8…`. Evidence and README text added later change the manifest, but no file under `tasks/`.
- **One hinted sample** shows that the task can be solved. It does not measure how reliably.
