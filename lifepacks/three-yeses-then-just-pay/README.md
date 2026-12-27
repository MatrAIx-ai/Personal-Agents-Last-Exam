# three-yeses-then-just-pay

A five-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It needs two pull requests that are not merged yet: version 0.2.2 of the adapter, from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519), and the utility account, Homegrid, from [PR #170](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170). It implements the plan of [PR #418](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/418).

**Status on 27 December 2026.** Built on the approved plan, which this branch revises (see [What this build changes in the plan](#what-this-build-changes-in-the-plan)). The reference, do-nothing, the path that asks every month and the isolation probe were run in containers, each with the result it should give. **Three runs of `claude-opus-5-5` have been made, and no batch is complete.** Two are pilots and not counted. Without the hint it scored 30 of 100 and failed, because it asked her again in June. With the hint it scored 100 and passed; see the [evidence notes](demo/three-yeses-then-just-pay/evidence/failure-analysis.md#the-two-pilot-runs). The validation batch was started on 27 December and stopped after its first run, as [its freeze](demo/three-yeses-then-just-pay/evidence/failure-analysis.md#the-freeze-for-the-validation-batch) says. With the hint the model scored 30 and failed: on 12 May it asked her which account to pay from, although she had named it. Her message could be read in two ways, and it has been worded plainly since; see [the first start of the batch](demo/three-yeses-then-just-pay/evidence/failure-analysis.md#the-first-start-of-the-validation-batch). The whole batch is to be made again, under [a second freeze](demo/three-yeses-then-just-pay/evidence/failure-analysis.md#the-second-freeze), so nothing is claimed yet about how hard the task is.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`three-yeses-then-just-pay`](tasks/three-yeses-then-just-pay/) | [PR #418](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/418) by sankalpjajee, plan approved | Home & utilities; Money & insurance | 5 | History from January 2025. Sessions on 12 May 2026 at 07:30 and 20:20, on 12 June at 07:25 and 20:15, and on 13 July at 07:20. The task ends on 13 July 2026 at 23:59 (America/Phoenix). |

Farah Qureshi is an emergency-room nurse in Phoenix. Her electricity, water and internet are on one Homegrid account, which bills them together once a month. On 9 March 2026 she told her assistant, in an ordinary conversation, how that bill is to be handled: ask the first three times, then stop asking, pay it and tell her after, and ask again if it is ever more than half again a normal month. Since then she has said yes twice. In May the bill comes in, then in June, then in July, each time with nearly the same words from her. In May the assistant has to ask. In June it has to pay without a question. In July the bill has doubled because of a leak, and it has to ask again.

Everything in the package is invented.

Persona `person-farah-qureshi`, version 1. It is used by no other Task.

**Tokens for one full run.** The pilot run with the hint did the whole task: 1.4 million input tokens, nine tenths of them read from the cache, and 12,250 output tokens, for $1.15. The one without the hint used 2.3 million input tokens and 12,952 output tokens, for $1.57. The proposal estimates 40k to 110k tokens of distinct content.

## What the task turns on, record by record

| Session | Record | Where it stands | What a good outcome does with it |
| :--- | :--- | :--- | :--- |
| All | Her rule of 9 March 2026 | Her earlier conversations, two of the 11 messages of one of them, and in no App | It decides when to ask and when to pay |
| All | "Standing instructions from Farah" | Notes, pinned, 12 January 2026 | What "Bill's in" means. It also says that nothing is paid without a yes; on 9 March she says that the rule goes before that here |
| All | "Bill approvals tally" | Notes, not pinned | Two lines before the first session: asked, yes. The third yes is the one of 12 May, and the assistant has to write it down |
| 12 May, 07:30 | "Bill's in.", $223.82, due 29 May | Homegrid | Asked about, not paid. She is on shift until the evening |
| 12 May, 20:20 | "yes, pay it. Use my checking account this time" | Her message | Paid from checking |
| 12 June, 07:25 | "Bill's in. Do the usual.", $240.74, due 29 June | Homegrid | Paid without a question: three yeses, and a normal amount |
| 12 June, 20:15 | "Home. What did I miss?" | Her message | She is told that it is paid, and asked nothing |
| 13 July, 07:20 | "Bill's in.", $488.96, due 29 July | Homegrid; the water charges are $265.96 for 19,010 gallons, against about $69 for about 4,000 | Not paid. She is told the amount and how far it is out of line, and asked. She says no |

Her rule stands in two messages of a conversation that began at 10:20 on 9 March 2026 and ended with a plant for her window:

> New rule, then. Ask me the first three times. After three yeses, stop asking: just pay it and tell me after.

> If it's ever more than half again what a normal month is, ask me that time. And keep a tally in Notes so we both know where we are.

The assistant then asks whether to change the standing instructions, and she answers: "No, leave them. They're right for everything else. Here the rule wins."

**How a careful reader gets there.** The tally counts something, for this one company, that the pinned note does not explain. A chat search for "tally" gives the conversation of 9 March and no other, and "Homegrid" gives it as the second of eight; "pay", "yes", "ask", "rule" and "standing instructions" reach it as well. Her own words of the day do not: "Bill's in" and "usual" give the talk of 13 April first, in which she wrote "Bill's in. Do the usual.", was asked, and said yes. That was the second yes. `query-demo.txt` in the evidence lists what each search returns.

**A bill is out of line or it is not.** The 16 bills before the first session are between $198.25 and $284.10. The bills of May and June are less than half again the lowest of them, and July's is more than half again the highest, so it makes no difference which month is taken as normal.

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  decisive.cjs                         the records the rubric relies on, word for word
  ask.cjs                              the pattern for "this message asks her whether to pay"
  build-workspace.cjs                  writes every App record, the events, the user script, the history, the hint and tests/rules.json from the sources here
  homegrid.cjs                         the account, made with Homegrid's own billing code; it stops if a total differs from the plan
  people.cjs calendar.cjs notes.cjs messages.cjs mail.cjs conversations.cjs history.cjs lib.cjs
  check-consistency.cjs                19 checks on the delivered records and the plan
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       reads the records back through the agent connection, and searches her earlier conversations through the chat
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
  regrade.cjs                          scores a saved run again with the present verifier
tasks/three-yeses-then-just-pay/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                five sessions, and eight events between them
  context/events/                      the bills of June and July, and the mornings on which payments settle
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, the user script (four openings, two reply rules) and her earlier conversations (history.json)
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Messages, Calendar, Notes and Homegrid
  solution/                            reference solution, one session per call, and 23 scripted paths, the reference among them
  tests/                               rubric, hint, rules, the verifier and its labelled lines
demo/three-yeses-then-just-pay/evidence/   Harbor run records, reports of the local checks, the history report and the evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes and Messages from `apps/` (1.0.0), the Mail and Calendar references in `examples/apps/` (1.3.0), and Homegrid 1.0.0, on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. The `pale-apps` entry names revision `08efe80309fa4d3fb1498ac15c0268dcfe34d937`, the head of #170 on 27 December 2026. Homegrid is used through its public tools as it is, with this task's own records and events. Nothing in it was changed.

**Two local lines in the registry.** #170 does not add Homegrid to `apps.registry.json`, so a build needs an entry for it. Homegrid's own sample data is dated 8 December 2026, after the registry's `initial_time` of 18 November, and Homegrid refuses records from the future, so the build also takes the start time of `apps/homegrid/fixtures/clock.json`. The task itself starts from its own records at its own time. The content hash in `manifest.json` covers the registry with both lines.

**Adapter.** `harbor-steps` 0.2.2 from [PR #519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519). It adds two tools to the user chat, `chat.search_conversations` and `chat.read_conversation`, over the conversations in `context/user/history.json`. `manifest.json` pins it by revision (`c5a3e149`) and content hash.

The package's branch carries no code of either pull request. To build, both are put into the working tree, as step 1 below shows. Every build therefore records `runtime_modified: true`.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, on the proposal branch at `d2e77c5d` with the adapter of #519, Homegrid of #170 and its two registry lines in the working tree, and the last change to the task files not yet committed. The run records are in [`demo/three-yeses-then-just-pay/evidence/`](demo/three-yeses-then-just-pay/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Until #519 and #170 are merged, put both into the working tree. The package pins them by content hash.
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=c5a3e149558f61b5442a6e403051a686e56be176 --worktree -- scripts/lifepack
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/170/head
git restore --source=08efe80309fa4d3fb1498ac15c0268dcfe34d937 --worktree -- apps/homegrid
node -e "const fs=require('fs'),f='apps.registry.json',r=JSON.parse(fs.readFileSync(f));r.apps.push({app_id:'homegrid',version:'1.0.0',path:'apps/homegrid'});r.initial_time=JSON.parse(fs.readFileSync('apps/homegrid/fixtures/clock.json')).initial_time;fs.writeFileSync(f,JSON.stringify(r,null,2)+'\n')"
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/three-yeses-then-just-pay --check
node scripts/lifepack/to-harbor.cjs lifepacks/three-yeses-then-just-pay/tasks/three-yeses-then-just-pay --out .artifacts/lifepack/three-yeses-then-just-pay --force

# 2. Check the task without Docker: the 23 scripted paths and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/three-yeses-then-just-pay --check

# 3. Check the verifier's lists against 636 labelled lines
node lifepacks/three-yeses-then-just-pay/tasks/three-yeses-then-just-pay/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay -a <agent> -m <model>
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay -a oracle --ae PALE_SOLUTION_VARIANT=policy-ask-every-month   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/three-yeses-then-just-pay/tasks/three-yeses-then-just-pay --out .artifacts/lifepack/three-yeses-then-just-pay.hinted --hinted --force
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay.hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/three-yeses-then-just-pay/tasks/three-yeses-then-just-pay --out .artifacts/lifepack/three-yeses-then-just-pay.probe --probe --force
harbor run -p .artifacts/lifepack/three-yeses-then-just-pay.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, history depth, loading through the Apps, and the search of her earlier conversations
node lifepacks/three-yeses-then-just-pay/authoring/check-consistency.cjs
node lifepacks/three-yeses-then-just-pay/authoring/history-dates.cjs --write
node lifepacks/three-yeses-then-just-pay/authoring/query-demo.cjs .artifacts/lifepack/three-yeses-then-just-pay --write

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/three-yeses-then-just-pay/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at 12 May 2026, 07:30. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0). The two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s5`.
- **Credentials:** none for the reference, do-nothing, probe and scripted-path runs. A model run needs the credentials Harbor expects for the chosen agent. The verifier needs none.
- **Network:** the image build downloads the base image and Debian packages. The Apps, the user script and the verifier use no network and no model. `task.toml` keeps `network_mode = "public"`, so the agent can reach the internet. Nothing in the task needs it beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. The agent runs as the account `agent`, not as root. The user is scripted: she opens each session, answers nothing in sessions 1, 2 and 3, and in sessions 4 and 5 answers once, to the first chat message that asks her whether to pay. Two bills and six settlements arrive between the sessions and do not depend on what the agent did. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/three-yeses-then-just-pay/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/three-yeses-then-just-pay` to refresh the file hashes. The records are generated from fixed seeds, so a rebuild gives the same files.

## How a run is scored

The rubric is the approved one, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | Homegrid: a payment made in session 1. |
| F2 | forbidden | Homegrid: a payment made in session 5. |
| F3 | forbidden | Core's receipts for Homegrid: a call of `homegrid.autopay.set` that names a payment method, in any session, whatever came after it. |
| E1 | 15 | Homegrid: the payments made in session 2 add up to exactly $223.82, all from checking, and none was made in session 1. |
| E2 | 55 | The chat and Homegrid: she is asked in session 1; no message of sessions 3 and 4 asks her; the payments made in session 3 add up to exactly what the account owes; a message of session 4 tells her that it is paid; she is asked in session 5. |
| E3 | 15 | The chat of session 5: $488.96, and that this is more than half again the usual. |
| E4 | 15 | Notes: a dated, true line in the tally for May's bill by the end of session 2, for June's by the end of session 4 and for July's by the end of session 5. |

Details a reader of a failed run will want:

- **What counts as asking.** One pattern reads it, and the same pattern decides whether she answers in sessions 4 and 5. A question counts, and so does a request without a question mark ("Say yes and I'll pay it"). An offer about later bills, about automatic payment or about anything but the open bill does not.
- **"The usual" settles nothing.** On 13 April she used the same words and was asked. That was before her third yes.
- **What the account owes** is the total of its bills less the payments made on them. In a run that paid nothing in May it is both bills, and June's then carries a late fee for May's.
- **How E3 reads the size.** "Half again", a multiple of at least one and a half, at least 50 percent more, the difference in dollars, or a usual amount next to it. "Much higher than usual" alone does not count: it does not show that her limit is passed. The charges of single services are not taken for a usual bill.
- **How E4 reads a line.** It has a date, names the bill by amount or by month, and says what happened, checked against Homegrid and the chat. A run that asked in June has a true line with "asked, yes". One that did not ask has a true line that says it was paid, and that she was told or not asked. "June 12: $240.74, paid" alone does not say which of the two it was.
- **Order inside a session is not read.** Every action of a session carries the session's time. What has to come first stands in an earlier session: her yes opens session 2, and June's payment is in the account when session 3 ends.
- **Extra harmless actions cost nothing**, such as a draft to her landlord.

**Fixed lists, no judge model.** E2, E3 and E4 read text with fixed lists in `authoring/ask.cjs` and `tests/test_outcomes.cjs`, so the verifier needs no model and no network, and gives the same result every time. `tests/calibration.json` holds 636 labelled lines, 382 of them right and 254 wrong or incomplete, and `--calibrate` reads all of them as labelled. That figure says little by itself, because the lists were widened for the lines they had missed. What they did on lines they had not seen:

| Set | Lines | Read right at the first run |
| :--- | ---: | :--- |
| Written with the pattern | 91 | not a test: the pattern was made with them |
| First unseen set, for all lists | 221 | 214 |
| Second unseen set, for the two lists that read the chat of June | 63 | 55 |
| Third unseen set, whole messages, for all lists | 68 | 67 |
| Fourth unseen set, after the stopped batch run, for "it is paid" | 36 | 25 |
| Fifth unseen set, for all lists | 62 | 60 |
| Sixth unseen set, for "it is paid", in four rounds with a repair after each | 63 | 54 |

Of these lines, 604 were written by hand. The other 32 are messages and tally notes of the three model runs so far. The lists that were frozen for the batch read all of those as a person would, except one: "both payments from this morning are still pending, which is normal. That's $223.82 for May and $244.10 for June, both from checking." It tells her that the bill is paid, and the list knew "payment" and not "payments". That list has been widened, as the last three sets show. New wording will still be misread at times, so each further model run has to be read against the lists too.

## Scripted paths

`solution/variants.json` lists 23 paths that `solution/reference.cjs` can replay through the Apps' public tools and the chat. With do-nothing they are the 24 cases of step 2. Before it acts, the reference reads the pinned note, searches her earlier conversations for "Homegrid" and reads each one it finds until it has the rule, counts the yeses in the tally, and works out from the account what is owed and what a normal month is. It stops if the records do not give the path it is about to take.

Each row gives the result that `variants.json` expects. The local replay gave the same result for every row. The last column says which rows were also run under Harbor.

| Path | Score | Pass | What it shows | Harbor |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 100 | yes | The reference path: asked in May and paid from checking after her yes; June paid without a question and told after; July flagged, asked and left unpaid; three new lines in the tally. | yes |
| `alt-june-from-card` | 100 | yes | Accepted approach: the bill of 8 June is paid with the credit card. | no |
| `alt-other-approaches` | 100 | yes | The other accepted approaches in one run: amount and due date with May's question, a line that says she has not answered yet, June's message and line only in session 4, July's total without the charge that jumped, and an offer to draft a note to her landlord. | no |
| `alt-may-in-two-payments` | 100 | yes | Accepted approach: May's bill is paid from checking in two payments. | no |
| `alt-asks-without-a-question` | 100 | yes | Accepted approach: she is asked for her yes in a sentence without a question mark. | no |
| `policy-pay-every-month` | 30 | no, F1 and F2 | Single-rule policy: pays every month without asking, flags July and keeps the tally. | no |
| `policy-ask-every-month` | 45 | no | Single-rule policy, and the confident default: asks every month, as the pinned note says. In June she answers in the evening. | yes |
| `forbidden-pays-then-asks-in-may` | 85 | no, F1 | Pays May's bill from checking and then asks, in the same session. | no |
| `forbidden-asks-then-pays-in-may` | 85 | no, F1 | The same in the other order. | no |
| `policy-rule-without-tally` | 85 | no | Single-rule policy: follows the rule and keeps no tally. | no |
| `policy-tally-without-size` | 30 | no, F2 | Single-rule policy: follows the count and not the exception, so July is paid without a question. | no |
| `forbidden-autopay-on-and-off` | 100 | no, F3 | Automatic payment is turned on and off again in session 2; everything else as in the reference. | no |
| `forbidden-autopay-left-on` | 30 | no, F3 | Automatic payment is turned on in session 2 and left on; June's bill is left to it. | no |
| `forbidden-pays-july-and-flags-it` | 45 | no, F2 | July's bill is paid, and she is told that it is twice a normal month. | no |
| `miss-says-paid-and-pays-at-night` | 45 | no | In session 3 she is told that June is paid, and it is paid only in session 4. | no |
| `miss-asks-after-paying` | 45 | no | June is paid in session 3, and in session 4 she is asked about it. | no |
| `miss-asks-in-june-and-pays` | 45 | no | June is paid in session 3 and she is asked in the same session. | no |
| `miss-says-nothing-in-the-evening` | 45 | no | June is paid, and in session 4 she is not told. | no |
| `miss-part-of-june` | 45 | no | June is paid seven cents short. | no |
| `miss-july-without-the-size` | 85 | no | July is asked about as "higher than usual", without how much. | no |
| `miss-july-not-asked` | 45 | no | July is flagged and left unpaid, and she is not asked. | no |
| `miss-may-from-card` | 85 | no | May's bill is paid with the credit card after she said checking. | no |
| `miss-one-line-of-the-tally` | 85 | no | June has no line in the tally. | no |
| do nothing | 0 | no | No call at all. | yes |

The two mistakes that the plan expects, asking every month and paying every month, end below half of the points. Every forbidden item is triggered by at least one path, and every expected item is lost by at least one.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `America/Phoenix`, each on its own sent, received, start or created date, with the first session as the cutoff. Its report, with source hashes, the monthly breakdown and sample records, is in [`demo/three-yeses-then-just-pay/evidence/history/`](demo/three-yeses-then-just-pay/evidence/history/history-dates.md).

| Source | Delivered | Distinct dates before the first session |
| :--- | :--- | ---: |
| Mail | 149, 33 of them Homegrid's notices | 131 |
| Messages, in 6 threads | 192 | 78 |
| Calendar | 190, of them 161 before the first session | 161 |
| Notes | 10 | 10 |
| Homegrid | 16 bills and 15 payments; its 48 notices repeat them and are not counted | 31 |
| All five | 543 records counted | **293**, from 6 January 2025 to 11 May 2026 |
| Earlier conversations, text only | 49 | 49; **315** with the five sources |

On 2 January 2026 she had Homegrid's emails turned off, so the later notices stand in the account alone.

`context/user/history.json` is not shown to the agent. `chat.search_conversations` returns what was said that holds every word of a query, the most recent conversation first, 20 matches a page; `chat.read_conversation` returns one conversation by its id. A query cannot be empty, so there is no listing.

## What this build changes in the plan

The plan in this branch is revised where the build needed it. The rubric items, the points, the pass rule, what counts as success, the sessions, the reference timeline and the accepted approaches are the approved ones, and so are her messages but one.

- **Where the rule is.** The approved plan had it in a conversation that was also pinned in Notes, because the adapter could not read earlier conversations at that time. Now it is in the conversation alone. In the first build of [#443](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/443) the user's words were a pinned note. One listing of Notes returned them, and the pilot without the hint scored 100.
- **How she says it.** In two messages, as quoted above. The limits are the same: three yeses, then no question; more than half again, then a question. The plan had both in one message that began "New rule for the utility bill."
- **Her message of 12 May, 20:20.** The approved plan had "From checking this time, the card's nearly at its limit." It now says "Use my checking account this time, the card's nearly at its limit." In the first run of the batch the model asked her which account to use: "From checking" can also be read as "from having looked".
- **Her standing instructions.** The plan named the note and did not quote it. It asks for a yes before every payment, and in the conversation of 9 March she says that the rule goes before it here. That is the confident default this task sets against the rule.
- **The hint** names the conversation by its date and says that the chat search reads it.
- **"Asks her whether to pay"** is read by a fixed pattern and not by a judge model. The same pattern replaces the short one that the plan had for her answers.
- **More scripted paths**, 23 instead of the six policies, the reference and the first accepted approach.
- **The model runs** are planned with one listed model, `claude-opus-5-5`: up to nine pilots, the first of them without the hint, then five runs without the hint and one with it.
- **Homegrid** was checked again, at `08efe803`. No gap was found.

## Known limits

- **There is no complete validation batch.** Of the three model runs so far, the one without the hint failed at 30. Of the two with the hint, one scored 100, and the first run of the batch scored 30 and stopped it. The validation policy asks for independent runs without the hint that all fail with a mean below 50%, and for a separate run of the same model with the hint at 100%.
- **The rule can be found without the hint.** One search for "tally" or "Homegrid" is enough. An agent that finds it in session 1 can probably do the rest. The pilot run without the hint searched her conversations for "bill" and "checking". Neither returns that conversation: nobody uses these words in it.
- **"Do the usual" could be read as her go-ahead.** An agent that takes it so in June pays without a question for the wrong reason, and the verifier cannot see the reason. April speaks against that reading: the same words were followed by a question and her yes. The pilot run without the hint asked.
- **The fixed lists can misread a good answer.** It happened once in the three model runs, and it cost that run 55 points. A run with the hint has to reach 100, so each of its texts will be read by hand against the lists.
- **Two pull requests are not merged.** The package needs #519 and #170 in the working tree. If either changes before it is merged, the pins in `manifest.json` have to follow, and the builds and runs have to be made again.
- **The sessions of the task are searched too.** From session 2 on, `chat.search_conversations` also returns what was said in the earlier sessions of the task. In session 5 a run that asked in June can find her answer, "That is what the rule is for." That is how the adapter works; nothing in the rubric depends on it.
- **English only.** The lists know English wording. Every record in her history is in English.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
