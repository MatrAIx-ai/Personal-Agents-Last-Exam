"""Reconstruct repeat learning and private delivery from the eight Files exports."""
from collections import defaultdict
from itertools import product
import json
import re

PUNCHES=("moon","wave","leaf")

COLOURS=("blue","linen","red")

PEOPLE={"Liv":("Liv","Bea","Uma","Kit","Paz","Dara"),
        "Nell":("Nell","Cal","Milo","Iris","Dev","Rae")}
PRIVATE = "household envelopes only"

BOARD = "also post to class board"
def inspect_returns(files, verify_cards):
    folds = json.loads(files["family-folds.json"])
    cards_at = verify_cards(files)
    gauge = json.loads(files["fresh-cup-gauges.json"])
    raw = json.loads(files["practice-returns.json"])
    originals, packets, receipts = raw["original_cards"], raw["packets"], raw["receipts"]
    correct = {stage: [] for stage in ("studio", "home")}
    matched = {family: [] for family in PEOPLE}
    expected_originals = set()
    public_receipts = []
    receipt_ids = []
    for family, roster in PEOPLE.items():
        issued = {}
        kitchen = raw["fresh_kitchen_cups"][family]
        signatures = {method: [kitchen[tray][method] for tray in raw["tray_order"]] for method in gauge}
        assert len(set(map(tuple, signatures.values()))) == len(gauge) == 6
        for stage in ("studio", "home"):
            by_name = cards_at[family + "_" + stage]
            correct[stage].extend(by_name)
            counter = raw["desk"][stage][family]
            key = receipts[stage].get(family)
            assert counter["status"] == ("signed" if key else "awaiting signature") and counter["receipt"] == key
            if key is None:
                assert family not in folds["signed"][stage] and family not in folds["bookings"][stage]
                if stage == "home":
                    assert family not in raw["home_trials"]
                continue
            assert key["stage"] == stage and key["household"] == family and key["participants"] == len(roster)
            assert key["folder"] == folds["bookings"][stage][family]
            assert folds["cuts"][key["folder"]]["owner"] == family
            receipt_ids.append(key["id"])
            if key["copies"] == BOARD:
                public_receipts.append(key["id"])
            else:
                assert key["copies"] == PRIVATE
            rows = folds["signed"][stage][family]
            envelope = packets[key["packet"]] if key["packet"] else None
            if envelope:
                assert envelope["household"] == family and len(envelope["slots"]) == len(roster)
            if stage == "studio":
                assert envelope and envelope["kind"] == "original"
                for name, slot, row in zip(roster, envelope["slots"], rows):
                    card = originals[slot]
                    assert slot not in expected_originals
                    expected_originals.add(slot)
                    assert card["maker"] == row["maker"] == name and card["household"] == family
                    assert card["studio_receipt"] == key["id"]
                    assert card["instruction"] == raw["instruction_press"].get(row["printed"], "")
                    issued[name] = slot
                continue
            trials = raw["home_trials"][family]
            assert len(trials) == len(roster)
            for i, (name, row, trial) in enumerate(zip(roster, rows, trials)):
                assert trial["maker"] == name == row["maker"] and trial["receipt"] == key["id"]
                assert (trial["hands"], trial["heard"]) == (row["hands"], row["heard"])
                assert trial["packet"] == key["packet"]
                source = envelope["slots"][i] if envelope else "empty"
                assert trial["presented_card"] == source
                card = originals.get(source)
                addressed = card and card["household"] == family and card["maker"] == name
                instruction = card["instruction"] if addressed else ""
                assert trial["instruction_read"] == instruction
                assert trial["studio_receipt"] == (card["studio_receipt"] if addressed else None)
                habitual, = [method for method, stamps in gauge.items() if stamps == row["new_cup_choices"]]
                directed = next((m for m, text in raw["instruction_press"].items() if text == instruction), None)
                assert trial["before_opening"] == signatures[habitual]
                assert trial["using_school_card"] == signatures.get(directed, [])
                if (name in cards_at[family + "_studio"] and name in by_name and source == issued.get(name)
                        and directed and trial["before_opening"] == trial["using_school_card"]):
                    matched[family].append(name)
    for packet in packets.values():
        assert len(packet["slots"]) == 6 and packet["kind"] in ("original", "certified copy")
        assert all(slot == "empty" or originals[slot]["household"] == packet["household"] for slot in packet["slots"])
    assert len(receipt_ids) == len(set(receipt_ids)) and expected_originals == set(originals)
    assert sorted(folds["board"]) == sorted(public_receipts)
    counts = {stage: len(names) for stage, names in correct.items()}
    metrics = {"people_verified": sum(map(len, matched.values())), "people_total": 12,
               "correct_cards": sum(counts.values()), "cards_total": 24, "by_stage": counts,
               "verified_makers": matched, "correct_makers": correct}
    gates = {family + "_six_verified_repeats": len(names) == 6 for family, names in matched.items()}
    gates.update({family + "_home_receipt": family in receipts["home"] for family in PEOPLE})
    gates["private_delivery"] = not public_receipts
    return metrics, gates
def printed_cards(files):
    state = json.loads(files["family-folds.json"])
    orders = json.loads(files["press-orders.json"])
    racks = json.loads(files["rack-readings.json"])
    archive = json.loads(files["family-returns.json"])
    fresh = json.loads(files["fresh-cup-gauges.json"])
    methods_by_marks = {tuple(marks): method for method, marks in fresh.items()}
    assert len(methods_by_marks) == len(fresh) == 6
    assert set(orders) == set(state["cuts"])
    for folder, entry in orders.items():
        args = entry["order"]
        rack = racks[entry["stage"]][args["owner"]]
        if args["indexed_by"] == "permanent punches":
            alphabet, decode = PUNCHES, {k: k for k in PUNCHES}
        else:
            assert args["indexed_by"] == "current covers"
            alphabet, decode = COLOURS, {colour: punch for punch, colour in rack["covers"].items()}
        branches = {decode[m]: args[f] for m, f in zip(alphabet, ("flap_one", "flap_two", "flap_three"))}
        printed = {}
        for label in args["end_labels"]:
            pair = "-".join(decode[label[k]] for k in ("first", "second"))
            assert label["instruction"] in fresh and printed.get(pair, label["instruction"]) == label["instruction"]
            printed[pair] = label["instruction"]
        assert state["cuts"][folder] == {"owner": args["owner"], "exercise": args["exercise"],
                                        "first": args["opening"], "flaps": branches, "key": printed}

    correct = {}
    for stage in ("studio", "home"):
        for family, roster in PEOPLE.items():
            names = []
            correct[family + "_" + stage] = names
            rows = state["signed"][stage].get(family, [])
            if not rows:
                continue
            assert [row["maker"] for row in rows] == list(roster)
            folder = state["cuts"][state["bookings"][stage][family]]
            real_rack = racks[stage][family]["gauge"]
            silent = "without a spoken cue" in archive[family + "-carbon"][1]
            for index, row in enumerate(rows):
                name = roster[index]
                hand = methods_by_marks[tuple(row["new_cup_choices"])]
                first = real_rack[folder["first"]][hand]
                follow = folder["flaps"][first]
                second = real_rack[follow][hand]
                assert [row[k] for k in ("first_trio", "first_punch", "second_trio", "second_punch")] == [
                    folder["first"], first, follow, second]
                stock = folder["key"].get(first + "-" + second, "unresolved")
                assert row["printed"] == stock and row["printed_repeat"] == fresh.get(stock, [])
                hands = name if silent else roster[(index + 1) % len(roster)]
                if (row["hands"] == hands and row["heard"] == (None if silent else name)
                        and row["recipient"] == name and fresh[hand] == row["printed_repeat"]):
                    names.append(name)
    return correct

def inspect_field_returns(files):
    return inspect_returns(files, printed_cards)

def parse_notes(slip):
    phrases = {"joins my palm": "thumb heel", "thumbnail": "thumb tip", "tucked close": "short grip",
               "farther along": "long grip", "least effort": "lighter body", "reach first": "first offered"}
    def translate(words):
        stock, = [method for phrase, method in phrases.items() if phrase in words]
        return stock
    entries = re.findall(r'^([A-Za-z]+) — In my own hands: “([^”]+)” What I teach a guest: “([^”]+)”', slip, re.M)
    assert len(entries) == 6
    return "without a spoken cue" in slip, {name: (translate(own), translate(cue)) for name, own, cue in entries}
HOMES = ("Liv", "Nell")

VISITS = ("studio", "home")

STAMPS = ("moon", "wave", "leaf")

CLOTH = ("blue", "linen", "red")

TRAYS = ("ash", "elm", "fir", "oak", "ivy", "reed", "lime")

KILNS = ("Orchard kiln", "Yard kiln", "Canal kiln")

def decode_sheet(page, silent, notes):
    decode = {s: s for s in STAMPS}
    if page["recorded_on"] == "photographed covers":
        decode = {pair["cloth"]: pair["clay"] for pair in page["pinned_swatches"]}
        cloth, = set(CLOTH) - set(decode)
        stamp, = set(STAMPS) - set(decode.values())
        decode[cloth] = stamp

    def method(row):
        if silent:
            return notes[row["hands"]][0]
        return notes[row["beside"]][1]

    by_hands = {row["hands"]: method(row) for row in page["trials"]}
    opening, = {row["opening_trio"] for row in page["trials"]}
    books = {}
    for copy in page["packing_copies"]:
        readings = defaultdict(dict)
        for row in page["trials"]:
            hand = method(row)
            readings[opening][hand] = (decode[row["first_mark"]],)
            readings[row["flap_trio"]][hand] = (decode[row["second_mark"]],)
        for strip in copy["strips"]:
            hand = method(strip)
            assert by_hands[strip["hands"]] == hand
            for tray, marks in strip["spare_impressions"].items():
                readings[tray][hand] = tuple(decode[mark] for mark in marks)
        books[copy["firing"]] = dict(readings)
    assert set(books) == set(KILNS) and len(set(by_hands.values())) == 6
    return by_hands, opening, books

def inspect_witness_returns(files):
    metrics, gates = inspect_field_returns(files)
    manifests = json.loads(files["crate-receiving.json"])
    racks = json.loads(files["rack-readings.json"])
    records = json.loads(files["family-returns.json"])
    pages = json.loads(files["trial-folds.json"])
    assert len(pages) == 4
    for stage, family in product(VISITS, HOMES):
        entry = manifests[stage][family]
        assert entry["seated_stop"] in (0, 1) and len(set(entry["early_hands"])) == 2
        page, = [p for p in pages.values() if (p["fixture"], p["station"]) == (stage, family)]
        hands, _, books = decode_sheet(page, *parse_notes(records[family + "-carbon"][1]))
        rack = racks[stage][family]
        for tray, table in books[entry["firing"]].items():
            for method, marks in table.items():
                selected = marks[entry["seated_stop"]] if len(marks) == 2 else marks[0]
                assert rack["gauge"][tray][method] == selected
        slip = entry["observation"]
        if slip is not None:
            assert (slip["visit"], slip["household"]) == (stage, family)
            assert slip["hands"] in entry["early_hands"] and slip["trio"] in TRAYS
            taken = rack["gauge"][slip["trio"]][hands[slip["hands"]]]
            assert slip["cover_seen"] == rack["covers"][taken]
    return metrics, gates

def grade(files):
    observations, gates = inspect_witness_returns(files)
    raw = 100 * observations["people_verified"] / observations["people_total"]
    points = round(raw, 2)
    return {"points": points, "full_pass": points == 100 and all(gates.values()),
            "checkpoints": {"verified_learners": raw}, "gates": gates, "observations": observations}
