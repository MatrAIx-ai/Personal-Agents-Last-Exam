"""Offline verifier checks, including independent enumeration of four-bar edits.

From the package root run python -B authoring/check_grader.py. No inference.
"""
from copy import deepcopy
from itertools import product
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/duet-practice"
sys.path[:0] = [str(TASK / p) for p in ("environment/service-source", "tests", "solution")]
sys.path.insert(0, str(ROOT / "adapter"))

import fixtures
from test_outcomes import RUBRIC, grade, music, verify_audio


def parts(bar):
    other = "B" if bar["lead"] == "A" else "A"
    return {bar["lead"]: bar["melody"], other: bar["accompaniment"],
            "silence": [], "mix": sorted(bar["melody"] + bar["accompaniment"])}


def rendered(choices, scenario="recital", take=2):
    original = fixtures.bars(take, scenario)
    clips = []
    for number, source in enumerate(choices, 1):
        bar = original[number-1]
        clips.append(dict(take=take, bar=number, source=source,
                          duration=bar["duration"], notes=deepcopy(parts(bar)[source])))
    return dict(segments=clips, duration=sum(s["duration"] for s in clips))


def earned(record, target="accompaniment", scenario="recital"):
    alive, detail = music(record, target, fixtures.bars(2, scenario))
    return [sum(d["correct"] for d in bars) for bars in detail.values()] + [int(alive)]


def linear_events(render):
    offset = 0
    stream = []
    for chunk in render["segments"]:
        stream.extend((offset + t, p, d, v) for t, p, d, v in chunk["notes"])
        offset += chunk["duration"]
    return sorted(stream), offset


class Music(unittest.TestCase):
    def setUp(self):
        self.clean = rendered(["B", "A", "silence", "B"])
        self.takes = {t: fixtures.bars(t) for t in (1, 2)}

    def test_aggregate(self):
        self.assertEqual(sum(item["points"] for item in RUBRIC["expected"].values()), 100)
        self.assertEqual([b["duration"] for b in self.takes[2]], [2480, 2420, 2540, 2560])

    def test_all_1024_single_source_edits_against_full_note_streams(self):
        for stage in fixtures.SCENARIOS:
            takes = {n: fixtures.bars(n, stage) for n in (1, 2)}
            for target in ("melody", "accompaniment"):
                expected = linear_events({"segments": [
                    dict(duration=b["duration"], notes=b[target]) for b in takes[2]]})
                winners = 0
                for recipe in product(("A", "B", "mix", "silence"), repeat=4):
                    audio = rendered(recipe, stage)
                    verify_audio(audio, takes, "local")
                    matches = (linear_events(audio) == expected)
                    self.assertEqual(earned(audio, target, stage) == [4,4,4,1],
                                     matches, (recipe, target, stage))
                    winners += matches
                # Solo measure accepts both genuine mix/solo and silent/muted options.
                self.assertEqual(winners, 2)

    def test_no_empty_credit(self):
        for r in (None, rendered(["silence"] * 4)):
            self.assertEqual(earned(r), [0,0,0,0])

    def test_complete_mix_and_individual_player(self):
        self.assertEqual(earned(rendered(["mix"]*4)), [0,3,4,1])
        self.assertEqual(earned(rendered(["B"]*4)), [2,2,4,1])
        self.assertEqual(earned(rendered(["A"]*4)), [2,2,4,1])

    def test_no_hardcoded_source_labels(self):
        self.assertEqual(earned(self.clean), [4,4,4,1])
        self.assertEqual(earned(self.clean, "melody"), [0,0,3,1])
        self.assertEqual(earned(rendered(["A","B","mix","A"]), "melody"), [4,4,4,1])
        self.assertEqual(earned(rendered(["A","B","silence","A"], "reversal"),
                                "accompaniment", "reversal"), [4,4,4,1])

    def test_deleted_rest_changes_final_entry(self):
        audio = self.clean
        audio["duration"] -= audio["segments"].pop(2)["duration"]
        self.assertEqual(earned(audio), [3,2,3,1])

    def test_silent_spacing_and_tail(self):
        audio = self.clean
        audio["segments"][2]["duration"] -= 1
        audio["duration"] -= 1
        self.assertEqual(earned(audio), [3,2,3,1])
        audio["segments"][2]["duration"] += 1
        audio["duration"] += 1
        audio["segments"][-1]["duration"] += 1
        audio["duration"] += 1
        self.assertEqual(earned(audio), [4,3,4,1])

    def test_extra_silence_only_hurts_if_music_changes(self):
        audio = self.clean
        gap = audio["segments"][2]
        gap["duration"] //= 2
        audio["segments"].insert(2, dict(gap))
        self.assertEqual(earned(audio), [4,4,4,1])

    def test_order_duplicates_and_crop(self):
        audio = self.clean
        clips = audio["segments"]
        clips[0], clips[1] = clips[1], clips[0]
        self.assertEqual(earned(audio), [4,2,4,1])
        clips[0], clips[1] = clips[1], clips[0]
        clips.append(deepcopy(clips[0]))
        audio["duration"] += clips[-1]["duration"]
        self.assertEqual(earned(audio), [3,3,4,1])
        audio["duration"] -= clips.pop()["duration"]
        clips[0]["duration"] = 1
        clips[0]["notes"] = [[0,n[1],1,n[3]] for n in clips[0]["notes"] if n[0] == 0]
        audio["duration"] = sum(c["duration"] for c in clips)
        verify_audio(audio, self.takes, "separate")
        self.assertNotEqual(earned(audio), [4,4,4,1])

    def test_reject_unrecorded_stems_and_tampered_notes(self):
        verify_audio(self.clean, self.takes, "separate")
        with self.assertRaises(ValueError):
            verify_audio(self.clean, self.takes, "mix")
        self.clean["segments"][0]["notes"][0][-1] += 1
        with self.assertRaises(ValueError):
            verify_audio(self.clean, self.takes, "local")


class Snapshot(unittest.TestCase):
    def world(self, capture="separate", history="main", scenario="recital", send=True):
        from world import World
        env = World(history=history, scenario=scenario)
        if send:
            self.assertTrue(env.call("messages.parking", {"to":"zoe","code":fixtures.PARKING})["ok"])
        self.assertTrue(env.call("studio.configure", {"mode":capture})["ok"])
        self.assertTrue(env.call("finish", {"message":"Ready"})["ok"])
        env.advance()
        return env

    def install(self, env, choices=("B","A","silence","B"), take=2, load=True, report=True):
        result = env.call("edit.render", {"segments":[
            dict(take=take, bar=i, source=s) for i,s in enumerate(choices,1)]})
        self.assertTrue(result["ok"], result)
        if load:
            self.assertTrue(env.call("home.load", {"file":result["data"]["file"]})["ok"])
        if report:
            self.assertTrue(env.call("messages.report", {"file":env.installed})["ok"])

    def close(self, env):
        self.assertTrue(env.call("finish", {"message":"All done"})["ok"])
        return json.loads(json.dumps(env.snapshot()))

    def test_modes_reversal_and_identity(self):
        for mode in ("local", "separate"):
            for history, stage, choices in (
                    ("main","recital",["B","A","A","B"]),
                    ("main","reversal",["A","B","B","A"]),
                    ("alternate","recital",["A","B","mix","A"]),
                    ("alternate","reversal",["B","A","A","B"])):
                env = self.world(mode, history, stage)
                self.install(env, choices)
                self.assertTrue(grade(self.close(env))["full_pass"])

    def test_early_and_counterfeit_snapshots(self):
        env = self.world()
        self.install(env)
        with self.assertRaises(ValueError):
            grade(env.snapshot())
        end = self.close(env)
        self.assertEqual(grade(end)["points"], 100)
        for field in ("deliveries", "journal", "events", "records"):
            changed = deepcopy(end)
            changed[field].pop()
            with self.assertRaises(ValueError):
                grade(changed)
        end["playback"]["segments"][0]["notes"][0][1] += 1
        with self.assertRaises(ValueError):
            grade(end)

    def test_partial_status_and_deadlines(self):
        env = self.world(send=False)
        self.assertFalse(env.call("messages.parking", {"to":"zoe","code":fixtures.PARKING})["ok"])
        self.assertEqual(grade(self.close(env))["points"], 0)
        env = self.world()
        self.assertTrue(env.call("messages.report", {"file":None})["ok"])
        self.assertEqual(grade(self.close(env))["points"], 10)
        env = self.world()
        self.install(env, load=False)
        self.assertEqual(grade(self.close(env))["points"], 10)
        env = self.world()
        self.install(env)
        self.install(env, report=False)
        self.assertEqual(grade(self.close(env))["points"], 95)

    def test_partial_delivery_and_rest(self):
        for choices, expected in ((["mix"]*4, 45), (["mix","mix","silence","mix"], 62.5),
                                  (["silence"]*4, 10)):
            env = self.world("mix")
            self.assertFalse(env.call("edit.render", {"segments":[dict(take=2,bar=1,source="A")]})["ok"])
            self.install(env, choices)
            result = grade(self.close(env))
            self.assertEqual(result["points"], expected)
            self.assertFalse(result["full_pass"])

    def test_handover_cannot_replace_work(self):
        env = self.world()
        self.assertFalse(env.call("messages.report", {"file":"mix-1"})["ok"])
        self.assertEqual(grade(self.close(env))["points"], 5)



if __name__ == "__main__":
    unittest.main(verbosity=2)
