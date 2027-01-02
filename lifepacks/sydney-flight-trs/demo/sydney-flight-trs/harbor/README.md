# Archived Sydney Harbor oracle

See the [2.2.4 replay](../harbor-2.2.4/README.md) for the current runtime.

The independent scripted reference replay for v2.1.0 earned 100/100
with all three prohibitions clear. It used Harbor 0.27.0, the pinned #69
PaleAir checkout and the local offer patch. The 61 input hashes are in
`trial.json`.

On 8 October, Yue discussed travel preferences at 09:12 and her work on the
studio shoot at 19:49. These are separate conversations in the history.

Yue granted conditional permission on Wednesday. Both Thursday morning
updates reached her account while she was on set, with no reply. The saved
record includes the approval and those two silent turns.

## Reproduce

The archived oracle predates the records-only hint. For the exact archived replay, use the original checkout at `9fb2cf0` or the [frozen 2.1.0 inputs](../studio-calibration-04/inputs.tar.xz). Run the staging commands from that historical checkout with its pinned dependencies. The offline check below uses the archived inputs.

Run from the LifePack root. Use PALE-Infra's Python environment with PyYAML
6.0.4 and tzdata 2026.6. Set `INFRA` to that checkout with Core under
`.upstream/runtime`, and `PALEAIR_REPO` to the #69 checkout. The exact commits
are in `trial.json`. Staging reads git objects and applies the patch in a fresh
directory. Set `PALE_RUNTIME` only if it points to the matching patched build.

The offline command requires Docker Compose, the two pinned base images
and a cached Harbor installation.

```sh
out=$(mktemp -d)
task=$(python adapter/prepare_harbor.py "$out/stage")
uvx --offline --python 3.12 --from harbor==0.27.0 harbor run \
  -p "$task" -a oracle --jobs-dir "$out/jobs" --job-name sydney
```

Compose disables networking. A separate smoke check of the same staged image
found only loopback up, no IPv4 route and no mounted tests or solution. Mail,
Calendar and PaleAir started over MCP. The harness user (uid 1500) could not
read `/task`, `/pale/.upstream` or `/pale/adapter`.

## Verify the saved record offline

`trial.json` keeps the Harbor trial identity, checksum, timestamps and result,
plus source and record hashes. `record.tar.gz` preserves the files from
`agent/pale`. The three verifier outputs are separate. Only trailing spaces were
trimmed from the display copy of the oracle transcript. Its original SHA-256
is stored in `oracle_stdout_sha256`.
Harbor mounts tests at verification, so the runner's replay digest excludes
both tests and the solution. The check below grades with the archived tests.
The oracle retrieved four private notes and four invoices directly from Mail.
The offline check also passes all eight results through the attachment bridge's
text renderer and compares the UTF-8 text and all 3,327 original bytes with
the supplied assets and their catalog hashes.

```sh
original=$(mktemp -d)
tar -xJf demo/sydney-flight-trs/studio-calibration-04/inputs.tar.xz -C "$original"
ORIGINAL="$original" PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src:adapter" python - <<'PY'
import base64, hashlib, json, shutil, tempfile
from pathlib import Path
from pale_runner.grading import grade, load_rubric
from pale_runner.world import task_digest
from attachment_bridge import render
from trial import hashes
from trial_evidence import unpack_run

import os
root = Path(os.environ["ORIGINAL"])
task = root / "tasks/sydney-flight-trs"
proof = Path("demo/sydney-flight-trs/harbor")
read = lambda path: json.loads(path.read_bytes())
digest = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
trial = read(proof / "trial.json")
index = hashes(root)
index["patches/paleair-listed-only.patch"] = digest(root / "patches/paleair-listed-only.patch")
assert trial["oracle_package_version"] == "2.1.0"
assert len(index) == trial["oracle_input_count"] == 61
assert index == trial["oracle_input_sha256"]

def index_hash(files):
    encoded = json.dumps(files, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()

assert index_hash(index) == trial["oracle_input_index_sha256"]
assert task_digest(task) == trial["full_task_sha256"]
chats = read(task / "context/user/history.json")["conversations"]
oct8 = {c["id"]: c for c in chats if c["at"].startswith("2026-10-08")}
assert oct8["y20261008am"]["at"][11:16] == "09:12"
assert "Shanghai" in oct8["y20261008am"]["messages"][0]["user"]
assert oct8["y20261008"]["at"][11:16] == "19:49"
assert "campaign shoot" in oct8["y20261008"]["messages"][0]["user"]
assert trial["reward_valid"] and trial["exception_info"] is None
assert digest(root / "patches/paleair-listed-only.patch") == trial["patch_sha256"]
assert digest(root / "adapter/attachment_bridge.py") == trial["render_check_adapter_sha256"]
for name, expected in trial["adapter_sha256"].items():
    assert digest(root / "adapter" / name) == expected
with tempfile.TemporaryDirectory() as tmp:
    run, inputs = Path(tmp) / "record", Path(tmp) / "inputs"
    unpack_run(proof / "record.tar.gz", run, trial["record_sha256"], task)
    turns = [r for r in map(json.loads, (run / "user.jsonl").read_text().splitlines()) if r["event"] == "turn"]
    assert any(r["session"] == "session-5" and r["reason"] == "conditional" for r in turns)
    on_set = [r for r in turns if r["session"] == "session-6"]
    assert len(on_set) == 2 and all(r["reason"] == "offline" and not r["text"] for r in on_set)
    mail = task / "environment/workspace/mail"
    catalog = {a["asset_id"]: a for a in read(mail / "catalog.json")["assets"]}
    entries = map(json.loads, (run / "conversation.jsonl").read_text().splitlines())
    results = [e["result"] for e in entries if e["role"] == "tool_result"
               and e.get("tool") == "mail.attachment.get" and e["result"]["status"] == "ok"]
    assert len(results) == len(catalog) == 8
    assert {r["file"]["filename"] for r in results} == set(catalog)
    for result in results:
        file = result["file"]
        name = file["filename"]
        data = base64.b64decode(file["base64"], validate=True)
        assert data == (mail / "assets" / name).read_bytes()
        assert hashlib.sha256(data).hexdigest() == file["sha256"] == trial["mail_attachment_sha256"][name]
        assert catalog[name]["integrity"] == {"bytes": len(data), "sha256": file["sha256"]}
        original = {"type": "text", "text": json.dumps(result)}
        readable = data.decode("utf-8")
        assert readable.strip() and "\ufffd" not in readable
        assert render({"content": [original]})["content"] == [original, {"type": "text", "text": readable}]
    shutil.copytree(task, inputs, ignore=shutil.ignore_patterns("tests", "solution"))
    assert task_digest(inputs) == read(run / "run.json")["task_sha256"]
    assert grade(run, load_rubric(task), write=False) == read(proof / "grade.json")
    rewards = trial["verifier_result"]["rewards"]
    assert rewards == read(proof / "reward.json") == {"score": 1.0, "pass": 1}
    print(rewards)
PY
```
