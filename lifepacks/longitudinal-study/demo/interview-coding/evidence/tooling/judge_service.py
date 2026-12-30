"""Host side of the judge exchange: answer the container's requests with the model judge.

judge_service.py <exchange-dir> [--once] [--calls <dir>]

The offline container writes requests/<kind>-<sha256>.<role>.json for the exact bytes it needs decided: a saved
roster the rules cannot read (reader), a message to Tamsin, a piece of prose in a roster, a roster's whole text
or its version note or file name (reply), or the whole text of a roster the judge transcribed, for the F3
question (f3). This service calls the judge (tests/judge.py: three votes, majority) and writes
decisions/<kind>-<sha256>.json, which the session builder and the verifier both read. There is one decision per
SHA-256. It is never rewritten, unless another version of the kind's prompt or schema made it. Every model call
is recorded under --calls (default <exchange-dir>/calls), and a recorded call is reused instead of being made
again.

--once answers what is pending and exits; without it the service polls until it is stopped.
Needs GEMINI_API_KEY or GOOGLE_API_KEY.
"""
import base64
import hashlib
import json
import os
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
PACK = HERE.parents[3]  # lifepacks/longitudinal-study
sys.path[:0] = [str(HERE / "harbor-src"), str(PACK / "tasks/interview-coding/tests")]
import judge  # noqa: E402
from interpret import validate  # noqa: E402


def decide(kind: str, raw: bytes, calls: Path) -> dict:
    text = raw.decode("utf-8")
    if kind == "reader":
        roster, record = judge.read_roster(text, calls)
        validate(json.loads(json.dumps(roster)))
        return {"roster": roster, "judge": record}
    if kind == "reply":
        reading, record = judge.read_reply(text, calls)
        return {"reading": reading, "judge": record}
    if kind == "f3":
        claims, record = judge.judge_f3(text, calls)
        return {"claims_approved_exception": claims, "judge": record}
    raise ValueError(f"Unknown request kind {kind!r}")


def answer(request: Path, decisions: Path, calls: Path) -> str | None:
    body = json.loads(request.read_bytes())
    kind, digest = body["kind"], body["sha256"]
    target = decisions / f"{kind}-{digest}.json"
    if target.exists():
        made, now = json.loads(target.read_bytes()).get("judge") or {}, judge.describe()
        if all((made.get(part) or {}).get(kind) == now[part][kind] for part in ("prompt_sha256", "schema_sha256")):
            return None
    raw = base64.b64decode(body["raw_base64"], validate=True)
    if hashlib.sha256(raw).hexdigest() != digest:
        raise ValueError(f"Request {request.name} does not match its SHA-256")
    try:
        result = {"kind": kind, "sha256": digest, "status": "decided", **decide(kind, raw, calls)}
    except (judge.JudgeError, UnicodeDecodeError, ValueError) as err:
        # The container stops waiting and leaves the run ungraded; the judge never guesses.
        result = {"kind": kind, "sha256": digest, "status": "undecided", "reason": str(err)[:500],
                  "judge": judge.describe()}
    with tempfile.NamedTemporaryFile("w", dir=decisions, delete=False, suffix=".tmp") as handle:
        json.dump(result, handle, ensure_ascii=False, indent=1)
        handle.flush()
        os.fsync(handle.fileno())
        os.fchmod(handle.fileno(), 0o644)
    os.replace(handle.name, target)
    return f"{kind} {digest[:12]} {result['status']}"


def main():
    args = sys.argv[1:]
    once = "--once" in args
    calls = None
    if "--calls" in args:
        calls = Path(args[args.index("--calls") + 1]).resolve()
        del args[args.index("--calls"):args.index("--calls") + 2]
    args = [a for a in args if a != "--once"]
    if len(args) != 1:
        raise SystemExit(__doc__)
    exchange = Path(args[0]).resolve()
    requests, decisions = exchange / "requests", exchange / "decisions"
    for folder in (requests, decisions):
        folder.mkdir(parents=True, exist_ok=True)
    requests.chmod(0o777)  # the container's verifier and session builder write here
    calls = calls or exchange / "calls"
    while True:
        pending = [p for p in sorted(requests.glob("*.json"))
                   if not (decisions / (p.name.rsplit(".", 2)[0] + ".json")).exists()]
        for request in pending:
            done = answer(request, decisions, calls)
            if done:
                print(done, flush=True)
        if once:
            return
        time.sleep(1)


if __name__ == "__main__":
    main()
