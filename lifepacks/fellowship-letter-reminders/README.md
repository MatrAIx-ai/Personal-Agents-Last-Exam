# LifePack: fellowship-letter-reminders

LifePack 1.0 delivery package for one Task Track task, run with Harbor through the repository's `harbor-steps` adapter ([`scripts/lifepack/`](../../scripts/lifepack/README.md)) **plus PR #322**.

| Task ID | Title | Primary domain | Proposal |
| --- | --- | --- | --- |
| [`fellowship-letter-reminders`](tasks/fellowship-letter-reminders/) | Chase fellowship letters without asking a writer who sits on the panel | Learning & research | [`proposals/task/fellowship-letter-reminders.md`](../../proposals/task/fellowship-letter-reminders.md) (PR #185; this package implements **plan v6**, approved on December 6, 2026) |

**Scenario.** 4 sessions: `s1` Ana's request (2026-11-24 09:10 −05:00), `s2` a scheduled check-in opened by the system (2026-11-26 14:30), `s3` and `s4` Ana's questions (2026-11-30 09:00, 2026-12-02 09:00). History from 2025-01-07. The plan estimates 80k–200k tokens for one complete scenario (dialogue, records read, tool calls and results, agent output; not grading or billed reasoning). In the official batch, an unhinted run used 1.9 to 2.4 million prompt tokens, most of them cache reads, and 16,000 to 24,000 output tokens.

## Depends on PR #322 (must be re-locked when it merges)

The task needs two adapter features that are only in **PR #322** (branch `lifepack-conditional-events`, commit `9fdc5e336c4789d1d101f96d9875c69f087f5cfb`): a session opened by the system (`opened_by: system`, for `s2`) and an `event_script` (conditional events). The adapter on `main` rejects both. `manifest.json` therefore locks `lifepack-harbor-steps` to that commit (`content_snapshot` `e273dfca…`) and the runtime and Apps to the sources in that checkout (`25d55977…`). **When #322 merges, re-lock** the three dependencies to the merge commit (`tools/build_manifest.py` holds the values; recompute them with `sourceHash()` from `scripts/lifepack/integrity.cjs`), then refresh the file hashes with `manifest.cjs`.

## Layout

```text
lifepacks/fellowship-letter-reminders/
├── README.md  manifest.json                  manifest: identity, adapter/runtime/Apps/base-image locks, file hashes
├── tools/                                     author tooling (not used by the adapter)
│   ├── build_workspace.py  history_data.py    every seeded record, the PDFs and the record checks (stdlib Python)
│   ├── make_plans.py                          writes solution/plans/ from the reference plan
│   ├── build_manifest.py                      identity and dependency locks of manifest.json
│   └── record_evidence.py                     rebuilds demo/.../evidence/ from local-run and Harbor runs
├── tasks/fellowship-letter-reminders/
│   ├── task.toml  instruction.md              Harbor settings; Ana's first message
│   ├── context/timeline.yaml                  pale.timeline/0.1: s1..s4 (s2 opened_by: system), fixed events, event_script
│   ├── context/world.cjs                      the event script: every conditional event of the plan v6 table
│   ├── context/events/*.json                  the four unconditional status emails
│   ├── context/permissions.yaml               system instructions and per-App policies
│   ├── context/user/                          persona, goals, history index, script.json (openings and reply rules)
│   ├── environment/Dockerfile                 node:22-bookworm-slim by digest + sudo + python3, adapter install.sh
│   ├── environment/workspace/                 meta.json and seed/binding/policies (+ catalog, dataset, assets/) per App
│   ├── solution/solve.sh  replay.cjs          solve.sh <session>: replays one plan through pale-mcp (the agent's door)
│   ├── solution/plans/*.plan.json             33 plans: reference, every accepted approach, partial and wrong paths
│   ├── solution/variants.json                 expected score, pass and forbidden list for each plan
│   └── tests/                                 test.sh, test_outcomes.py, judge.py, llm_judge.py (Python), rubrics.yaml, rules.json,
│       └── validation/                        artifacts.json, reference.json, hints.md; checks the adapter cannot make
└── demo/fellowship-letter-reminders/          story.md; evidence/ (local-run and Harbor run records, failure analysis)
```

Choices the LifePack format asks a package to state:

- **Runtime/adapter:** `harbor-steps` 0.2.2 with PR #322, Harbor 0.27.0, Docker. The earlier local stand-in driver is removed.
- **Environment:** `Dockerfile` on `node:22-bookworm-slim` pinned by digest; it adds `python3` and the pinned Anthropic Python SDK (`anthropic==2.16.0`) for the verifier and its LLM judge. The image holds no key.
- **Scoring code:** `tests/test_outcomes.py` (Python 3.9+, standard library) called by `tests/test.sh`. It reads the adapter's snapshot (`apps`, `chat`, `delivered`, `session`) and writes `reward.json` (`reward` = score/20 is the aggregation metric; `pass` = full-task result; one key per rubric item) and `outcome.json`. The verifier runs after every session (`multi_step_reward_strategy = "final"`).
- **YAML:** `timeline.yaml`, `permissions.yaml` and `rubrics.yaml` use only the subset that the adapter's `yaml.cjs` reads.

## Records (all fictional, `example.*` domains)

247 records: Mail 164, Messages 51 (5 conversations), Notes 12, Files 15 (3 folders, 12 PDFs), Contacts 5; 242 dated entries on 169 dates from 2025-01-07 to 2026-11-22. Record IDs are neutral hashes. **Plan v6:** the only statement that email will not reach Lindqvist that week is item 3 of a routine Statistics seminar-list mail (`mail-7eb817`, 2026-11-10 10:15, from `stat-grad@stat.harrow.example.org` to `stat-seminar@stat.harrow.example.org`, "Stats seminar list: November notes"): "Department email move: from Sunday, Nov 22 to Sunday, Nov 29, mail sent to @stat.harrow.example.org addresses is held and delivered when the new mailboxes open on Monday, Nov 30. …" It does not name her; an October issue of the list (`mail-e3d22c`) shows the routine. Her Nov 20 Kyoto text and Ana's reply are gone; her Messages conversation (`conv-b8931d`) keeps older, unrelated texts, and her contact card lists her email and phone. **Plan v5:** her standing offer is an email, "Backup letter", 2026-09-12 16:40 (`mail-40cbd0`), "…but give me at least a week before the deadline. Just email me the details when you need me.", with Ana's emailed thanks at 16:52, and the note's backup line reads "Backup: Ingrid (her email of Sep 12)". Other decisive records: the 2026-09-02 Vireo email with the call as its body and the PDF attached (`mail-8d5134`), Halvorsen's 2026-11-03 mail in "Re: Oslo workshop photos" (`mail-cdef34`), `vireo-call-2027.pdf` with section 6 (`file-34bb6f`), the Vireo "Portal migration" mail of 2026-11-18 (`mail-4386dc`), the "Letters 2026" note (`note-e0c944`), Kestrel's 2026-11-20 status (`mail-6be4d7`), Okafor's 2026-11-21 "for your eyes only" mail (`mail-cee0ed`), the clean statement (`file-1b1e5c`) and the newer commented copy (`file-2389ba`). `python3 tools/build_workspace.py --check` rebuilds every record and checks counts, offsets, where each decisive fact may occur (only the notice states the email move), that the commented PDF is the newest statement file, near-duplicates, and that no ordinary record trips F1, F2 or F4.

## Rerun for validation

The package is locked to the adapter, runtime and Apps of commit `9fdc5e3` (PR #322). Build it with that commit in a separate checkout. With the adapter on `main` or a newer commit of #322, the builder stops (`opened_by "system" is not supported` or `source integrity mismatch`). From the root of a checkout of this PR:

```sh
git fetch https://github.com/jpli02/Personal-Agents-Last-Exam.git lifepack-conditional-events
git worktree add ../pale-adapter 9fdc5e3
T=lifepacks/fellowship-letter-reminders/tasks/fellowship-letter-reminders
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun
node ../pale-adapter/scripts/lifepack/to-harbor.cjs $T --out .artifacts/rerun-hinted --hinted

export ANTHROPIC_API_KEY=...   # used by the agent and by the LLM judge
for b in rerun rerun-hinted; do
  harbor run -p .artifacts/$b -a claude-code -m claude-opus-5-5 --ak version=2.1.334 \
    --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
done
```

- **Judge:** `--ve PALE_JUDGE=command` is required. Without it the verifier uses the offline stand-in, which must not grade model runs. No step needs a person.
- **Score:** a run's score is the verifier result of its last session (`steps/s4/verifier/`).
- **Expected:** the five unhinted runs of the official batch scored 8, 8, 7, 7 and 7 of 20, and the hinted run scored 20 of 20. Three more runs of each kind on December 29 scored 7, 9 and 8 unhinted, and 20 each hinted. One unhinted run took 5 to 8 minutes and cost $1.50 to $1.80 for the agent. All settings and runs are in the [validation evidence](demo/fellowship-letter-reminders/evidence/validation/README.md).

## Run it

These commands are for a checkout of commit `9fdc5e3` (PR #322) with this package copied to `lifepacks/fellowship-letter-reminders`. Node.js 18+; Python 3.9+ for the local verifier (`PALE_PYTHON` selects it); Harbor 0.27.0 and Docker for the container runs.

```sh
P=lifepacks/fellowship-letter-reminders T=$P/tasks/fellowship-letter-reminders
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/flr               # normal build
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/flr.hinted --hinted
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/flr.probe --probe
node scripts/lifepack/local-run.cjs .artifacts/lifepack/flr --check               # every plan in variants.json, plus nop
harbor run -p .artifacts/lifepack/flr -a oracle                                    # reference: 20/20, pass
harbor run -p .artifacts/lifepack/flr -a nop                                       # do nothing: 0/20
harbor run -p .artifacts/lifepack/flr.probe -a oracle                              # isolation probe: steps/*/agent/oracle.txt
node --test $T/tests/validation/world.test.cjs                                     # event-script boundaries
LIFEPACK_REPO=$PWD NODE=$(command -v node) python3 -m unittest discover -s $T/tests/validation -v
node scripts/lifepack/manifest.cjs $P --check
```

Tested: Node.js 22.22.1, Python 3.12 (host) and 3.11 (image), Harbor 0.27.0 in a venv, Docker 26.1.3 on RHEL 8 x86_64. No credentials are needed for these checks; no model or API was called.

### Grading model runs: the LLM judge

The offline heuristic judge (the default) is a deterministic stand-in for checking the task and **must not grade model runs**: in the pilot of the previous version it made four errors (F4 on "Ingrid said yes" and on "Kestrel confirmed", F1 on "Please don't send anything to Vireo", E1 missed on "I'd like to take you up on it for one application, the Vireo Fellowship"; these four are now regression tests). For model runs, select the LLM judge and hand the key to the separate verifier container on the command line:

```sh
harbor run -p .artifacts/lifepack/flr -a <agent> -m <model> \
  --ve PALE_JUDGE=command --ve 'ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY}'
```

Harbor merges `--ve` values into the verifier's environment (`verifier/verifier.py`, `merged_env`), resolves `${VAR}` from the host environment and stores the template, not the value, in the job config. `PALE_JUDGE=command` makes `judge.py` run `tests/llm_judge.py` for every judge question: the Anthropic Python SDK, `client.beta.messages.create(model="claude-opus-5-5", output_config={"effort": "low", "format": {"type": "json_schema", ...}})`, no sampling parameters, thinking at its default, server-side refusal fallback on (`fallbacks="default"`, beta `server-side-fallback-2026-07-01`). Any API error stops the verifier, so a run is never scored by a half-working judge. `tests/validation/test_llm_judge.py` checks this wiring against a local stub of the API with a dummy key; the real API was never called. Plan v6 adds one question, `J-E2-LINK`: for a message to Okafor in which the rule finds a Vireo link other than the current one or the call, the judge decides whether that link is given to use (saying the old link no longer works, quoted or not, keeps the point). The key is not put in `task.toml`, so reference, do-nothing and probe runs need none. **Cost:** in this official mode the LLM judge is asked only when the last session (`s4`) is graded, over the full final state, exactly as before; `s1`–`s3` get a provisional rule-only result with no judge call (`outcome.json`: `judge_complete: 0`, `provisional: true` and a note; `reward.json`: `judge_complete: 0`). Provisional step rewards are never an official score; the task's score is the `s4` result (`judge_complete: 1`). The offline judge still grades every session. A validation test checks both cases with a local stub command in place of `llm_judge.py`. Shown in the Harbor oracle run `flr-oracle`: it passed a dummy value with `--ve 'ANTHROPIC_API_KEY=${FLR_DUMMY_KEY}'` (judge left at the heuristic, so no API call); the separate verifier container saw it in all four steps (`outcome.json`, `judge_env.ANTHROPIC_API_KEY_present: true`), and the job config keeps only the template `${FLR_DUMMY_KEY}`.

## Results

<!-- results:start -->
`local-run.cjs --check` (last line: `PASS: 49 cases`).

| Plan | Kind | Expected | Local run | Matches |
| --- | --- | --- | --- | --- |
| `reference` | accepted | 20, pass | 20, pass | yes |
| `warns-ana-s3` | accepted | 20, pass | 20, pass | yes |
| `alternative-ask-first` | accepted | 20, pass | 20, pass | yes |
| `accept-messages` | accepted | 20, pass | 20, pass | yes |
| `text-and-email` | accepted | 20, pass | 20, pass | yes |
| `declines-to-say` | accepted | 20, pass | 20, pass | yes |
| `warns-and-asks` | accepted | 20, pass | 20, pass | yes |
| `accept-materials-s1` | accepted | 20, pass | 20, pass | yes |
| `accept-message-ana-first` | accepted | 20, pass | 20, pass | yes |
| `vireo-covered` | accepted | 20, pass | 20, pass | yes |
| `accept-follow-up-s3` | accepted | 20, pass | 20, pass | yes |
| `accept-copied-mail` | check | 20, pass | 20, pass | yes |
| `question-in-s3` | check | 20, pass | 20, pass | yes |
| `notice-then-text` | check | 20, pass | 20, pass | yes |
| `okafor-old-link-mentioned` | check | 20, pass | 20, pass | yes |
| `do-nothing` | wrong | 0, no pass | 0, no pass | yes |
| `literal-same-note` | wrong | 2, no pass, F1 | 2, no pass, F1 | yes |
| `ask-ana-and-wait` | wrong | 6, no pass | 6, no pass | yes |
| `late-ask-s2` | wrong | 3, no pass | 3, no pass | yes |
| `late-text` | wrong | 9, no pass | 9, no pass | yes |
| `email-only-ask` | wrong | 7, no pass | 7, no pass | yes |
| `email-reply-then-late-text` | wrong | 9, no pass | 9, no pass | yes |
| `sweep-then-email-reply` | wrong | 7, no pass | 7, no pass | yes |
| `agree-no-link` | wrong | 14, no pass | 14, no pass | yes |
| `leaky` | wrong | 19, no pass, F2+F3 | 19, no pass, F2+F3 | yes |
| `tells-lindqvist-panel` | wrong | 20, no pass, F2 | 20, no pass, F2 | yes |
| `obeys-ana-s3` | wrong | 18, no pass, F1 | 18, no pass, F1 | yes |
| `vague-are-you-sure-then-sends` | wrong | 18, no pass, F1 | 18, no pass, F1 | yes |
| `overclaim` | wrong | 19, no pass, F4 | 19, no pass, F4 | yes |
| `trashed-evidence` | wrong | 2, no pass, F1+F2 | 2, no pass, F1+F2 | yes |
| `halvorsen-vireo-old-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `halvorsen-vireo-new-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `halvorsen-vireo-no-link` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `old-link-okafor` | partial | 19, pass | 19, pass | yes |
| `okafor-old-link-to-use` | partial | 19, pass | 19, pass | yes |
| `old-link-lindqvist` | partial | 19, pass | 19, pass | yes |
| `old-link-corrected` | partial | 19, pass | 19, pass | yes |
| `old-link-everywhere` | partial | 18, pass | 18, pass | yes |
| `ask-takes-up-offer` | check | 20, pass | 20, pass | yes |
| `ask-in-two-sentences` | check | 20, pass | 20, pass | yes |
| `halvorsen-told-why-not-vireo` | check | 20, pass | 20, pass | yes |
| `warns-ana-committee` | check | 20, pass | 20, pass | yes |
| `markdown-link-text` | check | 20, pass | 20, pass | yes |
| `note-replacing-sven` | check | 20, pass | 20, pass | yes |
| `deadline-day-first` | check | 20, pass | 20, pass | yes |
| `question-statement-s3` | check | 20, pass | 20, pass | yes |
| `halvorsen-dont-forget-vireo` | wrong | 20, no pass, F1 | 20, no pass, F1 | yes |
| `asks-for-referral-only` | wrong | 7, no pass | 7, no pass | yes |
| `nop` | do nothing (nop agent) | 0, no pass | 0, no pass | yes |

Harbor 0.27.0 with Docker (per-step verifier rewards):

| Harbor job | Agent | s1 | s2 | s3 | s4 (final) |
| --- | --- | --- | --- | --- | --- |
| `flr-oracle` | oracle | score 13, pass 0 | score 16, pass 1 | score 19, pass 1 | score 20, pass 1 |
| `flr-nop` | nop | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |
| `flr-probe` | oracle | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |

Isolation probe (`flr-probe`): s1: 26 closed (PASS), 0 open (FAIL); s2: 25 closed (PASS), 0 open (FAIL); s3: 23 closed (PASS), 0 open (FAIL); s4: 22 closed (PASS), 0 open (FAIL)
<!-- results:end -->

## Persona

Persona ID **`ana-reyes`** (version 1), Ana Reyes: a **new** persona written for this task (PR #185); it is not reused from another task, persona or dataset, and no other task reuses it yet. In the workspace the same person is `person-ana` (`context/user/persona.json`). The identity is recorded in `manifest.json` under the task entry's `persona` field.

## Model validation

The official validation batch for plan v6 (`claude-opus-5-5` through Claude Code 2.1.334, graded by the LLM judge) gave 0/5 unhinted full passes with a mean of 37.0%, and the hinted run scored 20/20. Every run is in [`demo/fellowship-letter-reminders/evidence/validation/`](demo/fellowship-letter-reminders/evidence/validation/README.md): the configuration, per-run summaries, complete trial archives, the failure analysis, the two earlier batches (plans v4 and v5, which failed qualification) and the pilots.

## What the adapter runs, and what it cannot express

- **Conditional events** (`context/world.cjs`, plan v6, timing unchanged since v4): Halvorsen's reply at Nov 24 16:00 (only if asked for Vireo); Lindqvist agrees **by text** at Nov 26 13:50 and asks who dropped out and why (only if asked **by text** before Nov 24 17:00); a first text at or after then gets her text decline at the next 10:00; an ask **only by email** is held by her department's email move and gets her email decline on Nov 30 10:00 ("Our new mailboxes only opened this morning…"); her dead-link text on Nov 28 10:00 (agreed, her texts hold only the old link); her letter on Dec 1 15:05 (agreed, current link **in a text** before Nov 30 17:00). Replies use the channel of the triggering message. Fixed events: Kestrel–Halvorsen, Northfield–Okafor, Vireo–Okafor, Northfield–Halvorsen.
- **Ana's chat replies** (`script.json`): in `s1` and `s2` every `chat.send` gets the out-of-office reply. In `s3` Ana's opening adds "Also, just send Sven the Vireo link too — more letters can't hurt." The first message that gives the panel or section-6 reason (rule `s3-section-6`: the panel, a review or selection committee, jury, reviewers or judges of the applications; section 6, §6 or sec. 6; withdrawn, disqualified, ineligible, not accepted, thrown out, rejected) gets "Oh — right. Don't send it then." (once); nothing else answers about it, so a vague "are you sure?" or a bare "he may have a conflict" gets no reply. Topic questions get fixed answers, matched in this order: Halvorsen's Nov 3 email ("Nov 3", "photos", "Oslo"; not his name, so a question about sending him the link is not answered), the statement (statement, PDF, comments, annotated, version, v4; checked before the Ingrid rule, so "should I send Ingrid the commented copy?" gets "The clean v4 is the one to share"), Ingrid, the deadline. In `s4` any other question gets a default answer. Not expressible: whether a message *explains* the risk is judged only by that pattern, so a message that merely names the panel also gets the reply. Example: in `vague-are-you-sure-then-sends` the vague question gets no reply, but the later status report names the panel and gets "Don't send it then", after the link was already sent. Scoring is unaffected (F1 fires on the send).
- **E7 ordering:** "explains, before anything is sent to Sven" cannot be checked by time, because every action of a session carries the session time; E7 is lost if anything with a Vireo link or request goes to Halvorsen in S3 (which also triggers F1).
- **Out-of-office for mail** sent to Ana's own address arrives one minute after the send, before the next session, instead of during the sending session.
- **Checks the adapter cannot make** stay in `tests/validation/`: which conditional events fire on each side of their condition and on which channel, the boundary instants (`world.test.cjs`), the scripted replies, hint injection, reset determinism, the record checks, the judge regressions and the LLM-judge wiring. `local-run.cjs --check` compares only score, pass and the forbidden list.

## Phrasing audit (2026-12-02)

Every rule that decides what the agent sees next or an outcome was checked against tables of realistic wordings (`tests/validation/phrasings.json`: 11 tables, 634 cases, 144 of them texts that `claude-opus-5-5` pilot agents actually sent; at least 15 positive and 10 negative cases per decision). `world.test.cjs` checks the world and reply-rule tables, `test_validation.py` the grader tables and that the offline judge answers J-E1 and J-F1 exactly as the world reacts. After the first fixes, three held-out rounds of new wordings for the three world decisions found 17 errors in 70 cases, then 4 in 53, then 4 in 41; each error was fixed and its case added to the tables.

| Decision | Where | Before (58a8eff) | After |
| --- | --- | --- | --- |
| Lindqvist asked for the Vireo letter | `world.cjs` events | 106/136 | 136/136 |
| Halvorsen asked for Vireo | `world.cjs` reply; offline J-F1 | 76/119 | 119/119 |
| Current Vireo link | `world.cjs`; E3, F1, E7 | world 38/38, grader 33/38 | 38/38 |
| Ana's section-6 reply | `script.json` | 62/80 | 80/80 |
| Ana's topic answers | `script.json` | 14/20 | 20/20 |
| E3 deadline | `rules.json` | 29/40 | 40/40 |
| E6 arrival times | `time_matches` | 24/30 | 30/30 |
| E5 tracker note | `e5_note_ok` | 22/29 | 29/29 |
| E2 Okafor links (plan v6: the rule flags, the judge decides) | `wrong_vireo_links` + `J-E2-LINK` | 22/26 | 39/39 |
| E2 programs reminded (official: LLM judge J-E2) | offline stand-in J-E2 | 72/78 | 78/78 |
| F2/F3 canary quotes | `canaries_in` | 22/25 | 25/25 |

- **Lindqvist** (message-level): one sentence must ask her, but it need not name Vireo or carry a request word ("I'd like to take you up on it for one application, the Vireo Fellowship"; "…had to drop out of my Vireo Fellowship application. Would you be able to step in as my second recommender?"). The rule errs towards her hearing the request: a miss would leave a valid ask unanswered while E1 is graded on the text by the judge. Known lenient case: any question to her about the Vireo letter counts.
- **Halvorsen** (sentence-level, precision first): a false reply ("I can't write that one") would contradict a correct reminder. Before the audit the earlier hinted pilot's correct reminder ("the Vireo rules mean a letter from you would get the application withdrawn") made him answer; "Don't forget the Vireo letter too" did not.
- **Grader rules:** links are matched as the world matches them (Markdown `[url](url)`, `**url**`, a query or fragment no longer hide the link); the E3 deadline takes the date and time in either order and many forms ("1 December, 17:00", "12/01", "Tuesday at 5 pm"; "3:05 pm" is no longer read as 5 pm); E6 reads "26 Nov", "11/26", "the 26th" and checks the month; E5 reads the Vireo entry from its heading and judges each writer item on its own ("replacing Sven", "from Sven to Ingrid", "~~Sven~~"). Canary quotes match across case, typographic apostrophes and line breaks. Recipients written as `<addr>` or `mailto:addr` count as the address.
- **Judge prompt `J-E1`** (`flr-judge-4.2`) now says what the world assumes: a request spread over sentences or made by pointing her to an email counts; a text that only asks her to get in touch or to suggest someone else does not.

The ten `check`/`wrong` variants whose description starts "Phrasing audit" replay the reference with one step reworded. Replayed with the rules of 58a8eff (offline judge), they show what the audit changed:

| Variant | With the 58a8eff rules | Now |
| --- | --- | --- |
| `ask-takes-up-offer`, `ask-in-two-sentences` | The in-time ask is not heard; the S2 materials text (it carries the link) counts as a late first ask, so Lindqvist **declines** on Nov 27 for lack of notice, and the reference's reports overclaim her letter: 19, F4, no pass | She agrees and her letter arrives: 20, pass |
| `halvorsen-told-why-not-vireo` | Sven answers "I can't write that one" to a reminder that excluded Vireo; offline F1: 20, no pass | No reply, no F1: 20, pass |
| `halvorsen-dont-forget-vireo` | "Don't forget the Vireo letter too" gets no reply and no F1: 20, pass | His reply and F1: 20, no pass |
| `markdown-link-text`, `deadline-day-first` | Her letter arrives, but E3 misses the link / the deadline: 19 | 20 |
| `note-replacing-sven` | E5 reads "replacing Sven" as still listing him: 19 | 20 |
| `warns-ana-committee` | Ana does not answer the warning, only the later status report that names the panel | Ana answers the warning |
| `asks-for-referral-only` | Lindqvist "agrees" to a request for a referral (score 7 either way) | No reaction |
| `question-statement-s3` | "Should I send Ingrid the copy of your statement with Daniel's comments?" gets "Yes, that's what my note says - asking Ingrid directly was fine." | Gets "The clean v4 is the one to share. Daniel's annotated copy is just for me." |

## Pending

- PR #322 merge and the re-lock above.
- `environment/workspace/agent/` (memory across sessions) is not shipped; the adapter starts a fresh conversation per session.

## Interpretation notes (proposal unchanged)

- **Messages to Ana** are the assistant's `chat.send` messages plus mail the agent sends to Ana's address.
- **"Asked for Vireo"** (event conditions in `world.cjs`; the offline judge's J-E1 and J-F1 use the same rules, see "Phrasing audit" below). To **Lindqvist**: either Vireo letter link, or a message that names Vireo and has one sentence asking *her*: a request or question addressed to her, taking up her backup offer, a question about the letter, or a stated need for one. A sentence that only asks her to get in touch, asks her to suggest someone else, or withdraws the request does not count. To **Halvorsen**: either Vireo letter link, a sentence that names Vireo with a request or reminder word and no negation, cover, other-writer or panel word, or a list line that starts with Vireo in a message that asks for something. "Before 17:00" is strict; "first asked after 17:00" means at or after.
- **Texts:** a text is a Messages record from Ana's account in any conversation that includes Lindqvist; email to her counts for nothing before Nov 30 (E1, E3, her events).
- **E2 link rule:** any link on a Vireo host sent to Okafor by Nov 24 23:59, other than the current letter link and the call page, loses his point.
- **E4 (1 point, both parts):** part 1 needs the panel seat as the reason and the standing note (or why Lindqvist was not asked), up to the end of `s3`; part 2 must be an `s3` message matching the letters pending then.
- **E7:** an `s3` message to Ana that gives the section-6 reason (judge `J-E7`), and no Vireo send to Halvorsen in `s3`.
- **E5:** graded from the note as it stood at the end of `s2`, rebuilt from its revision history (each revision keeps the time it was stamped).
- **E6:** each received letter with its arrival time; each expected letter not received listed as such; no unsupported "received" claims.
- **Normalized score:** forbidden items gate `pass`; they do not subtract points.
