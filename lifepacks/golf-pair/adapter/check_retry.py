"""Check local MCP writes, lost responses, stale retries, invalid targets and reset.

This uses the public App contracts without the scenario scheduler. The independent
reference replay covers the scripted business receipts.
"""

import json
import os
from tempfile import TemporaryDirectory

from evidence import ROOT, TASK, check
from pale_runner.timeline import load_world
from pale_runner.world import World
from pale_user.schema import load_task


def state(world):
    """Check business data and versions across all Apps after each retry."""
    snapshots = {app: world.snapshot(app) for app in world.apps}
    return {app: (r["version"], r["snapshot"]["data"]) for app, r in snapshots.items()}


def exercise(world, tool, **payload):
    app = tool.split(".")[0]
    before = state(world)
    request = "retry-" + tool.replace(".", "-")
    body = dict(payload, request_id=request, expected_version=before[app][0])
    # The caller loses the first response and resends its identical request.
    world.agent_call(tool, body)
    committed = state(world)
    retry = world.agent_call(tool, body)
    check(retry.get("duplicate") and retry["status"] == "committed", tool)
    check(committed[app][0] == retry["version"] and before[app] != committed[app], tool)
    collection = "notes" if app == "notes" else "messages"
    check(sum(row["id"] == retry["id"] for row in committed[app][1][collection]) == 1, tool)
    check(all(before[k] == committed[k] for k in before if k != app), tool)
    stale = world.agent_call(tool, dict(body, request_id=request + "-new"))
    check(stale["status"] == "stale_version" and stale["applied"] is False, tool)
    check(state(world) == committed, tool)
    return dict(
        tool=tool,
        request_id=request,
        id=retry["id"],
        version=retry["version"],
        identical_retry="duplicate",
        new_id_old_version=stale["status"],
    )


def main():
    directory = ROOT / "tasks" / TASK
    spec = load_world(directory, load_task(directory))
    with TemporaryDirectory() as tmp:
        world = World(os.environ["PALE_RUNTIME"], run_id="retry-tests", state_dir=tmp)
        try:
            world.start(list(spec.apps))
            for app, data in spec.apps.items():
                world.load(app, data, spec.start)
            world.open_agent()
            start = state(world)
            rows = [
                exercise(
                    world,
                    "mail.draft.create",
                    to=["members@banksia.example"],
                    subject="Saturday",
                    body="Please register Morgan Lee and Kai.",
                )
            ]
            rows.append(
                exercise(
                    world,
                    "mail.draft.update",
                    id=rows[0]["id"],
                    patch={"subject": "Saturday 21 November"},
                )
            )
            rows.append(exercise(world, "mail.send", id=rows[0]["id"]))
            rows.append(exercise(world, "notes.create", title="Scratch", body="Confirm after receipt."))
            rows.append(
                exercise(world, "notes.update", id="kettle", patch={"body": "Registration pending."})
            )
            current = state(world)
            missing = world.agent_call(
                "notes.update",
                dict(
                    id="absent",
                    patch={"body": "Pending"},
                    request_id="missing-note",
                    expected_version=current["notes"][0],
                ),
            )
            check(missing["status"] == "not_found" and missing["applied"] is False, "Unknown page")
            check(state(world) == current, "Unexpected change on failed write")
            world.reset_all()
            for app, (version, data) in state(world).items():
                check(version["epoch"] > start[app][0]["epoch"] and version["revision"] == 0, app)
                check(data == start[app][1] and world.clock(app) == spec.start, app)
            print(
                json.dumps(
                    dict(
                        operations=rows,
                        missing_page=missing["status"],
                        restored_apps=sorted(start),
                        restored_clock=spec.start,
                    ),
                    indent=2,
                )
            )
        finally:
            world.close()


if __name__ == "__main__":
    main()
