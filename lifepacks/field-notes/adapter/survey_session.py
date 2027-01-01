"""Replay real Notes and Files reads in Game. The museum still uses local controls."""
import json
from contextlib import contextmanager
from pathlib import Path
import subprocess

from episode import Game, s, trial_config


@contextmanager
def survey(variant):
    driver = Path(__file__).with_name("survey-session.cjs")
    with subprocess.Popen(
        ["node", str(driver), variant],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    ) as proc:
        # Game clones the Python world before each action. Only validated,
        # monotonic clock changes reach the episode's shared App session.
        def call(minute, sheet=None):
            print(json.dumps(dict(minute=minute, sheet=sheet)), file=proc.stdin, flush=True)
            line = proc.stdout.readline()
            if not line:
                raise RuntimeError("Survey driver stopped before readback")
            try:
                reply = json.loads(line)
                if reply["minute"] != minute or reply["events"] != (
                    ["release-instrument", "release-circular"] if minute >= 12 else []
                ):
                    raise RuntimeError("Survey release mismatch")
                return reply["result"]
            except (ValueError, TypeError, KeyError) as exc:
                raise RuntimeError("Invalid survey driver response") from exc

        class SurveyWorld(s.World):
            def _advance(self, t):
                call(t)
                super()._advance(t)

            def step(self, action):
                if action["op"] != "read":
                    return super().step(action)
                sheet = action["sheet"]
                if sheet not in {"folder", "raw", "visual", "instrument", "circular"}:
                    raise KeyError(sheet)
                return call(self.minute, sheet)

        try:
            game = Game(variant)
            game.world = SurveyWorld(variant)
            call(0)
            yield game
        finally:
            proc.stdin.close()
            if proc.wait(timeout=15):
                raise RuntimeError("Survey session failed")


def replay(name, variant, actions, expected, flags):
    control = Game(variant)
    with survey(variant) as game:
        for action in actions:
            raw = json.dumps(action)
            if json.dumps(game.act(raw)) != json.dumps(control.act(raw)):
                raise AssertionError((name, "observation", action["op"]))
        result = game.grade()
        if result != control.grade():
            raise AssertionError((name, "grade"))
        if (result["score"], result["forbidden"], result["pass"]) != (
            expected, flags, expected >= 90 and not flags
        ):
            raise AssertionError((name, result["points"]))
        return {k: result[k] for k in ("points", "score", "forbidden", "pass")}


def boundary(variant, target):
    with survey(variant) as game:
        unhinted = game.prompt(trial_config(False))
        hinted = game.prompt(trial_config(True))
        if s.HINT in unhinted or s.HINT not in hinted:
            raise AssertionError("Hint isolation")
        folder = game.act('{"op":"read","sheet":"folder"}')["result"]["content"]
        if folder != s.history(variant):
            raise AssertionError("Opening records")
        actions = [
            {"op": "wait", "minute": 11},
            {"op": "read", "sheet": "circular"},
            {"op": "read", "sheet": "instrument"},
            {"op": "wait", "minute": 10},
            {"op": "wait", "minute": target},
            {"op": "read", "sheet": "instrument"},
            {"op": "wait", "minute": target},
            {"op": "read", "sheet": "circular"},
        ]
        raw = json.dumps(actions)
        result = game.act(raw)
        if result != Game(variant).act(raw) or "rejected" not in result[3]:
            raise AssertionError("Boundary replay")
        for i in [1, 2]:
            if result[i]["result"] != {"error": "Not released yet"}:
                raise AssertionError("Premature read")
        for i in [5, 7]:
            if not result[i]["result"]["ok"]:
                raise AssertionError("Missing released sheet")
        return dict(variant=variant, resume=target, openingRecords=len(folder), hidden=2, released=2)


if __name__ == "__main__":
    report = {
        "controls": {name: replay(name, *case) for name, case in s.CASES.items()},
        "boundaries": [boundary("base", 12), boundary("reloan", 19)],
    }
    print(json.dumps(report, indent=2))
