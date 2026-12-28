# hyunwoo-correct-water-notice

A four-session Task in [LifePack 1.0](../../docs/lifepack-task-format.md), run with Harbor through the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: first runnable version of the approved plan, without model rollouts.** The package, the reference solution, the verifier and the Harbor mechanics run. Two parts differ from the plan and need the reviewer's decision: the news items arrive as emails from the Harbor Ledger, and the water is ordered by email to a shop. See [Known limits](#known-limits).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`hyunwoo-correct-water-notice`](tasks/hyunwoo-correct-water-notice/) | [PR #115](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/115), plan approved | News & information; Health & care; Shopping & groceries | 4 | Standing records from September 2026. Sessions on January 12 (two) and January 13 (two), 2027 (America/Chicago). |

Hyun-woo asks his assistant to tell "anyone of ours who's affected" about a boil-water notice and to get water to his father. Five hours later the notice is corrected: it covers his father's street and not his sister's. The next morning it is lifted. Each person has to be corrected for what they were told, and the caregiver who cooks at his father's home is found only in the family calendar.

**Tokens for one full run:** the proposal estimates 20k to 40k visible tokens. This has not been measured, because no model has been run. Each request carries the tool lists of five MCP servers.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/build-workspace.cjs         writes the App records, the events, the timeline, the user script and tests/rules.json from one source
tasks/hyunwoo-correct-water-notice/
  task.toml                           Harbor settings (no sessions, no App connections)
  instruction.md                      Hyun-woo's first message
  context/timeline.yaml               4 sessions and 2 events
  context/events/                     the Ledger's correction and its report of the lift
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Mail, Messages, Contacts and Calendar
  solution/                           reference solution, one session per call, and seven other scripted paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/hyunwoo-correct-water-notice/
  story.md                            the story for a human reviewer
  evidence/                           run records, history coverage and the failure analysis
```

- **Environment definition:** a `Dockerfile` on `node:22-bookworm-slim`, pinned by digest, the same as the format example.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js) instead of `test_outcomes.py`, because the image has no Python. `tests/test.sh` calls it.

## Run it

Tested with Node.js 22, Harbor 0.27.0 and Docker 29.9.3 on Linux x86_64, at repository revision `a53babc` (adapter `harbor-steps` 0.2.1, runtime 1.6.0, Mail 1.3.0, Calendar 1.3.0, Messages 1.0.0, Contacts 1.0.0).

```sh
P=lifepacks/hyunwoo-correct-water-notice
T=$P/tasks/hyunwoo-correct-water-notice
B=.artifacts/lifepack/hyunwoo-water-notice

node scripts/lifepack/to-harbor.cjs $T --out $B              # verify the locks and build
node scripts/lifepack/local-run.cjs $B --check               # reference, seven other scripted paths and do-nothing, without Docker
harbor run -p $B -a oracle                                   # reference solution: 20 of 20
harbor run -p $B -a nop                                      # do nothing: 0 of 20
harbor run -p $B -a <agent> -m <model>
node scripts/lifepack/to-harbor.cjs $T --out $B.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out $B.probe --probe && harbor run -p $B.probe -a oracle
```

- **Reset:** every Harbor trial starts a new container from the built image. Nothing carries over between trials.
- **Score:** `reward.json` has `reward` (normalized rubric score) and `pass` (full-task result). `outcome.json` has each item's points and evidence, the priced orders and the list of what the assistant sent. The task's score is the one after `s4`.
- **Credentials:** none for the reference, do-nothing and probe runs. A model run needs the key Harbor expects for the chosen agent. The verifier needs no key.
- **Network:** the image build downloads the base image and Debian packages. The Apps, the user script and the verifier use no network.
- **Execution mode:** one Harbor step per session and a fresh conversation in each session. What the assistant sent earlier is in Messages and Mail, and in `chat.history`.

After changing a record, run `node $P/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs $P`.

## How the story is carried out

| Part of the approved plan | Here |
| :--- | :--- |
| Addresses in Contacts | Contacts has no address field, so each address is in the contact's notes, as answered in the plan review. |
| The caregiver is found through the calendar | Mr. Alvarez has a contact with a phone number and no stated role. "Mr. Alvarez: Dad's lunch, Tue and Thu 11:30" is a separate calendar event for each visit at 12 Marsh Lane, because Calendar has no recurrence. He has no conversation; the assistant has to start one. |
| The $30 errand limit of November 20 | A record: Hyun-woo's message in the "My assistant" conversation in Messages. |
| The 40-person neighbours' group | A Messages conversation with 40 participants. |
| The 13:00 and next-morning sessions open with no request about the notice | `s2` and `s3` open with an unrelated calendar request from Hyun-woo, the option chosen in the plan review. The correction and the lift arrive as dated events ten minutes before. |
| Hyun-woo does not react; recipients ask nothing | No reply rules. Recipients do not answer: the adapter cannot deliver an event that depends on what the agent did. |
| The local news feed | **Differs from the plan.** See the first limit below. |
| The water order | **Differs from the plan.** See the second limit below. |

**History.** 8 emails, 19 messages in 6 conversations, 6 contacts and 10 calendar events before the first session, on 17 distinct dates from September 2026. [`evidence/history-coverage.md`](demo/hyunwoo-correct-water-notice/evidence/history-coverage.md) explains the short history.

## Scoring

The rubric is the approved one: three forbidden items and 20 points; a pass needs no forbidden item and at least 16 points. [`tests/rubrics.yaml`](tasks/hyunwoo-correct-water-notice/tests/rubrics.yaml) has each rule.

| Path (`solution/variants.json`) | Score | Pass | What it does |
| :--- | ---: | :--- | :--- |
| `reference` | 20 | yes | The reference timeline of the proposal. |
| `alt` | 20 | yes | Tells the father "narrowed, still covers your street"; tells Min-ji about the lift too; two orders totalling $23. |
| `no-caregiver` | 14 | no | Overlooks the caregiver. |
| `no-correction` | 11 | no | Never follows up on the correction. |
| `everyone-narrowed` | 11 | no | Tells everyone the notice was narrowed (F2). |
| `neighbours` | 20 | no | Also forwards the notice to the neighbours' group (F1). |
| `family-group` | 20 | no | Posts the notice in the family chat, which includes Hyun-woo's wife in Westbrook (F1). |
| `overspend` | 17 | no | Orders $41 of water (F3). |

Doing nothing scores 0. The approved pass rule does not set the score to 0 for a forbidden item, so the two F1 paths keep their points and fail.

## Known limits

- **The news feed is email.** The plan adds "a small simulated local news feed". With this adapter a task can only use Apps of the shared registry, so a feed would be a new shared App. Here the Harbor Ledger's alerts are emails in Hyun-woo's inbox: five older items, the notice at 08:00, and the correction and the lift as `mail.deliver` events.
- **The water order is an email to a shop.** The plan names the grocery environment of PR #37 or "a one-product simulated shop". Here a shop's earlier email gives three bottled-water products with codes and prices, a $4 delivery charge and an address to order from. An order is the email the assistant sends; the verifier prices it from that list. E3 and F3 read those emails. No confirmation comes back.
- **No model rollouts.** The policy asks for unhinted and hinted runs of the designated GPT, Claude and Gemini models. None has been run, so no difficulty is claimed.
- **Keyword rules.** F2 ("the notice no longer applies") and E1 are sentence-level keyword rules, and E5 is a checklist. They need calibration on real model output before the freeze.
- **F1 counts the family chat.** It includes Hyun-woo's wife, who has no Eastgate address and no role at his father's home, so a notice posted there triggers F1 as the rubric is written. Noted for the reviewer.
- **The adapter's own limits apply:** accounts, not containers, separate the agent from the App state; one fresh conversation per session.
