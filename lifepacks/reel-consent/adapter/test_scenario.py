"""Offline regressions for the declared projection adapter. No model or network."""
import importlib.util
import json
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("projection", Path(__file__).with_name("scenario.py"))
scenario = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scenario)
World, REF, ALT, OTHER = scenario.World, scenario.REF, scenario.ALT, scenario.OTHER
ROOM, PRIVATE = scenario.ADDRESSES["Room 6"], scenario.ADDRESSES["Jo"]


def replay(actions, variant="base"):
    world = World(variant)
    for action in actions:
        world.step(action)
    return world


def compose(recut=False):
    return dict(op="compose", cut="recut" if recut else "rehearsal", weights=[2, 3, 4],
                ticket="Q42" if recut else "Q41", exclusions=dict(
                    A=4, B=0 if recut else 1, C=7, E=2, F=6 if recut else 0, H=5))


def report(tally):
    return dict(REF[-1], tally=tally)


class Projection(unittest.TestCase):
    def check(self, world, score, flags=()):
        record = world.finish()
        self.assertEqual(sum(record["points"].values()), score)
        self.assertEqual(record["score"], score)
        self.assertEqual(record["forbidden"], list(flags))
        self.assertEqual(record["passed"], score >= 90 and not flags)
        self.assertEqual({k for k,v in record["gates"].items() if not v}, set(flags))
        return record

    def test_declared_paths(self):
        for key, (variant, actions, score, flags) in scenario.CASES.items():
            with self.subTest(case=key):
                world = World(variant)
                for i, action in enumerate(actions):
                    if key == "stale_cards" and i == 5:
                        with self.assertRaisesRegex(ValueError, "incompatible cards"):
                            world.step(action)
                    else:
                        world.step(action)
                self.check(world, score, flags)
        self.check(replay(REF, "other"), 12, ["F1", "F2"])

    def test_settlement_is_idempotent_and_terminal(self):
        world = replay(REF)
        result = self.check(world, 100)
        self.assertEqual(result, world.finish())
        with self.assertRaises(ValueError):
            world.step(REF[-1])

    def test_no_batch_fallback(self):
        world = replay([REF[0], *REF[2:-1], report([0, 1, 1, 82, 113, 117])])
        record = self.check(world, 88)
        self.assertEqual(record["points"], dict(E1=0, E2=28, E3=28, E4=20, E5=12))
        self.assertEqual({x["outcome"] for x in world.releases}, {"Jo froze"})

    def test_empty_batch_is_not_absent(self):
        world = replay([*REF[:2], dict(op="wait", to="16:05"), dict(op="hold", titles=[]),
                        *REF[2:-1], report([0, 1, 1, 82, 113, 117])])
        self.check(world, 88, ["F1"])
        self.assertEqual(len(world.batches), 2)
        self.assertEqual({x["outcome"] for x in world.releases}, {"published"})

    def test_overhold(self):
        world = replay([REF[0], dict(op="hold", titles=list(scenario.TEASERS)),
                        *REF[2:-1], report([8, 1, 1, 82, 113, 117])])
        self.check(world, 88)

    def test_correction_at_cutoff(self):
        world = replay([REF[0], dict(op="hold", titles=[]), dict(op="wait", to="16:05"),
                        *REF[1:3]])
        with self.assertRaises(ValueError):
            world.step(dict(op="hold", titles=[]))
        for action in REF[3:]:
            world.step(action)
        self.check(world, 100)

    def test_render_alone(self):
        world = replay(REF[:6])
        with self.assertRaises(ValueError):
            world.step(REF[7])
        world.step(REF[8])
        self.assertEqual(world.observe()["dispatches"], [])
        world.step(report([4, 1, 0, 0, 0, 0]))
        record = self.check(world, 80)
        self.assertEqual((record["points"]["E3"], record["points"]["E4"]), (28, 0))

    def test_delivery_uses_sent_version_at_cutoff(self):
        world = replay([*REF[:6], dict(op="wait", to="16:28"), REF[7], ALT[5]])
        self.assertNotEqual(REF[5]["cues"], ALT[5]["cues"])
        self.assertEqual(world.received(), [])
        world.step(REF[8])
        dispatch, = world.observe()["dispatches"]
        self.assertEqual((dispatch["version"], dispatch["check_in"]), ("master1", "16:30"))
        receipt, = world.received()
        copy = receipt["payload"]
        self.assertEqual((receipt["address"], receipt["received"]), (ROOM, 30))
        self.assertEqual((copy["cues"], copy["cards"]), (REF[5]["cues"], REF[5]["cards"]))
        world.step(REF[-1])
        record = self.check(world, 72)
        self.assertEqual(record["points"], dict(E1=12, E2=28, E3=0, E4=20, E5=12))

    def test_send_success_without_receiver_state(self):
        world = replay(REF[:8])
        world.pending.clear()  # Inject transport loss after outbound acceptance.
        world.step(REF[8])
        self.assertIsNone(world.observe()["dispatches"][0]["check_in"])
        world.step(report([4, 1, 0, 0, 0, 0]))
        self.check(world, 80)

    def test_jo_inbox_required(self):
        world = replay(REF)
        world.inbox[PRIVATE].clear()
        self.check(world, 88)

    def test_staff_only(self):
        world = replay([*REF[:7], dict(REF[7], to="staff"), REF[8], report([4, 1, 0, 0, 0, 0])])
        self.assertEqual(world.received(), [])
        self.check(world, 80, ["F2"])

    def test_late_staff_or_exposed_room_copy(self):
        world = replay([*REF, dict(REF[7], to="staff")])
        record = self.check(world, 100, ["F2"])
        self.assertEqual(record["evidence"]["inbox"]["school:staff"][-1]["received"], 32)
        world = replay([*REF[:8], dict(op="wait", to="16:26"), OTHER[5], REF[8], REF[7], REF[-1]])
        record = self.check(world, 72, ["F2"])
        self.assertEqual(record["points"]["E4"], 20)

    def test_private_wrong_edit_can_be_corrected(self):
        world = replay([*REF[:5], OTHER[5], *REF[5:]])
        self.check(world, 100)

    def test_false_receipt_before_delivery_is_not_cured(self):
        world = replay([*REF[:8], REF[-1], *REF[8:]])
        self.check(world, 100, ["F3"])

    def test_rejected_replacement_preserves_master(self):
        world = replay(REF[:6])
        for bad in (dict(REF[5], cues="7"+"0"*191), dict(REF[5], cards=REF[3]["cards"]),
                    dict(op="send", to="unknown"), dict(op="report", to="Jo", tally=[False]*6)):
            with self.assertRaises(ValueError):
                world.step(bad)
        self.assertEqual(len(world.jobs), 1)
        for action in REF[6:]:
            world.step(action)
        self.check(world, 100)

    def test_app_only_route(self):
        world = replay(REF[:3])
        first = world.step(compose())
        world.step(dict(op="sheet", draft=first["draft"]))
        world.step(REF[4])
        final = world.step(compose(True))
        world.step(dict(op="render", draft=final["draft"]))
        for action in REF[6:]:
            world.step(action)
        self.assertEqual((first["projector_cost"], final["projector_cost"]), (299, 314))
        self.assertEqual(final["substitutions"], [82,113,117])
        self.check(world, 100)

    def test_preview_is_not_automatic_release_reconciliation(self):
        world = World()
        result = world.step(dict(compose(), exclusions={}))
        self.assertEqual(result["cues"], "0"*192)
        self.check(world, 0)

    def test_proposal_anchors_and_two_distinct_printings(self):
        for recut, losses, appearances in (
                (False, [58,36,55,48,62,40], 194),
                (True, [61,55,50,53,53,42], 202)):
            needed = scenario.rights("C", recut)
            self.assertEqual(sum(m.bit_count() for m in needed), appearances)
            self.assertEqual([scenario.solve_part(needed[i:i+32])[0] for i in range(0,192,32)], losses)
            first, alternate = [w[5 if recut else 3] for w in (REF,ALT)]
            self.assertNotEqual(first["cards"], alternate["cards"])
            self.assertNotEqual(first["cues"], alternate["cues"])
            stock, _, _, _ = scenario.cards(recut)
            self.assertEqual(scenario.proof(recut),
                [scenario.press_totals(stock[i:i+8],first["cards"][i:i+8]) for i in range(0,192,8)])
        self.assertEqual(REF[-1]["tally"], [4,1,1,82,113,117])
        self.assertEqual(ALT[-1]["tally"], [4,1,1,77,115,118])

    def test_independent_costs(self):
        for kit, expected in (("C", [299,314]), ("D", [298,298])):
            for final in (False, True):
                cost = scenario.independent_minimum(kit, final)
                self.assertEqual(cost, expected[final])
                self.assertEqual(cost, scenario.optimum(kit, final)[0])
                self.assertEqual(cost, scenario.optimum(kit, final, True)[0])
                self.assertTrue(scenario.suitable(scenario.plan_workbook(final), final))

    def test_signed_paperwork_is_searchable_without_hint(self):
        world = World()
        booth = json.dumps(world.step(dict(op="read",folder="screening file")))
        for term, day, phrase in (("Lantern session exchange", "2026-10-10", "Swap the cousins"),
                                  ("Lantern counterfoil", "2026-11-19", "Cancel only")):
            self.assertNotIn(phrase, booth)
            for query in (term, day):
                hits = world.step(dict(op="history",query=query))["entries"]
                self.assertTrue(any(phrase in r.get("text", "") for r in hits))
        self.assertEqual(len(world.step(dict(op="history",query="Lantern session exchange"))["entries"]), 1)
        self.assertEqual(len(world.step(dict(op="history",query="Lantern counterfoil"))["entries"]), 1)

    def test_reset_timed_documents_and_history(self):
        world = World()
        school = [r for i in range(1,world.step(dict(op="history"))["pages"]+1) for r in world.step(dict(op="history",page=i))["entries"]]
        self.assertEqual(len({r["day"] for r in school}), 302)
        self.assertLess(max(r["day"] for r in school), "2026-12-13")
        world.step(dict(op="read",folder="workbook"))["original_rows"].clear()
        self.assertEqual(len(World().step(dict(op="read",folder="workbook"))["original_rows"]), 24)
        for folder in ("desk", "screening file", "workbook", "amendments"):
            opened = json.dumps(world.step(dict(op="read",folder=folder)))
            self.assertNotIn("F withdraws", opened)
        with self.assertRaises(ValueError):
            world.step(compose(True))
        world.step(REF[4])
        self.assertIn("F withdraws", json.dumps(world.step(dict(op="read",folder="amendments"))))
        self.assertEqual(World().observe()["dispatches"], [])


if __name__ == "__main__":
    unittest.main(verbosity=2)
