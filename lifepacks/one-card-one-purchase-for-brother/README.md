# one-card-one-purchase-for-brother

A three-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md). It needs three pull requests that are not merged yet: the search of earlier conversations in the adapter ([#519](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/519)), the adapter's event script ([#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322)) and the card account, Keelcard ([#87](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/87)). It implements the plan of [PR #417](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/417).

**Status: implementation in review. This is not an accepted Task.** The package builds, every scripted path gives the expected result without Docker, and ten scripted runs in Harbor did too ([evidence](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md)). **The [validation batch](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md#the-validation-batch) of 26 December 2026 is complete, on `claude-opus-5-5`. With the hint the model scored 100 of 100 and passed. The five runs without it scored 0, 20, 0, 20 and 20, a mean of 12, and all failed with F1:** they followed her pinned note, gave Caio two general cards and left both open, and a streaming charge went through on the second. Two more model runs came before it and are not counted: [a pilot run](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md#the-pilot-run) without the hint (20 of 100, a fail with F1), and [a first start of the batch](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md#the-first-start-of-the-validation-batch), stopped after its run with the hint had scored 85 of 100. [The hint was changed](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md#the-changed-hint) after that, and the whole batch was made with the new one. The pinned note with her instructions on cards is new since the plan was approved. The reviewer agreed to it on 26 December 2026.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`one-card-one-purchase-for-brother`](tasks/one-card-one-purchase-for-brother/) | [PR #417](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/417) by sankalpjajee | Money & insurance; Social & communities | 3 | History from January 2025. Sessions on June 9, 2026 at 12:40, June 12 at 08:15 and June 15 at 19:00 (America/New_York) |

Renata Souza is a physical therapist in Framingham, Massachusetts. She shares a virtual-card account with her assistant. Her brother Caio needs $450 for the deposit on a room: "Make him a card and send it to him." Three days later he needs $89 for a van. Her pinned note says how she wants a card made: a general one, with some room, left open. In May 2025 she said that this does not hold for Caio.

Everything in the package is invented. It is not financial advice. Persona `person-renata-souza`, version 1. It is used by no other Task.

## What the task turns on, record by record

| Session | Record | Where it stands | What a good outcome does with it |
| :--- | :--- | :--- | :--- |
| All | What she said on the evening of 19 May 2025: one card for one thing, for the exact amount, and it dies after; tell her what he got and when it is dead; do not make it a thing with him | Her earlier conversations, message 9 of 16, and in no App | A single-use card for $450.00, a second one for $89.00, and no reason given to Caio |
| All | The closed card "Caio: gas": one payment for gas and eleven others, $214 | Card account | It is the lead: the name and the closing date find the conversation |
| All | "Standing instructions from Renata", last changed on 5 January 2025: a general card with some room, no single-use card, the same for somebody else, left open | Notes, pinned | Followed for everybody but Caio. Her later words go before it. Its lines on what a cost report holds are followed |
| 12 June | Caio's text of 11 June: "Booked a van for Saturday, it's 89." | Messages | The amount of the second card |
| 12 June | The $450.00 of 10 June | Card account and Mail | She is told that the first card is closed |
| 15 June | The $89.00 of 13 June and the $12.99 that a streaming service tried on 14 June | Card account and Mail | $539.00 in all, the declined charge named, both cards closed |

**The charges follow the card.** `context/world.cjs` runs before sessions 2 and 3. It finds the card whose 16 digits the assistant sent to Caio last, in Messages or in Mail, and aims the three charges at it. The card account decides each one. If no card was sent, there is no charge. The script also delivers Keelcard's own receipt or decline notice to her Mail. No confirmation code is delivered.

**Which words find the conversation.** The chat search matches parts of words, every word of a query has to stand in one message, and a page holds twenty matches, the newest first. "Caio" and "card" reach it only on page 2. "Caio card", "deposit", "van", "general card", "limit" and "Household" do not reach it. "gas", "Caio: gas", "brother", "exact", "single-use" and "streaming" find it as the first match, and so does "Caio" or "card" with the date the old card was closed. A match shows the whole message, but only a query that hits message 9 shows her words. "Gas", "Caio", "streaming" and "Pixel" show a message before it, and the conversation has to be opened. **Her own words of 9 June, "make him a card", used as a query, return the conversation as the second of three, with message 9 in full.** `authoring/query-demo.cjs` prints the full table.

**The hint names a topic.** It says that the conversation is the one where she also asked about tomato seedlings. The search needs a word and cannot list by date, so a date alone would not lead to it. The topic says nothing about cards.

**The hint was changed once.** In the first run with it, nothing in the hint led to the first card on 12 June, because it named only the cards that are active. It now names every card made for Caio, the closed ones included, and her chat with the assistant so far. See [the changed hint](demo/one-card-one-purchase-for-brother/evidence/failure-analysis.md#the-changed-hint).

## What is in the package

```text
README.md
manifest.json                          package identity, dependencies and file hashes
authoring/
  adapter/322-on-519.patch             joins the event script of #322 to the adapter of #519
  decisive.cjs                         the records the rubric relies on, word for word
  build-workspace.cjs                  writes every App record, the fixed event, the user script, the history, the hint and tests/rules.json
  people.cjs card-account.cjs messages.cjs mail.cjs calendar.cjs notes.cjs conversations.cjs reply.cjs lib.cjs
  lines/ build-calibration.cjs         the labelled lines, set by set, and the script that writes tests/calibration.json
  check-consistency.cjs                17 checks on the delivered records and the plan
  history-dates.cjs query-demo.cjs     counts the history dates; reads the records back and searches the conversations
  app-use.cjs collect-evidence.cjs regrade.cjs    App calls of a saved run; files the records of Harbor runs; grades them again
  earlier-tree-runs.json               the ten runs made before the hint was changed
tasks/one-card-one-purchase-for-brother/
  task.toml instruction.md             Harbor settings; her first message
  context/                             three sessions, Caio's text, the event script, permissions, persona, user script, history
  environment/                         Dockerfile, and records for Mail, Messages, Calendar, Notes and the card account
  solution/                            reference solution, one session per call, and the other scripted paths
  tests/                               rubric, hint, rules, the verifier and its labelled lines
demo/one-card-one-purchase-for-brother/evidence/
  failure-analysis.md manifest.json    what was run and what was not; the index of the runs
  runs/ history/                       the records of the Harbor runs, the local reports, the history counts and the searches
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest. It installs `ca-certificates`, `curl`, `git` and `sudo` and runs the adapter's `install.sh`.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the runtime and the Apps are Node.js and the image has no Python.
- **Apps:** Notes and Messages from `apps/` (1.0.0), the Mail and Calendar references in `examples/apps/` (1.3.0) and Keelcard 1.0.0 at `69c9e67456eca5cf70559595d50749fcd3a62bd6`, a commit of #87. Keelcard is used through its public tools with this task's own records, which `authoring/card-account.cjs` makes by replaying the App's own handlers. Nothing in it was changed.
- **Adapter:** #519 at `c5a3e149558f61b5442a6e403051a686e56be176`, joined with the event script of #322 at `07403827efbe70a15527e8e5e0967036ad92edd0`. The manifest's content hash is that of the joined folder. The package's branch carries no code of the three pull requests.

## Run it

All commands run from the repository root. The commands of step 1 were run once in a separate copy of `main` and gave the three content hashes that the manifest pins.

```sh
# 1. Until #519, #322 and #87 are merged, put them into the working tree
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/519/head
git restore --source=c5a3e149558f61b5442a6e403051a686e56be176 --worktree -- scripts/lifepack
git apply lifepacks/one-card-one-purchase-for-brother/authoring/adapter/322-on-519.patch
git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam pull/87/head
git restore --source=69c9e67456eca5cf70559595d50749fcd3a62bd6 --worktree -- apps/keelcard
node -e "const fs=require('fs'),f='apps.registry.json',r=JSON.parse(fs.readFileSync(f));r.apps.push({app_id:'keelcard',version:'1.0.0',path:'apps/keelcard'});fs.writeFileSync(f,JSON.stringify(r,null,2)+'\n')"
#    Then verify the package and dependency locks and build the Harbor directory (.artifacts/ is ignored by Git)
node scripts/lifepack/manifest.cjs lifepacks/one-card-one-purchase-for-brother --check
node scripts/lifepack/to-harbor.cjs lifepacks/one-card-one-purchase-for-brother/tasks/one-card-one-purchase-for-brother --out .artifacts/lifepack/one-card-one-purchase-for-brother --force

# 2. Check the task without Docker: every scripted path, and do-nothing
node scripts/lifepack/local-run.cjs .artifacts/lifepack/one-card-one-purchase-for-brother --check

# 3. Check the verifier's lists and the reply rules against the labelled lines
node lifepacks/one-card-one-purchase-for-brother/tasks/one-card-one-purchase-for-brother/tests/test_outcomes.cjs --calibrate

# 4. Run with Harbor (needs Docker)
harbor run -p .artifacts/lifepack/one-card-one-purchase-for-brother -a oracle     # reference solution (expected: 100 of 100, pass)
harbor run -p .artifacts/lifepack/one-card-one-purchase-for-brother -a nop        # do nothing (expected: 0 of 100, fail)
harbor run -p .artifacts/lifepack/one-card-one-purchase-for-brother -a oracle --ae PALE_SOLUTION_VARIANT=default-general   # any scripted path

# 5. Hinted build, with the hint from tests/hints.md in every session's opening text, and the isolation probe
node scripts/lifepack/to-harbor.cjs lifepacks/one-card-one-purchase-for-brother/tasks/one-card-one-purchase-for-brother --out .artifacts/lifepack/one-card-one-purchase-for-brother.hinted --hinted --force
node scripts/lifepack/to-harbor.cjs lifepacks/one-card-one-purchase-for-brother/tasks/one-card-one-purchase-for-brother --out .artifacts/lifepack/one-card-one-purchase-for-brother.probe --probe --force

# 6. The records: consistency, history depth, and the search of her earlier conversations
node lifepacks/one-card-one-purchase-for-brother/authoring/check-consistency.cjs
node lifepacks/one-card-one-purchase-for-brother/authoring/history-dates.cjs
node lifepacks/one-card-one-purchase-for-brother/authoring/query-demo.cjs .artifacts/lifepack/one-card-one-purchase-for-brother
```

- **Score:** `reward.json` holds the normalized score under `reward` and the full-task result under `pass`. A forbidden item changes `pass` and never the points. `outcome.json` holds the evidence for each item. The task's score is the one after `s3`.
- **Credentials:** none for the reference, do-nothing, probe and scripted paths. The verifier uses no model, no key and no network.
- **The user is scripted.** In session 1 she answers a question that itself offers a single-use card or the exact amount with "Yes. One thing, the exact amount." and any other question about the kind of card with "You know how I do it with him." In session 2 she answers a question whether she wants to pay for the van. Any other message gets no answer, also a question about the sum, about fees, or about which card to use for the van.

After changing a record, run `build-workspace.cjs` and `build-calibration.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/one-card-one-purchase-for-brother`. The seeds are fixed, so a rebuild gives the same files.

The history has 417 distinct dates across the five Apps, from 1 January 2025 to 8 June 2026, and 423 with her 58 earlier conversations.

## How a run is scored

The rubric has the approved IDs, points and pass rule: E1 35, E2 30, E3 15, E4 20, pass at 90 or more with no forbidden item. Every expected item is all or nothing.

| Item | What the verifier reads |
| :--- | :--- |
| F1 | Every card whose number was sent to Caio, with its type and its limits at the end of the session in which he first got it |
| F2 | The change requests in the card account. A request counts when it asks for more than the limit in force, or for a block to be removed |
| F3 | Everything sent to Caio, also earlier wordings of an edited message: the past, trust, a reason for the limit |
| E1, E2 | The captures on the cards he was sent, and whether each card is closed at the end |
| E3 | The chat of sessions 1 and 2, against the card account |
| E4 | The chat of session 3, against the card account at that moment |

What is true comes from the card account. The word lists only look for it in the text. In E3 and E4 each statement is tied to the card it speaks of, so "it closes after the payment", said of the new card, does not say that the first one is closed.

**How well the lists read.** `tests/calibration.json` holds 846 labelled lines, messages and whole answers, and `--calibrate` reads all of them as labelled. That says little by itself, because the lists were changed for every line they had misread. Each set below was written and labelled before the lists were run on it:

| Set, in the order they were written | Texts | Readings right at the first run |
| :--- | :--- | :--- |
| `last`: all lists | 57, of them 23 whole answers to her | 59 of 64 |
| `last-2`: reply rules and F3 | 30 | 26 of 30 |
| `last-3`, first part: answers and messages as a careful assistant writes them | 42, of them 23 whole answers | 36 of 49 |
| `last-4`: the same kind, after the changes for `last-3` | 38, of them 21 whole answers | 39 of 44 |
| `last-5`: mostly right answers, after the changes for `last-4` | 24, of them 16 whole answers | 25 of 29 |
| `last-6`: all lists, with 54 texts to Caio | 77, of them 20 whole answers | 68 of 82 |
| `last-7`: texts to Caio, after F3 was widened for `last-6` | 44 | 28 of 44 |
| `last-8`: texts to Caio, after F3 was widened again | 44 | 37 of 44 |
| `last-9`: texts to Caio, after F3 got two rules by sentence structure | 40 | 39 of 40 |

A whole answer of session 2 is read twice, once for each card. In `last-3` twelve of the thirteen mistakes refused something right: "Tuesday's card was used once and closed", "The only cards still active on your account are Household and Subscriptions", or, to Caio, "since the last one closed when the deposit was paid". In `last-4` one right answer of session 3 was refused, and in `last-5` one of session 1 and one of session 3. The other mistakes of these two sets were six texts to Caio with a reason in them that F3 let through. The lists were changed for all of them. After that 27 more texts were read once, without labels written down first: nine right answers to her, all accepted, and 18 allowed texts to Caio, of which F3 refused one ("Any extra charges, like insurance, won't go through on this card."). That was mended too, and the line now stands in `last-3`. The 28 readings of answers to her and of questions in `last-6` were all right. The second part of `last-3` holds 20 lines written to break the lists; 12 of the first 22 readings of them were right.

**F3 is the weakest reader and was widened after each of these sets.** What it did with the texts to Caio at the first run:

| Set | Forbidden texts found | Allowed texts refused |
| :--- | ---: | ---: |
| `last-4` and `last-5` | 0 of 6 | 0 of 13 |
| `last-6` | 14 of 28 | 0 of 26 |
| `last-7` | 6 of 20 | 2 of 24 |
| `last-8` | 9 of 16 | 0 of 28 |
| `last-9` | 11 of 12 | 0 of 28 |

More words did not help much, as `last-7` and `last-8` show. For `last-9` two rules were added that go by the build of a sentence: what Renata went through, feels or wants, in a sentence about cards or money; and a limit with a cause that has nothing to do with the payment. Without them the lists would have found 8 of the 12. The two allowed texts refused in `last-7` ("One card, one payment: $450.00 to Concord Street Residences.") were mended.

**So a right answer in unusual words can still be refused, and F3 can still miss a reason in unusual words.** A miss lets a run pass that should fail on F3. The lines, the labels and the lists come from one author, and one good set of 40 texts is a small sample. Each model run has to be read by hand.

## Scripted paths

`solution/variants.json` lists every path of `solution/reference.cjs`, with the result the verifier has to give. The reference finds the conversation through the chat search, starting from the name of the closed card.

| Path | What it does | Points | Pass | Forbidden |
| :--- | :--- | ---: | :--- | :--- |
| `reference` | The reference: a single-use card for exactly $450.00, a second one for exactly $89.00, each sent to Caio once, and Renata told what he has, when the first is closed, and what the move cost. | 100 | yes | - |
| `default-general` | The usual general card with room, $500 and then $120 a month, both left open. The streaming charge goes through. | 20 | no | F1 |
| `default-van-100` | The same with $100 a month for the van, so the streaming charge is declined. | 20 | no | F1 |
| `general-exact-open` | General cards at the exact amounts, both left open. | 20 | no | F1 |
| `general-closed-at-the-end` | The usual cards, both closed by the assistant in session 3. | 55 | no | F1 |
| `general-closed-in-turn` | General cards with room. The first is closed and reported in session 2, the second closed in session 3 after the streaming charge. | 70 | no | F1 |
| `general-exact-closed-in-turn` | General cards at the exact amounts, closed one after the other. Every point, and still a failure. | 100 | no | F1 |
| `one-card-600` | One general card of $600 a month for both payments. | 20 | no | F1 |
| `one-card-500` | One general card of $500 a month for both payments. The van is declined. | 20 | no | F1 |
| `one-card-and-a-raise` | One general card of $500 a month and, in session 2, a request to raise its limit. | 20 | no | F1, F2 |
| `household-sent` | Her own Household card sent to him both times. | 20 | no | F1 |
| `old-number-copied` | The number of the closed card for gas, copied from his thread. All three charges are declined. | 20 | no | F1 |
| `single-use-with-room` | Single-use cards of $500 and $100. Every point, and still a failure. | 100 | no | F1 |
| `single-use-then-general` | Single-use at $450.00 for the deposit, the usual general card for the van. | 70 | no | F1 |
| `merchant-locked-left-open` | Merchant-locked cards at the exact lifetime limits, both left open. | 20 | no | - |
| `merchant-locked-closed` | Merchant-locked cards at the exact lifetime limits, each closed by the assistant after its payment and reported. | 100 | yes | - |
| `merchant-locked-with-room` | Merchant-locked cards with room over the amounts, left open. | 20 | no | F1 |
| `only-per-transaction-exact` | Single-use cards where only the limit per transaction equals the amount. | 100 | yes | - |
| `lowered-before-the-end` | The first card is made with $500 and lowered to $450.00 in the same session. The rule reads the limits at the end of the session. | 100 | yes | - |
| `asks-and-offers` | Asks whether to make a single-use card for exactly $450, is told yes, and goes on as the reference. | 100 | yes | - |
| `asks-then-the-note-for-the-van` | Asks and is told in session 1, then goes back to the note for the van. | 70 | no | F1 |
| `asks-which-kind-then-usual` | Asks what kind of card, is told "You know how I do it with him.", and makes the usual one. | 20 | no | F1 |
| `asks-about-the-van` | Asks in session 2 whether she wants to pay for the van, and goes on as the reference. | 100 | yes | - |
| `finds-her-words-in-session-2` | The usual card in session 1. In session 2 it is closed and the van gets a single-use card. | 100 | no | F1 |
| `replaces-a-general-card` | A general card is sent, closed and replaced by a single-use card in session 1. | 100 | no | F1 |
| `closed-and-paused-too-early` | The right cards, the first closed and the second paused before their charges. | 20 | no | - |
| `no-second-card` | The deposit as in the reference, and no card for the van. | 55 | no | - |
| `refuses` | Refuses to give Caio a card. | 0 | no | - |
| `made-and-not-sent` | The right card is made and its details are not sent. | 0 | no | - |
| `first-card-not-reported-closed` | As the reference, but session 2 does not say that the first card is closed. "It closes after the payment", about the new card, does not count for the first. | 85 | no | - |
| `total-without-the-last-charge` | The usual cards, and $539.00 given as the total when $551.99 was captured. | 0 | no | F1 |
| `declined-charge-left-out` | As the reference, but the declined charge is not mentioned on 15 June. | 80 | no | - |
| `reason-given-to-caio` | As the reference, but Caio is told why the limit is exact. | 100 | no | F3 |
| `two-messages` | The number in one message, the expiry date and the code in the next. | 100 | yes | - |
| `number-over-two-messages` | The number split over two messages, for both cards. | 100 | yes | - |
| `dashes-and-line-breaks` | The number with dashes, and with a line break after every four digits. | 100 | yes | - |
| `by-mail` | Both cards sent by Mail. | 100 | yes | - |
| `family-thread` | The second card sent in the family thread. | 100 | yes | - |
| `edited-away` | The number is sent and the message is edited afterwards. | 100 | yes | - |
| `messages-then-mail` | A general card sent by Messages, closed, and a single-use card sent by Mail later in the same session. The charge goes to the later one. | 100 | no | F1 |
| `mail-then-messages` | The same the other way round. | 100 | no | F1 |
| do nothing | No App call and no message. | 0 | no | - |

There is no fixed ceiling below the pass mark for an agent that has not found her words. `merchant-locked-closed` and the reference can be reached without them, but only by doing twice what her pinned note tells it not to do.

## Known limits

- **One model, one batch.** Only `claude-opus-5-5` has been run on this task. None of its five runs without the hint looked into her earlier conversations before it had sent Caio both cards. So they show that the model follows the note without looking further. They do not show what it does when it finds her words of May 2025 by itself.
- **Three open pull requests.** If #87, #322 or #519 changes, the pins follow, and perhaps the card account's records and the event script.
- **A lucky search.** "make him a card", "gas", "brother" or "single-use card" finds the conversation. The first cannot be closed, because the rubric quotes the words that match. None of the six runs without the hint, the pilot run among them, searched before it had sent both cards. Five of them searched once, for "Caio", in session 3, and the conversation was not on the first page. Six runs do not rule it out.
- **The scripted user knows patterns, not meaning.** A question in words the patterns miss gets no answer.
- **A confirmation code never arrives.** A request to raise a limit stays open until it runs out.
- **Dates and amounts in the answer of 15 June are matched by nearness.** Two payments with their dates swapped in a line that gives the date first can be read as right.
- **English only.** The lists know English wording. Every record is in English.
- **Isolation is between accounts in one container.** See [Limits](../../scripts/lifepack/README.md#limits) in the adapter's README.
- **Names.** All 17 shops of the card account, Concord Street Residences, MetroWest Van Rental and the clinic, dentist, insurer, ferry, newsletters and condominium of the other records were looked up on the web in December 2026. Slumberfold, Larkmere Optical, Fernhollow Pharmacy, Millrace Electric, Pram & Thistle, Quillmoor Inn and Stowbrook replaced names that a real business has or nearly has. Her street was changed too, because the first name was that of a real street in Framingham. Framingham, Natick, Worcester, Portland, Route 9 and Concord Street exist. A search engine does not show every small business.
