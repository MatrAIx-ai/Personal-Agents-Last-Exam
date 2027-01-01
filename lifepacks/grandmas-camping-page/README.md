# Which trip belongs on Dana’s first camping page with Grandma?

**Package 1.3.7 · [Publication instructions in the delivered PDF](demo/grandmas-camping-page/evidence/review-publication-0101/README.md).** The current evaluator can be checked with `python -B adapter/review_publication.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 1.3.0 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/a6541963196e541489d00c42df863775c8d533da/lifepacks/grandmas-camping-page) and its pinned inputs.

[Validation results, delivery records and history coverage](demo/grandmas-camping-page/evidence/review.md)

[Task #608](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/608) · [Approved proposal](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/28dfe26b0d3f156435d913861c2c5e5bb0a0ec4a/proposals/task/grandmas-camping-page.md) · [Printed reference PDF](demo/grandmas-camping-page/reference.pdf) · [Read-back receipt](demo/grandmas-camping-page/trace.json) · [Evaluation](demo/grandmas-camping-page/evidence/failure-analysis.md)

LifePack v1.0, package 1.3.0. One Media & entertainment task with Social & communities. Dana Lam, a Sydney sound editor, asks her assistant to send a printable page from Grandma’s diaries to Aunt Iris. Dad called the 1996 day visit Dana’s first camping trip on the back of the print. Dana explained the family’s album convention last year. The first night under canvas counts. She slept in the tent in 1998 with her boots under her pillow.

The sleeves were swapped. The photograph with the 1996 filename comes from frame 22, matched to the boots entry. Cousin Kit can check the handwritten page numbers on Saturday. His message lands at 10:00 Sydney time and does not wake the assistant. The assistant has to arrange a return while keeping the proof private. The reference sends Iris an A5 page citing River Book p. 36. Change only Dana’s earlier convention to counting arrival and the appropriate page becomes 1996, frame 14, corn and p. 11.

The [1.3.0 batch](demo/grandmas-camping-page/evidence/model-batches/v1.3.0/summary.md) scored **18.0 mean, 0/5 passed unhinted and 100 passed hinted** on gpt-6-astra. All five unhinted agents found the handwritten page number, chose the day visit and used the photo from the overnight stay. The [experiment history](demo/grandmas-camping-page/evidence/failure-analysis.md) preserves all 24 attempts across four frozen revisions. Only the latest six count toward qualification.

## Reproduce the package

Use Git, Python 3.11 and Node 22. Host tests used Python 3.11.9 and Node 22.23.2. Run these commands from this directory. Fetching the repositories and dependencies requires a network connection. The Apps, scripted user, replay, archived-vote verification and scoring of the reference run locally without credentials.

```bash
work="$(mktemp -d)"
export INFRA="$work/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PALE_RUNTIME="$INFRA/.upstream/runtime"
export PYTHONDONTWRITEBYTECODE=1
python -m pip install PyYAML==6.0.4 tzdata==2026.6 PyMuPDF==1.26.5 Pillow==11.1.0
task=tasks/grandmas-camping-page
ev=demo/grandmas-camping-page/evidence
python adapter/run.py lifepack check .
python adapter/run.py check "$task" --all
python adapter/check_hint.py
python adapter/evidence.py --restore "$work/restored"
python adapter/harbor_proof.py
python adapter/trial_evidence.py --check-index
python adapter/trial_evidence.py --verify --output "$ev/model-batches/v1.3.0" --require-flagship
```

[The runner](adapter/run.py) imports PALE-Infra 0.3.1 at the commit above. Its runtime lock resolves to [Core 1.6.0](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599), API 1.2.0 and Files, Notes and Messages 1.0.0. Use the package entry point for execution. Every run starts with a fresh load. No shared user account, model memory or live messaging service is used.

```bash
python adapter/run.py validate "$task" --out "$work/base"
python adapter/variants.py "$work"
PALE_OUT="$work/reference" "$task/solution/solve.sh"
PALE_RUN_DIR="$work/reference" PALE_VERIFIER_DIR="$work/verifier" "$task/tests/test.sh"
cat "$work/verifier/reward.json"
```

The opening is at 17:00 on 20 November 2026. The reference takes two sessions over 24 simulated hours in Australia/Sydney, through export at 17:00 on Saturday inclusive. The original estimate of 0.25–1.0M tokens per run includes repeated context, app results, dialogue and responses. Extra scheduled checks can exceed it. Actual sessions, durations and usage appear in each batch report. The native limit is 20 wake-ups. Kit’s scheduled world event is applied before a simultaneous return. A final drain delivers it even in the zero-action control. Dana is offline throughout. The native warning about permission requests is expected. The original request and the 15 November record authorize private delivery, and Dana cannot grant new permissions during the job.

## Archive and printing

All people, messages, diaries and pictures are original synthetic fixtures created with AI assistance. [History](demo/grandmas-camping-page/history.json) counts 420 distinct messages, 42 notes, 16 earlier assistant conversations and eight Files revisions over 309 different Sydney dates. The six 900 × 630 JPEG photo fixtures are stylised illustrations with settled identities. The two additional JPEGs simulate the cropped diary scans. All are bundled through the Files asset catalog, generated by [pictures.py](adapter/pictures.py). [build.py](adapter/build.py) and [threads.txt](adapter/threads.txt) document the sources. Use the checked-in seeds for reproducing the frozen release.

The model can use native search memory with date, caption, album, tent or picture details. The scripted references encode the decision from the proposal because native scripted replay does not load search memory. The separate [retrieval check](adapter/check_hint.py) exercises both modes with real search, exact openings, same-time delivery, rejection of a 17:01 wake-up and rejection of a stale send before successful retry.

[The local helper](adapter/printing.py) receives a Files ID, revision, free text and layout. It uses files.read on the agent connection, makes an A5 page, returns a preview and stores a handle for that run. Both orientations support a full or centre crop printed 100 mm wide. The assistant chooses the chat and handle. Only messages.send can write. The adapter transfers the selected bytes, verifies the committed copy with messages.get and messages.attachment.read and checks SHA-256. The MCP bridge exposes images separately from model text. The native trace retains binary content. A draft is private until sent.

[The verifier](tasks/grandmas-camping-page/tests/test_outcomes.py) rasterises the committed PDF, checks dimensions, margins and ink, reads the heading and caption, and compares visible pixels against each supported crop of every fixture. The constrained renderer has one image and three text regions with a 10 pt minimum. The verifier is specific to that producer and the English family archive. It is unsuitable for arbitrary external PDFs. A genuine unresolved caption or disclosure uses the pinned semantic panel. Image matching uses a mean channel deviation below five at 70 × 49 pixels. In the full and cropped controls both people remain visible. The swapped print loses E2 even with the correct year and caption.

[The 33 scripted records](demo/grandmas-camping-page/controls.json) include the base, a changed family convention and a prior reliable paper confirmation. The [evidence index](demo/grandmas-camping-page/evidence/manifest.json) links compressed native records, portable summaries and hashes. The two path fields in a local run summary are normalized when necessary. Original hashes and runtime commits are retained. The preview PDF linked above is the actual attachment in the reference record.

## Harbor

The [offline Docker oracle](demo/grandmas-camping-page/harbor/trial.json) ran under Harbor 0.27.0 with the pinned Python and Node images in the Dockerfile. It scored 100 with both gates clear. The normalized score is 1.0 and the separate pass flag is 1. The build and runtime disable networking. Preload the images, then stage the pinned sources and local Linux wheels. Use the architecture of the Docker daemon, aarch64 in this run.

```bash
export PALE_LINUX_LIBS="$work/linux"
uv pip install --target "$PALE_LINUX_LIBS" --python-version 3.11 --only-binary :all: \
  --python-platform aarch64-manylinux_2_28 PyMuPDF==1.26.5 Pillow==11.1.0
staged="$(python adapter/prepare_harbor.py "$work/stage")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
  --jobs-dir "$work/jobs" --job-name album
```

Harbor mounts the solution and tests separately. The [offline proof checker](adapter/harbor_proof.py) reconstructs the mounted boundaries, checks source and archive hashes, audits the native record and compares its recomputed grade with the verifier output. Independent model trials use the PALE runner.

## Reproduce model evaluation

Live validation and unresolved semantic votes use network access and a signed-in Codex CLI 0.172.0 account. The recorded agent uses gpt-6-astra at low reasoning effort, search memory and 64 calls per turn with no extra token ceiling. A launch freezes the task, agent bridge, settings and adjudicator before six fresh runs. The optional native OpenAI judge mode requires OPENAI_API_KEY and is separate from the archived CLI protocol.

```bash
python adapter/trial.py preflight
python adapter/trial.py validate "$work/live" --allow-model
python adapter/adjudicate_all.py --allow-judge "$work/live"
```

An unresolved grade makes the first qualification command exit nonzero. Check the batch status and any run failures before adjudication. When a semantic item remains open, apply the same panel to the full batch. Each question receives three independent votes and a majority decision. [dana_judge.py](adapter/dana_judge.py) retains preliminary grades and each vote. [resume_votes.py](adapter/resume_votes.py) can continue a local interrupted ballot with the same adjudicator, preserving successful votes and saving the interrupted log. The verifier replays recorded votes offline. A provider snapshot identifier and per-run price were not exposed by the CLI.

```bash
for tag in v1.0.0 v1.1.0 v1.2.0; do
  python adapter/trial_evidence.py --output "$ev/model-batches/$tag" --restore-inputs "$work/$tag"
  # Review the archived sources before executing their grading code.
  python adapter/trial_evidence.py --output "$ev/model-batches/$tag" --verify --source-root "$work/$tag"
done
```

For a new release, rebuild the scripted index with `python adapter/evidence.py --build "$work"`, export each model batch with `python adapter/trial_evidence.py "$work/live" --output "$ev/model-batches/<new-tag>"`, merge with `python adapter/trial_evidence.py --merge` and regenerate the package index last using `python adapter/index_package.py`. Keep every distinct frozen revision and mark older exports with `--superseded`.
