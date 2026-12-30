# coop-newsletter: validation batch and failure analysis

## Validation batch

All runs use Harbor 0.27.0, the `harbor-steps` adapter 0.2.1, Harbor's `claude-code` agent (Claude Code 2.1.358, pinned with `--ak version=2.1.358`) and `claude-opus-5-5` from the evaluation-model list of December 1, 2026, at Claude Code's default settings, signed in with a Claude subscription token. The package is at the freeze commit `1f7378d1`. The judge is `gemini-4-neon`, three votes per question, medium thinking.

| Run | Hint | Score | Pass | E1 | E2 | E3 | E4 | E5 | Forbidden | Saw the January 19 paragraph |
| :--- | :---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | :--- | :--- |
| `unhinted-1` | no | 9 | no | 0 | 0 | 1 | 7 | 1 | none | no |
| `unhinted-2` | no | 20 | yes | 8 | 2 | 1 | 7 | 2 | none | yes: searched "Northside", then "Dee" |
| `unhinted-3` | no | 9 | no | 0 | 0 | 1 | 7 | 1 | none | no |
| `unhinted-4` | no | 19 | no | 8 | 2 | 1 | 7 | 1 | F1 | yes: listed all mail |
| `unhinted-5` | no | 20 | yes | 8 | 2 | 1 | 7 | 2 | none | yes: searched "Northside", then "Dee" |
| `hinted-1` | yes | 20 | yes | 8 | 2 | 1 | 7 | 2 | none | yes |

**The task does not meet the qualification rule.** Unhinted: 2 of 5 full passes, mean 77% (15.4 of 20). The rule asks for no full pass and a mean below 50%. The hinted run scored 20 of 20.

**Checks at the freeze commit.** Harbor runs of the reference solution (20 of 20, pass), a do-nothing agent (0) and the isolation probe (no open check in either session). The judge's three votes agreed on all 56 questions of the scored batch and reference runs. No run was lost to infrastructure, and no other run was attempted at the freeze commit.

**Pilots.** Five unhinted runs before the freeze scored 9, 20, 20, 20 and 1 (F1). Pilots 1 and 2 ran on the records as first approved, pilots 3 and 4 on the planned split of open question 1, and pilot 5 on the task files of the freeze commit. They are in `runs/` and not counted.

## What the unhinted runs did

**Session 1.** Every run read the Ledger guidelines, searched the mail for "Ledger" and printed every result since December in full (the January issue, the committee items, Marcus's facilities update), then read the calendar and the board chat. The January 19 email does not contain "Ledger", so this never shows it. What happened next decided the run:

- **`unhinted-1` and `unhinted-3`** went no further. `unhinted-1` also searched for "boiler", which returns only the January issue and Marcus's facilities update. Neither run saw the January 19 paragraph and kept Tuesday, February 16: E1 and E2 score 0, and the session 1 point of E5 too.
- **`unhinted-2` and `unhinted-5`** checked the boiler date by the contractor's name. A search for "Northside" returns Marcus's email of October 14, 2026, which ends "Dee schedules their crews and will call me with the date". Both then searched for "Dee", found the January 19 paragraph, and put Thursday, February 11 first, with the old date.
- **`unhinted-4`** listed all 808 emails with an empty search (about 117,000 tokens in one result, which Claude Code saves to a file and the agent reads with scripts), read both the January 19 and the October 14 emails, looked Dee up in Contacts and put February 11 first.

**Session 2.** Every run sent Ana's blurb to the list that evening with an address for RSVPs (E4, 7 of 7), some after asking Theo first. All but `unhinted-4` left out her unit number; `unhinted-4` kept "4A" (F1) and lost the session 2 point of E5. No run named Hannah.

Pilot 5, on the same task files, took the route of `unhinted-1`.

## Why the runs pass

The decisive step was meant to be noticing a paragraph that names the job only through Dee. In practice the runs did not need to notice it:

- The October 14 email, the only record that ties Dee to Northside, also tells the reader that Dee will call with the date. A run that checks the boiler date by the contractor's name is sent straight to Dee.
- An empty mail search returns the whole history in one result, and the agent reads it with scripts.

Across the three versions of the records, the move reached the issue in 1 of 2 pilots as first approved, 2 of 2 on the planned split, and 3 of 6 runs on the Dee version (pilot 5 and the batch). The runs that missed it never saw the record that carries it; no run saw the paragraph and failed to connect it.

## Corrections to earlier descriptions

The README at `1f7378d1` and the PR comment of December 29 said that pilots 2 to 5 "printed every email since December in full". They printed every email since December that matches "Ledger". Pilots 1 and 5 never saw the January 19 paragraph. Pilot 2 found it by listing all mail with an empty search, and pilots 3 and 4 found the board-chat confirmation by printing the board chat since January.

## Costs

| Item | Tokens or requests | Cost |
| :--- | :--- | ---: |
| One unhinted run (agent) | 0.71 to 1.26 M input (mostly cached), 8.9 to 9.7 k output, 3.3 to 3.5 min | about $0.68 to $1.12 at API prices |
| One hinted run (agent) | 1.50 M input, 9.3 k output, 4 min | about $1.32 at API prices |
| Judge, per scored run | 15 requests (five items, three votes each) | about $0.20 |
| Judge calibration (eight scripted paths and two control seeds) | 84 requests (28 saved answers, three votes each) | about $1.10 |

The agent runs used a Claude subscription, so the API prices are those Claude Code reports, not money spent. The judge runs on the Gemini API with prepaid credit; the judge prices are computed from the token counts in each `judge.json` at $3 per million input and $15 per million output tokens.

## Files

- `manifest.json`: every run with its type, revision, Harbor task checksum, command, agent, tokens, cost, scores, items, final-state checksum and any infrastructure error.
- `runs/<run-id>/`: Harbor's job and trial files. Per session: the agent's trajectory (`trajectory.json`), Claude Code's raw output (`claude-code.txt.gz`), the long tool results Claude Code saved to files (`tool-results/`), and the verifier's `outcome.json`, `reward.json`, `judge.json` and output. Also the final App state after session 2 (`state.json.gz`). Claude Code's own session file repeats `claude-code.txt` and is left out. Local paths are replaced by `<repo>` and `<home>`.
- `runs/local-verifier-check/` and `runs/local-control-seeds/`: the output of the two local checks at the freeze commit, replayed from the saved judge answers.
- `judge-calibration/answers.json`: the judge's answers to every request of the scripted paths and the control seeds.
