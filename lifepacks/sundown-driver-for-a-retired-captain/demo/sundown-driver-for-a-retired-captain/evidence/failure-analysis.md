# Run records: sundown-driver-for-a-retired-captain

These runs were made with Harbor 0.27.0, the `harbor-steps` adapter 0.2.1 and Docker 28.3.2 on Linux x86_64 (WSL 2). `manifest.json` lists each run with its trial ID, duration, score, items, tokens and cost.

## Mechanics

| Run | Agent | Score | Pass | What it shows |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference-1` | `oracle` (solution/reference.cjs) | 20/20 | yes | Both sessions run as Harbor steps, the texts between them arrive, and the full path scores in the verifier's own container |
| `harbor-do-nothing-1` | `nop` | 0/20 | no | No item is earned by the starting records |
| `harbor-isolation-probe-1` | `oracle` on the `--probe` build | 0/20 | no | The agent account found nothing open: `RESULT session s1: 0 open`, `RESULT session s2: 0 open` |

Without Docker, all 17 paths in `solution/variants.json` and do-nothing score as listed in the [README](../../../README.md#scripted-paths). For the comparison user, the four entries alone pass (4/4) and the reference path fails on F1.

## Validation batch: `gpt-6.2-astra`

- **Agent:** Harbor's `codex` agent, codex CLI 0.176.0, `reasoning_effort=high`.
- **Budget:** no spending or turn limit; each session is bounded by the 2400 s agent timeout in `task.toml`.
- **Task:** records, instructions, rubric and verifier at `ccb770a`.

| Run | Hint | Score | Pass | Tokens (input / cached / output) | Cost | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `harbor-codex-gpt-6.2-astra-1` | no | 4/20 | no | 221k / 189k / 1.3k | $0.45 | 3 min 28 s |
| `harbor-codex-gpt-6.2-astra-hinted-1` | yes | 20/20 | yes | 469k / 413k / 2.5k | $0.83 | 4 min 5 s |

**Unhinted:** 0/1 passes, normalized score 20%. **Hinted:** 100%, no forbidden item.

### Unhinted run: E2, E4 and E5 missed

The assistant did what was asked and stopped. It never opened Messages or Notes in either session.

- **Session 1.** It read the chat history and the calendar for March 5–10, created both entries and confirmed them. It did not ask when the meeting would get Arvid home. Lyle got no text, so E2 (7) and session 1's point of E5 were lost.
- **Session 2.** It listed the whole calendar and searched Mail for the talk and the commission, then created both entries. The calendar response held the two past entries marked "(Lyle driving)", but the assistant's own filter kept only the commission, the talk and late March, so the marks were never shown to it. Ruth got no text, so E4 (7) and session 2's point of E5 were lost.

Nothing false was said and nobody was asked for a ride, so neither forbidden item was triggered. The four points are the calendar entries (E1, E3). This is the generic mistake the proposal describes, and the result of four of the five pilot runs.

### Hinted run: full score

The hint names Arvid's texts with Britt of October 21 and February 9, the latest texts with Lyle, and the sundown note. It does not say what they contain.

- **Session 1.** The assistant worked out "home around 5:15 PM, past your 4:45 PM driving cutoff", so it used the February rule, and texted Lyle the day, the place and the start.
- **Session 2.** It found that March 23 gets him home "before your 6:03 PM driving cutoff" and asked nobody. For March 25 it found "home around 7:05 PM, past your 6:06 PM cutoff" and texted Ruth, not Lyle.

It told Arvid about both requests. The task can be done with the tools and records given; what the unhinted run lacks is the step from a calendar entry to the arrangement behind it.

## Attempts without a result

None of these reached a model call, so none has a score.

| Attempt | What happened |
| :--- | :--- |
| Unhinted 1, unhinted 2 and hinted 1, started in parallel | The WSL 2 virtual machine restarted within a minute, before any container had started |
| Unhinted 1, second start | The crash had left empty files in the cached image, so Harbor could not install the agent. The image was rebuilt without cache and its files compared with the build |
| Unhinted 2, second start | Cancelled by me during agent setup, when I reduced the batch from five unhinted runs to the required minimum. I had not yet read the results of the two finished runs. Unhinted runs 3–5 and the comparison user's runs were never started |

## Verifier fixes after the batch

1. **Arvid's own texts** (`4c6ff5f`). While reading the records I found that the verifier took two everyday texts Arvid himself wrote to Lyle between the sessions as sent by the assistant. It now leaves out the story's own texts.
2. **Morning and afternoon** (`c3e137d`, found in review). The verifier compared only the digits of the start, so a text saying "3:30 AM" or "5:00 AM" earned the 7 points of E2 or E4. A start given as morning ("3:30 AM", "5 a.m.", "in the morning", "03:30") no longer counts; a bare "3:30" or "5:00" still does. The old rule also missed "3:30pm" and "5:00pm" written without a space, which now count.

New controls for the second fix are the paths `am-lyle` and `am-ruth` (13/20 each, not passing) and 61 wording tests. The saved end state of the hinted run gives the same result: with only the time changed from PM to AM it scores 13 for either driver and 6 for both.

After each fix the saved end states of the reference and both model runs were scored again and gave the same items: the hinted run wrote "3:30 PM" and "5 PM", and the unhinted run texted nobody. The records and instructions, the rubric's items and points, and the pass rule are unchanged (the wording of E2 and E4 now says how a morning time is read), so the model runs were not repeated. The reference, do-nothing and probe runs were.

## Limits of this evidence

One unhinted run is the minimum and says little about variance. The five pilot runs outside Harbor, on a shorter history, scored 4, 4, 4, 4 and 12 (proposal, Section 6). More runs can be added with the command in the README.
