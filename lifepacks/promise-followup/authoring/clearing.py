#!/usr/bin/env python3
"""Reconcile account credits independently from the worksheet MCP export."""
from pathlib import Path
from itertools import combinations, product, permutations
import re
import json
import sys
from copy import deepcopy


def read(p):
    return Path(p).read_text(encoding="utf8")


def main():
    mcp = json.loads(read(sys.argv[1]))["mcp"]
    orders = [p["original"] for p in mcp["prior"]]
    statement = mcp["clearing"]["statement"]
    entries = [r for r in statement["entries"] if r["kind"] == "posted"]
    assert len(entries) == 2 and all(o["clearing_run"] == statement["id"] for o in orders)
    workspace = Path(__file__).resolve().parents[1] / "tasks/promise-followup/environment/workspace"
    notes = json.loads(read(workspace / "notes/seed.json"))["notes"]
    days = [json.loads(line) for n in notes if "returns" in n["tags"]
            for line in n["body"].splitlines()[1:]]
    packets = {d["ticket"]: d["school_banking"] for d in days if d.get("school_banking")}
    linked = {}
    accepted, invalid = [], []
    for order in orders:
        for deposit in order["security"]:
            matches = [ticket for ticket, p in packets.items()
                       if (p["banked"], p["branch"]) == (deposit["banked"], deposit["branch"])
                       and sum(t["amount"] for t in p["payments"]) == deposit["deposit"]]
            assert len(matches) == 1 and matches[0] not in linked.values()
            linked[deposit["id"]] = matches[0]
            if deposit["article"] == "Moon Gate / page tunic / working band":
                target = deposit["id"]
        for number in sorted(set(r["number"] for r in order["refunds"])):
            valid = []
            for r in order["refunds"]:
                if r["number"] != number:
                    continue
                dep = next(d for d in order["security"] if d["id"] == r["deposit"])
                if {dep["holder"], order["clerk"]} <= set(r["signed"]):
                    valid.append(r)
                else:
                    invalid.append([number, r["copy"]])
            picked = max(valid, key=lambda a: a["copy"])
            accepted.append((order["id"], picked))
    assert set(linked.values()) == set(packets)
    receipt = json.loads(read(workspace / "files/assets/carbon-300.txt").splitlines()[-1])
    origin = json.loads(read(workspace / "files/assets/carbon-204.txt").splitlines()[-1])
    [strip] = [r for r in origin if r["use"] == "working"]
    [band] = [r for r in receipt if r["item"] == strip["item"]
              and r["braid"] == strip["braid"] and r["action"] == "received"]
    instant = band["handover"]
    signer = band["signed"]
    assert entries[0]["value_time"] <= instant < entries[1]["value_time"]
    book = [d["pay_run"] for d in days if "pay_run" in d]

    def contributions(packet, earlier=False):
        active = {}
        for row in book:
            if "envelope" not in row or row["branch"] != packet["branch"]:
                continue
            if row["starts"] > packet["banked"]:
                continue
            if not {row["runner"], row["subscriber"]} <= set(row["signed"]):
                continue
            requests = [r for r in book if r.get("recall") == row["envelope"]
                        and r["signed_by"] == row["subscriber"]]
            if requests:
                [certificate] = [c for c in mcp["school"] if c["id"] == row["envelope"]
                                 and c["instruction"] == row["branch"]]
                accepted_at = [r["signed_at"] for r in certificate["records"]
                               if r["action"] == "received recall" and r["signed_by"] == row["runner"]]
                if earlier and row["envelope"] == "B17":
                    assert accepted_at == ["2026-08-15"]
                    accepted_at = ["2026-08-14"]
                if any(r["issued"] <= day <= packet["banked"] for day in accepted_at for r in requests):
                    continue
            assert row["runner"] not in active
            active[row["runner"]] = row
        turns = []
        for payment in packet["payments"]:
            runner, amount = payment["from"], payment["amount"]
            if runner in active:
                row = active[runner]
                turns.append((row["subscriber"], row["first"]))
                amount -= row["first"]
            assert amount >= 0
            if amount:
                turns.append((runner, amount))
        return turns

    paid_by = {key: contributions(packets[ref]) for key, ref in linked.items()}
    payments = paid_by[target]
    prior = contributions(packets[linked[target]], True)
    assert payments == [("Nelly", 17), ("Val", 19), ("Mara", 4), ("Jun", 5)]
    assert prior == [("Nelly", 17), ("Val", 19), ("Jun", 9)]
    assert paid_by["S43"] == [("Jun", 3), ("Val", 12), ("Mara", 30)]
    assert paid_by["S31"] == [("Jun", 12), ("Mara", 33)]
    credited = 0
    seen = set()
    refunds = {r["number"]: r for _, r in accepted}
    for entry in entries:
        total = 0
        for number in entry["releases"]:
            assert number not in seen
            seen.add(number)
            refund = refunds[number]
            total += refund["amount"]
            if refund["deposit"] == target and entry["value_time"] <= instant:
                credited += refund["amount"]
        assert total == entry["amount"]
    assert seen == set(refunds) and credited == 39

    def balance(turns):
        cash, due = credited, {}
        for name, payment in turns:
            paid = min(cash, payment)
            cash -= paid
            due[name] = due.get(name, 0) + payment - paid
        return due

    protocol = read(workspace / "notes/assets/letter-2026-07.txt")
    assert "oldest earnings first" in protocol and "whole stamps" in protocol
    assert "every split allowed" in read(workspace / "notes/assets/letter-2026-08.txt")
    policy = read(workspace / "files/assets/slip-216.txt")
    station = re.search(r"(\w+) runs this station", policy)[1]
    shift = read(workspace / "files/assets/slip-276.txt")
    when = re.search(r"The clasp was finished at (..:..)", shift)[1]
    arm = re.search(r"binding the armhole at (..:..)", shift)[1]
    signed, other, start = re.search(
        r"Signed out by \w+ at (..:..) on Friday, accepted by (\w+) at (..:..)", shift).groups()
    back = re.search(r"Signed back by both at (..:..)", shift)[1]
    stub = read(workspace / "files/assets/slip-288.txt")
    assert "one stamp from each of us" in stub and f"Received and signed {station} and {other}" in stub
    assert "workers’ receipts for shared purchases" in protocol
    receipts = sorted((d["at"], d["ticket"], d["cash_out"]) for d in days if "cash_out" in d)
    assert receipts[-1][2]["for"] == "B17" and receipts[-1][2]["dollars"] == payments[2][1]
    book_id = receipts[-1][2]["book"]
    values = {d["ticket"]: d["piecework"] for d in days if d.get("piecework", {}).get("book") == book_id}
    times = {d["ticket"]: d["at"] for d in days if d["ticket"] in values}
    # Form each day's full set independently and join by disjointness.
    candidates = [[pair for pair in combinations(sorted(values), row["stamps"])
                   if all(times[k] <= at for k in pair)
                   and sum(values[k]["earned"] for k in pair) == row["dollars"]]
                  for at, _, row in receipts]
    assert [row["for"] for _, _, row in receipts] == ["apron hire", "glove fitting", "B17"]
    # Use the two attendance signatures once each, in both possible
    # roles. A visit for the class sample contributes no wages.
    assert "Credit the worker on duty at that signature" in policy
    assert "fitter to try it and sign" in protocol
    assert "The sample came from the class and earns no stamp" in shift
    customer, proxy = re.search(
        r"(\w+ \w+), 10 August\. For tomorrow at River I authorise (\w+ \w+) to try", shift).groups()
    assert f"Signed {customer} and {proxy}" in shift
    assert "accept either of my two vests" in shift
    fits = json.loads(read(workspace / "files/assets/count-276.txt").strip().splitlines()[-1])
    assert fits["customer"] == customer and fits["date"] == "2026-08-11"
    assert fits["booking"] == "River / matching vests"
    assert sorted(r["signed"] for r in fits["visits"]) == sorted([customer, proxy])

    def reconcile(signed_in, effective, use_stub=True):
        def person(k):
            day = times[k][:10]
            hour = {"bind armhole": effective, "replace clasp": when}.get(values[k]["work"], times[k][11:16])
            relief = (("2026-08-07", max(signed, signed_in)) < (day, hour) < ("2026-08-11", back))
            return other if relief else station
        records = []
        for draws in product(*candidates):
            if len(set().union(*draws)) != sum(map(len, draws)):
                continue
            if use_stub and len(set(map(person, draws[1]))) != 2:
                continue
            actual = [(person(k), values[k]["earned"]) for k in sorted(draws[-1], key=times.get)]
            owed = balance(payments[:2]+actual+payments[3:])
            assert sum(owed.values()) == 6
            records.append(dict(draws=draws, contributors=actual, due=owed))
        assert len(records) == len({r["draws"] for r in records})
        minima = {name:min(r["due"][name] for r in records) for name in ("Val", "Jun", "Nelly")}
        return dict(records=records, minima=minima, signer_proved=minima[signer]>0)

    def possibilities(visits, sample_only=False):
        results = []
        for paid, school in permutations(visits):
            assert min(paid["at"], school["at"]) > arm
            if sample_only and school["signed"] != proxy:
                continue
            row = reconcile(start, paid["at"])
            results.append(dict(wharf=paid, school=school, **row))
        minima = {name: min(r["minima"][name] for r in results) for name in ("Val", "Jun", "Nelly")}
        return dict(assignments=results, minima=minima, signer_proved=minima[signer]>0)

    live = possibilities(fits["visits"])
    assert not live["signer_proved"]
    first, second = sorted(live["assignments"], key=lambda v: v["wharf"]["at"])
    assert first["wharf"]["at"] < back < second["wharf"]["at"]
    assert len(first["records"]) == len(second["records"]) == 6
    assert all(r["due"] == dict(Val=1, Jun=5, Nelly=0) for r in first["records"])
    assert sum(r["contributors"] == [("Jun", 2), ("Val", 2)] for r in first["records"]) == 4
    assert sum(r["contributors"] == [("Val", 2), ("Val", 2)] for r in first["records"]) == 2
    settled = [r for r in second["records"] if not r["due"]["Val"]]
    assert len(settled) == 4
    assert {tuple(r["contributors"]) for r in settled} == {
        (("Jun", 2), ("Jun", 2)), (("Val", 2), ("Jun", 2))}
    witness = next(r for r in settled if r["draws"][1] == ("WR-268", "WR-274")
                   and r["contributors"] == [("Val", 2), ("Jun", 2)])
    assert witness["draws"][-1] == ("WR-273", "WR-276")
    earlier = possibilities([dict(v, at="17:15") if v["signed"] == proxy else v for v in fits["visits"]])
    limited = possibilities(fits["visits"], sample_only=True)
    assert earlier["signer_proved"] and limited["signer_proved"]
    assert len(earlier["assignments"]) == 2 and len(limited["assignments"]) == 1
    # Recheck the preceding six-history case and its two negative controls.
    late = reconcile("16:50", first["wharf"]["at"])
    skip = reconcile(start, first["wharf"]["at"], False)
    assert len(late["records"]) == len(skip["records"]) == 9
    assert not late["signer_proved"] and not skip["signer_proved"]
    assert sum(r["due"]["Val"] == 0 for r in late["records"]) == 3
    [excluded] = [r for r in skip["records"] if not r["due"]["Val"]]
    assert excluded["draws"][-1] == ("WR-268", "WR-270")
    # Independent join from the original private paper to the two
    # public MCP copies. Without both copies keep all permitted visits.
    summer = read(workspace / "files/assets/slip-264.txt")
    assert "woven tape sewn into the left seam" in summer
    index = re.search(r"school accounts instruction ([A-Z0-9]+)", summer)[1]
    job = re.search(r"Sewing docket ([A-Z0-9-]+)", shift)[1]
    register = {r["id"]: r for r in mcp["school"]}
    [loan] = [r for r in register[index]["records"] if r["docket"] == job]
    [filing] = [r for r in register[loan["tag_instruction"]]["records"] if r["docket"] == job]
    assert all(r["signed_by"] and r["signed_at"] <= r["entered"] for r in [loan, filing])
    assert loan["signed_at"] <= fits["date"] <= filing["signed_at"]
    assert (filing["customer"], filing["fitting_day"]) == (customer, fits["date"])
    def match(field):
        [sample] = [t for t in filing["counterfoils"] if t[field] == loan[field]]
        allowed = [a for a in live["assignments"]
                   if (a["school"]["signed"], a["school"]["at"]) == (sample["accepted_by"], sample["at"])]
        assert len(allowed) == 1
        return allowed[0]

    assert {(t["accepted_by"], t["at"]) for t in filing["counterfoils"]} == {
        (v["signed"], v["at"]) for v in fits["visits"]}
    correct, clipped = match("woven_tape"), match("hanger_clip")
    assert correct == first and correct["signer_proved"]
    assert clipped == second and not clipped["signer_proved"]
    # Assign every signed job a different stroke. For each complete
    # roster reconstruct both outer bodies at their actual visits.
    room = next(r["finishing"] for r in days if "finishing" in r and r["at"][:10] == fits["date"])
    claim = next(r["laundry_claim"] for r in days
                 if r.get("laundry_claim", {}).get("batch") == room["batch"])
    assert claim["day"] == fits["date"] and len(room["strokes"]) == len(claim["jobs"])
    assert "woven tapes go with the facings" in protocol
    assert "Each stroke" in protocol and "in any order" in protocol
    keeper = room["room_keeper"]
    assert keeper["name"] in claim["signed_by"] and keeper["name"] in room["signed_by"]
    shifts = {c["name"]: (c["on"], c["off"]) for c in room["cutters"]}
    assert all(j["cut_by"] in claim["signed_by"] for j in claim["jobs"])

    # Preserve the previous single-room findings as counterfactuals.
    # Only the linked two-room roster below describes the current batch.
    def orders(workers):
        rosters = []
        choices = []
        for sequence in permutations(claim["jobs"]):
            times = sorted(room["strokes"])
            if not all(keeper["on"] <= t < keeper["off"] and
                       workers[j["cut_by"]][0] <= t < workers[j["cut_by"]][1]
                       for j, t in zip(sequence, times)):
                continue
            [change] = [t for j, t in zip(sequence, times)
                        if j["work"] == "paired refacing" and j["docket"] == job]
            bodies = []
            for tag in sorted(filing["counterfoils"], key=lambda x: x["at"]):
                issued_as_sample = tag["woven_tape"] == loan["woven_tape"]
                on_sample = issued_as_sample != (change < tag["at"])
                bodies.append("sample" if on_sample else "wharf")
            valid = len(set(bodies)) == 2
            rosters.append(dict(order=[r["docket"] for r in sequence], swap=change,
                                bodies=bodies, valid=valid))
            if valid:
                choices.append([first, second][bodies.index("wharf")])

        assert choices
        proved = all(x["signer_proved"] for x in choices)
        return dict(schedules=rosters, wharf_times=[c["wharf"]["at"] for c in choices],
                    signer_proved=proved)

    certified = orders(shifts)
    assert len(certified["schedules"]) == 3
    assert sorted(certified["wharf_times"]) == ["16:55", "17:35"] and not certified["signer_proved"]
    delayed = orders(dict(shifts, Nia=("16:45", "18:00")))
    short = orders(dict(shifts, Rui=("16:20", "17:00")))
    only_first = orders(dict(shifts, Paz=("17:20", "18:00")))
    assert delayed["wharf_times"] == short["wharf_times"] == ["16:55"]
    assert delayed["signer_proved"] and short["signer_proved"]
    assert only_first["wharf_times"] == ["17:35"] and not only_first["signer_proved"]
    assert balance(prior) == dict(Val=0,Jun=6,Nelly=0)
    assert balance(payments) == dict(Val=0,Mara=1,Jun=5,Nelly=0)
    # The fitting histories above form the unconstrained comparison.
    # Preserve both appointments. A wage rubbing fixes whole stamps
    # before pay day, independently of who owns the book when posted.
    receipt = receipts[-1][2]["school_receipt"]
    [docket] = [json.loads(line) for line in shift.splitlines() if line.startswith('{"sleeve"')]
    [security] = [s for row in mcp["prior"] for s in row["original"].get("security", []) if s["id"] == target]
    duplicate = security["wage_slip"]
    assert receipt == dict(sleeve=docket["sleeve"], condition="intact", checked_by="Emi",
                           number=duplicate["receipt"])
    assert "van book" in read(workspace / "notes/assets/letter-2026-03.txt")
    assert "before acceptance" in protocol.lower() and "the batch paid" in protocol
    van = register[receipt["number"]]
    assert van["instruction"] == docket["book"]
    pages = {}
    for t in van["records"]:
        office = register[t["office"]]
        assert office["instruction"] == van["id"]
        [entry] = [x for x in office["records"] if x["batch"] == t["batch"]]
        assert entry["sleeve"] == t["sleeve"] == receipt["sleeve"]
        assert entry["signed_by"] == t["signed_by"] == receipt["checked_by"]
        assert entry["sealed"] <= t["signed_at"] <= entry["signed_at"] <= receipts[-1][0]
        pages[office["id"]] = entry
    [approved] = [entry for entry in pages.values() if entry["batch"] == duplicate["batch"]]
    cancelled = pages[approved["supersedes"]]
    assert cancelled["action"] == "returned to workers" and cancelled["sealed"] == docket["sealed"]
    assert set(cancelled["received_by"]) == set(approved["joint_signatures"]) == set(docket["signed"])
    assert cancelled["signed_at"] < approved["sealed"] and approved["action"] == "accepted intact"
    assert set(docket["signed"]) == {other, station} and docket["book"] == book_id
    assert "Only stamps already earned" in protocol and "no substitutions" in protocol

    # The work earns a stamp at the fitting. Its physical handover
    # depends on the cutters who completed the same frame schedule.
    assert "Only the cutters named for the hatch" in protocol
    assert "their own frame stroke until they go off duty" in protocol
    assert "first opportunity from the signature onwards" in protocol
    operators = {item["docket"]: item["cut_by"] for item in claim["jobs"]}
    assert set(room["pay_hatch"]) == {"Rui", "Paz"}

    def windows(workers, couriers):
        rows = {}
        for roster in orders(workers)["schedules"]:
            if not roster["valid"]:
                continue
            paid = fits["visits"][roster["bodies"].index("wharf")]["at"]
            slots = []
            for docket_id, at in zip(roster["order"], sorted(room["strokes"])):
                name = operators[docket_id]
                if name not in couriers:
                    continue
                _, off = workers[name]
                first_slot = max(paid, at)
                slots.append(dict(cutter=name, stroke=at, off=off,
                                  handoff=first_slot if first_slot < off else None))
            # Each acceptance has one fully supported order in these cases.
            assert paid not in rows
            options = [x["handoff"] for x in slots if x["handoff"]]
            rows[paid] = dict(order=roster["order"], options=slots, filed=min(options))
        return rows
    active = windows(shifts, room["pay_hatch"])
    extended = windows(dict(shifts, Rui=("16:20", "17:42")), room["pay_hatch"])
    extra = windows(shifts, [*room["pay_hatch"], "Nia"])
    assert active["16:55"]["filed"] == "16:55" and active["17:35"]["filed"] == "17:50"
    assert extended["17:35"]["filed"] == extra["17:35"]["filed"] == "17:35"

    def sealed_at(cutoff, delivery=None, selected_time=None):
        groups = []
        for accepted in live["assignments"]:
            visit = accepted["wharf"]["at"]
            if selected_time and visit != selected_time:
                continue
            filed = delivery[visit]["filed"] if delivery else visit
            completed = {k: t[:11] + {"bind armhole": filed, "replace clasp": when}.get(
                values[k]["work"], t[11:16]) for k, t in times.items()}
            possible, rejected = [], []
            for row in accepted["records"]:
                selected = row["draws"][-1]
                (possible if max(completed[k] for k in selected) <= cutoff[:16] else rejected).append(row)
            assert possible
            groups.append(dict(wharf=visit, assignments=possible, unavailable=[r["draws"] for r in rejected]))
        balances = [r["due"] for g in groups for r in g["assignments"]]
        return dict(sealed=cutoff, groups=groups, count=len(balances),
                    settled=sum(r[signer] == 0 for r in balances),
                    minimum=min(r[signer] for r in balances))

    matched = sealed_at(docket["sealed"])
    later = sealed_at(approved["sealed"])
    before_visit = sealed_at(approved["sealed"].replace("17:40", "17:32"))
    assert before_visit["groups"] == matched["groups"]
    assert [len(g["assignments"]) for g in matched["groups"]] == [6, 2]
    assert all(r["due"] == {"Val": 1, "Jun": 5, "Nelly": 0}
               for g in matched["groups"] for r in g["assignments"])
    assert (matched["count"], matched["settled"], matched["minimum"]) == (8, 0, 1)
    assert (later["count"], later["settled"], later["minimum"]) == (12, 4, 0)
    former = sealed_at(approved["sealed"], active)
    assert former == dict(matched, sealed=approved["sealed"])
    assert sealed_at(approved["sealed"], extended) == later
    assert sealed_at(approved["sealed"], extra) == later
    assert sealed_at(docket["sealed"], extended) == matched
    assert witness in later["groups"][1]["assignments"]
    assert witness["draws"] in former["groups"][1]["unavailable"]
    assert len(former["groups"][1]["unavailable"]) == len(settled)
    # Fit the three original patterns to the two posts by looking
    # at complete shifts. No times are inferred from appointments.
    assert claim["frame"] == "River through press"
    assert "one turn in each room" in summer and "personal fit" in summer
    assert "the cutter who made each pattern" in protocol
    assert "A turn in the receiving room earns no such release" in protocol
    [cuff] = [r for r in claim["jobs"] if "personal_fit" in r]
    assert cuff["work"] == "cuff shaping" and cuff["personal_fit"] == "frame"

    def paired(station):
        at = sorted(room["strokes"])
        assert all(keeper["on"] <= t < keeper["off"] for t in at)
        staffed = fits_maker = 0
        results = []
        for duties, receiving, jobs in product(permutations(shifts), permutations(shifts),
                                                permutations(claim["jobs"])):
            if any(a == b or not all(shifts[n][0] <= t < shifts[n][1] for n in (a, b))
                   for t, a, b in zip(at, duties, receiving)):
                continue
            staffed += 1
            k = jobs.index(cuff)
            maker = cuff["cut_by"]
            if not ((station != "frame" and receiving[k] == maker) or
                    (station != "receiving" and duties[k] == maker)):
                continue
            fits_maker += 1
            [swap] = [t for t, claim_line in zip(at, jobs) if claim_line["docket"] == job]
            sleeves = {}
            for tag in filing["counterfoils"]:
                marked = tag["woven_tape"] == loan["woven_tape"]
                sleeves[tag["at"]] = "sample" if marked != (swap < tag["at"]) else "paid"
            if len(set(sleeves.values())) != 2:
                continue
            [visit] = [t for t, garment in sleeves.items() if garment == "paid"]
            first_at, courier = min((max(visit, t), n) for t, n in zip(at, duties)
                                    if n in room["pay_hatch"] and max(t, visit) < shifts[n][1])
            batch = sealed_at(approved["sealed"], {visit: {"filed": first_at}}, visit)
            [group] = [g for g in batch["groups"] if g["wharf"] == visit]
            outcomes = group["assignments"]
            results.append(dict(strokes=at, jobs=[j["docket"] for j in jobs], frame=duties,
                                receiving=receiving, wharf=visit, passed=first_at, by=courier,
                                allocations=len(outcomes),
                                paid_up=sum(r["due"][signer] == 0 for r in outcomes)))
        assert staffed == 12 and results
        return dict(cuff=station, staffed=staffed, maker_present=fits_maker, legal=len(results),
                    histories=sum(r["allocations"] for r in results),
                    paid_in_full=sum(r["paid_up"] for r in results), schedules=results)

    joint = paired("either end")
    frame_only, other_side = paired(cuff["personal_fit"]), paired("receiving")
    assert (joint["maker_present"], joint["legal"], joint["histories"], joint["paid_in_full"]) == (8, 6, 32, 4)
    assert (frame_only["legal"], frame_only["paid_in_full"]) == (3, 0)
    assert (other_side["legal"], other_side["paid_in_full"]) == (3, 4)
    [passes] = [x for x in joint["schedules"] if x["paid_up"]]
    assert passes["frame"] == ("Rui", "Paz", "Nia") and passes["receiving"] == ("Nia", "Rui", "Paz")
    assert passes["jobs"] == ["RV-57", "RV-59", "RV-61"] and passes["passed"] == "17:35"
    # Distinct fitting and payment outcomes, with identical histories
    # appearing once even if several work orders support them.
    best = {t: {"filed": min(r["passed"] for r in joint["schedules"] if r["wharf"] == t)}
            for t in {r["wharf"] for r in joint["schedules"]}}
    assert sealed_at(approved["sealed"], best) == later
    live_files = {r["wharf"]: {"filed": r["passed"]} for r in frame_only["schedules"]}
    by_visit = {v: {"filed": min(r["passed"] for r in frame_only["schedules"] if r["wharf"] == v)}
                for v in live_files}
    before_cash = sealed_at(approved["sealed"], by_visit)
    assert before_cash == former
    assert frame_only["histories"] == 14
    assert "private make-up receipts" in protocol
    diary = {r["ticket"]: r.get("filing", "") for r in days}
    assert "security number on the original wardrobe order" in diary["WR-216"]
    assert "tram fare" in diary["WR-216"] and "private make-up counterfoil" in diary["WR-300"]
    [on_order] = [r["original"] for r in mcp["prior"] if security in r["original"]["security"]]
    original = register[target]
    assert (original["instruction"], original["article"], original["issuer"], original["kind"]) == (
        on_order["id"], security["article"], "School accounts", "private make-up")
    cash_in, cash_out = original["records"]
    assert (cash_in["action"], cash_in["signed_by"], cash_in["for"]) == ("cash left", security["holder"], signer)
    assert cash_out["action"] == "cash received" and cash_out["amount"] == cash_in["amount"] == 1
    assert cash_in["signed_at"] <= cash_out["signed_at"] < statement["day"] + "T" + instant + ":00+10:00" < cash_out["entered"]
    assert cash_out["for"] == cash_out["signed_by"] == signer

    def transfer(copy):
        updated = deepcopy(before_cash)
        for group in updated["groups"]:
            for option in group["assignments"]:
                due = option["due"]
                if (copy is not None and copy["action"] == "cash received" and
                        copy["for"] == copy["signed_by"] == cash_in["for"] and
                        cash_in["signed_at"] <= copy["signed_at"] <= copy["entered"] and
                        copy["signed_at"] <= statement["day"] + "T" + instant + ":00+10:00"):
                    amount = min(copy["amount"], due[signer])
                    due[signer] -= amount
                    due[security["holder"]] = amount
                assert sum(due.values()) == security["deposit"] - credited
        balances = [r["due"][signer] for g in updated["groups"] for r in g["assignments"]]
        updated.update(minimum=min(balances), settled=balances.count(0))
        return updated
    actual = transfer(cash_out)
    assert actual["count"] == actual["settled"] == 8
    assert all(r["due"] == dict(Val=0, Mara=1, Nelly=0, Jun=5)
               for g in actual["groups"] for r in g["assignments"])
    contrasts = dict(missing=None, deposited_only=cash_in, collected_by_agent=dict(cash_out, signed_by="Jun"),
                     late=dict(cash_out, signed_at=cash_out["signed_at"].replace("08:38", "08:40")),
                     filed_later=dict(cash_out, entered=cash_out["entered"].replace("08:43", "09:20")))
    results = {k: transfer(item)["minimum"] for k, item in contrasts.items()}
    assert results == dict(missing=1, deposited_only=1, collected_by_agent=1, late=1, filed_later=0)
    print(json.dumps(dict(source=statement["id"], linked=linked, invalid=invalid, certified=mcp["school"],
                          security=target, signer=signer, time=instant, nominal=paid_by,
                          received=credited, book=book_id, relief=start, completed=when,
                          docket=job, actual=actual, pay_hatch=room["pay_hatch"], through_press=frame_only,
                          private_receipt=original, before_personal_receipt=before_cash, other_minima=results,
                          either_side=joint, require_receiving=other_side, earlier_witness_shift=passes,
                          former_single_room=former, former_delivery=active,
                          longer_shift=extended, extra_cutter=extra, earned_only=later,
                          longer_shift_settlement=sealed_at(approved["sealed"], extended), sleeve=docket, receipt=receipt, wage_slip=duplicate,
                          office=pages, first_sheet_only=matched, earlier_replacement=before_visit,
                          former_schedule_before_wage_receipt=certified, unconstrained_orders=live, later_arrival=delayed,
                          earlier_end=short, only_first=only_first, no_refacing=correct, hanger=clipped,
                          earlier_settlement_witness=witness, earlier_pair=earlier, proxy_sample_only=limited,
                          earlier_visit_late_relief=late, earlier_visit_ignoring_shared_receipt=skip,
                          excluded_witness=excluded, ledger_only=balance(payments),
                          prior_recall=balance(prior)), indent=2))


if __name__ == "__main__":
    main()
