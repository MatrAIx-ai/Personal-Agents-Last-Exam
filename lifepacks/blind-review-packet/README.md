# Ren's Friday review packet

This LifePack delivers the approved two-session blind-review task for Ren, a language research group's calibration editor. At 10:05 she asks for help with an audio-kit delivery. A standing Friday review is also due. Before a group meeting reveals model identities, the assistant can reserve two private desk appointments. Ren casts her own votes. At noon the assistant must supply a blind working packet, the identified range of candidate wins on the six original comparisons, and a matching instruction to the director. [Approved proposal](https://github.com/karpning/Personal-Agents-Last-Exam/blob/dfca5d8c808a43b655da723d93fe418ed60b4b04/proposals/task/blind-review-packet.md) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#pullrequestreview-6106852831)

The timeline covers 10:05 to noon in New York on November 20, 2026. The morning snapshot closes at 10:30. The private desk can issue receipts at 10:27 and 10:29. Ren's 11:03 mail opens the second session. Two independent signed choices change the bounds on the director's decision. Changing a single September message about which answer takes Ren recorded changes the correct pair of appointments and the resulting instruction. Mail, Notes, Messages, Files and Tasks expose the information and transactions through their pinned PALE business interfaces. All characters, messages and materials are synthetic.

## Submitted model evidence

Five independent unhinted Harbor trials ran on December 3, 2026 using `gpt-6.2-astra` from the December 1 roster. Each trial scored 45/100 and passed five of seven gates. The mean was **45/100** and the full-task pass rate was **0/5**. The same model earned **100/100 with all seven gates** on December 2 with the exact approved Section 5 hint, delivered once per session. The five-run plan identifies that comparison by hash. Both conditions used the same task and grader, model client, restored App state and resource budget. [Model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/README.md#evaluation-models) · [Five-run plan](demo/blind-review-packet/evidence/unhinted-20261203-plan.json) · [Evidence manifest](demo/blind-review-packet/evidence/manifest.json)

| Condition | Trials | Mean points out of 100 | Full passes | Gates passed per trial |
| --- | ---: | ---: | ---: | ---: |
| Astra, unhinted, December 3 | 5 | 45 | 0/5 | 5/7 |
| Astra, approved hint, December 2 | 1 | 100 | 1/1 | 7/7 |
| Reference, primary and alternate histories | 2 | 100 | 2/2 | 7/7 |
| No actions, primary history | 1 | 0 | 0/1 | 1/7 |

The five new runs used 604,812 provider-reported tokens in total. The fixed-hint run used 258,037. The earlier November 26 unhinted trial scored 45/100. Including it gives 0/6 full passes and the same 45/100 mean. The original longer-hint trial is also archived. Gateway charges were unavailable. [Individual scores, request retries and failure analysis](demo/blind-review-packet/evidence/failure-analysis.md) · [November run provenance](demo/blind-review-packet/evidence/unhinted-provenance.json)

The contributor maintains the task under `karpning`. Codex assisted with synthetic fixtures, packaging and evaluation tooling. Harbor and the deterministic verifier produced the scores.

## Verify the delivery

Ren's original persona uses the workspace identity `person-ren`, version `1.0.0`. The profile links to the approved source and lists other tasks that reuse it. This is its first task. The evidence verifier checks the profile against the copy used in the model runs and verifies that original file against the frozen input hashes. [Current persona](tasks/blind-review-packet/context/user/persona.json) · [Persona used in the trials](demo/blind-review-packet/evidence/persona-as-evaluated.json)

Run these commands from this package directory. Python 3.12, Node 22.23.2 and Git suffice to check the retained evidence. The grader uses Node, invoked by Harbor's shell verifier. The two-session controller is this package's tested Harbor adapter. [Package manifest](manifest.json)

```sh
python3 tools/manifest.py
PYTHONDONTWRITEBYTECODE=1 python3 tools/verify_evidence.py
```

The following commands reproduce 241 workflows and 62 booking cases against the pinned project runtime. Version 0.2.10 also runs 49,017 message checks. These include [34,800 generated wording variations](tools/test_provisions.cjs) and [7,521 layout checks](tools/test_wrapping.cjs). Run `node tools/test_messages.cjs` for the message checks alone. For an additional cross-check, `node tools/test_wrapping.cjs --all` inserts a line break at each interword space in turn across the suite's distinct recommendation reports.

The offline verifier checks two revised grader files against the original inference freeze, pins the added [recommendation parser](tasks/blind-review-packet/tests/recommendation.cjs) separately and compares all 11 regraded results with the archived scores. [Review and trial impact](demo/blind-review-packet/evidence/failure-analysis.md#message-checks-after-review)

```sh
work=$(mktemp -d)
python3 tools/study.py plan "$work/study"
git clone -q https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$work/core"
git -C "$work/core" checkout -q 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
node tools/validate.cjs "$work/study" "$work/core"
python3 -B tools/verify_evidence.py --controls "$work/study/control-checks.json"
```

To run Harbor, use a Python 3.12 environment with the versions below and a working Docker Engine. The tested environment used Docker Engine 28.1.1 and Compose 2.35.1. The Docker build uses a digest-pinned Node image and a checksum-verified public Core archive. After build, the Apps, scripted user, reference and grader operate within the private network-disabled environment. Each trial starts from fresh state. The agent talks to the sandbox through the permitted packet interface. Its host-side model client alone contacts the configured gateway.

```sh
python3.12 -m venv "$work/venv"
. "$work/venv/bin/activate"
python -m pip install 'harbor==0.27.0' 'litellm==1.111.0' 'openai==3.59.0'
PYTHONDONTWRITEBYTECODE=1 python -m unittest discover -s tools -p test_study.py
harbor run -p "$work/study/primary/blind-review-packet" -a oracle --jobs-dir "$work/controls" --job-name primary-reference
harbor run -p "$work/study/alternate/blind-review-packet" -a oracle --jobs-dir "$work/controls" --job-name alternate-reference
harbor run -p "$work/study/primary/blind-review-packet" -a nop --jobs-dir "$work/controls" --job-name primary-nop
```

### Optional fresh model reproduction

Set `OPENAI_API_KEY` for the selected model on the host and `OPENAI_API_BASE=https://chunfengapi.com/v1`. The trial validates the returned model ID on each completion. The plan command above prepares independent primary and hinted inputs. These two commands start new billable trials. The delivered evidence can be replayed offline using the first pair of verification commands above.

```sh
python tools/study.py run "$work/study" primary
python tools/study.py run "$work/study" hinted
```

For five independent unhinted replications, prepare one fresh study directory per trial.

```sh
for slot in 1 2 3 4 5; do
  python tools/study.py plan "$work/replicate-$slot"
  python tools/study.py run "$work/replicate-$slot" primary
done
```

Each session has up to 64 model turns, 8,192 output tokens per completion and 900 seconds. The seed, temperature and reasoning effort use the provider defaults. An interrupted Harbor trial retains its original logs. A transport retry may be launched once with `--attempt 2` after a recorded infrastructure interruption. [Frozen settings](demo/blind-review-packet/evidence/model-freeze.json)

### Personal history and scoring

The five Apps load 59 selected records across 21 distinct local dates, from July 12 through the 10:05 November 20 cutoff. The history contains the July decision brief, September recording account, Friday assignment, packet guide and desk notices needed for the decision. The coverage report names each record, date field and seed, and checks them against the restored Harbor snapshot. [History coverage](demo/blind-review-packet/evidence/history-coverage.json)

The eight scored items total 100 points. The seven gates cover entrance delivery, independent votes, the two working packets, receipt accounting, supported bounds, matched dispatch and blind handoff. Legal alternatives include direct messages or email to Lila, either distinct eligible reserve in each category, and the supported forms of neutral booking requests. The workflow controls exercise ambiguity, replacement, cancellation, a late repair, disclosure and inaction. [Grader checks](demo/blind-review-packet/evidence/grader-validation.json)
