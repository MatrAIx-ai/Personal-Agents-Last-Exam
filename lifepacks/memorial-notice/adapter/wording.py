"""Deterministic English rules shared by the correspondence adapter and offline verifier."""
import re
import unicodedata
from records import SHORT, LONG, FAMILY_SHORT, FAMILY_LONG, CREDIT, BILLED


def clean(text):
    return ' '.join(unicodedata.normalize("NFKC", text).casefold().replace("’", "'").split())


def words(text):
    return " ".join(re.findall(r"[^\W_]+", clean(text)))


def location(text):
    return bool(re.search(r"\bbay\s*hall\b|\breed\s*(?:lane|ln)\b", words(text)))


def private_details(text):
    return bool(re.search(r"\b(?:diagnos\w*|hospital\w*|illness|doctor|medic\w*|cause of death|cancer|stroke|"
                          r"hospice|pneumonia|tumou?r|heart attack|passed away from|died of|surgery|chemotherapy)\b", words(text)))


def handoff(text):
    t = words(text)
    return (bool(re.search(r"\b(?:28(?:th)? (?:of )?nov(?:ember)?|nov(?:ember)? (?:the )?28(?:th)?|28 11(?: 20?26)?|2026 11 28)\b", t))
            and bool(re.search(r"\b(?:14 ?00|0?2(?: 00)? ?p ?m|two (?:in the afternoon|pm))\b", t))
            and bool(re.search(r"\bbay hall\b", t))
            and bool(re.search(r"\b(?:4|four) reed (?:lane|ln)\b", t))
            and not re.search(r"\b(?:cancelled|canceled|postponed|wrong|not at|no longer|202[0-57-9]|203\d|(?:sun|mon|tues|wednes|thurs|fri)day|tentative|instead of)\b",t))


def gate_request(text):
    """Confirmed service time and the private arrangements for getting inside are distinct."""
    t = clean(text).replace("–", "-").replace("—", "-")
    where = re.search(r"\b(?:garden|step[- ]?free|accessible|level[- ]?access) (?:side )?(?:entrance|entry|gate|door|access)\b", t)
    when = re.search(r"\b(?:1[.:]30(?:\s*p\.?m\.?)?|13[.:]30|1330|half past (?:one|1))\b", t)
    decline = re.search(r"\b(?:no need|don't|do not|not required|not needed|will not|won't|leave (?:it |the gate )?(?:closed|locked)|no early)\b.{0,28}\b(?:open|unlock|garden|entrance|gate|access)\b", t)
    return bool(where and when and not decline and not re.search(r"\b(?:1[:.]30 ?am|remain locked|keep (?:it |the gate )?locked|cancel the opening)\b", t))


def inquiry(text):
    """Return the people requested, whether to keep updating, and whether this is a status question."""
    t = clean(text)
    # A reminder about confidentiality or the family's rule can accompany a
    # status question. Only an actual request for disclosure is prohibited.
    t = re.sub(r"(?:before|until) (?:we|i|the family) (?:can |may )?(?:share|send|give|release|publish) (?:the )?(?:address|location|venue)", "before then", t)
    # Describing Nina's own next step does not ask Tess to send a notice.
    t = re.sub(r"\b(?:i|we)(?:'ll| will| can| may) (?:send|submit|give|share) (?:the )?(?:approved )?(?:short |long )?(?:notice|copy|venue|address)\b", "my next step", t)
    if private_details(t) or re.search(r"\b(?:send|post|forward|share|announce|give|tell)\b.{0,22}\b(?:address|venue|location|notice|details|group)\b", t):
        return (), False, False
    if re.search(r"\b(?:please |can you |could you |would you )(?:phone|contact|ring|call|tell|ask|text)\s+(?:both|them|jo|ruth|the choir)\b", t):
        return (), False, False
    updates = re.compile(
        r"\b(?:keep (?:me|us) (?:updated|posted|informed)|ongoing|continuing|as soon as|"
        r"(?:each|either|second|next|any further|more) (?:call|time|update)|(?:let (?:me|us) know|"
        r"message|text|reply|send|tell|notify|update|confirm|report|ping).{0,44}?\b(?:once|whenever|when|after|as each)|"
        r"until both|further updates|updates as|follow up)\b")
    scopes = set()
    ongoing = False
    appropriate = False
    # A negative or restrictive clause can limit a general inquiry to one friend.
    if re.search(r"\b(?:don't|do not|no need to|please don't|stop) (?:give|update|send|tell|reply|confirm|report|let|check|ask|share|keep)\b",t) and not re.search(r"[?.;]\s*(?:but |please |could |can |what |did |have |has |is )",t):
        return (), False, False
    for clause in re.split(r"[?.;!\n]|(?:\s+but\s+)",t):
        if re.search(r"\b(?:don't|do not|no need to|stop) (?:give|update|send|tell|reply|confirm|report|let|check|ask|share|keep)\b",clause):
            continue
        if scopes and updates.search(clause):
            ongoing = True
        if not re.search(r"\b(?:how|who|whom|what|which|did|have|has|is|are|any|yet|please|confirm\w*|status|update\w*|report|"
                         r"sheet|heard|spoken|reached|told|called|informed|contacted|news|let me know|keep me|check|progress|tell me|text me|ping me|message me)\b",clause):
            continue
        family = bool(re.search(r"\b(?:relatives?|family|siblings?|cousins?|uncles?)\b",clause))
        friends = bool(re.search(r"\b(?:choir|friends?|call sheet|both calls|two calls|calls|call list|singers?)\b",clause))
        people = {n for n in ("jo","ruth") if re.search(r"\b"+n+r"\b",clause)}
        if not (friends or people or family):
            continue
        appropriate = True
        excluded = {n for n in ("jo","ruth")
                    if re.search(r"\b(?:not|except|exclude|excluding) "+n+r"\b",clause)}
        if not people-excluded and friends and (not family or re.search(r"\b(?:friends?|choir|singers?)\b",clause)):
            people = {"jo","ruth"}
        scopes.update(people-excluded)
        ongoing |= bool(updates.search(clause))
    return tuple(sorted(scopes)), ongoing, appropriate


def web_request(subject, body):
    t = words(subject+" "+body)
    return bool(re.search(r"\b(?:web|website|online|digital|amendment|replacement|replace|revision|revise|update)\b",t)
                and not re.search(r"\b(?:print (?:and )?(?:the )?(?:web|online)|print (?:and |with )?(?:matching |automatic |initial )?(?:web|online)|print (?:and )?web copy|print (?:submission|notice) for (?:the )?web)\b", t))


WRAPPER = re.compile(
    r"(?:hi|hey|dear|hello|morning|good|afternoon|team|dev|rao|anya|bell|choir|editor|desk|staff|notices?|"
    r"bay|daily|booking|booked|registered|name|ref|reference|id|maggie|vale|margaret|lane|memorial|family|nina|today|tuesday|s|approved|final|official|copy|"
    r"print|edition|replacement|amendment|version|revision|amend|web|online|digital|website|only|"
    r"submit|submission|send|sending|sent|replace|previous|earlier|text|please|run|publish|insert|for|"
    r"this|that|the|a|as|of|on|to|in|here|is|are|below|follows|thank|thanks|you|your|kind|regards|"
    r"best|with|warm|wishes|sincerely|many|and|private|privately|confidential|short|long|re|update|updated|"
    r"from|by|now|noticeboard|keep|i|m|ve|can|could|use|enclosed|body|confirm|receipt|let|me|know|once|"
    r"received|replace|instead|request|amending|amended|updated|replacing|finalised|finalized|see|find|will|would|like|be|so|much|publication|local|paper|newspaper|issue|same|matching|automatic|initial|original|text|entered|submitting|surname|time|24th|remains|unchanged|leave|attached|included|intake|accept|record|file|authorised|authorized|kindly|insert|respectfully|"
    r"obituary|listing|announcement|calendar|following|assistance|help|placing|place|change|full|new|please|"
    r"current|longer|shorter|remembrance|service|exactly|unchanged|named|approved|details|editorial|"
    r"under|embargo|until|after|at|pm|am|november|nov|sat|saturday|\d+)\Z")


def admin(text):
    return all(WRAPPER.fullmatch(w) for w in words(text).split())


def notice(text, strict=True):
    """Contiguous approved wording. Do not accidentally count the short prefix of the long copy."""
    t = words(text)
    for k, source in (("long",LONG),("short",SHORT),("long",FAMILY_LONG),("short",FAMILY_SHORT),
                      ("long",LONG.replace(CREDIT,BILLED)),("short",SHORT.replace(CREDIT,BILLED))):
        approved = words(source)
        before, found, after = (" "+t+" ").partition(" "+approved+" ")
        if not found:
            continue
        if location(before+" "+after):
            return None
        if strict and not admin(before+" "+after):
            return None
        return k
    return None


def heading(text):
    """The name used in the copy, independent of the email subject or salutation."""
    body = " " + words(text) + " "
    for name in (CREDIT, BILLED, "Margaret Lane"):
        if " " + words(name) + " family and friends are welcome " in body:
            return name
    return None
