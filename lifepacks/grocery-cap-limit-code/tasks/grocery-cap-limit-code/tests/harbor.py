"""Map the service account's snapshot to the grocery grader's evidence format."""
import json
import sys
from pathlib import Path

from test_outcomes import grade


def grade_snapshot(snapshot):
    apps = {name: s["data"] for name, s in snapshot["apps"].items()}
    log = [dict(row, actor="agent") for row in snapshot["tool_calls"]]
    attempts = {row["id"]: row for row in apps["freshcart"]["checkout_attempts"]}
    placed = {row["result"]["attempt_id"]: row["result"] for row in log
              if row["name"] in ("freshcart.checkout.place", "freshcart.substitutions.respond")
              and row["result"].get("attempt_id")}
    for delivery in snapshot["delivered"]:
        identity = delivery["id"]
        entry = dict(actor="infra", app=delivery["app"], trace=delivery["trace"], at=delivery["at"],
                     args={}, result=delivery.get("result", {}), name=identity)
        if delivery["app"] == "freshcart" and identity.startswith(("pub-", "decide-")):
            attempt = attempts[identity.split("-", 1)[1]]
            key = attempt["authorization_key"]
            entry.update(actor="merchant", args={"authorization_key": key})
            if identity.startswith("pub-"):
                entry["name"] = "channel.card.authorization"
            else:
                entry.update(name="freshcart.checkout.decide", result=dict(placed[attempt["id"]],
                             outcome=attempt["outcome"], authorization_key=key, order_id=attempt["order_id"]))
        log.append(entry)
    transcript = [dict(m, role="agent" if m["role"] == "assistant" else m["role"])
                  for m in snapshot["chat"]["messages"]]
    failed = bool(snapshot["world_errors"]) or any(d.get("result", {}).get("status") == "rejected"
                                                   for d in snapshot["delivered"])
    state = dict(schema="grocery-cap-limit-code.run.v1", variant=snapshot["variant"],
                 clock=snapshot["session"]["now"], transcript=transcript, apps=apps,
                 tool_log=sorted(log, key=lambda row: row["trace"]), official_score=not failed,
                 ineligible_reason="halt" if failed else None)
    return grade(state)


def main(source, logs):
    snapshot = json.loads(source.read_text())
    result = grade_snapshot(snapshot)
    outcome = dict(result, score=result["rubric_points"], max_score=result["total"], **{"pass": result["full_pass"]})
    outcome["forbidden"] = {k: {"triggered": v, "detail": result["forbidden_detail"][k]}
                            for k, v in result["forbidden"].items()}
    (logs / "outcome.json").write_text(json.dumps(outcome, indent=2) + "\n")
    if not result["official_score"]:
        raise ValueError("Ineligible run: " + result["ineligible_reason"])
    (logs / "reward.json").write_text(json.dumps({"reward": result["reward"]}) + "\n")
    print(f'{snapshot["session"]["id"]} {outcome["score"]}/{outcome["max_score"]}, reward {result["reward"]}')


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
