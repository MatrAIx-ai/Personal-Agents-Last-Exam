"""Print end labels from private rehearsal notes and observed two-lift impressions."""

from copy import deepcopy

from common import TEXT, tool
from .choice_folders import COLOURS, FAMILIES, LINES, METHODS, ORDERS, PEOPLE, PUNCHES, TRIOS, house_line, sleeve
from .covered_turn import json_file
from .practice_returns import PracticeReturns
from .studio_terms import choices


CUE_WORDS = dict(zip(METHODS, (
    "the hollow right where my thumb joins my palm",
    "the hollow I feel nearest my thumbnail",
    "which one tips with my fingers tucked close in",
    "which one tips when I reach farther along the handle",
    "which empty cup asks the least effort to lift",
    "the cup that comes into reach first",
)))
PAPER = ("permanent punches", "current covers")
MARK = choices(*PUNCHES, *COLOURS)
LABELS = {"type": "array", "maxItems": 9, "items": {"type": "object", "properties": {
    "first": MARK, "second": MARK, "instruction": choices(*METHODS)},
    "required": ["first", "second", "instruction"], "additionalProperties": False}}


def archive_covers(family):
    """The removable covers photographed at the rehearsal, before the next wash."""
    fresh = sleeve("home", family, "ordinary")
    shift = 1 if family == "Liv" else 2
    return {mark: COLOURS[(COLOURS.index(colour) + shift) % len(COLOURS)] for mark, colour in fresh.items()}


def kept_notes(family):
    solo = "primary" if house_line("primary", family) == LINES[0] else "alternate"
    partner = "alternate" if solo == "primary" else "primary"
    return [(name, CUE_WORDS[METHODS[own]], CUE_WORDS[METHODS[taught]])
            for name, own, taught in zip(PEOPLE[family], ORDERS[solo][family], ORDERS[partner][family])]


class FieldImpressions(PracticeReturns):
    def __init__(self, history="primary", event="ordinary"):
        super().__init__(history, event)
        self.press_orders = {}

    def documents(self):
        records = super().documents()
        records["fixtures"] = ("Eli · Racks, rubbings and the small label press",
            "A cup carries a permanent moon, wave or leaf punch. The removable covers are blue, linen "
            "and red, one per punch. The rack card shows the covers fitted today. Quinn kept the studio "
            "trials as punch rubbings. In the kitchens she photographed the covers before the wash and "
            "pinned two original swatches to each sheet. All three covers show in the photographs. "
            "Each row follows one lift onto its flap. The caretaker recorded the person holding the cup "
            "and the person beside them. The press takes one stock instruction at each two-mark ending. "
            "Any unlettered ending stays blank. A dry fold shows exactly what the operator put on paper.")
        for family in FAMILIES:
            key = family + "-carbon"
            title, front = records[key]
            notes = [f'{name} — In my own hands: “{own}.” What I teach a guest: “{taught}.”'
                     for name, own, taught in kept_notes(family)]
            records[key] = (title, front + "\nKept on the reverse by the six participants:\n" + "\n".join(notes))
        return records

    def sheets(self):
        observed = {}
        for sheet_id, source in super().sheets().items():
            family, stage = source["station"], source["fixture"]
            roster = PEOPLE[family]
            order = ORDERS[self.history][family]
            silent = house_line(self.history, family) == LINES[0]
            marks = dict(zip(PUNCHES, PUNCHES)) if stage == "studio" else archive_covers(family)
            trials = []
            for row in source["trials"]:
                i = order.index(METHODS.index(row["calibrated_hand"]))
                maker, neighbour = roster[i], roster[(i + 1) % len(roster)]
                hands, beside = (maker, neighbour) if silent else (neighbour, maker)
                trials.append({"hands": hands, "beside": beside, "opening_trio": row["opening_trio"],
                               "first_mark": marks[row["first_punch"]], "flap_trio": row["flap_trio"],
                               "second_mark": marks[row["second_punch"]]})
            sheet = {k: v for k, v in source.items() if k != "trials"}
            sheet["recorded_on"] = "clay punches" if stage == "studio" else "photographed covers"
            if stage == "home":
                missing = source["page"] % 3
                sheet["pinned_swatches"] = [{"clay": m, "cloth": marks[m]}
                                            for i, m in enumerate(PUNCHES) if i != missing]
            sheet["trials"] = sorted(trials, key=lambda trial: trial["hands"])
            observed[sheet_id] = sheet
        return observed

    def domain_tools(self):
        replace = {"rack_calibration", "make_folder", "inspect_fold", "open_impressions"}
        tools = [spec for spec in super().domain_tools() if spec["function"]["name"] not in replace]
        return tools + [
            tool("rack_card", "Read the station's present cover-to-punch fittings.",
                 family=choices(*FAMILIES), fixture=choices("studio", "home")),
            tool("open_impressions", "Read selected dated trial sheets, including the two actual lifts "
                 "and the participants who made each record.", ids={"type": "array", "items": TEXT}),
            tool("make_folder", "Cut a folder and set its printed end labels. In permanent punches the "
                 "three flap fields follow moon/wave/leaf. In current covers they follow blue/linen/red. "
                 "Use that same alphabet in the label rows. Omitted endings remain blank.",
                 owner=choices(*FAMILIES), exercise=choices(*LINES), indexed_by=choices(*PAPER),
                 opening=choices(*TRIOS), flap_one=choices(*TRIOS), flap_two=choices(*TRIOS),
                 flap_three=choices(*TRIOS), end_labels=LABELS),
            tool("inspect_fold", "Inspect the cut flaps and the wording printed on this paper.",
                 folder=TEXT),
        ]

    def cut(self, args):
        family, basis, exercise = args["owner"], args["indexed_by"], args["exercise"]
        flaps = [args[k] for k in ("flap_one", "flap_two", "flap_three")]
        if family not in FAMILIES or exercise not in LINES or basis not in PAPER:
            raise ValueError("Select a household, exercise and index on the press.")
        if any(tray not in TRIOS for tray in [args["opening"], *flaps]):
            raise ValueError("Select an available trio.")
        if basis == PAPER[0]:
            punches = dict(zip(PUNCHES, PUNCHES))
            order = PUNCHES
        else:
            punches = {cloth: mark for mark, cloth in sleeve(self.stage, family, self.event).items()}
            order = COLOURS
        labels = args["end_labels"]
        if not isinstance(labels, list) or len(labels) > 9:
            raise ValueError("A two-lift sheet has at most nine endings.")
        stencil = {}
        for row in labels:
            if not isinstance(row, dict) or row.get("instruction") not in METHODS:
                raise ValueError("Select one stock instruction for each labelled ending.")
            if row.get("first") not in punches or row.get("second") not in punches:
                raise ValueError("Use the folder's chosen marks in both positions.")
            path = punches[row["first"]] + "-" + punches[row["second"]]
            if path in stencil and row["instruction"] != stencil[path]:
                raise ValueError("Only one instruction fits under the same pair of marks.")
            stencil[path] = row["instruction"]
        folder = "folder-" + str(len(self.cuts) + 1)
        self.cuts[folder] = {"owner": family, "exercise": exercise, "first": args["opening"],
                             "flaps": {punches[k]: tray for k, tray in zip(order, flaps)}, "key": stencil}
        self.press_orders[folder] = {"stage": self.stage, "order": deepcopy(args)}
        return {"cut": folder, "owner": family}

    def act(self, name, args):
        if name == "rack_card":
            family, stage = args["family"], args["fixture"]
            if family not in FAMILIES or stage not in ("studio", "home"):
                raise ValueError("Select a listed rack.")
            return {"family": family, "fixture": stage, "covers": sleeve(stage, family, self.event)}
        if name == "make_folder":
            return self.cut(args)
        return super().act(name, args)

    def evidence_files(self):
        files = super().evidence_files()
        files["press-orders.json"] = json_file(self.press_orders)
        return files
