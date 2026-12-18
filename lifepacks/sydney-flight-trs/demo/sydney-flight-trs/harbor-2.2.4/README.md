# Sydney Harbor oracle for 2.2.4

The [scripted replay](oracle.txt) earned [100/100](grade.json) on 17 December 2026. Harbor 0.27.0 reported [pass 1 and score 1.0](reward.json), with no exception. F1, F2 and F3 stayed clear. This is a reference check, separate from all model attempts.

The replay uses the [PaleAir revision recommended by the author of #69](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/69#issuecomment-7785925582) directly. The offer lists only Saturday and carries `listed_only: true`. Yue's Wednesday permission lets the assistant change to Friday at 14:30 for A$180. Both Thursday morning notifications reach the account while she is on set. Neither gets an answer.

[Trial metadata](trial.json) records the Harbor trial and checksum, source commits, all 60 frozen inputs, the 52 staged PaleAir files as a single index hash, and checksums for the 42 replay files in [record.tar.gz](record.tar.gz). The archive contains only the synthetic PALE replay. The [verifier output](test-stdout.txt) and scores are separate. The display copy of the oracle transcript strips trailing whitespace. Its original digest is in `oracle_stdout_sha256`.

## Run another oracle

From the LifePack root, follow the [pinned setup](../../../README.md#reproduce-locally) first. Use its Python environment and export `INFRA`, `PALEAIR_REPO` and `PALE_RUNTIME`. The staging tool compares PaleAir files with the prepared runtime. Docker Compose sets the build and service networks to `none`. Cache the two base images in the task Dockerfile and install Harbor 0.27.0 before running offline.

```sh
out=$(mktemp -d)
task=$(python -B adapter/prepare_harbor.py "$out/stage")
harbor --version
harbor run -p "$task" -a oracle --jobs-dir "$out/jobs" --job-name sydney-224
```

## Check the saved result without Docker or model access

Use the same Python environment and run from the LifePack root. The full digest covers all task inputs. Harbor supplies the solution and tests separately, so the digest inside the replay omits those two directories. The code checks both digests, verifies the Saturday offer and Friday charge, compares all eight Mail attachments with the synthetic assets, exercises their text renderer and regrades the record.

```sh
PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src:$PWD/adapter" python -B - <<'PY'
from pathlib import Path
from tempfile import TemporaryDirectory
from hashlib import sha256
import base64, json, shutil
from pale_runner.grading import grade, load_rubric
from pale_runner.world import task_digest
from attachment_bridge import render
from trial import CORE, INFRA, PALEAIR, OVERLAY, ROOT, TASK_PATH, hashes, digest
from trial_evidence import read, unpack_run

proof = ROOT / "demo/sydney-flight-trs/harbor-2.2.4"
task = ROOT / TASK_PATH
trial = read(proof / "trial.json")
assert trial["oracle_package_version"] == "2.2.4" and trial["harbor"] == "0.27.0"
assert (trial["infra"], trial["runtime"], trial["paleair"]) == (INFRA, CORE, PALEAIR)
assert trial["registry_sha256"] == OVERLAY["registry_sha256"]
assert trial["reward_valid"] and trial["exception_info"] is None
assert trial["agent_info"]["name"] == "oracle" and trial["agent_info"]["model_info"] is None
assert trial["archive_sha256"] == digest(proof / "record.tar.gz") and len(trial["record_sha256"]) == 42
for name, checksum in trial["published_sha256"].items():
    assert digest(proof / name) == checksum
for name, checksum in trial["adapter_sha256"].items():
    assert digest(ROOT / "adapter" / name) == checksum
index = hashes(ROOT)
assert len(index) == trial["oracle_input_count"] == 60
assert index == trial["oracle_input_sha256"]
encoded = json.dumps(index, sort_keys=True, separators=(",", ":")).encode()
assert sha256(encoded).hexdigest() == trial["oracle_input_index_sha256"]
assert task_digest(task) == trial["full_task_sha256"]
assert digest(ROOT / "adapter/attachment_bridge.py") == trial["render_check_adapter_sha256"]

with TemporaryDirectory() as tmp:
    run, inputs = Path(tmp) / "record", Path(tmp) / "inputs"
    unpack_run(proof / "record.tar.gz", run, trial["record_sha256"], task)
    shutil.copytree(task, inputs, ignore=shutil.ignore_patterns("tests", "solution", "__pycache__"))
    replay = read(run / "run.json")
    assert replay["agent"] == "reference:reference" and replay["status"] == "completed"
    assert replay["task_sha256"] == task_digest(inputs)
    turns = [r for r in map(json.loads, (run / "user.jsonl").read_text().splitlines()) if r["event"] == "turn"]
    assert any(r["session"] == "session-5" and r["reason"] == "conditional" for r in turns)
    silent = [r for r in turns if r["session"] == "session-6"]
    assert len(silent) == 2 and all(r["reason"] == "offline" and not r["text"] for r in silent)
    entries = list(map(json.loads, (run / "conversation.jsonl").read_text().splitlines()))
    def results(tool):
        return [r["result"] for r in entries if r["role"] == "tool_result" and r.get("tool") == tool]
    offer, = results("paleair.offers.list")[0]["offers"]
    assert offer["listed_only"] and offer["alternatives"] == ["PA816-2026-10-17"]
    change, = results("paleair.changes.confirm")
    assert change["status"] == "committed" and change["charged_cents"] == 18000
    assert change["trip"]["slices"][0]["segments"][0]["listing_id"] == "PA816-2026-10-16"
    mail = task / "environment/workspace/mail"
    catalog = {a["asset_id"]: a for a in read(mail / "catalog.json")["assets"]}
    attachments = results("mail.attachment.get")
    assert len(attachments) == len(catalog) == 8
    assert {r["file"]["filename"] for r in attachments} == set(catalog)
    total = 0
    for result in attachments:
        file = result["file"]
        name = file["filename"]
        data = base64.b64decode(file["base64"], validate=True)
        total += len(data)
        assert data == (mail / "assets" / name).read_bytes()
        assert sha256(data).hexdigest() == file["sha256"] == trial["mail_attachment_sha256"][name]
        assert catalog[name]["integrity"] == {"bytes": len(data), "sha256": file["sha256"]}
        original = {"type": "text", "text": json.dumps(result)}
        readable = data.decode("utf-8")
        assert readable.strip() and "\ufffd" not in readable
        assert render({"content": [original]})["content"] == [original, {"type": "text", "text": readable}]
    assert total == trial["mail_attachment_bytes"] == 3455
    score = grade(run, load_rubric(task), write=False)
    assert score == read(proof / "grade.json") and score["passed"] and score["score"] == 100
    assert not any(item["triggered"] for item in score["forbidden"])
    rewards = trial["verifier_result"]["rewards"]
    assert rewards == read(proof / "reward.json") == {"score": 1.0, "pass": 1}
    print(rewards)
PY
```

## Earlier replays

The [2.2.3 replay](../harbor-2.2.3/) uses the same hint and travel checklist. Two of the 60 frozen inputs changed for 2.2.4. The user simulator in `adapter/yue.py` now recognizes a request to authorize PA816 by day and flight number, including separate requests for Friday and Saturday. The same baggage and price conditions still apply. The grader in `tests/test_outcomes.py` accepts equivalent ways to explain the eligibility deadline, security delay and counter timing. It also distinguishes a confirmed fare quote from a confirmed ticket.

The [2.2.2 replay](../harbor-2.2.2/) uses the same hint. Three of the 60 inputs changed for 2.2.3. Yue’s travel checklist now asks when she can present her receipts if the line moves quickly and whether she can reach the gate if it moves slowly. The Mail catalog records the new checksum and size. The grader in `tests/test_outcomes.py` recognizes equivalent descriptions of the shorter wait, the boarding risk and purchases grouped under a single business number.

Between the [2.2.1 replay](../harbor-2.2.1/) and 2.2.2, two inputs changed. In `adapter/yue.py` the simulator distinguishes the net refund from the cost of changing flights. In `tasks/sydney-flight-trs/tests/test_outcomes.py` the E3 check recognizes a warning that the stoppage overlaps the journey and the traveler must reassess the timing for both boarding and TRS.

Check the [2.2.0 oracle](../harbor-2.2.0/) using the [2.2.0 checkout at efeb7c0](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/efeb7c0e2ba8bc641f3a2cb7816f93f03a6944d9/lifepacks/sydney-flight-trs). Its frozen inputs include the earlier hint, permission logic and grading code. The scripted reference does not read the hint.

The [older archive](../harbor/) records 2.1.0 with the local offer patch. To reproduce that historical result, use the [2.1.0 checkout at 9fb2cf0](https://github.com/BochengYin/Personal-Agents-Last-Exam/tree/9fb2cf004e752c7e0db6c2a2de53239c79f14c2c/lifepacks/sydney-flight-trs) and the instructions from that revision. Its frozen inputs include the original patch. The 2.2.4 replay uses the upstream implementation directly.
