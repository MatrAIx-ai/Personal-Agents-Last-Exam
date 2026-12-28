"""Build both folders using only the public pottery table."""
from collections import defaultdict
from itertools import combinations, product
import re

def use(world, operation, **arguments):
    result = world.call(operation, arguments)
    assert "error" not in result, (operation, result)
    return result

def read_notes(world, family):
    key = family + "-carbon"
    slip = use(world, "workspace_read", ids=[key])[key]
    return parse_notes(slip)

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

def guaranteed_lifts(books, hands, early):
    options = []
    for person, tray in product(sorted(early), sorted(TRAYS)):
        method = hands[person]
        predictions = {kiln: set(rack.get(tray, {}).get(method, ())) for kiln, rack in books.items()}
        if all(predictions.values()) and all(a.isdisjoint(b) for a, b in combinations(predictions.values(), 2)):
            options.append((person, tray, predictions))
    return options

def prepare(world, family, alternative=False, fixed_kiln=None):
    stage = world.stage
    sheet_id, = use(world, "impression_index", query=family + " " + stage)
    page = use(world, "open_impressions", ids=[sheet_id])[sheet_id]
    silent, notes = read_notes(world, family)
    hands, opening, books = decode_sheet(page, silent, notes)
    current = use(world, "rack_card", family=family, fixture=stage)["covers"]
    if fixed_kiln is None:
        early = use(world, "job_status")["private_lifts"][family]["early_hands"]
        choices = guaranteed_lifts(books, hands, early)
        assert len(choices) >= 2
        person, tray, predictions = choices[-1 if alternative else 0]
        args = {"household": family, "hands": person, "trio": tray}
        seen = use(world, "witness_lift", **args)
        assert use(world, "witness_lift", **args) == seen
        punch, = [s for s, colour in current.items() if colour == seen["cover_seen"]]
        kiln, = [k for k, marks in predictions.items() if punch in marks]
    else:
        kiln = fixed_kiln
    readings = books[kiln]
    branches, labels = {}, []
    on_paper = current if alternative else {s: s for s in STAMPS}
    for mark in STAMPS:
        group = [hand for hand, marks in readings[opening].items() if marks == (mark,)]
        if not group:
            branches[mark] = page["trials"][0]["flap_trio"]
            continue
        for tray in sorted(readings):
            entries = [readings[tray].get(hand, ()) for hand in group]
            if all(len(x) == 1 for x in entries) and len(set(entries)) == len(group):
                branches[mark] = tray
                labels.extend({"first": on_paper[mark], "second": on_paper[value[0]], "instruction": hand}
                              for hand, value in zip(group, entries))
                break
    assert len(labels) == 6 and len(branches) == 3
    order = sorted(STAMPS, key=lambda s: CLOTH.index(current[s])) if alternative else STAMPS
    return use(world, "make_folder", owner=family, exercise="my own mark" if silent else "my cue to my partner",
               indexed_by="current covers" if alternative else "permanent punches", opening=opening,
               flap_one=branches[order[0]], flap_two=branches[order[1]], flap_three=branches[order[2]],
               end_labels=labels)["cut"]

def run_visit(world, alternative=False, fixed_kiln=None):
    for family in reversed(HOMES) if alternative else HOMES:
        cut = prepare(world, family, alternative, fixed_kiln)
        args = {"household": family, "folder": cut, "copies": "household envelopes only"}
        if world.stage == "studio":
            action = "sign_studio_lesson"
        else:
            action = "dispatch_home_check"
            args["source_packet"] = "original household envelope"
            if alternative:
                desk = use(world, "job_status")
                signed = desk["receipt_book"]["studio"][family]["receipt"]
                cards = desk["school_packets"][signed["packet"]]["slots"]
                args["source_packet"] = use(world, "copy_practice_packet", household=family, card_ids=cards)["packet"]
        assert use(world, action, **args) == use(world, action, **args)
