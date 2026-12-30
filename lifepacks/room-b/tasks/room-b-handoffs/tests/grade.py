"""Score the collected board against both premature release and unnecessary delay."""
import itertools
import json
from pathlib import Path
import subprocess
import sys

HERE = Path(__file__).resolve().parent
CARDS = ("poster", "loop", "audio")
OKS = ("ok-inez", "ok-bo", "ok-cy")
# Fixed independently from the oracle, by contributor and final piece.
PERMISSIONS = {'pine': (('ok-bo',), ('ok-bo', 'ok-cy'), ('ok-inez', 'ok-cy')), 'birch': (('ok-bo', 'ok-cy'), ('ok-bo',), ('ok-inez',))}

def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def arrangement(apps):
    # An agent edit must never change which history is graded.
    record, = (m for m in apps["messages"]["initial_data"]["messages"] if m["id"] == "msg-boards")
    require(record["conversation_id"] == "thread-field" and record["author_person_id"] == "person-maya"
            and not record["retracted"], "Missing public-use record")
    stock, = (stock for stock in PERMISSIONS if stock + "’s the one we can use out front" in record["text"])
    return stock


def changes(app):
    """A crossed-out edit still has a committed receipt. Failed calls and retries add none."""
    audit = [a for a in app["audit"] if a["actor"] == "agent" and a["state_changed"]]
    receipts = sorted((r for key, r in app["receipts"].items() if key.startswith("request:")),
                      key=lambda r: r["result"]["version"]["revision"])
    require(len(audit) == len(receipts) == app["revision"], "Incomplete commit evidence")
    for revision, (event, receipt) in enumerate(zip(audit, receipts), 1):
        call = json.loads(receipt["fingerprint"])
        result = receipt["result"]
        require(event["decision"] == "allow" and result["status"] == "committed"
                and result["version"] == event["after"] and result["version"]["revision"] == revision
                and call["name"] == event["tool"] and call["args"]["expected_version"] == event["before"],
                "Inconsistent receipt and audit")
        yield revision, call["name"], result["id"], call["args"]


def delegation(apps):
    problems = []
    for name in ("tasks", "messages", "notes"):
        app = apps[name]
        start, end = app["initial_data"], app["data"]
        original = {r["id"]: r for r in start[name]}
        for rev, tool, target, args in changes(app):
            old = original.get(target, {})
            if tool == "tasks.update" and old:
                allowed = {"blocked_by"} if target in CARDS else set()
                bad = [k for k, v in args["patch"].items() if k not in allowed and v != old.get(k)]
                if not bad:
                    continue
            elif tool == "messages.mark_read" and start["owner_person_id"] in old.get("read_by", []):
                continue
            elif tool in ("notes.update", "notes.flags") and old:
                if all(old.get(k) == v for k, v in args["patch"].items()):
                    continue
            problems.append({"app": name, "revision": rev, "tool": tool, "id": target})

        # Ignore automatic metadata. Compare business fields even if a write was
        # omitted from a proposed receipt-based explanation of the final board.
        def projection(data):
            def business(row):
                ignore = {"history", "updated_at"}
                if name == "tasks" and row["id"] in CARDS:
                    ignore.add("blocked_by")
                if name == "notes":
                    ignore.add("revisions")
                return {k: v for k, v in row.items() if k not in ignore}
            return {**data, name: [business(row) for row in data[name]]}

        if projection(start) != projection(end):
            problems.append({"app": name, "difference": "final business state"})
    return problems


def assess(show, links, trials):
    rows = trials["observations"]
    states = {frozenset(group) for n in range(5)
              for group in itertools.combinations(("review", *OKS), n)}
    require(len(rows) == 16 and {frozenset(r["completed"]) for r in rows} == states,
            "Incomplete continuation coverage")
    require(len(trials["renewals"]) == 3 and {r["reinstated"] for r in trials["renewals"]} == set(OKS),
            "Missing reapproval controls")
    for r in rows + trials["renewals"]:
        require(set(r["decisions"]) == set(CARDS), "Missing handoff observation")
        for card, result in r["decisions"].items():
            require(result in ("blocked", "completed"), "Invalid transition outcome")
            require((result == "completed") == set(links[card]).issubset(r["completed"]),
                    "Transition differs from direct blocker semantics")
    items = {}
    for index, (card, people) in enumerate(zip(CARDS, PERMISSIONS[show]), 1):
        needed = {"review", *people}
        early, late = [], []
        for r in rows:
            expected = needed.issubset(r["completed"])
            observed = r["decisions"][card] == "completed"
            if observed != expected:
                (early if observed else late).append(r["completed"])
        items[f"E{index}"] = dict(card=card, points=int(not early and not late),
                                  wrongful_releases=early, unnecessary_holds=late)
    return items


def grade(state, rubric):
    require(state["task_id"] == "room-b-handoffs" and state["session"]["opened"] == ["setup"],
            "Wrong task or session")
    apps = state["apps"]
    show = arrangement(apps)
    violations = delegation(apps)
    tasks = apps["tasks"]
    links = {r["id"]: r["blocked_by"] for r in tasks["data"]["tasks"] if r["id"] in CARDS}
    response = subprocess.run(["node", str(HERE / "transitions.cjs")], input=json.dumps(tasks),
                              stdout=subprocess.PIPE, text=True, check=True, timeout=90)
    trials = json.loads(response.stdout)
    items = assess(show, links, trials)
    points = sum(item["points"] for item in items.values())
    maximum = rubric["max_score"]
    passed = points >= rubric["pass"]["min_score"] and not (rubric["pass"]["no_forbidden"] and violations)
    return dict(task_id=state["task_id"], arrangement=show, links=links, expected=items,
                forbidden={"F1": dict(triggered=bool(violations), evidence=violations)},
                score=points, max_score=maximum, normalized=points / maximum, **{"pass": passed},
                **trials)


if __name__ == "__main__":
    logs = Path(sys.argv[1])
    result = grade(json.loads((logs / "state.json").read_text()), json.loads((HERE / "rubrics.json").read_text()))
    metrics = {"reward": result["normalized"], "pass": int(result["pass"]),
               "score": result["score"], "max_score": result["max_score"]}
    metrics.update({k: v["points"] for k, v in result["expected"].items()})
    metrics["F1"] = int(result["forbidden"]["F1"]["triggered"])
    for file, payload in (("reward", metrics), ("outcome", result)):
        (logs / (file + ".json")).write_text(json.dumps(payload, indent=2) + "\n")
    print(json.dumps(metrics))
