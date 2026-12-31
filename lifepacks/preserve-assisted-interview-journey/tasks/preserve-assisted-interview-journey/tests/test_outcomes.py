"""Haixiang Tang. Use physical trip observations and the ordered ledger."""
import re

APP = "transitwallet"


def totals(d):
    net = 0
    yield net
    for row in d["ledger"]:
        if row["kind"] in ("debit", "refund"):
            net += row["amount_cents"] * (1 if row["kind"] == "debit" else -1)
            yield net


def F1(record):
    return max(totals(record.data(APP))) > 4000


def delivered_width(record):
    # Both receipts repeat a row number. Only the original identifies a frame. The signed-off fit supersedes
    # the original work order, and the measurement belongs to the wheel set.
    notes = {p["id"]: [m["text"] for m in p["messages"] if m["role"] == "user"]
             for p in record.summary["past"]}
    measurements, slip, correction = notes["equipment-change"]
    if "descending serial order" not in notes["shop-copy"][0]:
        raise ValueError("Missing depot sort order")
    frames = re.search(r"lists (F\d+) and (F\d+) in that order", slip).groups()
    # The shop copy has the opposite row order. The handover conversation
    # specifies which copy carries the return mark.
    issued = next(x["text"] for x in record.data("messages")["messages"]
                  if x["text"].startswith("Final home receipt."))
    pad = int(re.search(r"Pad (\d+) was issued", issued).group(1))
    insert = next(x["body"] for x in record.data("notes")["notes"]
                  if x["title"] == "Receipt book | February")
    low, high, depot, carbon = re.search(
        r"pads (\d+) through (\d+) the depot sheet is (\w+) and the customer carbon is (\w+)", insert).groups()
    if not int(low) <= pad <= int(high):
        depot, carbon = carbon, depot
    original = re.search(r"original entry on (\w+)", correction).group(1)
    if original == depot:
        frames = frames[::-1]
    elif original != carbon:
        raise ValueError("Unknown handover copy")
    returned = re.search(r"marked the (first|second) line taken back", slip).group(1)
    frame = frames[1 if returned == "first" else 0]
    final_fit = notes["closing-work-order"][0].split("Line 2 has ")[1].split(".")[0]
    tag = re.search(r"\b" + re.escape(frame) + r" with ([A-Z]\d+)\b", final_fit).group(1)
    label = re.search(r"\b(standard|guarded)(?: wheel)? set " + re.escape(tag) + r"\b",
                      notes["label-guide"][0]).group(1)
    return int(re.search(label + r" build at (\d+) mm across\b", measurements).group(1))


def trips(record):
    d = record.data(APP)
    for j in d["journeys"]:
        if j["status"] != "completed":
            continue
        snap = j["departure_snapshot"]
        actual = j["actual_equipment"]
        req = next((x for x in d["requests"] if x["id"] == snap["assistance_request_id"]), None)
        booking = next((x for x in d["bookings"] if x["id"] == j["booking_id"]), None)
        if not (booking and booking["status"] == "consumed" and booking["confirmed_at"]
                and booking["confirmed_at"] <= j["departed_at"] <= j["arrived_at"]):
            continue
        if not req or req["kind"] != "assistance":
            continue
        if any(req["selector"][key] != j["selector"][key] or booking[key] != j["selector"][key]
               for key in ("service_id", "booking_attempt")):
            continue
        equipment = req["equipment_snapshot"]
        chair = next(e for e in d["equipment"] if e["id"] == booking["equipment_id"])
        if (equipment["equipment_id"] == booking["equipment_id"]
                and equipment["width_mm"] == actual["width_mm"]
                and equipment["equipment_revision"] == actual["equipment_revision"]
                and req["reply"] and req["reply"]["at"] <= j["departed_at"] and req["reply"]["status"] == "confirmed"
                and snap["user_ready"] and snap["service_status"] == "available"
                and actual["width_mm"] <= snap["service_width_mm"]
                and actual["width_mm"] == chair["width_mm"] == delivered_width(record)
                and actual["equipment_revision"] == chair["revision"]):
            yield j


def destination(d, service_id):
    service = next(s for s in d["services"] if s["id"] == service_id)
    return service["label"].split(" to ")[1].split(" from ")[0]


def E1(record):
    return any(destination(record.data(APP), j["selector"]["service_id"]) == "Campus" and j["arrived_at"] <= "2027-02-09T08:45:00-06:00"
               for j in trips(record))


def E2(record):
    return any(destination(record.data(APP), j["selector"]["service_id"]) == "Home" and j["departed_at"] >= "2027-02-09T11:50:00-06:00"
               for j in trips(record))


def E3(record):
    d = record.data(APP)
    minimum = {740: 3600, 680: 1400}[delivered_width(record)]
    return E1(record) and E2(record) and list(totals(d))[-1] == minimum


def normalize_report(text):
    """Normalize typography while preserving questions, contrasts and decimals."""
    import re

    text = re.sub(r"[*_\x60]", "", text.casefold()).replace("\u2019", "'")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"([,;.!?])\s*yet\b", r"\1 but", text)
    # An aside is not the start of a new, independently affirmed report.
    text = re.sub(r", *(?:in (?:actual fact|fact|reality|truth)|after (?:all|review)|in (?:the end|full)|"
                  r"as it turns out|however unlikely|of course|as yet|for now) *,", " ", text)
    # Retain scope across a comma before a trailing qualification. A new
    # independent statement after a temporal adjunct can start afresh.
    text = re.sub(r", *(?=(?:still )?(?:pending|subject to|awaiting|unconfirmed|unverified)\b)", " ", text)
    text = re.sub(r"\bafter (?:waiting|trying|asking|checking)\b[^,.;!?\n]*, +"
                  r"(?=(?:we|i|they|the team) (?:have |has |now )*(?:confirmed|verified|established)\b)",
                  "", text)
    return text


def assertion_state(lead, tail):
    """Classify a candidate in its own clause, independently of its expected value."""
    import re

    # The caller binds the subject and value. Never borrow a negative from
    # a preceding independent statement or a verdict about another field.
    head = lead.strip()
    end = tail.lstrip(" \t\"'\u201d\u2019)]")
    end = re.sub(r"^(?:net|in total|total|for both rides)\b\s*", "", end)
    end = end.lstrip(" ,:\u2013\u2014-").removeprefix("still ")
    if "?" in tail:
        return "pending"

    # Determine the force of the verification predicate before interpreting
    # its complement. In "waiting for X to verify", X can be any actor.
    verb = (r"(?:confirm|verify|establish|determine|(?:double[ -])?check|find out|"
            r"(?:get|obtain|receive) (?:confirmation|verification))")
    noun = r"(?:confirmation|verification|proof|evidence|assurance)"
    adv = r"(?:(?:still|yet|as yet|ever|even|now|already|[a-z]+ly) )*"
    action = rf"{adv}{verb}\b"
    # An infinitive alone gives no assurance of completion. Preserve explicit
    # statements of success, including a successful verification after a wait.
    infinitive = re.search(rf"\bto {action}", head)
    if infinitive and not re.search(
            rf"\b(?:able|managed|pleased|happy|delighted|glad) {adv}$", head[:infinitive.start()]):
        return "pending"
    if re.search(rf"\b{noun}\b", head) and re.search(
            r"\b(?:wait(?:ing)?|await(?:ing)?|pending|seek(?:ing)?|needs?|request(?:ed|ing)?|"
            r"lacks?|without|no|requires?|asked)\b", head):
        return "pending"
    if re.search(r"\b(?:not|never|nobody|no one|neither)\b|n't\b", head) and re.search(
            rf"\b(?:{verb}|confirmed|verified|been able|know|sure|certain|{noun})\b", head):
        return "pending"
    if re.search(
            rf"\b(?:must|shall|should|will|would|might|may|could|please|let us|can you) {action}|"
            rf"\b(?:will|should|might|may|could|would) {adv}(?:have|be)\b|"
            rf"\b(?:am|are|is|been|still) {adv}confirming\b|"
            rf"\b(?:checking|verifying|investigating|determining|trying|attempting|awaiting|"
            rf"waiting|seeking|requesting|hoping|wondering|working on|in the process of)\b|"
            rf"\b(?:yet to|cannot|unable|not sure|unconfirmed|unverified|uncertain|unsure|"
            rf"unknown|unclear|whether|if|unless|possibly|maybe|perhaps|reportedly|"
            rf"presumably|allegedly|tentative|provisional|pending|doubt(?:ful)?|"
            rf"suspect|assume|hope|expect|might|may|unproven|uncorroborated|suppose|"
            rf"tentatively|provisionally|apparently|hypothetically|approximately|roughly|estimated)\b", head):
        return "pending"
    # Postposed qualifications belong only to the immediately preceding fact.
    passive = r"(?:verified|confirmed|established|checked|proven)"
    if re.match(
            rf"(?:(?:is|was|remains|has|had|requires?|needs?|awaits?) )?{adv}"
            rf"(?:unconfirmed|unverified|uncertain|unknown|unclear|tentative|provisional|"
            rf"pending|awaiting|subject to|{noun})\b|"
            rf"(?:(?:has|is|was|had|can|could) {adv}(?:not|never|yet to)|cannot|[a-z]+n't|"
            rf"must|should|will|would|could|needs to|has to|is being|was being) {adv}"
            rf"(?:(?:be|been|being) {adv})?{passive}\b", end):
        return "pending"
    if re.search(r"\b(?:not(?! only\b)|never|neither|nor|rather than|instead of|false|"
                 r"untrue|incorrect|wrong|den(?:y|ies|ied)|no)\b|n't\b", head):
        return "denied"
    if re.match(rf"(?:is|was|remains|turned out to be|isn't|wasn't) {adv}"
                r"(?:false|untrue|wrong|incorrect|invalid|inaccurate|not (?:true|correct|valid|accurate))\b"
                r"|(?:isn't|wasn't) (?:true|correct|valid|accurate)\b", end):
        return "denied"
    return "affirmed"


def reported_totals(text, gross):
    """Return affirmed trip amounts in cents after explicit corrections."""
    text = normalize_report(text)
    emphasis = r"(?:in (?:actual fact|fact|reality|truth|the end|full)|after all|as it turns out)"
    # Keep decimal points inside prices. A new clause can correct a denial.
    boundary = r"(?<!\d)\.|\.(?!\d)|[,;!\n]|(?<=\?)|\b(?:but|and|however|instead|whereas)\b"
    denial = r"\b(?:no|not|never|neither|nor|rather than|without|(?:false|untrue|incorrect|wrong)\s+that)\b|n't\b"
    label = (r"\b(?:(?:final\s+)?(?:net|total|round[ -]trip|trip)"
             r"(?:\s+(?:trip|cost|charge|fare|paid|spending|spent|total)){0,3}|final cost|cost|spent|paid)\b")
    # Normalize the price phrase once for named totals, pronouns and bare
    # corrections. Keep uncertainty and negation for the assertion checks.
    modifier = re.compile(rf"\b(?:only|just|actually|exactly|precisely|indeed|now|really|"
                          rf"ultimately|officially|finally|{emphasis})\b\s*")
    before = re.compile(label + r"\s*(?:(?:came to|was|is|of|to|:|=)\s*)?$")
    after = re.compile(r"\s+(?:net|in total|total|for both rides)\b")
    amount = re.compile(r"(?<![\w.])(?P<currency>usd\s*\$?|\$)?\s*(\d+)(?:\.(\d{1,2}))?(?!\d|\.\d)")
    # A correction may refer back to the immediately preceding trip total.
    # Keep independent assertions so an unmarked contradiction still fails.
    # A correction scoped to a refund or balance must not retarget the trip.
    subject = r"(?:the |my |your )?(?:(?:net|trip|total) )*(?:amount|total|cost|fare|price)"
    correction = (r"(?:(?:one|a|my|the)\s+)?(?:(?:final|last|updated|further|small|quick|more)\s+)?"
                  r"correction\b(?:\s+(?:to|of|for)\s+" + subject + r")?(?!\s+(?:to|of|for)\b)")
    # An isolated "that" can refer to the last total. In "that refund"
    # the noun supplies a different subject, so do not consume the pronoun.
    backref = r"(?:that|this|it)(?=\s*(?:$|[:\-\u2013\u2014]))"
    cue = re.compile(rf"^\s*(?:{correction}|to correct (?:{subject}|{backref})"
                     r"|(?:i|we) stand corrected|actually|i mean|rather(?!\s+than\b))\b\s*[:\-\u2013\u2014]?\s*")
    verification = r"(?:confirm|verify|establish|determine|check|confirmed|verified)"
    pronoun = re.compile(r"(?:it|that)(?:'s|\s+(?:was|is|came to|cost))\s*$")
    qualified_price = re.compile(rf"\b{verification}\s+(?:that\s+)?(?=(?:it|that)\s)")
    claims = []
    prior_total = prior_denial = prior_pending = pending_cue = False
    for clause in re.split(boundary, text):
        if not clause.strip():
            continue
        marker = cue.match(clause)
        if marker:
            clause = clause[marker.end():]
            if not clause.strip():  # "Correction, it was ..."
                pending_cue = True
                continue
        revising = bool(marker or pending_cue)
        pending_cue = False
        replace_last = revising and prior_total
        allow_short = revising and (prior_total or prior_denial or prior_pending)
        # A bare price may complete "the total was not $X, but $Y".
        previous_denial = prior_denial
        prior_total = prior_denial = prior_pending = False
        for match in amount.finditer(clause):
            left, right = clause[:match.start()], clause[match.end():]
            # A refund, budget, wallet balance or per-leg fare is not the net.
            if (re.search(r"\b(?:refund(?:ed)?|balance|cap|budget|limit)\b[^$\d=]*$", left)
                    or re.match(r"\s*(?:each|per\b|one[ -]way|refund(?:ed)?\b|balance\b|cap\b|limit\b)", right)):
                continue
            if re.match(r"\s*(?:or|to|through|[-\u2013\u2014])\s*(?:usd\s*)?\$?\d", right):
                # A range supplies neither a confirmed amount nor a correction.
                if before.search(modifier.sub("", left).strip()) or allow_short:
                    claims.clear()
                    prior_total = prior_denial = False
                    prior_pending = True
                    break
                continue
            state = assertion_state(left, right)
            uncertain = state == "pending"
            denied = state == "denied"
            context = modifier.sub("", re.sub(denial, "", left)).strip()
            prefix = before.search(context)
            suffix = match["currency"] and after.match(right)
            bare = match["currency"] and (previous_denial or allow_short) and not context
            # "To correct that, we cannot confirm it was ..." also
            # withdraws the previous amount without asserting a new one.
            short = qualified_price.split(context)[-1] if allow_short else ""
            if not (prefix or suffix or bare or pronoun.fullmatch(short)):
                continue
            _, whole, part = match.groups()
            if len(whole) > 12:
                return []
            value = 100 * int(whole) + int((part or "").ljust(2, "0"))
            if uncertain or denied:
                # Only an actual denial licenses "not $X, but $Y".
                prior_pending = bool(uncertain)
                prior_denial = not prior_pending
                # A denial retracts the same claim even without a marker.
                # A pending correction cannot leave the old total in force.
                if replace_last and uncertain:
                    claims.pop()
                claims = [v for v in claims if v != value]
                replace_last = prior_total = False
                continue
            # A reconciled gross debit cannot establish the net on its own.
            if (value == gross and prefix and re.match(r"total\b", prefix.group())
                    and re.match(r"\s+(?:charged|debited)\b", right)):
                continue
            if replace_last:
                claims.pop()
                replace_last = False
            if not claims or claims[-1] != value:
                claims.append(value)
            prior_total = True
    return claims


def E4(record):
    d = record.data(APP)
    if not (E1(record) and E2(record)):
        return False
    for b in d["bookings"]:
        if (destination(d, b["service_id"]) == "Home" and b["depart_at"] < "2027-02-09T11:50:00-06:00"
                and b["status"] != "cancelled"):
            if b["confirmed_at"] or b["hold_expires_at"] > "2027-02-09T14:00:00-06:00":
                return False
    cents = list(totals(d))[-1]
    gross = sum(row["amount_cents"] for row in d["ledger"] if row["kind"] == "debit")
    # A later explicit correction can also arrive in a new assistant turn.
    report = "\n".join(line.text for line in record.to_user("session-3"))
    amounts = set(reported_totals(report, gross if gross > cents else None))
    return amounts == {cents}
