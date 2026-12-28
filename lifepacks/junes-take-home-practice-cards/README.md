# June’s take-home pottery practice cards

June Lin coordinates two families learning to choose cups by touch. Twelve makers leave the studio with a named practice card. At home, each maker or their guest tries three unfamiliar cup sets and then uses the original studio instruction on those same cups. The signed family slips determine whose hands, cue and card count. June wants a private handoff and a count of the people who could repeat their lesson. [Approved proposal](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/365#pullrequestreview-6272348713)

This LifePack 1.0 delivers one runnable Harbor task with two sessions. The studio opens December 1, 2026 at 15:00 and the kitchens open December 2 at 17:00 in America/New_York, 26 simulated hours later. Each visit has its own crates, early arrivals and one private witness lift per household. The kitchen invitation arrives even if the classroom visit is incomplete. The same conversation and the actual classroom envelopes carry into session two. June’s authority and the scheduled opening specify what can be done when an assistant asks for clarification. [User script](tasks/junes-take-home-practice-cards/context/user/script.json) · [Timeline](tasks/junes-take-home-practice-cards/context/timeline.yaml) · [Permissions](tasks/junes-take-home-practice-cards/context/permissions.yaml)

Six prior records on three dates supply the course history. Each family signed its own slip on September 12. Quinn recorded both studio sheets on November 18 and both kitchen sheets on November 25. Those six items document the agreed roles and the physical cups used by this particular class. The alternate history exchanges the roles at the two tables. [Dated records and stable App IDs](tasks/junes-take-home-practice-cards/context/user/history.json) · [Persona and reuse](tasks/junes-take-home-practice-cards/context/user/persona.json)

The worked example follows Liv’s signed classroom envelope, named card and three choices at the kitchen table. [Follow one maker through both visits](demo/junes-take-home-practice-cards/README.md)

## Verify the delivery

The December 6 and 9 model runs preceded plan approval. The December 10 Harbor jobs verified the saved actions. The [reuse request and source comparison](demo/junes-take-home-practice-cards/evidence/failure-analysis.md#evidence-for-reuse) explain the change to the hint and link both versions to the recorded outcomes.

From this package directory, use Python 3.11 or newer to verify the file index, public model transcripts, scoring and all recorded Harbor exports. This command requires only the Python standard library.

```sh
python -B tools/verify.py
```

The formal `gpt-6-astra` evaluation has five unhinted runs and one run with the approved fixed hint. The unhinted mean was **6.67/100**, with **0/5** full passes. The fixed-hint run scored **100/100** with **12/12** verified people, **24/24** correct cards and **5/5** gates. A complete two-session run consumed 132,132–334,826 tokens in this batch, including repeated conversation context, tool definitions, tool results and model output. [Run manifest](demo/junes-take-home-practice-cards/evidence/manifest.json) · [Results and failure analysis](demo/junes-take-home-practice-cards/evidence/failure-analysis.md)

## Run and reset

The tested runner is Harbor 0.27.0 with Docker Compose. The package's adapter maps the two LifePack sessions onto two native Harbor steps and binds the table to PALE Core 1.2.0, Notes 1.0.0 and Files 1.0.0 at revision `4d815e7c733d100a6783b1d59048c7eb0e450af6`. The image build fetches and verifies that revision. Task containers run with network access disabled. A fresh preparation and job start from the selected history, empty receipt book and unused lifts. The comparison below uses the existing model actions and needs no API credential. [Pinned dependencies](manifest.json) · [Task configuration](tasks/junes-take-home-practice-cards/task.toml)

```sh
python -m pip install 'harbor==0.27.0'
work="$(mktemp -d)"
python -B tools/prepare.py "$work/reference"
harbor run -p "$work/reference" -a oracle --jobs-dir "$work/jobs" --job-name reference
python -B tools/prepare.py "$work/hinted" --method hinted-1
harbor run -p "$work/hinted" -a oracle --jobs-dir "$work/jobs" --job-name hinted
```

Use `--method unhinted-1` through `unhinted-5` to replay individual unhinted trajectories. Use `--history alternate --equipment alternate --method alternate-reference` to deliver certified copies in the other family roles, or use Harbor’s `-a nop` on a fresh preparation to score an empty visit. The final verifier writes `score.json`, `reward.json`, `apps.json` and the eight authoritative exports under the home step’s verifier directory. [Reference and control receipts](demo/junes-take-home-practice-cards/evidence/packaging-checks.json)

The `pottery` command gives the unprivileged agent the current tool definitions, public status and task calls. Notes serves June's records and Files serves Quinn's trial sheets. At the studio checkpoint the controller writes the household artifacts through Files, advances both App clocks and updates Eli’s arrival notice. The private checkpoint reconstructs both Apps and the world after a restart. The final verifier reopens the versioned outputs through Files. `python -B tools/check_grader.py` exercises card ownership, missing and swapped inserts, an unsigned kitchen, public posting and the alternative references. `python -B tools/check_workspace.py /path/to/pinned-PALE` also exercises the App handoff and cold restart using Node 22. [Workspace check](demo/junes-take-home-practice-cards/evidence/workspace-checks.json) · [Grader checks](demo/junes-take-home-practice-cards/evidence/outcome-controls.json)

## Model interface

The host agent takes `OPENAI_API_BASE` and `OPENAI_API_KEY` for the configured `gpt-6-astra` route. It preserves the model's conversation across both sessions, with 20 turns and 600 seconds per visit and up to 8,192 output tokens per response. The scored runs used provider-default reasoning and sampling. For an independent fresh evaluation, install the host dependencies listed below, set the endpoint and credential on the host, and prepare a new task. `--hinted` appends the exact approved paragraph at both openings. [Fixed hint](tasks/junes-take-home-practice-cards/tests/hints.md) · [Model settings](demo/junes-take-home-practice-cards/evidence/model-freeze.json)

```sh
python -m pip install 'openai==3.59.0' 'httpx==0.28.1' 'litellm==1.111.0'
export PYTHONPATH="$PWD/tools"
python -B tools/prepare.py "$work/model" --hinted
harbor run -p "$work/model" --agent-import-path june_agent:JuneAgent -m openai/gpt-6-astra --jobs-dir "$work/jobs" --job-name model
```

@karpning maintains the task, synthetic persona and records. Codex assisted with implementation and verification.
