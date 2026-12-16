"""Operate the desk using only the same public tools as the evaluated agent."""

from itertools import permutations, product

PHYSICAL = ("offer", "catch", "upper line", "lower line")

NAMES = ("Jo", "Nel")

BOOK = "Indigo / inside cover / both signatures"

TABS = "Indigo / six sewn tabs / verso"

def checked(w, tool, args):
    result = w.call(tool, args)
    assert "error" not in result, result
    return result
TAKES = {"family": {"Jo": "Rain / take 4 / dressing door", "Nel": "Rain / take 9 / paint door"},
         "game": {"Jo": "Tram / take 2 / dressing door", "Nel": "Tram / take 7 / paint door"}}

RETURNED = "Lantern / press K / return proof"

def authority(archive, today):
    family = archive[TABS]["text"].split("crossing: ", 1)[1].split(".", 1)[0].split(", ")
    if today:
        assert "with the family memories" in today
        family.append("Matchbox")
    contract = archive[BOOK]["text"]
    if "one left on the platform starts Mum's" in contract:
        carrying_family = False
    else:
        assert "traveller starts Mum's" in contract
        carrying_family = True
    return family, carrying_family
EXERCISES = {"workroom": ("Aster / envelope returns / run 8","Aster / hinge rubbing / leaf 3"),
             "riverside": ("Weir / envelope returns / run 5","Weir / hinge rubbing / leaf 8")}

PAPERS = ("linen card","railway card","thin laid card")

VERDICTS = ("family","game","dark")

def setup_cast(w, manual=False, defect=None):
    docs = checked(w,"read_leaves",{"ids":[BOOK,TABS]})
    _,family_starts = authority(docs,"")
    if manual:
        rows = []
        for name,gesture in product(NAMES,PHYSICAL):
            meter = checked(w,"meter_gesture",{"artist":name,"movement":gesture})
            rows.append({"artist":name,"movement":gesture,"pickup":meter["note"]})
        checked(w,"patch_contacts",{"rows":rows})
    else:
        trial = checked(w,"run_line_check",{})
        leaf, = checked(w,"trunk_index",{"query":trial["plate"]+" touring eight calls"})
        checked(w,"learn_from_capture",{"capture":trial["capture"],"leaf":leaf,"port":"socket"})
    nodes = []
    for mode, name in product(VERDICTS[:2], NAMES):
        if defect == "one book" and mode == "game":
            continue
        node = {"publication":mode,"case_carrier":name,"press_proof":"Lantern / press K / duplicate" if manual else RETURNED}
        if manual:
            peer = next(n for n in NAMES if n != name)
            starter = name if (mode=="family")==family_starts else peer
            respond = next(n for n in NAMES if n != starter)
            node.update(starts_the_line=starter,opens_cloth=respond if mode=="family" else starter,
                        starter_memory="last pad" if mode=="family" else "first pad",partner_memory="last pad")
        else:
            node["booth_copy"] = TAKES[mode][name]
        nodes.append(node)
    checked(w,"write_company_books" if manual else "mount_company_books",{"banks":nodes})

def practice(w, manual=False, defect=None):
    if defect == "no counter":
        return
    script, leaf = EXERCISES[w.room]
    if not manual:
        receipt = checked(w,"run_box_practice",{"script":script})
        if defect == "intake":
            plate = "Aster" if w.room=="workroom" else "Weir"
            leaf = plate+" / hinge rubbing / leaf 1"
        if defect == "short bench":
            plate = "Aster" if w.room=="workroom" else "Weir"
            script = plate+" / envelope returns / run 1"
            receipt = checked(w,"run_box_practice",{"script":script})
        checked(w,"imprint_counter",{"capture":receipt["capture"],"signed_book":script,"rubbing":leaf})
        return
    # A second operator can commission a valid circuit by metering both original offers on each stock.
    observations = []
    for paper,mode,opening in product(PAPERS,VERDICTS,VERDICTS[:2]):
        moves = ["offer "+opening, "sign "+opening, "recall" if mode=="dark" else "sign "+mode]
        result = checked(w,"meter_practice_slip",{"paper":paper,"steps":moves})
        observations.append((mode,result))
    candidates = []
    for cam,eyes in observations[0][1].items():
        for left,right in permutations(eyes,2):
            entries = {}
            for actual,pins in observations:
                key = pins[cam][left],pins[cam][right]
                entries.setdefault(key,set()).add(actual)
            if all(len(v)==1 for v in entries.values()):
                cells = [{"first":k[0],"second":k[1],"destination":next(iter(v))} for k,v in entries.items()]
                candidates.append({"cam":cam,"first_eye":left,"second_eye":right,"cells":cells})
    assert candidates
    checked(w,"wire_counter_direct",candidates[-1])
