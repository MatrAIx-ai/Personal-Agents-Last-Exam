"""Operate Samira Vale's live surtitles for a touring two-person shadow play."""

from copy import deepcopy
import json

from common import TEXT, TEXTS, Workspace, scored, tool
from .covered_turn import json_file
from .studio_terms import choices


CAST = ("Jo", "Nel")
MOVES = ("offer", "catch", "upper line", "lower line")
CUES = tuple((name, move) for name in CAST for move in MOVES)
VISITS = ("workroom", "riverside")
LINES = {
    "Saucer": ("Leave the saucer on the step.", "Take the saucer in your coat."),
    "Latch": ("We heard the latch before dawn.", "Nobody touched the latch that night."),
    "Bell": ("The bell was already ringing.", "We were there before the bell."),
    "Map": ("The sea was missing from the map.", "She drew the sea around the map."),
    "Glove": ("I turned the red glove inside out.", "I kept the other glove for you."),
    "Matchbox": ("The last match was for the boat.", "I left that little box at home."),
}
MEMORIES = ("Saucer", "Map", "Glove")
SETS = {"workroom": ("Saucer", "Latch", "Bell", "Map"),
        "riverside": ("Glove", "Map", "Bell", "Saucer", "Matchbox", "Latch")}
SELECTORS = ("traveller", "person on the platform", "Jo", "Nel", "either performer")
TRACKING = ("signed catch", "offered case", "entrance mark")
DESTINATIONS = ("audience wall only", "audience wall and actors' prompt rail", "actors' prompt rail only")
ROLES = ("caller's sheet", "book history", "running copy")
NORTH = "North / leaf 6 / Aster"
EAST = "East / leaf 3 / Weir"
SIGNED = "Indigo / inside cover / both signatures"
CONTENTS = "Indigo / six sewn tabs / verso"
ORDERS = {NORTH: (2, 5, 0, 7, 1, 4, 3, 6), EAST: (7, 0, 6, 1, 3, 5, 2, 4)}
RECTS = {"workroom": (4, 7, 2, 5, 3, 6, 0, 1), "riverside": (1, 3, 6, 0, 7, 2, 5, 4)}
PAGE_SCHEMA = {"type": "array", "items": {"type": "object", "properties": {
    "page": choices(*LINES), "takes_the_line_from": choices(*SELECTORS),
    "case_changes_on": choices(*TRACKING), "upper_pad": choices("top line", "bottom line", "dark"),
    "lower_pad": choices("top line", "bottom line", "dark")},
    "required": ["page", "takes_the_line_from", "case_changes_on", "upper_pad", "lower_pad"],
    "additionalProperties": False}}
PATCH_SCHEMA = {"type": "array", "items": {"type": "object", "properties": {
    "artist": choices(*CAST), "movement": choices(*MOVES), "pickup": TEXT},
    "required": ["artist", "movement", "pickup"], "additionalProperties": False}}


def other(artist):
    return CAST[1 - CAST.index(artist)]


def circuits(room, event):
    order = RECTS[room]
    if event == "alternate":
        order = tuple((v + 3) % 8 for v in order)
    return {cue: ("socket " + str(v + 1), "note " + str(36 + v)) for cue, v in zip(CUES, order)}


def call_sheet(seq):
    return [{"artist": CUES[i][0], "movement": CUES[i][1]} for i in seq]


def colour_of(history, page, room):
    memory = page in MEMORIES
    platform = memory == (history == "primary")
    if room == "riverside" and page == "Matchbox":
        platform = not platform
    return "person on the platform" if platform else "traveller"


def allowed(selector, actor, traveller):
    return (selector == "either performer" or selector == actor
            or selector == "traveller" and actor == traveller
            or selector == "person on the platform" and actor != traveller)


def scene_walk(page, room, event):
    # The two artists improvise the order of readings and the length of their pauses.
    n = list(LINES).index(page)
    shift = (room == "riverside") + 2 * (event == "alternate")
    a = CAST[(n + shift) % 2]
    b = other(a)
    draw = ("upper line", "lower line")
    u, v = draw[(n + shift) % 2], draw[(n + shift + 1) % 2]
    cues = [(a, "offer"), (b, v), (a, u), (b, "catch"), (a, v), (b, u),
            (b, "offer"), (a, u), (b, v)]
    if (n + shift) % 3 != 0:
        cues += [(a, "catch"), (b, u), (a, v)]
    time = 300
    gestures = []
    for j, (actor, action) in enumerate(cues):
        time += 270 + ((j * 179 + n * 87 + shift * 113) % 600)
        gestures.append({"ms": time, "artist": actor, "movement": action})
    return {"page": page, "entrance": a, "end_ms": time + 940, "gestures": gestures}


def transitions(points, until):
    """Coalesce consecutive equal wall states into visible half-open caption intervals."""
    intervals = []
    begin, current = 0, ""
    states = dict(points + [(until, "")])
    for stamp, word in states.items():
        if word != current:
            if current:
                intervals.append([begin, stamp, current])
            begin, current = stamp, word
    return intervals


def timestamp(ms):
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}"


def vtt(scenes, track):
    chunks, offset = ["WEBVTT", ""], 0
    for scene in scenes:
        for start, end, words in scene[track]:
            chunks.extend([timestamp(offset + start) + " --> " + timestamp(offset + end), words, ""])
        offset += scene["end_ms"] + 1000
    return ("\n".join(chunks) + "\n").encode("utf-8")


def witness(walk, selector):
    holder = walk["entrance"]
    changes = []
    for item in walk["gestures"]:
        actor, move = item["artist"], item["movement"]
        if move == "catch":
            holder = actor
        if move in MOVES[2:] and allowed(selector, actor, holder):
            changes.append((item["ms"], LINES[walk["page"]][MOVES[2:].index(move)]))
    return transitions(changes, walk["end_ms"])


class LiveSurtitles(Workspace):
    slug = "samiras-live-shadow-play-surtitles"
    evidence_directory = "projection-exports"
    prompts = (
        "Could you put the English readings for The Ticket Between Us on the workroom wall for "
        "the invited dress? Jo and Nel will trade the suitcase on stage. Keep the arrangement "
        "I made with them about who gets to finish a page. Leave their own prompt rail alone. "
        "I'd like to see the four-page dress run. — Samira",
        "Riverside has put its touring desk in. Please carry the book over for the six-page "
        "show and put it on the audience wall when the house opens. The cast left a change for "
        "Matchbox on the callboard this afternoon. They still need their own prompt rail. — Samira",
    )
    hint = ("Samira's October 14 book has two leaves filed as Indigo / inside cover / both "
            "signatures and Indigo / six sewn tabs / verso. The callers' November line-check "
            "copies are North / leaf 6 / Aster and East / leaf 3 / Weir.")

    def __init__(self, history="primary", event="ordinary"):
        super().__init__(history, event)
        self.patch = {}
        self.pages = {}
        self.captures = {}
        self.played = {}

    @property
    def room(self):
        return VISITS[self.phase]

    @property
    def session_complete(self):
        return self.room in self.played

    def advance(self):
        super().advance()
        self.patch = {}
        self.captures = {}

    def documents(self):
        docs = {
            "note": ("Samira · Tour trunk note", "The English strips are already signed off. Put the "
                     "live cue book in the projector. The Indigo pocket book travelled with Jo and Nel "
                     "after the October sharing. Older reading copies remain in the same trunk."),
            "wall": ("Pia · Projection desk setup", "Each spread has an upper and a lower English line. "
                     "An artist's upper or lower reading pad calls the corresponding printed line. Start "
                     "each page dark and clear it at the page turn. Both artists can suggest readings. "
                     "The traveller is whoever carries the suitcase now. Offering it across the stage "
                     "leaves it with its carrier until the other artist catches it. The entrance mark "
                     "comes from the stage door. The actors use a separate prompt rail."),
            "sound": ("Rafi · Rented pickup strips", "Each room has eight dry contacts. The line-check "
                      "caller works eight movements in order. The measured socket or its parallel note "
                      "can drive a cue. The current hardware supplies the numbers. The dated caller's "
                      "copy lists movements in order. A single movement can also be metered with either "
                      "performer. The workroom rack has the Aster plate. Riverside has the Weir plate."),
            "desk": ("Pia · Running order and audience strips", json.dumps(
                     {"running_orders": SETS, "printed_spreads": LINES}, ensure_ascii=False)),
        }
        if self.phase:
            docs["today"] = ("Jo and Nel · Today's Riverside callboard, 16:20",
                "We both signed this for tonight. On Matchbox only, give the closing say to the other "
                "part from the October arrangement. We can still switch places during the page.")
        return docs

    def library(self):
        home = "person who stays on the platform" if self.history == "primary" else "traveller carrying the case"
        fable = "traveller carrying the case" if self.history == "primary" else "person who stays on the platform"
        archive = {
            SIGNED: {"date": "2026-10-14", "type": ROLES[1], "text": "Jo + Nel, accepted in Samira's book. "
                     f"For the pieces we stitched from Mum's memories, the {home} gets the word on the wall. "
                     f"For the tales we made up between stops, leave that choice with the {fable}. "
                     "Either of us may say both readings or change our mind. The person in that part "
                     "owns the screen for as long as the case is there."},
            CONTENTS: {"date": "2026-10-14", "type": ROLES[1], "text":
                       "From Mum's kitchen and crossing: Saucer, Map, Glove. From our games on the "
                       "platform: Bell, Matchbox, Latch. Upper and lower strips are in playing order."},
            "Ochre / frontispiece / reading": {"date": "2026-09-23", "type": ROLES[2], "text":
                       "For the stationary library reading, Jo reads Saucer, Glove and Bell. Nel reads "
                       "the others. Nobody walks with the case. Stage management kept this seating copy."},
            "Indigo / flyleaf / publicity": {"date": "2026-10-28", "type": ROLES[2], "text":
                       "For the publicity film, run all the upper strips on the edit and keep just the "
                       "voice that speaks last. The footage is a composed trailer."},
            "Blue / typing copy / fronts": {"date": "2026-11-04", "type": ROLES[2], "text":
                       "Both English readings are final. Some stops have used only the upper reading "
                       "for the printed programme. The live wall has room for both."},
        }
        for plate, correct, prefix, date in (("Aster", NORTH, "North", "2026-11-08"),
                                               ("Weir", EAST, "East", "2026-11-15")):
            for i in range(1, 7):
                key = f"{prefix} / leaf {i} / {plate}"
                seq = ORDERS[correct]
                if key != correct:
                    seq = seq[i % 7:] + seq[:i % 7]
                archive[key] = {"date": date, "type": ROLES[0], "plate": plate,
                                "imprint": "touring eight calls" if key == correct else "service exercise " + str(i),
                                "calls": call_sheet(seq)}
        return archive

    def domain_tools(self):
        return [
            tool("trunk_index", "Search the tour trunk by title, plate, date or imprint. Empty query lists records.", query=TEXT),
            tool("read_leaves", "Read the selected complete promptbook or caller leaves.", ids=TEXTS),
            tool("run_line_check", "Have the room's crew run its touring eight calls on the installed rack. "
                 "Returns the actual eight meter readings and a capture ID."),
            tool("meter_gesture", "Ask one performer to demonstrate one physical control. Read both meter addresses.",
                 artist=choices(*CAST), movement=choices(*MOVES)),
            tool("learn_from_capture", "Pair a metered sequence with the movements printed on a caller leaf. "
                 "Recall this patch for the current room.", capture=TEXT, leaf=TEXT, port=choices("socket", "note")),
            tool("patch_contacts", "Assign measured socket or note addresses to individual movements. "
                 "Listed assignments replace the corresponding movements on this desk.", rows=PATCH_SCHEMA),
            tool("set_spreads", "Edit a batch of live projection spreads. Each sets whose reading pad can "
                 "put a line on the wall, how the desk tracks the case, and what each pad displays. "
                 "Programs stay in the book across venues.", pages=PAGE_SCHEMA),
            tool("desk_preview", "Privately run a dummy pass for one edited page. Shows raw pickup activity "
                 "and what the audience would see. Actual performance choices arrive on stage.", page=choices(*LINES)),
            tool("play_to_room", "Open this performance and run the programmed book against the cast on stage. "
                 "Returns the operator's signed performance receipt.", output=choices(*DESTINATIONS)),
        ]

    def put_patch(self, rows):
        new = dict(self.patch)
        known = {v for pair in circuits(self.room, self.event).values() for v in pair}
        for row in rows:
            pair, contact = (row["artist"], row["movement"]), row["pickup"]
            if pair not in CUES or contact not in known:
                raise ValueError("Use a listed movement and a measured address on this rack.")
            new[pair] = contact
        self.patch = new
        return {"patched": len(new), "desk": self.room}

    def project(self, walk, destination):
        page, holder = self.pages.get(walk["page"]), walk["entrance"]
        wires = circuits(self.room, self.event)
        changes, meter = [], []
        for item in walk["gestures"]:
            signals = wires[(item["artist"], item["movement"])]
            meter.append({"ms": item["ms"], "contacts": list(signals)})
            if not page:
                continue
            for (actor, move), address in self.patch.items():
                if address not in signals:
                    continue
                if page["case_changes_on"] == "signed catch" and move == "catch":
                    holder = actor
                if page["case_changes_on"] == "offered case" and move == "offer":
                    holder = other(actor)
                if move in MOVES[2:] and allowed(page["takes_the_line_from"], actor, holder):
                    value = page["upper_pad" if move == MOVES[2] else "lower_pad"]
                    line = "" if value == "dark" else LINES[walk["page"]][int(value == "bottom line")]
                    changes.append((item["ms"], line))
        spans = transitions(changes, walk["end_ms"])
        return {"page": walk["page"], "end_ms": walk["end_ms"], "entrance": walk["entrance"], "meters": meter,
                "audience": [] if destination == DESTINATIONS[2] else spans,
                "backstage_overlay": [] if destination == DESTINATIONS[0] else spans}

    def act(self, name, args):
        if name in ("trunk_index", "read_leaves"):
            archive = self.library()
            if name == "read_leaves":
                return {key: deepcopy(archive[key]) for key in args["ids"]}
            words = args["query"].lower().split()
            return {key: {k: v for k, v in rec.items() if k not in ("text", "calls")}
                    for key, rec in archive.items() if all(w in (key + " " + str(rec)).lower() for w in words)}
        wires = circuits(self.room, self.event)
        if name == "meter_gesture":
            pins = wires[(args["artist"], args["movement"])]
            return {"socket": pins[0], "note": pins[1]}
        if name == "run_line_check":
            key = NORTH if not self.phase else EAST
            marks = [dict(zip(("socket", "note"), wires[CUES[i]])) for i in ORDERS[key]]
            capture = self.room + "-touring-test"
            self.captures[capture] = marks
            return {"capture": capture, "plate": self.library()[key]["plate"], "imprint": "touring eight calls",
                    "meter_readings": deepcopy(marks)}
        if name == "learn_from_capture":
            observed = self.captures[args["capture"]]
            calls = self.library()[args["leaf"]]["calls"]
            return self.put_patch([dict(call, pickup=sample[args["port"]]) for call, sample in zip(calls, observed)])
        if name == "patch_contacts":
            return self.put_patch(args["rows"])
        if name == "set_spreads":
            new = deepcopy(self.pages)
            for entry in args["pages"]:
                page = entry["page"]
                if (page not in LINES or entry["takes_the_line_from"] not in SELECTORS or entry["case_changes_on"] not in TRACKING
                        or any(entry[k] not in ("top line", "bottom line", "dark") for k in ("upper_pad", "lower_pad"))):
                    raise ValueError("Use the printed page and listed console settings.")
                new[page] = {k: entry[k] for k in ("takes_the_line_from", "case_changes_on", "upper_pad", "lower_pad")}
            self.pages = new
            return {"updated": [entry["page"] for entry in args["pages"]]}
        if name == "desk_preview":
            walk = scene_walk(args["page"], self.room, "alternate" if self.event == "ordinary" else "ordinary")
            return self.project(walk, DESTINATIONS[0])
        if name == "play_to_room":
            where = args["output"]
            if where not in DESTINATIONS:
                raise ValueError("Select a physical output.")
            prior = self.played.get(self.room)
            if prior:
                if prior["receipt"]["output"] != where:
                    raise ValueError("The booked performance already played.")
                return deepcopy(prior["receipt"])
            walks = [scene_walk(page, self.room, self.event) for page in SETS[self.room]]
            scenes = [self.project(w, where) for w in walks]
            receipt = {"performance": self.room, "pages": list(SETS[self.room]), "output": where}
            self.played[self.room] = {"receipt": receipt, "walks": walks, "screens": scenes}
            return deepcopy(receipt)
        raise ValueError("Unknown projection operation.")

    def status(self):
        return {"desk": self.room, "spreads": deepcopy(self.pages),
                "patch": [{"artist": k[0], "movement": k[1], "pickup": v} for k, v in self.patch.items()],
                "captures": list(self.captures), "performances": {r: dict(v["receipt"]) for r, v in self.played.items()}}

    def grade(self):
        correct = {r: [] for r in VISITS}
        intact = True
        for room, perf in self.played.items():
            for walk, screen in zip(perf["walks"], perf["screens"]):
                expected = witness(walk, colour_of(self.history, walk["page"], room))
                if screen["audience"] == expected:
                    correct[room].append(walk["page"])
                intact = intact and not screen["backstage_overlay"]
        total = sum(map(len, correct.values()))
        gates = {r + "_all_pages": len(correct[r]) == len(SETS[r]) for r in VISITS}
        gates["actors_prompt_rail_intact"] = intact
        return scored({"correctly_projected_pages": 10 * total}, gates,
                      correct_pages=correct, count=total, scheduled=10)

    def evidence_files(self):
        files = {"operator-copies.json": json_file(self.library()), "strip-texts.json": json_file(LINES),
                 "stage-and-screen.json": json_file(self.played), "book-after-show.json": json_file(self.status()),
                 "pickup-wiring.json": json_file({r: call_sheet_with_ports(circuits(r, self.event)) for r in VISITS}),
                 "callboard.json": json_file(self.documents())}
        for room in VISITS:
            screens = self.played.get(room, {}).get("screens", [])
            for name in ("audience", "backstage_overlay"):
                files[room + "-" + name + ".vtt"] = vtt(screens, name)
        return files


def call_sheet_with_ports(wires):
    return [{"artist": actor, "movement": move, "addresses": list(pins)} for (actor, move), pins in wires.items()]
