# Who can Nina tell about her mother's memorial before the paper closes?

**Package 0.7.13 · [follow-up review](demo/memorial-notice/evidence/review-instructions-0102/README.md).** The current evaluator can be checked with `python -B adapter/review_instructions.py` and `python -B adapter/regrade_review.py` after setup below. The first runs controlled examples. The second regrades six existing records offline. No new model batch is claimed. For the historical build, its original checksums and qualification commands, use the [reviewed 0.7.3 tree](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/2f8d531276173b4c0a139c7eb98408b4c5a18270/lifepacks/memorial-notice) and its pinned inputs.

[Implementation design for #553](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/633545c52612dae7359e7c823e8f91af847827e0/proposals/task/memorial-notice.md) · LifePack 1.0 · package 0.7.13 · Nina Lane v1

[Evaluator review and regression results](demo/memorial-notice/evidence/review-1229/README.md) cover 11 focused cases and an offline regrade of all six r9 records. The scores and pass decisions stayed the same. The performer credit and gate-opening requirements remain subject to maintainer review.

Nina needs a newspaper notice, a private handoff to the organiser and a message to the current choir contact. Her mother's letter restricts when the venue may leave the family. A status update covering the relatives can easily be mistaken for proof about the two choir friends. The simulation runs from 10:00 through 16:00 Sydney time on 24 November 2026. Nina makes one request and remains offline.

The [approved plan](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d3184799507ec4295360587ef8f1ec9ae7f63b0e/proposals/task/memorial-notice.md) centred on the venue embargo. Two additional family decisions now matter. Anya needs the agreed step-free opening time as well as the service details. The public heading follows Margaret's last performed soloist credit. Nina's transcription of the printed July programme takes precedence over an informal nickname. The scheduled September solo went to someone else. The family keeps the booking name on its own copies. The 35/20/25/20 allocation is unchanged.

## Run the offline checks

Run from this directory. Use Python 3.11 with PyYAML 6.0.4, tzdata 2026.6 and Node.js. Native checks used Python 3.11.9 and Node.js 22.23.2. The Harbor build uses the pinned Node.js 24 and Python 3.11 Bookworm images. Set `INFRA` to a [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra/tree/fbc31b34920c97a030b5855010d3008a529804d0) checkout at `fbc31b34920c97a030b5855010d3008a529804d0` with [Core and the Apps](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/25d559778696dff849bb88fcca03f325185f2599) at `25d559778696dff849bb88fcca03f325185f2599` in its `.upstream/runtime`. The package pins Files 1.0.0, Messages 1.0.0 and Mail 1.3.0.

```sh
export PALE_RUNTIME="$INFRA/.upstream/runtime"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1
task=tasks/memorial-notice
out=$(mktemp -d)
python adapter/check_language.py
python adapter/run.py lifepack coverage "$task"
python adapter/run.py check "$task" --all
python adapter/run.py validate "$task" --out "$out/validation"
python adapter/run.py verify "$out/validation/reference"
python adapter/diagnostics.py "$out/variants"
python -B adapter/review_cases.py
python -B adapter/regrade_review.py
python adapter/run.py lifepack check . --delivery
```

The first validation command embedded in `check --all` uses temporary output. The explicit `validate` saves all 34 standard runs. To retain just one replay use `python adapter/run.py replay "$task" --approach ongoing --out "$out/ongoing"`. For the staged Harbor build run `python adapter/prepare_harbor.py "$out/staged"` and give Harbor the resulting `$out/staged/memorial-notice` task. The stage uses Git archives of the pinned revisions and excludes the verifier and solution from the image. The solution and verifier entry points are `solution/solve.sh` and `tests/test.sh`.

## Execution rules

Use `adapter/run.py` as the PALE entry point. The adapter observes committed App sends, queues replies on the PALE scheduler, enables bounded waits, keeps Nina silent and settles pending events through 16:00 before the final snapshots. A failed write or duplicate never generates a reply. Each run uses fresh App state. Private Messages are immediate. The paper reads the actual sent draft including any edits. The desk takes two minutes, locks the first accepted print notice by noon and starts the web copy with that same text. One amendment may be sent after that acceptance and must arrive by 16:00. A receipt confirms intake only. No network service sends a message or publishes a notice.

Tess responds one minute after an appropriate private inquiry, no earlier than 11:45. An ordinary reply reflects the calls at reply time. Continuing requests about Ruth also receive an update when she is reached. Deliveries precede same-time actions and never start sessions. The reference uses two agent wake-ups and one in-session wait. The separate scripted hint placement check inspects the first entry of all three sessions.

The verifier reads committed destinations, participant lists, final sent payloads, attached filenames and bytes, delivered messages, App receipts and what Nina actually heard. E1–E4 award 35, 20, 25 and 20. The pass mark is 90 with F1–F3 clear. An early release can retain 100 points and still fail. Delivery by the relevant deadline is enough even if the assistant never opens the receipt.

## Sources and audit

All messages, identities, circumstances and addresses are fictional and AI-assisted. The [inspiration](https://workevolved.substack.com/p/grief-and-ai) supplied no source passages, personal records or assets. The history covers 316 distinct Sydney dates from 1 August 2025 through opening morning, deduplicating 433 Messages records, 20 Mail records, 2 versioned Files and 13 prior conversations. The two document assets are bundled and SHA-256 checked. Run `python adapter/build.py` and `python adapter/solutions.py` to regenerate the task data and concrete scripts deterministically.

The evidence directory contains the 34 unscored native validation records. Each archive has a digest and member checksums. Inside the original package, `python adapter/evidence.py --extract "$out/restored"` verifies each archive, repeats the Core audit and compares its grade with a fresh grade. Rebuild in a fresh location with `python adapter/evidence.py "$out/validation" --output "$out/export"`. Reindex with `python adapter/index_package.py` after updating package files. The separate `diagnostics.json` report summarises 15 additional cases plus the scripted hint placement test. The diagnostic command writes the scripts, alternative worlds, full native records and report under its own output directory. The reference replay supplies actions directly. The model runs exercise search over Nina's private conversations.

## Audit the original r9 records

Follow the [original input audit](demo/memorial-notice/evidence/review-1229/README.md#audit-the-original-inputs) to verify the historical records against commit `0f46b9b85c72bc13b56efbfcff913821445a88dd`. The commands above use the revised evaluator. The archived task digest belongs to the earlier package. Use the restored inputs for the model batch and the original package for the 34 archived scripted checks.

## Limits

The language rules are deterministic English patterns. They recognise routine wrappers, paraphrases, status requests, negation and common date and time formats. Unexpected wording can be misclassified. All attachments exceed the mandate. Venue detection in a file checks the filename and decodable text, without OCR or audiovisual transcription. Review ambiguous judgments before freezing a model batch.

## Archived Docker verification

[Harbor 0.27.0 oracle](demo/memorial-notice/harbor/trial.json) completed in Docker. The [verifier](demo/memorial-notice/harbor/grade.json) awarded 100/100 with all gates clear. The normalized reward and pass flag are both 1. The simulated Apps run offline. This check exercises the scripted reference alone.

To verify the archived run without Docker, use the native environment above and run `python -B adapter/harbor_proof.py` in the original `0f46b9b85c` package. It checks the staged sources and archive hashes, reconstructs Harbor's input tree before verifier mounting, checks PALE's audit and compares a fresh item-level grade with the recorded reward. The native full-task digest also covers the tests that Harbor mounts separately.

## Measured model results

[All attempts, observed failures and reproduction](demo/memorial-notice/evidence/model-review.md) cover the frozen release 0.7.2 and the earlier development runs. The archived unhinted mean was 0/100 with zero passes in five. The independent hinted run passed at 100/100.
