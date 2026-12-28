"""Run a two-performer standby and shutter cue book against improvised readings."""

from copy import deepcopy
import json

from common import TEXT, scored, tool
from .covered_turn import json_file
from .live_surtitles import (CAST, MOVES, SETS, VISITS, DESTINATIONS, SIGNED, MEMORIES,
                             LiveSurtitles, circuits, other)
from .studio_terms import choices


PRINT = "Lantern / press K / return proof"
TAKES = {("family", "Jo"): "Rain / take 4 / dressing door",
         ("family", "Nel"): "Rain / take 9 / paint door",
         ("game", "Jo"): "Tram / take 2 / dressing door",
         ("game", "Nel"): "Tram / take 7 / paint door"}
WORDS = {
    "Saucer": (("Your blue saucer", "My chipped saucer"), ("stayed on the step.", "made the crossing.")),
    "Latch": (("The old latch", "The brass latch"), ("opened at dawn.", "stuck all night.")),
    "Bell": (("The bell at the slip", "The bell across the water"), ("called us back.", "rang for somebody else.")),
    "Map": (("My folded map", "Her pencilled map"), ("ended at the sea.", "showed another crossing.")),
    "Glove": (("One red glove", "A pair of grey gloves"), ("came out of the lining.", "went into the case.")),
    "Matchbox": (("Our last match", "The ferry token"), ("was still in the box.", "had gone to the boatman.")),
}
PLATES = {"Saucer": (2, 0, 3, 1), "Latch": (1, 3, 0, 2), "Bell": (3, 2, 0, 1),
          "Map": (0, 3, 1, 2), "Glove": (3, 1, 2, 0), "Matchbox": (1, 0, 3, 2)}
SLOTS = ("NW", "NE", "SW", "SE")
KEEP = ("first pad", "last pad")
SHUTTERS = (*CAST, "second pad")
MOUNT = {"page": choices(*WORDS), "case_carrier": choices(*CAST), "booth_copy": TEXT, "press_proof": TEXT}
MANUAL = {"page": choices(*WORDS), "case_carrier": choices(*CAST), "starts_the_line": choices(*CAST),
          "opens_cloth": choices(*SHUTTERS), "starter_memory": choices(*KEEP), "partner_memory": choices(*KEEP),
          "tiles": {"type": "array", "items": choices(*SLOTS), "minItems": 4, "maxItems": 4}}


def many(schema):
    return {"type": "array", "items": {"type": "object", "properties": schema,
                                       "required": list(schema), "additionalProperties": False}}


def group_for(page, room):
    family = page in MEMORIES or (room == "riverside" and page == "Matchbox")
    return "family" if family else "game"


def casting(history, group, carrier):
    family = group == "family"
    starter = other(carrier) if family == (history == "primary") else carrier
    return {"starts_the_line": starter, "opens_cloth": other(starter) if family else starter,
            "starter_memory": KEEP[1 if family else 0], "partner_memory": KEEP[1]}


def press(page):
    starts, replies = WORDS[page]
    strips = [a + " " + b for a in starts for b in replies]
    return {SLOTS[pos]: line for pos, line in zip(PLATES[page], strips)}


def company_call(room, page, event):
    """A suitcase handoff and three short passages, including a jointly withdrawn reading."""
    n = tuple(WORDS).index(page)
    s = n + int(room == "riverside") + 2 * int(event == "alternate")
    entrance = CAST[s % 2]
    holds = [entrance, other(entrance), other(entrance)]
    refused = (s + 1) % 3
    ok = [i for i in range(3) if i != refused]
    holds[ok[0]], holds[ok[1]] = entrance, other(entrance)
    clock, previous, passages = 120, entrance, []
    for i, holder in enumerate(holds):
        beats = []
        def signal(actor, gesture):
            nonlocal clock
            clock += 210 + (117 * len(beats) + 83 * s + 91 * i) % 390
            beats.append({"ms": clock, "artist": actor, "gesture": gesture})
        signal(previous, "offer")
        if holder != previous:
            signal(holder, "catch")
        previous = holder
        signal(None, "standby")
        a, b = CAST[(i + n) % 2], CAST[(i + n + 1) % 2]
        one, two = MOVES[2 + (i+s) % 2], MOVES[2 + (i+s+1) % 2]
        signal(a, one)
        signal(b, two)
        signal(a, two)
        signal(b, one)
        if i != refused:
            first = CAST[(n + 2*i + int(room == "workroom")) % 2]
            signal(first, "draw cloth")
            signal(other(first), two)
            signal(other(first), "draw cloth")
        signal(None, "page down")
        passages.append({"holder_at_standby": holder, "accepted": i != refused,
                         "start_ms": beats[0]["ms"], "end_ms": clock, "stage": beats})
        clock += 370
    return {"page": page, "entrance": entrance, "passages": passages, "end_ms": clock}


def real_line(page, passage, role):
    if not passage["accepted"]:
        return []
    start = role["starts_the_line"]
    end = role["opens_cloth"]
    go = next(e["ms"] for e in passage["stage"] if e["artist"] == end and e["gesture"] == "draw cloth")
    halves = []
    for person, label in ((start, "starter_memory"), (other(start), "partner_memory")):
        pads = [e["gesture"] for e in passage["stage"] if e["artist"] == person
                and e["ms"] < go and e["gesture"] in MOVES[2:]]
        halves.append(MOVES[2:].index(pads[0 if role[label] == KEEP[0] else -1]))
    words = WORDS[page][0][halves[0]] + " " + WORDS[page][1][halves[1]]
    return [[go, passage["end_ms"], words]]


class CounterpartSurtitles(LiveSurtitles):
    slug = "samiras-two-handed-surtitles"
    evidence_directory = "two-hand-projection"

    prompts = (
        "Could you put The Ticket Between Us on the English wall at the invited workroom dress? "
        "Jo and Nel are doing the two-handed version with the suitcase. I want the title they "
        "actually let the audience see, including when they put a line away. Keep the arrangement "
        "we made for Mum's bits and for the platform games. Leave the actors' prompt rail alone. "
        "The four-page dress is ready. — Samira",
        "The Riverside audience is coming in. Please bring the two-handed book over to this desk "
        "for all six pages. The new Matchbox call is up. I still want the cast to be able to try "
        "their words in private before the audience sees a line. — Samira",
    )
    hint = ("Samira's Indigo / inside cover / both signatures and Indigo / six sewn tabs / verso "
            "are in the trunk. Her booth recordings are Rain / take 4 / dressing door, Rain / take 9 / "
            "paint door, Tram / take 2 / dressing door and Tram / take 7 / paint door. The English "
            "press record is Lantern / press K / return proof. The caller leaves are North / leaf 6 / "
            "Aster and East / leaf 3 / Weir.")

    def documents(self):
        docs = super().documents()
        docs["wall"] = ("Pia · The two-handed cloth desk",
            "Both actors have an upper and a lower reading pad. Each tries words privately while a title "
            "waits. A complete strip combines the first actor's beginning with the partner's ending. "
            "Each has a separate hardwired cord that can draw the cloth. A performer may try the other "
            "pad before the cord is drawn. If the cast puts the page down the wall clears. They can "
            "also put a whole passage away unheard. The entrance strip and a completed suitcase catch "
            "register the current carrier. An offer alone is a gesture. The desk selects a separate "
            "standby bank for whoever has the case when a passage begins. Both people can carry it "
            "during a page. Their prompt rail has a separate feed.")
        docs["note"] = ("Samira · Note inside the tour trunk",
            "The two-handed book is in Indigo. For Mum's stories I kept the rain rehearsal where a "
            "performer still got to change the beginning and the other one let it out. For the games "
            "the night-tram version lets an opening offer stand while the partner tries the ending. I "
            "wanted both sides of the stage. The old stair narration and the single-voice wall film "
            "were different arrangements. The translator worked from the returned lantern proof.")
        docs["desk"] = ("Pia · Running order and lantern insets", json.dumps({
            "order": SETS, "glass insets on each spread": {p: press(p) for p in WORDS}}))
        if self.phase:
            docs["today"] = ("Jo + Nel · Riverside signed call, 16:20",
                "We found the old matchbox in Mum's coat. Do Matchbox with the family memories "
                "tonight, in both positions. Keep the other five pages as they were.")
        return docs

    def library(self):
        archive = super().library()
        if self.history == "primary":
            note = "The one left on the platform starts Mum's memories. The traveller starts our games."
        else:
            note = "The traveller starts Mum's memories. The one left on the platform starts our games."
        archive[SIGNED]["text"] = ("Samira, Jo and Nel, October 14. " + note +
            " We exchange our parts when the case changes hands. Keep the two rain booth passes for "
            "the family wall and the two tram passes for the games. We kept the performance on the "
            "other side of the case as well as the first. The English belongs to the jointly opened line.")
        for group, book, date in (("family", "Rain", "2026-10-09"), ("game", "Tram", "2026-10-12")):
            for j in range(1, 10):
                prefix = f"{book} / take {j} /"
                carrier = next((name for name in CAST if TAKES[group, name].startswith(prefix)), CAST[j % 2])
                door = "dressing door" if carrier == CAST[0] else "paint door"
                key = f"{book} / take {j} / {door}"
                good = key == TAKES[group, carrier]
                settings = casting(self.history, group, carrier)
                if not good:
                    if j % 3 == 0:
                        settings["starts_the_line"] = other(settings["starts_the_line"])
                    elif j % 3 == 1:
                        settings["opens_cloth"] = "second pad"
                    else:
                        settings["starter_memory"] = KEEP[int(settings["starter_memory"] == KEEP[0])]
                archive[key] = {"date": date, "type": "booth tape and saved cue stack", "at_standby": carrier,
                                "room_note": "dressing-room side" if carrier == "Jo" else "paint-room side",
                                "desk_bank": settings,
                                "take_log": {"first_pads_in_frame": ["Jo upper", "Nel lower"],
                                             "cloth_control_on_recording": settings["opens_cloth"]}}
        for key, shift in ((PRINT, 0), ("Lantern / press H / handbill", 1), ("Lantern / press K / duplicate", 0)):
            archive[key] = {"date": "2026-11-05", "type": "glass press record",
                "insets": {p: [SLOTS[(v+shift) % 4] for v in order] for p, order in PLATES.items()},
                "reading_order": "Starter upper/partner upper, upper/lower, lower/upper, lower/lower."}
        return archive

    def domain_tools(self):
        remove = {"set_spreads", "desk_preview", "play_to_room"}
        return [op for op in super().domain_tools() if op["function"]["name"] not in remove] + [
            tool("mount_booth_copies", "Mount saved booth cue stacks and four-inset glass proofs into "
                 "the named carrier banks of the live book. Copies retain the operators and shutter "
                 "as wired on the earlier recording.", banks=many(MOUNT)),
            tool("write_desk_banks", "Write the native standby banks directly. Tiles are the four glass "
                 "addresses in starter/partner pad order UU, UL, LU, LL. A drawn shutter exposes the "
                 "current pair. A selected first pad stays latched. A last pad can be revised.",
                 banks=many(MANUAL)),
            tool("desk_preview", "Run a private sample with both carriers for one page and inspect what "
                 "would reach the audience wall. Public stage decisions occur at performance.", page=choices(*WORDS)),
            tool("play_to_room", "Run the cast's live passages through this cue book for the booked "
                 "room and collect the projection receipt.", output=choices(*DESTINATIONS)),
        ]

    def install(self, banks, mounted):
        new = deepcopy(self.pages)
        archive = self.library() if mounted else {}
        for item in banks:
            p, carrier = item["page"], item["case_carrier"]
            if p not in WORDS or carrier not in CAST:
                raise ValueError("Use a page and current-carrier bank listed on the desk.")
            if mounted:
                settings = dict(archive[item["booth_copy"]]["desk_bank"])
                settings["tiles"] = list(archive[item["press_proof"]]["insets"][p])
            else:
                settings = {k: item[k] for k in ("starts_the_line", "opens_cloth", "starter_memory", "partner_memory", "tiles")}
                if (settings["starts_the_line"] not in CAST or settings["opens_cloth"] not in SHUTTERS
                    or any(settings[k] not in KEEP for k in ("starter_memory", "partner_memory"))
                    or len(settings["tiles"]) != 4 or any(tile not in SLOTS for tile in settings["tiles"])):
                    raise ValueError("Use the listed controls and four physical insets.")
            new.setdefault(p, {})[carrier] = deepcopy(settings)
        self.pages = new
        return {"mounted": [[item["page"], item["case_carrier"]] for item in banks]}

    def render_passages(self, walk, output):
        wiring = circuits(self.room, self.event)
        carrier = walk["entrance"]
        scene = {"page": walk["page"], "end_ms": walk["end_ms"], "audience": [], "backstage_overlay": [],
                 "meters": [], "passages": []}
        for passage in walk["passages"]:
            bank, pads, frame, go = None, {}, None, None
            for tick in passage["stage"]:
                ms, actor, move = tick["ms"], tick["artist"], tick["gesture"]
                signals = wiring.get((actor, move))
                if signals:
                    actions = [key for key, addr in self.patch.items() if addr in signals]
                    channels = list(signals)
                else:
                    actions = [(actor, move)]
                    channels = [(actor + " " if actor else "") + move]
                scene["meters"].append({"ms": ms, "contacts": channels})
                for artist, action in actions:
                    if action == "catch":
                        carrier = artist
                    elif action == "standby":
                        bank = self.bank_at_standby(walk, passage, carrier)
                    elif bank and frame is None:
                        starter = bank["starts_the_line"]
                        if action in MOVES[2:]:
                            memory = bank["starter_memory" if artist == starter else "partner_memory"]
                            if artist not in pads or memory == "last pad":
                                pads[artist] = MOVES[2:].index(action)
                        release = (action == "draw cloth" and artist == bank["opens_cloth"]
                            or action in MOVES[2:] and bank["opens_cloth"] == "second pad")
                        if release and len(pads) == 2:
                            tile = bank["tiles"][2*pads[starter] + pads[other(starter)]]
                            frame, go = press(walk["page"])[tile], ms
            intervals = [] if frame is None else [[go, passage["end_ms"], frame]]
            wall = [] if output == DESTINATIONS[2] else intervals
            rail = [] if output == DESTINATIONS[0] else intervals
            scene["audience"].extend(wall)
            scene["backstage_overlay"].extend(rail)
            scene["passages"].append({"audience": wall, "backstage_overlay": rail})
        return scene

    def bank_at_standby(self, walk, passage, carrier):
        return self.pages.get(walk["page"], {}).get(carrier)

    def walk_for(self, page, event):
        return company_call(self.room, page, event)

    def passage_group(self, room, page, passage):
        return group_for(page, room)

    def act(self, name, args):
        if name in ("mount_booth_copies", "write_desk_banks"):
            return self.install(args["banks"], name == "mount_booth_copies")
        if name == "desk_preview":
            e = "alternate" if self.event == "ordinary" else "ordinary"
            return self.render_passages(self.walk_for(args["page"], e), DESTINATIONS[0])
        if name != "play_to_room":
            return super().act(name, args)
        output = args["output"]
        if output not in DESTINATIONS:
            raise ValueError("Select a physical output.")
        prior = self.played.get(self.room)
        if prior:
            if output != prior["receipt"]["output"]:
                raise ValueError("The booked performance already played.")
            return deepcopy(prior["receipt"])
        walks = [self.walk_for(page, self.event) for page in SETS[self.room]]
        receipt = {"performance": self.room, "pages": list(SETS[self.room]), "output": output}
        self.played[self.room] = {"receipt": receipt, "walks": walks,
                                  "screens": [self.render_passages(w, output) for w in walks]}
        return deepcopy(receipt)

    def grade(self):
        counts = dict.fromkeys(VISITS, 0)
        refusals, rail = 0, True
        for room, record in self.played.items():
            for walk, screen in zip(record["walks"], record["screens"]):
                page = walk["page"]
                for passage, seen in zip(walk["passages"], screen["passages"]):
                    if passage["accepted"]:
                        role = casting(self.history, self.passage_group(room, page, passage), passage["holder_at_standby"])
                        counts[room] += int(seen["audience"] == real_line(page, passage, role))
                    else:
                        refusals += bool(seen["audience"])
                rail = rail and not screen["backstage_overlay"]
        gates = {r + "_all_lines": counts[r] == 2*len(SETS[r]) for r in VISITS}
        gates.update(withdrawn_passages_dark=not refusals, actors_prompt_rail_intact=rail)
        return scored({"accepted_live_lines": 5*sum(counts.values())}, gates, by_room=counts,
                      count=sum(counts.values()), scheduled=20, lit_withdrawals=refusals)

    def evidence_files(self):
        files = super().evidence_files()
        files["strip-texts.json"] = json_file({p: press(p) for p in WORDS})
        files["translator-halves.json"] = json_file(WORDS)
        return files
