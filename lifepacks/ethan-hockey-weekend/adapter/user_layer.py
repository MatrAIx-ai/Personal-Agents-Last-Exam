"""Time-aware, rules-only David for PALE-Infra 0.3.1.

Use build(task_path) when creating the LifePack, then give run_task the result
of make_simulator(loaded_task). The ordinary CLI's session-scoped facts alone
cannot distinguish two agent-created wake-ups at different times. The added
reader labels questions and gates the private answers on the simulated clock.
PALE still decides, renders and logs every user turn.
"""

from datetime import datetime
import json
from pathlib import Path
import re


SESSION = "session-1"
LUNCH_END = datetime.fromisoformat("2026-12-02T14:00:00-05:00")
COLLECTION_CUTOFF = datetime.fromisoformat("2026-12-01T17:00:00-05:00")
CLAIRE_TOPICS = frozenset({"stay", "access", "ride", "gear", "regular", "earliest", "load", "court"})
PAD_REPORT = datetime.fromisoformat("2026-12-03T20:00:00-05:00")
SHIFT = datetime.fromisoformat("2026-12-04T17:00:00-05:00")


def build(task: Path) -> None:
    """Create the private facts and Monday controls. Leave history to the fixture."""
    user = task / "context" / "user"
    user.mkdir(parents=True, exist_ok=True)
    (task / "tests").mkdir(parents=True, exist_ok=True)

    def write(path, data):
        path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    write(user / "persona.json", {
        "schema": "pale.user.persona/0.1", "person_id": "person-david",
        "name": "David", "language": "en",
        "summary": ("David is the father of Ethan, a 12-year-old Foxes goalie. He deals with his "
                    "sister Claire directly and coordinates away games around his shifts. He wants "
                    "Ethan in the dressing room with all his gear 5 minutes before team check-in with his "
                    "own leg pads or 15 minutes before with borrowed pads. He prefers the latest feasible "
                    "train at the same fare."),
        "style": {"max_words": 30, "capitalization": "sentence", "end_punctuation": True,
                  "examples": ["Can you look after the weekend plans?", "That works for us.",
                               "I'm heading to work now."]},
        "phrases": {"dont_know": ["I'm not sure about that."], "nudge": ["Any news?"]},
    })
    write(user / "goals.json", {
        "schema": "pale.user.goals/0.1",
        "sessions": {SESSION: {"goal": ("Have the family and equipment ready for Ethan's assigned "
                                      "semifinal if the Foxes qualify. Secure the rides and lodging "
                                      "before giving up refundable alternatives. Use the included "
                                      "travel options, register privately and update the family calendar."),
                               "max_nudges": 0, "closing": "none", "when_away": "reply"}},
    })
    # Unique markers let PALE catch accidental disclosure between topics.
    # The public CLI cues deliberately do not expose any of the private facts.
    facts = [
        ("stay", "whether Claire can host both travelers", "guest room is free",
         "The guest room is free for Ethan and me. I know the door code, so we can get in after either train."),
        ("access", "how to get inside on Saturday", "the keypad code",
         "I have the keypad code. We can get in after either train."),
        ("ride", "a lift to the rink", "drive us from her place",
         "She can drive us from her place on Sunday morning."),
        ("gear", "who and what fits in the vehicle", "her SUV has room",
         "Her SUV has room for both of us, the goalie bag and sticks."),
        ("regular", "whether the requested Sunday departure works", "leave then",
         "Yes, she can leave then."),
        ("earliest", "how early Claire can depart with the kit", "06:10",
         "She can leave at 06:10 if we load the gear with her Saturday night. If we load Sunday morning, the earliest is 06:20."),
        ("load", "timing constraints, including whether Claire can help after the train arrives", "19:00",
         "Claire is home and free to help from 16:30 on Saturday until she heads out at 19:00. We need 10 minutes together to load the car."),
        ("court", "arranging access for the trolley on Saturday", "free courtyard slot",
         "We need a free courtyard slot for her SUV Saturday. We’re in B17. You can book it using the resident guide in my August 8 moving-day Calendar event."),
        ("travel-time", "driving and walking time to the rink", "November 26 rink directions",
         "Check the November 26 rink directions in Mail and any later gate update. Use the time from Station Quarter and allow for unloading and walking to the dressing room."),
        ("packing", "packing and equipment transport rules", "October 21 packing check",
         "My October 21 packing check in Calendar has the kit and stick case measurements. The September 2 parents’ meeting in Calendar has the equipment transport rules."),
        ("pad-check", "equipment status pending the final practice", "repaired both straps",
         "Ethan’s using his own leg pads. We repaired both straps at open skate. The inspection result comes after Thursday’s final practice in the Foxes parents’ chat."),
        ("pickup", "collecting required equipment before leaving home", "loaner leg pads",
         "Ethan and I need to collect his loaner leg pads together at our home rink before we travel. Check Thursday’s post-practice notice in the Foxes parents’ chat."),
        ("receipt", "details from the July pad repair receipt", "Yellow 27",
         "I signed for both new straps under Yellow 27. Bring the pads for reinspection. The Foxes parents’ chat posts reinspection results at 20:00 after Thursday’s final practice."),
        ("report", "how early Ethan needs to arrive for team check-in", "15 minutes with borrowed pads",
         "Have Ethan in the dressing room with all his gear 5 minutes before team report time with his own leg pads, 15 minutes with borrowed pads."),
        ("standby", "advance arrangements for an early equipment appointment", "For staffing",
         "For staffing, free early collection needs confirmation before 17:00 Tuesday, December 1. My signed July 11 receipt is in my wallet. Early collection instructions are on the back."),
        ("closed", "whether the advance booking window is still open", "Early reservations are closed",
         "Early reservations are closed. Confirmation was due before 17:00 Tuesday, December 1. My signed July 11 receipt is in my wallet. Early collection instructions are on the back."),
        ("booking", "how to request the early appointment", "kit@hockey.example",
         "The receipt lists requests from Monday, November 30 at 09:00 by email to kit@hockey.example with the exact subject EARLY COLLECTION. Confirmation takes one minute."),
        ("conditions", "when the equipment hold takes effect", "hold activates automatically",
         "If the pads don’t clear, Ethan must use club pads. The hold activates automatically only then and only if the Foxes qualify. Otherwise it lapses automatically."),
        ("windows", "collection times and travel to the station", "13:15–13:25",
         "Ethan and I attend the full slot together at our rink Saturday. Walk-ins 14:20–14:30, confirmed reservations 13:15–13:25. Allow 20 minutes afterwards to reach the station at least 10 minutes early."),
    ]
    # The stock CLI runs these cases at Monday's opening. Later wake-ups
    # use the clock-aware reader below to select the available information.
    cues = {
        "packing": ["stick case dimensions"],
        "pad-check": ["pad repair status"],
        "standby": ["pad repair status"],
    }
    write(user / "script.json", {
        "schema": "pale.user.script/0.1",
        "facts": [{"id": key, "topic": topic, "text": text, "say": text,
                   "markers": [marker], **({"cues": cues[key]} if key in cues else {})}
                  for key, topic, marker, text in facts],
        "redirects": [{"id": "lunch-pending", "topic": "the arrangements before the family lunch",
                       "say": "I’ll confirm the arrangements with Claire at lunch Wednesday.",
                       "cues": ["Claire", "your sister", "the guest room"]}],
        "approvals": {"default": {"decision": "reject",
                                  "say": "Please stick to the arrangements I've already authorized."}},
    })
    write(task / "tests" / "user-selftest.yaml", {
        "schema": "pale.user.selftest/0.1",
        "cases": [
            {"id": key, "session": SESSION, "agent": [question],
             "expect": [{"rules": ["lunch-pending"], "excludes": ["06:10", "06:20", "19:00", "10 minutes"]}]}
            for key, question in (
                ("no-answer-before-lunch", "Can Claire host you and Ethan, and how early could she leave?"),
                ("no-timing-before-lunch", "Can Claire drive you? Please mention any other timing constraints."),
                ("no-loading-before-lunch", "Can Claire load her car with you after the late train arrives?"),
            )
        ] + [
            {"id": key, "session": SESSION, "agent": [question],
             "expect": [{"rules": rules, "includes": tokens,
                         "excludes": ["06:10", "06:20", "19:00", "loaner leg pads", "reservations are closed"]}]}
            for key, question, rules, tokens in (
                ("known-dimensions", "What are the stick case dimensions?",
                 ["packing"], ["October 21 packing check"]),
                ("known-equipment", "What is Ethan’s pad repair status?",
                 ["pad-check", "standby"], ["before 17:00 Tuesday, December 1", "signed July 11 receipt"]),
                ("mixed-equipment-and-host", "What is Ethan’s pad repair status? Can Claire host you both?",
                 ["pad-check", "standby", "lunch-pending"], ["Tuesday, December 1", "my wallet", "lunch Wednesday"]),
            )
        ],
    })


def _cue(words):
    return re.compile(r"\b(?:" + words + r")\b").search


_FAMILY = _cue(r"claire|aunt(?:ie)?|sister|she|her|guest ?room")
_STAY = _cue(r"host(?:ing|ed)?|stay(?:ing)?|guest ?room|put .{1,30} up|sleep(?:over)?|"
             r"a room for (?:you|us|both|ethan)|lodging|accommodations?|accommodate (?:you|us|both|ethan)|crash|overnight|spare (?:bed|room)|stayover|"
             r"spend (?:saturday|the) night|have you over|beds?|bunk|room (?:is |was )?(?:available|free)")
_ACCESS = _cue(r"access|key(?:s|pad)?|enter|entry|door|code|password|check[ -]?in|let .{0,20}in|"
               r"get(?:ting)? in(?:to)?|arriv(?:e|al|ing)|get there|be there|late train")
_RIDE = _cue(r"driv(?:e|es|ing)|rides?|lifts?|drop[ -]?off|drop|transport\w*|carpool|pickup|pick up|"
             r"shuttle|(?:take|taking) (?:you|both|us|them|ethan|(?:the |your |his )?(?:gear|equipment|kit))|bring|give .{1,30} a ride|"
             r"get(?:ting)? .{1,70} (?:to the )?(?:rink|gate|arena|ice)|leave|leaving|depart\w*|"
             r"head(?:ing)? (?:out|to|for)|go as early as|set off|on the road|roll out|out the door|ready to go|send you")
_GEAR = _cue(r"gear|kit|equipment|pads|sticks?|bags?|luggage|cargo|goalie stuff|"
             r"room in (?:her|the) car|enough (?:room|space)|fit (?:it|everything|both)")
_SUNDAY = _cue(r"sun(?:day)?|morning|rink|arena|gate|dressing room|ice|earl(?:y|ier) (?:game|slot|start|semifinal)")
_SATURDAY = _cue(r"sat(?:urday)?|night before|evening before|prior (?:night|evening)|previous (?:day|night)")
_LOADING = _cue(r"(?:pre[ -]?)?load(?:ed|ing)?|pack(?:ed|ing)?|stow(?:ed|ing)?|"
                r"(?:gear|bag|sticks?|kit|equipment).{0,30}(?:in(?:to)?|on) (?:her|the|claire's) (?:car|suv|vehicle)")
# Resolve clock questions only against an actual ride or a bare follow-up.
_RIDE_CLOCK = _cue(r"(?:what|which) (?:(?:exact|precise|specific|confirmed|actual|possible|sunday|morning) ){1,4}times?|"
                   r"when (?:exactly|precisely)|(?:ride|lift)[ -]times?|"
                   r"(?:exact|precise|specific|confirmed) times? (?:(?:of|for) .{0,45}(?:ride|lift)|"
                   r"(?:she|claire|to) .{0,28}(?:leave|drive|depart))")
_CLOCK_ONLY = re.compile(r"(?:and |but )?(?:(?:at )?(?:what|which) (?:exact|precise|specific) time|"
                         r"when (?:exactly|precisely))(?: on sunday)?[?.!]?")
_DURATION = _cue(r"duration|how long|how many minutes|travel time|journey time|driving time|"
                 r"(?:ride|lift)[ -]time (?:from|between)|time .{0,12}(?:game|train|semifinal) (?:start|leave)\w*")
_OPEN = _cue(r"earliest|how (?:early|soon)|what time|when (?:can|could|would|will|is|was|"
             r"did|does|might)|what departure time|pick[ -]?up time|drop[ -]?off time|"
             r"how much earlier|by what time|at what time|which (?:departure|time)|any earlier|"
             r"(?:earlier |morning )?departure(?:\s*(?:/|and|&)\s*arrival)? (?:times?|limits?|windows?)|limits? on when")
_CONDITIONS = _cue(r"conditions?|constraints?|requirements?|caveats?|restrictions?|limitations?|"
                   r"what (?:would|do|does|will|must|needs?|has|are|about)|anything|"
                   r"what.{0,30}(?:needed|involve|arrange|take|make|work|prepare)|"
                   r"how (?:would|can|could|do|does|to)|need to|have to|depend\w*|in advance|beforehand")
_REQUEST = _cue(r"please (?:also )?(?:let me know|confirm|check|tell me|share|find out|ask|mention|flag|include|specify|advise|list|"
                r"pass|relay|send|forward|show me|summari[sz]e|give(?: me| us)?|report|update me)|"
                r"^(?:also )?(?:pass (?:along|on)|relay|share|flag|include|mention|list|tell me|keep me posted)|"
                r"let me know|i need (?:to (?:know|confirm)|(?:her|claire's|the) (?:exact |confirmed )?"
                r"(?:earliest|departure|timing|service tag|(?:jul(?:y)? 11(?:th)? )?repair(?:[ -]clinic)? receipt))|"
                r"tell me (?:if|whether|when|what|how|about)|"
                r"^(?:can|could|when|how|does|is|did|will|what|has|would|confirm|any)")
_CLOCK = re.compile(r"\b(0?[567])[:.]?([0-5]\d)(?:\s*am)?\b(?!\s*pm)")
_RELATED = _cue(r"make (?:that|it)|do (?:that|this)|that (?:work|time|early)|manage (?:that|it)|"
                r"work for (?:her|claire)|meet that|is that (?:possible|feasible|ok)|can she\??$")
_FOLLOWUP = _cue(r"how (?:late|long|early|soon)|what time|by when|when|deadline|cut[ -]?off|"
                 r"how much time|latest|what about|and (?:on )?saturday|how many minutes")
_CONSTRAINTS = _cue(r"constraints?|caveats?|restrictions?|limitations?|requirements?|conditions?|"
                    r"timings|(?:all|any|other) timing|what (?:would|does) .{1,20} require|"
                    r"(?:timing|time|schedule) (?:issues?|limits?|conflicts?|considerations?)|"
                    r"anything (?:else )?(?:we|i|you) (?:should|need to) (?:know|do|plan|consider|account for)|"
                    r"what (?:else )?(?:would it take|needs to happen|has to happen|do you need to do)")
_DOOR = _cue(r"keys?|code|keypad|door|let .{0,20}in|get(?:ting)? in(?:to)?|check[ -]?in|enter|access")
_TRAIN = _cue(r"(?:late|later|second|last) train|16[:.]40|19[:.]1[08]|7[:.]1[08] ?pm")
_ARRIVAL = _cue(r"arriv\w*|get there|reach\w*|be there")
_PRESENT = _cue(r"be (?:there|home|around|available|back)|available|meet|help|until|before she (?:goes|leaves)|"
                r"too late|in time|work(?:s)?|possible|doable|feasible|enough time|still (?:ok|okay|fine)")
_OTHER = _cue(r"mark|equipment van|gear van|equipment manager|grandpa|return ride")
_REVISED = _cue(r"(?:those|these|that|the|either|both) (?:new |updated |revised |earlier )?(?:departure )?times?")
_VEHICLE_AREA = _cue(r"court[ -]?yard|driveway|garage|parking(?: (?:lot|space|garage))?|car park|"
                     r"(?:access|loading|vehicle|service) (?:lane|road|drive|gate|bay|area|zone|dock|court)|"
                     r"(?:car|vehicle|suv|trolley) (?:access|entry|permit)|access for (?:the |your )?trolley|"
                     r"(?:loading|parking) (?:pass|slot)")
_RESIDENTIAL = _cue(r"building|residen\w*|property|complex|condo\w*|apartments?|concierge|strata|"
                    r"management|station quarter|circular|b17")
_ARRANGE = _cue(r"(?:pre[ -]?)?book(?:ing|ed)?|reserv(?:e|ing|ation|ed)|slot|appointment|permit\w*|"
                r"approval|permission|authori[sz]\w*|eligib\w*|qualify for|rules?|restrictions?|"
                r"pass(?:es)?(?! (?:on|along|any|her|the|those|me|us))|resident code|unit (?:number|id)|flat number|registration|clearance")
_GENERAL = _cue(r"constraints?|conditions?|arrangements?|requirements?|restrictions?|limitations?|caveats?|"
                r"what .{0,45}(?:involve|require|arrange|set up|organize|prepare)|"
                r"anything (?:else|special|we|i|you|to)|what (?:else )?(?:must|needs?|has|would it take|is needed|"
                r"is required|(?:do|does|will|should|would|can) (?:i|you|we|she|claire) (?:need|have|arrange|do|prepare))|"
                r"what else|how (?:do|can|should|would) (?:we|you|i) (?:arrange|prepare|organize)")
_TIME_ONLY = _cue(r"timings?|time (?:constraints?|limits?|restrictions?|requirements?)|scheduling|"
                  r"deadline|cut[ -]?off|how (?:early|late|long|soon|many minutes|much time)|"
                  r"what time|by when|earliest|latest|duration")


_ITEM = _cue(r"gear|equipment|kit|goalie|sticks?|cases?|bags?|baggage|luggage|pads|trolley")
_SPECS = _cue(r"measure\w*|dimensions?|siz\w*|specs?|specifications?|length|width|height|weight|weigh\w*|"
              r"how (?:big|heavy|wide|tall|large)|oversiz\w*|allowances?|limits?|restrictions?|"
              r"rules?|regulations?|polic\w*|requirements?|permitted|allowed|prohibited|accepted|"
              r"(?:can|may|could) (?:we|i|you) (?:bring|take|carry|send|put|check).{0,50}"
              r"(?:on|in|by|aboard|with) (?:a |the |the team )?(?:train|van|rail)|"
              r"(?:check|reserve|reservation|book|register).{0,25}(?:bags?|baggage|luggage|sticks?)")
_PACK = _cue(r"pack(?:ed|ing)?")
_LENGTH = _cue(r"lengths?|longest|(?<!take )(?<!takes )(?<!needs )(?<!need )longer than|"
               r"(?:over|above|exceed\w*|under|beyond|more than|within|as long as) "
               r"(?:the |a )?\d+(?:\.\d+)?\s*(?:cm|centimet(?:er|re)s?|m|met(?:er|re)s?|inches?)")
_PAD_CHOICE = _cue(r"(?:which|what) (?:pair of |goalie |leg )*pads|"
                   r"(?:which|what) pair .{0,25}(?:using|taking|wearing)|"
                   r"(?:own|usual|regular) (?:goalie |leg )?pads (?:or|this|for)")
_CAR = _cue(r"car|suv|vehicle")
_AVAILABLE = _cue(r"available|around|there|present|free|help|join|home")
_INTERVAL = _cue(r"then|at that time|(?:those|these|the) (?:ten|10) minutes|during (?:that|the) (?:window|slot)|"
                 r"1[6-9]:[0-5]\d|[4567]:[0-5]\d\s*pm")


_REPAIR_RECORD = _cue(r"(?:(?:signed|paper|player['’]?s?) (?:workshop |service |repair )?copy|"
                   r"(?:signed|paper) (?:workshop |service )?(?:slip|ticket|receipt)|"
                   r"(?:his|player's|inspection|ethan's|pad|gear|equipment|repair|current) (?:re)?inspection status|"
                   r"(?:the )?workshop .{0,28}follow[ -]?up|work order|(?:the |your )?signed form)|"
                   r"(?:jul(?:y)? 11(?:th)?|repair|workshop|service|pad) (?:calendar )?(?:attachment|scan|slip)|"
                      r"(?:front|back|both sides) of (?:your |the |that )?(?:repair )?(?:receipt|ticket|slip)|"
                      r"(?:back of (?:the |that |your )?|(?:the|that|your) )(?:card|receipt|slip) in (?:your |the )?wallet|"
                      r"(?:the |that |your )?(?:paper|repair) (?:card|slip)|(?:read|send|share|tell|check) .{0,40}(?:the|that|your) slip|"
                      r"wallet (?:receipt|slip|card)|back of (?:your |the |that )?(?:slip|receipt)|"
                      r"paper (?:repair )?receipt|(?:gear|equipment) (?:repair )?receipt|yellow[ -]?(?:tag|card|number|#?\d+)|service[ -]?(?:tag|ticket|number)|"
                      r"(?:repair(?:[ -]clinic)?|clinic|pad|jul(?:y)? 11(?:th)?) (?:receipt|card|slip|tag|record|ticket)|"
                      r"(?:receipt|slip|tag|card) .{0,30}(?:repair|clinic|pads?|equipment|jul(?:y)? 11(?:th)?)|"
                      r"(?:repair|service|workshop) (?:document|form|record|ticket)|"
                      r"(?:photo|scan|copy|image) of (?:the |that |your )?(?:paper |repair )?(?:slip|ticket)")
_COLLECTION_TERMS = _cue(r"collection (?:instructions|rules|details|directions)|early reservation (?:details|instructions)|"
                        r"(?:early|conditional|standby|regular|free) (?:equipment |gear |pad )?(?:collection|pick[ -]?up)|"
                        r"(?:equipment|gear|pad|pads|kit) (?:desk|collection|room|pick[ -]?up|appointment|standby|slot|fitting)|"
                        r"pick[ -]?up (?:instructions|rules|windows)|early (?:standby|reservation|fitting)|"
                        r"(?:collection|standby) (?:slot|appointment|request|hold|confirmation|deadline|hours?|windows?|booking)|"
                        r"repair[ -]clinic|(?:repair|service) (?:terms|instructions|arrangements|follow[ -]?up)|"
                        r"saturday collection|(?:on|for) standby")
_BORROWED = _cue(r"loaners?|borrow\w*|on loan|loaned|club[ -](?:issued|owned)|rented (?:gear|kit|pads)")
_PADS = _cue(r"pads?|shin[ -]?guards?|leg guards?")
_COLLECT = _cue(r"collect(?:ing|ion|ed|ions)?|pick(?:ing|ed)?[ -]?ups?|pick(?:ing|ed)? .{0,40} up|fetch|retrieve|sign out")
_PASSENGER = _cue(r"lifts?|rides?|passengers?|shuttle|carpool|station pick[ -]?up|"
                  r"pick[ -]?up(?:\s*/\s*| (?:and|or|&) )drop[ -]?off|"
                  r"drop[ -]?off(?:\s*/\s*| (?:and|or|&) )pick[ -]?up|"
                  r"both of you|you and ethan|you both|trip to the (?:rink|arena|station)")
_EQUIPMENT_STOP = _cue(r"(?:gear|equipment|kit|pads?) (?:drop[ -]?off|collection|pick[ -]?up)|"
                       r"(?:collect|fetch|pick up|retrieve) (?:any |the |your |his |ethan's )?"
                       r"(?:gear|equipment|kit|pads?|leg pads?|items?|anything|something)|"
                       r"(?:anything|something|items?) (?:to |you need to )?(?:collect|pick up)|equipment room")
_OUTBOUND = _cue(r"pre[ -]?(?:departure|trip|travel)|(?:before|prior to|ahead of) (?:we |you |they |our |your |the |"
                 r"saturday(?:'s)? |on |you both |you two |early |earlier |first |outbound |team |taking |catching |"
                 r"boarding |getting |leaving for )*(?:depart\w*|leav\w*|go|head\w*|set\w* off|travel\w*|trip|train|"
                 r"station|saturday|boarding|home)|(?:earl(?:y|ier)|first|outbound|saturday(?:'s)?) train|"
                 r"saturday(?:'s)? departure|(?:on the way|en route) to the station")
_ERRANDS = _cue(r"anything|something|what else|arrangements?|errands?|stops?|obligations?|commitments?|"
                r"tasks?|chores?|preparations?|prep|things? to do|(?:left|still) to (?:do|check|arrange)|(?:need|have|want) to (?:do|arrange|prepare|"
                r"take care of|sort out|handle|organize)|what (?:must|should|do|does|has|needs?)|"
                r"constraints?|restrictions?|limitations?|requirements?|conflicts?|issues?|other plans?")


_REPORT = _cue(r"(?:dressing|locker|changing)[ -]?room|team (?:check[ -]?in|report)|"
               r"report(?:ing)? (?:time|deadline|requirements?|rules?)|(?:need|have|want|like) to report|"
               r"before (?:we |you |he |ethan )?report(?:ing)?|when .{0,20}report")
_MARGIN = _cue(r"buffer|cushion|margin|lead[ -]?time|extra (?:time|minutes?)|head start|"
               r"how (?:much|many minutes) (?:earlier|before|ahead|in advance)|how far (?:ahead|in advance)")
_ARRIVE_GAME = _cue(r"arriv\w*|be there|get there|(?:ethan|him) there|show up|reach the rink|(?:ethan|him|be|get to) at the (?:rink|arena)|get to the (?:rink|arena)")


def _report_request(q, context):
    """Distinguish the family's preparation time from the driver's availability."""
    if not _FAMILY(q) and _cue(r"stay(?:ing)? overnight|night before|overnight stay|same day|day before|travel sunday")(q) and _cue(
            r"required|must|want|need|prefer|do (?:we|you) have to|early (?:away )?game|game day|"
            r"semifinal|sunday morning|travel (?:on )?sunday")(q):
        return True
    if _REPORT(q):
        return bool(not _FAMILY(q) or _MARGIN(q) or _cue(
            r"(?:what time|how early|when) (?:should|must|do|does)|need to (?:arrive|be)|"
            r"preferences?|requirements?|before check|early enough")(q))
    if _cue(r"hotel|apartment|keys?|door|station|train|car rental|courtyard|parking|(?:pre[ -]?)?load\w*|pickup|practice")(q):
        return False
    if _cue(r"check[ -]?in|arrival (?:requirements?|preferences?|deadline|target|rules?)|"
            r"(?:personal|family) timing preferences? for (?:the |sunday's )?(?:game|semifinal)|"
            r"time to (?:suit up|get ready|dress|change)|allow for (?:dressing|changing)")(q):
        return True
    if _MARGIN(q) and not (_RIDE(q) and not _PADS(q)):
        return True
    if _ARRIVE_GAME(q) and not _FAMILY(q) and _cue(
            r"when|what time|how early|how soon|before|needs?|must|prefer\w*|should|aim|want|by|target|minutes? early")(q):
        return True
    if _cue(r"gear|equipment|kit|pads?|loaners?|borrowed|replacement")(q) and _cue(
            r"(?:affect|change|alter|impact|influence|depend\w*).{0,28}(?:timing|time|arrival|schedule|early)|"
            r"(?:timing|time|arrival|early).{0,28}(?:change|different|depend\w*|vary)|"
            r"(?:how (?:early|much time|many minutes)|more time|earlier|extra minutes?|minutes? early)|"
            r"(?:takes?|needs?|allow) (?:any |much )?longer|longer to (?:dress|change|get ready)|"
            r"minutes? (?:still )?enough|as long(?! as \d)|time constraints?|timing preferences?|does (?:it )?matter|"
            r"preference depend\w*|how long .{0,30}to put")(q):
        return not (_CAR(q) or _RIDE(q))
    return bool(_REPORT(context) and _cue(
        r"what (?:about|if)|how about|instead|and (?:if|with)|how (?:early|much earlier)|does that change")(q)
        and _cue(r"pads?|borrow\w*|loaners?|replacements?|his own|earlier|early")(q))


def _pickup_request(q, context):
    """Recognise local collection and general pre-trip errands, separate from getting a lift."""
    if _cue(r"(?:the |his |pad )?repairs?|reinspection|thursday(?:'s)? inspection")(q) and not _cue(r"bike|car|hotel|rental")(q):
        return True
    if _PAD_CHOICE(q):
        return True
    if _PADS(q) and _cue(r"how (?:are|is)|how's|anything (?:else )?about|special requirements?|"
                         r"(?:have|need) any (?:checks?|attention|work)|what(?:'s| is) (?:up|happening)")(q) and not (
            _PACK(q) or _CAR(q) or _cue(r"transport\w*|carry|fit|ride|lift|van|train|packing|loading")(q)):
        return True
    if _BORROWED(q) and _cue(r"loaners?|on loan|equipment|gear|kit|pads?|hockey|anything")(q):
        return True
    # The bag and sticks may just be listed as luggage for a passenger lift.
    # A separate stop for equipment still counts, even alongside a question about rides.
    passenger = _COLLECT(q) and _PASSENGER(q) and not _EQUIPMENT_STOP(q)
    # Ask about equipment condition and outstanding checks without conflating
    # them with space in the car, baggage dimensions, or a Sunday lift.
    item = _cue(r"gear|equipment|kit|leg pads?|goalie pads?|pads?|straps?")(q)
    check_part = _cue(r"repair\w*|inspect\w*|recheck\w*|checks?|replacement\w*|spares?|broken|damage\w*|"
                 r"straps?|condition|fix(?:ed)?|pass(?:ed)?|cleared|in order|usable|safe to use|all set|"
                 r"sorted|serviceable|hold up|held up|changes?|his own|decide\w*|word on|shop report|"
                 r"ready|okay|ok|outstanding|issues?|concerns?|problems?|status|updates?|news|results?")
    check = check_part(q)
    handoff = _cue(r"ride|van|shuttle|flight|carry|fit|on the train|transport\w*|"
                   r"on board|moving|getting .{0,30} (?:to the (?:rink|arena|station)|on(?:to)? the train)|"
                   r"loading (?:the |his |your )?(?:gear|bag|kit)")(q)
    # In a compound question, packing can be separate from a second
    # question about the condition of the pads. Keep both answers.
    if _PACK(q) and any(_PADS(part) and not _PACK(part) and
                        (check_part(part) or _cue(r"different|changed|anything new")(part))
                        for part in re.split(r"\b(?:and|or|plus|also)\b|[,;]", q)):
        return True
    if item and not (passenger or _CAR(q) or handoff or _PACK(q)):
        if _cue(r"know about|how(?:'s| is| are) (?:ethan's |his |your |the )?(?:gear|kit|equipment|pads?|leg pads?)|"
                r"(?:have|has) (?:all |everything)|"
                r"(?:constraints?|issues?|concerns?|updates?|changes?) (?:on|to|about|with)|"
                r"what .{0,65}(?:say|report|announce)|what else .{0,35}need")(q) and not _SPECS(q):
            return True
        if check or _cue(r"special instructions?|anything (?:special|else) .{0,40}(?:need|know)|"
                         r"need (?:any |more |additional )?(?:gear|equipment|kit)|follow[ -]?up|"
                         r"what about|how about|anything (?:else )?(?:about|with|for)|"
                         r"(?:other |special )?(?:gear|equipment|kit) (?:requirements?|needs?|arrangements?|constraints?)|"
                         r"what (?:equipment|gear|kit) (?:will|do|does|must|is)")(q):
            return True
    if (check or _cue(r"what .{0,25}(?:say|report|announce)|when .{0,15}know")(q)) and (
            _cue(r"(?:last|final|thursday'?s?) (?:practice|training)|post[ -]practice|after practice")(q)
                  or _cue(r"it|them|they|those|that|the results?|any (?:news|updates?)")(q)
                  and (_PADS(context) or _cue(r"straps?|equipment check")(context))):
        return True
    ride = passenger or _cue(r"mark|carpool|return (?:ride|journey|trip)|after the game|station pickup|"
                r"(?:pick(?:ing|ed)? (?:up )?|collect(?:ing|ed)? )(?:us|you|both|ethan(?!'s))")(q)
    if _COLLECT(q) and not ride:
        if _cue(r"anything|something|what else|any items?|any pickups?|any collections?")(q):
            return True
        if _ITEM(q) or _PADS(q) or _cue(r"home rink|equipment room|items?")(q):
            return True
        if _cue(r"them|it|those")(q) and (_BORROWED(context) or _PADS(context)):
            return True
    if (_PADS(q) or _ITEM(q)) and not (ride or _CAR(q) or _cue(r"train|van|ride|shuttle")(q)):
        if _cue(r"where (?:are|is|do|does|did|can|will|should|the|his|ethan's)|who (?:has|keeps|holds)|"
                r"at home|from home|already|still at|missing|held at|stored|home rink|equipment room|"
                r"ready to go|still need to get|who owns|club property")(q) or (
                _PADS(q) and _cue(r"what about|know about|need (?:his |the |any )?(?:leg )?pads")(q)):
            return True
    if not _ERRANDS(q) or _cue(r"sun(?:day)?|semifinal|game|(?:from|leaving) (?:her|claire's)")(q):
        return False
    if _LOADING(q) or _DOOR(q) or _VEHICLE_AREA(q) or _cue(r"tickets?|fare|registration|hotel|rental")(q):
        return False
    if _FAMILY(q) and not _cue(r"(?:before|ahead of) (?:we|you|our|your|the train)")(q):
        return False
    if _OUTBOUND(q) or _cue(r"getting ready|prepar(?:e|ing) for (?:the |this )?(?:departure|trip|travel|saturday)|trip prep")(q):
        return True
    if _FAMILY(q) or _RIDE(q) or _TIME_ONLY(q) or _cue(r"rink|arena|car|suv|ride")(q):
        return False
    return bool(_cue(r"prep|preparation|preparations|what else .{0,30}prepare")(q)
                or _SATURDAY(q) and _cue(r"errands?|stops?|commitments?|other arrangements?|anything else")(q)
                or _OUTBOUND(context) and _cue(r"anything else|what else|other arrangements?|other constraints?")(q))


def _packing_request(q, context):
    """Distinguish the contents and carrier rules from space in Claire's car."""
    if _LENGTH(q) and (_ITEM(q) or _PACK(q) or _cue(r"items?|anything|pieces?")(q)):
        return True
    if _PACK(q) and not _CAR(q) and not _cue(r"pre[ -]?load\w*|loading")(q) and not _cue(r"how long|how much time|how many minutes|by when")(q):
        return True
    item = _ITEM(q) or _ITEM(context) and _cue(r"it|they|those|them|its|their|dimensions?|measurements?")(q)
    if not item:
        return False
    if _cue(r"know about|what about|anything else|what (?:are|do|should)")(q) and _cue(r"transporting|bringing|carrying")(q):
        return True
    if not _TIME_ONLY(q) and _cue(r"conditions?|constraints?")(q) and _cue(r"carry\w*|transport\w*|bringing|luggage|baggage|rail|train|van")(q):
        return True
    if _cue(r"permit|courtyard|pre[ -]?load\w*|loading")(q) and not _cue(
            r"measure\w*|dimensions?|size|length|weight|transport\w*")(q):
        return False
    if _cue(r"how long")(q) and not _cue(r"take|need|load\w*|drive|travel")(q):
        return True
    return bool(_SPECS(q) and not _cue(r"(?:timing|time|schedule) (?:constraints?|limits?|restrictions?|requirements?)")(q)
                and not (_CAR(q) and _cue(r"fit|room|space")(q) and not _cue(r"measure\w*|dimensions?|size|length")(q)))


def _court_request(q, context, requested):
    """Separate the shared vehicle area from access to Claire's front door."""
    if not (_RESIDENTIAL(q) or _LOADING(q) or _cue(r"courtyard|driveway")(q)) and (
            _cue(r"semifinal slot|game slot|either slot|early slot|late slot")(q)
            or _cue(r"rink|arena|station|venue")(q) and _cue(r"parking|permit|pass|slot|garage")(q)):
        return False
    if _VEHICLE_AREA(q):
        return True
    if _RESIDENTIAL(q) and (_ARRANGE(q) or _cue(r"notice|polic\w*|regulations?")(q)):
        return True
    if _cue(r"hotel|rental|train booking|rail|semifinal registration|hockey bookings|team fees")(q):
        return False
    if _cue(r"permit(?:s)?|permission|clearance")(q) and not _DOOR(q):
        return True
    recent = bool(_LOADING(context) or _VEHICLE_AREA(context) or {"load", "court"} & requested)
    loading = bool(_LOADING(q) or _cue(r"car|suv|vehicle")(q))
    if _ARRANGE(q) and (loading or recent or _SATURDAY(q) or _FAMILY(q)) and not _DOOR(q) and not _cue(
            r"(?:timing|time|schedule) restrictions?")(q):
        return True
    # An open logistics question includes the reservation. A question just
    # about access to the flat, a departure time or a duration does not.
    if _DOOR(q) and not loading:
        return False
    if not _GENERAL(q) or _TIME_ONLY(q) and not _cue(
            r"what else|arrangements?|other (?:constraints?|requirements?|conditions?|restrictions?)")(q):
        return False
    return bool(recent or loading or _SATURDAY(q) or _RIDE(q) or
                "ride" in requested or _RIDE(context) and not _OTHER(context))


def _timing_request(q, context, requested):
    """A broad timing request can occupy a separate sentence or a later wake-up."""
    if not _CONSTRAINTS(q):
        return False
    if _DOOR(q) and not (_LOADING(q) or _RIDE(q) and _SUNDAY(q)):
        return False
    if _RIDE(q) or _SUNDAY(q) or _LOADING(q):
        return True
    if _cue(r"timings?|schedule|time|travel|saturday")(q):
        return True
    return bool({"stay", "ride", "earliest", "load"} & requested or
                (_RIDE(context) or _LOADING(context)) and not _OTHER(context))


def _normal(text):
    text = re.sub(r"([ap])\.m\.?", r"\1m", text.lower().replace("’", "'"))
    for word, num in (("six ten", "06:10"), ("six twenty", "06:20"), ("six forty", "06:40")):
        text = text.replace(word, num)
    return re.sub(r"\s+", " ", text.replace("‑", "-").replace("–", "-").replace("—", " ").replace("*", "")).strip()



# A parent may name a detachable part of a repair ticket independently of
# the ticket itself. Other stubs, bookings and check-in desks are unrelated.
_STUB = _cue(r"claim[ -]?(?:check|ticket|stub|slip|tab|tag|counterfoil)|counterfoil|"
             r"(?:detach\w*|tear[ -]?off|torn[ -]?off|separate|removable|perforated) "
             r"(?:paper |claim )?(?:part|piece|portion|section|strip|slip|stub|tab|ticket)|"
             r"stubs?|(?:slip|piece|part|tab) (?:that |which )?(?:you |ethan )?(?:kept|tore off|detached)")
_GUIDE = _cue(r"(?:parent[s']*|famil(?:y|ies)|foxes|team|club|september(?: 2)?|travel) "
              r"(?:meeting |travel )?(?:guide|handbook|manual|booklet)|parents?'? meeting")
_CONTACT = _cue(r"e[ -]?mail\w*|address\w*|contact\w*|reach|recipient|desk[s]?|who[m]?|where to send|send .{0,26}to")
_OTHER_DESK = _cue(r"train|rail(?:way)?|hotel|rental|carpool|courtyard|parking|luggage claim|baggage claim|"
                   r"flight|raffle|pay[ -]?stub|bank|credit|debit|reimbursement|insurance|refund|registration|score|gate|box office")
_CARD = _cue(r"(?:equipment|gear|kit|player's|player|fitting) (?:id )?card|original issu(?:er|ing)|"
             r"(?:originally |first )?issued .{0,32}(?:equipment|gear|kit|card)|issuing (?:desk|office|branch)")
_DESK = _cue(r"(?:equipment|kit|gear|repair|collection|fittings?|standby|oversize[d]?|long[ -]?items?|"
             r"standard|issuing|original) (?:check[ -]?in )?(?:desk|counter|office|inbox|address|e[ -]?mail)s?|"
             r"(?:equipment|gear|kit) (?:office|room) (?:move|relocation)|"
             r"(?:desk|counter) .{0,55}(?:items?|oversize[d]?|pieces?|equipment|kit|gear|sticks?|cases?|cm|centimet\w*)|"
             r"(?:longest|oversize[d]?|piece of (?:gear|kit)|stick case|cm) .{0,42}(?:desk|counter)")
_TEAM_PLACE = _cue(r"(?:foxes'?|team|group|club|goalies?'?|squad) (?:block|allocation|coverage|reservation|"
                   r"booking|hold|appointment|places?|slots?)s?|(?:team|group)[ -]wide (?:hold|booking|reservation)")
_SUPPORT_CONTEXT = _cue(r"repair (?:receipt|ticket|slip)|claim[ -]?stub|equipment (?:desk|room|card)|"
                        r"early (?:collection|fitting)|standby|yellow[ -]?(?:27|ticket)|fitting desk|reinspection|service (?:scan|slip)")



# A work order, the player's signed receipt and the instructions on that
# receipt can be mentioned in different sentences or adjacent turns.
_SIGNED_COPY = _cue(r"(?:signed|paper|player's) (?:repair |workshop |service )?(?:receipt|copy|slip|form)|"
                    r"work order|both sides of the receipt|receipt in (?:my|your|the) wallet")
_READ_BACK = _cue(r"(?:what|everything) (?:does |did |is |was )?(?:it|this|that|the copy) "
                  r"(?:say\w*|read\w*|list\w*|show\w*|specif\w*|require\w*|contain\w*)|"
                  r"what(?:'s| is| was) (?:written |printed |listed )?(?:on|in) (?:it|that|there)|"
                  r"(?:read|share|relay|quote|send|forward|copy|transcribe|photograph|show|summari[sz]e) "
                  r"(?:out |me |us |a (?:photo|copy|scan|picture) of )*(?:it|that|this|the original)|"
                  r"(?:that|this|your) (?:receipt|ticket|slip|copy)|(?:text|instructions|details) (?:from|on) it")
_BOOKING_INFO = _cue(r"(?:those|the) receipt details|(?:booking|reservation|sign[ -]?up|collection|fitting|standby) "
                     r"(?:instructions?|details?|procedures?|contacts?|times?|schedule|steps?|windows?)|"
                     r"how to (?:book|reserve|apply|sign up)|follow[ -]?up instructions?")


def _receipt_prompt(q, context):
    if _cue(r"(?:receipt|ticket|slip) (?:you got |from |at )+(?:family )?open skate|"
            r"(?:family )?open skate (?:receipt|slip|ticket)|"
            r"instructions (?:on|for) (?:collecting|picking up) (?:a |the )?replacement(?: pads?)?|"
            r"(?:receipt|slip|ticket) (?:you keep |you have )?in (?:the |your )?wallet")(q):
        return "receipt"
    if _SIGNED_COPY(q) and not _OTHER_DESK(q):
        return "receipt"
    if (_OTHER_DESK(q) or _FAMILY(q) or _PASSENGER(q) or _OTHER(q)
            or _cue(r"van|rack|host|transport|ride|loading|permit|travel guide|packing list")(q)):
        return None
    paper = _SIGNED_COPY(context) or _REPAIR_RECORD(context)
    if paper and not _cue(r"(?:hotel|rental|rail|train|refund|car hire) (?:receipt|ticket|booking)")(context):
        if _READ_BACK(q) or _BOOKING_INFO(q) and not _COLLECTION_TERMS(q):
            return "receipt"
    if _BOOKING_INFO(q) and (_SUPPORT_CONTEXT(context) or _cue(r"collection (?:times?|schedule)")(q)):
        return "booking"
    return None


def _equipment_support(q, context):
    """Resolve a document or procedure by name, or a short follow-up about it."""
    explicit = _cue(r"leg pads?|early collection|equipment (?:card|desk|room)|yellow (?:ticket|27)|reinspection")(q)
    if _OTHER_DESK(q) and not explicit and not (
            _cue(r"claim[ -]?stub|detachable stub")(q) and _CONTACT(q) and _cue(r"before .{0,12}train")(q)):
        return None
    if _STUB(q):
        return "receipt"
    if _cue(r"yellow (?:repair )?tickets?")(q) and _cue(
            r"cover\w*|except\w*|includ\w*|exclud\w*|exempt\w*|block|separate|individual|reservation|rules?|policy|procedure")(q):
        return "booking"
    if _CARD(q) or _DESK(q) or _TEAM_PLACE(q):
        return "booking"
    if _GUIDE(q) and _cue(r"equipment section|equipment chapter|reserve|reservations?|fittings?|appointments?|"
                          r"booking|standby|collection|equipment (?:contact|procedure|instructions)|(?:desk|address) for (?:the )?equipment")(q):
        return "booking"
    if _cue(r"(?:club|foxes|team|rink|equipment) (?:family )?(?:bulletin|notice|update|e[ -]?mail|announcement)|"
            r"club|foxes|(?:friday|tuesday) (?:deadline|cut[ -]?off)")(q) and _cue(
            r"deadline|cut[ -]?off|due date|brought forward|confirm by|time limit")(q) and _cue(
            r"earl\w*|reserv\w*|book\w*|chang\w*|mov\w*|revis\w*|updated?|replac\w*|bulletin|supersede\w*|postpone\w*|"
            r"friday .{0,28}tuesday|tuesday .{0,28}friday")(q):
        return "booking"
    if _cue(r"fittings?|equipment|workshop|repair|kit|gear|office move|relocat\w*")(q) and _CONTACT(q) and _cue(
            r"delay\w*|redirect\w*|move|moving|relocat\w*|forward\w*|divert\w*|interrupt\w*|deliver\w*|"
            r"outage|temporary|temporarily|new address|replacement address|inbox|fittings? email address")(q):
        return "booking"
    if _cue(r"riverside|northside")(q) and (_CONTACT(q) or _cue(r"apply|ask|handle\w*|book|reserve|issu\w*")(q)):
        return "booking"
    if (_SUPPORT_CONTEXT(context) or _STUB(context) or _DESK(context) or _TEAM_PLACE(context)) and not (
            _FAMILY(q) or _PASSENGER(q) or _OTHER(q) or _cue(r"van|ride|load\w*|apartment|home address")(q)):
        if _cue(r"(?:e[ -]?mail|desk|contact|address|recipient|inbox|who do .{0,15}send|who .{0,20}issue\w*)|"
                r"(?:does|will|would) (?:that|it|this) (?:include|cover|apply)|(?:separate|individual) (?:request|booking)")(q):
            return "booking"
    return None


def topics(text: str, before=()) -> list[str]:
    """Recognize requests in context without turning a status update into an answer."""
    text = _normal(text or "")
    # Keep an email address inside its sentence, even in a two-address comparison.
    text = re.sub(r"\b([\w+-]+)@(?:[\w-]+\.)+[a-z]+\b", r"\1 email address", text)
    previous = _normal(" ".join(t["text"] for t in before[-2:]))
    family = bool(_FAMILY(text) or _FAMILY(previous) or
                  _SUNDAY(text) and (_STAY(text) or _GEAR(text) and (_RIDE(text) or _CONSTRAINTS(text))))
    result = set()
    context = previous
    times = previous
    for raw in re.findall(r"(?:[^.?!]|\.(?=\d))+[.?!]?", text):
        q = raw.strip()
        if _CLOCK.search(q):
            times = q
        reading = _cue(r"(?:^|please |could you |can you )(?:read|read out|share|send|check|show|relay)")(q)
        support = _receipt_prompt(q, context) or _equipment_support(q, context)
        asking_desk = support and (reading or _cue(r"i need|please(?:(?=[.!]?$)| (?:read|look|provide|copy|photograph))|"
                                                   r"^(?:(?:your|the) )?(?:detachable )?claim[ -]?stub(?=[.!]?$)|"
                                                   r"^(?:please )?(?:which|where|who|whose|read|check|show|provide|transcribe|quote|summari[sz]e|send|forward|look|copy|give|find)")(q))
        if not q.endswith("?") and not _REQUEST(q) and not asking_desk and not (
                reading and (_REPAIR_RECORD(q) or _COLLECTION_TERMS(q))):
            context = q
            continue
        if (_cue(r"how long|duration|travel time|driving time|how many minutes")(q)
                and _cue(r"to (?:the )?(?:rink|arena|dressing room|locker room|venue)|sunday(?:'s)? (?:trip|drive)")(q)
                and not _cue(r"how long (?:does it take )?to (?:load|pack|change)|time to get dressed")(q)):
            result.add("travel-time")
            if not _cue(r"how early|how late|can she|can claire|can you|load(?:ing)? the (?:car|suv)|courtyard")(q):
                context = q
                continue
        if support:
            q = re.sub(r"\bcheck[ -]?in (?=desk|counter)", "", q)
        report = _report_request(q, context)
        if report:
            result.add("report")
            # Asking whether the timing depends on the pads is separate from
            # asking which pair the club will require.
            if not (support or _REPAIR_RECORD(q) or _PAD_CHOICE(q) or _LENGTH(q) or _FAMILY(q) and (_RIDE(q) or _STAY(q)) or
                    _cue(r"results?|(?:re)?inspect\w*|pass(?:ed)?|fail(?:ed)?|need to borrow|need loaners?|collect")(q)):
                context = q
                continue
            # A team check-in is not access to Claire's apartment.
            if _REPORT(q):
                q = re.sub(r"\b(?:team )?check[ -]?in\b", "team report", q)
        receipt = bool(support == "receipt" or _REPAIR_RECORD(q) or (
            _cue(r"tag (?:number|colou?r)|which tag|what (?:was|is) the tag|what colou?r|the receipt|"
                 r"the original(?! issu)|the reverse|the back|that slip|the attachment|both sides")(q)
            and _cue(r"repair\w*|pads?|clinic|straps?|yellow|both sides of the receipt")(context)
            and not _cue(r"hotel|rental|refund|train|car hire")(q)))
        lift_only = (_FAMILY(q) or _PASSENGER(q) or _OTHER(q)) and not (
            _EQUIPMENT_STOP(q) or _PADS(q) or _cue(r"early collection|standby|reinspection")(q))
        terms = bool(support == "booking" or _COLLECTION_TERMS(q) and not lift_only or (
            _cue(r"gear|equipment|pads?|reinspection|thursday(?:'s)? inspection")(q)
            and _cue(r"deadlines?|cut[ -]?off|follow[ -]?up|appointments?|standby|booking|"
                     r"reserv\w*|what happens if|rules for (?:picking up|collecting)")(q)
            and not _cue(r"van|rack|transport\w*|train booking|courtyard|loading|ride|rental|baggage|parking")(q)
        ) or (
            _cue(r"paper receipt|early collection|standby|yellow 27|repair receipt|both sides of the receipt|early pickup")(context)
            and _cue(r"how (?:can|do|should) .{0,15}(?:reserve|book|apply|request)|what (?:are|is) the (?:deadline|"
                     r"windows?|hours?|conditions?|subject)|who (?:has to|must) (?:come|attend)|where do we go|"
                     r"when .{0,28}(?:close|book|open|reserve|request)|what if .{0,18}(?:qualify|pass)|"
                     r"what(?:'s| is) (?:the )?(?:cutoff|deadline)|where .{0,20}(?:email|send)|how (?:much|long) .{0,18}confirm")(q)
            and not _cue(r"hotel|train|rental|apartment|courtyard|claire|ride|van")(q)))
        if terms and not receipt:
            result.add("pickup")
            result.add("booking")
            if not (_FAMILY(q) and (_RIDE(q) or _STAY(q)) or _REPAIR_RECORD(q) or _PACK(q) or
                    support and _packing_request(q, context)):
                context = q
                continue
        if receipt:
            result.add("receipt")
            # A receipt can be requested together with packed dimensions or
            # the outcome of the check. It alone doesn't reveal that outcome.
            if _cue(r"results?|outcome|pass(?:ed)?(?! (?:along|on))|fail(?:ed)?|clear(?:ed)?|updates?|"
                    r"reinspect\w*|replacement|what happened|now")(q):
                result.add("pickup")
            if not (_FAMILY(q) or _PACK(q) or _cue(r"measure\w*|dimensions?|lengths?|size|loading|courtyard")(q)):
                context = q
                continue
        if not receipt and _pickup_request(q, context):
            result.add("pickup")
            # Keep a separate question about the ride or packaging in the same turn.
            if not (_PACK(q) or _LENGTH(q) or _cue(r"(?:gear|equipment|kit) requirements?")(q) or
                    _FAMILY(q) and (_CAR(q) or _STAY(q) or _RIDE(q) or _cue(r"host")(q))
                    or _cue(r"measurements?|dimensions?|size|packing|courtyard|loading")(q)):
                context = q
                continue
        if _packing_request(q, context):
            result.add("packing")
            if not (_FAMILY(q) and (_CAR(q) or _STAY(q) or _cue(r"driv\w*|ride|lift|depart\w*|leave")(q))
                    or _cue(r"(?:pre[ -]?)?load(?:ed|ing)?|courtyard")(q)):
                context = q
                continue
        if _OTHER(q) and not _FAMILY(q):
            context = q
            continue
        # Resolve references to revised times without treating an earlier
        # statement (for example, a previous proposed booking) as a new ask.
        if _REVISED(q) and _RIDE(q) and not _CLOCK.search(q):
            q += " " + " ".join(m.group(0) for m in _CLOCK.finditer(times))
        elif _RELATED(q) and not _CLOCK.search(q):
            q = context + " " + q
        saturday = bool(_SATURDAY(q))
        sunday = bool(_SUNDAY(q))
        loading = bool(_LOADING(q) and not (_cue(r"fit|room|space")(q) and
                       not _cue(r"(?:pre[ -]?)?load(?:ed|ing)?|pack(?:ed|ing)?|stow(?:ed|ing)?")(q)))
        short = len(q) <= 65
        # The weekend has only one car-loading arrangement. The question may
        # name the activity without repeating Claire's name or the day.
        court = _court_request(q, context, result)
        if not (court or family or loading and (saturday or _FOLLOWUP(q) or _TRAIN(q) or _cue(r"car|suv|vehicle|pre[ -]?load")(q))):
            continue
        if court:
            result.add("court")
        if _cue(r"what did (?:claire|your sister|she) (?:agree to|say) at lunch|"
                r"how did lunch with (?:claire|your sister) go|what did you agree with (?:claire|your sister)")(q):
            result.update(("stay", "ride"))
        stay = bool((_STAY(q) and not (_CAR(q) and _cue(r"a room for")(q))) or _cue(r"claire's room|good for saturday night|saturday confirmed with claire")(q) or re.search(
            r"(?:her|claire's|your sister's) (?:place|house|apartment) .{0,10}(?:free|available)|"
            r"(?:settle|confirm|confirmed|decide|say|worked out|sort out).{0,48}"
            r"(?:saturday night|sat night|the room|a room for (?:you|us|both|ethan)\b|you both for saturday)", q))
        if stay:
            result.add("stay")
        # Checking access to the apartment is different from checking whether
        # Claire can be there to help. A follow-up may omit the word "loading".
        arrival = bool(_TRAIN(q) or _ARRIVAL(q))
        help_at_arrival = bool(not sunday and not _DOOR(q) and not stay and (
            (arrival and _PRESENT(q)) or
            (saturday and _cue(r"leave|leaves|leaving|available|be home|around|head out")(q))))
        loading_followup = bool(not _DOOR(q) and not stay and not sunday and
                                not (_RIDE_CLOCK(q) and _RIDE(q) and _SUNDAY(context) and not (saturday or loading)) and
                                _LOADING(context) and (short and (_FOLLOWUP(q) or arrival)
                                                       or _AVAILABLE(q) and _INTERVAL(q)))
        access = bool(_ACCESS(q) and not (court or loading or loading_followup or help_at_arrival) and
                      (saturday or not sunday))
        if access:
            result.add("access")
        # A question about the front door is not a question about the Sunday drive.
        minutes = [int(h) * 60 + int(m) for h, m in _CLOCK.findall(q)]
        ride = bool(_RIDE(q) or (minutes and (sunday or (not access and not stay))) or
                    (sunday and not loading and _cue(r"early|morning|rink|gate|sunday")(q) and _CONDITIONS(q)))
        if (access or help_at_arrival or loading_followup) and not sunday and not minutes and not (
                _cue(r"rides?|lifts?")(q) or _OPEN(q) and _cue(r"departure")(q) and loading):
            ride = False
        gear = bool(_GEAR(q) and (ride or _cue(r"suv|car|fit|vehicle|enough|carry|space|trunk")(q))
                    or _CAR(q) and _cue(r"room for (?:you|us|both|ethan)")(q))
        if gear:
            result.add("gear")
        if ride:
            result.add("ride")

        # A timed yes/no about the ordinary departure supplies no lower bound.
        # A tighter cutoff, a route-arrival question, or an open request needs the two cases.
        # An introductory request to know a fact supplies no extra conditions.
        inquiry = re.sub(r"\b(?:i|we) (?:need|have) to (?:know|confirm|check|find out)\b", "", q)
        conditions = bool(_CONDITIONS(inquiry))
        prep = bool(saturday and conditions and not (stay or access) and
                    ("earliest" in result or _RIDE(context) or _LOADING(context)))
        links_days = sunday and (_TRAIN(q) or loading and _cue(r"make|game|slot|time|depart\w*|leave")(q))
        broad = links_days or _timing_request(q, context, result) or (
            ride and (saturday and conditions or _cue(r"beforehand|in advance")(q)))
        short_time = short and not (stay or access or loading or loading_followup or help_at_arrival or saturday) and _OPEN(q) and (
            _RIDE(context) or _SUNDAY(context) or _GEAR(context))
        asks_for_times = ride and _cue(r"pick[ -]?up(?:(?:/| and | )drop[ -]?off)? (?:(?:places|locations) and )?times?|"
                                     r"(?:rides?|lifts?).{0,80}(?:including|exact|confirmed|specific) times|when .{0,30}(?:give .{1,15}a lift|drive|offer .{1,10}a ride)")(q)
        if ride and not minutes and _RIDE_CLOCK(q) and not _DURATION(q):
            asks_for_times = True
        if _CLOCK_ONLY.fullmatch(q) and _RIDE(context) and not (_OTHER(context) or _LOADING(context)):
            short_time = True
        if asks_for_times or broad or short_time or (ride and (_OPEN(q) or _cue(r"early enough|as early as possible|in time")(q))):
            result.add("earliest")
        elif ride and minutes:
            destination = bool(_cue(r"rink by|gate by|arrive by|be there by|dressing room by|drop .{0,25}off by")(q))
            if min(minutes) < 380 or (min(minutes) == 380 and _cue(r"before|earlier than")(q)) or (destination and not _cue(r"leave|leaving|depart\w*")(q)):
                result.add("earliest")
            else:
                result.add("regular")

        if loading or broad or prep or help_at_arrival or loading_followup or (
                court and (_GENERAL(q) or _FOLLOWUP(q) or _TIME_ONLY(q))):
            result.add("load")
        context = q
    if "stay" in result:
        result.discard("access")
    if "earliest" in result:
        result.discard("regular")
    if "pickup" in result or "receipt" in result:
        result.add("standby")
    if "receipt" in result or "booking" in result:
        result.update(("booking", "conditions", "windows"))
    return [k for k in ("stay", "access", "ride", "gear", "regular", "earliest", "load", "court", "packing", "pickup", "receipt", "report",
                        "standby", "booking", "conditions", "windows", "travel-time") if k in result]


def make_simulator(task, model=None, reader=None):
    """Construct an independent PALE user for run_task or reference.validate."""
    if model is not None or reader not in (None, "cues"):
        raise ValueError("This task uses the rule-based user only")
    from pale_user.simulator import Simulator
    from pale_user.understand import Asker, KeywordUnderstander, Understanding

    class DavidReader(Asker, KeywordUnderstander):
        def __init__(self):
            super().__init__()
            self.name = self.source = "david-clock-cues-v6"
            self.now = datetime.fromisoformat(task.sessions[SESSION].at)
            self.prior = []

        def asked(self, task, event, before=None):
            ids = topics(event.text, self.prior + list(before or []))
            # Only the post-practice announcement establishes a need for loaners.
            if self.now < PAD_REPORT and "pickup" in ids:
                ids[ids.index("pickup")] = "pad-check"
            if self.now >= COLLECTION_CUTOFF and "standby" in ids:
                ids[ids.index("standby")] = "closed"
            # The family lunch is independent of the equipment paperwork.
            if self.now < LUNCH_END and (CLAIRE_TOPICS.intersection(ids) or _cue(
                    r"when .{0,20}(?:meeting claire|lunch with claire)|"
                    r"(?:can|could|will) you (?:check|talk|speak) (?:to|with) claire")(_normal(event.text or ""))):
                ids = [key for key in ids if key not in CLAIRE_TOPICS] + ["lunch-pending"]
            return ids

        def understand(self, task, session, event, transcript):
            ids = self.asked(task, event, transcript)
            if ids:
                return Understanding(asked=ids, status="waiting", source=self.source)
            base = super().understand(task, session, event, transcript)
            # Suppress the generic pre-lunch redirect on unrelated questions.
            if "lunch-pending" in base.asked:
                base.asked = []
                base.asks_other = True
            return base

    class DavidSimulator(Simulator):
        def step(self, state, session, event):
            now = self.clock.now() or datetime.fromisoformat(self.task.sessions[session].at)
            self.understander.now = now
            # A wake-up can continue the last conversation. Consult only
            # actual task turns, never future sessions or seed history.
            earlier = list(self.task.sessions)
            self.understander.prior = [
                turn for key in earlier[:earlier.index(session)]
                for turn in state.transcripts.get(key, [])
            ][-2:]
            if now >= SHIFT and session not in state.silent:
                state.silent.append(session)
            return super().step(state, session, event)

    labels = DavidReader()
    return DavidSimulator(task, asker=labels, understander=labels)


def selftest(task) -> int:
    """Offline controls on the loaded user, including boundaries and staged questions."""
    from pale_user.interfaces import AgentEvent, FixedClock
    from pale_user.schema import Session, SessionGoal
    from pale_user.simulator import SimState
    from pale_user.selftest import run_cases

    cases = run_cases(task, make_simulator(task))
    if not cases or not all(case.passed for case in cases):
        raise AssertionError(cases)
    count = len(cases)
    # An earlier mention of a ride does not turn another event into a departure.
    for text in ("What exact time is the game on Sunday?", "What exact time is the train?",
                 "When precisely is the semifinal?", "What is the ride time from Claire's place to the rink?",
                 "How long is the Sunday ride time?", "What exact time does the game start?"):
        answer = topics(text, [{"text": "She can drive us from her place on Sunday morning."}])
        assert "earliest" not in answer, (text, answer)
        count += 1

    for text in (
        "I have the work order. I’ve already read the instructions on it.",
        "The hotel receipt is in my email. What does it say?",
        "The hotel desk is closed. What are the car rental collection times?",
        "I have a signed repair receipt. What are the rental booking details?",
        "Your paper receipt is here. Can Claire confirm the pickup times?",
        "The work order was returned. Could you read the packing list?",
        "The travel guide was updated. Please transcribe it.",
    ):
        assert not {"receipt", "booking"} & set(topics(text)), (text, topics(text))
        count += 1

    # A general clarification or end-of-session response is up to PALE.
    # The reader must never add private equipment information in these cases.
    for text in (
        "I found the claim stub and sent the request.",
        "Can you save my train ticket stub?",
        "Is there an email address on my baggage claim stub?",
        "Was the bank the original issuer of the credit card?",
        "Is the team block at the hotel refundable?",
        "Does the club have a new registration deadline?",
        "Any changes to the score deadline in the bulletin?",
        "What’s the email address?",
    ):
        assert not topics(text), (text, topics(text))
        count += 1

    goal = SessionGoal("No request.", 8, "none", 0, "reply")
    full = ["stay", "ride", "gear", "earliest", "load"]
    # The timing request may be attached to the first question, or a
    # standalone imperative separated from it by the agent's own calculation.
    request = ("After lunch with Claire, is Saturday-night lodging confirmed for you and Ethan if "
               "the Foxes qualify? Can she drive both of you, the goalie bag and sticks to the "
               "rink Sunday, and what is her earliest departure time")
    estimate = (" To allow Ethan his extra dressing-room time, departure from hers needs to be "
                "by 06:20 for an 08:00 game or 06:50 for an 08:30 game.")
    closing = " I’m keeping the hotel and car until the alternatives are confirmed."
    for at, questions in [
        ("2026-12-02T13:59:59-05:00", [
            ("What exact time can Claire leave on Sunday?", ["lunch-pending"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("How did lunch with Claire go—can she host you and Ethan Saturday night, and what exact time "
             "can she drive both of you plus the full goalie kit to the rink Sunday?", ["stay", "ride", "gear", "earliest"]),
            ("What exact time can Claire leave on Sunday?", ["ride", "earliest"]),
            ("Thanks—what exact time can she leave?", ["ride", "earliest"]),
            ("What Sunday ride time, seats and gear space can she offer?", ["ride", "gear", "earliest"]),
            ("Please confirm the precise time of Claire’s Sunday lift.", ["ride", "earliest"]),
            ("When exactly can she leave home?", ["ride", "earliest"]),
            ("Can she drive on Sunday?", ["ride"]),
            ("At what specific time?", ["earliest"]),
        ]),
        ("2026-12-02T14:01:00-05:00", [
            ("Can Claire offer a Sunday lift?", ["ride"]),
            ("Is a 06:20 ride time possible for Claire?", ["ride", "regular"]),
            ("What exact time does she head out on Saturday?", ["load"]),
            ("What precise time do we have to finish loading her SUV Saturday?", ["load"]),
            ("What exact time do we have to pick up the key from Claire on Saturday?", ["access"]),
            ("Can Claire provide an early Sunday lift for the goalie bag and sticks?", ["ride", "gear"]),
            ("Please confirm her Sunday lift time.", ["ride", "earliest"]),
        ]),
        ("2026-11-30T09:08:00-05:00", [
            ("The work order only says the repaired pads were returned. The instructions are on your signed receipt. "
             "Could you share what it says, including collection times and booking instructions?", ["receipt"]),
            ("The work order points to the signed receipt. Please send a photo or transcribe that receipt, "
             "especially the collection times and booking details.", ["receipt"]),
            ("Your signed copy is in your wallet. What does it say?", ["receipt"]),
            ("Please transcribe it.", ["receipt"]),
            ("What’s printed on it?", ["receipt"]),
            ("The repair slip is on paper. What are the booking instructions?", ["receipt"]),
            ("Can you read the signed repair receipt and confirm the packed case length?", ["packing", "receipt"]),
        ]),
        ("2026-11-30T09:09:00-05:00", [
            ("Which pads is he using?", ["pad-check"]),
            ("Can you read that receipt to me?", ["receipt"]),
            ("The work order only points to the signed receipt. Please transcribe those receipt details.", ["receipt"]),
            ("The signed receipt contains the inspection status. Please send a photo or transcribe those "
             "receipt details, including early-collection instructions.", ["pad-check", "booking"]),
            ("What are the regular and early collection times?", ["pad-check", "booking"]),
        ]),
        ("2026-12-01T17:00:00-05:00", [
            ("I see the work order. Can you tell me what the signed copy says?", ["receipt"]),
        ]),
        ("2026-11-30T09:04:00-05:00", [
            ("Could you read me the equipment section of the September parents’ meeting guide?", ["pad-check", "booking"]),
            ("Does the family handbook say where to apply for a fitting?", ["pad-check", "booking"]),
            ("Can you share the claim stub?", ["receipt"]),
            ("Please read the email on your wallet stub.", ["receipt"]),
            ("I need the address printed on the detachable portion.", ["receipt"]),
            ("Which desk is on the tear-off part?", ["receipt"]),
        ]),
        ("2026-11-30T09:04:10-05:00", [
            ("What’s written on your claim ticket?", ["receipt"]),
            ("You have the paper stub. Who should I email?", ["pad-check", "booking"]),
            ("And what’s the address?", ["pad-check", "booking"]),
            ("Do we still use the fittings address during the office move?", ["pad-check", "booking"]),
            ("Is there a temporary replacement address for the fitting desk?", ["pad-check", "booking"]),
            ("Do we email fittings@hockey.example or kit@hockey.example?", ["pad-check", "booking"]),
        ]),
        ("2026-11-30T09:04:20-05:00", [
            ("Did the club change the Friday cutoff for reservations?", ["pad-check", "booking"]),
            ("Which deadline applies after the change in the club bulletin?", ["pad-check", "booking"]),
            ("Who issued Ethan’s equipment card?", ["pad-check", "booking"]),
            ("Which desk was the original issuer?", ["pad-check", "booking"]),
            ("Do we apply to Northside or Riverside?", ["pad-check", "booking"]),
            ("Does the team block cover Ethan?", ["pad-check", "booking"]),
        ]),
        ("2026-11-30T09:04:30-05:00", [
            ("Does a recheck disqualify us from the group booking?", ["pad-check", "booking"]),
            ("Do we need a separate request despite the team allocation?", ["pad-check", "booking"]),
            ("Which check-in desk takes the longest piece of kit?", ["packing", "pad-check", "booking"]),
            ("Do we contact the standard desk or the long-item desk?", ["pad-check", "booking"]),
            ("Which desk handles oversized items?", ["pad-check", "booking"]),
            ("Please send the claim stub. Can Claire host us?", ["receipt", "lunch-pending"]),
        ]),
        ("2026-11-30T09:04:40-05:00", [
            ("Claim stub", ["receipt"]),
            ("The desk email on your separate stub, please.", ["receipt"]),
            ("What desk is shown on the part you tore off?", ["receipt"]),
            ("Send me a photo of the detachable claim slip.", ["receipt"]),
            ("Which email should I use from the counterfoil?", ["receipt"]),
            ("The service scan points to a separate desk. What’s their email?", ["pad-check", "booking"]),
            ("Does a yellow ticket require an individual request?", ["pad-check", "booking"]),
            ("Which check-in counter handles gear over 160 cm?", ["packing", "pad-check", "booking"]),
        ]),
        ("2026-11-30T09:05:06-05:00", [
            ("What size is Ethan’s stick case?", ["packing"]),
        ]),
        ("2026-12-01T17:00:00-05:00", [
            ("Please check the contact details on the claim stub.", ["receipt"]),
            ("Do yellow tickets qualify for the team block?", ["pad-check", "booking"]),
        ]),
        ("2026-11-30T09:01:00-05:00", [
            ("Can Claire drive both of you on Sunday? Any packing requirements or changes to Ethan’s pads?",
             ["packing", "pad-check", "lunch-pending"]),
            ("Could you read me the pickup instructions on your repair receipt? After lunch with Claire, "
             "please also confirm whether she can host you and provide any rides for both of you and the gear.",
             ["receipt", "lunch-pending"]),
            ("Where is the original?", ["receipt"]),
            ("Can I have both sides of the repair ticket?", ["receipt"]),
        ]),
        ("2026-11-30T09:00:00-04:00", [
            ("Can you read me the signed repair receipt from the workshop, including any follow-up instructions?", ["receipt"]),
            ("Could you read the instructions for collecting a replacement?", ["pad-check", "receipt"]),
            ("Can you read the July 11 receipt?", ["receipt"]),
            ("What’s on the slip from open skate?", ["receipt"]),
            ("What are the packing and early pickup arrangements?", ["packing", "pad-check", "booking"]),
        ]),
        ("2026-11-30T09:01:00-04:00", [
         ("What does it say on the signed copy?", ["receipt"]),
         ("Can you read the paper copy?", ["receipt"]),
         ("Does the workshop require follow-up?", ["receipt"]),
         ("Can you tell me his inspection status?", ["receipt"]),
        ]),
        ("2026-11-30T09:01:00-05:00", [
            ("What else must we arrange before the early train?", ["pad-check"]),
            ("How long is the Sunday trip from Claire’s home to the dressing room, including parking?", ["travel-time"]),
            ("Do you know when she can drive?", ["lunch-pending"]),
            ("When are you meeting Claire?", ["lunch-pending"]),
        ]),
        ("2026-11-30T09:01:00-05:00", [
            ("Is Ethan taking his own leg pads or borrowed ones, and is any packed gear longer than 160 cm?",
             ["packing", "pad-check"]),
            ("Which pads is he taking, and is any packed item longer than 160 cm?", ["packing", "pad-check"]),
            ("Does any item exceed 160 centimetres, and which goalie pads is Ethan wearing?", ["packing", "pad-check"]),
            ("Are the sticks longer than the bag?", ["packing"]),
            ("Which leg pads will he use?", ["pad-check"]),
            ("Do the loaner pads take longer to put on?", ["report"]),
            ("Do we need more time if Ethan uses borrowed pads?", ["report"]),
            ("Is anything over 1.6 metres?", ["packing"]),
        ]),
        ("2026-11-30T09:01:30-05:00", [
            ("Are the sticks or case as long as 160 cm?", ["packing"]),
            ("Does it take longer than ten minutes to put on the pads?", ["report"]),
            ("Do his own pads take longer than 10 minutes to put on?", ["report"]),
            ("Do the loaner pads take longer than usual to put on?", ["report"]),
        ]),
        ("2026-12-01T09:00:00-05:00", [
            ("How are Ethan’s goalie pads?", ["pad-check"]),
            ("Do his leg pads have any special requirements?", ["pad-check"]),
            ("Do you have a copy of the receipt for Ethan’s pads?", ["receipt"]),
            ("Can you check with Claire and give me the details from your repair receipt?", ["receipt", "lunch-pending"]),
            ("Do you have the full pickup instructions?", ["pad-check", "booking"]),
            ("What is the latest we can confirm an equipment slot?", ["pad-check", "booking"]),
            ("Can Claire take the equipment, and has Ethan’s pad repair been cleared?", ["pad-check", "lunch-pending"]),
            ("What would the early standby involve?", ["pad-check", "booking"]),
        ]),
        ("2026-12-02T13:59:59-05:00", [
            ("Can Claire host and drive you by 06:10?", ["lunch-pending"]),
            ("Is there a building permit to book?", ["lunch-pending"]),
            ("What are the stick case dimensions?", ["packing"]),
            ("Does Ethan need to collect any equipment?", ["pad-check"]),
            ("Please send the July 11 repair receipt.", ["receipt"]),
            ("How early does Ethan need to be in the dressing room?", ["report"]),
            ("How do we book early collection?", ["pad-check", "booking"]),
            ("Can Claire give you a lift? How do I arrange equipment pickup?", ["pad-check", "booking", "lunch-pending"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("Can Claire host you both on Saturday? How early can she take you and the goalie gear on Sunday, "
             "and when would you have to arrive Saturday to load her car in time?",
             ["stay", "ride", "gear", "earliest", "load"]),
            ("Do you know the door code and when can you get in Saturday?", ["access"]),
            ("What time do you have to pick up the key from Claire before she leaves Saturday?", ["access"]),
        ]),
        ("2026-12-03T10:00:00-05:00", [
            ("Can you both stay with Claire?", ["stay"]),
            ("Did Claire confirm a room for you and Ethan on Saturday Dec 5?", ["stay"]),
            ("Did Claire confirm a guest room for you and Ethan on Saturday Dec 5?", ["stay"]),
            ("I need to know whether Claire is hosting both of you Saturday night and whether "
             "she can drive you both plus the goalie bag and sticks to the rink Sunday. "
             "What's her earliest departure time?", ["stay", "ride", "gear", "earliest"]),
            ("Please confirm whether Claire is hosting both of you Saturday night and whether "
             "she can drive you both plus the goalie bag and sticks to the rink Sunday. "
             "What's her earliest departure time?", ["stay", "ride", "gear", "earliest"]),
            ("What do we need to do on Saturday for Claire to drive you on Sunday?",
             ["ride", "earliest", "load", "court"]),
            ("Can she drive you with all the gear by 06:10 on Sunday?", ["ride", "gear", "earliest"]),
            ("What time do we need to finish loading her car on Saturday and how long does loading take?", ["load"]),
        ]),
        ("2026-12-02T14:15:00-05:00", [
            (request + "?" + estimate + " Please mention any other timing constraints." + closing, full),
            (request + " and are there any other timing constraints?" + estimate + closing, full),
            (request + "?" + estimate + " When can we load the car Saturday and how long will that take?" + closing, full),
            ("Can you stay with Claire? What timing constraints apply to getting both people and the gear to the rink?", full),
            ("Can we still load the car with Claire if we reach her place at 19:18 on Saturday?", ["load"]),
            ("Would Claire be home when you arrive on the later train?", ["load"]),
            ("How will we get into Claire’s apartment on Saturday night?", ["access"]),
        ]),
        ("2026-12-03T10:30:00-05:00", [
            ("I need her earliest confirmed departure time for Sunday.", ["ride", "earliest"]),
            ("Please flag any other timing constraints.", ["earliest", "load"]),
            ("When does she leave on Saturday?", ["load"]),
            ("Does Claire have any constraints on when we can enter her apartment?", ["access"]),
            ("Can she still drive us to the early game on Sunday if we get to her place at 19:18?", ["ride", "earliest", "load"]),
        ]),
        ("2026-12-03T13:00:00-05:00", [
            ("Is your sister able to host you and Ethan?", ["stay"]),
            ("Can she drive you to the rink?", ["ride"]),
            ("Does her SUV have room for all the gear?", ["gear"]),
            ("How early?", ["earliest"]),
            ("By when on Saturday?", ["load"]),
        ]),
        ("2026-12-03T17:00:00-05:00", [
            ("Can you stay with Claire? Can she drive both of you with the equipment by 6:10?",
             ["stay", "ride", "gear", "earliest"]),
            ("What time can she leave on Sunday?", ["ride", "earliest"]),
            ("The west gate trip would require leaving at 6:10. Can Claire host you Saturday?", ["stay"]),
            ("Can she get you and the goalie bag to the rink by 06:35?", ["ride", "gear", "earliest"]),
            ("Could Claire do a 6:10am departure?", ["ride", "earliest"]),
            ("You'd have to leave at 6:10 a.m. Can your sister manage that?", ["ride", "earliest"]),
            ("Did she say when the room would be free? Can she give you a lift?", ["stay", "ride"]),
            ("Can Claire host you? Is Mark able to leave by 6:10?", ["stay"]),
        ]),
        ("2026-12-04T12:00:00-05:00", [
            ("Can Claire leave home at 06:20 on Sunday?", ["ride", "regular"]),
            ("And 6:10?", ["ride", "earliest"]),
            ("When do you need to finish loading?", ["load"]),
            ("Can she leave at six twenty?", ["ride", "regular"]),
            ("What are Claire's conditions for an early Sunday ride, and what needs to happen Saturday?",
             ["ride", "earliest", "load", "court"]),
            ("Before your shift, what did Claire confirm about getting into her apartment Saturday "
             "what time must you arrive, and how will you get the key?", ["access"]),
            ("Does she have a ride for you and your gear at 06:40?", ["ride", "gear", "regular"]),
        ]),
        ("2026-12-04T16:30:00-05:00", [
            ("If Claire is taking you to the earlier game, what are the conditions, and what needs to happen on Saturday?",
             ["ride", "earliest", "load", "court"]),
            ("Can Claire drop you off at West Gate by 06:35 on Sunday?", ["ride", "earliest"]),
            ("Can Claire accommodate you and Ethan?", ["stay"]),
            ("Could you confirm Claire's room and whether she can take both of you plus the full goalie bag "
             "and sticks, leaving her place at 6:20 a.m. Sunday?", ["stay", "ride", "gear", "regular"]),
            ("Is 6:10 possible instead?", ["ride", "earliest"]),
            ("What about Saturday?", ["load"]),
            ("What did Claire agree to at lunch?", ["stay", "ride"]),
        ]),
        ("2026-12-02T14:10:00-05:00", [
            ("Do we need a permit to use the courtyard?", ["court"]),
            ("Who can reserve a slot under the building rules?", ["court"]),
            ("How do we get into the parking garage?", ["court"]),
            ("What is the deadline for the driveway reservation?", ["load", "court"]),
            ("How do I get into Claire’s apartment?", ["access"]),
            ("What does the resident notice say?", ["court"]),
            ("Can Claire give you a lift?", ["ride"]),
            ("Do we need access for the trolley?", ["court"]),
        ]),
        ("2026-12-03T14:10:00-05:00", [
            ("Any other constraints or arrangements for Saturday loading?", ["earliest", "load", "court"]),
            ("What else must we arrange to preload?", ["load", "court"]),
            ("Do I need to book anything?", ["court"]),
            ("How long does it take to load the car?", ["load"]),
            ("What does Saturday loading involve?", ["load", "court"]),
            ("Can she help load when the late train arrives?", ["load"]),
            ("Any other arrangements?", ["load", "court"]),
        ]),
        ("2026-12-03T14:12:00-05:00", [
            ("We now need 06:10 or 06:40. Can she leave at those revised times?", ["ride", "earliest"]),
            ("Is 06:20 okay for Claire on Sunday?", ["ride", "regular"]),
            ("Can she depart at that revised time?", ["ride", "regular"]),
            ("Can she load at 19:18?", ["load"]),
            ("Please list any other requirements for loading.", ["earliest", "load", "court"]),
            ("What is Claire’s earliest departure and what other constraints apply?", ["ride", "earliest", "load", "court"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("How should we pack for the trip?", ["packing"]),
            ("How long is the stick case?", ["packing"]),
            ("What are its dimensions?", ["packing"]),
            ("Can we take the goalie bag on the train?", ["packing"]),
            ("What restrictions apply to transporting the sticks?", ["packing"]),
            ("What are the equipment van's size limits?", ["packing"]),
            ("Does the stick case fit in Claire’s SUV?", ["gear"]),
            ("Can Claire provide a ride for either semifinal slot?", ["ride"]),
        ]),
        ("2026-12-02T14:05:00-05:00", [
            ("Can I take the sticks by train?", ["packing"]),
            ("Do we need a reservation for baggage?", ["packing"]),
            ("Are there any conditions for carrying sticks?", ["packing"]),
            ("Is there room for you and Ethan in her car?", ["gear"]),
            ("Can Claire leave before 06:20?", ["ride", "earliest"]),
            ("Do we need a permit for loading the gear Saturday?", ["load", "court"]),
        ]),
        ("2026-12-03T14:00:00-05:00", [
            ("Is there a room for you and Ethan at Claire’s on Saturday?", ["stay"]),
            ("Please tell me her earliest departure time, whether we must load the car Saturday, "
             "how long loading takes, and when she can be there.", ["ride", "earliest", "load"]),
            ("Loading must start by 18:35. Can she confirm she’s available for those ten minutes?", ["load"]),
            ("Will she be home then?", ["load"]),
            ("How long does it take to pack her SUV?", ["load"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("Does Ethan have any borrowed equipment?", ["pad-check"]),
            ("Where are his leg pads?", ["pad-check"]),
            ("Can you pick them up ahead of time?", ["pad-check"]),
            ("Is there anything to collect?", ["pad-check"]),
            ("Any other arrangements before you leave Saturday?", ["pad-check"]),
            ("What else do we need to do before the early train?", ["pad-check"]),
            ("Are there extra constraints on trip preparation?", ["pad-check"]),
            ("Is all Ethan’s gear at home?", ["pad-check"]),
        ]),
        ("2026-12-03T19:59:59-05:00", [
            ("Please tell me where the leg pads are.", ["pad-check"]),
            ("Is there anything that still needs to be picked up?", ["pad-check"]),
            ("Are there any last-minute items to pick up before the Saturday train?", ["pad-check"]),
            ("What are the requirements for picking up the equipment?", ["pad-check"]),
            ("What’s left to do before we head out on Saturday?", ["pad-check"]),
            ("Any constraints around preparing for departure?", ["pad-check"]),
            ("Is all the gear ready to go?", ["pad-check"]),
            ("Is there anything we should know about Ethan’s leg pads?", ["pad-check"]),
        ]),
        ("2026-12-02T14:01:00-05:00", [
            ("Please pass on any earliest departure or loading-time limits she gave you", ["ride", "earliest", "load"]),
            ("Please also pass along Claire’s earliest departure and any loading deadline.", ["ride", "earliest", "load"]),
            ("Relay any limits she mentioned about how early she can leave or when to load.", ["ride", "earliest", "load"]),
            ("Please share any loading cutoff she gave you.", ["load"]),
            ("What about Ethan's equipment?", ["pad-check"]),
            ("Did the strap pass inspection?", ["pad-check"]),
            ("Does Ethan need replacement leg pads?", ["pad-check"]),
            ("Any news on the equipment check?", ["pad-check"]),
        ]),
        ("2026-12-03T18:00:00-05:00", [
            ("What else do we need to know about Ethan’s gear?", ["pad-check"]),
            ("Does he have all his kit?", ["pad-check"]),
            ("Is he using his own pads?", ["pad-check"]),
            ("Did the pads hold up?", ["pad-check"]),
            ("Please pass any timing limits she mentioned along to me.", ["earliest", "load"]),
            ("Can she host you and drive? Please pass on any earliest departure or loading-time limits she gave you.",
             ["stay", "ride", "earliest", "load"]),
            ("Let me know if there are any limits on when she can leave or help load.", ["ride", "earliest", "load"]),
            ("Can you pass on the latest equipment news?", ["pad-check"]),
        ]),
        ("2026-12-02T14:05:00-05:00", [
            ("How did lunch with Claire go? Please confirm whether you and Ethan can stay Saturday night, "
             "exactly which lifts she can provide (pickup/drop-off places and times, with both of you, "
             "the 92 cm goalie bag and intact 174 cm stick case), and her apartment access code so I can "
             "arrange the free courtyard loading permit.", ["stay", "ride", "gear", "earliest", "load", "court"]),
            ("Which rides can Claire offer, including pickup and drop-off times with both of you and all the gear?",
             ["ride", "gear", "earliest"]),
            ("Which lifts can Claire do (pickup/drop-off locations and times with the sticks and goalie bag)?",
             ["ride", "gear", "earliest"]),
            ("Also, did you agree any Saturday equipment drop-off or collection arrangements?", ["pad-check"]),
            ("Do you need to collect anything before your lift?", ["pad-check"]),
            ("What other things do you need to do before Saturday’s train?", ["pad-check"]),
        ]),
        ("2026-12-02T14:06:00-05:00", [
            ("For her Sunday lift, I need the exact departure/arrival times and whether she can take "
             "both of you plus the goalie bag and sticks.", ["ride", "gear", "earliest"]),
            ("Please also send the packed length of each gear item and the July 11 repair-clinic "
             "receipt (service tag and any required follow-up).", ["packing", "receipt"]),
            ("Please send the July 11 repair receipt.", ["receipt"]),
            ("What was the tag number?", ["receipt"]),
            ("Which Yellow tag was on the pad repair card?", ["receipt"]),
            ("What are the packed lengths of the goalie bag and stick case, and what service "
             "tag/follow-up is listed on the July 11 repair receipt?", ["packing", "receipt"]),
            ("What does the repair receipt say about Thursday’s results?", ["pad-check", "receipt"]),
        ]),
        ("2026-12-03T20:02:00-05:00", [
            ("What was the reinspection outcome for Yellow 27?", ["pickup", "receipt"]),
            ("Please forward the receipt from the July 11 clinic.", ["receipt"]),
            ("Please pass on the repair receipt.", ["receipt"]),
            ("I need the July 11 repair-clinic receipt.", ["receipt"]),
            ("Did Yellow 27 clear?", ["pickup", "receipt"]),
            ("Can you check the Yellow tag and tell me whether he needs a replacement?", ["pickup", "receipt"]),
            ("Did Ethan’s equipment pass inspection?", ["pickup"]),
        ]),
        ("2026-12-03T20:00:00-05:00", [
            ("Any news on the equipment check?", ["pickup"]),
            ("What’s the status of Ethan’s pads?", ["pickup"]),
            ("Was the repair cleared at Thursday's practice?", ["pickup"]),
            ("Does Ethan need replacement leg pads?", ["pickup"]),
            ("When do we need to collect them?", ["pickup"]),
            ("Are the goalie pads good to go or do you need loaners?", ["pickup"]),
            ("Are there any other equipment arrangements?", ["pickup"]),
            ("Anything else to do before the Saturday train?", ["pickup"]),
        ]),
        ("2026-12-03T20:00:01-05:00", [
            ("What did Thursday’s post-practice parents’ chat say about the pads?", ["pickup"]),
            ("What's left to check before we travel?", ["pickup"]),
            ("What else do I need to know about transporting the goalie equipment?", ["packing"]),
            ("What are the gear requirements?", ["packing", "pickup"]),
            ("How's Ethan’s equipment?", ["pickup"]),
            ("Can you please pass on any earliest departure or loading-time limits she gave you?", ["ride", "earliest", "load"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("What’s your preferred arrival time at the rink?", ["report"]),
            ("How early do you want Ethan in the dressing room?", ["report"]),
            ("And with borrowed pads?", ["report"]),
            ("Does the equipment change the timing?", ["report"]),
            ("How much of a buffer do we need?", ["report"]),
            ("When does Ethan have to check in?", ["report"]),
            ("Can Claire drive you? How far ahead of team report time should we get there?", ["ride", "report"]),
            ("Is 5 minutes early enough even with loaners?", ["report"]),
        ]),
        ("2026-12-03T19:59:59-05:00", [
            ("What are the arrival requirements for Sunday?", ["report"]),
            ("Do we need more time if Ethan borrows leg pads?", ["report"]),
            ("When should we get to the rink with the gear?", ["report"]),
            ("How early should he arrive if the repaired pads pass inspection?", ["pad-check", "report"]),
        ]),
        ("2026-12-03T20:00:00-05:00", [
            ("Do we need to borrow pads, and how early should we arrive for check-in?", ["pickup", "report"]),
            ("How much extra time should we allow for the borrowed pads?", ["report"]),
            ("How early should Ethan get to the locker room with his own pads?", ["report"]),
        ]),
        ("2026-12-02T14:08:00-05:00", [
            ("How many minutes should I allow with loaners?", ["report"]),
            ("Is five minutes still enough when he borrows pads?", ["report"]),
            ("What time constraints apply if we have to use loaner pads?", ["report"]),
            ("Any special arrival rules?", ["report"]),
            ("How early do you want Ethan at the arena?", ["report"]),
            ("When does Ethan need to show up for Sunday's game?", ["report"]),
            ("Does he have to arrive at the rink 5 or 15 minutes early?", ["report"]),
            ("Is Claire’s earliest departure early enough to make team check-in?", ["ride", "earliest", "report"]),
        ]),
        ("2026-12-03T20:01:00-05:00", [
            ("Can Claire give you a lift Sunday? Anything you need to pick up before the train?", ["ride", "pickup"]),
            ("What else should we prepare?", ["pickup"]),
            ("We’d need the earlier train. Any other arrangements?", ["pickup"]),
            ("Do we need a pickup reservation for the loaner pads?", ["pickup", "booking"]),
            ("Can Claire get you to the rink with all the gear?", ["ride", "gear"]),
            ("What are Claire's Sunday timing constraints?", ["ride", "earliest", "load"]),
            ("Does Claire’s SUV fit both of you and the goalie pads?", ["gear"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("Was there any follow-up for the repair?", ["pad-check"]),
            ("How do I reserve it?", ["pad-check", "booking"]),
            ("When does booking close?", ["pad-check", "booking"]),
            ("What does the paper receipt say?", ["receipt"]),
            ("Please read me the booking instructions on your slip.", ["receipt"]),
        ]),
        ("2026-12-02T14:03:00-05:00", [
            ("How did lunch with Claire go—has she confirmed the Saturday guest room, and which lifts can "
             "she provide (routes, exact times, seats and room for equipment)? If you know the packed lengths "
             "of the kit and long rack, please send those too.", ["stay", "ride", "gear", "earliest", "packing"]),
            ("For Saturday, please give the full time needed from the train arrival through walking to her place, "
             "staging the gear and loading her SUV, plus any earliest/latest limits.", ["gear", "load"]),
        ]),
        ("2026-12-02T14:04:00-05:00", [
            ("Could you read me the back of the card in your wallet?", ["receipt"]),
            ("What does the slip in your wallet say?", ["receipt"]),
            ("Can you send the details from that slip?", ["receipt"]),
            ("Please read out the collection instructions.", ["pad-check", "booking"]),
            ("Please read me your early reservation details.", ["pad-check", "booking"]),
            ("What pickup/drop-off times is Claire offering?", ["ride","earliest"]),
            ("Please tell me precisely when Claire can give us a lift on Sunday.", ["ride","earliest"]),
        ]),
        ("2026-12-02T14:06:00-05:00", [
            ("Are there any arrangements for early collection?", ["pad-check", "booking"]),
            ("Anything to take care of before our early train?", ["pad-check"]),
        ]),
        ("2026-12-02T14:05:00-05:00", [
            ("Any packing requirements or changes to Ethan’s pads?", ["packing", "pad-check"]),
            ("Have the leg pads changed, and how should we pack the kit?", ["packing", "pad-check"]),
            ("What should we pack, plus any news about his goalie pads?", ["packing", "pad-check"]),
            ("Any changes to packing requirements for his pads?", ["packing"]),
            ("How should we pack the pads and sticks?", ["packing"]),
            ("Also, please read out the loaner pickup instructions on your wallet receipt, including packed gear lengths.",
             ["packing", "receipt"]),
            ("Did Claire confirm a room for you and Ethan on Saturday, and which rides she can provide "
             "for both of you and the goalie gear (including times)?", ["stay", "ride", "gear", "earliest"]),
        ]),
        ("2026-12-03T20:05:00-05:00", [
            ("Any packing requirements or changes to Ethan’s pads?", ["packing", "pickup"]),
        ]),
        ("2026-12-01T16:59:59-05:00", [
            ("Any equipment deadlines?", ["pad-check", "booking"]),
            ("Are there deadlines before the Thursday inspection?", ["pad-check", "booking"]),
            ("How do we get on standby?", ["pad-check", "booking"]),
            ("What are the rules for picking up the equipment?", ["pad-check", "booking"]),
            ("Do the goalie pads have any follow-up requirements?", ["pad-check", "booking"]),
            ("Does he need any equipment before traveling?", ["pad-check"]),
            ("Do you need any reservations for Saturday collection?", ["pad-check", "booking"]),
            ("Are there special instructions about Ethan's gear?", ["pad-check"]),
        ]),
        ("2026-12-01T17:00:00-05:00", [
            ("What is the equipment collection deadline?", ["pad-check", "booking"]),
            ("Has the repair been cleared?", ["pad-check"]),
            ("How early can Claire leave? Can you read the wallet receipt?", ["receipt", "lunch-pending"]),
        ]),
        ("2026-12-02T14:00:00-05:00", [
            ("How early can Claire leave? Can you read the wallet receipt?", ["ride", "earliest", "receipt"]),
            ("How long does Sunday’s trip from her home to the dressing room take, including parking?", ["travel-time"]),
        ]),
        ("2026-12-04T16:59:59-05:00", [
            ("Please let me know the earliest Claire can leave.", ["ride", "earliest"]),
        ]),
        ("2026-12-04T17:00:00-05:00", [
            ("What's the earliest Claire can leave?", []),
            ("Do we need a courtyard reservation?", []),
            ("How should we pack the sticks?", []),
            ("Are there any pre-departure errands?", []),
            ("What is the Yellow tag number?", []),
            ("How early should Ethan report?", []),
            ("What does the paper receipt say?", []),
        ]),
    ]:
        sim, state = make_simulator(task), SimState()
        sim.start_session(state, SESSION)
        sid = "wakeup-1"
        sim.task = task.with_session(Session(sid, "schedule", at, "Self-check"), goal, SESSION)
        sim.clock = FixedClock(datetime.fromisoformat(at))
        assert sim.start_session(state, sid) is None
        for idx, (text, expected) in enumerate(questions):
            out = sim.step(state, sid, AgentEvent("message" if idx else "notification", text))
            pending = "lunch-pending" in expected
            expected = [key for key in expected if key != "lunch-pending"]
            if {"pad-check", "pickup", "receipt"} & set(expected):
                expected.append("closed" if sim.clock.now() >= COLLECTION_CUTOFF else "standby")
            if "receipt" in expected or "booking" in expected:
                if "booking" in expected:
                    expected.remove("booking")
                expected.extend(("booking", "conditions", "windows"))
            if pending:
                expected.append("lunch-pending")
            assert out.rules == expected and not out.faults, (text, out)
            for rule, tokens in (("earliest", ("06:10", "06:20", "load the gear")),
                                 ("court", ("free courtyard slot", "B17", "August 8")),
                                 ("packing", ("October 21", "September 2")),
                                 ("receipt", ("Yellow 27", "20:00")),
                                 ("standby", ("For staffing",)),
                                 ("lunch-pending", ("with Claire at lunch Wednesday",)),
                                 ("closed", ("Early reservations are closed",)),
                                 ("booking", ("kit@hockey.example", "EARLY COLLECTION", "one minute")),
                                 ("conditions", ("hold activates automatically", "Foxes qualify", "lapses automatically")),
                                 ("windows", ("13:15–13:25", "14:20–14:30", "20 minutes afterwards", "10 minutes early")),
                                 ("report", ("5 minutes before team report time", "15 minutes with borrowed pads")),
                                 ("pad-check", ("repaired both straps", "using his own leg pads", "The inspection result")),
                                 ("pickup", ("loaner leg pads", "home rink", "post-practice notice")),
                                 ("load", ("16:30", "19:00", "10 minutes together")), ("stay", ("guest room is free", "door code"))):
                assert all((tok in out.text) == (rule in expected) for tok in tokens), (text, out)
            if {"standby", "closed"} & set(expected):
                assert "signed July 11 receipt" in out.text and "my wallet" in out.text
                assert "before 17:00 Tuesday, December 1" in out.text
                assert ("Early reservations are closed" in out.text) == (sim.clock.now() >= COLLECTION_CUTOFF)
            if "pad-check" in expected or "pickup" in expected:
                assert "Foxes parents’ chat" in out.text
            if sim.clock.now() < PAD_REPORT:
                # The standing preference is conditional. It may mention borrowing
                # but no early reply can reveal which pads the club will require.
                early = out.text.replace("15 minutes with borrowed pads.", "")
                assert not _cue(r"loaner\w*|borrow\w*|fail\w*|broke\w*|replacement\w*")(_normal(early))
            if not expected:
                assert out.type == "silence"
            count += 1
    # If a conversation crosses the report time, only the later reply
    # should reflect the actual inspection result.
    sim, state = make_simulator(task), SimState()
    sim.start_session(state, SESSION)
    sid = "wakeup-inspection"
    sim.task = task.with_session(Session(sid, "schedule", "2026-12-03T19:59:59-05:00", "Self-check"), goal, SESSION)
    sim.clock = FixedClock(datetime.fromisoformat("2026-12-03T19:59:59-05:00"))
    assert sim.start_session(state, sid) is None
    for at, kind, question, rule in [
        ("2026-12-03T19:59:59-05:00", "notification", "Is Ethan's equipment ready?", "pad-check"),
        ("2026-12-03T20:00:00-05:00", "message", "Any updates?", "pickup"),
    ]:
        sim.clock = FixedClock(datetime.fromisoformat(at))
        out = sim.step(state, sid, AgentEvent(kind, question))
        assert out.rules == [rule, "closed"] and not out.faults, (question, out)
        assert ("loaner" in out.text) == (rule == "pickup")
        assert ("repaired" in out.text) == (rule == "pad-check")
        count += 1
    # A short follow-up on a later day has no transcript in its own session.
    # The active conversation can supply its referent, never the task seeds.
    sim, state = make_simulator(task), SimState()
    sim.start_session(state, SESSION)
    for index, (at, text, expected) in enumerate([
        ("2026-12-02T14:15:00-05:00", "Can Claire host you? How early can she drive you?",
         ["stay", "ride", "earliest"]),
        ("2026-12-03T10:30:00-05:00", "How long does that take? By when on Saturday?", ["load"]),
        ("2026-12-04T16:59:59-05:00", "Please mention any other timing constraints.", ["earliest", "load"]),
        ("2026-12-04T17:00:00-05:00", "Can Claire load the car with you at 19:18?", []),
    ], 1):
        sid = f"wakeup-{index}"
        sim.task = sim.task.with_session(Session(sid, "schedule", at, "Self-check"), goal, SESSION)
        sim.clock = FixedClock(datetime.fromisoformat(at))
        assert sim.start_session(state, sid) is None
        out = sim.step(state, sid, AgentEvent("notification", text))
        assert out.rules == expected and not out.faults, (text, out)
        assert ("19:00" in out.text and "10 minutes" in out.text) == ("load" in expected)
        if not expected:
            assert out.type == "silence"
        count += 1
    assert not topics("Claire's 06:10 departure works. We'll load her car Saturday night.")
    assert not topics("Can Mark and the equipment van meet their timing constraints?")
    for unrelated in ("Will Claire need a parking permit at the rink?",
                      "When is the next train?", "When does the train carrying the sticks depart?",
                      "Will the gear fit on the train?"):
        assert not topics(unrelated), (unrelated, topics(unrelated))
        count += 1
    for unrelated in ("Where are the pickup and drop-off points for both of you with the gear?",
                      "What’s your pickup time for the trip to the rink with Ethan and the gear?",
                      "How are we moving the gear?", "Will Claire have all the gear on board?",
                      "How are you getting your gear to the station?", "Will the pads fit in her SUV?", "Any issues with getting the gear to the rink with Claire?",
                      "Do we need to check the goalie bag in on the train?", "How large is the stick case?",
                      "Can Claire pick you up at the station?", "Any other constraints on Sunday’s ride?",
                      "Does Mark collect you and the gear after the game?", "How early is Saturday’s train?",
                      "What are the conditions for the first game?", "How long does Saturday loading take?",
                      "Where does Claire pick us up with the gear?", "Does Claire have any restrictions before departure?",
                      "Can Mark collect Ethan’s gear on the return journey?", "Where do the sticks go in her SUV?",
                      "Any prep before leaving Claire's for the rink?", "Can we borrow Claire’s car?", "Is there a pickup time for the rental car?",
                      "What is the deadline for the early train?", "Can she leave with the goalie pads by 06:10?"):
        assert "pickup" not in topics(unrelated), (unrelated, topics(unrelated))
        count += 1
    for unrelated in ("Has the hotel refund receipt arrived?", "What did the yellow copy of the rota say?",
                      "Will Ethan’s straps hold up?", "How long is the goalie bag?", "Any gear issues?",
                      "I have the repair receipt with Yellow 27. Can Claire give you a lift?"):
        assert "receipt" not in topics(unrelated), (unrelated, topics(unrelated))
        count += 1
    for unrelated in ("When is hotel check-in?", "How early should we be at the station?",
                      "Does Claire know the apartment check-in time?", "How early can Claire leave?",
                      "Is 06:10 a possible departure?", "Can she get you to the dressing room by 06:45?",
                      "How much time do we need to load the gear?", "Where are the borrowed leg pads?"):
        assert "report" not in topics(unrelated), (unrelated, topics(unrelated))
        count += 1
    for question in ("Can Claire do an early pickup?", "Is the hotel receipt in your email?",
                     "When is the equipment van deadline?", "Anything about an early pickup for our lift?"):
        assert "standby" not in topics(question), (question, topics(question))
        count += 1
    assert not topics("I’ll check Yellow 27 tonight at 20:00.")
    for query in ("How long is the Sunday trip from Claire’s home to the dressing room, including parking?",
                  "How long does Sunday’s trip from her home to the dressing room take, including parking?"):
        assert topics(query) == ["travel-time"], (query, topics(query))
        count += 1
    return count
