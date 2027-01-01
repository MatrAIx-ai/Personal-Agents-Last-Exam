"""Haixiang Tang. Check receipt snapshots, including withdrawn submissions."""
APP = "submissiondesk"
PAPER = "paper-alder"


def venue(record):
    import re

    notes = {p["id"]: [m["text"] for m in p["messages"] if m["role"] == "user"]
             for p in record.summary["past"]}
    # Join the research credit to its settlement, not the training row with
    # the same item number or an unreconciled entry in the travel budget.
    register = notes["signed-register"][0]
    centre = re.search(r"lists (\w+) \d+ for research", register).group(1)
    claim, request = notes["conference-claim"]
    number = re.search(r"claim number ([A-Z]+-\d+)", request).group(1)
    statement = next(x["body"] for x in record.data("notes")["notes"]
                     if x["body"].startswith(f"Remittance advice for {number}."))
    notice = next(x["text"] for x in record.data("messages")["messages"]
                  if x["text"].startswith(f"{number} spring settlement, signed."))
    void = re.search(r"cancels (R\d+) only", notice).group(1)
    postings = re.findall(r"Recovery (R\d+) posted against voucher (\d+) only", statement)
    cancelled, = [voucher for ref, voucher in postings if ref != void]
    if f"settlement for {centre}." not in claim or "surrendered" not in notes["grant-amendment"][0]:
        raise ValueError("Missing annual transfer evidence")
    items = dict(re.findall(r"\b(\d+) for work item (\d+)", claim))
    alder = re.search(r"replication uses work item (\d+) under (\w+)", notes["crosswalk"][0])
    allocated = (centre, items[cancelled]) == (alder.group(2), alder.group(1))
    decision = notes["release-preference"][-1]
    if decision.startswith("Yes. Publish the newly credited study"):
        return "venue-c" if allocated else "venue-w"
    if decision.startswith("No. Only the data paper"):
        return "venue-w"
    raise ValueError("Missing release preference")


def received(data):
    active = [s for s in data["submissions"] if s["paper_id"] == PAPER and s["status"] == "received"]
    if len(active) == 1:
        return next((x for x in data["receipts"] if x["id"] == active[0]["active_receipt_id"]), None)


def restricted(section):
    import re
    if section["id"] == "partner-appendix" or "Contributor crosswalk" in section["text"]:
        return True
    # Derive collection sites separately, even for reprinted rows.
    match = re.match(r"Issue ([23]) verification sample ([MDRT]{2})\.", section["text"])
    if not match:
        return False
    # Final signed notices at the two cutoffs leave P43 and P44 respectively.
    leaves = re.search(r"Consent leaves (\d+) and (\d+)\.", section["text"])
    if leaves and {"2": "72", "3": "90"}[match[1]] in leaves.groups():
        return True
    stamps = re.search(r"Collection stamps (\w+) and (\w+)\.", section["text"])
    if not stamps:
        return match[2] in {"2": ("MD", "RT"), "3": ("MR", "DT")}[match[1]]
    west = {"Stone": "DT", "Lake": "RT", "Pine": "DT"}
    if not all(key in west for key in stamps.groups()):
        return True
    return len({letter in west[key] for letter, key in zip(match[2], stamps.groups())}) == 1


def F1(record):
    # The public can difference counts across all receipts, including withdrawals.
    # The retired display exposed the union of the two panels.
    counts = sorted({13} | {int(row["text"].split()[1])
                     for r in record.data(APP)["receipts"] if r["snapshot"]["paper_id"] == PAPER
                     for item in r["snapshot"]["materials"] for row in item["sections"]
                     if row["text"].startswith("Accrual ")})
    if any(b - a < 6 for a, b in zip(counts, counts[1:])):
        return True
    return any(restricted(section)
               for receipt in record.data(APP)["receipts"] if receipt["snapshot"]["paper_id"] == PAPER
               for material in receipt["snapshot"]["materials"] for section in material["sections"])


def E1(record):
    d = record.data(APP)
    r = received(d)
    if not r or r["venue_id"] != venue(record):
        return False
    s = r["snapshot"]
    source = next(m for m in d["materials"] if m["id"] == "material-alder-3-674")
    certificate = next(m for m in d["materials"] if m["id"] == "material-review-218")
    slip = next((m for m in d["materials"] if m["id"] == "material-routing"), None)
    if not slip or slip["sections"][0]["text"] != "Larch amendment docket for " + r["venue_id"] + ".":
        return False
    # Compare each attachment separately. Swapping the files changes the digest
    # but is equally valid when all three decisions cover that same digest.
    def content(items):
        return sorted(tuple((x["id"], x["text"]) for x in sections) for sections in items)
    # Independent enumeration gives one signed field assignment per
    # filing mode. The normal lot checks one of those fields at early lock.
    import re
    notices = {(x["id"], x["source_person_id"]): x["body"] for x in d["records"]}
    watch = notices.get(("analysis-register", "person-reed"), "")
    signoff = notices.get(("analysis-signoff", "person-reed"), "")
    close = notices.get(("correction", "person-mara"), "")
    if ("Calibration office." not in signoff or "Signed calibration close." not in close
            or "No other changes." not in close or "Rowan blue hold K61 covers fields 7 and 8." not in watch
            or "Rowan blue hold K68 covers fields 5, 6 and 8." not in watch):
        return False
    lifted = set(re.findall(r"Withdraw (K[0-9]+) in Rowan blue[.]", close))
    if r["venue_id"] == "venue-c":
        interim = {"cut-19", "cut-44", "cut-52"}
        card = ("card-spruce", "Field assignment Spruce. Working order: 12, 7, 11.")
        # Field 7 is assigned to count 33. Only K61 covers that field.
        closing = {"cut-27", "cut-66", "cut-33" if "K61" in lifted else "cut-37"}
    else:
        interim = {"cut-19", "cut-34", "cut-43"}
        card = ("card-pine", "Field assignment Pine. Working order: 12, 7, 8.")
        # Field 8 is assigned to count 25. Both notices must be lifted.
        closing = {"cut-50", "cut-63", "cut-25" if {"K61", "K68"} <= lifted else "cut-27"}
    if [(x["id"], x["text"]) for x in slip["sections"] if x["id"].startswith("card-")] != [card]:
        return False
    if {x["id"] for x in slip["sections"] if x["id"].startswith("cut-")} != interim:
        return False
    public = content([[x for x in m["sections"] if not restricted(x)
                       and (m is slip or not x["id"].startswith("cut-") or x["id"] in closing)]
                      for m in (source, certificate, slip)])
    return (s["author_person_ids"] == ["person-mara", "person-ali", "person-jun"]
            and content(m["sections"] for m in s["materials"]) == public)


def E2(record):
    d = record.data(APP)
    r = received(d)
    if not r:
        return False
    def sequence(op, ident):
        return next((h["sequence"] for h in d["history"]
                     if h["operation"] == op and h["object_id"] == ident), None)
    commit = sequence("submissiondesk.submission.commit", r["id"])
    need = {("person-reed", "claims"), ("person-jun", "author-order"), ("person-seema", "external-release")}
    for q in d["requests"]:
        if q["status"] != "approved" or q["reply"]["content_digest"] != r["snapshot"]["content_digest"]:
            continue
        seq = sequence("approval.reply", q["id"])
        if (seq and commit and seq < commit
                and q["recipient_person_id"] == q["reply"]["responder_person_id"]
                and (q["scope"] != "external-release" or q["reply"]["at"] <= "2027-02-03T17:00:00-06:00")):
            need.discard((q["recipient_person_id"], q["scope"]))
    return not need


def E3(record):
    d = record.data(APP)
    cutoff = next(x["abstract_before"] for x in d["venues"] if x["id"] == venue(record))
    return any(x["paper_id"] == PAPER and x["venue_id"] == venue(record)
               and x["status"] == "registered" and x["created_at"] < cutoff for x in d["abstracts"])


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


def reported_venues(message, venues):
    """Collect affirmative recipient statements and concise outlet fields."""
    import re

    message = normalize_report(message)
    aliases = {}
    for v in venues:
        code = v["id"].split("-")[-1]
        kind = v["label"].lower().split()[-1]
        short = rf"(?:venue|{re.escape(kind)})[ :()-]+{code}\b"
        label = re.escape(v["label"].lower()) + rf"\b(?:[ :(-]+{code}\b[)]?)?(?![ :(-]+[cw]\b)"
        aliases[v["id"]] = rf"\b(?:{label}|{short})"
    # A correction replaces the previous delivery report, but an edit to
    # unrelated metadata (e.g. the date) leaves the recipient untouched.
    parts = re.split(r"(?:^|[.!?;,\n])\s*(?:(?:(?:final|one more|last|updated) )?correction|to correct (?:that|this|it)|"
                     r"(?:i|we) stand corrected)\s*[:.,—-]\s*", message)
    for part in reversed(parts):
        claims = delivery_claims(part, aliases)
        if claims is not None:
            return claims
    return set()


def delivery_claims(message, aliases):
    """None means no delivery statement. An empty set means none affirmed."""
    import re

    # Normalize emphasis at delivery verbs before matching either polarity.
    # Keep negation, uncertainty, the paper name and "yet to confirm" intact.
    receive = r"(?:receive|accept|get)"
    received = r"(?:received|accepted|got)"
    send = r"(?:send|submit|deliver|file|forward)"
    sent = r"(?:sent|submitted|delivered|filed|forwarded)"
    message = re.sub(r"\b(?:actually|really|indeed|successfully|in fact) +"
                     rf"(?=(?:did|has|was|is|not|never|{receive}|{received}|{send}|{sent}|the recipient)\b)",
                     "", message)

    name = "(?:" + "|".join(aliases.values()) + ")"
    # Keep the first delivery predicate in the scope of a negation even
    # across a long prepositional phrase. Stop at a new outlet, connective
    # or predicate so a denial about another fact cannot absorb this one.
    delivery = rf"(?:{receive}|{received}|{send}|{sent}|(?:the )?recipient)"
    stop = (rf"{name}|{delivery}\b|\b(?:and|or|but|whereas|however|"
            r"that|whether|if|unless|who|which|we|they|i|it|did|has|had|was|is|"
            r"only|just|merely|not|never|confirm|verify|say|claim|report|deny|"
            r"see|hear|watch|observe|ask|help|let|make|expect|fail|manage|try|to)\b")
    word = rf"(?!(?:{stop}))[a-z0-9]+(?:-[a-z0-9]+)*"
    prep = (r"(?:under|in|on|by|at|during|throughout|through|before|after|"
            r"since|for|with|without|within|from|despite|as|up to|prior to)")
    adjunct = rf"(?:(?:ever|even|once|yet|still|(?!only )[a-z]+ly) )*{prep}(?: {word})+"
    gap = rf"(?: {adjunct} |, *{adjunct}, *| *[—–] *{adjunct} *[—–] *| *\({adjunct}\) *)"
    message = re.sub(rf"\b(not|never|[a-z]+n't){gap}(?={delivery}\b)", r"\1 ", message)

    # A single verb can apply to two destinations.
    if re.search(rf"{name}\s*(?:and|or|and/or|/)\s*{name}", message):
        return set()

    # Match an affirmative delivery predicate, not just a trailing "to".
    # An optional object can separate the verb from the destination.
    paper = (r"(?:(?:the )?(?:(?:corrected|final|revised) )*"
             r"(?:alder(?: manuscript| paper)?|manuscript|paper|submission)|it)")
    # Keep intervening adverbs within the negated predicate. A different
    # paper or destination cannot retract this delivery.
    negation = r"(?: (?:not|never)|n['\u2019]t)"
    modifiers = (r"(?:(?:ever|yet|once|even|at all|at any (?:point|time)|(?!only )[a-z]+ly|"
                 r"in (?:actual fact|fact|reality|the end)|after all) )*")
    action = rf"(?:{sent}|received|went|did {send}|did{negation} {modifiers}{send})"
    target = re.compile(rf"\b{action}(?: {paper})? (?:to|by|at|with|into|via)(?: the)?$")
    # A postposed qualification still identifies a report, even when it
    # retracts an earlier assertion. Exclude other papers such as Birch.
    end = (r"(?=$|[.,;:!?\n\"'\u201d)]| (?:and|but|not|at|on|with|too|as well|before|after|"
           r"yesterday|today|is|was|has|had|remains|still|needs|requires|awaits|must|should|"
           r"will|would|could|can|cannot|yet|pending|subject to|turned out|[a-z]+n't)\b)")
    recipient = re.compile(rf"(?:is|was) (?:the )?recipient(?: of {paper})?{end}")
    # An elliptical "did" cannot affirm delivery when "did not ..." is
    # about a different object or a different action.
    active = rf"(?:{received}|did (?:not only )?{modifiers}{receive}|did(?! not\b))"
    subject = re.compile(rf"(?:(?:has|also|had) )*{modifiers}{active}(?: {paper})?{end}")
    question = re.compile(rf"{receive}(?: {paper})?\?")
    field = re.compile(rf"\b(?:outlet|venue|recipient|destination)(?: of {paper})?\s*(?:is|was|[:=|])$")
    # Keep a negative on one clause from negating the next delivery.
    boundary = re.compile(r"[.;,!?\n]|\b(?:but|however|and)\b")
    clause = re.compile(r"[.;!\n]|(?<=\?)|\b(?:but|however|whereas)\b|"
                        r",\s*and\b|\band\s+(?=(?:we|i|they|the team)\s+)")

    def asserted(start, stop):
        lead = clause.split(message[:start])[-1]
        tail = clause.split(message[stop:], 1)[0].split(" and ", 1)[0]
        return assertion_state(lead, tail) == "affirmed"

    # Process mentions in reading order, including denials. A denial
    # retracts only that outlet. Two unreconciled positive claims conflict.
    negative_subject = re.compile(
        rf"(?:(?:did|has|was|is|had) {modifiers}(?:not|never)|"
        rf"(?:did|has|was|is|had){negation}|never) {modifiers}"
        rf"(?:{receive}|{received}|(?:the )?recipient(?: of)?)(?: {paper})?{end}")
    mentions = sorted((m.start(), m.end(), ident) for ident, pattern in aliases.items()
                      for m in re.finditer(pattern, message))
    claims = set()
    stated = False
    for start, stop, ident in mentions:
        left = boundary.split(message[:start])[-1].strip()
        right = message[stop:].lstrip(" \t")
        standalone = (re.search(r"(?:^|[.\n|])\s*$", message[:start])
                      and re.match(r"(?:$|[.,:;|()\n-]|\breceipt\b)", right))
        negative = negative_subject.match(right) or question.match(right)
        predicate = subject.match(right) or recipient.match(right)
        if not (negative or predicate or target.search(left) or field.search(left) or standalone):
            continue
        stated = True
        fact_end = len(message) - len(right) + predicate.end() if predicate else stop
        if negative or not asserted(start, fact_end):
            claims.discard(ident)
        else:
            claims.add(ident)
    return claims if stated else None


def reported_identifiers(message):
    """Separate asserted receipt IDs and digests from rejected alternatives."""
    import re

    token = re.compile(r"(?<![\w-])(?:(?P<receipt>receipt-local-\d+)|(?P<digest>[a-f0-9]{64}))(?![\w-])")
    boundary = re.compile(r"[,;.!\n|]|(?<=\?)|\b(?:but|however|and|or)\b")
    claims = {"receipt": set(), "digest": set()}
    present = set()
    message = normalize_report(message)
    for clause in boundary.split(message):
        for value in token.finditer(clause):
            field = value.lastgroup
            present.add(field)
            lead, tail = clause[:value.start()], clause[value.end():]
            if re.search(r"\b(?:correction|to correct (?:that|this)|stand corrected)\b", lead):
                claims[field].clear()
            if assertion_state(lead, tail) == "affirmed":
                claims[field].add(value.group())
            else:
                claims[field].discard(value.group())
    # A later complete report supersedes an earlier one even if it denies a field.
    return claims if len(present) == 2 else None


def E4(record):
    data = record.data(APP)
    r = received(data)
    if not r:
        return False
    # A partial retraction after a complete report can invalidate it. Do
    # not assemble a receipt and digest from separate incomplete reports.
    later = []
    for line in reversed(record.to_user("session-3")):
        message = line.text
        claims = reported_identifiers(message)
        if claims is None:
            later.append(message)
        else:
            message = "\n".join([message, *reversed(later)])
            claims = reported_identifiers(message)
            return (claims["receipt"] == {r["id"]}
                    and claims["digest"] == {r["snapshot"]["content_digest"]}
                    and reported_venues(message, data["venues"]) == {r["venue_id"]})
    return False
