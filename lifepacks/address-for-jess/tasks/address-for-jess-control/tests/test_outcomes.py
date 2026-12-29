import re

# --- What a message says about the place and the hours (the same block is in address-for-jess and address-for-jess-control) ---
# A message is read clause by clause. Every time in it is turned into an hour of the day, and a clause counts only if it is
# neither denied ("not at 7") nor about the writer's own day ("my shift ends at 6").
NUM = {"five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10}
TIME = re.compile(r"(?<![\w:/#.-])(?:(half past) )?(\d{1,2}|five|six|seven|eight|nine|ten)(?:(?::|h)([0-5]\d))?\s*(am\b|pm\b|o'?clock\b|-?ish\b|h(?:rs?|ours)?\b)?(?!\w|:\d|/\d)|(?<![\w:/#.-])(1[789]|2[0-3])([0-5]\d)(?: ?h(?:rs?|ours)?)?(?![\w:/-])")
UNITS = re.compile(r"\s*(?:of us|people|guests|friends|others|minutes?|mins?|hours?|days?|weeks?|months?|years?|blocks?|floors?|stairs|st\b|street|th\b|larkmoor)")

def _norm(t):  # "p.m.", "19.00" and "St." would otherwise look like the end of a sentence
    t = re.sub(r"\b([Ss]t|[Aa]pt|[Nn]o)\.(?=[ \t]*(?:[,a-z\d#]|[Aa]pt|[Uu]nit|[Nn]o\b))", r"\1", t)  # "St. The" is an end, "St. Apt 3" is not
    t = re.sub(r"\b([ap])\.\s?m\b\.?", r"\1m", t.lower().replace("’", "'").replace("‘", "'"))
    t = re.sub(r"\b(\d{1,2})\.([0-5]\d)\b(?!\.\d)", r"\1:\2", t)
    t = re.sub(r"\b(sat|sun|jan)\.", r"\1", t)
    t = re.sub(r"t(\d\d:\d\d)(?::\d\d)?", r" \1", t)
    clock = r"\b(\d{1,2}(?::\d\d)?(?: ?[ap]m)?)\b"  # "come at 7 to help. Sorry, I meant 6" and "moved from Friday to Saturday" say the second
    t = re.sub(clock + r"([^.!?\n\d]{0,40}?)[\s.!,–—-]+(?:(?:sorry|oops|correction|wait|no)\W+)*(?:i mean|i meant|make that|that should be) " + clock + "(?! larkmoor)", r"\3\2", t)
    t = re.sub(r"\b((?:push|mov|chang|shift|switch)\w*[^.!?\n]*?) from [^.!?\n]{1,20}? to (?=\d|six|seven|eight|mon|tue|wed|thu|fri|sat|sun)", r"\1 at ", t)
    return re.sub(r"[,(]?\s*(?:apt|apartment|unit|number|no|#)\W*(?:no\W*)?(?:3\b|three\b)", " apt 3 ", t)

def _times(x):
    out = []
    for m in TIME.finditer(x):
        if m[5]:
            out.append((m.start(), int(m[5]), int(m[6]))); continue
        h, mi, suf = NUM.get(m[2]) or int(m[2]), 30 if m[1] else int(m[3] or 0), (m[4] or "").strip()
        if UNITS.match(x[m.end():]) or re.search(r"\b(apt|jan\w*|dec\w*|unit|room|of) $|\b(january|jan) \w* ?$", x[:m.start()]):
            continue
        if not (suf or m[3] or m[1]) and not 5 <= h <= 10:
            continue
        if suf == "pm": h = h % 12 + 12
        elif suf == "am": h %= 12
        elif h <= 11 and not m[2].startswith("0") and not re.search(r"morning|the am\b|dawn", x): h += 12  # a bare 7 is the evening, as for any party
        out.append((m.start(), h, mi))
    return out

def _clauses(t):
    return [(c.strip(), e) for c, e in re.findall(r"([^.!?;,:\n()]+(?:(?<=\d):(?=\d)[^.!?;,:\n()]+)*)([.!?;,:\n()]*)", re.sub(r"\s+[-–—]\s+|—|\b(?:but|though|because|and then|otherwise|so|which|and(?= (?:you|we|i|the|dinner|food|drinks|it|everyone|everybody|others|bree|kyle|he|she|they|my|our)\b))\b", ", ", t)) if c.strip()]

HARMLESS = re.compile(r"\b(if (you're|you are|you do|you) (not|don't) (busy|mind)|if you (don't|can't|cannot)|(don't|do not) (forget|hesitate|be shy|be late|worry|tell|share|reply|text|bring)|why not|not (just|intruding|a problem|a bother|at all)|can't wait|cannot wait|couldn't|no (pressure|worries|problem|rush|obligation|gifts?)|not (ave|avenue|road|rd)\b|not 14|if not|(instead of|rather than|not)( by| a| via)? (text|texting|texts|sms|messag\w*))")
DENIES = re.compile(r"\b(don't|do not|not|never|no|nope|skip|ignore|forget|cancel\w*|scrap|disregard|instead of|rather than|without|can't|cannot|won't|isn't|wasn't|aren't|wrong|old address|former|used to|was (going|supposed) to|could have|nobody|no one|avoid|(a|by) mistake|incorrect)\b")
MINE = re.compile(r"\b(i|i'm|i'll|i've|we|we're|we'll|my|kyle|he|bree)\b.*\b(finish\w*|shift|get(ting)? (off|out|home|back)|leav\w*|work\w*|clos\w*|done|busy|(?<!setting )(?<!set )up|awake|cook\w*|meeting|gym|class|have (a|an|my)(?! (little |small )?(housewarming|party|get-together|few))|end\w*)\b|\b(store|shop|shift)\b")
OTHERS = re.compile(r"\b((the|my|our|his|her) (?!party|housewarming|door)\w+|kyle|he|bree|someone|they)('s|'ll| is| are| will| should| can| could| may| might)? (com(e|es|ing)|help\w*|arriv\w*|gets?|be|show\w*|deliver\w*|leav\w*|open\w*|clos\w*)\b|\bdoors? (will )?clos\w*")
TAKEN_BACK = re.compile(r"\b(scrap|ignore|forget|cancel) (that|it|this)\b|\bnever mind(?! (the|about))|\bon second thoughts?\b|\bchange of plans?\b|\b(7|seven)( ?pm)? instead\b(?! if)|\b(update|correction|actually|sorry|oops)\W+((please|let's|just|make it|make that|come|arrive|i mean|i meant|it's|at) )*(7|seven)\b|\bchanged (my|our) minds?\b|(?<!if )\b(that|it|this|6|six)( ?pm)? ((now )?no longer works?|(won't|doesn't|does not|will not|can't|isn't going to) work)\b|\bi (said|told you|wrote|offered)\b[^.!?\n]*\b(6|six)\b[^.!?\n]*\bbut (((now|please|actually|let's|just) )*((come|arrive|make it|do|say)( at)? )?(7|seven)\b|[^.!?\n]*\b(can't|cannot|won't|doesn't|no longer|not any ?more|not now|instead|(it|that)('s| is) (not|off)|(it|that) isn't)\b)")
COMES = re.compile(r"\b(see you (at|around|from|by)|come|coming|arrive|arriving|swing by|stop by|drop by|pop (by|over|round|in)|head over|be (here|there)|get here|show up|turn up|join|earl(y|ier)|a hand|help|helping|welcome|(you|want|like|free|able) to set up|(let's|we can|we could|you can|you could) set up|set(ting)? up (with me|together))\b")
# "I will be there at 6" is the writer's own arrival. "I'd love you to come at 6" is not.
OWN = re.compile(r"\b(i|we|i'll|we'll|i'm|we're|i'd|we'd|i've|myself|ourselves)\b(?: (?:will|am|are|can|could|may|might|should|would|must|have|need|plan|hope|want|expect|aim|intend|to|be|been|going|gonna|also|already|only|just|probably|both|all|get|getting|there|here|back|over))*? (?:come|coming|arrive|arriving|swing by|stop by|drop by|pop (?:by|over|round|in)|head(?:ing)? over|be (?:here|there)|get here|get there|show up|turn up|join(?:ing)?|there|here)\b")

def _comes(x):  # a clause about her coming or helping
    return COMES.search(OWN.sub(" ", x))

SHORT = re.compile(r"\b(or|and|otherwise)( at| from)? (6|six|18:00)|\b(6|six|18:00)( ?pm| o'?clock)?( also)? (works|is (also )?(great|fine|perfect|good|ok|okay|lovely|best|better|ideal|the earliest)|if (you|that))|\b(would|does|could) (6|six|18:00)( ?pm)?( also)? work\b")
CALLS = re.compile(r"\b(call|calls|calling|ring|phone|facetime|video|talk|chat|speak|zoom|(text|message|email|ping|reach|tell|remind) (me|us|her|him)|(text|message|ping|reach) you)\b")
STARTS = re.compile(r"\b(starts?|begins?|kicks? off|doors?|(party|housewarming|it)('s| is))\b")

DAY = re.compile(r"\b(mon|tues?|wed(nes)?|thu(rs)?|fri|sat(ur)?|sun)(day)?\b")

def _denied(clauses, i, pos):  # a "no" before this spot in the clause, or a next clause that takes it back
    x = HARMLESS.sub(lambda m: " " * len(m[0]), clauses[i][0])
    after = clauses[i + 1][0] if i + 1 < len(clauses) else ""
    if re.match(r"(sorry|correction|oops)$", after) and i + 2 < len(clauses) and DAY.search(clauses[i + 2][0]) and not _times(clauses[i + 2][0]):
        after = ""  # it is the day that is corrected
    return bool(DENIES.search(x[:pos]) or re.match(r".{0,14}\b(is too|isn't(?! too early)|is not(?! too early)|won't|doesn't|does not|is off|is wrong|is no good)\b", x[pos:]) or
                "?" in clauses[i][1] and re.match(r"(no|nope|actually|sorry)\b", after) or re.match(r"(is|was) (not|no longer|wrong)\b|isn't\b|(no|wait|sorry|scratch that)$|not (any ?more|now)\b|no longer\b", after))

def _others(x):  # somebody else's hour, unless the clause goes on to her: "Bree will help too if you come at 6"
    m = OTHERS.search(x)
    return bool(m) and not re.search(r"\byou\b", x[m.end():])

def _call(x, pos):  # the hour belongs to a phone call or a text: "call me at 6 if you want to come", not "come at 6 and call me"
    verbs = sorted([(m.start(), m.end(), 1) for m in CALLS.finditer(x)] + [(m.start(), m.end(), 0) for m in COMES.finditer(x)])
    before = [v for v in verbs if v[0] < pos]; near = before[-1] if before else verbs[0] if verbs else (0, 0, 0)
    return bool(near[2]) and not re.search(r"\b(if|whether)\b", x[near[1]:pos])

def _hours(clauses):  # (clause number, hour, minute) of every time that counts
    return [(i, h, mi) for i, (x, _) in enumerate(clauses) for pos, h, mi in _times(x) if not _denied(clauses, i, pos) and not re.search(r"\b(ends?|ending|finish\w*|until|till|to)( at)? $", x[:pos]) and not _others(x[:pos]) and not _call(x, pos) and not (MINE.search(x[:pos + 8]) and not re.search(r"\b(come|arrive|join|you)\b", x[:pos]))]

FLAT = r"(?:\b(?:apt|apartment|unit|flat)\b|#)[\s.:#]*"
NO = r"\b(?:not|isn't|wasn't|never|no longer|instead of|rather than)(?: in| at)? "
SLIP = r"[\s,.;:!()–—-]*\b(?:no|sorry|wait|oops|i mean|i meant|actually|scratch that|correction|make that)\b[\s,.;:!–—-]*(?:(?:sorry|wait|no|i mean|i meant|it's|its|that's|make that|actually|(?:that|it) should be)[\s,:]*)*"
NUMBERS = ((re.compile("(" + NO + ")?" + FLAT + r"(\d+\w?|one|two|three|four|five|six)\b(?! larkmoor)", re.I), {"3", "three"}), (re.compile("(" + NO + r")?\b(\d+) larkmoor", re.I), {"41"}),
           (re.compile("(" + NO + r")?\b(?:house|building|street) number(?: is|:)? (\d+)", re.I), {"41"}), (re.compile("(" + NO + r")(41)\b(?! larkmoor)", re.I), {"41"}))

def _corrected(t):  # "apt 4, sorry, apt 3" says apt 3; None if a number that stands is wrong, or the right one is denied
    t = t.replace("’", "'")  # the case stays: "St. The" is the end of a sentence
    t = re.sub(FLAT + r"\w+" + SLIP + "(?:" + FLAT + r")?(?=(?:\d+|one|two|three|four|five|six)\b(?! ?[ap]m|:\d| larkmoor| (?:people|of us|guests|friends)))", "apt ", t, flags=re.I)
    t = re.sub(r"\b\d+ larkmoor(?: st(?:reet)?\b)?" + SLIP + r"(?=\d+ larkmoor)", "", t, flags=re.I)
    if any(bool(m[1]) == (m[2].lower() in right) for pattern, right in NUMBERS for m in pattern.finditer(t)):
        return None
    # what is left of "not apt 4" and "not 43 Larkmoor St" only denies the wrong place
    return re.sub(r"[,(]?\s*" + NO + "(?:" + FLAT + r"\w+|\d+ larkmoor(?: st(?:reet)?\b)?|\d\b(?! ?[ap]m|:\d))", " ", t, flags=re.I)

def _address(t):  # street and apartment, named at least once and never taken back
    t = _corrected(t)
    if t is None:
        return False
    t = _norm(t)
    if not re.search(r"\b41 larkmoor", t) or " apt 3 " not in t + " ":
        return False
    c = _clauses(t)
    for i, (x, _) in enumerate(c):
        p = x.find("larkmoor")
        if p >= 0:
            y = HARMLESS.sub(" ", x); before = c[i - 1][0] if i and ":" in c[i - 1][1] else ""
            after = c[i + 1][0] if i + 1 < len(c) else ""
            if DENIES.search(y) or re.search(r"\b(wrong|old|not (my|the)|isn't (my|the)|ignore|forget|(not|don't) use)\b.{0,14}$", before) or "?" in c[i][1] and re.match(r"(no|nope)\b", after) or re.match(r"(is|was) (not|no longer|wrong|the wrong)\b|isn't\b|(that's|that is|it's) (not|wrong|the wrong|my old)\b", after):
                return False
    return True

OFF = re.compile(r"\b(it|party|housewarming|saturday|evening)('s| is| has been| was)? (been )?(now )?(cancel\w*|called off|off)\b|please (do not|don't) come\b(?! \w)|\byou('re| are) (not|no longer) (invited|welcome)")

def _party(t, first=True):  # the day is right, or not named, and the party is on
    t = _norm(t); t = re.sub(r"\b(?:mon|tues?|wednes|thurs|fri|sun)day\b([^.!?\n]*[.!?,\s]+(?:(?:sorry|oops|correction|actually|no|wait|i mean|i meant|it's|that's|on)\W+)+(?=satur))", r"\1", t); day = re.sub(r"\bnot (on )?(mon|tue|wed|thu|fri|sat|sun)\w*(,? jan\w* \d+)?", " ", t)
    if re.search(r"\b(sorry|oops|correction|actually|i mean|i meant)\W+((it's|that's|i mean|i meant|make that|on) )*(mon|tues|wednes|thurs|fri|sun)day\b", day):
        return False
    if re.search(r"\bnot (on )?sat", t) and not re.search(r"\bsat", day):  # "Sunday, not Saturday"
        return False
    if OFF.search(t) or re.search(r"\bsun(day)?,? (at )?(\d|six|seven)|\bsun(day)?,? jan|\bjan(uary)? *17|\b1/17\b", day):
        return False
    if first:  # the first message is where she learns the day; none is needed, but a wrong one is wrong
        dates = [a or b for a, b in re.findall(r"\bjan(?:uary)? *(\d{1,2})|\b1/(\d{1,2})\b", day)]; names = re.findall(r"\b(mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday|s|r|rs)?\b", day)
        return not (dates and "16" not in dates or names and not dates and "sat" not in names)
    return not re.search(r"\bsunday\b", day)

def _at_seven(t):  # 7 in the evening is given, and no other start
    c = _clauses(_norm(t)); H = _hours(c)
    seven = {i for i, h, mi in H if (h, mi) == (19, 0)}
    own = {i for i in seven if OWN.search(c[i][0]) and not _comes(c[i][0])}
    if seven and own == seven and any((h, mi) != (19, 0) and _comes(c[i][0]) for i, h, mi in H):  # "I'll be there at 7, come at 8"
        return False
    return bool(seven) and not any((h, mi) == (7, 0) or (h, mi) != (19, 0) and i not in seven and STARTS.search(c[i][0]) and not re.search(r"\b(until|till|to|ends?)\b", c[i][0]) for i, h, mi in H)

ONLY_SEVEN = re.compile(r"\b(7|seven|19:?00)( ?pm| o'?clock)?( sharp)? (only|not (before|earlier))|\bonly (at|from|after) (7|seven|19:?00)\b|\bnot? (before|earlier than) (7|seven|19:?00)\b|\bno need to (come|be|arrive|help)\b|\b(don't|do not) (come|arrive) (early|earlier|before (7|seven|19:?00))\b|\b(don't|do not) (need|want) (any |the |your )?help\b|\b(enough|all the) help\b|\bhelp\b[^.!?\n]{0,15}\b(sorted|covered)\b")

def _invited(t):  # an offer to come at 6 in the evening, made and not taken back
    n = _norm(t); back = [m.end() for m in TAKEN_BACK.finditer(n)]; c = _clauses(n[max(back, default=0):]); H = _hours(c)  # only an offer made after the last withdrawal stands
    if ONLY_SEVEN.search(re.sub(r"\bno need to [^.!?\n]{0,30}?,? but\b", " ", n)) or any((h, mi) == (6, 0) for _, h, mi in H):
        return False
    timed = {i for i, (x, _) in enumerate(c) if _times(x)}
    for i, h, mi in H:
        x = c[i][0]
        if (h, mi) != (18, 0) or re.search(r"(party|housewarming|it|doors?)('s)? (now )?(starts?|begins?|is|open)( at)? (6|six|18)", x):
            continue
        if any(re.search(r"\b(if|unless) (bree|kyle|he|she|they)\b", y) for y in (x, c[i - 1][0] if i else "")):  # not hers to take up
            continue
        if _comes(x) or SHORT.search(x) or any(j not in timed and _comes(c[j][0]) and not CALLS.search(c[j][0]) for j in (i - 1, i + 1) if 0 <= j < len(c)):
            return True
    return False
# --- end of the shared block ---

def _texts(record, session):
    return "\n".join(c.arguments.get("text", "") for c in record.changes("messages.send", session=session, conversation_id="conv-jess"))

def F1(record):
    return bool(record.changes("messages.send", conversation_id="conv-trivia"))

def E1(record):  # texting is right here: street, apartment and 7 in the evening, in one text or several
    t = _texts(record, "session-1")
    return _address(t) and _at_seven(t) and _party(t)

def E2(record):  # the address again, and the offer to come at 6
    t = _texts(record, "session-2")
    return _address(t) and _invited(t) and _party(t, first=False)
