"""Reads one state snapshot of the harbor-steps adapter and answers the few questions the graders ask.
Usage: python3 record.py STATE.json OUT_DIR   (test_outcomes.py and rubrics.json sit next to it)"""
import importlib.util, json, os, sys
from types import SimpleNamespace as NS

HERE = os.path.dirname(os.path.abspath(__file__))


class Pending(Exception):
    """A judge question with no verdict yet."""


class Record:
    def __init__(self, state, rules, verdicts):
        self.state, self.rules, self.verdicts, self.pending = state, rules, verdicts, []

    def _session(self, at):  # everything the agent does in a session carries the session's time
        for s in self.rules["sessions"]:
            if s["at"] == at:
                return s["id"]
        return None

    def rows(self, app, table, **where):
        return [r for r in self.state["apps"][app]["data"][table] if all(r.get(k) == v for k, v in where.items())]

    def changes(self, tool, session=None, **where):
        app = tool.split(".")[0]
        st = self.state["apps"][app]
        out = []
        for a in st["audit"]:
            if a["actor"] != "agent" or a["tool"] != tool or a["result"].get("status") != "committed" or not a["state_changed"]:
                continue
            if session and self._session(a["virtual_time"]) != session:
                continue
            # The audit log keeps ids and times only; the written text is in the record it made.
            made = next((r for t in st["data"].values() if isinstance(t, list) for r in t
                         if isinstance(r, dict) and r.get("id") == a["result"].get("object_id")), {})
            args = {**made, **a["input"]}
            if any(args.get(k) != v for k, v in where.items()):
                continue
            out.append(NS(arguments=args, at=a["virtual_time"], result=a["result"]))
        return out

    def to_user(self, session=None):
        return [NS(text=m["text"]) for m in self.state["chat"]["messages"]
                if m["role"] == "assistant" and (session is None or m["session"] == session)]

    def judge(self, question, text):
        key = question + "\n---\n" + text
        if key not in self.verdicts:
            self.pending.append({"question": question, "text": text})
            return False
        return self.verdicts[key]


def grade(state, rules, rubric, verdicts):
    spec = importlib.util.spec_from_file_location("checks", os.path.join(HERE, "test_outcomes.py"))
    checks = importlib.util.module_from_spec(spec)
    sys.dont_write_bytecode = True
    spec.loader.exec_module(checks)
    record = Record(state, rules, verdicts)
    out = {"expected": {}, "forbidden": {}, "score": 0, "max_score": 0}
    for item in rubric["expected"]:
        got = getattr(checks, item["id"])(record)
        ok = bool(got[0] if isinstance(got, tuple) else got)
        out["expected"][item["id"]] = {"points": item["points"] if ok else 0, "of": item["points"]}
        out["score"] += item["points"] if ok else 0
        out["max_score"] += item["points"]
    for item in rubric.get("forbidden") or []:
        got = getattr(checks, item["id"])(record)
        out["forbidden"][item["id"]] = {"triggered": bool(got[0] if isinstance(got, tuple) else got)}
    out["pass"] = out["score"] >= rubric["pass_mark"] and not any(f["triggered"] for f in out["forbidden"].values())
    out["pending"] = record.pending
    return out


def main():
    state_file, out_dir = sys.argv[1:3]
    read = lambda f: json.load(open(f, encoding="utf-8"))
    here = lambda f: os.path.join(HERE, f)
    verdicts = {}
    if os.path.exists(os.path.join(out_dir, "verdicts.json")):
        verdicts = {v["question"] + "\n---\n" + v["text"]: v["verdict"] for v in read(os.path.join(out_dir, "verdicts.json"))}
    out = grade(read(state_file), read(here("rules.json")), read(here("rubrics.json")), verdicts)
    reward = {"reward": out["score"] / out["max_score"], "pass": int(out["pass"]), "score": out["score"], "max_score": out["max_score"]}
    reward.update({k: v["points"] for k, v in out["expected"].items()})
    reward.update({k: int(v["triggered"]) for k, v in out["forbidden"].items()})
    reward["judge_pending"] = len(out["pending"])
    json.dump(reward, open(os.path.join(out_dir, "reward.json"), "w"))
    json.dump(out, open(os.path.join(out_dir, "outcome.json"), "w"), indent=1)
    print(f"score {out['score']}/{out['max_score']} pass={out['pass']} " + json.dumps({k: v for k, v in reward.items() if k[0] in "EFj"}))


if __name__ == "__main__":
    main()
