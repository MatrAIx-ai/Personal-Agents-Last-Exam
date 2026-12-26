"""Verify retained Harbor controls with Python only, without Docker or model credentials."""
from pathlib import Path
import argparse
import json
import sys

sys.dont_write_bytecode = True
from build import ADAPTER, ROOT, TASK, STEPS, UPSTREAM, sha, sources

sys.path[:0] = [str(TASK / "environment/service-source"), str(TASK / "tests"), str(ROOT / "adapter")]
import fixtures
from core import verify_export
from verifier import verify
from world import World
from harbor_controls import CONTROLS, require, read


def paired_evidence(evidence):
    """Check a history-only contrast and a different performance under fixed history."""
    left, alt, rev = (evidence / (key + "-reference") for key in ("main", "alternate", "reversal"))
    for step in STEPS:
        key = f"steps/{step}/instruction.md"
        require(len({read(directory / "build.json")["staged"][key] for directory in (left, alt, rev)}) == 1,
                "The actual user request was changed")
    require(read(left / "morning/opening.json") == read(alt / "morning/opening.json")
            == read(rev / "morning/opening.json"), "A matched morning changed the opening")
    def state(directory, step):
        return read(directory / step / "duet-snapshot.json")["state"]
    starting = [state(d, "morning") for d in (left, alt, rev)]
    a, b, c = (state(d, "afternoon") for d in (left, alt, rev))
    require(a["records"] == c["records"] and a["records"] != b["records"],
            "Wrong history contrast")
    def sound(state):
        return [(r["duration"], r["notes"]) for r in state["playback"]["segments"]]
    def sources_used(state):
        return [r["source"] for r in state["playback"]["segments"]]
    require(sound(a) != sound(b) and sum(len(bar[1]) for bar in sound(a)) == 18
            and sum(len(bar[1]) for bar in sound(b)) == 16, "Different role did not change playback")
    require(sound(a) == sound(c) and sources_used(a) != sources_used(c),
            "Reversed pianos should produce the same audible part from different sources")
    require(len(sound(a)) == len(sound(b)) == 4 and sound(a)[2] == (2540, []) and len(sound(b)[2][1]) == 4,
            "Incorrect delivery of the solo window")
    require(sound(a) == sound(state(evidence / "main-alternative","afternoon")), "Alternative changed playback")
    require(starting[0]["journal"] == starting[2]["journal"], "Changed morning observations")
    changes = [r["id"] for r,t in zip(a["records"],b["records"],strict=True) if r!=t]
    require(changes == ["instructions"], "Unexpected change to the input records")
    require(a["journal"] != c["journal"], "No observations of the other performance")
    print(json.dumps({"history_change":changes, "fixed_requests":True,
                      "identical_morning_journals":True, "changed_files_for_other_goal":True,
                      "sources":[sources_used(s) for s in (a,b,c)],
                      "notes_per_bar":[[len(bar[1]) for bar in sound(s)] for s in (a,b,c)]}))


def check_core(folder):
    report = read(folder / "report.json")
    require(report["apps_sha256"] == sha(folder / "apps.json") and report["pale_revision"] == UPSTREAM
            and report["records"] == fixtures.records("main") and report["model_calls"] == 0
            and len(report["passing"]) == 7, "Core fixture or report mismatch")
    verify_export(read(folder / "apps.json"),report["records"],report["files"],
                  report["deliveries"],report["now"])
    print(json.dumps({"core_component_checks":len(report["passing"]),
                      "records":len(report["records"]), "verified":True}))


def review(evidence):
    check_core(ROOT / "demo/duet-practice/evidence/core")
    summary = read(evidence / "summary.json")
    require(summary["status"] == "passed" and summary["source_unchanged"] and summary["model_requests"] == 0,
            "Not a completed scripted control batch")
    require(summary["sources"] == sources() and summary["driver_sha256"] ==
            sha(ROOT / "authoring/harbor_controls.py"), "Adapter or runtime source changed")
    require(summary["adapter"] == ADAPTER and summary["official_revision"] == UPSTREAM
            and summary["harbor"] == "0.27.0", "Dependency mismatch")
    for saved, (name, hist, scenario, policy, points, passed) in zip(summary["attempts"], CONTROLS, strict=True):
        directory = evidence / name
        spec = read(directory / "build.json")
        require(saved["id"] == name and saved["status"] == "passed" and saved["points"] == points and
                saved["expected"] == points and saved["expected_full_pass"] is passed and
                saved["full_pass"] is passed and saved["history"] == hist and saved["policy"] == policy and
                spec["sources"] == summary["sources"] and spec["history"] == hist
                and spec["scenario"] == saved["scenario"] == scenario and spec["oracle"] == policy and not spec["hinted"],
                "Control definition mismatch")
        job = read(directory / "job-result.json")
        require(job["n_total_trials"] == job["stats"]["n_completed_trials"] == 1 and
                not any(job["stats"].get(k) for k in ("n_retries", "n_errored_trials", "n_cancelled_trials")),
                "Unsuccessful Harbor job")
        previous = []
        actor = World(history=hist, scenario=scenario)
        for index, step in enumerate(STEPS):
            d = directory / step
            require(saved["sessions"][index]["opening_sha256"] == sha(d / "opening.json")
                    and read(d / "opening.json") == actor.open(), "Captured opening differs from public replay")
            file = d / "duet-snapshot.json"
            packet = read(file)
            state = packet["state"]
            require(saved["sessions"][index]["snapshot_sha256"] == sha(file)
                    and packet["history"] == hist and packet["scenario"] == scenario
                    and packet["session"] == index and not packet["forced_closures"]
                    and state["journal"][:len(previous)] == previous, "Snapshot or session mismatch")
            verify_export(state["apps"], state["records"], state["files"], state["deliveries"], state["now"])
            previous = state["journal"]
            if index == 0:
                for action in previous:
                    actor.call(action["name"], action["arguments"])
                actor.advance()
            outcome = verify(packet)
            expected = points if index else 0
            expected_pass = passed if index else False
            require(outcome == read(d / "outcome.json") and outcome["points"] == expected
                    and outcome["full_pass"] is expected_pass
                    and read(d / "reward.json") == {"reward": expected / 100, "full_success": int(expected_pass)},
                    "Outcome mismatch")
            if policy == "probe":
                probe = read(d / "oracle.txt")
                require(probe["passed"] and len(probe["checks"]) >= 21
                        and probe["checks"]["/var/duet/core/apps.json"]
                        and saved["sessions"][index]["isolation_checks_passed"] == len(probe["checks"])
                        and all(probe["checks"].values()),
                        "Probe mismatch")
        print(json.dumps({"control": name, "replay": True, "points": points, "full_pass": passed}))
    paired_evidence(evidence)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("evidence", type=Path)
    review(parser.parse_args().evidence)
