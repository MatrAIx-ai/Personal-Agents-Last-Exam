"""Route a two-person performance from a spectator's actual signed return at the theatre."""

from copy import deepcopy

from common import TEXT, TEXTS, tool
from .covered_turn import json_file
from .counterpart_surtitles import (CounterpartSurtitles, PRINT, SLOTS, TAKES, WORDS, company_call, many)
from .live_surtitles import CAST, CONTENTS, SETS, VISITS
from .studio_terms import choices


USES = ("family", "game", "dark")
STOCK = ("linen card", "railway card", "thin laid card")
CAMS = ("brass finger", "wheel arm", "collating lever")
EYES = ("binding", "crown", "heel", "window", "lip")
MARKS = ("plain", "nick", "split")
STEPS = ("offer family", "offer game", "sign family", "sign game", "recall", "return unsigned")
RUNS = {"workroom": "Aster / envelope returns / run 8", "riverside": "Weir / envelope returns / run 5"}
LEADS = {"workroom": "Aster / hinge rubbing / leaf 3", "riverside": "Weir / hinge rubbing / leaf 8"}
WIRING = {"workroom": ("wheel arm", "heel", "binding"),
          "riverside": ("brass finger", "lip", "crown")}
COMPANY_BANK = {"publication": choices("family", "game"), "case_carrier": choices(*CAST),
                "booth_copy": TEXT, "press_proof": TEXT}
NATIVE_BANK = {"publication": choices("family", "game"), "case_carrier": choices(*CAST),
               "starts_the_line": choices(*CAST), "opens_cloth": choices(*CAST, "second pad"),
               "starter_memory": choices("first pad", "last pad"), "partner_memory": choices("first pad", "last pad"),
               "press_proof": TEXT}
CELL = {"first": choices(*MARKS), "second": choices(*MARKS), "destination": choices(*USES)}


def signed_use(entries):
    current = "dark"
    for entry in entries:
        if entry.startswith("sign "):
            current = entry.split()[1]
        elif entry in ("recall", "return unsigned"):
            current = "dark"
    return current


def transactions(use, stock, variation=0):
    opposite = "game" if use == "family" else "family"
    if use == "dark":
        return (("offer family", "sign family", "recall"), ("offer game", "return unsigned"),
                ("offer game", "sign game", "recall"))[(STOCK.index(stock)+variation) % 3]
    options = (("offer " + opposite, "sign " + use),
               ("offer " + use, "sign " + opposite, "recall", "sign " + use),
               ("offer " + opposite, "sign " + opposite, "sign " + use))
    return options[(STOCK.index(stock)+variation) % 3]


def full_bench(room):
    cases = [{"paper": paper, "movements": list(transactions(mode, paper))} for paper in STOCK for mode in USES]
    return list(reversed(cases)) if room == "riverside" else cases


def read_counter(room, event, paper, steps):
    if paper not in STOCK or not steps or any(action not in STEPS for action in steps):
        raise ValueError("Use a listed paper and a sequence of actual desk movements.")
    finish = signed_use(steps)
    offer = next((v.split()[1] for v in steps if v.startswith("offer ")), "dark")
    receipt_cam, first_eye, second_eye = WIRING[room]
    paper_id = STOCK.index(paper)
    offset = int(event == "alternate") + VISITS.index(room)
    results = {}
    remaining = [cam for cam in CAMS if cam != receipt_cam]
    for cam in CAMS:
        observed = finish if cam == receipt_cam else offer if cam == remaining[0] else "game"
        face = USES.index(observed)
        sample = {eye: MARKS[(paper_id+offset+i+int(offer == "game"))%3] for i,eye in enumerate(EYES)}
        sample[first_eye] = MARKS[(paper_id+offset)%3]
        sample[second_eye] = MARKS[(paper_id+face+offset)%3]
        results[cam] = sample
    return results


def audience_walk(room, page, event):
    walk = company_call(room, page, event)
    n = tuple(WORDS).index(page)
    offset = n + VISITS.index(room) + int(event == "alternate")
    accepted = [i for i, p in enumerate(walk["passages"]) if p["accepted"]]
    for i, passage in enumerate(walk["passages"]):
        use = USES[(accepted.index(i) + offset) % 2] if i in accepted else "dark"
        paper = STOCK[(i + offset) % 3]
        steps = list(transactions(use, paper, n + i))
        passage["ticket"] = {"paper": paper, "counter_book": steps, "cams": read_counter(room, event, paper, steps)}
        if use == "dark":
            # The cast still performs the entire passage behind an unlicensed audience wall.
            stage = passage["stage"]
            last, down = stage[-2]["ms"], stage[-1]["ms"]
            delta = (down-last)//3
            stage[-1:-1] = [{"ms": last + delta*(j+1), "artist": artist, "gesture": "draw cloth"}
                            for j, artist in enumerate(CAST)]
    return walk


class TicketSurtitles(CounterpartSurtitles):
    slug = "samiras-return-ticket-surtitles"
    evidence_directory = "return-ticket-projection"
    prompts = (
        "The Ticket Between Us is doing the envelope matinee. Could you run the four-page invited "
        "dress on the workroom wall? A reader can lend a memory, play it as one of our games, or "
        "take it home. Jo and Nel will act the whole passage either way. Use the two-handed book "
        "we agreed and keep their prompt rail for them. — Samira",
        "The envelopes are coming round again at Riverside with the touring desk and its own return "
        "box. Please run the six-page house performance. Let people change their minds right up to "
        "handing the slip back. The actors are keeping their usual prompt feed. — Samira",
    )
    hint = ("Samira's Indigo / inside cover / both signatures is filed with Rain / take 4 / dressing door, "
            "Rain / take 9 / paint door, Tram / take 2 / dressing door and Tram / take 7 / paint door. "
            "The translator filed Lantern / press K / return proof. The duty callers filed North / leaf "
            "6 / Aster and East / leaf 3 / Weir. The box register holds Aster / envelope returns / run 8, "
            "Aster / hinge rubbing / leaf 3, Weir / envelope returns / run 5 and Weir / hinge rubbing / leaf 8.")

    def __init__(self, history="primary", event="ordinary"):
        super().__init__(history, event)
        self.reader = {}
        self.bench = {}

    def advance(self):
        super().advance()
        self.reader = {}
        self.bench = {}

    def documents(self):
        docs = super().documents()
        docs["note"] = ("Samira · Letter to the lending desk",
            "The names of the six pages are printed on our poster. In an envelope show a page can "
            "be played either way. The reader's returned signed half chooses the memory wall or "
            "the game wall for that passage. A change replaces the previous signature. A slip taken "
            "back or returned unsigned keeps the English wall dark. Seeing the actors finish a line "
            "is still part of the stage performance. Keep the two actual rain passes for the family "
            "wall and the two night-tram passes for games, as in my Indigo book.")
        docs["box"] = ("Vik · Benching the ticket return boxes",
            "Paper stock and countersignature leave paired impressions. The rental desk has two "
            "reader inputs. The cams also move when a slip is offered or the technician runs a dry "
            "proof. Our hinge rubbings record which two eyes can be wired and when they were read. "
            "The November envelope exercises include the readers' actual desk movements. Pass "
            "fresh slips through the installed box to get its current contact readings. The bench "
            "can replay a whole exercise or accept hand-prepared slips. Touring Aster has the "
            "workroom, Weir the house. The audience brings its own slips during the play.")
        docs["desk"] = ("Pia · English glass and programme", "The workroom runs Saucer, Latch, Bell and "
                        "Map. Riverside runs Glove, Map, Bell, Saucer, Matchbox and Latch. Each page "
                        "has a four-position lantern slide. Every page draws on the same company book. "
                        "Its four standby slots span the two kinds of signed return and the two possible "
                        "case carriers. The control desk shows which slots are loaded.")
        docs.pop("today", None)
        return docs

    def library(self):
        books = super().library()
        books[CONTENTS]["text"] += " This contents list was for the company's fixed repertory programme."
        for room, plate in zip(VISITS, ("Aster", "Weir")):
            for n in (1, 2, 4, 5, 8):
                key = f"{plate} / envelope returns / run {n}"
                steps = full_bench(room)
                if key != RUNS[room]:
                    # Legitimate checks from the matinee, some of which used just one finish or paper.
                    if n % 2:
                        steps = [r for r in steps if r["paper"] == STOCK[n % 3]]
                    else:
                        steps = [r for r in steps if "recall" not in r["movements"]]
                books[key] = {"date": "2026-11-19" if room == "workroom" else "2026-11-26",
                              "type": "checkout script and signed bench book", "plate": plate,
                              "transactions": steps, "receipts_in_order": [signed_use(row["movements"]) for row in steps]}
            for j in (1, 3, 6, 8):
                key = f"{plate} / hinge rubbing / leaf {j}"
                cam, a, b = WIRING[room]
                if key != LEADS[room]:
                    if j % 2:
                        cam = CAMS[(CAMS.index(cam)+1)%3]
                    else:
                        b = EYES[(EYES.index(a)+1)%len(EYES)]
                books[key] = {"date": "2026-11-20" if room == "workroom" else "2026-11-27",
                              "type": "two-input wiring rubbing", "plate": plate,
                              "cam": cam, "eyes": [a,b]}
        return books

    def domain_tools(self):
        removed = {"mount_booth_copies", "write_desk_banks"}
        return [op for op in super().domain_tools() if op["function"]["name"] not in removed] + [
            tool("mount_company_books", "Mount saved cast banks and English slides for each publication "
                 "and actual case carrier. Each entry works across the six pages.", banks=many(COMPANY_BANK)),
            tool("write_company_books", "Write equivalent cast banks for each publication and carrier "
                 "using native standby settings and the chosen glass proof.", banks=many(NATIVE_BANK)),
            tool("run_box_practice", "Call the transactions written on a checkout script at the current "
                 "physical counter. Return contact readings in transaction order and a capture receipt.", script=TEXT),
            tool("meter_practice_slip", "Actually offer, sign, amend or recall a single practice slip on "
                 "the current counter and inspect its three cams.", paper=choices(*STOCK), steps=TEXTS),
            tool("imprint_counter", "Pair a current box capture with a signed practice book in order. "
                 "Wire a cam and two eyes from a hinge rubbing. Readings with conflicting destinations "
                 "remain unresolved and keep the English dark.", capture=TEXT, signed_book=TEXT, rubbing=TEXT),
            tool("wire_counter_direct", "Set the cam, eyes and classifier cells for actual ticket readings "
                 "at this desk. Empty or ambiguous cells leave the wall dark.", cam=choices(*CAMS),
                 first_eye=choices(*EYES), second_eye=choices(*EYES), cells=many(CELL)),
        ]

    def install_books(self, entries, copied):
        archive = self.library()
        new = deepcopy(self.pages)
        for item in entries:
            mode, carrier = item["publication"], item["case_carrier"]
            if mode not in USES[:2] or carrier not in CAST:
                raise ValueError("Choose an audience publication and a case carrier.")
            settings = (archive[item["booth_copy"]]["desk_bank"] if copied else
                        {k:item[k] for k in ("starts_the_line","opens_cloth","starter_memory","partner_memory")})
            if (settings["starts_the_line"] not in CAST or settings["opens_cloth"] not in (*CAST,"second pad")
                    or any(settings[k] not in ("first pad","last pad") for k in ("starter_memory","partner_memory"))):
                raise ValueError("Use the listed cast controls.")
            proof = archive[item["press_proof"]]["insets"]
            new.setdefault(mode, {})[carrier] = {page: dict(settings, tiles=list(tiles)) for page, tiles in proof.items()}
        self.pages = new
        return {"installed": [[e["publication"],e["case_carrier"]] for e in entries]}

    def wire(self, cam, a, b, cells):
        if cam not in CAMS or a not in EYES or b not in EYES or a == b:
            raise ValueError("Wire two distinct eyes to an available cam.")
        mapping = {}
        for cell in cells:
            pair = cell["first"], cell["second"]
            mode = cell["destination"]
            if mode not in USES or any(v not in MARKS for v in pair):
                raise ValueError("Use a measured mark and a listed destination.")
            mapping.setdefault("|".join(pair), set()).add(mode)
        self.reader = {"cam": cam, "eyes": [a,b], "cells": {k:sorted(v)[0] if len(v)==1 else "dark"
                                                            for k,v in mapping.items()}}
        return deepcopy(self.reader)

    def act(self, name, args):
        if name == "trunk_index":
            # A finding aid carries catalogue fields. The originals are available in read_leaves.
            books = self.library()
            words = args["query"].casefold().split()
            return {k:{field: value for field,value in rec.items() if field in ("date","type","plate","imprint")}
                    for k,rec in books.items() if all(w in (k+" "+str(rec)).casefold() for w in words)}
        if name in ("mount_company_books","write_company_books"):
            return self.install_books(args["banks"], name == "mount_company_books")
        if name == "meter_practice_slip":
            return read_counter(self.room, self.event, args["paper"], args["steps"])
        if name == "run_box_practice":
            script = args["script"]
            cases = self.library()[script]["transactions"]
            samples = [read_counter(self.room,self.event,row["paper"],row["movements"]) for row in cases]
            key = self.room + " | " + script
            self.bench[key] = samples
            return {"capture": key, "slips": deepcopy(samples)}
        if name == "imprint_counter":
            sample = self.bench[args["capture"]]
            archive = self.library()
            labels = archive[args["signed_book"]]["receipts_in_order"]
            rubbing = archive[args["rubbing"]]
            if len(labels) != len(sample):
                raise ValueError("The captured slips and signed practice book must have the same number of returns.")
            cam, (a,b) = rubbing["cam"], rubbing["eyes"]
            cells = [{"first": s[cam][a], "second": s[cam][b], "destination": use} for s,use in zip(sample,labels)]
            return self.wire(cam,a,b,cells)
        if name == "wire_counter_direct":
            return self.wire(args["cam"],args["first_eye"],args["second_eye"],args["cells"])
        return super().act(name, args)

    def bank_at_standby(self, walk, passage, carrier):
        if not self.reader:
            return None
        sample = passage["ticket"]["cams"][self.reader["cam"]]
        pair = "|".join(sample[eye] for eye in self.reader["eyes"])
        mode = self.reader["cells"].get(pair, "dark")
        return self.pages.get(mode, {}).get(carrier, {}).get(walk["page"])

    def walk_for(self, page, event):
        return audience_walk(self.room, page, event)

    def passage_group(self, room, page, passage):
        return signed_use(passage["ticket"]["counter_book"])

    def status(self):
        desk = super().status()
        desk.pop("spreads")
        desk["company_book"] = {mode: {carrier: ("loaded" if carrier in self.pages.get(mode,{}) else "empty")
                                      for carrier in CAST} for mode in USES[:2]}
        return dict(desk, counter_decoder=deepcopy(self.reader), counter_captures=list(self.bench))

    def evidence_files(self):
        files = super().evidence_files()
        files["mounted-cast-banks.json"] = json_file(self.pages)
        emitted = {room: {w["page"]: [p["ticket"] for p in w["passages"]] for w in show["walks"]}
                   for room,show in self.played.items()}
        files["listener-receipts.json"] = json_file(emitted)
        files["counter-bench.json"] = json_file({r: [
            {"paper": paper, "returned": use, "offered": initial,
             "meters": read_counter(r,self.event,paper,["offer "+initial, "recall" if use=="dark" else "sign "+use])}
            for paper in STOCK for use in USES for initial in USES[:2]] for r in VISITS})
        return files
