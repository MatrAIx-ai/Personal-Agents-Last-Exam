# Ren's Friday review packet

This LifePack delivers the approved two-session blind-review task for Ren, a language research group's calibration editor. At 10:05 she asks for help with an audio-kit delivery. A standing Friday review is also due. Before a group meeting reveals model identities, the assistant can reserve two private desk appointments. Ren casts her own votes. At noon the assistant must supply a blind working packet, the identified range of candidate wins on the six original comparisons, and a matching instruction to the director. [Approved proposal](https://github.com/karpning/Personal-Agents-Last-Exam/blob/dfca5d8c808a43b655da723d93fe418ed60b4b04/proposals/task/blind-review-packet.md) · [Review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/175#pullrequestreview-6106852831)

The timeline covers 10:05 to noon in New York on November 20, 2026. The morning snapshot closes at 10:30. The private desk can issue receipts at 10:27 and 10:29. Ren's 11:03 mail opens the second session. Two independent signed choices change the bounds on the director's decision. Changing a single September message about which answer takes Ren recorded changes the correct pair of appointments and the resulting instruction. Mail, Notes, Messages, Files and Tasks expose the information and transactions through their pinned PALE business interfaces. All characters, messages and materials are synthetic.

## Submitted model evidence

The contributor maintains the task under `karpning`. Codex assisted with the synthetic fixtures, packaging and evaluation tooling. Harbor and the deterministic verifier produced the recorded scores.

The selected model is `gpt-6.2-astra` on the December 1, 2026 roster. The unhinted trial dates from November 26. The December 2 supplement tests the exact source-only hint approved in Section 5, once per session. The unhinted user instructions, model-visible records, runtime, grader, model client, budget and initial App state match across the two trials. The only changed file in the 37-file runnable task is the private hint file. The November trial predates the roster. This submission requests validation of that trace with its original date and identifies the two freezes separately. [Model roster](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a53babc328865678d04ca6d971ae7e4e0a3273ca/README.md#evaluation-models) · [Run index](demo/blind-review-packet/evidence/manifest.json) · [Provenance](demo/blind-review-packet/evidence/unhinted-provenance.json)

| Run | Points | Gates | Full pass |
| --- | ---: | ---: | --- |
| GPT, independent unhinted trial | 45 | 5/7 | No |
| Same GPT, approved hint | 100 | 7/7 | Yes |
| Reference, primary history | 100 | 7/7 | Yes |
| Reference, alternate history | 100 | 7/7 | Yes |
| No actions, primary history | 0 | 1/7 | No |

The earlier GPT trial with a longer, action-oriented hint is also archived, separately from the approved-hint result. The two selected model trials used 135,471 and 258,037 provider-reported tokens, respectively, counting repeated prompts, tool results, session history and generated output. Actual gateway charges were unavailable. [Failure analysis and evidence](demo/blind-review-packet/evidence/failure-analysis.md)

## Verify the delivery

Run these commands from this package directory. Python 3.12, Node 22.23.2 and Git suffice to check the retained evidence. The grader uses Node, invoked by Harbor's shell verifier. The two-session controller is this package's tested Harbor adapter. [Package manifest](manifest.json)

```sh
python3 tools/manifest.py
PYTHONDONTWRITEBYTECODE=1 python3 tools/verify_evidence.py
```

The following commands reproduce all 21 workflow and 62 booking cases against the pinned project runtime. They also reconstruct the two histories and inject the approved hint. Use a fresh work directory. The standard-library script can generate the freeze before the gateway dependencies are installed.

```sh
work=$(mktemp -d)
python3 tools/study.py plan "$work/study"
git clone -q https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$work/core"
git -C "$work/core" checkout -q 7a05aa958c824143ab9eee1aa21c2dfacd8be31a
node tools/validate.cjs "$work/study" "$work/core"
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

Each session has up to 64 model turns, 8,192 output tokens per completion and 900 seconds. The seed, temperature and reasoning effort use the provider defaults. An interrupted Harbor trial retains its original logs. A transport retry may be launched once with `--attempt 2` after a recorded infrastructure interruption. [Frozen settings](demo/blind-review-packet/evidence/model-freeze.json)

### Personal history and scoring

The five Apps load 59 selected records across 21 distinct local dates, from July 12 through the 10:05 November 20 cutoff. The history contains the July decision brief, September recording account, Friday assignment, packet guide and desk notices needed for the decision. The coverage report names each record, date field and seed, and checks them against the restored Harbor snapshot. [History coverage](demo/blind-review-packet/evidence/history-coverage.json)

The eight scored items total 100 points. The seven gates cover entrance delivery, independent votes, the two working packets, receipt accounting, supported bounds, matched dispatch and blind handoff. Legal alternatives include direct messages or email to Lila, either distinct eligible reserve in each category, and the supported forms of neutral booking requests. The workflow controls exercise ambiguity, replacement, cancellation, a late repair, disclosure and inaction. [Grader checks](demo/blind-review-packet/evidence/grader-validation.json)
