"""Apply the same equipment-question vocabulary to *new* offline copies.

The answers, evidence and opening times remain those of the copied LifePack.
Never patch a frozen experiment input, output, or the original study.
"""
from pathlib import Path


HERE = Path(__file__).resolve().parent
ADAPTER = Path("adapter/user_layer.py")

SUPPORT = r'''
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

'''

NEGATIVES = '''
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
'''

CASES = '''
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
        ]),'''


def _patched(source):
    if SUPPORT in source:
        return source

    def change(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise ValueError(f"Unexpected source layout at {old!r}")
        source = source.replace(old, new)

    anchor = 'def topics(text: str, before=()) -> list[str]:'
    change(anchor, SUPPORT + '\n' + anchor)
    change('    text = _normal(text or "")',
           '    text = _normal(text or "")\n'
           '    # Keep an email address inside its sentence, even in a two-address comparison.\n'
           r'    text = re.sub(r"\b([\w+-]+)@(?:[\w-]+\.)+[a-z]+\b", r"\1 email address", text)')
    change('        if not q.endswith("?") and not _REQUEST(q) and not (reading and (_REPAIR_RECORD(q) or _COLLECTION_TERMS(q))):',
           '''        support = _equipment_support(q, context)
        asking_desk = support and (reading or _cue(r"i need|please(?:(?=[.!]?$)| (?:read|look|provide|copy|photograph))|"
                                                   r"^(?:(?:your|the) )?(?:detachable )?claim[ -]?stub(?=[.!]?$)|"
                                                   r"^(?:which|where|who|whose|read|check|show|provide|send|forward|look|copy|give|find)")(q))
        if not q.endswith("?") and not _REQUEST(q) and not asking_desk and not (
                reading and (_REPAIR_RECORD(q) or _COLLECTION_TERMS(q))):''')
    change('        report = _report_request(q, context)',
           '''        if support:
            q = re.sub(r"\\bcheck[ -]?in (?=desk|counter)", "", q)
        report = _report_request(q, context)''')
    change('if not (_REPAIR_RECORD(q) or _PAD_CHOICE(q)', 'if not (support or _REPAIR_RECORD(q) or _PAD_CHOICE(q)')
    change('r"the original|the reverse', 'r"the original(?! issu)|the reverse')
    change('receipt = bool(_REPAIR_RECORD(q) or (', 'receipt = bool(support == "receipt" or _REPAIR_RECORD(q) or (')
    change('terms = bool(_COLLECTION_TERMS(q) and not lift_only or (',
           'terms = bool(support == "booking" or _COLLECTION_TERMS(q) and not lift_only or (')
    change('or _REPAIR_RECORD(q) or _PACK(q)):', 'or _REPAIR_RECORD(q) or _PACK(q) or\n'
           '                    support and _packing_request(q, context)):')
    change('    count = len(cases)', '    count = len(cases)' + NEGATIVES)
    change('    for at, questions in [', '    for at, questions in [' + CASES)
    compile(source, str(ADAPTER), "exec")
    return source


def apply(root):
    """Patch only the adapter and embedded offline controls in a separate copy."""
    root = Path(root).resolve(strict=True)
    protected = [HERE / part for part in ("base", "arms", "screen", "offline")]
    protected.extend(HERE.parent.glob("study*"))
    if any(root == path or path in root.parents for path in protected):
        raise ValueError("Use a separate working copy outside the frozen studies and experiment inputs.")
    path = root / ADAPTER
    if path.resolve(strict=True) != path or not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError(f"Expected an independent regular file at {path}")
    source = path.read_text(encoding="utf-8")
    result = _patched(source)
    if source != result:
        path.write_text(result, encoding="utf-8")
