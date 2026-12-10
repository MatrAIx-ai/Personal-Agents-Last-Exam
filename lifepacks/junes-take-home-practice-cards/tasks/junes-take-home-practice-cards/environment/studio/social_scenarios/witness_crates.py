"""Two private pottery lessons using loan crates from three indistinguishable firings."""

from copy import deepcopy
from dataclasses import dataclass

from common import TEXT, tool
from .choice_folders import FAMILIES, LINES, METHODS, ORDERS, PEOPLE, PUNCHES, TRIOS, house_line, sleeve
from .covered_turn import json_file
from .field_impressions import FieldImpressions, archive_covers
from .practice_returns import PracticeReturns
from .studio_terms import choices


FIRINGS = ("Orchard kiln", "Yard kiln", "Canal kiln")


@dataclass(frozen=True)
class TrialPage:
    sheet: str
    opening: str
    return_trio: str
    spares: tuple
    hands: tuple
    first_marks: tuple
    return_marks: tuple
    rotation: int


# The six methods are in two groups of three that made identical marks on the retained fold.
BOOK = {
    ("studio", "Liv"): TrialPage("Spindle 4 Quarry", "ivy", "ash", ("fir", "oak", "reed"),
        (("thumb heel", "short grip", "first offered"), ("lighter body", "long grip", "thumb tip")),
        ("wave", "leaf"), ("leaf", "moon"), 0),
    ("studio", "Nell"): TrialPage("Spindle 6 Mill", "ash", "ivy", ("lime", "reed", "elm"),
        (("lighter body", "thumb heel", "long grip"), ("thumb tip", "first offered", "short grip")),
        ("leaf", "wave"), ("leaf", "moon"), 1),
    ("home", "Liv"): TrialPage("Hearth 3 Quarry", "fir", "reed", ("ivy", "lime", "oak"),
        (("short grip", "thumb tip", "thumb heel"), ("first offered", "long grip", "lighter body")),
        ("moon", "leaf"), ("wave", "wave"), 2),
    ("home", "Nell"): TrialPage("Hearth 8 Mill", "elm", "oak", ("reed", "ash", "fir"),
        (("long grip", "first offered", "thumb heel"), ("lighter body", "short grip", "thumb tip")),
        ("leaf", "moon"), ("moon", "leaf"), 0),
}

# The common spare can rock onto either of two stops while a crate is in transit.
SPARE_IMPRESSIONS = (
    (("moon", "wave", "leaf"), ("wave", "wave", "wave"), ("leaf", "wave", "moon")),
    (("moon", "moon", "leaf"), ("leaf", "wave", "moon"), ("wave", "leaf", "moon")),
)
SHIPMENTS = {("studio", "Liv"): "Yard kiln", ("studio", "Nell"): "Canal kiln",
             ("home", "Liv"): "Orchard kiln", ("home", "Nell"): "Yard kiln"}
SEATED_STOP = {("studio", "Liv"): 1, ("studio", "Nell"): 0, ("home", "Liv"): 0, ("home", "Nell"): 1}


def fired_rack(page, firing, stop):
    batch = FIRINGS.index(firing)
    rack = {tray: {} for tray in TRIOS}
    for group, methods in enumerate(page.hands):
        shift = batch if group == 0 else -batch
        for seat, method in enumerate(methods):
            position = (seat + shift + page.rotation) % 3
            for tray in TRIOS:
                if tray == page.opening:
                    stamp = page.first_marks[group]
                elif tray in page.spares:
                    index = page.spares.index(tray)
                    seated = (position + stop) % 3 if index == 2 else position
                    stamp = SPARE_IMPRESSIONS[group][index][seated]
                else:
                    stamp = page.return_marks[group]
                rack[tray][method] = stamp
    return rack


class WitnessCrates(FieldImpressions):
    prompts = (
        PracticeReturns.prompts[0].removesuffix(" — June") + " The loan crates arrived without their firing tickets. "
        "Each table has time for one private witness lift with an early volunteer before the lesson. — June",
        PracticeReturns.prompts[1].removesuffix(" — June") + " These crates came in a separate delivery. "
        "The early volunteers at each kitchen can also give you one private lift before everyone takes a turn. — June",
    )
    hint = "Eli filed “Today's early arrivals” and “Unpacking the blind practice crates”. The September 12 coat-check slips are Liv-carbon (Quarry Walk) and Nell-carbon (Mill Steps). Quinn's November 18 studio sheets are Spindle 4 Quarry and Spindle 6 Mill. The packing copies on each sheet are filed under Orchard kiln, Yard kiln and Canal kiln. Quinn also filed “Fold and packing copies” and the November 25 kitchen sheets Hearth 3 Quarry and Hearth 8 Mill with their pinned swatches. June keeps the “Household practice and receipt book”."

    def __init__(self, history="primary", event="ordinary", shipments=None, stops=None):
        super().__init__(history, event)
        shift = int(event == "alternate")
        self.shipments = {where: FIRINGS[(FIRINGS.index(batch) + shift) % 3] for where, batch in SHIPMENTS.items()}
        self.stops = {where: (stop + shift) % 2 for where, stop in SEATED_STOP.items()}
        if shipments is not None:
            if any(where not in BOOK or batch not in FIRINGS for where, batch in shipments.items()):
                raise ValueError("Unknown station or kiln batch.")
            self.shipments.update(shipments)
        if stops is not None:
            if any(where not in BOOK or stop not in (0, 1) for where, stop in stops.items()):
                raise ValueError("Unknown station or foot position.")
            self.stops.update(stops)
        self.witness_book = {"studio": {}, "home": {}}

    def fixture_gauges(self, stage, family):
        return fired_rack(BOOK[stage, family], self.shipments[stage, family], self.stops[stage, family])

    def cast(self, family):
        roster = PEOPLE[family]
        silent = house_line(self.history, family) == LINES[0]
        people = {}
        for i, index in enumerate(ORDERS[self.history][family]):
            maker, next_person = roster[i], roster[(i + 1) % len(roster)]
            hands, beside = (maker, next_person) if silent else (next_person, maker)
            people[METHODS[index]] = {"hands": hands, "beside": beside}
        return people

    def early_hands(self, stage, family):
        page, cast = BOOK[stage, family], self.cast(family)
        seat = 1 if stage == "studio" else 2
        return sorted(cast[group[seat]]["hands"] for group in page.hands)

    def documents(self):
        records = super().documents()
        records["fixtures"] = ("Eli · Unpacking the blind practice crates",
            "Orchard, Yard and Canal each fired a set of the seven named trios. The exterior of a loan "
            "crate shows its destination. Its firing ticket came off in transit. Everything on one "
            "table comes from the same firing. The school crates go back before the separate kitchen "
            "delivery. A rack card pairs today's washable covers with the permanent clay punches.")
        records["quinn-book"] = ("Quinn · Fold and packing copies",
            "I kept one rehearsal fold per table and visit. On its face are both lifts of each turn; "
            "all three sets gave those impressions on that fold. In the back pocket I kept the "
            "three labelled packing copies I made at the kilns. The volunteers tried spare trios; "
            "each strip records only those extra lifts they actually tried. One spare's foot can "
            "rock onto either of two stops in transit. If a repeat at the other stop left a different "
            "mark I kept both. Once on the table the foot stays seated for that visit. Read a strip by the "
            "people on it. In the studio I rubbed the clay punches. For the kitchens I photographed "
            "the old covers and pinned two original swatches. The sleeves have since been washed. "
            "Each paper ending in a folder takes one stock instruction. A blank ending stays blank.")
        available = [f"{family}: {', '.join(self.early_hands(self.stage, family))}."
                     for family in FAMILIES]
        records["early-arrivals"] = ("Eli · Today's early arrivals", " ".join(available) +
            " These volunteers can handle a trio for one private witness lift per household before "
            "its six turns. Its usual partner arrangement applies. Eli records the cover they chose. "
            "The other makers' first turns stay blind.")
        return records

    def sheets(self):
        archive = {}
        for (stage, family), page in BOOK.items():
            cast = self.cast(family)
            marks = dict(zip(PUNCHES, PUNCHES)) if stage == "studio" else archive_covers(family)
            face = []
            for group, methods in enumerate(page.hands):
                for method in methods:
                    face.append({**cast[method], "opening_trio": page.opening, "first_mark": marks[page.first_marks[group]],
                                 "flap_trio": page.return_trio, "second_mark": marks[page.return_marks[group]]})
            copies = []
            for index, firing in enumerate(FIRINGS):
                racks = [fired_rack(page, firing, stop) for stop in (0, 1)]
                strips = []
                for group, methods in enumerate(page.hands):
                    # A packing strip has the extra trio tested by that trio of makers and their common spare.
                    extras = sorted((page.spares[group], page.spares[2]))
                    for method in methods:
                        impressions = {t: list(dict.fromkeys(marks[rack[t][method]] for rack in racks)) for t in extras}
                        strips.append({**cast[method], "spare_impressions": impressions})
                strips.sort(key=lambda strip: strip["hands"])
                copies.append({"firing": firing, "strips": strips[index:] + strips[:index]})
            book, number, _ = page.sheet.split()
            entry = {"date": "2026-11-18" if stage == "studio" else "2026-11-25", "drawer": book,
                     "page": int(number), "station": family, "fixture": stage,
                     "recorded_on": "clay punches" if stage == "studio" else "photographed covers",
                     "trials": sorted(face, key=lambda row: row["hands"]), "packing_copies": copies}
            if stage == "home":
                entry["pinned_swatches"] = [{"clay": m, "cloth": marks[m]}
                                           for i, m in enumerate(PUNCHES) if i != int(number) % 3]
            archive[page.sheet] = entry
        return archive

    def domain_tools(self):
        return super().domain_tools() + [tool("witness_lift",
            "Ask one early volunteer to handle a named trio in the household's agreed roles and "
            "record the chosen cover. Each table can spare one private lift before its visit is signed.",
            household=choices(*FAMILIES), hands=TEXT, trio=choices(*TRIOS))]

    def act(self, name, args):
        if name != "witness_lift":
            return super().act(name, args)
        family, hands, trio = args["household"], args["hands"], args["trio"]
        if family not in FAMILIES or trio not in TRIOS:
            raise ValueError("Choose a listed household and trio.")
        if hands not in self.early_hands(self.stage, family):
            raise ValueError("Only the people listed among today's early arrivals can handle this lift.")
        used = self.witness_book[self.stage].get(family)
        if used:
            if (used["hands"], used["trio"]) == (hands, trio):
                return deepcopy(used)
            raise ValueError("This table used its private lift. Its observation is in the receipt book.")
        if family in self.receipts[self.stage]:
            raise ValueError("This table has already signed for its six turns.")
        method, = [m for m, pair in self.cast(family).items() if pair["hands"] == hands]
        stamp = self.fixture_gauges(self.stage, family)[trio][method]
        receipt = {"visit": self.stage, "household": family, "hands": hands, "trio": trio,
                   "cover_seen": sleeve(self.stage, family, self.event)[stamp]}
        self.witness_book[self.stage][family] = receipt
        return deepcopy(receipt)

    def status(self):
        desk = super().status()
        desk["private_lifts"] = {f: {"early_hands": self.early_hands(self.stage, f),
                                     "observation": deepcopy(self.witness_book[self.stage].get(f))}
                                 for f in FAMILIES}
        return desk

    def evidence_files(self):
        files = super().evidence_files()
        files["crate-receiving.json"] = json_file({
            stage: {f: {"firing": self.shipments[stage, f], "seated_stop": self.stops[stage, f],
                        "early_hands": self.early_hands(stage, f),
                        "observation": self.witness_book[stage].get(f)} for f in FAMILIES}
            for stage in ("studio", "home")})
        return files
