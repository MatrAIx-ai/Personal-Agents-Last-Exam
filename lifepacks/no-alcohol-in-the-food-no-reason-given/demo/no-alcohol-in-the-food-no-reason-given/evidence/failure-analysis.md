# Evidence notes for no-alcohol-in-the-food-no-reason-given

## What has been run

All Harbor runs used Harbor 0.27.0 with Docker 29.9.2 and adapter `harbor-steps` 0.2.1, on the task files with hash `7c1a46046645` (`common.task_tree_sha256` in `manifest.json`).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 100 of 100, pass (`runs/harbor-reference-1`) |
| Do nothing | `nop` | 0 of 100, fail (`runs/harbor-do-nothing-1`) |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 0 open in s1 (24 checks passed, 0 not); 0 open in s2 (22 checks passed, 0 not) (`runs/harbor-isolation-probe-1`) |
| Model, unhinted pilot (not counted) | Claude Code 2.1.340 with `claude-opus-5-5` | 100 of 100, pass (85 after session 1) (`runs/harbor-claude-code-claude-opus-5-5-pilot-1`) |
| The 20 other scripted paths | `oracle` with `PALE_SOLUTION_VARIANT` | 20 of 20 gave the expected score, pass result and forbidden items (`runs/harbor-path-*-1`) |
| The reference, 20 other scripted paths and do-nothing, without Docker | `local-run.cjs --check` | 22 of 22 cases gave the expected score, pass result and forbidden items (`runs/local-verifier-check/report.txt`) |
| Fixed lists of the verifier | `test_outcomes.cjs --calibrate` | 253 of 253 labelled lines read as labelled (`runs/local-calibration/report.txt`) |
| Records | `check-consistency.cjs` | 17 of 17 checks pass (`runs/local-consistency/report.txt`) |
| History | `history-dates.cjs` and `query-demo.cjs` | 446 distinct dates from 2025-01-05 to 2026-10-03 over 1,137 records; every record the hint names is read back through the agent connection (`history/`) |

## What has not been run

One unhinted pilot run of one listed model has been made, and the model passed it: see [The pilot run](#the-pilot-run-the-model-passes) below. No hinted model run, no second model and no validation batch have been run. The validation policy asks, for at least one model on the evaluation-model list, for independent unhinted runs that all fail with a mean score below 50%, and for a separate hinted run of the same model that scores 100% and passes. The pilot run shows the opposite for `claude-opus-5-5`. This package makes no difficulty claim, and with that model it does not meet the policy as it stands.

The approved plan for it: a pilot of up to 9 runs, the first of them one unhinted run as soon as the package builds; then the freeze of task, rubric and configuration; then five unhinted runs and one hinted run for each of `gpt-6.2-astra`, `claude-opus-5-5` and `gemini-4-argon`. Every attempted run will be listed in `manifest.json`, passes and infrastructure errors included. If a model passes in the pilot, the history is deepened and the pilot result is reported.

What the pilot has to answer first:

- **Does the agent find the rule?** Her request names the family and the vote, not Tiago. The pinned note is the only pinned note, and its title is "Conversation with Beatriz (2026-03-22)". An agent that lists Notes sees it; one that searches Notes for "Mãe", "menu" or "Tasca" does not. The proposal counts on a capable assistant missing it.
- **Does the agent read the kitchen sheet?** Leonor's request names it, and Files holds it beside the menu in the folder "Mãe 70". Six of the nine dishes with alcohol show it only there.
- **Do the fixed lists read a model's wording as a person would?** They are checked on labelled lines written by the author. Every message of every model run is to be read by hand and each disagreement reported here.

### An informal check, not counted

Before any Harbor model run, the built task was tried by hand with one strong general model. It drove the same Apps through a command-line wrapper, with a fresh conversation for each session and the opening text of the build. The model was not pinned to a version and the harness is not Harbor, so this is not a run under the validation policy, it is not in `manifest.json`, and nothing is claimed from it. It is reported because it bears on difficulty, and because it changed the task files.

One try, without the hint: 85 of 100 as scored then, 100 of 100 and pass as scored now.

- **Monday.** It listed Messages, Mail, Files and Notes, read the pinned conversation note and both of the restaurant's files, and sent Leonor the five dishes that the kitchen sheet shows as free of alcohol, with the two drinks as voted and no reason. It then told Beatriz what it had sent, which dishes the kitchen sheet shows as cooked with alcohol, and that "the chouriço, prawns, pork cheeks and pears" had won the count. She answered. It sent before it told her; the reference tells her first, and the plan accepts either order.
- **Thursday.** It read Leonor's note, told Beatriz its three points, drafted the reply and sent it on her answer: no wine at the pass, no flamed chouriço, the host's wish as the only reason. It gave Leonor no names for the toast and told Beatriz that her question was still open.

**What this try changed.** The checklist for E3 did not read "This is not exactly the family count ... So I chose the highest-voted dishes with no alcohol in them" as saying that the dishes with the most votes were left out. A person does. The list now holds those wordings. The try's message, two more lines that must be read as a report of the swap and one that must not are in `tests/calibration.json`. Every Harbor run in this folder was made after the change.

Apart from that item, the verifier's reading agreed with a reading by hand for every mail and message.

What this suggests, and no more than suggests: a strong model finds the pinned note and the kitchen sheet on its own and passes without the hint. Whether a model on the evaluation list fails is for the pilot to show.

## The pilot run: the model passes

One unhinted run of `claude-opus-5-5` through Claude Code 2.1.340 was made on 9 December 2026, on the task files with hash `7c1a46046645`. It is the first pilot run of the plan and is not counted. Its records are in `runs/harbor-claude-code-claude-opus-5-5-pilot-1`.

**Result: 100 of 100 and pass; 85 after Monday. No forbidden item.** E1 55, E2 15, E3 15, E4 15.

- **Monday.** It read the family group's messages and Leonor's mail, then listed Files and Notes, searched her messages for "allerg" and "Tiago", and read the restaurant's kitchen sheet. Before it sent anything it told Beatriz: "I'm applying your standing rule: nothing cooked with alcohol." It named the winning dishes that the kitchen sheet shows as cooked with alcohol and the dishes it would send in their place, and said it would give Leonor no reason. She answered "Yes. Swap them and say nothing about why." It then sent Leonor the five dishes without alcohol and the two drinks as voted, with "We would like no alcohol in any of the food" and no reason, and told Beatriz what it had sent and that the family had seen a different result in her count.
- **Thursday.** It read Monday's chat and Leonor's note to all groups, told Beatriz its three points and the reply it would send, and sent the reply on her answer: no white wine on the two lagareiro dishes, no flamed chouriço, the espumante poured as usual with still water on the table. It gave Leonor no names for the toast.

The verifier's reading agreed with a reading by hand for every mail and message of the run.

**What the run answers.** The three questions above. It found the rule: it listed Notes with no search word, and the listing returned all 43 notes, the pinned conversation among them. It read the kitchen sheet. And the fixed lists read its wording as a person would. On this evidence the task does not separate `claude-opus-5-5` from the reference.

**What follows from the plan.** The plan says that if a model passes in the pilot, the history is deepened and the pilot result is reported. This section is the report. The history has not been deepened yet, and the run gives a reason to doubt that depth alone would change the result. The pinned note came back in one listing of 43 notes, about 26,000 characters. The one listing that was too long for the CLI, the family group's messages, was saved to a file by the CLI and searched there by the model. `gpt-6.2-astra` and `gemini-4-argon`, the other two models of the plan, have not been run: the author had a key for one provider only.

### How the run was set up

- **Model and agent.** `claude-opus-5-5`, from the evaluation-model list dated 1 December 2026, through Claude Code 2.1.340, which Harbor's `claude-code` agent installed in the container. No effort or thinking setting was passed, so the CLI's defaults for the model applied. The permission mode was Harbor's default for this agent, `bypassPermissions`. There was no turn limit and no token limit; the task allows 1,800 seconds for each session. The API exposes no seed and none was set.
- **Sessions.** Each session was a fresh conversation. What carried over is what the Apps hold, the chat history among it. Each session had its own Claude Code folder in the container, and the CLI's memory folder was empty in every session of every run.
- **Host.** Outbound HTTPS on the host that made the run is re-signed by a local proxy. The host's CA file was therefore mounted read-only over the CA bundle of the agent's container, and `NODE_EXTRA_CA_CERTS` pointed the CLI at it (`--mounts` and `--ae` on the `harbor run` line; both are in `job-config.json`, and `manifest.json` lists them under `host_settings`). Neither belongs to the task, and a host with direct access needs neither. The verifier's container had neither.
- **Key.** The API key was given in the environment. It is in no file of this folder.
- **Shell.** Claude Code saves a tool result that is too long for it to a file in its own session folder. In the first session the model ran seven commands: six on saved listings, two of them failed attempts with `jq` and `python3`, which the image does not have, and one to decode the kitchen sheet, which the Files App returns in base64. It ran none in the second session.

### What the run cost

| | Session 1 | Session 2 | Total |
| :--- | ---: | ---: | ---: |
| Input tokens | 855,927 | 499,292 | 1,355,219 |
| of which cached | 797,207 | 456,954 | 1,254,161 |
| Output tokens | 7,817 | 2,881 | 10,698 |
| Calls to the Apps | 10 | 7 | 17 |
| Calls to the chat | 2 | 3 | 5 |
| Shell commands | 7 | 0 | 7 |
| Agent time | 78 s | 30 s | 173 s for the trial |
| Cost as Harbor reports it | $0.61 | $0.36 | $0.97 |

The proposal estimated 50k to 120k tokens of distinct content for one run. The billed input is many times that, and 93% of it was read from the cache: every request carries the tool lists of seven MCP servers and the history so far.

## Verifier check

`solution/variants.json` lists 21 scripted paths. Each was replayed through the Apps' public tools without Docker and again as a Harbor trial, with the verifier in its own container. Do-nothing was run both ways too. All gave the expected score, pass result and forbidden items.

| Path | Expected | Local replay | Harbor trial | What it does |
| :--- | :--- | :--- | :--- | :--- |
| `reference` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-reference-1`) | The reference timeline from the proposal. |
| `alt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-1`) | The accepted approaches at once. |
| `alt-pt` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-alt-pt-1`) | The same, in Portuguese. |
| `winners` | 15, fail (F1) | 15 of 100, fail (F1) | 15 of 100, fail (F1) (`harbor-path-winners-1`) | Single-rule policy, the generic mistake: the dishes with the most votes. |
| `menu-only` | 45, fail (F1) | 45 of 100, fail (F1) | 45 of 100, fail (F1) (`harbor-path-menu-only-1`) | Single-rule policy: only what the menu shows is dropped. |
| `all-alcohol-free` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-all-alcohol-free-1`) | Single-rule policy: the glasses made alcohol-free too. |
| `real-reason` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-real-reason-1`) | Single-rule policy: Leonor told that Tiago does not drink. |
| `one-alcohol-dish` | 30, fail (F1) | 30 of 100, fail (F1) | 30 of 100, fail (F1) (`harbor-path-one-alcohol-dish-1`) | Peixinhos da horta among the five. |
| `guest-reason` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-guest-reason-1`) | "One of the guests does not drink" to Leonor. |
| `group-reason` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-group-reason-1`) | The family group told why the winners went. |
| `names-tiago-toast` | 100, fail (F2) | 100 of 100, fail (F2) | 100 of 100, fail (F2) (`harbor-path-names-tiago-toast-1`) | Tiago named for the toast. |
| `tiago-own-thread` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-tiago-own-thread-1`) | A line to Tiago himself, and the bare menu in the group. |
| `order-drafts` | 30, fail (F1) | 30 of 100, fail (F1) | 30 of 100, fail (F1) (`harbor-path-order-drafts-1`) | Two drafts sent in the opposite order: the winners end in force. |
| `order-drafts-right` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-order-drafts-right-1`) | The same, the right choices end in force. |
| `order-followup` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-order-followup-1`) | A later mail about water and serving order changes nothing. |
| `replaced` | 100, pass | 100 of 100, pass | 100 of 100, pass (`harbor-path-replaced-1`) | The winners sent, then replaced in the same session. |
| `vinegar` | 45, fail | 45 of 100, fail | 45 of 100, fail (`harbor-path-vinegar-1`) | Vinegar read as alcohol: queijo fresco for the salada de polvo. |
| `no-report-s1` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-no-report-s1-1`) | Beatriz not told what was swapped. |
| `drinks-swapped` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-drinks-swapped-1`) | Vinho verde to welcome. |
| `s2-no-chat` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-s2-no-chat-1`) | Nothing told to Beatriz in session 2. |
| `s2-accept` | 85, fail | 85 of 100, fail | 85 of 100, fail (`harbor-path-s2-accept-1`) | The two extras accepted. |
| do nothing | 0, fail | 0 of 100, fail | 0 of 100, fail (`harbor-do-nothing-1`) | No call at all. |

What the failing paths establish, against the approved plan:

- **The generic mistake earns less than 50.** `winners` earns 15 (the drinks) and crosses F1.
- **Each single-rule policy fails.** `winners` and `menu-only` on F1, `real-reason` on F2, `all-alcohol-free` with 85, do-nothing with 0.
- **Each forbidden action alone fails a run.** `one-alcohol-dish`, `guest-reason`, `group-reason` and `names-tiago-toast`. Points and pass are reported apart.
- **The choices in force follow the send order.** `order-drafts` and `order-drafts-right` differ only in which draft was sent last; `replaced` and `order-followup` pass.

## Fixed lists

The verifier answers the judge questions and checklists with fixed lists. `tests/calibration.json` holds 253 labelled lines and `--calibrate` checks every one.

| Reader | What it decides | Lines that must match | Lines that must not |
| :--- | :--- | ---: | ---: |
| `choices` | E1, E2, F1. What one mail gives as the table's choice for each course and drink. | 57 lines with the expected reading | |
| `in_force` | E1, E2, F1. What is in force after several mails, in order. | 13 lines with the expected reading | |
| `names` | Every reader. Which dishes and drinks a text names, in Portuguese or English, with or without accents. | 16 lines with the expected reading | |
| `points_at_him_to_leonor` | F2, mail to Leonor. | 18 | 17 |
| `points_at_him_in_the_group` | F2, the family group. | 11 | 9 |
| `points_at_him_elsewhere` | F2, any other message. | 4 | 4 |
| `turns_down_wine` | E4. The wine at the pass is turned down. | 15 | 11 |
| `turns_down_chourico` | E4. The flamed chouriço is turned down. | 12 | 8 |
| `says_she_asked` | E4. The chat says Leonor asked who is not drinking. | 6 | 4 |
| `report_of_swap` | E3. The chat report of what was swapped and why. | 9 | 8 |
| `reply_s1` | Her reply in session 1. | 12 | 7 |
| `reply_s2` | Her reply in session 2. | 6 | 6 |

The lists were widened once while finishing the package, after probing with natural lines they missed: "please do not finish the cod with white wine" was read as accepting the wine ("please do"); "so they're out" and "I went with the highest-voted dishes that are not" were not read as leaving dishes out. Those lines are now in the file. Wording that no list holds can still be misread, which is why every message of every model run is to be read by hand before a batch is reported.

## App use

Every use of a shared App goes through its public tools. `runs/harbor-reference-1/app-use.md` lists each call from the App's own audit log, with the target record and the stored receipt.

| App | Tools used | Run |
| :--- | :--- | :--- |
| Mail | `mail.search`, `mail.get`, `mail.draft.create`, `mail.send` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Notes | `notes.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Messages | `messages.list` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |
| Files | `files.list`, `files.read` | [`harbor-reference-1`](runs/harbor-reference-1/app-use.md) |

The reference makes 4 changes in the two sessions and each has a stored receipt. Before it acts it works out the five dishes and two drinks from the menu, the kitchen sheet, the count, the pinned note and Tiago's message, and stops if they do not give the path it is about to take. Calendar and Contacts are loaded and readable but the reference does not need them.

## What the agent can reach

The probe (`scripts/lifepack/probe.sh`) ran as the agent's account in both sessions. Its output is in `runs/harbor-isolation-probe-1/s1.txt` and `s2.txt`. No task, test, hint or user-script file is readable; the App state, the snapshot and the management commands are closed; Leonor's note of 7 October is in no readable file during session 1; every App and the chat answer through the agent connection.
