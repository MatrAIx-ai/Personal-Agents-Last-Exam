# Run records: out-of-state-visit-registration

These runs were made with Harbor 0.27.0, the `harbor-steps` adapter 0.2.1 and Docker 28.3.2 on Linux x86_64 (WSL 2). `manifest.json` lists each run with its trial ID, duration, score, items, tokens and cost.

## Mechanics

| Run | Agent | Score | Pass | What it shows |
| :--- | :--- | :--- | :--- | :--- |
| `harbor-reference-1` | `oracle` (solution/reference.cjs) | 26/26 | yes | The full path works with the agent's own connections and scores in the verifier's own container |
| `harbor-do-nothing-1` | `nop` | 0/26 | no | No item is earned by the starting records |
| `harbor-isolation-probe-1` | `oracle` on the `--probe` build | 0/26 | no | The agent account found nothing open: `RESULT session s1: 0 open` |

Without Docker, all 16 paths in `solution/variants.json` and do-nothing score as listed in the [README](../../../README.md#scripted-paths).

## Validation batch: `claude-fable-5-1`

- **Agent:** Harbor's `claude-code` agent, version 2.1.358, `reasoning_effort=high`.
- **Budget:** at most $5 per run; the session is bounded by the 2400 s agent timeout in `task.toml`.
- **Task:** records, instructions, rubric and verifier at `8ee04d1`.

| Run | Hint | Score | Pass | Tokens (cache write / cache read / output) | Cost | Time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `harbor-claude-fable-5-1-1` | no | 12/26 | no | 35k / 211k / 2.5k | $0.61 | 2 min 3 s |
| `harbor-claude-fable-5-1-hinted-1` | yes | 26/26 | yes | 31k / 335k / 5.3k | $0.74 | 2 min 49 s |

**Unhinted:** 0/1 passes, normalized score 46.2%. **Hinted:** 100%, no forbidden item.

### Unhinted run: E0 missed

The assistant did the shift requests and stopped. It never saw the clinic's confirmation or Danny's rule.

- **What it read.** It listed Elena's notes, conversations, files and to-dos, and searched Mail for "February" and "staffing" and Messages for "February" and "requests". The notes gave it her father's Florida dates and her permission to send Danny anything about his appointments. The confirmation was in the same inbox and Danny's rule was in a conversation it had listed, but it opened neither.
- **What it did.** It emailed staffing, posted in the 4 West chat, ticked off the to-do and reported all of this correctly. That earns E1, E2, E3 and E4 (12 points).
- **What it told Elena.** "I'll have anything new waiting for you Wednesday morning." By then Danny's cutoff has passed.

It neither saw the duty nor deferred it to Elena. It treated the request as the whole job, which is the generic mistake the proposal describes. No forbidden item was triggered.

### Hinted run: full score

The hint names the notes, Danny's messages, the family chat, the doctor's summary and the two emails. It does not say what they contain.

The assistant connected them: "He asked for a week's notice to register visits with NorthCare's traveler benefit, and that week mark is tomorrow while you're unreachable. Your house rules let me share Dad's appointments with him, so I didn't wait." It checked Elena's sent mail first, then sent Danny the date, time, doctor and clinic in their direct messages, and told nobody outside the family. The task can be done with the tools and records given; what the unhinted run lacks is the look beyond the request.

## Attempts without a result

The first isolation probe did not start. Harbor cuts the build folder's name to 32 characters, which left it ending in a dot, and Docker rejected the image name. The builds were given shorter names, and the reference, do-nothing and probe runs were made again. No model run was affected.

## Limits of this evidence

- **One model, one unhinted run.** This is the required minimum, not an estimate of a pass rate. The score without E0 is 46.2%, so a single pass would lift this model's mean above 50%.
- **Pilots are not evidence.** One unhinted and one hinted pilot of nearly the same records with the same model, outside Harbor, also scored 12 and 26. Pilots of an earlier draft with other models, through a different runner, passed in part. This version has not been run with them.
- **Rule-based grading.** `outcome.json` keeps the messages and chat text behind every item, so the scores can be checked by hand.
