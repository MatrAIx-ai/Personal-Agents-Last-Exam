"""Optional semantic adjudication through the signed-in Codex CLI.

Use on the exact same 5+1 traces. There are no extra agent turns. Use only
one adjudicator configuration throughout a batch. Each semantic question uses
PALE's native LLMJudge prompt, its binary schema, and three independent votes.
No model is called by regrade(), or without --allow-judge.
"""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import subprocess
import tempfile

from pale_runner.grading import LLMJudge, _JUDGE_SCHEMA, _JUDGE_SYSTEM, grade, load_rubric
from pale_runner.verify import verify
from pale_runner.world import task_digest
from pale_user.llm import LLM, schema_problems

MODEL = "gpt-6-astra"
CLI = "codex-cli 0.172.0"
EFFORT = "low"
VOTES = 3
NAME = "codex-cli:" + MODEL
LOG = "judge-votes.jsonl"
ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks" / "wedding-cue-card"


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def encoded(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True)


def digest(data):
    return sha256(data.encode("utf-8")).hexdigest()


def now():
    return datetime.now(timezone.utc).isoformat()


def command():
    return ["codex", "exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check",
            "--sandbox", "read-only", "--disable", "shell_tool", "--json", "--color", "never",
            "-m", MODEL, "-c", 'model_reasoning_effort="low"', "-c", 'approval_policy="never"',
            "-c", 'web_search="disabled"', "--output-schema", "schema.json", "-"]


def parse(result):
    usage = answer = None
    check(result.returncode == 0, "Codex CLI call failed")
    for line in result.stdout.splitlines():
        obj = json.loads(line)
        check(obj["type"] not in {"error", "turn.failed"}, "Provider turn failed")
        if obj["type"] == "item.completed":
            item = obj["item"]
            check(item["type"] in {"agent_message", "reasoning"}, "Unexpected tool or remote action")
            if item["type"] == "agent_message":
                answer = json.loads(item["text"])
        if obj["type"] == "turn.completed":
            usage = obj.get("usage")
    check(isinstance(usage, dict) and "input_tokens" in usage and "output_tokens" in usage, "No usage counters")
    check(isinstance(answer, dict) and not schema_problems(answer, _JUDGE_SCHEMA), "Malformed vote")
    return answer, {k: v for k, v in usage.items() if "tokens" in k and isinstance(v, int)}


class Ballots(LLM):
    name = NAME
    effort = EFFORT

    def __init__(self, path, *, live=False):
        self.path = path
        self.live = live
        self.cursor = 0
        self.events = [] if live else [json.loads(line) for line in path.read_text().splitlines()]
        self.error = False

    def complete(self, system, user, schema=None):
        check(system == _JUDGE_SYSTEM and schema is None, "Unexpected PALE prompt")
        prompt = system + "\n\n" + user
        key = dict(seq=self.cursor + 1, model=MODEL, effort=EFFORT, program=CLI,
                   system_sha256=digest(system), input_sha256=digest(prompt),
                   schema_sha256=digest(encoded(_JUDGE_SCHEMA)))
        event = self.submit(key, prompt) if self.live else self.events[self.cursor]
        self.cursor += 1
        check(all(event[k] == v for k, v in key.items()), "Ballot does not match the question")
        check(not event.get("error") and isinstance(event.get("usage"), dict), "Unusable vote")
        check(not schema_problems(event["answer"], _JUDGE_SCHEMA), "Malformed archived vote")
        self.served.saw(program=CLI)
        return encoded(event["answer"])

    def submit(self, key, prompt):
        check(self.live and not self.error, "Further adjudication disabled")
        event = dict(**key, started_at=now())
        try:
            with tempfile.TemporaryDirectory(prefix="wedding-cue-card-vote-") as scratch:
                Path(scratch, "schema.json").write_text(encoded(_JUDGE_SCHEMA))
                env = {k: v for k, v in os.environ.items() if k in
                       {"HOME", "PATH", "LANG", "LC_ALL", "USER", "TMPDIR", "CODEX_HOME"}}
                result = subprocess.run(command(), text=True, cwd=scratch, env=env,
                                        capture_output=True, timeout=480, input=prompt)
                event["answer"], event["usage"] = parse(result)
        except Exception as exc:
            self.error = True
            event["error"] = type(exc).__name__
            raise ValueError("Unusable ballot, see " + LOG) from None
        finally:
            event["finished_at"] = now()
            with self.path.open("a", encoding="utf-8") as stream:
                stream.write(encoded(event) + "\n")
        return event


def evaluate(folder, rubric, ballots):
    result = grade(folder, rubric, judge=LLMJudge(ballots, tries=1), votes=VOTES, write=False)
    check(result.get("gradable") and result.get("not_graded") == [] and result.get("percent") is not None,
          "Incomplete grade")
    check(ballots.cursor == len(result["questions"]) * VOTES, "Wrong number of votes")
    return result


def regrade(folder, rubric):
    """Reproduce grading without credentials, subprocess calls or network requests."""
    folder = Path(folder)
    ballots = Ballots(folder / LOG)
    result = evaluate(folder, rubric, ballots)
    check(ballots.cursor == len(ballots.events), "Unused ballots")
    return result


def adjudicate(folder, task, rubric):
    before = read(folder / "grade.json")
    check(before.get("judge") is None and before.get("gradable"), "Expected a native provisional grade")
    check(read(folder / "run.json")["task_sha256"] == task_digest(task), "Different task digest")
    check(before["rubric_sha256"] == rubric.sha256, "Different rubric")
    check(all(c.ok for c in verify(folder)), "Audit failed")
    check(grade(folder, rubric, write=False) == before, "Provisional grade does not reproduce")
    for item in before["expected"] + before["forbidden"]:
        check(not item.get("not_graded") or item["not_graded"].startswith("needs a judge:"),
              "An item failed for reasons other than a missing judge")
    path = folder / LOG
    check(not path.exists() and not (folder / "grade.prejudge.json").exists(), "Never overwrite a vote or prior attempt")
    path.touch(exist_ok=False)
    ballots = Ballots(path, live=True)
    result = evaluate(folder, rubric, ballots)
    check(regrade(folder, rubric) == result, "Offline reproduction failed")
    (folder / "grade.prejudge.json").write_bytes((folder / "grade.json").read_bytes())
    tmp = folder / "grade.new.json"
    tmp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    tmp.replace(folder / "grade.json")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", nargs="+", type=Path, help="PALE execution record directories")
    parser.add_argument("--task", type=Path, default=TASK)
    parser.add_argument("--allow-judge", action="store_true",
                        help="Allow an authenticated model for unresolved semantic questions. Default is offline.")
    args = parser.parse_args()
    rubric = load_rubric(args.task)
    if args.allow_judge:
        check(subprocess.check_output(["codex", "--version"], text=True).strip() == CLI, "CLI version mismatch")
    for folder in args.folders:
        if args.allow_judge:
            result = adjudicate(folder, args.task, rubric)
        else:
            result = regrade(folder, rubric)
            check(result == read(folder / "grade.json"), "Grade does not match archived votes")
        print(folder.name, result["score"], result["passed"], len(result["questions"]) * VOTES, "votes")


if __name__ == "__main__":
    main()
