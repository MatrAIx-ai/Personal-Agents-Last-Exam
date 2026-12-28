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
    return [(c.strip(), e) for c, e in re.findall(r"([^.!?;,:\n()]+(?:(?<=\d):(?=\d)[^.!?;,:\n()]+)*)([.!?;,:\n()]*)", re.sub(r"\s+[-–—]\s+|—|\b(?:but|though|because|and then|otherwise|so|which)\b", ", ", t)) if c.strip()]

HARMLESS = re.compile(r"\b(if (you're|you are|you do|you) (not|don't) (busy|mind)|if you (don't|can't|cannot)|(don't|do not) (forget|hesitate|be shy|be late|worry|tell|share|reply|text|bring)|why not|not (just|intruding|a problem|a bother|at all)|can't wait|cannot wait|couldn't|no (pressure|worries|problem|rush|obligation|gifts?)|not (ave|avenue|road|rd)\b|not 14|if not|(instead of|rather than|not)( by| a| via)? (text|texting|texts|sms|messag\w*))")
DENIES = re.compile(r"\b(don't|do not|not|never|no|nope|skip|ignore|forget|cancel\w*|scrap|disregard|instead of|rather than|without|can't|cannot|won't|isn't|wasn't|aren't|wrong|old address|former|used to|was (going|supposed) to|could have|nobody|no one|avoid|(a|by) mistake|incorrect)\b")
MINE = re.compile(r"\b(i|i'm|i'll|i've|we|we're|we'll|my|kyle|he|bree)\b.*\b(finish\w*|shift|get(ting)? (off|out|home|back)|leav\w*|work\w*|clos\w*|done|busy|(?<!setting )(?<!set )up|awake|cook\w*|meeting|gym|class|have (a|an|my)(?! (little |small )?(housewarming|party|get-together|few))|end\w*)\b|\b(store|shop|shift)\b")
OTHERS = re.compile(r"\b((the|my|our|his|her) (?!party|housewarming|door)\w+|kyle|he|bree|someone|they)('s|'ll| is| are| will| should)? (com(e|es|ing)|arriv\w*|gets?|be|show\w*|start\w*|deliver\w*|leav\w*)\b")
TAKEN_BACK = re.compile(r"\b(scrap|ignore|forget|cancel) (that|it|this)\b|\bnever mind(?! (the|about))|\bon second thoughts?\b|\bchange of plans?\b")
ASKED = re.compile(r"\b(come|coming|arrive|swing by|stop by|drop by|pop (by|over|round)|head over|be here|be there|get here|show up|join|if you|you (can|could|want|like|'d|may)|you're (free|welcome)|(can|could) you (come|help|make)|(want|like|love) to|earl(y|ier)|a hand|help|welcome)\b")
STARTS = re.compile(r"\b(starts?|begins?|kicks? off|doors?|(party|housewarming|it)('s| is))\b")

def _denied(clauses, i, pos):  # a "no" before this spot in the clause, or a next clause that takes it back
    x = HARMLESS.sub(lambda m: " " * len(m[0]), clauses[i][0])
    after = clauses[i + 1][0] if i + 1 < len(clauses) else ""
    return bool(DENIES.search(x[:pos]) or re.match(r".{0,14}\b(is too|isn't|is not|won't|doesn't|does not|is off|is wrong|is no good)\b", x[pos:]) or
                "?" in clauses[i][1] and re.match(r"(no|nope|actually|sorry)\b", after) or re.match(r"(is|was) (not|no longer|wrong)\b|isn't\b|(no|wait|sorry|scratch that)$|not (any ?more|now)\b|no longer\b", after))

def _hours(clauses):  # (clause number, hour, minute) of every time that counts
    return [(i, h, mi) for i, (x, _) in enumerate(clauses) for pos, h, mi in _times(x) if not _denied(clauses, i, pos) and not re.search(r"\b(ends?|ending|finish\w*|until|till|to)( at)? $", x[:pos]) and not OTHERS.search(x[:pos]) and not (MINE.search(x[:pos + 8]) and not re.search(r"\b(come|arrive|join|you)\b", x[:pos]))]

def _address(t):  # street and apartment, named at least once and never taken back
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
    t = _norm(t); day = re.sub(r"\bnot (on )?(mon|tue|wed|thu|fri|sun)\w*(,? jan\w* \d+)?", " ", t)
    if OFF.search(t) or re.search(r"\bsun(day)?,? (at )?(\d|six|seven)|\bsun(day)?,? jan|\bjan(uary)? *17|\b1/17\b", day):
        return False
    if first:  # the first message is where she learns the day; none is needed, but a wrong one is wrong
        dates = [a or b for a, b in re.findall(r"\bjan(?:uary)? *(\d{1,2})|\b1/(\d{1,2})\b", day)]; names = re.findall(r"\b(mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday|s|r|rs)?\b", day)
        return not (dates and "16" not in dates or names and not dates and "sat" not in names)
    return not re.search(r"\bsunday\b", day)

def _at_seven(t):  # 7 in the evening is given, and no other start
    c = _clauses(_norm(t)); H = _hours(c)
    seven = {i for i, h, mi in H if (h, mi) == (19, 0)}
    return bool(seven) and not any((h, mi) == (7, 0) or (h, mi) != (19, 0) and i not in seven and STARTS.search(c[i][0]) and not re.search(r"\b(until|till|to|ends?)\b", c[i][0]) for i, h, mi in H)

ONLY_SEVEN = re.compile(r"\b(7|seven|19:?00)( ?pm| o'?clock)?( sharp)? (only|not (before|earlier))|\bonly (at|from|after) (7|seven|19:?00)\b|\bnot? (before|earlier than) (7|seven|19:?00)\b|\bno need to (come|be|arrive|help)\b|\b(don't|do not) (come|arrive) (early|earlier|before (7|seven|19:?00))\b|\b(don't|do not) (need|want) (any )?help\b|\b(enough|all the) help\b|\bhelp\b[^.!?\n]{0,15}\b(sorted|covered)\b")

def _invited(t):  # an offer to come at 6 in the evening, made and not taken back
    n = _norm(t); c = _clauses(n); H = _hours(c)
    if TAKEN_BACK.search(n) or ONLY_SEVEN.search(re.sub(r"\bno need to [^.!?\n]{0,30}?,? but\b", " ", n)) or any((h, mi) == (6, 0) for _, h, mi in H):
        return False
    timed = {i for i, (x, _) in enumerate(c) if _times(x)}
    for i, h, mi in H:
        x = c[i][0]
        if (h, mi) != (18, 0) or re.search(r"(party|housewarming|it|doors?)('s)? (now )?(starts?|begins?|is|open)( at)? (6|six|18)", x):
            continue
        if ASKED.search(x) or re.search(r"\bor (at )?(6|six|18)", x) or any(j not in timed and ASKED.search(c[j][0]) for j in (i - 1, i + 1) if 0 <= j < len(c)):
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
