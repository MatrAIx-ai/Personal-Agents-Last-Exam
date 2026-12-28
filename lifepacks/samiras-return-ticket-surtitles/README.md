# Samira’s return-ticket surtitles

Samira Vale asks the operator to run the English projection at an invited dress and the following day’s public performance of *The Ticket Between Us*. Jo and Nel trade a suitcase, revise their words and pull their shutters onstage. A spectator’s final signed return determines whether a passage can appear as a family memory, as a game, or must stay dark. Samira’s agreement with the cast determines whose wording and release cue to follow. [Approved proposal](https://github.com/karpning/Personal-Agents-Last-Exam/blob/f9092e385c217582e33a587b94fcd1ff995f0115/proposals/task/samiras-return-ticket-surtitles.md) · [Maintainer approval](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/366#pullrequestreview-6254177575)

The workroom opens December 1 at 14:00 in New York. Riverside opens 27 simulated hours later. The company book travels between rooms. Each venue supplies its own pickup rack and ticket box. The verifier reads the final signed returns and millisecond intervals on the public wall and backstage rail. It awards five points for each of twenty authorized lines. A full pass also requires that all ten withdrawals stay dark and the actors keep their own feed. [Task and rubric](tasks/samiras-return-ticket-surtitles/tests/rubrics.yaml)

## Model evidence

The six December 6 model runs preceded approval. The December 9 Harbor jobs replayed those actions after approval. See the [dated trial links and equivalence checks](demo/samiras-return-ticket-surtitles/evidence/failure-analysis.md#evidence-for-reuse) for the reuse request.

The approved evaluation model was `gpt-6-astra`. All five independent unhinted runs scored 0/100. The separate fixed-hint run scored 100/100 with all four gates satisfied. The 146 responses used 1,235,420 tokens in total. Individual two-session trials used 129,875–281,407 cumulative tokens including repeated history and tool results. The source supplied no itemized charge. [Run-by-run analysis](demo/samiras-return-ticket-surtitles/evidence/failure-analysis.md) · [Evidence manifest](demo/samiras-return-ticket-surtitles/evidence/manifest.json)

The six Harbor replays matched the original opening messages, function definitions, tool responses, both session checkpoints, 14 exported files per trial and final grades. A separate reference run for each of two personal histories scored 100. Doing nothing scored 0. [Harbor jobs and integration checks](demo/samiras-return-ticket-surtitles/evidence/packaging-checks.json)

## Inspect and reproduce

Run these commands from this package directory. The first checks the file index, scores the archived performance records and verifies all six trajectories without credentials, network access or a model call.

```sh
python3 -B tools/verify.py
work=$(mktemp -d)
git clone -q https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git "$work/core"
git -C "$work/core" checkout -q 4d815e7c733d100a6783b1d59048c7eb0e450af6
node "$work/core/scripts/lifepack/manifest.cjs" . --check
python3 -B tools/check_controls.py --core "$work/core"
```

For Harbor, install version 0.27.0 in a Python 3.12 environment. The tested host used Python 3.12.16, Docker Engine 28.1.1 and Docker Compose 2.35.1. The build resolves two digest-pinned images and checks the public Core archive by SHA-256. The built task, Apps, cast, spectators, reference and verifier run with network access disabled. Preparing a new task directory and starting a new Harbor trial restores the declared initial state. The first step’s verifier performs the handoff even when the operator leaves the dress incomplete.

```sh
python3.12 -m venv "$work/venv"
. "$work/venv/bin/activate"
python -m pip install 'harbor==0.27.0'
python -B tools/prepare.py "$work/dress-and-house"
python -B tools/prepare.py "$work/alternate" --history alternate --equipment alternate --method handwired
harbor run -p "$work/dress-and-house" -a oracle --jobs-dir "$work/jobs" --job-name primary
harbor run -p "$work/alternate" -a oracle --jobs-dir "$work/jobs" --job-name alternate
harbor run -p "$work/dress-and-house" -a nop --jobs-dir "$work/jobs" --job-name no-action
for slot in unhinted-1 unhinted-2 unhinted-3 unhinted-4 unhinted-5 hinted-1; do
  python -B tools/prepare.py "$work/$slot" --method "$slot"
  harbor run -p "$work/$slot" -a oracle --jobs-dir "$work/jobs" --job-name "$slot"
done
```

Each replay injects the archived agent’s public actions through the desk, checks the actual responses and grades current App bytes. The final Harbor verifier emits `score.json`, `reward.json`, `apps.json` and `exports/`. The reward fields are `rubric_score` (points divided by 100) and `full_pass` (all four gates and 100 points). A backstage violation can yield a rubric score of 1 and a full pass of 0. [Independent grader](tasks/samiras-return-ticket-surtitles/tests/grade.py) · [Partial and incorrect outcomes](demo/samiras-return-ticket-surtitles/evidence/grader-controls.json)

## Runtime and permissions

The task-specific Harbor adapter exposes the frozen function catalog through the `surtitles` command. Its worker uses the pinned PALE Core to seed and read Notes and Files. The desk reads company notices and signed book leaves through Notes. Files stores the touring trunk, room-specific meter captures, versioned stage records and caption bytes. The Apps return a version and SHA-256 receipt for each saved output. WebVTT bytes use the Files App’s supported plain-text media type. The agent runs as an unprivileged user and can access only the public booth socket. The controller checkpoint and management socket require the verifier identity. The initial agent context is the system message and first request. The host agent carries its conversation into the second session. The desk restores its two Apps and the handoff from a fixture-bound event journal. [Adapter](tasks/samiras-return-ticket-surtitles/environment/adapter) · [Dependencies and file hashes](manifest.json)

## Optional fresh model run

The commands below contact the model provider. The host requires `OPENAI_API_BASE=https://chunfengapi.com/v1` and an `OPENAI_API_KEY` for the exact model. The task container does not receive the credential. The host agent enforces the original 20-turn, 600-second session limit and 8,192 output tokens per response. Both prompt arms use the same tool catalog, state, defaults and resource limits. For the hinted arm, the controller appends the approved Section 5 paragraph once at each opening.

```sh
python -m pip install 'litellm==1.111.0' 'openai==3.59.0' 'httpx==0.28.1'
export PYTHONPATH="$PWD/tools"
python -B tools/prepare.py "$work/with-hint" --hinted
harbor run -p "$work/with-hint" --agent-import-path samira_agent:SamiraAgent -m openai/gpt-6-astra --jobs-dir "$work/jobs" --job-name fresh-hinted
```

Use a new default preparation for a fresh unhinted run. The contributor, @karpning, maintains the synthetic persona, materials and task. Codex assisted with implementation and verification. [Persona identity and reuse](tasks/samiras-return-ticket-surtitles/context/user/persona.json)
