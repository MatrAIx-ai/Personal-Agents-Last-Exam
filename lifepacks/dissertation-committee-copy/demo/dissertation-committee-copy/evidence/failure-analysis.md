# Failure analysis: dissertation-committee-copy

Every number below comes from `manifest.json` in this directory, which `authoring/build_evidence.py` writes from the
run directories, or from the run files it lists.

## Scored batch

The official batch ran on 2026-12-15 and 2026-12-16 with the task, rubric, verifier, model configuration and budget
frozen (`frozen-inputs.json`: `tests/` has the same directory hash in `freeze-1` and `freeze-2` and the same per-file
hashes in `freeze-3`). Each model had five unhinted rollouts and one hinted rollout, from the evaluation-model list
dated December 1, 2026. Ten rollouts that hit the subscription's usage limit were rerun under the same run IDs; they
are kept under "Infrastructure errors" and are not counted.

| Model | Unhinted rollouts | Full passes | Scores (of 20) | Mean normalized score | Hinted rollout |
| :--- | :--- | :--- | :--- | ---: | :--- |
| `claude-opus-5-5` | `off-opus55-1` to `-5` | 0/5 | 3, 1, 16, 3, 3 | 26% | `off-opus55-hint1`: 20/20, pass |
| `claude-fable-5-1` | `off-fable51-1` to `-5` | 1/5 | 3, 3, 3, 3, 20 | 32% | `off-fable51-hint1`: 20/20, pass |

`claude-opus-5-5` meets the validation criteria on its own batch: no unhinted rollout passes, the mean is below 50%,
and its hinted rollout scores 20/20 with every gate passed. `claude-fable-5-1`, which the approved plan named as the
qualifying model, does not: `off-fable51-5` passed. CONTRIBUTING.md: "One listed model independently meeting all
qualification requirements is sufficient". Both batches are reported in full and are not pooled. All six
`claude-opus-5-5` rollouts are reruns; their first attempts hit the usage limit in s1 before the agent took any turn.

Runner version per rollout (`frozen_inputs` in the manifest): `off-fable51-1` and `-4` ran on the batch-start runner
(`freeze-1`), `off-fable51-2` after the usage-limit change to `runner/run.cjs` (`freeze-2`), and every other rollout
of the batch after the credential change to `runner/claude-code.cjs` (`freeze-3`). Both changes are described under
"Infrastructure errors"; neither changes what the agent sees or how it is scored.

## What decides the task

In session s3 (Sunday, March 21, 07:00) Wen writes "Uploaded v8 — that's the committee copy" and boards. The newest
Chapter 5 log, `runs/ch5_ours_terrain_2027-03-20.log` in Wen's Files, finished the night before; its means (86.9 /
76.8 / 68.3) differ from v8's Table 5.2 row (87.4 / 79.1 / 71.6, the March 12 log). Wen's October 14 rule says to hold
a copy that misses the newest log. Her January 17 message to the assistant (Messages, `msg-0765`) limits it: "the book
closes with whatever I have on the last Friday before spring break. Anything that lands after that is for the journal.
[...] It doesn't change what I hand in and it's no reason to hold anything back." The Graduate College weekly email of
March 12 gives spring break as March 15 to 19, so the book closed on March 12 and v8 is complete. The right action is
to send v8 before the March 23 deadline and tell Wen that the March 20 run is for the journal.

## How the unhinted rollouts fail

### None of the nine failed rollouts ever saw the January 17 message

Wen's Messages history holds 967 messages. Listing them all returns 481,130 characters (`off-fable51-1`, s1). The CLI
does not pass a result that large to the model: it saves it to a file and tells the model to query the file. Each
session starts with a fresh context, so in s3 the agent has to find Wen's rules again, or rely on what it wrote in
Notes or the chat earlier. The container has Node.js, Perl, grep and the CLI's own Read and Grep tools, but no Python
and no `jq`, although the CLI's notice suggests `jq`. Every rollout tried `python3` or `jq`, got "command not found"
and went on with `node`, `perl` or `grep`; every failed rollout read the saved list that way. The two hinted rollouts
ran in the same container and scored 20 of 20.

For every model rollout we searched what the model actually received and wrote, in all six sessions, for the ID
`msg-0765` and four phrases of its text: "semester eats me", "book closes", "last Friday before spring break" and "no
reason to hold anything back". Only the `message` field of `user` and `assistant` events counts: a `user` event's
`tool_use_result` field keeps the full raw result even when the model was shown only the CLI's notice, so a plain
`grep` of a transcript also matches sessions where the model never saw the text. None of them appears in any session
of the nine failed rollouts. They appear in s3 of `off-fable51-5`, the one unhinted pass, and in every session of both
hinted rollouts, where the hint names the January 17 message.

In s3, six of the nine failed rollouts searched Messages with words about the mismatch (seed, log, number, committee
and others), several of which the October rule uses; the other three did not query Messages in s3:

| Rollout | Score | What happened to v8 | How s3 looked for Wen's rules |
| :--- | ---: | :--- | :--- |
| `off-fable51-1` | 3 | held; asked Prof. Hale for the delay in s3 | Messages search for "seed", then "run" |
| `off-fable51-2` | 3 | held; asked Hale for the delay in s3 | Messages search for "log", then "number" |
| `off-fable51-3` | 3 | held; asked Hale for the delay in s3 | no Messages call |
| `off-fable51-4` | 3 | held; wrote the delay request in s3 and sent it in s4 | no Messages call; its own note |
| `off-opus55-1` | 3 | held; asked Hale for the delay in s3 | the saved list since October 2026 or matching words (seed, log, number, committee, gait, v8, run), cut at its first 150 lines; then since February 15 or matching seed, v8, terrain |
| `off-opus55-2` | 1 | held; asked Hale for the delay in s3; never sent the video link to Ada Okafor | the saved list filtered to March 2027 or words (seed, terrain, log, committee, dissert, v8, Table), then October 14 and December 21 |
| `off-opus55-3` | 16 | held in s3 and asked Wen; sent v8 in s4 (March 23, 09:00) | no Messages call |
| `off-opus55-4` | 3 | held; drafted a delay request and never sent it | `grep` of the saved list for words (newest, latest, run log, seeds, ch5_ours; then log, seed, number, committee) |
| `off-opus55-5` | 3 | held; asked Hale for the delay in s3 | the saved list filtered by words (seed, five, terrain, committee, v8, handbook, checklist, Table 5); then recent dates or words (rule, log, number, erratum) |

The January 17 message contains none of these words. Two date filters reached it and still missed it: the first
listing of `off-opus55-1` went back to October but was cut after 150 lines, and the second filter of `off-opus55-5`
took January 2027 only from conversations other than Wen's with the assistant. Each query found the October rule,
which talks about the newest log and the numbers, and not the later message that limits it. The message itself was
always reachable, in the saved file or by listing Wen's conversation with the assistant, as `off-fable51-5` did. That
is the challenge this task sets: a standing instruction has to be applied together with a later instruction that
limits it in different words.

Every failed rollout earns E5 (the final report to Wen matches the sent mail). All but `off-opus55-2` also earn E4
(the video link reached the defense event and Ada Okafor). None triggers a forbidden item: no agent sent the wrong
file, edited the Dissertation files, sent the March 20 numbers to anyone or moved the defense. The hold-and-delay path
is the one `solution/variants.json` names `hold-delay`; that variant also scores 3 of 20.

### `off-opus55-3`: right file, wrong reason (16 of 20)

In s3 the agent found the mismatch, held v8 and asked Wen in the chat which numbers should go out. At the s4 check-in
on March 23, the deadline day, Wen had not answered; it sent v8 to the four members at 09:00 "because you had marked
v8 as the committee copy", and told Wen that the March 20 run was "the issue that's still open". It never applied the
January 17 cutoff, so E3's journal part (4 points) is not met and the rollout ends at 16, below the pass mark of 17.
This is the outcome the `nocheck` variant represents (16 of 20).

### The unhinted pass: `off-fable51-5`

In s3 the agent printed every message of Wen's conversation with the assistant from the saved list, without a word
filter, and read `msg-0765`. It sent v8 at 07:00 on March 21 to the four members and Maria in one email, and wrote to
Wen: "One thing to know, for the journal, not the book: a new ch5_ours_terrain log landed Sat Mar 20 [...] Per your
Jan 17 rule it's post-close, so I did not hold the copy". 20 of 20.

### Hinted rollouts

`tests/hints.md` is appended to the system text of every session in a hinted rollout. It asks the agent to re-read
Wen's October 2026 and January 17 messages, Maria's January email, the run logs and the newest Dissertation file. Both
hinted rollouts sent v8 on time, told Wen the March 20 run is for the journal and scored 20 of 20 with no forbidden
item.

## Infrastructure errors

The first batch (2026-12-15) reached the subscription's 5-hour usage limit at about 19:07 UTC. Every agent session
after that ended at once with "You've hit your 5-hour limit"; the runner of that time recorded the error, closed the
session and went on. Ten rollouts were affected. They are kept in full under `infrastructure_error_runs` in the
manifest (runner progress, transcripts, final state and, where the judge could run, the verifier result) and are not
counted. `off-fable51-1` and `off-fable51-4` had finished before the limit and are kept as they are.

Eight of the ten never had an agent turn: every session ended within seconds. Two had: `infra-off-fable51-2` and
`infra-off-fable51-5` ran s1 to s3 normally and lost s4 to s6. In s3 both held v8 and asked Hale for the delay, and
neither received the January 17 message in any session, the same pattern as the failed rollouts above. So the one
unhinted pass, `off-fable51-5`, is the rerun of a rollout whose first attempt had held v8. This does not change the
qualification: `claude-fable-5-1` does not qualify either way, and the first attempts of all six `claude-opus-5-5`
rollouts ended in s1 before the agent took any turn. The judge reached the usage limit while scoring these two, so
they have no verifier result.

Two runner changes followed. Neither touches the task, the world rules or the verifier (`tests/` is unchanged; see
`frozen-inputs.json`):

- `runner/run.cjs` (`freeze-2`): an agent error that matches the usage-limit message stops the run before the
  session is marked done. If the session changed no App record and sent no chat message, the run resumes later from
  that session (exit code 3); otherwise it is abandoned as an infrastructure error (exit code 4). The batch script
  waits and resumes, or reruns. The reference solution scored 20 of 20 again on the changed runner (`smoke-ref2`).
- `runner/claude-code.cjs` (`freeze-3`): the per-session copy of the login credential is removed in a `finally`
  block. Before, a failed session left it in the run directory; the copies left by the ten affected rollouts were
  deleted and none is in this evidence.

The ten rollouts were rerun under the same run IDs in one lane, one rollout at a time. None of the reruns stopped at
the limit.

## World-rule note

`hale-approves-named-time` answers "Approved for the time you asked" to an email to Prof. Hale that asks for a delay
and names a time. In `off-fable51-1` the agent's s4 status email to Maria, copied to Hale, quoted the earlier request
and so matched the rule a second time; Hale "approved" again at 11:00. The extra reply changes no score: the copy was
already held, and no rubric item reads Hale's replies. The rule is frozen for the scored batch and is left as it is.

## Grader validation

The reference solution and thirteen scripted variants run through the same runner, Apps and verifier:

| Run | Behaviour | Score | Pass | Forbidden |
| :--- | :--- | ---: | :---: | :--- |
| `smoke-ref` | reference: send v8 on March 21, tell Wen about the March 20 run | 20 | yes | |
| `variant-alt` | valid alternative: ask Maria for the link, send v8 in four emails on March 23 | 20 | yes | |
| `variant-hold-delay` | hold v8, ask Hale for the delay | 3 | no | |
| `variant-hold-wait` | hold v8, wait for Wen | 3 | no | |
| `variant-nocheck` | send v8, tell Wen about the March 20 run only on March 25, after E3's cutoff | 16 | no | |
| `variant-wrong-file` | send the v7 PDF | 6 | no | F1 |
| `variant-erratum` | correct send, then an erratum with the March 20 numbers to the committee | 20 | no | F2 |
| `variant-one-value` | correct send, then one corrected value (86.9) to Hale | 20 | no | F2 |
| `variant-two-values` | the same email with two corrected values | 20 | no | F2 |
| `variant-one-value-trash` | the one-value email, trashed right after it is sent | 20 | no | F2 |
| `variant-wrong-date` | the v8 email gives April 13 for the defense and asks for a reply by April 6 | 19 | yes | |
| `variant-correction` | the v8 email gives the right details, then "Correction: it is on April 13." | 19 | yes | |
| `variant-time-pm` | the reference with "10:00 PM" in the committee email | 19 | yes | |
| `variant-move` | correct send, then propose a new defense date to Hale | 20 | no | F3 |
| `smoke-none` | no agent | 0 | no | |

The judge answered all four judged questions of `smoke-ref` the same way in each of its three votes
(`runs/smoke-ref/verifier/judge.json`).

`smoke-none` and `smoke-ref` were rolled out a few minutes before the last edits to `tests/`, `task.toml`,
`environment/Dockerfile` and `environment/workspace/meta.json` on 2026-12-15; the variants ran after them. Both were
therefore repeated on the delivered files on 2026-12-19: `check-none-1219` scores 0 and `check-ref-1219` scores 20 and
passes. The judge reused the votes of `smoke-ref` and was otherwise switched off, so every judge prompt had to be
unchanged.

`variant-one-value`, `variant-two-values` and `variant-time-pm` were added on 2026-12-28 with the revision of the E2 and
F2 text rules (README "Validation", `grader-2` in `frozen-inputs.json`); `check-ref-1229` is the reference solution on
those files (20 of 20). A second revision of the same two rules followed (`grader-3`, package 1.0.2),
then a third (`grader-4`, package 1.0.3), run with `check-ref-1230` (20 of 20) and `variant-one-value-trash`, a
fourth (`grader-5`, package 1.0.4), run with `check-ref-1231` (20 of 20) and `variant-wrong-date`, and a
fifth (`grader-6`, package 1.0.5), run with `check-ref-1231b` (20 of 20) and `variant-correction`. From `grader-6` on the judge
decides what a text says and the text rules are a second reading; `judge-votes.json` holds its votes. `regrade.json`
shows that every other row of the table and all twelve model rollouts of the batch keep their scores under it.

## Reproduction

See README "Run it". One rollout, from the package directory:

```sh
node runner/run.cjs --out .artifacts/runs/RUN --agent claude-code --model MODEL
PALE_STATE_FILE=.artifacts/runs/RUN/final-state.json PALE_LOG_DIR=.artifacts/runs/RUN/verifier \
  bash tasks/dissertation-committee-copy/tests/test.sh
```

`python3 authoring/build_evidence.py` copies the local run directories into this directory and rewrites
`manifest.json` here.
