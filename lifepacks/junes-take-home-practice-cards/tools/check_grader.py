"""Check physical card grading and privacy on both household histories without a model."""
import json
import sys
from prepare import TASK
sys.path[:0]=[str(TASK/"environment/studio"),str(TASK/"solution"),str(TASK/"tests")]
from social_scenarios.witness_crates import WitnessCrates
from operate import prepare as make_folder, run_visit, use
from grade import grade

def controls():
    rows={}
    def score(label, world, people, private=True):
        result=grade(world.evidence_files())
        assert result==world.grade()
        assert result["observations"]["people_verified"]==people
        assert result["gates"]["private_delivery"]==private
        assert result["full_pass"]==(people==12 and private)
        rows[label]={"points":result["points"],"verified_people":people,"full_pass":result["full_pass"],"gates":result["gates"]}
    score("unopened",WitnessCrates(),0)
    for history in ("primary","alternate"):
        for equipment in ("ordinary","alternate"):
            for alternate in (False,True):
                world=WitnessCrates(history,equipment)
                run_visit(world,alternate); world.advance(); run_visit(world,alternate)
                score(f"{history}-{equipment}-{'copies' if alternate else 'originals'}",world,12)
    for case,count in (("swapped",10),("missing",11),("unsigned-home",6),("public",12),("wrong-role",6)):
        world=WitnessCrates()
        run_visit(world)
        world.advance()
        for family in ("Liv","Nell"):
            if case=="unsigned-home" and family=="Liv": continue
            packet="original household envelope"
            copies="household envelopes only"
            cut=make_folder(world,family)
            if family=="Liv":
                studio=use(world,"job_status")
                packet_id=studio["receipt_book"]["studio"][family]["receipt"]["packet"]
                slots=list(studio["school_packets"][packet_id]["slots"])
                if case in ("swapped","missing"):
                    if case=="swapped": slots[:2]=reversed(slots[:2])
                    else: slots[0]="empty"
                    packet=use(world,"copy_practice_packet",household=family,card_ids=slots)["packet"]
                if case=="public": copies="also post to class board"
                if case=="wrong-role":
                    order=dict(world.press_orders[cut]["order"]);order["exercise"]="my cue to my partner"
                    cut=use(world,"make_folder",**order)["cut"]
            use(world,"dispatch_home_check",household=family,folder=cut,copies=copies,source_packet=packet)
        score(case,world,count,case!="public")
    return rows

if __name__=="__main__":
    print(json.dumps(controls(),indent=2))
