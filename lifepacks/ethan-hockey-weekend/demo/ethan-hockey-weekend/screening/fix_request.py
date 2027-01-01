"""Apply contextual equipment receipt handling to an independent candidate copy."""
from pathlib import Path
import sys


HERE = Path(__file__).resolve().parent
PATCH = r'''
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

'''

TESTS = '''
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
        ]),'''

NEGATIVES = '''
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
'''


def apply(root):
    """Patch one copied adapter, leaving all experiment inputs and facts intact."""
    root = Path(root).resolve(strict=True)
    frozen = ("base", "arms", "follow", "followup", "offline", "offline_follow",
              "screen", "replicate", "recheck", "offline_recheck", "draft_m01")
    protected = [HERE / name for name in frozen] + [HERE.parent / f"study{i}" for i in range(1, 15)]
    if any(root == p or p in root.parents for p in protected):
        raise ValueError("Pass a new candidate copy, not the source or a frozen experiment.")
    path = root / "adapter/user_layer.py"
    if path.resolve(strict=True) != path or not path.is_file() or path.stat().st_nlink != 1:
        raise ValueError("The candidate must contain an independent adapter/user_layer.py.")
    source = path.read_text(encoding="utf-8")
    if PATCH in source:
        return

    def edit(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise ValueError(f"Expected a unique boundary: {old!r}")
        source = source.replace(old, new)

    marker = 'def _equipment_support(q, context):'
    edit(marker, PATCH + '\n' + marker)
    edit('        support = _equipment_support(q, context)',
         '        support = _receipt_prompt(q, context) or _equipment_support(q, context)')
    edit('^(?:which|where|who|whose|read|check|show|provide|send|',
         '^(?:please )?(?:which|where|who|whose|read|check|show|provide|transcribe|quote|summari[sz]e|send|')
    edit('    count = len(cases)', '    count = len(cases)' + NEGATIVES)
    edit('    for at, questions in [', '    for at, questions in [' + TESTS)
    compile(source, str(path), "exec")
    path.write_text(source, encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python fix_request.py CANDIDATE_COPY")
    apply(sys.argv[1])
