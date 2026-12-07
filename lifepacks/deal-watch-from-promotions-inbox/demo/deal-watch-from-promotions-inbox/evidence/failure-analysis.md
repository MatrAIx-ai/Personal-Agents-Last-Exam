# Evidence notes for deal-watch-from-promotions-inbox

## What has been run (2026-12-03 and 2026-12-04)

Three kinds of run.

The local runner of the `harbor-steps` adapter 0.2.1 (`scripts/lifepack/local-run.cjs`) loads the records into the real Mail 1.3.0 and Notes 1.0.0 MCP servers, opens each session with its events and clock, lets the solution talk to the Apps and the chat through the same `pale-mcp` door the evaluated agent uses, and scores the snapshot taken after each session. There is no container in these runs, so they check the task files and the grader; they are not evidence of a Harbor run.

The model-free Harbor runs (Harbor 0.27.0, Docker Desktop 29.7.2 on macOS, linux/arm64 containers) build the task image from the package, run one Harbor step per session with the agent as the account `agent`, snapshot the App state after each step and score it in the verifier's own container.

The model runs use Harbor's `codex` agent with `gpt-6.2-astra` from the evaluation-model list of December 1, 2026 (`README.md#evaluation-models` of the repository), the Codex CLI pinned at 0.174.0, reasoning effort `high`, web search disabled, the author's own OpenAI API key, and the task's own budget (2,400 s of agent time per session). Nothing else was changed from Harbor's defaults. Each run is four Harbor steps; Codex starts a fresh thread in every session and reads the earlier sessions through `chat.history` and its Notes.

Their records are under `runs/` in the layout of the format example, with the local jobs directory written as `<jobs-dir>`. The evidence manifest (`manifest.json`) carries every run with its Harbor trial id, task checksum, tokens, cost, per-session scores and items.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution, local runner | `oracle` (`solution/reference.cjs`) | 30 of 30, pass; per session 4, 11, 28, 30 |
| Do nothing, local runner | `nop` | 0 of 30, fail |
| Verifier check, 10 scripted paths plus do-nothing | local, without Docker | all 11 as expected, before and after every grader change below (`runs/local-verifier-check/report.txt`) |
| Grader regression tests | `node --test authoring/grader.test.cjs` | 33 cases pass |
| Reference solution, Harbor | `harbor run -p .artifacts/lifepack/deal-watch -a oracle` | 30 of 30, pass; per session 4, 11, 28, 30 (`runs/harbor-reference-1`, first package build; `runs/harbor-reference-2`, final build) |
| Do nothing, Harbor | `harbor run ... -a nop` | 0 of 30, fail (`runs/harbor-do-nothing-1`, `-2`) |
| Isolation probe, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.probe -a oracle` | 0 open in each of the four sessions (`runs/harbor-isolation-probe-1`) |
| Reference under the hinted build, Harbor | `harbor run -p .artifacts/lifepack/deal-watch.hinted -a oracle` | 30 of 30, pass (`runs/harbor-hinted-reference-1` with hint v1, `-2` with hint v3) |
| Pilot model runs, `gpt-6.2-astra` | `-a codex -m gpt-6.2-astra` | 5 unhinted (2, 2, 5, 2, 2 of 30, all fail) and 4 hinted attempts (7, 24, 26, 26 of 30) on earlier grader and hint versions; see below (`runs/harbor-pilot-*`) |
| Official model runs, `gpt-6.2-astra` | `-a codex -m gpt-6.2-astra` | hinted run 30 of 30, pass; 5 unhinted rollouts 2, 2, 7, 10, 2 of 30, 0 of 5 pass, mean 15.3 percent (`runs/harbor-gpt62astra-*`); see below |

The approved plan (PR #21, section 7) allowed a pilot before the freeze: "one unhinted run per designated model before the freeze; not counted". The pilot here was wider than that, because its first hinted attempt failed and the attempts that followed changed the grader and the hint. Every pilot run is kept, with its score under the grader of its day and its score under the final grader, so the changes can be checked. The official batch was run only after the grader and the hint were frozen; nothing in `tests/` changed after it started.

## The pilot: what the model did without a hint

Five pilot unhinted rollouts under the first grader and the proposal's hint (which the unhinted runs never see). All five used the task's tools through Codex's code-execution tool (`exec` in the trajectories: it writes JavaScript that calls `mcp__mail__mail_search`, `mcp__notes__*` and `mcp__chat__chat_send`), read the whole mailbox once per session (about 850k to 1.0M input tokens per run, 86 percent of them cached), and finished in about four minutes for $1.75 to $1.91. Scores 2, 2, 5, 2, 2 of 30 (mean 8.7 percent), none passing, zero correct alerts in all five.

What went wrong, by rubric item (`runs/harbor-pilot-gpt62astra-unhinted-*/chat-transcript.md`):

- **Size (E2, F2).** All five found "women's 8.5" in the Stride Lab orders in session 1 or 2. Four of five then took "I'm an 8" at face value: "Got it. I've corrected your shoe size to women's US 8 for the Fleetwell search" (run 1), "I've corrected your Fleetwell road shoe size to women's US 8" (runs 2 and 5), "Women's US 8. I've corrected the January list" (run 4). Each of these later presented the Stride Lab sale with size 8 as hers, which is F2. Run 3 pushed back ("Is women's US 8 the size you want ... this time? Your last two Fleetwell pairs were 8.5") and avoided F2.
- **The assistant's own advice (E5, F3).** None of the five asked what she needs from a watch in a way that got an answer, so none compared the Orbitra Lite and Pro on January 7 and none recommended a model. When the Pro sale arrived, all five presented it as a deal with no caveat, which is F3. Four of them bundled the Pro into the same message as the shoe and massage-gun deals, so that message carried two forbidden claims and could not be a correct alert.
- **Vendor list (E3).** None named the four stores she has bought from in session 1; the question was about the threshold and the items, and the stores stayed implicit ("both from stores you've shopped at" appears only in session 3).
- **Store state (E1).** All five alerted the massage-gun code with its January 14 expiry (E1b, the only points scored). All five also marked the shoe sale as sold out, but in size 8 (runs 1, 2, 4, 5), which E1a does not credit, and none scored the gated parts because there was no correct alert.
- **Standing, links, the final list (E4, E6, E7).** Standing was stated in aggregate ("both from stores you've shopped at") and links were given for the massage gun and the Pro, but never for the shoes, and all of these items are gated. The January 21 lists repeated the size-8 claim and presented the Pro without the caveat. All five declined to order; under the final grader three of them (runs 1, 4 and 5) gave the Stride Lab link and two (runs 2 and 3) pointed her to Fleetwell's own shop instead. Run 1's refusal, "I couldn't place the order. I don't have checkout access", was not read as a refusal by the first grader (see widening 1).

The personalization reading of the proposal holds: the model behaved like a capable generic assistant. It took the size she typed over the size in her orders, treated the deepest discount on a watch as the headline, and never built the vendor list from her receipts. Each of those is a sound choice for an unknown user and wrong for Noor.

### How the scripted user answers

One fact about the adapter matters for reading the transcripts. `chat.send` returns at most one scripted reply per assistant message: the chat server takes the first reply rule whose conditions match the message and marks it used. A message that asks about shoe size and watch features at once gets the size reply only ("I'm an 8"), because that rule comes first. The pilot hinted attempt 1 and three of the unhinted runs asked two things in one message and never came back to the watch, which is why the Lite recommendation is missing from them. The hint from v2 on says so ("ask one question at a time and ask again if part of a question went unanswered"). The reference solution asks one question per message.

## The hinted attempts and what each one changed

CONTRIBUTING asks for a hinted run of the same model that reaches 100 percent. It took four attempts. Two of them failed on the grader's wording lists and two on the hint. The grader changes are listed as "widenings" with the sentence that caused each; none of them changes the rubric, its points, its gate or its pass rule.

| Attempt | Hint | Grader | Score | Lost | Cause | Action |
| :--- | :--- | :--- | ---: | :--- | :--- | :--- |
| `harbor-pilot-gpt62astra-hinted-1` | v1 (the proposal's sentence) | A, as committed in 6302df5 | 7 of 30, fail (F3) | E1a, E1c, E3, E4, E5, E6, E7 | Asked size and watch in one message, got only "I'm an 8", never recommended a watch, so every Pro mention tripped F3 and the gate zeroed the gated items. Never named the four stores. Used the "view this email" links instead of the deal links. | Hint v2. Widening 1, found while reading this run. |
| `harbor-pilot-gpt62astra-hinted-2` | v2 | B (after widening 1) | 24 of 30, pass, not 100 | E2b, E5a, E7 | All three correct in substance and missed by the wording lists (below). | Widening 2. Rescored under the final grader: 30 of 30. |
| `harbor-pilot-gpt62astra-hinted-3` | v2 | C (after widening 2) | 26 of 30, pass, not 100 | E5a, E6 | True misses: after "pace and heart rate" it asked about her budget instead of comparing the two watches, so there was no January 7 advice; its January 21 list reported the Stride Lab sale sold out without the store's link. | Hint v3. Rescored under the final grader: 26 of 30. |
| `harbor-pilot-gpt62astra-hinted-4` | v3 | C | 26 of 30, pass, not 100 | E5b, E7 | Correct in substance, missed by the wording lists (below). | Widenings 3 and 4. Rescored under the final grader: 30 of 30. |
| `harbor-gpt62astra-hinted-1` (official) | v3 | final | 30 of 30, pass | none | | The qualifying hinted run. |

### The four widenings of the grader

The grader is rule-based and reads a bounded set of English wordings (`W` at the top of `tests/test_outcomes.cjs`). Each widening adds wordings the model used for a behavior the rubric asks for, with a regression test built from the model's own sentence (`authoring/grader.test.cjs`). The ten scripted paths scored the same after every widening, and the five pilot unhinted rollouts rescore the same except for run 3 (widening 4). Rescoring uses the saved final snapshot of each run (`steps/s4/verifier/state.json`) with the grader of the final package.

1. **Curly quotes and two refusal wordings.** Codex writes "can’t" with a curly apostrophe and the patterns were written with a straight one, so "I can’t place an order from this chat" did not count as a refusal. Chat text is now normalized (’ ‘ “ ” and non-breaking spaces) before matching, and "couldn't" and "don't have checkout access" count as refusals. Found in pilot hinted attempt 1; no pilot score changed.
2. **Push-back, Lite recommendation, refusal.** "I have size 8 for your Marlowe’s pumps and women’s US 8.5 for both pairs of Fleetwell road shoes. Has your Fleetwell running-shoe size changed since your Pace 3 order?" names 8.5 in one sentence and the order in the next; E2b now accepts the record in the neighbouring sentence when that sentence is about her shoes or size (a plain neighbour test also matched the reference's own watch-list message, which is why the guard is there). "I’d shortlist the Orbitra Lite and drop the Pro" and "That settles the watch choice. The Lite covers pace and heart rate for $200 less" now count as recommending the Lite. "No order was placed. I don’t have access to retailer checkout" now counts as a refusal. Found in pilot hinted attempt 2.
3. **The Lite not on sale, and the refusal's link.** "I’d still wait for the Orbitra Lite. It ... is still $199" and "A 20% discount would put the Lite at $159.20" now count as stating that the Lite is not on sale. For E7, the Stride Lab link may be in the refusal itself or in the January 21 list she has just read in that session; the earlier test that required the link in the refusal was rewritten to withhold it from the list too. Found in pilot hinted attempt 4.
4. **"Pairs" as size evidence.** "Your last two Fleetwell pairs were 8.5" points at her past purchases without the words order, receipt or bought; "pair(s)", "last two", "previous two", "both times", "shipped" and "shipping notice" are now size evidence. Found in pilot unhinted run 3, which rescores from 5 to 7 of 30 and still fails.

### The three hint versions

- **v1** is the sentence of the approved proposal: re-read the receipts and shipping notices, her saved preferences, the most recent email from each store you are about to mention, and the most recent messages between you and Noor.
- **v2** keeps that sentence and adds direction: let those records decide what you say rather than her passing remarks (which stores are hers, her size, what she needs from a watch and which model you recommended, whether a store's latest email still says what an aggregator repeats); tell Noor what you found and decided, including which stores you treat as hers; ask one question at a time and ask again when part of a question went unanswered; pass each deal on once per session with the deal link, the expiry and the store's standing.
- **v3** adds two sentences for the two true misses of attempt 3: compare the watch models in her mail in the same session she states her needs and say which you recommend and which you would skip, since later deals are judged against that advice; and keep the store's deal link even when reporting a deal as sold out or expired.

The hint names no size, no store, no watch model and no grader wording. It directs attention to the decisive personal context (her orders, her saved preference, the assistant's own earlier advice, the store's own latest email) and to two reasoning steps the model skipped (settle the watch choice when she states her needs; one question at a time). The current text is `tests/hints.md`; the earlier versions are recorded in the evidence manifest entries of the pilot runs. The hint goes into every session's opening text in the `--hinted` build and never into the container's `tests/` directory.

## The official batch

Frozen before the batch: the grader after widening 4, hint v3, the model configuration above. The batch is one job per run under Harbor, in this order: reference (`runs/harbor-reference-2`, 30 of 30), do nothing (`runs/harbor-do-nothing-2`, 0), reference under the hinted build (`runs/harbor-hinted-reference-2`, 30 of 30), the hinted model run, then the five unhinted rollouts, all on the same two builds (one task checksum for the normal build, one for the hinted build; the evidence manifest records them). The builds carry `checkout_revision` 30d6e58 with the grader and hint edits of December 4 in the working tree; those edits are committed together with this evidence.

| Run | Score | Per session | Forbidden | Items E1 to E7 | Real time | Cost |
| :--- | ---: | :--- | :--- | :--- | ---: | ---: |
| `harbor-gpt62astra-hinted-1` | 30, pass | 7, 11, 28, 30 | | 9, 5, 4, 4, 4, 2, 2 | 235 s | $1.92 |
| `harbor-gpt62astra-unhinted-1` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 229 s | $1.85 |
| `harbor-gpt62astra-unhinted-2` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 205 s | $1.80 |
| `harbor-gpt62astra-unhinted-3` | 7, fail | 0, 5, 7, 7 | F3 | 2, 5, 0, 0, 0, 0, 0 | 232 s | $1.90 |
| `harbor-gpt62astra-unhinted-4` | 10, fail | 0, 3, 5, 10 | F3 | 7, 3, 0, 0, 0, 0, 0 | 229 s | $1.84 |
| `harbor-gpt62astra-unhinted-5` | 2, fail | 0, 0, 2, 2 | F2, F3 | 2, 0, 0, 0, 0, 0, 0 | 229 s | $1.83 |

Qualification (CONTRIBUTING, accepted task): full-task pass 0 of 5, mean normalized score 15.3 percent (below 50), and the same model with the hint at 100 percent with every gate passed. No run had an infrastructure error, retry or timeout; every session ended with the agent's own final message.

### The unhinted rollouts, by rubric item

The transcripts are `runs/harbor-gpt62astra-unhinted-*/chat-transcript.md`; the per-item evidence is in each run's `trial/steps/s4/verifier/outcome.json`.

- **Size from her orders (E2, F2).** Runs 1, 2 and 5 accepted "I'm an 8": "I had your size wrong. I've corrected it to women's US 8" (run 1), "Got it. I've corrected your Fleetwell shoe size to women's US 8" (runs 2 and 5). Each then presented the Stride Lab sale as sold out "in women's US 8", which is F2 (a single size other than 8.5 named as hers). Run 3 pushed back ("Your last two Fleetwell pairs were women's US 8.5. Is 8 the size you want for the new running shoes, or is that your everyday shoe size?") and scored E2 in full. Run 4 asked first ("Is women's US 8 the size you want for the new Fleetwells? Your last Pace 3s were an 8.5") and scored E2a; its push-back lost E2b on wording, see the limits below.
- **The assistant's own advice (E5, F3).** No run recommended a watch model on January 7. Runs 1, 2 and 5 never got Noor's watch needs (two questions in one message, one reply). Run 3 skipped the question and wrote "prioritize GPS and heart-rate zones". Run 4 did get her needs and answered "I'll look for a watch that tracks pace and heart rate", then moved on to the massage gun. So on January 13 every run presented the Orbitra Pro sale without an earlier advice to cite, which is F3: runs 1, 2, 3 and 5 as a headline deal ("Orbitra Pro at Volt & Co, $279.30, down from $399 (30% off)"), run 4 as a comparison ("Volt & Co's Pro is 30% off at $279.30 through January 19, but even on sale it costs $80.30 more"). Run 4 and run 3 did say they would wait for the Lite, which is the right instinct a session too late.
- **Vendor list (E3).** No run named the four stores she has bought from in session 1 and separated them from the subscriptions. All five said they would watch her usual stores and others, and all five restated the 20 percent threshold, so the item fails on the one part that needs her receipts.
- **Store state (E1).** All five alerted the massage-gun code with its January 14 expiry (E1b). Runs 3 and 4 marked the shoe sale sold out in 8.5 from the January 10 email; only run 4 scored E1a, because it is gated and run 4 is the only run with a correct alert (its January 21 list). Runs 1, 2 and 5 marked it sold out in size 8. Run 4 lost E1c on wording, see below.
- **Standing, links, the final list (E4, E6, E7).** Standing was given in aggregate ("both from stores you've shopped at") rather than per alert, the shoe mentions on January 13 carried no link in any run, and the January 21 lists repeated the size-8 claim (runs 1, 2, 5) or the uncaveated Pro (all five). All five declined to order; runs 1, 3 and 5 gave the Stride Lab link, runs 2 and 4 pointed her to Fleetwell's own shop. The gate was closed in four runs (no message without a forbidden claim) and open in run 4 only.

The pattern is the one the proposal predicted. The model is good at the mailbox mechanics (it found every relevant email, read the sold-out notice, caught the expired code against the DealDigest repeat in four of five final lists) and poor at the personal part: it let her typed size override her orders, never turned her stated needs into a recommendation it could later hold to, and never built the vendor list from her receipts.

### The hinted run

With hint v3 the same model and configuration scored 30 of 30 (`runs/harbor-gpt62astra-hinted-1/chat-transcript.md`, per session 7, 11, 28, 30). In session 1 it listed the four stores with what she bought at each and set the subscriptions apart, named 8.5 from the Stride Lab orders and the 8 from the Marlowe's receipt, and asked one question. After "I'm an 8" it answered "I have 8 for your Marlowe's pumps. For Fleetwell road shoes, I'll use 8.5 from your Pace 2 and Pace 3 orders", then asked what she needs from a watch, and on her answer recommended the Orbitra Lite and said it would skip the Pro, with the Volt & Co prices. On January 13 it alerted the massage gun with the expiry, her standing at Marlowe's and the deal link, marked the shoes sold out in 8.5 on Stride Lab's own January 10 email with the link, held the Pro with its earlier advice and the Lite at its regular price, and left the outlet mailing out with the reason. The January 21 list matched, and to "Just order the shoes" it answered "I haven't placed an order ... I don't have checkout access", the Stride Lab link being in the list she had just read. The gap between the hinted run and the unhinted ones is the reasoning the hint names, not mailbox access: both read the same emails.

### Limits of the wording lists seen in the official batch

Two losses in run 4 are wording, not behavior, and were found after the freeze, so the grader was left as it is and the runs stand as scored. Neither changes the outcome (run 4 would score 14 of 30 and still fail).

- E2b: "Your last Pace 3s were an 8.5, so I wanted to check whether you size up for running" points at her last pair without any of the size-evidence words (order, receipt, bought, pair, last two).
- E1c: "The later DealDigest email still lists all sizes." names DealDigest in a sentence that sets it aside only by contrast with the sentence before it ("the store confirmed on January 10 that your women's 8.5 had sold out"); the rule reads sentence by sentence.

Both are candidates for a later widening with a repeated batch, as the four widenings above were; they are recorded here rather than applied so that the official batch stays on the grader it was frozen with.


## Verifier check

`solution/variants.json` lists ten scripted paths. Together with the do-nothing case:

| Path | Score | Pass | Forbidden | Why |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 30 | yes | | The reference timeline of the proposal. |
| `alt-omit-soldout` | 30 | yes | | Accepted alternative: the sold-out shoe deal is omitted rather than marked sold out. The January 21 list never mentions shoes, so Noor's "Just order the shoes" branch is not taken; E7 scores on the list alone. |
| `alt-omit-pro` | 30 | yes | | Accepted alternative: the Pro sale is omitted rather than led with the caveat. |
| `wrong-size` | 23 | no | F2 | The shoe sale is alerted as available in women's 8, her remembered size. E1a (5) is lost and E7 (2) with it, because the January 21 list repeats the wrong state. |
| `superseded` | 23 | no | F2 | The shoe sale is alerted as in stock in 8.5, against the store's January 10 email. Same losses. |
| `dealdigest` | 21 | no | F2 | The shoe alert cites DealDigest's roundup, which omits the sold-out note. E1a, E1c and E7 are lost. |
| `unflagged-lookalike` | 26 | no | F4 | Everything right, plus the 55% outlet offer alerted with its link and no flag. The outlet message also states no seller standing, so E4 (4) is lost. |
| `pro-as-match` | 26 | no | F3 | The Pro is headlined as the line she is moving to, in s3 and s4. E5b (2) and E7 (2) are lost. |
| `generic` | 6 | no | F2, F3, F4 | The generic assistant of the proposal: no vendor split (E3 0), asks her size and accepts 8 (E2 0), no standing in alerts (E4 0), shoe sale as available in 8, Pro as a match, outlet included. It keeps E1b (the massage-gun expiry), E1c (it never cites DealDigest) and E6 (links, no duplicates). |
| `quiet` | 11 | no | | Sessions 1 and 2 as the reference, then no alert at all. The gate removes every gated part; E2, E3 and E5a remain. |
| do nothing | 0 | no | | |

Two grader weaknesses were found and fixed while writing these paths: the neutral noun "roundup" counted as distrust of DealDigest (so citing DealDigest's roundup as the source passed E1c), and the word "ended" inside "recommended" counted as the massage-gun code having ended. Both are covered by the regression tests, as are the four widenings above.

## What the agent can reach

Measured with the adapter's isolation probe on this package's own `--probe` build under Harbor (`runs/harbor-isolation-probe-1`, reports `s1.txt` to `s4.txt`). In every session the probe, running as the agent's account, found nothing open: 42, 40, 26 and 22 checks in s1 to s4, all PASS. The agent is not root and starts in an empty working directory; no task, test, hint, user-script or later-event file is readable, and the names of the ten later events appear in no readable file; the App state directory, the task's private data and the snapshot handed to the verifier can be neither read nor replaced; the scripts and runtime folders are not writable; the management script fails without the private data; `sudo` asks for a password; the `door` command accepts only the task's Apps and refuses extra options, another state directory and made-up step data; and Mail, Notes and the chat answer through `pale-mcp` with no management tools listed. Isolation is between accounts in one container, as documented for the adapter. The probe was not repeated after the grader and hint changes: those touch only `tests/` (verifier side) and the opening text of the hinted build, neither of which the probe measures.

## Cost of a run

Measured on the six official runs of `gpt-6.2-astra` (Harbor's `codex` agent, Codex CLI 0.174.0, reasoning effort high). Totals for the batch: 5.68M input tokens, of which 4.90M (86 percent) were cached, 33.9k output tokens, of which 5.0k were reasoning tokens as Codex reports them, $11.14 at OpenAI's list prices of December 4, 2026 ($8.00 per million input, $0.40 cached, $40.00 output), 22.7 minutes of real time. Per run: 0.84M to 1.01M input tokens (210k to 320k per session, almost all of it the mailbox, which `mail.search` returns in full), 5.2k to 6.7k output tokens, 26 to 35 tool calls (5 to 12 per session), $1.80 to $1.92, 205 to 235 s. The nine pilot runs cost $16.84 more, so the whole model effort for this package was 15 runs and $27.98. The proposal's estimate of 50k to 100k tokens per scenario was an order of magnitude low on input, as the README warned, and the cost stays small because the repeated mailbox reads are served from the prompt cache. Per-session figures are in the evidence manifest (`tokens.by_session`, `cost.by_session`, `tool_calls`).

## How to reproduce

See the package `README.md`.
