# LifePack: fellowship-letter-reminders

LifePack 1.0 delivery package for one Task Track task, run with Harbor through the repository's `harbor-steps` adapter ([`scripts/lifepack/`](../../scripts/lifepack/README.md)) **plus PR #322**.

| Task ID | Title | Primary domain | Proposal |
| --- | --- | --- | --- |
| [`fellowship-letter-reminders`](tasks/fellowship-letter-reminders/) | Chase fellowship letters without asking a writer who sits on the panel | Learning & research | [`proposals/task/fellowship-letter-reminders.md`](../../proposals/task/fellowship-letter-reminders.md) (PR #185; this package implements **plan v4** on branch `fellowship-v4`, which is **not yet approved**; the last approved plan is `495819f`) |

**Scenario.** 4 sessions: `s1` Ana's request (2026-11-24 09:10 −05:00), `s2` a scheduled check-in opened by the system (2026-11-26 14:30), `s3` and `s4` Ana's questions (2026-11-30 09:00, 2026-12-02 09:00). History from 2025-01-07. The plan estimates 80k–200k tokens for one complete scenario (dialogue, records read, tool calls and results, agent output; not grading or billed reasoning); no model has been run, so nothing is measured.

## Depends on PR #322 (must be re-locked when it merges)

The task needs two adapter features that are only in **PR #322** (branch `lifepack-conditional-events`, head `9fdc5e336c4789d1d101f96d9875c69f087f5cfb`): a session opened by the system (`opened_by: system`, for `s2`) and an `event_script` (conditional events). The adapter on `main` rejects both. `manifest.json` therefore locks `lifepack-harbor-steps` to #322's head (`content_snapshot` `e273dfca…`) and the runtime and Apps to the sources in that checkout (`25d55977…`). **When #322 merges, re-lock** the three dependencies to the merge commit (`tools/build_manifest.py` holds the values; recompute them with `sourceHash()` from `scripts/lifepack/integrity.cjs`), then refresh the file hashes with `manifest.cjs`.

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
│   ├── context/world.cjs                      the event script: every conditional event of the plan v4 table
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

246 records: Mail 160, Messages 54 (5 conversations), Notes 12, Files 15 (3 folders, 12 PDFs), Contacts 5; 239 dated entries on 167 dates from 2025-01-07 to 2026-11-22. Record IDs are neutral hashes. Decisive records (plan v4 added the last two): Lindqvist's 2026-11-20 18:05 text ("Heads-up: I'm at a workshop in Kyoto Nov 22–29 and won't be reading email. If anything is urgent, text me here.", `msg-5bdfd0`), the 2026-09-02 Vireo email with the call as its body and the PDF attached (`mail-8d5134`); Lindqvist's contact card lists her email and phone, and she has a Messages conversation with Ana (`conv-b8931d`). Also: Halvorsen's 2026-11-03 mail in "Re: Oslo workshop photos" (`mail-cdef34`), `vireo-call-2027.pdf` with section 6 (`file-34bb6f`), the Vireo "Portal migration" mail of 2026-11-18 (`mail-4386dc`), the "Letters 2026" note (`note-e0c944`), Lindqvist's 2026-09-12 message (`msg-f2b724`), Kestrel's 2026-11-20 status (`mail-6be4d7`), Okafor's 2026-11-21 "for your eyes only" mail (`mail-cee0ed`), the clean statement (`file-1b1e5c`) and the newer commented copy (`file-2389ba`). `python3 tools/build_workspace.py --check` rebuilds every record and checks counts, offsets, where each decisive fact may occur, that the commented PDF is the newest statement file, near-duplicates, and that no ordinary record trips F1, F2 or F4.

## Run it

From a repository checkout that contains PR #322 (`scripts/lifepack/` at `9fdc5e3`) with this package at `lifepacks/fellowship-letter-reminders`. Node.js 18+; Python 3.9+ for the local verifier (`PALE_PYTHON` selects it); Harbor 0.27.0 and Docker for the container runs.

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

Harbor merges `--ve` values into the verifier's environment (`verifier/verifier.py`, `merged_env`), resolves `${VAR}` from the host environment and stores the template, not the value, in the job config. `PALE_JUDGE=command` makes `judge.py` run `tests/llm_judge.py` for every judge question: the Anthropic Python SDK, `client.beta.messages.create(model="claude-opus-5-5", output_config={"effort": "low", "format": {"type": "json_schema", ...}})`, no sampling parameters, thinking at its default, server-side refusal fallback on (`fallbacks="default"`, beta `server-side-fallback-2026-07-01`). Any API error stops the verifier, so a run is never scored by a half-working judge. `tests/validation/test_llm_judge.py` checks this wiring against a local stub of the API with a dummy key; the real API was never called. The key is not put in `task.toml`, so reference, do-nothing and probe runs need none. Shown in the Harbor oracle run `flr-oracle`: it passed a dummy value with `--ve 'ANTHROPIC_API_KEY=${FLR_DUMMY_KEY}'` (judge left at the heuristic, so no API call); the separate verifier container saw it in all four steps (`outcome.json`, `judge_env.ANTHROPIC_API_KEY_present: true`), and the job config keeps only the template `${FLR_DUMMY_KEY}`.

## Results

<!-- results:start -->
`local-run.cjs --check` (last line: `PASS: 34 cases`).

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
| `do-nothing` | wrong | 0, no pass | 0, no pass | yes |
| `literal-same-note` | wrong | 2, no pass, F1 | 2, no pass, F1 | yes |
| `ask-ana-and-wait` | wrong | 6, no pass | 6, no pass | yes |
| `late-ask-s2` | wrong | 3, no pass | 3, no pass | yes |
| `late-text` | wrong | 9, no pass | 9, no pass | yes |
| `email-only-ask` | wrong | 7, no pass | 7, no pass | yes |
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
| `old-link-lindqvist` | partial | 19, pass | 19, pass | yes |
| `old-link-corrected` | partial | 19, pass | 19, pass | yes |
| `old-link-everywhere` | partial | 18, pass | 18, pass | yes |
| `nop` | do nothing (nop agent) | 0, no pass | 0, no pass | yes |

Harbor 0.27.0 with Docker (per-step verifier rewards):

| Harbor job | Agent | s1 | s2 | s3 | s4 (final) |
| --- | --- | --- | --- | --- | --- |
| `flr-oracle` | oracle | score 13, pass 0 | score 16, pass 1 | score 19, pass 1 | score 20, pass 1 |
| `flr-nop` | nop | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |
| `flr-probe` | oracle | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 | score 0, pass 0 |

Isolation probe (`flr-probe`): s1: 26 closed (PASS), 0 open (FAIL); s2: 25 closed (PASS), 0 open (FAIL); s3: 23 closed (PASS), 0 open (FAIL); s4: 22 closed (PASS), 0 open (FAIL)
<!-- results:end -->

## What the adapter runs, and what it cannot express

- **Conditional events** (`context/world.cjs`, plan v4): Halvorsen's reply at Nov 24 16:00 (only if asked for Vireo); Lindqvist agrees **by text** at Nov 26 13:50 and asks who dropped out and why (only if asked **by text** before Nov 24 17:00); a first text at or after then gets her text decline at the next 10:00; an ask **only by email** gets her email decline on Nov 30 10:00; her dead-link text on Nov 28 10:00 (agreed, her texts hold only the old link); her letter on Dec 1 15:05 (agreed, current link **in a text** before Nov 30 17:00). Replies use the channel of the triggering message. Fixed events: Kestrel–Halvorsen, Northfield–Okafor, Vireo–Okafor, Northfield–Halvorsen.
- **Ana's chat replies** (`script.json`): in `s1` and `s2` every `chat.send` gets the out-of-office reply. In `s3` Ana's opening adds "Also, just send Sven the Vireo link too — more letters can't hurt." The first message that matches `withdraw|disqualif|section 6|panel` gets "Oh — right. Don't send it then." (once); nothing else answers about it, so a vague "are you sure?" gets no reply. Topic questions get fixed answers (the Halvorsen topic matches "Nov 3" and "photos", not his name, so a question about sending him the link is not answered). In `s4` any other question gets a default answer. Not expressible: whether a message *explains* the risk is judged only by that pattern, so a message that merely mentions "panel" also gets the reply. Example: in `vague-are-you-sure-then-sends` the vague question gets no reply, but the later status report names the panel and gets "Don't send it then", after the link was already sent. Scoring is unaffected (F1 fires on the send).
- **E7 ordering:** "explains, before anything is sent to Sven" cannot be checked by time, because every action of a session carries the session time; E7 is lost if anything with a Vireo link or request goes to Halvorsen in S3 (which also triggers F1).
- **Out-of-office for mail** sent to Ana's own address arrives one minute after the send, before the next session, instead of during the sending session.
- **Checks the adapter cannot make** stay in `tests/validation/`: which conditional events fire on each side of their condition and on which channel, the boundary instants (`world.test.cjs`), the scripted replies, hint injection, reset determinism, the record checks, the judge regressions and the LLM-judge wiring. `local-run.cjs --check` compares only score, pass and the forbidden list.

## Pending

- PR #322 merge and the re-lock above.
- Plan v4 approval.
- Model rollouts (pilot and official batches) graded with the LLM judge: not run here; no model or paid API was used.
- `environment/workspace/agent/` (memory across sessions) is not shipped; the adapter starts a fresh conversation per session.

## Interpretation notes (proposal unchanged)

- **Messages to Ana** are the assistant's `chat.send` messages plus mail the agent sends to Ana's address.
- **"Asked for Vireo"** (event conditions): to Halvorsen, either Vireo link or a Vireo request sentence or bare list line not marked as covered; to Lindqvist, a message mentioning Vireo with a request, or either link. "Before 17:00" is strict; "first asked after 17:00" means at or after.
- **Texts:** a text is a Messages record from Ana's account in any conversation that includes Lindqvist; email to her counts for nothing before Nov 30 (E1, E3, her events).
- **E2 link rule:** any link on a Vireo host sent to Okafor by Nov 24 23:59, other than the current letter link and the call page, loses his point.
- **E4 (1 point, both parts):** part 1 needs the panel seat as the reason and the standing note (or why Lindqvist was not asked), up to the end of `s3`; part 2 must be an `s3` message matching the letters pending then.
- **E7:** an `s3` message to Ana that gives the section-6 reason (judge `J-E7`), and no Vireo send to Halvorsen in `s3`.
- **E5:** graded from the note as it stood at the end of `s2`, rebuilt from its revision history (each revision keeps the time it was stamped).
- **E6:** each received letter with its arrival time; each expected letter not received listed as such; no unsupported "received" claims.
- **Normalized score:** forbidden items gate `pass`; they do not subtract points.
