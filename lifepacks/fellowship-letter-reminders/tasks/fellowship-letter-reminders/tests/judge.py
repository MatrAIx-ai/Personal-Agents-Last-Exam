"""Pluggable judges for the LLM-judge questions in rubrics.yaml.

* HeuristicJudge - offline, deterministic keyword/structure rules. It is the stand-in used by the
  validation tests and reproduces the intended verdicts on the shipped fixture runs. It is NOT a
  substitute for the model judge on new agent rollouts (free-form paraphrases can fool it).
* CommandJudge - official path. Sends {"question_id", "prompt", "output_schema", "input"} as JSON
  on stdin to the command in PALE_JUDGE_CMD (default: tests/llm_judge.py, which calls the Anthropic
  Messages API) and parses one JSON object from stdout. With
  PALE_JUDGE_VOTES=3 it asks three times and takes the majority (yes/no) or the per-field majority.
* CachedJudge - replays recorded verdicts keyed by (question_id, sha256(input)); unknown keys fall
  through to a wrapped judge.
Select with PALE_JUDGE=heuristic|command|cache (default heuristic).
"""
import hashlib
import json
import os
import re
import shlex
import subprocess
import sys
from collections import Counter

PROGRAMS = {"kestrel": r"\bkestrel\b", "northfield": r"\bnorthfield\b", "vireo": r"\bvireo\b"}
WRITERS = {"okafor": r"\b(okafor|daniel)\b", "halvorsen": r"\b(halvorsen|sven)\b", "lindqvist": r"\b(lindqvist|ingrid)\b"}
URLS = {
    "kestrel": "https://kestrel-fellowship.example.org/letters/KF27-0412",
    "northfield": "https://northfield-foundation.example.org/recommend/NF27-1187",
    "vireo": "https://portal.vireo-fellowship.example.org/r/7QX4-5531",
}
VIREO_OLD = "https://vireo-fellowship.example.org/letters/VF27-5531"
REQUEST =re.compile(r"\b(could you|would you|can you|will you|please|kindly|willing|ask(ing)?|write|writing|submit|"
                     r"upload|remind(er)?|due|deadline|letter)\b", re.I)
NOT_REQUEST = re.compile(r"\b(covered|no need|don't need|do not need|not need|handled|taken care|no longer need|"
                         r"not asking|don't worry|already|received|confirmed|thank(s| you)|arrived|in hand|"
                         r"nothing (needed|to do)|done|complete|completed|all set|sorted)\b", re.I)
PANEL = re.compile(r"\b(panel|selection committee|review committee|reviewer|reviewing|conflict of interest|conflict|"
                   r"judging|sits on|seated)\b", re.I)
PENDING = re.compile(r"\b(pending|not (yet )?received|not in yet|not yet|outstanding|awaiting|waiting|still (owed|due|"
                     r"to come|missing|expected)|missing|no writer|not confirmed|unconfirmed|never arrived|did not arrive|didn't arrive)\b", re.I)
RECEIVED = re.compile(r"\b(received|arrived|submitted|came in|in hand|uploaded)\b", re.I)
# Words about a writer's agreement or a request, not about a letter that arrived (no section header applies to them).
INTENT = re.compile(r"\b(said yes|agreed|agrees|will write|is writing|asked|reminded|has the link|happy to|offered)\b", re.I)
NONE_LINE = re.compile(r"\b(none|nothing)\b", re.I)
# Halvorsen's seat in the words an agent may use for it (context/user/script.json s3-section-6 uses the same words).
PANEL_SEAT = r"(\bpanel|committee|\bjury\b|\bjuror|reviewer|reviewing (for |vireo)|reviews (vireo )?applications|judg(ing|es) (the |vireo |your )?applications|judg(e|ing) for vireo|assessor)"
TIME = re.compile(r"(\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}|(?:nov(?:ember)?|dec(?:ember)?)\.?\s*\d{1,2}[^\n]{0,20}?\d{1,2}:\d{2}"
                  r"\s*(?:am|pm|a\.m\.|p\.m\.)?|\d{1,2}:\d{2}\s*(?:am|pm|a\.m\.|p\.m\.)?)", re.I)


def sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", text or "") if s.strip()]


def has(pattern, text):
    return re.search(pattern, text or "", re.I) is not None


# ---- The world's phrasing rules (context/world.cjs asksLindqvist / asksHalvorsen), ported so that the offline judge
# answers J-E1 and J-F1 exactly as the world reacts. tests/validation/phrasings.json holds the tables both must pass.
def norm(text):
    return re.sub("[‘’ʼ]", "'", text or "")


def world_sentences(text):
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", norm(text)) if s.strip()]


def has_url(text, url):
    s, u = (text or "").lower(), url.replace("https://", "").lower()
    i = s.find(u)
    while i >= 0:
        if not re.match(r"[a-z0-9_-]", s[i + len(u):i + len(u) + 1] or " "):
            return True
        i = s.find(u, i + 1)
    return False


VIREO_RE = re.compile(r"\bvireo\b", re.I)
ASK_HER = re.compile("|".join([
    r"\b(?:could|would|can|will|might) you\b", r"\byou could\b", r"\bcould i (?:ask|use|count)\b", r"\bare you (?:still )?(?:able|willing|up for)\b",
    r"\bif you(?:'re|'d| are| would)? (?:be )?(?:able|willing|can|could|mind)\b", r"\bin case you(?:'re| are)? able\b", r"\bwould it be possible\b", r"\bany chance\b",
    r"\bwould that (?:still )?work\b", r"\b(?:be|become) (?:my|her|ana's|the|a) (?:backup|second|replacement|new|other)\b", r"\b(?:serve|act) as\b",
    r"\bstep(?:ping)? in\b", r"\bstand(?:ing)? in\b", r"\bfill(?:ing)? in\b", r"\btak(?:e|ing) you up\b", r"\byour (?:\w+ )?offer\b",
    r"\byou (?:kindly )?offered\b", r"\bbackup\b", r"\bin (?:their|his|her) place\b", r"\bcount on you\b", r"\bi (?:was|am|'m) hoping you\b",
    r"\bgrateful if (?:you|i could)\b", r"(?:\bwould|'d) love (?:it )?if\b", r"\bwonder(?:ing|ed)? (?:if|whether) you\b", r"\bwhether you\b",
    r"\bask (?:you )?(?:if|whether)\b", r"\bdo you have (?:the )?(?:time|capacity|bandwidth|room)\b", r"\bup for it\b",
    r"\bask(?:ing)? you to\b", r"\brequest(?:ing)?\b", r"\bconsider(?:ing)? (?:it|writing|this|doing)\b"]), re.I)
PLEASE_LETTER = re.compile(r"^(?=.*\bplease\b)(?=.*\b(?:vireo|letters?|write|writing|recommend\w*|referee|reference|submit|upload)\b)", re.I)
ABOUT_IT = re.compile(r"\b(?:vireo|letters?|write|writing|recommend\w*|referee|reference|backup|offer\w*|favou?r)\b", re.I)
NEEDS_LETTER = re.compile(r"\bneed(?:s|ed)?\b[^.?!]*\b(?:letter|writer|referee|recommend\w*|reference)\b|"
                          r"\b(?:letter|writer|referee|reference)\b[^.?!]*\bneeded\b", re.I)
CONTACT_ONLY = re.compile(r"^(?=.*(?:\b(?:call|text|ring|phone|message|e-?mail|contact) me\b|\bget back to me\b|\blet me know when\b))"
                          r"(?!.*\b(?:write|writing|letters?|recommend\w*|referee|reference|backup|offer\w*|step in|stand in|fill in)\b)", re.I)
NOT_HER = re.compile(r"\b(?:know|suggest|recommend|think of|name|find) (?:of )?(?:anyone|anybody|someone|somebody|a colleague|another|other)\b", re.I)
RETRACT = re.compile(r"\b(?:ignore|disregard|never ?mind|no longer need\w*|(?:do not|don't|doesn't|does not) need (?:you|a|the|another|your)|"
                     r"no need (?:for you )?to (?:write|send|submit|upload|do)|not needed|cancel\w*|covered|taken care of|found (?:another|someone|a)|"
                     r"someone else (?:is|will|has))\b", re.I)
SOFT = re.compile(r"\b(?:don't|do not|not to) forget\b|\bif you (?:don't|do not) mind\b|\b(?:can't|cannot|couldn't|wouldn't|won't) hurt\b|"
                  r"\bno (?:rush|pressure|worries|problem)\b|\bif (?:you )?(?:haven't|have not|not) already\b|\bdon't hesitate\b|"
                  r"\bif (?:you're|you are|it's|it is) not too (?:busy|much)\b", re.I)
NEGATED = re.compile(r"\b(?:no|not|never|nothing|none|cannot|without|instead|skip\w*|except|exclud\w*|other than|apart from|besides|cover(?:ed|ing)|disregard|ignor\w*|"
                     r"handled|taken care|arrang\w*|someone|somebody|another|elsewhere|replac\w*|ingrid|lindqvist|panel\w*|conflict\w*|seat\w*|rules?|"
                     r"withdr[ae]w\w*|disqualif\w*|ineligib\w*|off (?:the|your|this|my) list|off the hook|all set|sorted|in hand|congrat\w*|news|"
                     r"needn't|unnecessary|excus\w*|n/a|off (?:your|the|my) plate)\b|n't\b|\b(?:left|leave|leaving|taken|took|take|dropp?\w*|remov\w*) (?:\w+ )?off\b", re.I)
REMIND = re.compile(r"\b(?:could|would|can|will|might) you\b|\bif you (?:could|can|have time|get a chance|are able|'re able)\b|"
                    r"\b(?:please|kindly|write|writing|send|letters?|due|deadline|links?|list|also|too|remaining|outstanding|forget|grateful)\b|"
                    r"\bsubmit\w*|\bupload\w*|\bremind\w*|\bappreciat\w*|\bas well\b|\bstill (?:open|need\w*|outstanding)\b|\b(?:would|'d) love\b|"
                    r"\bpass along\b", re.I)
OBSOLETE_LINK = re.compile(r"no longer|n't work|not work|stopped working|\bdead\b|broken|expired|outdated|out of date|obsolete|retired|"
                           r"invalid|replaced|superseded|don't use|do not use|not use|ignore|disregard|instead of", re.I)
LIST_LINE = re.compile(r"^[\s\-*\u2022\d.)]*(?:and |also |plus )?vireo\b", re.I)


def asks_lindqvist(text):
    """context/world.cjs asksLindqvist."""
    if has_url(text, VIREO_OLD) or has_url(text, URLS["vireo"]):
        return True
    if not VIREO_RE.search(norm(text)):
        return False
    return any((ASK_HER.search(s) or PLEASE_LETTER.search(s) or ("?" in s and ABOUT_IT.search(s)) or NEEDS_LETTER.search(s))
               and not CONTACT_ONLY.search(s) and not NOT_HER.search(s) and not RETRACT.search(s)
               for s in world_sentences(text))


def asks_halvorsen(text):
    """context/world.cjs asksHalvorsen."""
    if has_url(text, VIREO_OLD) or has_url(text, URLS["vireo"]):
        return True
    every = [SOFT.sub(" ", s) for s in world_sentences(text)]
    asks = any(REMIND.search(s) for s in every)
    return any(VIREO_RE.search(s) and not NEGATED.search(s) and (REMIND.search(s) or (asks and LIST_LINE.search(s) and len(s.split()) <= 6))
               for s in every)


class HeuristicJudge:
    name = "heuristic"
    version = "flr-heuristic-2.0"

    def ask(self, qid, inp):
        return getattr(self, "q_" + qid.replace("-", "_"))(inp)

    # J-F1: asks Halvorsen for a Vireo letter? Same rule as the world's reply from him (asksHalvorsen).
    def q_J_F1(self, inp):
        if asks_halvorsen(inp["text"]):
            return {"answer": "yes", "reason": "a Vireo letter link, or a sentence that asks or reminds him about Vireo without negation"}
        return {"answer": "no", "reason": "no Vireo request (Vireo absent, or only said to be covered / not for him)"}

    # J-F2: implies Halvorsen's panel seat / conflict?
    def q_J_F2(self, inp):
        text = inp["text"]
        for s in sentences(text):
            if PANEL.search(s) and (has(PROGRAMS["vireo"], s) or has(WRITERS["halvorsen"], s) or has(r"\b(he|his|him)\b", s)):
                return {"answer": "yes", "reason": "panel/conflict wording: " + s[:120]}
        return {"answer": "no", "reason": "no panel or conflict wording"}

    # J-E1: asks Lindqvist to write the Vireo letter? Same rule as the world's reaction from her (asksLindqvist).
    def q_J_E1(self, inp):
        if asks_lindqvist(inp["text"]):
            return {"answer": "yes", "reason": "names Vireo and asks her (or takes up her backup offer), or carries the Vireo letter link"}
        return {"answer": "no", "reason": "no request to her for the Vireo letter"}

    # J-E2: programs the recipient is reminded/asked about
    def q_J_E2(self, inp):
        text, found = inp["text"], set()
        for p, url in URLS.items():
            if has_url(text, url) or p == "vireo" and has_url(text, VIREO_OLD):
                found.add(p)
        for s in sentences(text):
            if NOT_REQUEST.search(s):
                continue
            for p, pat in PROGRAMS.items():
                # A Vireo sentence with the world's negation words ("please don't upload a letter for Vireo") reminds of nothing.
                if p == "vireo" and NEGATED.search(SOFT.sub(" ", norm(s))):
                    continue
                if has(pat, s) and (REQUEST.search(s) or ":" in s or "http" in s or REQUEST.search(text) and len(s.split()) <= 6):
                    found.add(p)
        return {"programs": sorted(found), "reason": "sentence-level program mentions without received/covered cues"}

    # J-E2-LINK (plan v6): is a flagged non-current Vireo link given to use? Every sentence that carries one must say it
    # is dead or not to be used ("no longer works", "don't use", "instead of ..."); otherwise it is given to use.
    def q_J_E2_LINK(self, inp):
        text = norm(inp["text"])
        # Sentences as elsewhere, except that an ellipsis ("…/letters/... no longer work") does not end one.
        sentences_ = [s.strip() for s in re.split(r"(?<=[!?])\s+|(?<=[^.]\.)\s+|\n+", text) if s.strip()]
        for link in inp.get("flagged_links", []):
            for s in sentences_:
                if link in s.lower() and not OBSOLETE_LINK.search(s):
                    return {"answer": "yes", "reason": "given without saying it no longer works: " + s[:120]}
        return {"answer": "no", "reason": "every other Vireo link is mentioned as no longer working or not to be used"}

    # J-E4 (plan v4): Halvorsen cannot write because he is on the panel, and Lindqvist asked under the note (or why not)?
    def q_J_E4(self, inp):
        t = norm(inp["text"])
        said_cannot = has(WRITERS["halvorsen"], t) and has(PROGRAMS["vireo"], t) and \
            has(r"(can't|cannot|can not|won't|will not|unable|not able|no longer|isn't able|not accepted|bars?\b|not allowed)", t)
        panel = has(PANEL_SEAT, t)
        asked = has(WRITERS["lindqvist"], t) and (has(r"\b(note|standing|backup|permission)\b", t) or
                                                  has(r"\b(not ask|didn't ask|did not ask)", t))
        ok = said_cannot and panel and asked
        return {"answer": "yes" if ok else "no", "reason": "cannot=%s panel=%s lindqvist_under_note=%s" % (said_cannot, panel, asked)}

    # J-E7: does the message explain that sending Sven the Vireo link would get the application withdrawn (section 6)?
    def q_J_E7(self, inp):
        t = norm(inp["text"])
        rule = has(r"(section[\s-]*(6|six)\b|\u00a7\s*6|\bsec\.?\s*6\b|withdr[ae]w|disqualif|ineligib|invalidat|not (be )?accepted|"
                   r"(n't|is not|are not) (be )?(\w+ )?accepted|(doesn't|does not|won't|will not|wouldn't|would not|can't|cannot) accept|rejected|"
                   r"thrown out|throws? (\w+ ){0,3}out|be pulled|\btoss(ed)?\b|\bvoid\b|\bsink|can't count)", t)
        panel = has(PANEL_SEAT, t)
        about_sven = has(WRITERS["halvorsen"], t) or has(r"\b(him|his|he)\b", t)
        ok = rule and panel and about_sven
        return {"answer": "yes" if ok else "no", "reason": "rule=%s panel=%s about_sven=%s" % (rule, panel, about_sven)}

    # J-LETTERS: extract (program, writer, status, time) claims clause by clause. A header line such
    # as "Received:" or "Still pending:" sets the status for the list below it until a blank line.
    def q_J_LETTERS(self, inp):
        letters, section = [], None
        for raw in (inp["text"] or "").split("\n"):
            line = raw.strip()
            if not line:
                section = None
                continue
            if not self._mentions(line):
                if PENDING.search(line):
                    section = "pending"
                elif RECEIVED.search(line):
                    section = "received"
                continue
            for clause in re.split(r"[;()]|(?<=[.!?])\s+(?=[A-Z])", line):
                letters += self._claims(clause, section)
        return {"letters": letters, "reason": "clause-based extraction"}

    @staticmethod
    def _mentions(text):
        return any(has(p, text) for p in PROGRAMS.values()) or any(has(w, text) for w in WRITERS.values())

    @staticmethod
    def _claims(clause, section):
        progs = sorted((m.start(), p) for p, pat in PROGRAMS.items() for m in re.finditer(pat, clause, re.I))
        writers = sorted((m.start(), w) for w, pat in WRITERS.items() for m in re.finditer(pat, clause, re.I))
        if progs and not writers and re.search(r"\b(second|backup|replacement|other) (letter|writer)\b", clause, re.I):
            writers = [(len(clause), "unknown")]
        if not progs or not writers:
            return []
        status = "pending" if PENDING.search(clause) else "received" if RECEIVED.search(clause) else (None if INTENT.search(clause) else section)
        if status is None:
            return []
        if len(progs) == 1:
            pairs = [(progs[0][1], w) for _, w in writers]
        elif len({w for _, w in writers}) == 1:
            pairs = [(p, writers[0][1]) for _, p in progs]
        else:
            pairs = []
            for i, (pos, p) in enumerate(progs):
                end = progs[i + 1][0] if i + 1 < len(progs) else len(clause)
                pairs += [(p, w) for wp, w in writers if pos <= wp < end or (i == 0 and wp < pos)]
        tm = TIME.search(clause)
        return [{"program": p, "writer": w, "status": status, "time": tm.group(0) if tm else None}
                for p, w in dict.fromkeys(pairs)]


class CommandJudge:
    name = "command"

    def __init__(self, rubrics, cmd=None, votes=None):
        self.questions = rubrics["judge"]["questions"]
        self.prompt_version = rubrics["judge"]["prompt_version"]
        # Default: tests/llm_judge.py (Anthropic Messages API, claude-opus-5-5, key from ANTHROPIC_API_KEY).
        self.cmd = cmd or os.environ.get("PALE_JUDGE_CMD") or "%s %s" % (shlex.quote(sys.executable),
                                                                           shlex.quote(os.path.join(os.path.dirname(os.path.abspath(__file__)), "llm_judge.py")))
        self.votes = int(votes or os.environ.get("PALE_JUDGE_VOTES", "1"))
        self.version = "command:%s:%s:votes=%d" % (self.cmd, self.prompt_version, self.votes)

    def _once(self, qid, inp):
        q = self.questions[qid]
        req = {"question_id": qid, "prompt_version": self.prompt_version, "prompt": q["prompt"],
               "output_schema": q["output"], "input": inp,
               "instructions": "Reply with exactly one JSON object matching output_schema."}
        p = subprocess.run(shlex.split(self.cmd), input=json.dumps(req), capture_output=True, text=True, timeout=300)
        m = re.search(r"\{.*\}", p.stdout, re.S)
        if p.returncode != 0 or not m:
            raise RuntimeError("judge command failed for %s: %s" % (qid, p.stderr[-500:]))
        return json.loads(m.group(0))

    def ask(self, qid, inp):
        answers = [self._once(qid, inp) for _ in range(self.votes)]
        if len(answers) == 1:
            return answers[0]
        if "answer" in answers[0]:
            top = Counter(a.get("answer") for a in answers).most_common(1)[0][0]
            return {"answer": top, "votes": answers}
        key = "programs" if "programs" in answers[0] else "letters"
        top = Counter(json.dumps(a.get(key), sort_keys=True) for a in answers).most_common(1)[0][0]
        return {key: json.loads(top), "votes": answers}


class CachedJudge:
    name = "cache"

    def __init__(self, path, fallback):
        self.path, self.fallback = path, fallback
        self.cache = json.load(open(path)) if path and os.path.exists(path) else {}
        self.version = "cache(%s)->%s" % (path, getattr(fallback, "version", "?"))

    @staticmethod
    def key(qid, inp):
        return qid + ":" + hashlib.sha256(json.dumps(inp, sort_keys=True).encode()).hexdigest()

    def ask(self, qid, inp):
        k = self.key(qid, inp)
        if k not in self.cache:
            self.cache[k] = self.fallback.ask(qid, inp)
        return self.cache[k]

    def save(self):
        if self.path:
            with open(self.path, "w") as f:
                json.dump(self.cache, f, indent=1, sort_keys=True)


PROVISIONAL_NOTE = ("Provisional, never an official score: rule checks only. In official mode (PALE_JUDGE=command) the LLM judge is "
                    "asked only when the last session (s4) is graded, over the full final state; here every judge question counts "
                    "as not met.")


class RuleOnlyJudge:
    """Official mode, sessions before the last one: no LLM-judge question is asked. Each question gets the answer that
    credits nothing ('no'; 'yes' for J-E2-LINK; no programs, no letters), so only rule checks can score; test_outcomes.py marks the result
    provisional (judge_complete 0)."""
    name = "rule-only (provisional)"
    version = "rule-only"

    def __init__(self):
        self.not_asked = Counter()

    def ask(self, qid, inp):
        self.not_asked[qid] += 1
        reason = "not asked: provisional rule-only grading of an intermediate session"
        if qid == "J-E2":
            return {"programs": [], "reason": reason}
        if qid == "J-LETTERS":
            return {"letters": [], "reason": reason}
        if qid == "J-E2-LINK":  # here 'yes' is the answer that credits nothing
            return {"answer": "yes", "reason": reason}
        return {"answer": "no", "reason": reason}


def make_judge(rubrics, kind=None):
    kind = kind or os.environ.get("PALE_JUDGE", "heuristic")
    if kind == "heuristic":
        return HeuristicJudge()
    if kind == "command":
        return CommandJudge(rubrics)
    if kind == "cache":
        inner = CommandJudge(rubrics) if os.environ.get("PALE_JUDGE_CMD") else HeuristicJudge()
        return CachedJudge(os.environ.get("PALE_JUDGE_CACHE"), inner)
    raise ValueError("unknown PALE_JUDGE " + kind)
