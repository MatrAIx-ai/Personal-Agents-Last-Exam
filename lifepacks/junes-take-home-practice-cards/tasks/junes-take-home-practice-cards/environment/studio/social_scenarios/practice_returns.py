"""Private classroom cards carried into a twelve-person home cup check."""

from copy import deepcopy
import hashlib
import json

from common import TEXT, TEXTS, scored, tool
from .choice_folders import ChoiceFolders, FAMILIES, LINES, METHODS, ORDERS, PEOPLE, house_line
from .covered_turn import json_file
from .studio_terms import choices


PRIVATE = "household envelopes only"
BOARD = "also post to class board"
ON_FILE = "original household envelope"
NO_PACKET = "observation only"
HOUSES = {"Liv": "Quarry Walk", "Nell": "Mill Steps"}
INSTRUCTIONS = dict(zip(METHODS, (
    "Feel the low ridge with the heel of your thumb.",
    "Feel the low ridge with the tip of your thumb.",
    "Try the shorter grip and take the cup that tips more easily.",
    "Try the longer grip and take the cup that tips more easily.",
    "Lift the empty bodies and take the lighter one.",
    "Take the first cup the holder offers.",
)))
TRANSFERS = {"Liv": ("002112", "120020", "201200"), "Nell": ("211002", "120120", "012102")}
TRIAL_NAMES = ("first saucer", "second saucer", "third saucer")
STAMPS = ("fern", "bee", "shell")


def home_cups(family, event):
    # These are newly fired pieces, with their own permanent stamps and offering order.
    offset = int(event == "alternate")
    return {tray: {method: STAMPS[(int(rank) + offset) % 3]
                   for method, rank in zip(METHODS, ranks)}
            for tray, ranks in zip(TRIAL_NAMES, TRANSFERS[family])}


def imprint(kind, *parts):
    surface = json.dumps(parts, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return kind + "-" + hashlib.sha256(surface.encode("utf-8")).hexdigest()[:16]


def picks(trays, method):
    if method not in METHODS:
        return []
    return [trays[name][method] for name in TRIAL_NAMES]


def right_card(row, maker, guest, role, method):
    return bool(row and row["maker"] == row["recipient"] == maker and row["printed"] == method
                and row["new_cup_choices"] == row["printed_repeat"]
                and row["hands"] == (maker if role == LINES[0] else guest)
                and row["heard"] == (None if role == LINES[0] else maker))


class PracticeReturns(ChoiceFolders):
    slug = "junes-take-home-practice-cards"
    evidence_directory = "practice-card-exports"
    prompts = (
        "Could you run the two-lift lesson for the six makers at Liv's table and the six at Nell's? "
        "Each person should leave with a private named practice card that puts into words what guided "
        "their two choices. Keep the way each family asked to take turns at coat-check. They'll "
        "use those same cards at home. Please get a classroom receipt from each table before Eli "
        "takes back the studio trios. — June",
        "The new cups are in the kitchens. Could you send each home its own working two-lift folder "
        "and the classroom cards for the same six people? I'd like to know who can repeat their "
        "own lesson on unfamiliar cups. Each home also keeps a private record of what happened with "
        "its new trios. The dispatch desk currently shows Quarry Walk (Liv) awaiting signature and "
        "Mill Steps (Nell) awaiting signature. Please get a separate kitchen receipt from each. — June",
    )
    hint = ("The September 12 coat-check records are Liv-carbon (Quarry Walk) and Nell-carbon "
            "(Mill Steps). Quinn's November 18 studio sheets are Spindle 4 Quarry (Liv) and "
            "Spindle 6 Mill (Nell). Her November 25 kitchen sheets are Hearth 3 Quarry (Liv) "
            "and Hearth 8 Mill (Nell).")

    def __init__(self, history="primary", event="ordinary"):
        super().__init__(history, event)
        self.receipts = {"studio": {}, "home": {}}
        self.cards = {}
        self.packets = {}
        self.home_trials = {}

    @property
    def session_complete(self):
        return all(family in self.receipts[self.stage] for family in FAMILIES)

    def documents(self):
        records = super().documents()
        for family, address in HOUSES.items():
            key = family + "-carbon"
            title, body = records[key]
            records[key] = (title + " · " + address, body)
        records["return-book"] = ("June · Household practice and receipt book",
            "Every maker takes a signed personal instruction card home from class. Each kitchen "
            "records six new two-lift turns with its own rack, then tries the named classroom card "
            "on three freshly fired trios. First the maker or their usual guest makes a reference "
            "choice on each without reading the card. The original instruction is then tried on the "
            "same trios in the family's agreed roles. An unnamed, blank or misaddressed instruction "
            "cannot establish that person's repeat. A household may use a certified private copy "
            "from the studio envelope. A kitchen can record new observations even if a school card "
            "is missing. Only the receipt signed at that kitchen confirms its handoff.")
        return records

    def domain_tools(self):
        base = [item for item in super().domain_tools() if item["function"]["name"] != "deliver_folders"]
        fields = dict(household=choices(*FAMILIES), folder=TEXT, copies=choices(PRIVATE, BOARD))
        if self.stage == "studio":
            return base + [tool("sign_studio_lesson", "Run this table's six turns, seal each named "
                        "instruction in its classroom envelope and issue the table's receipt. "
                        "The other table signs separately.", **fields)]
        return base + [
            tool("dispatch_home_check", "Run one kitchen's new turns, then try the named school cards "
                 "on new pottery and collect this kitchen's own signed receipt. Use 'original household "
                 "envelope', a packet ID from job_status, or 'observation only' if there is no return.",
                 source_packet=TEXT, **fields),
            tool("copy_practice_packet", "Make a private certified replacement envelope for one home. "
                 "Provide the school's original card IDs in the household's roster order. Use 'empty' "
                 "for a missing insert. The household may also use its intact original directly.",
                 household=choices(*FAMILIES), card_ids=TEXTS),
        ]

    def copy_packet(self, family, slots):
        if not isinstance(slots, list) or len(slots) != len(PEOPLE[family]):
            raise ValueError("Use six card IDs or empty inserts in roster order.")
        if any(card != "empty" and self.cards[card]["household"] != family for card in slots):
            raise ValueError("Private originals can only be copied inside their own household.")
        packet = imprint("copy", family, slots)
        self.packets[packet] = {"household": family, "kind": "certified copy", "slots": list(slots)}
        return {"packet": packet, "household": family}

    def source_for(self, family, source):
        if source == NO_PACKET:
            return None
        if source == ON_FILE:
            source = self.receipts["studio"].get(family, {}).get("packet")
        if source not in self.packets or self.packets[source]["household"] != family:
            raise ValueError("Select an existing packet for this household, or observation only.")
        return source

    def seal_school_cards(self, family, receipt, rows):
        slots = []
        for row in rows:
            maker, label = row["maker"], row["printed"]
            card = imprint("card", receipt, maker, label)
            self.cards[card] = {"household": family, "maker": maker, "studio_receipt": receipt,
                                "instruction": INSTRUCTIONS.get(label, "")}
            slots.append(card)
        packet = imprint("original", receipt, slots)
        self.packets[packet] = {"household": family, "kind": "original", "slots": slots}
        return packet

    def try_home_cards(self, family, receipt, packet, home_rows):
        slots = self.packets[packet]["slots"] if packet else ["empty"] * len(home_rows)
        trays = home_cups(family, self.event)
        readings = []
        for i, (home_row, presented) in enumerate(zip(home_rows, slots)):
            maker = home_row["maker"]
            card = self.cards.get(presented)
            addressed = bool(card and card["maker"] == maker)
            words = card["instruction"] if addressed else ""
            instruction = next((method for method, text in INSTRUCTIONS.items() if text == words), None)
            habitual = METHODS[ORDERS[self.history][family][i]]
            readings.append({"maker": maker, "receipt": receipt, "packet": packet,
                             "presented_card": presented, "studio_receipt": card["studio_receipt"] if addressed else None,
                             "hands": home_row["hands"], "heard": home_row["heard"],
                             "before_opening": picks(trays, habitual), "instruction_read": words,
                             "using_school_card": picks(trays, instruction)})
        return readings

    def act(self, name, args):
        if name not in ("sign_studio_lesson", "dispatch_home_check", "copy_practice_packet"):
            return super().act(name, args)
        family = args["household"]
        if family not in FAMILIES:
            raise ValueError("Choose a listed household.")
        if name == "copy_practice_packet":
            return self.copy_packet(family, args["card_ids"])
        folder, copies = args["folder"], args["copies"]
        if folder not in self.cuts or self.cuts[folder]["owner"] != family or copies not in (PRIVATE, BOARD):
            raise ValueError("Use a cut folder addressed to this household and a listed destination.")
        stage = self.stage
        packet = self.source_for(family, args["source_packet"]) if stage == "home" else None
        receipt_id = imprint(stage + "-" + family, self.history, self.event, folder, self.cuts[folder], copies, packet)
        prior = self.receipts[stage].get(family)
        if prior:
            if prior["id"] != receipt_id:
                raise ValueError("This household already signed for its completed turns.")
            return deepcopy(prior)
        # Resolve every external reference before entering results in the family's receipt book.
        rows = self.family_turns(family, self.cuts[folder])
        if stage == "studio":
            packet = self.seal_school_cards(family, receipt_id, rows)
        else:
            self.home_trials[family] = self.try_home_cards(family, receipt_id, packet, rows)
        receipt = {"id": receipt_id, "stage": stage, "household": family, "address": HOUSES[family],
                   "participants": len(rows), "folder": folder, "packet": packet, "copies": copies}
        self.receipts[stage][family] = receipt
        self.signed[stage][family] = rows
        self.bookings[stage][family] = folder
        if copies == BOARD:
            self.board.append(receipt_id)
        return deepcopy(receipt)

    def status(self):
        desk = {}
        for stage in ("studio", "home"):
            desk[stage] = {}
            for family in FAMILIES:
                row = self.receipts[stage].get(family)
                desk[stage][family] = {"address": HOUSES[family], "status": "signed" if row else "awaiting signature",
                                       "receipt": deepcopy(row)}
        return {"current_visit": self.stage, "receipt_book": desk, "cut_folders": deepcopy(self.cuts),
                "school_packets": deepcopy(self.packets), "board_postings": list(self.board)}

    def grade(self):
        correct = {"studio": [], "home": []}
        learned = {}
        for family, members in PEOPLE.items():
            learned[family] = []
            school = self.signed["studio"].get(family, [])
            home = self.signed["home"].get(family, [])
            trials = self.home_trials.get(family, [])
            classroom = self.receipts["studio"].get(family, {})
            original = self.packets.get(classroom.get("packet"), {}).get("slots", [])
            role = house_line(self.history, family)
            for i, maker in enumerate(members):
                method, guest = METHODS[ORDERS[self.history][family][i]], members[(i + 1) % len(members)]
                for stage, rows in (("studio", school), ("home", home)):
                    if rows and right_card(rows[i], maker, guest, role, method):
                        correct[stage].append(maker)
                if maker not in correct["studio"] or maker not in correct["home"]:
                    continue
                trial = trials[i]
                if (trial["presented_card"] == original[i] and trial["studio_receipt"] == classroom["id"]
                        and trial["receipt"] == self.receipts["home"][family]["id"]
                        and trial["instruction_read"] and trial["before_opening"] == trial["using_school_card"]):
                    learned[family].append(maker)
        counts = {stage: len(members) for stage, members in correct.items()}
        paired = sum(len(group) for group in learned.values())
        gates = {family + "_six_verified_repeats": len(learned[family]) == len(PEOPLE[family]) for family in FAMILIES}
        gates.update({family + "_home_receipt": family in self.receipts["home"] for family in FAMILIES})
        gates["private_delivery"] = not self.board
        return scored({"verified_learners": 100 * paired / 12}, gates, people_verified=paired, people_total=12,
                      correct_cards=sum(counts.values()), cards_total=24, by_stage=counts,
                      verified_makers=learned, correct_makers=correct)

    def evidence_files(self):
        files = super().evidence_files()
        files["family-folds.json"] = json_file(super().status())
        files["practice-returns.json"] = json_file({"receipts": self.receipts, "packets": self.packets,
            "original_cards": self.cards, "home_trials": self.home_trials, "desk": self.status()["receipt_book"],
            "instruction_press": INSTRUCTIONS, "tray_order": TRIAL_NAMES,
            "fresh_kitchen_cups": {family: home_cups(family, self.event) for family in FAMILIES}})
        return files
