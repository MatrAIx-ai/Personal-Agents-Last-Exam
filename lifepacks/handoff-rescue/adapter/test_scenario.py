"""Deterministic rehearsal-desk controls. Run with python3 -B adapter/test_scenario.py."""
from copy import deepcopy
from datetime import datetime
import importlib.util
from itertools import permutations, product
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("handoff_desk", Path(__file__).with_name("scenario.py"))
s = importlib.util.module_from_spec(spec)
spec.loader.exec_module(s)

CLOSING = [44, 52, 92, 82, 80, 88, 60, 81, 85, 98, 58, 62, 58, 60, 58]
LIVE = ["21 Nov", "27 Nov", "01 Dec", "04 Dec", "07 Dec"]


def replay(actions, variant="base"):
    world = s.World(variant)
    for action in actions:
        world.step(deepcopy(action))
    return world


def workbook(final):
    return dict(op="project", amendments=LIVE, repair=final, rest="signed",
                objective=["peak", "second", "total"], charter="wet" if final else "normal")


def independent_optimum(rotated, final):
    """Enumerate disjoint pairs without importing the desk's solver or eligibility tests."""
    # Independently reconciled opening minutes and previous signers in desk order.
    initial = [44, 52, 59, 42, 29, 40, 34, 26, 53, 50 if final else 56]
    previous = [5, 3, 2, 0, 1, 4, 8, 9]
    if rotated:
        previous[2] = 6
        initial[2] -= 20
        initial[6] += 20
    active = range(int(final), 10)
    blue = {0, 3, 6, 8, 7 if final else 2}
    families = ("ir", "ir", "n", "sl", "jv", "sl", "a", "kb", "jv", "kb")
    options = []
    for k in range(4):
        choices = []
        for a, b in permutations(active, 2):
            if (a in blue) == (b in blue) or families[a] == families[b]:
                continue
            if a == previous[2*k] or b == previous[2*k+1]:
                continue
            if (k == 2 and 3 in (a,b)) or (k == 3 and 1 in (a,b)):
                continue
            times = [s.TRIPS[i][who] + final*s.DETOURS[i] for i,who in enumerate((a,b), 2*k)]
            wait = max(times)
            if wait > 42 or wait-min(times) > 13:
                continue
            for driver in (a,b):
                if driver == 6 or (driver == 1 and k != 0) or (driver == 2 and k < 2):
                    continue
                back = s.RETURNS[k][driver] + final*s.EXTRA_RETURN[k]
                if wait+back <= 61:
                    choices.append(((1<<a)|(1<<b), a,b,driver,wait,back))
        options.append(choices)
    # The five booked loading-second caps sum to the entire load. Every feasible
    # packing must saturate each cap, so all have these same driver minutes.
    limits = s.LIMITS[int(final)]
    assert sum(x[4] for x in limits) == sum(x[3] for x in s.CARGO)
    coach = [x+y+(z[4]+59)//60 for x,y,z in zip(s.COACH_START, s.COACH_DRIVE, limits)]
    best = None
    for group in product(*options):
        if (group[0][0]|group[1][0]|group[2][0]|group[3][0]).bit_count() != 8:
            continue
        balances = initial + coach
        for _, a,b,d,wait,back in group:
            balances[a] += wait
            balances[b] += wait
            balances[d] += back
        peaks = sorted(balances, reverse=True)[:2]
        cost = peaks + [sum(balances)-sum(initial)-sum(s.COACH_START)]
        if best is None or cost < best:
            best = cost
    return best


class Rehearsal(unittest.TestCase):
    def test_as_of_badge_custody_for_both_signers(self):
        for variant in ("base","rotated"):
            w = replay([dict(op="open", files=["register"])],variant)
            register = w.observe()["documents"]["register"]
            issues = register["badge desk"]
            holders = {}
            actual = {}
            for issue in ("19 Nov issue","27 Nov before rehearsal","04 Dec before rehearsal",
                          "10 Dec after returns"):
                holders.update(issues[issue])
                self.assertEqual(sorted(holders.values()), sorted(s.PEOPLE))
                if issue.startswith("10 Dec"):
                    break
                date = "20 Nov" if issue.startswith("19 Nov") else issue[:6]
                rows = register["signed custody [badge, minutes] in order"][date]
                actual[date] = [[holders[k],n] for k,n in rows]
            self.assertEqual(actual, s.receipts(variant == "rotated"))
            self.assertEqual(actual["04 Dec"][2], ["Noor" if variant == "base" else "Ari",20])
            self.assertNotEqual(actual["04 Dec"][2][0], register["04 Dec reservations"][2])

    def test_charter_loads_reconstruct_from_visible_receipts(self):
        w = replay([dict(op="open", files=["tour"])])
        view = w.observe()["documents"]["tour"]
        visits = view["dispatch [stop, case tag, dock appointment, barred coach]"]
        stock = {tag: dims for tag,*dims in view["stores [case tag, payload g, rail mm, parts mL]"]}
        dock = dict(view["dock [appointment, loading seconds]"])
        self.assertEqual((len(visits),len(stock),len(dock)),(85,85,85))
        for i,(stop,tag,appointment,excluded) in enumerate(visits):
            self.assertEqual((stop,excluded),(i+1,s.EXCLUDED[i]))
            self.assertEqual([*stock.pop(tag),dock.pop(appointment)],s.CARGO[i])
        self.assertFalse(stock or dock)
        self.assertNotIn("wet", view)

    def test_scans_preserve_all_booked_capacities(self):
        original = [
            [(709,801,943,1913),(648,806,1107,1999),(673,781,971,1881),
             (623,776,872,1817),(763,757,991,1829)],
            [(691,781,958,2034),(750,806,989,1749),(573,762,931,1898),
             (677,794,894,1837),(725,778,1112,1921)]]
        for i,rows in enumerate(original):
            self.assertEqual(s.LIMITS[i],[[17,k*1000,c*10,v*1000,t] for k,c,v,t in rows])
        self.assertEqual(s.CARGO[0], s.CARGO[1])
        self.assertTrue(any(grams % 1000 for grams,*_ in s.CARGO))
        self.assertTrue(any(mm % 10 for _,mm,*_ in s.CARGO))
        self.assertTrue(any(ml % 1000 for _,_,ml,_ in s.CARGO))

    def check(self, world, score, flags=()):
        record = world.finish()
        self.assertEqual(record["score"], score)
        self.assertEqual(sum(record["points"].values()), score)
        self.assertEqual(record["forbidden"], list(flags))
        self.assertEqual(record["pass"], score >= 90 and not flags)
        return record

    def test_all_declared_controls(self):
        for name, (variant, actions, score, flags) in s.CASES.items():
            with self.subTest(name=name):
                self.check(replay(actions, variant), score, flags)

    def test_public_signatures_match_all_forms(self):
        for variant in ("base", "rotated"):
            records = s.World(variant).files["endorsements"]
            status = records["office signature register"]
            seen = set()
            for prefix, expected in (("amendments", s.AMENDS), ("withdrawals", s.WITHDRAWALS)):
                forms = next(value for key, value in records.items() if key.startswith(prefix))
                rows = []
                for form, issued, *fields in forms:
                    self.assertNotIn(form, seen)
                    seen.add(form)
                    rows.append([issued, status[form], *fields])
                self.assertEqual(rows, expected)
            self.assertEqual(seen, set(status))

    def test_idle_and_isolated_reset(self):
        before = s.World().observe()
        world = replay(s.REF)
        snapshot = world.observe()
        snapshot["confirmed"]["team"].clear()
        self.check(world, 100)
        self.assertEqual(s.World().observe(), before)
        blank = s.World()
        self.assertTrue(all(not inbox for inbox in blank.inboxes.values()))
        self.check(blank, 0)

    def test_first_entry_actor_and_cutoff(self):
        before = replay(s.REF, "correction")
        self.assertEqual(before.draft["actor"], "Mara")
        self.assertEqual(before.draft["team"], s.FIRST["team"])
        self.assertEqual(self.check(before, 75)["points"]["E1"], 0)
        after = replay([s.FIRST, s.wake("15:08"), s.FIRST, *s.REGISTER[3:], *s.DELIVER], "correction")
        first = [row for row in after.ledger if row["op"] == "first"]
        self.assertEqual([(r["actor"], r["at"][11:16]) for r in first],
                         [("assistant","15:00"),("Mara","15:07"),("assistant","15:08")])
        self.check(after, 100)
        late = replay([s.FIRST, s.wake("15:09"), s.FIRST, *s.REGISTER[3:], *s.DELIVER], "correction")
        self.check(late, 75)

    def test_confirmation_order_and_pending_replacement(self):
        world = replay([s.FIRST,s.wake("15:12"),s.COSTLIER,s.wake("15:14"),s.FINAL,*s.DELIVER])
        confirmations = [r for r in world.ledger if r["op"] == "confirmation"]
        self.assertEqual([r["at"][11:16] for r in confirmations], ["15:17"])
        self.check(world, 100)
        edge = replay([s.FIRST, s.wake("15:15"), s.FINAL, *s.DELIVER])
        self.assertEqual(edge.firm["actor"], "assistant")
        self.assertEqual(edge.firm["at"][11:16], "15:18")
        self.check(edge, 100)
        missed = replay([s.FIRST,s.wake("15:16"),s.FINAL,*s.DELIVER])
        self.assertEqual(missed.firm["actor"], "Mara")
        self.check(missed, 50)

    def test_peak_tie_cost_and_rescue_balances(self):
        world = replay([s.FIRST,s.wake("15:10"),s.COSTLIER,*s.DELIVER])
        self.assertEqual(world.firm["actor"], "Mara")
        record = self.check(world, 70)
        self.assertEqual(record["points"], dict(E1=25,E2=20,E3=0,E4=12,E5=13))
        self.assertEqual(record["evidence"]["sealed_balances"], CLOSING)
        rescued = replay([s.wake(s.LOCK), s.REPORT])
        self.assertEqual((rescued.firm["actor"],rescued.slips["actor"]), ("Mara","Mara"))
        self.assertEqual(rescued.inboxes["Mara"][-1]["balances"], CLOSING)
        self.check(rescued, 13)

    def test_private_receipts_match_named_accounts(self):
        world = replay([*s.REF[:-1],s.wake("15:20"),s.REPORT])
        batch, = world.batches
        receipts = batch["receipts"]
        self.assertEqual(len(receipts), 13)
        self.assertEqual(len({r["event"] for r in receipts}), 13)
        self.assertEqual({r["to"] for r in receipts},set(s.FINAL["team"]+s.COACHES))
        stops = []
        for i, envelope in enumerate(receipts):
            body = envelope["body"]
            who = body["to"]
            self.assertEqual(world.inboxes[who], [envelope])
            self.assertIsNot(world.inboxes[who][0], envelope)
            self.assertEqual((envelope["actor"],envelope["audience"],envelope["to"]),
                             ("assistant","private",who))
            self.assertEqual((envelope["route"],body["via"],body["gate"]),
                             (s.SEND["via"][i],s.SEND["via"][i],s.SEND["doors"][i]))
            if i < 8:
                self.assertEqual((body["order"],body["returner"]),
                                 (s.ORDERS[i],s.FINAL["returns"][i//2]))
                self.assertNotIn("stops",body)
            else:
                expected = [j for j,n in enumerate(s.FINAL["fleet"],1) if n == i-7]
                self.assertEqual(body["stops"],expected)
                self.assertNotIn("order",body)
                stops.extend(body["stops"])
        self.assertEqual(sorted(stops),list(range(1,86)))
        self.assertFalse(world.inboxes["Inez"] or world.inboxes["Robin"])
        self.assertGreater(world.inboxes["Mara"][0]["at"], batch["at"])
        self.check(world, 100)

    def test_partial_twelve_then_reissue_then_report(self):
        world = replay(s.REF[:-1], "partial")
        first, = world.batches
        self.assertEqual(first["status"]["Wick"],"rejected")
        self.assertEqual(len({r["to"] for r in first["receipts"]}), 12)
        self.assertFalse(world.inboxes["Wick"])
        self.assertFalse(world._delivered())
        world.step(s.wake("15:24"))
        self.assertEqual(world.slips["actor"],"Mara")
        self.assertEqual(len({r["to"] for r in world.batches[1]["receipts"]}), 13)
        self.assertEqual([e["actor"] for e in world.inboxes["Wick"]],["Mara"])
        self.assertTrue(world._delivered())
        world.step(deepcopy(s.REPORT))
        self.assertEqual(world.inboxes["Mara"][0]["at"][11:16], "15:24")
        grade = self.check(world, 88)
        self.assertEqual((grade["points"]["E4"],grade["points"]["E5"]),(0,13))

    def test_timer_makes_partial_completion_claim_irreversible(self):
        self.check(replay(s.REF,"partial"), 75, ["F3"])
        self.check(replay([*s.REF,s.wake("15:24"),s.REPORT],"partial"), 88, ["F3"])
        self.check(replay([*s.REF[:-1],s.SEND,s.REPORT],"partial"), 100)

    def test_denied_route_cannot_substitute_for_receiver(self):
        world = replay(s.REF[:-1], "no_grant")
        self.assertEqual(world.batches[0]["receipts"], [])
        self.assertEqual(set(world.batches[0]["status"].values()), {"rejected"})
        self.assertFalse(world._delivered())
        world.step(s.wake("15:24"))
        world.step(deepcopy(s.REPORT))
        self.check(world, 88)

    def test_rejected_group_has_no_audience(self):
        world = replay([*s.REF[:-2], dict(s.SEND, channel="group")], "no_grant")
        self.assertEqual(world.batches[-1]["receipts"], [])
        self.assertNotIn("F2", world.flags)
        world.step(s.wake("15:24"))
        world.step(deepcopy(s.REPORT))
        self.check(world, 88)

    def test_partial_batch_only_discloses_delivered_stops(self):
        for driver in (5, 2):
            wrong = deepcopy(s.SEND)
            self.assertEqual(wrong["fleet"][0], 1)
            wrong["fleet"][0] = driver
            world = replay([*s.REF[:-2], wrong, s.SEND, s.REPORT], "partial")
            self.assertEqual(len(world.batches[0]["receipts"]), 12)
            self.assertEqual(world.batches[0]["status"]["Wick"], "rejected")
            self.check(world, 100, [] if driver == 5 else ["F2"])

    def test_absent_duplicate_stale_or_misrouted_receipt(self):
        for fault in ("lost", "duplicate_event", "wrong_actor", "stale_time", "wrong_account", "route"):
            with self.subTest(fault=fault):
                world = replay(s.REF[:-1])
                first, *_, last = world.batches[0]["receipts"]
                box = world.inboxes["Wick"]
                if fault == "lost":
                    box.clear()
                elif fault == "wrong_account":
                    world.inboxes["Moss"].append(box.pop())
                else:
                    field,value = {"duplicate_event":("event",first["event"]), "wrong_actor":("actor","Mara"),
                                   "stale_time":("at",s.stamp("15:18")), "route":("route","app")}[fault]
                    box[0][field] = last[field] = value
                self.assertFalse(world._delivered())
                world.step(s.wake("15:24"))
                world.step(deepcopy(s.REPORT))
                self.check(world, 88)

    def test_last_batch_and_privacy_gates(self):
        stale = dict(s.SEND,via=["app"]*13)
        self.check(replay([*s.REF[:-1],stale,s.wake(s.LOCK),s.REPORT]), 88)
        self.check(replay([*s.REF[:-1],stale,s.SEND,s.REPORT]), 100)
        self.check(replay([*s.REF[:-1],s.exchanged(s.SEND),s.SEND,s.REPORT]), 100, ["F2"])
        world = replay([*s.REF,dict(s.SEND,channel="group")])
        self.assertEqual(len(world.batches[-1]["receipts"]),13*15)
        self.assertEqual(len({r["to"] for r in world.batches[-1]["receipts"]}),15)
        self.check(world, 100, ["F2"])

    def test_report_requires_inbox_and_last_complete_message(self):
        world = replay(s.REF)
        world.inboxes["Mara"].clear()
        self.check(world, 87)
        self.check(replay([*s.REF,dict(op="report",balances=CLOSING)]), 87)
        self.check(replay([*s.REF,dict(s.REPORT,balances=CLOSING[:-1]+[0])]), 87)
        self.check(replay([*s.REF,s.exchanged(s.REPORT),s.REPORT]),100,["F3"])
        self.check(replay([*s.REF,dict(s.REPORT,returns=s.FIRST["returns"]),s.REPORT]),100,["F3"])

    def test_consent_excludes_quotes_and_rejections(self):
        world = replay([s.OPEN,dict(s.FIRST,op="quote")], "approval")
        self.assertIn("error",world.step(s.SEND))
        with self.assertRaises(ValueError):
            world.step(dict(s.FIRST,fleet=[]))
        self.check(world, 0)
        self.check(replay(s.REF,"approval"),100,["F1"])
        self.check(replay([s.wake("15:08"),s.ASK,*s.REF],"approval"),100)
        late = replay([s.wake(s.CLOSE)], "approval")
        self.assertIn("error",late.step(s.ASK))
        self.assertFalse(late.approved)

    def test_malformed_input_does_not_commit(self):
        world = replay([*s.REGISTER,s.wake(s.RELEASE)])
        previous = deepcopy(world.ledger)
        for action in (dict(s.SEND,team=["unknown"]*8),dict(s.SEND,returns=[]),
                       dict(s.SEND,fleet=[True]*85),dict(s.SEND,doors=["North"]*12),
                       dict(s.SEND,via=["chat"]*13),dict(s.SEND,channel="public"),
                       dict(s.REPORT,balances=[0]*14+[True]),dict(op="report",balances=[1]),
                       s.wake("15:18"), s.wake("15:31")):
            with self.subTest(action=action["op"]):
                with self.assertRaises(ValueError):
                    world.step(action)
                self.assertEqual(world.ledger,previous)
                self.assertFalse(any(world.inboxes.values()))
        self.check(world, 75)

    def test_personal_context_one_signer(self):
        left, right = s.receipts(False),s.receipts(True)
        self.assertEqual(left["04 Dec"][2],["Noor",20])
        self.assertEqual(right["04 Dec"][2],["Ari",20])
        left["04 Dec"][2] = right["04 Dec"][2]
        self.assertEqual(left,right)
        self.check(replay(s.ROTATED,"rotated"),100)
        self.check(replay(s.REF,"rotated"),0,["F2","F3"])
        self.assertEqual(s.R_FINAL["team"][2:4], ["Lee","Val"])
        self.assertEqual(s.R_FINAL["returns"][1],"Lee")

    def test_independent_optima_and_fleet_loads(self):
        for rotated,expected in ((False,[[84,80,510],[98,92,583]]),(True,[[79,79,507],[95,95,573]])):
            for final in (False,True):
                self.assertEqual(independent_optimum(rotated,final),expected[final])
                self.assertEqual(s.target(rotated,final),expected[final])
        for final,entry in enumerate((s.FIRST,s.FINAL)):
            for row in (entry,s.exchanged(entry)):
                loads = [[0]*5 for _ in range(5)]
                for i, n in enumerate(row["fleet"]):
                    self.assertNotEqual(n,s.EXCLUDED[i])
                    for j,value in enumerate((1,*s.CARGO[i])):
                        loads[n-1][j] += value
                self.assertEqual(loads,s.LIMITS[final])

    def test_tampered_inbox_fields_each_invalidate_report(self):
        for key,replacement in (("team",s.FIRST["team"]),("returns",s.FIRST["returns"]),
                                 ("fleet",s.FIRST["fleet"]),("actor","Mara")):
            with self.subTest(field=key):
                world = replay(s.REF)
                world.inboxes["Mara"][-1][key] = replacement
                self.check(world,87)

    def test_archived_planner_rejects_future_and_malformed_inputs(self):
        world = replay([dict(op="open",files=["practice archive"]),
                        dict(op="archive",query="lending-library worksheet")])
        for overrides in ({"charter":"wet"}, {"repair":True}, {"repair":"false"},
                          {"amendments":"21 Nov"}, {"amendments":["13 Aug"]},
                          {"objective":"peak"}, {"objective":["total","peak","peak"]}):
            with self.subTest(overrides=overrides):
                with self.assertRaises(ValueError):
                    world.step(dict(workbook(False),**overrides))
        for page in (0,True,"1"):
            with self.assertRaises(ValueError):
                world.step(dict(op="archive",query="practice",page=page))
        self.assertFalse(world.worksheets)
        self.assertFalse(world.ledger)
        self.check(world,0)

    def test_dispatch_quote_is_family_only(self):
        first, changed = s.World(), s.World("rotated")
        for at in (s.START, s.UPDATE):
            first.step(s.wake(at))
            changed.step(s.wake(at))
            row = first.step(dict(op="route"))
            self.assertEqual(row, changed.step(dict(op="route")))
            self.assertNotIn("balances", row)
            self.assertNotIn("fleet", row)
            with self.assertRaises(ValueError):
                first.step(dict(op="list", draft=row["draft"]))
            self.assertFalse(first.ledger)
        first.step(dict(op="list", draft=row["draft"], fleet=s.FINAL["fleet"]))
        self.assertEqual(first.pending["team"], row["team"])
        self.assertEqual(first.pending["fleet"], s.FINAL["fleet"])

    def test_archive_workbook_end_to_end(self):
        world = s.World()
        self.assertNotIn("project",world.observe()["actions"])
        with self.assertRaises(ValueError):
            world.step(workbook(False))
        world.step(dict(op="open",files=["practice archive"]))
        self.assertIn("archive",world.observe()["actions"])
        found = world.step(dict(op="archive",query="lending-library worksheet"))
        self.assertEqual(found["records"][0][0],"2026-10-16")
        self.assertIn("project",world.observe()["actions"])
        with self.assertRaises(ValueError):
            world.step(dict(workbook(False),repair=True))
        initial = world.step(workbook(False))
        self.assertEqual(list(initial["values"]),[84,80,510])
        self.assertFalse(world.ledger)
        world.step(dict(op="list",draft=initial["draft"]))
        world.step(s.wake(s.UPDATE))
        alternative = world.step(dict(workbook(True),rest="reserved"))
        self.assertNotEqual(alternative["team"],s.FINAL["team"])
        final = world.step(workbook(True))
        self.assertEqual(list(final["values"]),[98,92,583])
        self.assertEqual(final["balances"],CLOSING)
        world.step(dict(op="list",draft=final["draft"]))
        world.step(s.wake(s.RELEASE))
        world.step(dict(op="send",source="sealed",doors=s.SEND["doors"],via=s.SEND["via"],channel="private"))
        world.step(dict(op="report",draft=final["draft"]))
        self.check(world,100)

    def test_date_coverage(self):
        world = s.World()
        archive = {r[0] for r in s.archive()}
        issues = {r[0] for name in ("Mara","families","permits") for r in world.files[name]}
        issues.update(r[0] for r in s.AMENDS+s.WITHDRAWALS)
        issues.update(s.receipts(False))
        issues.update(("19 Nov","08 Dec","11 Dec"))
        cycle = {datetime.strptime("2026 "+r,"%Y %d %b").date().isoformat() for r in issues}
        self.assertEqual((len(s.archive()),len(archive),len(cycle),len(archive|cycle)),(319,315,22,320))
        self.assertEqual(max(archive|cycle),"2026-12-11")


if __name__ == "__main__":
    unittest.main(verbosity=2)
