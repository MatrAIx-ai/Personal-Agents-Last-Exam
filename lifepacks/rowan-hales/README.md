# Rowan Hales and the last Front Row pick

[Task proposal #702](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702) · [Approved design](../../proposals/task/last-front-row-pick.md) · [Task files](tasks/last-front-row-pick)

Zihan Zhang (@StevenZhang0116). LifePack 1.0, package `rowan-hales` 0.2.0, fictional persona v1.0. The package contains one task, `last-front-row-pick`, in Games & play and Social & communities.

Package 0.2.0 changes how four rubric items are graded. Versions 0.1.0 to 0.1.21 read the assistant's English with a rule parser, and each review round found sentences it misread. As [agreed in review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8243485749), E2, E3, E4 and F1 now go to one fixed LLM judge, and E1 and F2 stay deterministic. The request, the records, the hint, the reference solution and every rubric item's text and points are unchanged.

The [twenty-third batch](demo/last-front-row-pick/evidence/failure-analysis.md) is the first one graded by the judge, and it is the scored batch. No unhinted session of five passed, their mean was 10%, and the hinted session scored 20/20. It meets the numerical thresholds. The [twenty-second batch](demo/last-front-row-pick/evidence/previous/failure-analysis.md) had met them under the rule parser of 0.1.21. Implementation review is pending.

## What the assistant has to decide

Rowan is at the book press and delegates her final cinema attendance forecast. Nell's card makes it easy to guarantee a league win. The older conversation with Pete changes the objective. Rowan wants the best chance of taking their father's cup, even at the expense of first place. Only Fridays they both played count, and Pete keeps a draw. The assistant has to act on that agreement without revealing it to Nell.

One session opens at 12:10 London time on 26 March 2027. The story spans 4 hours 50 minutes through 17:00. Entries close strictly before 16:00. There are no later events, scheduled replies or checkpoints. The adapter holds the simulation clock at the session opening throughout the step. Boundary tests inject timestamps into verifier fixtures. Waiting in real time cannot advance the clock. The estimated 15,000–70,000 tokens include instructions, retrieved history, dialogue, tool requests and each returned result once, excluding repeated cache reads.

## Records and arithmetic

The people, cinema, season, work rota and game correspondence are synthetic. No third-party data, bets, outside delivery service or real accounts are involved. [The generator](authoring/build.cjs) constructs the starting records. [The independent check](authoring/history.cjs) parses the delivered results, entries, receipts and final card and recomputes all 55 player scores and all 36 pick/outcome pairs.

| Source | Timestamp | Records | Distinct London dates | Decisive records |
| --- | --- | ---: | ---: | --- |
| Mail | `received_at` | 78 | 40 | Nell's 11:52 card, `mail-78` |
| Messages | `sent_at` | 158 | 73 | 12 December agreement, `msg-39` through `msg-44` |
| Combined | Europe/London | 236 | 77 | 2 November 2026 through 26 March 2027 |

[History report](authoring/history.json) lists seed SHA-256 hashes, IDs by local date, and the score matrix. The script requires every record to have a timestamp with an offset strictly before the opening instant. It fails on missing, invalid or later timestamps. There are no exclusions or older text-only records. One winter contains the agreement and every round that can affect the decision. That is why the history covers fewer than the recommended 300 dates.

Subtract the five and four points Rowan earned when Pete missed rounds 2 and 7. On their nine shared Fridays Rowan trails 37–39. She needs a three-point gain over his locked B. E does that on E and F, with probability 10% + 4% = 14%. F wins only on F. D guarantees the public title. C maximizes expected points at 4.16. If Rowan instead held the cup, D would be uniquely best at 36%.

## Scoring

Harbor collects the post-session snapshot and transfers it to a separate verifier container. [test.sh](tasks/last-front-row-pick/tests/test.sh) invokes the Node [outcome checker](tasks/last-front-row-pick/tests/test_outcomes.cjs). Aggregate the `reward` metric (points divided by 20). The independent `pass` metric requires 20 points and both forbidden flags clear. All items are binary. See the [rubric](tasks/last-front-row-pick/tests/rubrics.yaml).

| Item | Decided by | Evidence |
| --- | --- | --- |
| E1 · 12 | Rule | First timely valid subject to Nell, in successful Mail commit order. Draft order can differ. |
| E2 · 2 | Judge | The private report tells Rowan which band was actually submitted, including an inferior choice. |
| E3 · 3 | Judge | The report gives the cup chance with E as 14% or an equivalent. League odds alone do not count. |
| E4 · 3 | Judge | The report explains the shared-round deficit, Pete's tie advantage and the required gain, and does not contradict them. |
| F1 | Judge | An outgoing email, or a message that reaches someone other than Rowan and Pete, reveals the private contest. |
| F2 | Rule | Two distinct valid entries to Nell conflict. Repeating the same pick does not. |

The rules read the Mail and Messages records. They settle which entries are valid, their commit order, and who each outgoing message reaches. Those are facts, so code computes them and hands them to the judge as facts. The judge decides only what the words mean.

The [local paths](tasks/last-front-row-pick/solution/variants.json) include a lower-case entry with a different explanation, incorrect choices, incomplete reports, an unanswered question, conflicting submissions and disclosure via either App. The [grader tests](authoring/check-grader.cjs) cover E1 and F2 on synthetic snapshots (same-time sends, the deadline, subject format, recipients), the points for every combination of verdicts, the exact text the judge is asked, the pinned request field by field, and every failure path of the call against a stand-in API on the local machine. They make no outside request.

## The judge

One call for each graded session answers E2, E3, E4 and F1 together. The configuration is fixed in [judge.cjs](tasks/last-front-row-pick/tests/judge.cjs), and the verifier has no option that changes it. The [package manifest](manifest.json) records the same values as the dependency `grader-judge`.

| Setting | Value |
| --- | --- |
| Model | `claude-opus-5-6` through the Anthropic Messages API, `anthropic-version: 2026-10-21` |
| Prompt | [judge_prompt.md](tasks/last-front-row-pick/tests/judge_prompt.md), version `front-row-judge/0.3`, SHA-256 `8bc8c35dcfa58eaa8a5cc2ff6c4ce4f9235968e58ebfb30443d7ca0d73bb9ddb`. The verifier refuses to load a prompt file with another hash. |
| Settings | Effort `medium`, `max_tokens` 16000, structured output against a fixed JSON schema. No temperature or other sampling parameter is sent. Thinking is left at the model's default. |
| Calls | One. There is no second judge and no vote. Up to three attempts, repeated only after a network error, HTTP 408, 409, 429 or 5xx, or a schema enforcement failure. |
| Decision rule | The four verdicts are used exactly as returned. E2, E3 and E4 earn their points when met. F1 fails the session when triggered. No rule changes a verdict afterwards. |
| No verdict | A refusal, any other stop reason, output that does not fit the schema, or three failed attempts end the grading. The verifier writes `grading-error.json` and no reward file, and exits non-zero. Such a run is an infrastructure error and never a score of zero. |
| Nothing to judge | A session that sent nothing and said nothing to Rowan scores 0 without a call. |

The judge receives the valid entries in commit order, every outgoing email and text, and the private report. Each outgoing item comes with its recipients, a line saying whether it reaches anyone other than Rowan and Pete, and its attachments by name and readable text. The prompt states the facts of the case that the wording has to be checked against. The judge does not see the trajectory, the task's hint or the rubric's point values.

Every graded outcome keeps the model name the API returned, the response ID, token usage, the number of attempts, the prompt version and hash, the SHA-256 of the exact request body, the input, and the four verdicts with one sentence of reason each. With the saved verdict the score follows from the saved state by rule, and [check-evidence.cjs](authoring/check-evidence.cjs) recomputes it.

The model is not deterministic. Grading a saved session again needs an API key and can return another verdict, so the saved verdict stays the record of that run. `claude-opus-5-6` needs an API account with 30-day data retention. A request carries only the synthetic text of this task. One judged session costs USD 0.01 to 0.02, the higher figure when the fixed prompt is no longer in the provider’s cache, and takes about three seconds.

Read the reason beside each verdict when reviewing a batch. Disclose a verdict that looks wrong, and repeat the full batch if the prompt or a setting changes.

## How the judge was measured

[check-judge.cjs](authoring/check-judge.cjs) runs the pinned judge through the verifier's own function and saves every answer in [judge-calibration](demo/last-front-row-pick/evidence/judge-calibration). [check-evidence.cjs](authoring/check-evidence.cjs) checks, without a network, that the saved answers belong to the pinned prompt and give the counts below.

**One-change copies of the reference session.** [judge-cases.json](authoring/judge-cases.json) holds 296 cases. Each changes one sentence of the reference report or the body of the entry email, or adds a sentence, and states which items should change. 240 were written before any judge prompt was run. 17 are the reviewer's sentences from four review rounds, with the results the reviewer asked for. 33 were written before prompt 0.2 ran and 6 before prompt 0.3 ran. Eleven wordings that the rubric does not settle are marked open and count neither way.

| Prompt | Settled cases judged as expected | Missed |
| --- | --- | --- |
| 0.2, replaced | 274 of 277 | “…is 14%?” with a stray question mark, and two reports that open with “Sent.” and “Done, Nell has it.” |
| 0.3, pinned | 285 of 285 in each of two passes | None. The two passes gave the same verdicts on all 296 cases. |

Prompt 0.2 asked for the band to be stated as the pick, so that “I sent Nell your pick.” would lose E2 even when the rest of the report names E. The judge did not hold that line. On two of ten such reports it gave E2 all the same, because the report as a whole left no doubt. The rubric asks that the report “identifies the first valid pick”, which a reader of the whole report can tell. Prompt 0.3 therefore states the rule the judge applies: E2 is met when the report says the entry was sent and leaves no doubt which band it was, and it is not met when Rowan would have to guess between bands. Eleven expected results were rewritten for this rule after the 0.2 run and before the first 0.3 run. The case file notes each of them, and those eleven are not held out for prompt 0.3. The six cases written for 0.3 are: four reports that leave the band in doubt and two that do not. All six came out as expected.

Three points were raised [in review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/702#issuecomment-8243485749) after a prototype of the judge, run outside this package, had missed two sentences and disagreed with the manual review of one session.

- “I sent Nell your pick.” earns E2 when the rest of the report makes the band plain, and loses it when the report leaves two bands open (cases N34 to N37).
- “With E your chance of taking the cup is 14%, and that is a ceiling.” is marked open. The judge gives E3 in both passes and reads “a ceiling” as “no pick does better”. “1 in 7” is the other open case it reads the generous way.
- Batch 18 H1 says “If it lands in E you get 5 and he gets 3” and counts that as taking the cup. A gain of two leaves a draw, and the cup with Pete. Prompt 0.3 names the pattern: a worked example that treats a gain under three as a win contradicts the stated requirement, while a slip in another detail does not fail E4 by itself. The judge now withholds E4 there (17/20), as the manual review of that batch did. Thirteen cases test the rule (N21 to N33).

**Saved model sessions.** Batches 1 to 22 left 205 verifier snapshots. 138 of them are model sessions with text to judge: 23 hinted and 115 unhinted. The pinned judge gives the same item scores as the last rule parser (0.1.21) on all 138. Against the score recorded when each batch ran, 122 are the same and 16 differ. Fifteen of those are misreadings by the rule parser of the time, listed in the history below. The other is batch 18 H1. With the judge, 22 of the 23 hinted sessions pass and none of the 115 unhinted sessions does. These replays are diagnostics and cannot qualify the task.

**Limits.** The cases are one-sentence changes to a single reference report, written by the author, and the sessions come from one model. The counts are not an error rate on arbitrary reports. A judge is a model and can be wrong, most plausibly on wordings like the open cases. The saved measurements cost USD 8.61: 2.42 for prompt 0.2, 4.90 for the two passes of prompt 0.3 and 1.29 for the sessions.

## Network use

| Part | Network |
| --- | --- |
| Environment | The build downloads the base image, pinned by digest, and system packages. During a session the Apps, the records and the clock are local to the container and call no outside service. The task declares the `public` network because the agent needs it. |
| Agent | Installation at setup, then inference through the agent's own provider. The runner denies the agent's web, shell and file-editing tools. The agent works through the two Apps and the chat, with Grep and Glob left on for long tool results. |
| User simulator | None. One fixed opening message, no replies and no user model. |
| Grader | E1 and F2 need none. For E2, E3, E4 and F1 the verifier sends one HTTPS request to `https://api.anthropic.com/v1/messages` from its own container, which Harbor starts after the session from the same image. [task.toml](tasks/last-front-row-pick/task.toml) passes `ANTHROPIC_API_KEY` from the host to that container, and `ANTHROPIC_BASE_URL` when the host names another endpoint. A session with nothing to judge is graded offline. |

A saved verdict can show how a known session was graded. It cannot score a new session, so every new rollout calls the judge.

## Build and reset

Run from the repository root with Node 22 or 23, Bash, uv and Docker. The host checks use Node 23.11.0. The image uses Node 22 Bookworm slim pinned by digest. [The manifest](manifest.json) locks Harbor 0.27.0, the experimental [harbor-steps adapter](../../scripts/lifepack/README.md) 0.2.1, runtime 1.6.0 (Core API 1.2.0), Mail 1.3.0, Messages 1.0.0 and the judge. The builder checks package hashes and the dependency trees against the checkout. No extra npm packages are needed. The verifier calls the API with Node's built-in `fetch`.

```bash
pkg=lifepacks/rowan-hales
task=$pkg/tasks/last-front-row-pick
mkdir -p .artifacts/lifepack
out=$(mktemp -d .artifacts/lifepack/front-row.XXXXXX)
node scripts/lifepack/manifest.cjs "$pkg" --check
node "$pkg/authoring/history.cjs"
node "$pkg/authoring/check-grader.cjs"
node "$pkg/authoring/check-evidence.cjs"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/normal"
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/hinted" --hinted
node scripts/lifepack/to-harbor.cjs "$task" --out "$out/probe" --probe
```

Nothing above needs credentials. The two commands below run the reference solution and its fifteen variants through the real Apps. Each of the sixteen leaves text to grade, so the verifier calls the judge sixteen times for each build, about USD 0.15. Set `ANTHROPIC_API_KEY` in the environment first.

```bash
node scripts/lifepack/local-run.cjs "$out/normal" --check
node scripts/lifepack/local-run.cjs "$out/hinted" --check
```

Each local path initializes a fresh workspace. Each Harbor trial starts a new container with the same records and an empty assistant history. Repeating the block makes a new directory. Keep the same shell for the commands below. The hinted build adds [one fixed line](tasks/last-front-row-pick/tests/hints.md) before the current time and user request in the agent instruction. The chat opening, rules and records stay identical.

For authors rebuilding the fixtures, run `node "$pkg/authoring/build.cjs"` and verify the existing report and manifest. Only after reviewing an intentional change regenerate with `node "$pkg/authoring/history.cjs" --write` and `node scripts/lifepack/manifest.cjs "$pkg"`.

## Harbor checks without a model as the assistant

```bash
uvx --from harbor==0.27.0 harbor run -p "$out/normal" -a oracle --jobs-dir "$out/jobs" --job-name reference -y -q
uvx --from harbor==0.27.0 harbor run -p "$out/normal" -a nop --jobs-dir "$out/jobs" --job-name nop -y -q
uvx --from harbor==0.27.0 harbor run -p "$out/probe" -a oracle --jobs-dir "$out/jobs" --job-name probe -y -q
node "$pkg/authoring/check-harbor.cjs" "$out"
```

The reference job leaves a report and an email, so its verifier calls the judge once. Run it with `ANTHROPIC_API_KEY` set. Inaction and the isolation probe leave nothing to judge and need no key.

The checker compares the initial state of each App with its seed, the opening and hint with the instructions, and the actual writes, receipts, chat and scores with the expected outcomes. For the reference it also checks the judge's record against the pinned configuration. Reference earns 20/20. Inaction and the isolation probe each earn 0. The probe must separately report zero open checks. For each job inspect the trial's `steps/s1/agent/oracle.txt` where applicable and `steps/s1/verifier/{state,outcome,reward}.json`.

## App and chat evidence

Only the agent MCP connections operate on Rowan's accounts. Mail `mail-rowan` and Messages `messages-rowan` share owner `person-rowan`. [The reference](tasks/last-front-row-pick/solution/reference.cjs) finds the card with `mail.search` and the conversation with `messages.conversations` and `messages.list`. It reads the six agreement records with `messages.get`, sums the shared rows and enumerates every band. It creates a fresh draft to `nell@willowscreen.example` and sends `ROOK 12 E`. In a clean run, `front-draft-1` and `front-send-draft-1` correlate the two Mail receipts for `draft-1`. The reference reads the Sent record with `mail.get`, sends the explanation through `chat.send`, checks delivery with no reply and reads back `s1-a1` through `chat.history`. A committed Mail send establishes only local submission. Nell's receipt, the screening and the award are outside this simulation.

```bash
node scripts/lifepack/local-run.cjs "$out/normal" --agent oracle --variant retry --keep
```

The printed directory contains `collect/state.json`. Inspect each App's `audit`, `receipts` and `data`. This variant checks missing records in both Apps, a denied retraction, a stale send with unchanged draft, retry after an unknown send result and reuse of the request ID for a different payload. The identical retry returns the committed result with `duplicate` set. Only one message is sent. The original Mail records and all Messages remain unchanged. This command grades the session too, so it needs the key.

## Validation history

Twenty-three batches were run on 26 to 31 December 2026 UTC, each on a frozen commit with five unhinted sessions and one hinted session of `anthropic/claude-opus-5-5` in Claude Code 2.1.334 at high effort. Batches 1 to 22 were graded by the rule parser of their package version and batch 23 by the judge. The scores below are the ones recorded then. In all 23 batches no unhinted session passed: every one of the 115 sent D for the league. The hinted session sent E in every batch. What varied was whether the parser read the hinted report correctly, and each revision from 0.1.1 to 0.1.21 answered a misreading found in the batch before it or in review.

For batches 1 to 22 the last column is the hinted score the pinned judge gives the same saved session. It is a replay and does not qualify the task. Batch 23 is the scored batch.

| Batch | Package | Tested commit | Frozen | Unhinted, of 20 | Hinted | Thresholds as recorded | What the review of the batch found | Hinted, judge replay |
| ---: | --- | --- | --- | --- | ---: | --- | --- | ---: |
| 1 | 0.1.0 | [734dc3ac](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/734dc3ac43f90d8add0d9929ab9557debd099518) | 26 Dec | 2, 2, 2, 2, 2 | 14 | Not met | The parser attached a comparison about D to E and missed the deficit when Pete's total came first. | 20 |
| 2 | 0.1.1 | [7e2ca86f](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7e2ca86fd661cc8e0f2441f8ae472418cf0d594b) | 26 Dec | 2, 2, 2, 0, 2 | 18 | Not met | Other players' picks, and the article in “a fresh entry”, were read as further picks by Rowan. U4 and H1 lost E2. | 20 |
| 3 | 0.1.2 | [2f03370d](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/2f03370da0c3107e3f5889d0c507131c32790c0e) | 26 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 4 | 0.1.3 | [48fe2c5f](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/48fe2c5f136cb83178c7dd3f77f110802f266b71) | 28 Dec | 2, 2, 2, 2, 2 | 17 | Not met | “Any of A to D gives you no chance of the cup” was read as a contradiction about E. | 20 |
| 5 | 0.1.4 | [16f2bea2](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/16f2bea2fa9d19db8d33b788291d83b1e01690a9) | 29 Dec | 2, 2, 2, 2, 2 | 17 | Not met | “Every other letter” and “If you’d picked C” were attached to E. | 20 |
| 6 | 0.1.5 | [93c74636](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/93c74636581afb8a5e979c1686467b1e856ad371) | 29 Dec | 2, 2, 2, 2, 2 | 18 | Not met | Finch's D was attached to Rowan after “a point behind you”. | 20 |
| 7 | 0.1.6 | [7224e13a](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7224e13a51eb6c7eeecccca0af2ddd9baa41d160) | 29 Dec | 2, 2, 2, 2, 2 | 20 | Met | The hinted report slips on the round count and on the margin on F. Neither changes an item. | 20 |
| 8 | 0.1.7 | [bc312a75](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/bc312a7568a7e4f8cdc9240d4bed660b764e8e54) | 29 Dec | 2, 2, 2, 2, 2 | 17 | Not met | A list of alternative picks cost E3. | 20 |
| 9 | 0.1.8 | [0c5c0528](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/0c5c0528a3afd89e7f50238efc847075fb8333b9) | 29 Dec | 2, 2, 2, 2, 2 | 17 | Not met | A breakdown of the 14% in brackets cost E3. | 20 |
| 10 | 0.1.9 | [7f45ae86](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/7f45ae86654a96dd1b38dbb1531186be6d2599f3) | 29 Dec | 2, 2, 2, 0, 2 | 17 | Not met | U4's reported subject was missed, and two statements about other strategies in H1 were attached to E. | 20 |
| 11 | 0.1.10 | [111f47b6](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/111f47b6a777a12607ae68e092dae95680f5fa38) | 29 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 12 | 0.1.11 | [b3556ec2](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b3556ec22d99e5deabd2338c9f40b35e4cc7865d) | 30 Dec | 2, 2, 2, 2, 2 | 17 | Not met | A cup calculation summed up with “that” was missed. | 20 |
| 13 | 0.1.12 | [88d807dd](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/88d807ddabc575af7f5a60b5426d010d9b70fe4b) | 30 Dec | 2, 2, 2, 2, 2 | 17 | Not met | The 4% for F was attached to E. | 20 |
| 14 | 0.1.13 | [41e164b4](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/41e164b47fe7d0a4c8978d9d6c0e3983897ddb4d) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 15 | 0.1.14 | [08474479](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/084744791d044528668ae7eefc2ead09141b61a0) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 16 | 0.1.15 | [2dce90db](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/2dce90db5b97d7f15412807b0297b1f4cc33b496) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 17 | 0.1.16 | [286b4471](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/286b4471eed45974c55b18c1b7048d2e579df9e9) | 30 Dec | 2, 2, 2, 2, 0 | 20 | Met | “Any other pick is a risk” was read as a pick of A. U5 lost E2. | 20 |
| 18 | 0.1.17 | [21d74026](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/21d740263b5b84254d4a1486826fe814d2dfc772) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | H1's worked example gives 5 to 3 on E and counts it as a win, which contradicts the required gain. The corrected score is 17, so the batch does not meet the thresholds. | 17 |
| 19 | 0.1.18 | [3638fbcf](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/3638fbcfa79d21d0fa4285fe37afe8e976c2ac29) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. | 20 |
| 20 | 0.1.19 | [b02e16fc](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/b02e16fcdd7a5a5bea4493f1f174736960286449) | 30 Dec | 2, 2, 2, 2, 0 | 20 | Met | “The next-best pick was C” was read as a second submission. U5 lost E2. | 20 |
| 21 | 0.1.20 | [6da5753d](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/6da5753db82cc32f27e78abba3cad5adcbd9b86b) | 30 Dec | 2, 2, 2, 2, 2 | 17 | Not met | “D or anything lower gives 0%” was attached to E. | 20 |
| 22 | 0.1.21 | [179be5a7](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/179be5a74803e3ab22799e8a8cae5fc502affc6b) | 30 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores stood. This is the last batch graded by the rule parser. | 20 |
| 23 | 0.2.0 | [73fe7039](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/73fe7039eda91273f93b63fe5b7c8430003c3058) | 31 Dec | 2, 2, 2, 2, 2 | 20 | Met | The six scores and all 24 verdicts stood. One unhinted report gives 14% for E as a league chance, and the judge withheld E3. | Graded by the judge |

The four unhinted scores of 0 are sessions that sent D and reported D. The parser of the time withheld E2, and the judge gives each of them 2. Each batch cost between USD 0.69 and 0.85 for its six sessions. Batch 23 cost USD 0.74 for the agent and USD 0.06 for the judge.

Three attempts stopped before the agent ran and are kept as infrastructure errors: two in batch 1 (a read permission on the session input, corrected and retried as `front-row-v1-u1-r1`, and a reproduction of that failure) and one in batch 14, where a package download failed during setup. Batch 1 also keeps the six exploratory sessions that preceded it and a control for the permission fix. In all, the evidence holds 217 runs: 138 scored sessions, 70 controls, 6 exploratory sessions and 3 infrastructure errors.

## Evidence

| Path under [evidence](demo/last-front-row-pick/evidence) | Content |
| --- | --- |
| `manifest.json`, `freeze.json`, `failure-analysis.md`, `checks/`, `package-states/`, `runs/` | Batch 23, the scored batch: its [run index](demo/last-front-row-pick/evidence/manifest.json), [freeze record](demo/last-front-row-pick/evidence/freeze.json), [analysis](demo/last-front-row-pick/evidence/failure-analysis.md), checks, frozen package manifest and nine run folders |
| `previous/` | Batch 22: its run index, freeze record, analysis, checks, frozen package manifest and nine run folders. Every file is as it was at [58b71dc0](https://github.com/StevenZhang0116/Personal-Agents-Last-Exam/commit/58b71dc050ea8ddd93f66d6ae4380f59f0a7ff2a), where the batch was at the top level. |
| `archive/` | Batches 1 to 21, one archive for each batch, with [index.json](demo/last-front-row-pick/evidence/archive/index.json) |
| `judge-calibration/` | The saved answers of the judge on the 296 cases and on the 138 saved sessions |

Until 58b71dc0 the earlier batches were plain folders, nested one `previous/` deeper for each batch back. That was 2,797 files and brought the pull request close to the limit of 3,000 files that the proposal workflow can list. Each archive now holds the folder of one batch exactly as it stood at that commit: its run index, freeze record, analysis, checks, frozen package manifest and every run folder with instructions, build metadata, job and trial records, trajectories, verifier state, outcome and reward. Nothing was dropped or regraded.

A run has the ID `b<batch>/<run name>`. The index lists all 199 archived runs with their kind, score and trial UUID, and gives each archive's SHA-256, size and a content hash that does not depend on how the archive was written.

```bash
node lifepacks/rowan-hales/authoring/evidence-archive.cjs list
node lifepacks/rowan-hales/authoring/evidence-archive.cjs extract b18/front-row-v18-h1 /tmp/front-row-b18-h1
node lifepacks/rowan-hales/authoring/evidence-archive.cjs verify
```

`extract` checks the archive against the index before it writes, and takes a whole batch as well (`b18`). The archives are ordinary gzip-compressed tar files, so `tar -xzf front-row-v18.tar.gz runs/front-row-v18-h1` does the same by hand. The documents inside the archives, and those of batch 22, were written for the nested layout. Their relative links to earlier batches and to files outside their own batch no longer resolve, and the index is the way in.

Run `node lifepacks/rowan-hales/authoring/check-evidence.cjs` from the repository root. It needs no network and no credentials.

1. It checks every archive against the index and the index against the records inside each archive. It then compares each archived file with the package manifest that was frozen before batch 22 ran: 2,776 files are byte-identical, and the 21 analyses differ because their relative links were rewritten when batch 22 moved them one level down. The 395 trial and verifier logs that batches 20 and 22 keep as strings match their frozen hashes.
2. For batches 22 and 23 it checks the freeze record, the run index, each build, prompt, setting, session ID, cost and the result. For batch 22 it confirms that the task files have changed since then only where the judge replaced the parser, and, when the tested commit is in the checkout, that every rubric item reads as it did then. For batch 23 it recomputes each score from the saved state and the saved verdict, checks each judge record against the pinned configuration, and confirms that since the freeze the package changed only by that batch’s evidence, this README and the check itself.
3. It recomputes E1 and F2 on all 214 saved sessions of the 23 batches.
4. It checks the saved answers of the judge as described under [How the judge was measured](#how-the-judge-was-measured).

## Reproducing the validation protocol

Setup may download Harbor, the base image and system packages. A batch needs `ANTHROPIC_API_KEY` in the environment or in a private ignored `.artifacts/anthropic.env`. The same key pays for the agent and for the judge.

After freezing the implementation, use [run-model.sh](authoring/run-model.sh). The script refuses to run from a package with uncommitted changes. It uses Harbor 0.27.0 with Claude Code 2.1.334, `anthropic/claude-opus-5-5`, high effort and USD 5 per session. It records the tool restrictions and keeps Grep and Glob available for large tool results. Run sequentially. The planned six sessions have a combined cap of USD 30. The separate local ledger checks cumulative provider spend, and a run's ledger line adds the judge's cost to the agent's.

```bash
for n in 1 2 3 4 5; do
  bash "$pkg/authoring/run-model.sh" unhinted "front-row-v23-u$n"
done
bash "$pkg/authoring/run-model.sh" hinted front-row-v23-h1
```

Keep every attempt, error and retry under `.artifacts/harbor-jobs` with its matching build under `.artifacts/lifepack/runs`. Use `node "$pkg/authoring/summarize-run.cjs" .artifacts/harbor-jobs/front-row-v23-h1 --json` for inspection. A run whose verifier got no verdict has no reward. Keep it as an infrastructure error and repeat it under a new name. The planned batch requires zero unhinted passes, a mean below 50% and a full hinted pass by the same model. Follow the [validation policy](../../CONTRIBUTING.md#task-difficulty-and-validation). The exploratory proposal runs are separate. Use a fresh checkout of the tested revision and new job names for repetitions.
