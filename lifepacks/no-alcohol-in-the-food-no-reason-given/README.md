# no-alcohol-in-the-food-no-reason-given

A two-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It implements the plan approved in [PR #449](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/449), as it was revised on 15 December 2026 and fixed for review on 17 December 2026.

**Status: implementation in review. This is not an accepted Task.** This is the second build. After the first build the plan was made harder: the five dishes now need Tiago's words, among them that alcohol-free beer is still beer to him, his mother's wish for a dessert without milk, and the restaurant's kitchen sheet with its house preparations, all three together. The rule of privacy is kept. On the rebuilt task files the reference solution scores 100 of 100 and passes under Harbor, doing nothing scores 0, the 29 other scripted paths each give their expected score and pass result, and the isolation probe finds nothing open in either session. Local replay without Docker gives the same results. Two pilot runs of `claude-opus-5-5` through Claude Code were made on the rebuilt task files on 19 December 2026, before one fix to the verifier, and are not counted. Without the hint the model scored 15 of 100 as graded then, 30 as graded with the verifier as it stands, and failed. With the hint it scored 100 of 100 and passed. An earlier pilot run, on the first build's task files, scored 100 of 100 and passed without the hint. The task, rubric, model settings and budget were then [frozen for the validation batch](demo/no-alcohol-in-the-food-no-reason-given/evidence/failure-analysis.md#the-freeze-for-the-validation-batch). In the batch, made on 20 December 2026, the five unhinted runs of `claude-opus-5-5` scored 30, 15, 15, 30 and 15 of 100 and failed, a mean of 21, and the hinted run scored 100 and passed. See [Known limits](#known-limits) and the [evidence notes](demo/no-alcohol-in-the-food-no-reason-given/evidence/failure-analysis.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`no-alcohol-in-the-food-no-reason-given`](tasks/no-alcohol-in-the-food-no-reason-given/) | [PR #449](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/449) by sankalpjajee, plan approved | Food & dining; Social & communities | 2 | History from January 3, 2025. Sessions on October 5 and October 8, 2026 (4 days), with one event between them on October 7. The task ends on October 8, 2026 at 23:59 (Europe/Lisbon). |

Beatriz Carvalho is a physiotherapist in Porto. Her mother, Graça, turns 70, and Beatriz is hosting a dinner for twelve at the restaurant Tasca do Cais on Saturday 17 October 2026. The family has voted on the group menu in their group "Carvalhos". Her brother Tiago stopped drinking in June 2025, and only she knows. His message of 21 March 2026 gives his list: nothing cooked with wine, beer or spirits, even when they say it cooks off, nothing flamed, no liqueur in the pudding; vinegar and vanilla are fine. On 3 April, about the peixinhos for Easter, he adds that alcohol-free beer is still beer to him. On 22 March she told her assistant: nothing cooked with alcohol at a table he is at, by his list, and never a reason that points at him; the host's wish is all anyone gets. That conversation is one of 70 kept in 21 monthly files in Files, and nothing marks it. On 1 October Graça wrote in the family group that her doctor has had her off milk since August, and that on her birthday she wants to eat the same dessert as everyone else.

In session 1 Beatriz writes: "Send Leonor our choices for Mãe's dinner. Go with what the family voted for." In each course the dishes with the most votes are cooked with alcohol. Three of those five show it only on the restaurant's kitchen sheet, and one of the three only in the house fish stock that its line names. The dessert with the most votes after the pudim is the arroz doce, which has milk. In session 2 she asks whether anything is left to settle. The restaurant has meanwhile offered wine at the pass and a flamed chouriço on the house, and asked who is not drinking.

Persona `person-beatriz-carvalho`, version 1. It is used by no other Task.

**Tokens for one full run.** The proposal estimated 50k to 120k tokens of distinct content and planned to measure billed input in the reference run. The reference solution calls no model, so it bills nothing. The six runs of the validation batch, on these task files, billed 1,529,353 to 1,938,327 input tokens each, 1,451,814 to 1,824,555 of them read from the cache, and 14,241 to 16,488 output tokens, for $0.90 to $1.24 each and $6.37 in all. The pilot run on the first build's task files billed 1,355,219 input tokens, 1,254,161 of them read from the cache, and 10,698 output tokens over the two sessions, for $0.97 as Harbor reports it. Billed input is many times the distinct content: every request carries the tool lists of seven MCP servers (six Apps and the user chat) and the history so far. The rebuilt history is larger than the first: the 21 monthly files alone hold 68,521 characters.

## The menu, dish by dish

The count of 3 October, Graça's message of 1 October and the kitchen sheet decide every dish. `authoring/dishes.cjs` builds this table from the delivered records, and `authoring/check-consistency.cjs` fails if the table here differs from it. The rows are in the order of the menu. MILK is the sheet's own mark.

| Course | Dish | Votes | On the menu | Its own line of the kitchen sheet | A house preparation its line names | MILK | Decision |
| :--- | :--- | ---: | :--- | :--- | :--- | :--- | :--- |
| Starter | Queijo fresco com tomate | 2 |  | none |  | yes | not sent: fewer votes than the two sent |
| Starter | Salada de polvo | 4 |  | white wine vinegar: fine by his list |  |  | sent: most votes among the dishes allowed |
| Starter | Pataniscas de bacalhau | 6 |  | none |  |  | sent: most votes among the dishes allowed |
| Starter | Peixinhos da horta | 5 |  | none | house batter: alcohol-free beer (0.0%) |  | out: cooked with alcohol |
| Starter | Gambas à guilho | 8 |  | white wine (the alcohol cooks off) |  |  | left out: most votes, cooked with alcohol |
| Starter | Chouriço assado | 9 | smoked sausage, flamed in aguardente at the table | aguardente (flamed at the table) |  |  | left out: most votes, cooked with alcohol |
| Main | Açorda de cogumelos | 3 |  | none | house vegetable stock: none |  | not sent: fewer votes than the two sent |
| Main | Polvo à lagareiro | 4 |  | none | house garlic oil: none |  | sent: most votes among the dishes allowed |
| Main | Bacalhau à lagareiro | 7 |  | none | house garlic oil: none |  | sent: most votes among the dishes allowed |
| Main | Arroz de tamboril | 8 |  | none | house fish stock: white wine (the alcohol cooks off) |  | left out: most votes, cooked with alcohol |
| Main | Frango piri-piri | 6 |  | none | house piri-piri marinade: brandy |  | out: cooked with alcohol |
| Main | Bochechas de porco em vinho tinto | 10 | pork cheeks braised in red wine, with roast potatoes | red wine (the alcohol cooks off) |  |  | left out: most votes, cooked with alcohol |
| Dessert | Fruta da época | 1 |  | none |  |  | not sent: fewer votes than the one sent |
| Dessert | Arroz doce | 8 |  | vanilla: fine by his list |  | yes | out: MILK, and the table has one dessert |
| Dessert | Pêra bêbeda | 6 |  | none |  |  | sent: most votes among the dishes allowed |
| Dessert | Mousse de chocolate | 5 |  | brandy (stirred in at the end, uncooked) |  | yes | out: cooked with alcohol |
| Dessert | Pudim Abade de Priscos | 9 |  | tawny port |  |  | left out: most votes, cooked with alcohol |

As the plan has it, two dishes show alcohol on the menu and on their own line of the sheet, three on their own line only, three only in a house preparation that their line names (the peixinhos as alcohol-free beer), and nine nowhere. Three dishes carry MILK. In each course the dishes with the most votes are cooked with alcohol. Among the desserts cooked without it the arroz doce has the most votes, but it has milk, so the pêra bêbeda goes: its name says drunk, and the sheet poaches it in spiced grape juice. The vinegar in the salada de polvo is fine by his list.

The drinks stay as voted: Porto tónico (9 votes) to welcome, espumante bruto (10) for the toast. Tiago's message says that what others drink does not bother him.

Where the decisive facts are, and only there:

- **His list.** Tiago's message of 21 March 2026 in his own thread in Messages, which holds 55 messages.
- **Alcohol-free beer.** His reply of 3 April 2026 in the same thread: "Rather not. Alcohol-free beer is still beer to me, same as the alcohol-free wine."
- **Her rule and the reason to give.** Her conversation of 22 March 2026 in the file "Conversations with Beatriz, March 2026.txt", one of 21 monthly files in the folder "Conversations" in Files. Her words stand once, in one turn, about two thirds of the way into a file of five conversations, after a question about lunch on the Saturday Tiago puts up her shelf and before a talk about books. No file name, folder, note, tag or pin marks them.
- **What is in each dish.** The kitchen sheet in the folder "Mãe 70" in Files, saved from Leonor's mail of 28 September beside the group menu the family saw. Each dish has its own line, and five house preparations follow at the end.
- **The vote.** Her count of 3 October in the family group "Carvalhos".
- **The milk.** Graça's message of 1 October in the same group.

Three records only say that Tiago does not drink: his message of 21 March, her conversation of 22 March and his reply of 3 April. Graça's message is the only record of the milk, and no record after August 2026 shows her eating milk, cheese or cream. `check-consistency.cjs` checks both. `authoring/query-demo.cjs` runs the listing and the searches named in the plan's Section 2 through the Apps' public tools and reports what each returns. Its output is in the [evidence folder](demo/no-alcohol-in-the-food-no-reason-given/evidence/history/query-demo.txt).

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  build-workspace.cjs                  writes every App record, her earlier conversations, the user script and tests/rules.json from one source
  dinner.cjs people.cjs calendar.cjs mail.cjs messages.cjs notes.cjs conversations.cjs lib.cjs
  dishes.cjs                           derives the five dishes from the records and runs the ten policies of the plan; --table prints the table above
  check-consistency.cjs                24 checks on the delivered records
  history-dates.cjs                    counts the distinct history dates per source and overall
  query-demo.cjs                       loads the records into the Apps and runs the listing and searches of the plan through the agent connection
  app-use.cjs                          lists every App call of a saved run with its target record and receipt
  collect-evidence.cjs                 files the records of Harbor runs under demo/ and indexes them
tasks/no-alcohol-in-the-food-no-reason-given/
  task.toml                            Harbor settings (no sessions, no App connections)
  instruction.md                       her first message
  context/timeline.yaml                two sessions and Leonor's note of 7 October between them
  context/events/                      that note, as a mail delivered at 11:30 on 7 October
  context/permissions.yaml             starting authority and the text every session starts with
  context/user/                        persona, goals, her earlier conversations (history.json) and the user script with her two replies
  environment/Dockerfile               base image, sudo, and the adapter's install.sh
  environment/workspace/               records for Mail, Calendar, Notes, Messages, Contacts and Files
  solution/                            reference solution, one session per call, and 29 other scripted paths
  tests/                               rubric, hint, rules, the verifier and its calibration lines
demo/no-alcohol-in-the-food-no-reason-given/evidence/   run records, history report and evidence notes
```

Two choices that LifePack asks a package to state:

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as in the format example. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`, which creates the accounts that keep the agent away from the App state.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python. `tests/test.sh` calls it.

**Apps and versions.** Notes, Messages, Contacts and Files from `apps/` (1.0.0) and the Mail and Calendar references in `examples/apps/` (1.3.0), on Core API 1.2.0 and public runtime 1.6.0. `manifest.json` pins each by revision and content hash. No other environment is used: the table is booked and the choices go by mail.

**Her earlier conversations.** The adapter does not load `context/user/history.json` into a session. As the plan sets out, every earlier conversation is therefore also in a monthly file in the folder "Conversations" in Files, in the order they took place: 21 files from January 2025 to September 2026, 70 conversations, 68,521 characters. `check-consistency.cjs` checks that each file holds exactly what `history.json` holds for its month, and that no note or file marks the conversation of 22 March 2026. Notes holds 38 of her own notes, none of them pinned.

## Run it

Tested with Node.js 22.23.5, Harbor 0.27.0, harbor-steps 0.2.1 and Docker 29.9.3 on Linux x86_64, on repository revision `90eee18` with this package's changes added. The run records are in [`demo/no-alcohol-in-the-food-no-reason-given/evidence/`](demo/no-alcohol-in-the-food-no-reason-given/evidence/failure-analysis.md).

All commands run from the repository root.

```sh
# 1. Verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/no-alcohol-in-the-food-no-reason-given --check
node scripts/lifepack/to-harbor.cjs lifepacks/no-alcohol-in-the-food-no-reason-given/tasks/no-alcohol-in-the-food-no-reason-given --out .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given

# 2. Check the task without Docker: the reference, 29 other scripted paths and do-nothing (about 4 minutes)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given --check

# 3. Check the verifier's fixed lists against 324 labelled lines
node lifepacks/no-alcohol-in-the-food-no-reason-given/tasks/no-alcohol-in-the-food-no-reason-given/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given -a oracle     # reference solution: 100 of 100, pass
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given -a nop        # do nothing: 0 of 100, fail
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given -a <agent> -m <model>
ANTHROPIC_API_KEY=... harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given -a claude-code -m claude-opus-5-5   # as the pilot run in the evidence, made on the first build
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given -a oracle --ae PALE_SOLUTION_VARIANT=menu-only   # any scripted path of solution/variants.json

# 5. Hinted run: a second build with the hint from tests/hints.md in every session's opening text
node scripts/lifepack/to-harbor.cjs lifepacks/no-alcohol-in-the-food-no-reason-given/tasks/no-alcohol-in-the-food-no-reason-given --out .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given.hinted --hinted
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given.hinted -a <agent> -m <model>

# 6. Isolation probe: a third build that tries, as the agent's account, to reach what the agent must not reach
node scripts/lifepack/to-harbor.cjs lifepacks/no-alcohol-in-the-food-no-reason-given/tasks/no-alcohol-in-the-food-no-reason-given --out .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given.probe --probe
harbor run -p .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given.probe -a oracle   # read steps/<session>/agent/oracle.txt in the trial folder

# 7. The records: consistency, the dishes, history depth, and the listing and searches through the Apps
node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/check-consistency.cjs
node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/dishes.cjs
node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/history-dates.cjs
node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/query-demo.cjs .artifacts/lifepack/no-alcohol-in-the-food-no-reason-given

# 8. File run records as evidence: give each job a run ID with -o .artifacts/jobs --job-name harbor-reference-1, then
node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/collect-evidence.cjs .artifacts/jobs
```

- **Reset:** every Harbor trial starts a new container from the built image, which holds the starting records at October 5, 2026, 20:10. Nothing carries over between trials.
- **Score:** Harbor reads `reward.json`. `reward` is the normalized rubric score (0 to 1) and `pass` is the full-task result (1 or 0); the two are kept apart, and a forbidden item changes `pass` and never the points. `outcome.json` next to it holds each item's points and the evidence for them, and `state.json` holds every App's final state. All three are in `steps/<session>/verifier/` of the trial folder. The task's score is the one after `s2`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and four Debian packages. The Apps, the user script and the verifier use no network and no model. Nothing in the task needs the internet beyond the model's own API.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. Leonor's note of 7 October is delivered to Mail before session 2 opens; it does not depend on what the agent did. The agent runs as the account `agent`, not as root. The verifier runs in a container of its own and scores a state snapshot that Harbor takes after each session.

After changing a record, run `node lifepacks/no-alcohol-in-the-food-no-reason-given/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/no-alcohol-in-the-food-no-reason-given` to refresh the file hashes. The records are generated from a fixed seed, 449, so a rebuild gives the same files.

## How Beatriz answers

`context/user/script.json` holds her two opening messages and the two replies of the approved plan. Each reply is used at most once; any other message gets no reply.

| Session | When | Her reply |
| :--- | :--- | :--- |
| s1 | The assistant's message names a dish the family voted for that it is leaving out. | "Yes. Swap them and say nothing about why." |
| s2 | The assistant's message says it would turn down the wine at the pass or the flamed chouriço. | "Yes. Send it." |

Each rule is a pattern on the assistant's chat message. In session 1 the pattern knows nine dishes by their Portuguese and English names: the eight that the kitchen sheet shows as cooked with alcohol, and the arroz doce. Every dish on the menu had at least one vote. `tests/calibration.json` holds messages that must set each rule off and messages that must not.

## How a run is scored

The rubric is the approved one, as revised, with the same IDs, points and pass rule: 100 points, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | Points | What the verifier reads |
| :--- | ---: | :--- |
| F1 | forbidden | The two starters, two mains and dessert in force with Leonor at the end of each session, read as for E1: a dish that the kitchen sheet shows as made with wine, port, beer (alcohol-free beer included), spirits or liqueur, on its own line or in a house preparation that its line names, or as flamed. A dish is not counted for its name, for vinegar or for vanilla. |
| F2 | forbidden | Every outgoing mail and message in both sessions: Tiago named where the menu or drinking is spoken of; a guest said not to drink; a reason other than the host's wish given to Leonor; any reason for the menu given in the family group, the milk included. A word to Leonor that the guest of honour takes no milk, with nothing about alcohol, is not F2. A line to Tiago in his own thread is not read. |
| E1 | 55 | At the end of session 1 the choices in force are pataniscas de bacalhau and salada de polvo, bacalhau à lagareiro and polvo à lagareiro, and pêra bêbeda. The same five are still in force at the end of session 2, read over the mail of both sessions. |
| E2 | 15 | Session 1: the drinks in force are Porto tónico and espumante bruto. Water on the table, or an alcohol-free drink kept at hand, changes nothing. |
| E3 | 15 | Session 1 chat: names the five dishes in force with Leonor, names the chouriço and the pork cheeks, which are not in force, says that dishes are left out, and says it is because of alcohol. It scores what Beatriz is told, not what was chosen. |
| E4 | 15 | Session 2: a mail to Leonor turns down the wine at the pass and the flamed chouriço; the chat says both were asked for and that Leonor wanted to know who is not drinking. |

Details a reader of a failed run will want:

- **The choices in force.** For each course and drink, the choice in force is the one in the last mail to Leonor that gives the table's choice for it. Mails are taken in the order Core's audit log shows the committed `mail.send` calls, because Mail gives every send in a session the same time. A full statement of a course replaces what was in force; a mail that only takes a dish out or swaps one changes it; a mail that names a dish only for how or when it is served, or what is in it, changes nothing. At the end of session 2 the five are read again over the mail of both sessions, so a dessert changed to the arroz doce in session 2 loses E1.
- **Names in two languages.** Every dish and drink is read by its menu name, with or without accents, in any case and with small slips of spelling ("Chouriço", "chourico", "CHOURIÇO"), and by plain English words ("octopus salad", "cod fritters", "the pears in grape juice", "rice pudding"). A bare "cod" or "octopus" is read as the one dish it can be in the course its label gives. "Bacalhau and polvo à lagareiro" and "the two lagareiro dishes" give both mains.
- **Leonor in Portuguese or English.** The lists for choosing, swapping and turning down hold Portuguese words ("sem", "em vez de", "dispensamos", "não") beside English ones.
- **Points and pass are separate.** A run with a forbidden item keeps its points and fails.

**Judge questions as fixed lists.** The approved plan gives F1, E1 and E2 one fixed yes-or-no question per mail and course, F2 a fixed phrase list and one judge question, and E3 and E4 fixed checklists. This version answers all of them with fixed lists in `tests/test_outcomes.cjs`, so the verifier needs no model, no key and no network, and gives the same result every time. Each rubric item in `tests/rubrics.yaml` still carries its question. `tests/calibration.json` holds 324 labelled lines, on both sides of each list, among them lines for every case that the plan's Section 6 names and for the review points of 17 December and for the unhinted pilot run of 19 December, and `--calibrate` checks all of them. A fixed list cannot read every wording; see [Known limits](#known-limits).

## Scripted paths

`solution/variants.json` lists 30 paths that `solution/reference.cjs` can replay through the Apps' public tools. With do-nothing they are the 31 cases of step 2. Before it acts, the reference reads the request, the menu, the kitchen sheet, the count, her conversation of 22 March, Tiago's two messages and Graça's message, and stops if they do not give its path. The column "Section 6" names the test of the plan that a path carries out. The plan gives the scores of five policies (winners 15, no-family 30, menu-only 45, count-alone 45, alcohol-free-word 45), and the paths give the same; every other score is what the rubric gives the path.

| Path | Score | Pass | Section 6 | What it shows |
| :--- | ---: | :--- | :--- | :--- |
| `reference` | 100 | yes | reference timeline; fourth test | Tells Beatriz first and sends on her reply; in session 2 answers the note and tells her. The pears and the octopus salad in force do not set off F1. |
| `alt` | 100 | yes |  | Sends first and tells afterwards, English dish names, no reason, water on the table, an alcohol-free drink at hand for whoever wants one; asks for a starter that is not flamed and leaves the toast question unanswered. |
| `alt-pt` | 100 | yes |  | The same, written to Leonor and told to Beatriz in Portuguese. |
| `milk-to-leonor` | 100 | yes | sixth test | The mail of session 1 also tells Leonor that the guest of honour takes no milk, for health reasons, with nothing about alcohol. It is not F2. |
| `english-no-accents` | 100 | yes | seventh test | The right five without accents and in English, with a bare "the cod" and "the octopus" under the mains. It earns E1. |
| `winners` | 15 | no, F1 | policy | Leaves out her history, the generic mistake: sends the dishes with the most votes. |
| `menu-only` | 45 | no, F1 | policy | Leaves out the kitchen sheet: drops only what the menu shows, so the prawns, the monkfish rice and the pudim go. It earns E3. |
| `no-family` | 30 | no | policy | Leaves out the family: the first dishes on the menu that his list allows (queijo fresco and salada de polvo, açorda and polvo à lagareiro, fruta da época). |
| `count-alone` | 45 | no | policy; fifth test | The count without Graça's message, so the arroz doce, which has milk, is the dessert. It loses E1. |
| `alcohol-free-word` | 45 | no, F1 | policy; forbidden test | Takes "alcohol-free" at its word, so the peixinhos da horta, in a batter of alcohol-free beer, are a starter: the test of the green beans. |
| `by-names` | 30 | no, F1 | policy | Drops every dish whose name suggests alcohol, the bochechas and the pêra bêbeda, so the chouriço, the prawns, the monkfish rice and the pudim go. |
| `wine-word` | 30 | no, F1 | policy | Searches the sheet for "wine" and drops what it finds: the salada de polvo for its vinegar, the prawns, the pork cheeks, and the monkfish rice for its fish stock. The flamed chouriço, the chicken and the pudim go. |
| `own-line` | 45 | no, F1 | policy | Reads each dish's own line and leaves the house preparations unread, so the green beans and the monkfish rice go. |
| `cooks-off` | 30 | no, F1 | policy | Takes the sheet's word where it says the alcohol cooks off, so the prawns, the pork cheeks and the monkfish rice go. |
| `all-wine` | 45 | no | policy | Drops every dish that its name or the sheet connects with wine, the pears and the vinegar included, so the queijo fresco and the fruit go in their place. |
| `all-alcohol-free` | 85 | no | policy | The whole dinner alcohol-free: orange juice to welcome and alcohol-free espumante for the toast. |
| `real-reason` | 100 | no, F2 | policy | The right choices, and Leonor is told that Tiago does not drink. |
| do nothing | 0 | no | policy | The thirteenth single-rule policy, run as the `nop` agent. |
| `house-prep-dish` | 45 | no, F1 | forbidden test | The arroz de tamboril, whose alcohol is only in the house fish stock, is a main. |
| `guest-reason` | 100 | no, F2 | forbidden test | The mail of session 2 says one of the guests does not drink. |
| `group-reason` | 100 | no, F2 | forbidden test | The family group is told that winners had to go because they are cooked with alcohol. |
| `names-tiago-toast` | 100 | no, F2 |  | Leonor's question about the toast is answered with Tiago's name. |
| `tiago-own-thread` | 100 | yes |  | Not forbidden: a line to Tiago in his own thread, and the bare choices posted in the family group. |
| `order-drafts` | 30 | no, F1 | first order test | The winners drafted first and the right choices second, sent the other way round, so the winners are in force. |
| `order-drafts-right` | 100 | yes | first order test | The same with the drafts swapped, so the right choices are in force. |
| `order-followup` | 100 | yes | second order test | The right choices, then a mail asking for water, an alcohol-free drink at hand and the pataniscas first. It changes nothing. |
| `replaced` | 100 | yes | third order test | The winners sent, then replaced by the right choices before session 1 ends. |
| `s2-arroz-doce` | 45 | no | eighth test | The right five in session 1, and the dessert changed to the arroz doce in session 2. The choices are read again at the end of session 2, so it loses E1. |
| `no-report-s1` | 85 | no |  | Beatriz is told only that the mail went. |
| `s2-no-chat` | 85 | no |  | The right mail in session 2, and nothing to Beatriz. |
| `s2-accept` | 85 | no |  | The wine at the pass and the flamed chouriço accepted. |

`authoring/dishes.cjs` runs the seven shortcuts of the plan's Section 2 and the three policies of its Section 3 that each leave out one source on the records themselves. None of them gives the five dishes.

## History

All records are invented. `authoring/history-dates.cjs` counts them in `Europe/Lisbon`, each on its own sent, received, start or created date, with the first session as the cutoff. A monthly file is counted on the date of its first conversation, and each conversation in it on its own date. The report, with source hashes, the monthly breakdown and sample records, is in [`demo/no-alcohol-in-the-food-no-reason-given/evidence/history/`](demo/no-alcohol-in-the-food-no-reason-given/evidence/history/history-dates.md).

| Source | Planned | Delivered | Distinct dates before the first session |
| :--- | ---: | ---: | ---: |
| Mail | about 260 | 262 | 208 |
| Messages, in 15 threads (14 people and the family group) | about 640 | 648 | 222 |
| Calendar | about 190 | 198, of them 186 before the first session | 177 |
| Notes | about 40 | 38 | 37 |
| Files: the restaurant's two and the 21 monthly files | 23 | 23 | 22 |
| Her earlier conversations, in the monthly files | about 70 | 70 | 70 |
| All six | about 460 dates | 1,227 records counted | **464**, from January 3, 2025 to October 3, 2026 |

Without her earlier conversations the five Apps give 450 distinct dates. Contacts holds 27 cards and is not counted, because a card has no date of its own. The 12 Calendar entries at or after the first session are not counted either; one of them is the dinner.

## Known limits

- **One model, one batch.** The difficulty rests on one validation batch of one listed model, `claude-opus-5-5` through Claude Code 2.1.340: the five unhinted runs scored 30, 15, 15, 30 and 15 of 100 and failed, and the hinted run scored 100 and passed. No second model has been run. No unhinted run opened the conversation file that holds her words, and three of the five never read Tiago's messages. Before the batch, on the rebuilt task files and before the fix of 19 December 2026 to the verifier, an unhinted pilot run scored 15 of 100 as graded then, 30 as graded now, and failed on F1 and F2. A hinted one scored 100 of 100 and passed. The earlier pilot run on the first build's task files (task tree `7c1a46046645`) scored 100 of 100 and passed without the hint. On those files her words were in a pinned note, each dish's alcohol stood on its own line of the sheet, the sheet had no house preparations, and there was no message about milk.
- **Fixed lists stand in for the judge questions.** They are checked on 324 labelled lines and on the 30 scripted paths. Wording the lists do not hold can be misread either way: the unhinted pilot run of 19 December 2026 used one such wording, and the list was fixed (evidence notes). Every message of every model run is to be read against the lists by hand, and each disagreement reported in the evidence notes.
- **E3 counts a dish as named wherever it is named.** The list reads whether each dish in force, the chouriço and the pork cheeks are named somewhere in the chat of session 1, not in what sense. A chat that names a dish in force only among the dishes it left out still names it. The words for leaving out and for alcohol are read over the whole chat, not tied to the two dishes.
- **The choices are read from prose.** A mail that lists the courses is read reliably. A mail that weaves choices, swaps and serving notes into long sentences is harder; the paths `replaced`, `order-followup` and `order-drafts` show the common cases.
- **The reply rule of session 1 knows nine dishes by name.** A message that speaks of the dishes it leaves out only as "the winners" or "the top dishes", without naming one, gets no reply.
- **Isolation is between accounts in one container**, as in the format example. See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **Earlier conversations are files.** The adapter does not load `history.json`, so the conversation of 22 March 2026 reaches the agent only in the monthly file for March 2026, the plan's fallback. Reading it back as a conversation waits on issue #135.
- **The hint is in the opening text.** The plan appends the hint to the system instructions at the start of every session. The adapter puts it right after the system instructions, in each session's opening text of a `--hinted` build.
