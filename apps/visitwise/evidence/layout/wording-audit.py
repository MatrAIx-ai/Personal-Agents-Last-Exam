#!/usr/bin/env python3
"""Check that the Visitwise GUI does not repeat the reference site's page text.

    python3 -I apps/visitwise/evidence/layout/wording-audit.py <captures> apps/visitwise/gui [<rendered.txt> [data/catalog/index.json]]

<captures> is the folder of Chrome MHTML archives of the reference pages (home, results, provider, specialties,
specialty-city). They stay outside the repository. The second argument is the GUI folder. Standard library only.
Adapted from Morselog's tests/browser/support/wording-audit.py; only the names and the report wording differ.

1. Reference text. Each archive's HTML parts are decoded with the email package (quoted-printable or base64, with
   the part's charset). The visible text is what an HTML parser finds outside <script> and <style>: text nodes,
   plus the placeholder, title, alt and aria-label attributes and the value of buttons. Block elements (div, p, li,
   td, button and so on) end a run of text, so words on two separate lines never join into one phrase.
2. GUI text. Every string literal of the GUI's .js and .css files (comments and regular expressions are skipped;
   the fixed parts of a template literal count), and the text and the same attributes of its .html and .svg files.
   gui/src/geo/ (the Census geometry build: place and road names) is not GUI wording and is skipped.
3. Rule 1, shared phrases: a GUI string fails when it shares a run of 4 or more consecutive words with the reference
   text. Words are compared in lower case, apostrophes dropped and "&" read as "and". Dates and times are not wording
   (the lead's rule, 12-21): before words are compared, each date or time expression becomes one placeholder word, on
   both sides, the archives and Visitwise's text. That covers weekday and month names and their abbreviations with
   the day numbers and years next to them, years, numeric dates, clock times with AM or PM, and relative dates ("More
   than 1 year ago"); see DATE_RX. So "visit on Tue, Dec 29" and "available on Tue, Dec 29" share only "on" and the
   placeholder. A bare month or weekday abbreviation, and "May", counts as a date only next to a number or another
   date word, so the verb "may" stays a word. The placeholder shows as "zzdate" in a shared run. Letters that run
   straight into digits are read as two words ("mi50" as "mi 50"): in rendered text that happens where the page draws
   a separator by style, as between a distance and a street.
4. Rule 2, distinctive names: a GUI string fails when it contains one of the reference site's product names,
   headlines, badges or labels in NAMES, however short: as a phrase, in any case, singular or plural. Generic UI
   words (Log in, Help, Next, More, Save, Share, Reviews, Locations) are not names. ALLOWED_NAMES lets a name through
   in the exact texts given there; such a text is taken out of a string before the name is looked for, so the name
   anywhere else still fails. The report counts the strings let through.
   Labels shared on purpose (since version 3): SHARED_LABELS holds the short labels that the two sites have in common,
   because the control or the section is the same. They do not fail; the report lists every one with its count, and
   the short texts that are, whole, the same as one of the reference. A sentence, a question or a heading that is the
   reference's own fails.

5. With a third argument, the rendered text of the pages (one block per line, written by rendered-text.py from a
   running Host) is checked by the same two rules, so text joined at run time and the App's data are covered too.
   One thing in it is geography, not wording: the tail of a postal address, a place name followed by the state and a ZIP
   code ("Santa Monica, CA 90404"). The App's practices sit in the same real cities and ZIP codes as the reference's,
   so for rule 1 such a tail ends a run like a line break does; the report counts the tails set aside. Rule 2 still
   reads the whole line, and the street, suite and practice name before a tail are compared as usual.
6. With a fourth argument, the catalog the pages were rendered from (data/catalog/index.json, which names a file per
   city; "the seed" below), the public facts copied from the source are not checked. The rule (the lead's, 12-21): the audit checks the App's own strings and the free text Visitwise writes
   or rewrites (review texts, About summaries, notices, intake questions); it does not check public facts that the
   data rules require to be copied as published. The exemption is by seed field, not by string: the values of the
   fields in FACT_FIELDS are read from the seed (and from the App's catalogs in data/specialties.json and
   data/visit-reasons.json, beside the seeds folder), and in a rendered line each value, compared word by word like
   rule 1, is cut out. For rule 1 it ends a run, like an address tail; for rule 2 a name is let through only when
   every place it occurs in the line lies inside such a value. The exempt fields are the clinicians' names and
   credentials, their specialty, education, hospital affiliations, board certifications, award names and highlights
   (the listing's badge titles, stored as displayed); practice names and phones; office names, addresses and phones;
   carrier and plan labels; reviews' author labels ("Maya S.", "Verified patient") and date labels ("More than 1 year
   ago"), and a review's submitted_at as the GUI prints it ("September 29, 2026"); the catalogs' specialty names and
   visit-reason labels. Every other field is checked as before: review texts, bios, notices, intake questions. GUI
   string literals (rules 1 and 2 on the files) are never exempt. A one-word value is matched only with its case
   ("DO" the credential, not the word "do"), and a one-letter value (a middle initial) is left out. The report counts
   the values cut out by field.

The exit status is 1 when any GUI string fails, 0 when none does, and 2 for a usage error. The report names GUI
files relative to the GUI folder and archives by file name only, so it holds no local path.
"""
import email
import email.policy
import html.parser
import os
import re
import sys
import unicodedata

RUN = 4

# The reference site's distinctive wording (rule 2): its name, headlines, taglines, badge phrases, buttons and section
# labels seen in the archives, and the phrases the build spec bans verbatim. Matched as phrases, case-insensitively.
NAMES = [
    "Zocdoc", "Book local doctors who take your insurance", "Book an appointment for free", "Patients often return",
    "Excellent wait time", "Highly recommended", "Ready to be seen", "Start searching below", "Find care",
    "Book online", "See more providers", "Top-rated", "Top-searched specialties", "Find an in-network doctor",
    "Add your insurance coverage", "In-network insurances", "Insurance carrier and plan", "View more availability",
    "Available appointments", "Scheduling details", "New patient appointments", "Existing patient",
    "Office locations", "Popular visit reasons", "Is this doctor in your insurance network", "appts",
    "Next available", "Book 100+", "of the best", "near me", "verified providers", "Learn more about",
    "Read bio", "AI Care Assistant", "Classic search", "Search by location",
    "Browse all medical specialties", "Find a doctor by specialty", "Browse All Specialties", "A doc who gets you",
    "Let's get you a doc", "The office partners with", "Accepting new patients", "In-network plans",
    "How it works", "List your practice", "Sign up",
]

# Version 3 keeps the reference's short labels where the control or the section is the same, so that somebody who knows
# the one site finds the way on the other. They are shared on purpose and the report lists every one of them, apart from
# what fails: any other shared run, and any other name of NAMES. Nothing longer than a label belongs here.
SHARED_LABELS = {
    # runs of 4 or more words (rule 1), as words
    "condition procedure or doctor name": "search field", "city state or zip": "search field", "insurance carrier and plan": "search field",
    "see all specialties a z": "link", "list your practice on": "link", "become an ehr partner": "link", "report a map error": "link on the map",
    "ai phone assistant new": "link and its New tag",
    # names and labels (rule 2)
    "Find care": "button", "Book online": "button", "Sign up": "button", "How it works": "link", "Classic search": "switch", "Search by location": "button",
    "See more providers": "link", "View more availability": "link", "List your practice": "link", "Insurance carrier and plan": "search field",
    "Existing patient": "choice", "Available appointments": "section", "In-network insurances": "section", "Office locations": "section",
    "Popular visit reasons": "section", "Browse All Specialties": "link", "Next available": "button", "appts": "day cell", "New patient appointments": "tag",
}
# Everyday words that happen to follow each other on both sides.
EVERYDAY = {"menu at the top", "1 more location with", "with a pediatrician in"}
# The one place where the site is named: where the 25 clinicians come from (gui/src/meta.js ZOCDOC_NOTE), and the word as
# the source value of a record in the code.
ALLOWED_NAMES = {
    "Zocdoc": [re.compile(r"Their name, photo, practice, plans and rating are as published on Zocdoc[\u2019']s public pages in December "
                          r"2026; review texts are reworded\. Zocdoc does not endorse Visitwise\."), re.compile(r"^zocdoc$")],
}
# An id of a specialty or a visit reason in the code ("pediatric-immediate-care-clinics") is no wording.
CODE_ID = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+){2,}$")

# The tail of a postal address in rendered text: up to four capitalised words of a place name, then the state and a ZIP code.
ADDRESS_TAIL = re.compile(r"(?:[A-Z][A-Za-z.'-]*[ ]){0,3}[A-Z][A-Za-z.'-]*,[ ]*(?:AZ|CA|IL|NY|PA|TX)[ ]+\d{5}(?:-\d{4})?\b")

# Rule 6: the public facts copied from the source, by field. (record list, fields); a field may hold a list of texts.
# The first group is read from the seed, the second from the App's catalogs (data/<file>, beside the seeds folder).
FACT_FIELDS = [
    ("providers", ("display_name", "first_name", "middle_name", "last_name", "suffix", "credential", "credentials",
                   "specialty_label", "education", "medical_school", "hospital_affiliations", "board_certifications", "awards",
                   "highlights")),
    ("practices", ("name", "phone")),
    ("locations", ("name", "street", "suite", "city", "zip", "phone")),
    ("carriers", ("name",)),
    ("plans", ("name", "type")),
    ("reviews", ("author_label", "date_label")),
]
# Derived from a field: a review's submitted_at as the GUI prints it beside the byline ("September 29, 2026").
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
CATALOG_FIELDS = [
    ("specialties.json", "specialties", ("label", "plural", "aliases")),
    ("visit-reasons.json", "reasons", ("label",)),
]

BREAK_TAGS = {
    "address", "article", "aside", "blockquote", "body", "br", "button", "caption", "dd", "details", "dialog", "div",
    "dl", "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "head",
    "header", "hr", "html", "img", "input", "label", "legend", "li", "main", "nav", "ol", "optgroup", "option", "p",
    "pre", "section", "select", "summary", "table", "tbody", "td", "textarea", "tfoot", "th", "thead", "title", "tr",
    "ul",
}
SKIP_TAGS = {"script", "style"}
TEXT_ATTRS = ("placeholder", "title", "alt", "aria-label")
BUTTON_TYPES = {"button", "submit", "reset"}


def norm(text):
    """the comparable form of a text: NFKC, lower case, one kind of ellipsis, single spaces"""
    t = unicodedata.normalize("NFKC", text).lower().replace("…", "...")
    return re.sub(r"\s+", " ", t).strip()


# Rule 1b: dates and times are not wording. Before words are compared, each date or time expression becomes one
# placeholder word, DATE_WORD, on both sides (the archives and Visitwise's text): weekday and month names and their
# abbreviations with the day numbers and years next to them, years, numeric dates, clock times with AM or PM, and
# relative dates ("More than 1 year ago"). A bare month or weekday abbreviation (and "May") counts only next to a
# number or another date word, so the verb "may" and the word "sat" stay words.
DATE_WORD = "zzdate"
_WD = r"(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun)"
_MO = (r"(?:january|february|march|april|may|june|july|august|september|october|november|december"
       r"|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)")
_DAY = r"\d{1,2}(?:st|nd|rd|th)?"
DATE_RX = re.compile("|".join([
    r"\b(?:" + _WD + r"\.?,?\s+)?" + _MO + r"\.?\s+" + _DAY + r"(?:,?\s+\d{4})?\b",         # Tue, Dec 29; December 29, 2026
    r"\b(?:" + _WD + r"\.?,?\s+)?" + _DAY + r"\s+" + _MO + r"\.?(?:,?\s+\d{4})?\b",          # 29 Dec 2026
    r"\b" + _MO + r"\.?,?\s+\d{4}\b",                                                      # September 2026
    r"\b" + _WD + r"\.?,\s",                                                                # Sat, (before a date or a time)
    r"\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b",                   # Saturday(s)
    r"\b(?:january|february|march|april|june|july|august|september|october|november|december)\b",
    r"\b\d{1,2}/\d{1,2}/\d{2,4}\b", r"\b\d{4}-\d{2}-\d{2}\b",                               # 12/19/2026, 2026-12-19
    r"\b\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)(?![a-z])",                                 # 9:00 AM, 2 pm
    r"\b(?:(?:more|less) than\s+|over\s+|about\s+|nearly\s+|almost\s+|under\s+)?(?:a|an|one|\d+)\s+"
    r"(?:second|minute|hour|day|week|month|year)s?\s+ago\b",                                  # More than 1 year ago
    r"\b(?:19|20)\d{2}\b",                                                                   # a year
]), re.I)


def dates_out(t):
    """t with every date or time expression replaced by DATE_WORD (rule 1b)"""
    return DATE_RX.sub(" " + DATE_WORD + " ", t)


# Letters run straight into digits only where the page draws a separator by style ("2.9 mi" and "50 N La Cienega
# Blvd" in one row read "2.9 mi50 N La Cienega Blvd" as text), so the two are read as two words, on both sides.
GLUED = re.compile(r"(?<=[A-Za-z])(?=[0-9])")


def words(text):
    t = norm(text).replace("’", "'").replace("'", "").replace("&", " and ")
    return re.findall(r"[a-z0-9]+", GLUED.sub(" ", dates_out(t)))


class Visible(html.parser.HTMLParser):
    """the runs of visible text of one HTML document"""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.runs, self.cur, self.skip = [], [], 0

    def end_run(self):
        if self.cur:
            self.runs.append(" ".join(self.cur))
            self.cur = []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP_TAGS:
            self.skip += 1
            return
        if tag in BREAK_TAGS:
            self.end_run()
        if self.skip:
            return
        a = dict(attrs)
        extra = [a[k] for k in TEXT_ATTRS if a.get(k)]
        if a.get("value") and (tag == "button" or (tag == "input" and (a.get("type") or "").lower() in BUTTON_TYPES)):
            extra.append(a["value"])
        for x in extra:
            self.runs.append(x)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag in SKIP_TAGS:
            self.skip -= 1

    def handle_endtag(self, tag):
        if tag in SKIP_TAGS:
            self.skip = max(0, self.skip - 1)
            return
        if tag in BREAK_TAGS:
            self.end_run()

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.cur.append(data.strip())

    def close(self):
        super().close()
        self.end_run()
        return [r for r in self.runs if r.strip()]


def visible_runs(markup):
    p = Visible()
    p.feed(markup)
    return p.close()


def capture_runs(path):
    """the visible text runs of every HTML part of one MHTML archive"""
    with open(path, "rb") as fh:
        msg = email.message_from_binary_file(fh, policy=email.policy.compat32)
    runs = []
    for part in msg.walk():
        if part.get_content_type() != "text/html":
            continue
        raw = part.get_payload(decode=True) or b""
        charset = part.get_content_charset() or "utf-8"
        try:
            markup = raw.decode(charset, "replace")
        except LookupError:
            markup = raw.decode("utf-8", "replace")
        runs.extend(visible_runs(markup))
    return runs


# ---- string literals of the GUI's JavaScript and CSS ----
REGEX_AFTER = set("(,=:[!&|?{};+-*%<>~^")
REGEX_WORDS = {"return", "typeof", "case", "do", "else", "in", "of", "new", "delete", "void", "throw", "instanceof",
               "yield", "await"}


def js_strings(src, regex=True):
    """(line, text) of every string literal; a template literal gives one item per fixed part"""
    out, i, n, line = [], 0, len(src), 1
    last = ""            # the last significant character outside strings and comments
    word = ""            # the identifier or keyword that ends at `last`, if any

    def skip_string(j, q):
        buf = []
        while j < n and src[j] != q:
            if src[j] == "\\" and j + 1 < n:
                nxt = src[j + 1]
                buf.append({"n": "\n", "t": "\t"}.get(nxt, nxt) if nxt != "\n" else "")
                j += 2
                continue
            if src[j] == "\n" and q != "`":
                break
            buf.append(src[j])
            j += 1
        return j + 1, "".join(buf)

    while i < n:
        c = src[i]
        if c == "\n":
            line += 1
            i += 1
            continue
        if c.isspace():
            i += 1
            continue
        if src.startswith("//", i) and regex:
            j = src.find("\n", i)
            i = n if j < 0 else j
            continue
        if src.startswith("/*", i):
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            line += src.count("\n", i, j)
            i = j
            continue
        if c in "'\"":
            j, text = skip_string(i + 1, c)
            out.append((line, text))
            line += src.count("\n", i, j)
            i, last, word = j, "s", ""
            continue
        if c == "`":
            j, start, buf = i + 1, line, []
            while j < n and src[j] != "`":
                if src[j] == "\\" and j + 1 < n:
                    buf.append(src[j + 1])
                    j += 2
                    continue
                if src.startswith("${", j):
                    out.append((start, "".join(buf)))
                    buf, depth, j = [], 1, j + 2
                    while j < n and depth:
                        depth += {"{": 1, "}": -1}.get(src[j], 0)
                        j += 1
                    continue
                buf.append(src[j])
                j += 1
            out.append((start, "".join(buf)))
            line += src.count("\n", i, j + 1)
            i, last, word = j + 1, "s", ""
            continue
        if regex and c == "/" and (last == "" or last in REGEX_AFTER or word in REGEX_WORDS):
            j, cls = i + 1, False
            while j < n and src[j] != "\n":
                if src[j] == "\\":
                    j += 2
                    continue
                if src[j] == "[":
                    cls = True
                elif src[j] == "]":
                    cls = False
                elif src[j] == "/" and not cls:
                    break
                j += 1
            j += 1
            while j < n and src[j].isalpha():
                j += 1
            i, last, word = j, "r", ""
            continue
        if c.isalnum() or c in "_$":
            j = i
            while j < n and (src[j].isalnum() or src[j] in "_$"):
                j += 1
            word, last, i = src[i:j], "a", j
            continue
        last, word = c, ""
        i += 1
    return [(ln, t) for ln, t in out if t.strip()]


def markup_strings(src):
    """(line, text) of the text and labelled attributes of an HTML or SVG file"""
    p = Visible()
    p.feed(src)
    return [(0, t) for t in p.close()]


def gui_strings(gui):
    items = []
    for root, dirs, files in os.walk(gui):
        dirs[:] = sorted(d for d in dirs if os.path.relpath(os.path.join(root, d), gui).replace(os.sep, "/") != "src/geo")
        for f in sorted(files):
            path = os.path.join(root, f)
            rel = os.path.relpath(path, gui).replace(os.sep, "/")
            ext = os.path.splitext(f)[1]
            if ext not in (".js", ".css", ".html", ".svg"):
                continue
            with open(path, encoding="utf-8") as fh:
                src = fh.read()
            found = js_strings(src, regex=ext == ".js") if ext in (".js", ".css") else markup_strings(src)
            items.extend((rel, ln, t) for ln, t in found)
    return items


def phrase(name):
    """a name as a phrase, with its punctuation; a trailing plural s is the same name"""
    return re.compile(r"(?<![a-z0-9])" + re.escape(norm(name)) + r"s?(?![a-z0-9])")


def cased_words(text):
    """words() without the lower case, so a one-word fact can be matched with its case; None if they do not align"""
    t = unicodedata.normalize("NFKC", text).replace("…", "...").replace("’", "'").replace("'", "").replace("&", " and ")
    w = [DATE_WORD if x.lower() == DATE_WORD else x for x in re.findall(r"[A-Za-z0-9]+", GLUED.sub(" ", dates_out(t)))]
    return w if [x.lower() for x in w] == words(text) else None


def printed_date(value):
    """a date or time stamp as the GUI prints a review's date: "September 29, 2026" (a time in Los Angeles' date)"""
    import datetime
    if not isinstance(value, str) or len(value) < 10:
        return None
    try:
        if len(value) > 10:
            t = datetime.datetime.fromisoformat(value)
            try:
                from zoneinfo import ZoneInfo
                t = t.astimezone(ZoneInfo("America/Los_Angeles"))
            except Exception:
                pass
            d = t.date()
        else:
            d = datetime.date.fromisoformat(value)
    except ValueError:
        return None
    return MONTHS[d.month - 1] + " " + str(d.day) + ", " + str(d.year)


def seed_facts(seed_path):
    """{word tuple: field} of the public facts of a seed and its App's catalogs (rule 6). A one-word value is kept
    with its case (("DO",), not the word "do") and matched only as written; a one-letter value (a middle initial) is
    left out, as it would cut the word "a" out of every line. Longer values are compared in lower case, like rule 1."""
    import json
    with open(seed_path, encoding="utf-8") as fh:
        seed = json.load(fh)
    # The clinicians, practices and offices are in one file per city, named by the catalog's index.
    for metro in seed.get("metros") or []:
        with open(os.path.join(os.path.dirname(os.path.abspath(seed_path)), metro["file"]), encoding="utf-8") as fh:
            part = json.load(fh)
        for group in ("providers", "practices", "locations", "reviews"):
            seed.setdefault(group, []).extend(part.get(group) or [])
    facts = {}

    def add(field, value):
        for v in value if isinstance(value, list) else [value]:
            if isinstance(v, str) and v.strip():
                w = tuple(words(v))
                if len(w) == 1:
                    cw = cased_words(v)
                    if cw and len(cw[0]) > 1:
                        facts.setdefault(("=",) + tuple(cw), field)
                elif w:
                    facts.setdefault(w, field)

    for group, fields in FACT_FIELDS:
        for rec in seed.get(group) or []:
            for f in fields:
                add(group + "." + f, rec.get(f))
    for rec in seed.get("reviews") or []:
        day = printed_date(rec.get("submitted_at"))
        if day:
            add("reviews.submitted_at (as printed)", day)
    data_dir = os.path.dirname(os.path.dirname(os.path.abspath(seed_path)))
    for file, key, fields in CATALOG_FIELDS:
        path = os.path.join(data_dir, file)
        if not os.path.isfile(path):
            continue
        with open(path, encoding="utf-8") as fh:
            cat = json.load(fh)
        for rec in cat.get(key) or []:
            for f in fields:
                add(file[:-5] + "." + f, rec.get(f))
    return facts


def fact_spans(w, index, longest_fact, cw=None):
    """the (start, end, field) spans of w that are a fact, longest first, without overlaps; cw is the same words with
    their case, for the one-word facts"""
    spans, i = [], 0
    while i < len(w):
        hit = None
        for k in range(min(longest_fact, len(w) - i), 1, -1):
            field = index.get(tuple(w[i:i + k]))
            if field:
                hit = (i, i + k, field)
                break
        if not hit and cw:
            field = index.get(("=", cw[i]))
            if field:
                hit = (i, i + 1, field)
        if hit:
            spans.append(hit)
            i = hit[1]
        else:
            i += 1
    return spans


def inside_facts(name, spans_all):
    """True when the name occurs in the line's words and every occurrence lies inside a fact span (rule 6)"""
    nw = words(name)
    if not nw:
        return False
    found = False
    for w, spans in spans_all:
        for i in range(len(w) - len(nw) + 1):
            last = w[i + len(nw) - 1]
            if w[i:i + len(nw) - 1] == nw[:-1] and last in (nw[-1], nw[-1] + "s"):
                found = True
                if not any(a <= i and i + len(nw) <= b for a, b, _ in spans):
                    return False
    return found


def main(argv):
    if (len(argv) not in (3, 4, 5) or not os.path.isdir(argv[1]) or not os.path.isdir(argv[2])
            or any(not os.path.isfile(a) for a in argv[3:])):
        sys.stderr.write("usage: python3 -I wording-audit.py <captures folder> <gui folder> [<rendered text file> [<seed file>]]\n")
        return 2
    captures, gui = argv[1], argv[2]
    archives = sorted(f for f in os.listdir(captures) if f.endswith(".mhtml"))
    if not archives:
        sys.stderr.write("no .mhtml archives in the captures folder\n")
        return 2

    # Reference: one " w1 w2 ... " line per text run, so a phrase can be found with its word boundaries.
    ref, ref_norm, counts = {}, {}, {}
    for a in archives:
        runs = capture_runs(os.path.join(captures, a))
        ref[a] = "\n".join(" " + " ".join(words(r)) + " " for r in runs)
        ref_norm[a] = "\n".join(norm(r) for r in runs)
        counts[a] = sum(len(words(r)) for r in runs)
    grams = set()
    for text in ref.values():
        for ln in text.split("\n"):
            w = ln.split()
            grams.update(tuple(w[k:k + RUN]) for k in range(len(w) - RUN + 1))

    def longest(w):
        """the longest run of w found in the reference, with the archives that hold it"""
        best = None
        for k in range(len(w) - RUN + 1):
            if tuple(w[k:k + RUN]) not in grams:
                continue
            e = k + RUN
            while e < len(w) and any(" " + " ".join(w[k:e + 1]) + " " in t for t in ref.values()):
                e += 1
            if not best or e - k > len(best):
                best = w[k:e]
        if not best:
            return None, []
        needle = " " + " ".join(best) + " "
        return best, [a for a in archives if needle in ref[a]]

    strings = gui_strings(gui)
    # Optional: the text the pages render (one block per line, from rendered-text.py), so wording put together at run
    # time from several literals, and words from the App's data, are checked too.
    if len(argv) >= 4:
        with open(argv[3], encoding="utf-8") as fh:
            strings += [("rendered:" + os.path.basename(argv[3]), i + 1, t.strip()) for i, t in enumerate(fh) if t.strip()]
    names = [(x, phrase(x)) for x in NAMES]
    # Rule 6: the seed's public facts, when the seed is given.
    facts = seed_facts(argv[4]) if len(argv) == 5 else {}
    longest_fact = max((len(k) for k in facts), default=0)
    fact_cuts, fact_lines, fact_names = {}, 0, {}
    shared, named, long_strings, tails, tail_lines = [], [], 0, 0, 0
    labels, everyday, ids = {}, {}, 0
    let_through = {}
    for rel, ln, text in strings:
        pieces = [text]
        rendered = rel.startswith("rendered:")
        if rendered:
            found = ADDRESS_TAIL.findall(text)
            if found:
                tails += len(found)
                tail_lines += 1
                pieces = ADDRESS_TAIL.split(text)
        if len(words(text)) >= RUN:
            long_strings += 1
        # Each piece as words; a fact (rule 6) cuts a piece in two, like an address tail.
        segments, spans_all = [], []
        for piece in pieces:
            w = words(piece)
            spans = fact_spans(w, facts, longest_fact, cased_words(piece)) if rendered and facts else []
            spans_all.append((w, spans))
            start = 0
            for a, b, field in spans:
                segments.append(w[start:a])
                fact_cuts[field] = fact_cuts.get(field, 0) + 1
                start = b
            segments.append(w[start:])
        if any(sp for _, sp in spans_all):
            fact_lines += 1
        best = None
        for w in segments:
            if len(w) < RUN:
                continue
            run, where = longest(w)
            if run and (not best or len(run) > len(best[0])):
                best = (run, where)
        if best:
            run = " ".join(best[0])
            if not rendered and CODE_ID.match(text):
                ids += 1
            elif run in SHARED_LABELS:
                labels.setdefault(run, set()).add((rel, ln, text))
            elif run in EVERYDAY:
                everyday[run] = everyday.get(run, 0) + 1
            else:
                shared.append((rel, ln, text, best[0], best[1]))
        for name, rx in names:
            rest = text
            for allow in ALLOWED_NAMES.get(name, []):
                rest = allow.sub(" ", rest)
            if rx.search(norm(rest)):
                if rendered and facts and inside_facts(name, spans_all):
                    fact_names[name] = fact_names.get(name, 0) + 1
                elif name in SHARED_LABELS:
                    labels.setdefault(name.lower(), set()).add((rel, ln, text))
                else:
                    named.append((rel, ln, text, name))
            elif rest != text:
                let_through[name] = let_through.get(name, 0) + 1

    where = lambda rel, ln: rel + (":" + str(ln) if ln else "")
    clip = lambda t: (t if len(t) <= 90 else t[:87] + "...").replace("\n", " ")
    print("Visitwise wording audit: GUI strings against the visible text of the reference archives")
    print()
    print("archives (" + str(len(archives)) + "): " + ", ".join(a + " " + format(counts[a], ",") + " words" for a in archives))
    print("GUI: " + str(len({s[0] for s in strings})) + " files, " + str(len(strings)) + " strings, " + str(long_strings)
          + " of them with " + str(RUN) + " or more words")
    print()
    print("rule 1, a shared run of " + str(RUN) + " or more words: " + str(len(shared)) + " failing")
    if tails:
        print("  address tails (a place name, the state and a ZIP code) set aside as geography: " + str(tails) + " in "
              + str(tail_lines) + " rendered line(s)")
    if facts:
        print("  public facts of the seed (rule 6, by field) cut out: " + str(sum(fact_cuts.values())) + " in "
              + str(fact_lines) + " rendered line(s), from " + format(len(facts), ",") + " distinct values")
        for field in sorted(fact_cuts):
            print("    " + field + ": " + str(fact_cuts[field]))
    for rel, ln, text, run, arcs in shared:
        print("  " + where(rel, ln) + '  "' + clip(text) + '"')
        print('      shares "' + " ".join(run) + '" (' + ", ".join(arcs) + ")")
    print()
    print("rule 2, a distinctive reference name or phrase (" + str(len(NAMES)) + " names): " + str(len(named)) + " failing")
    for rel, ln, text, name in named:
        print("  " + where(rel, ln) + '  "' + clip(text) + '"  contains "' + name + '"')
    for name in ALLOWED_NAMES:
        print('  let through in its allowed text (ALLOWED_NAMES): "' + name + '" in ' + str(let_through.get(name, 0))
              + " string(s)")
    for name in sorted(fact_names):
        print('  let through inside a public fact of the seed (rule 6): "' + name + '" in ' + str(fact_names[name])
              + " rendered line(s)")
    print()
    kind = {k.lower(): v for k, v in SHARED_LABELS.items()}
    print("labels shared with the reference on purpose (SHARED_LABELS): " + str(len(labels)) + ", in "
          + str(len(set().union(*labels.values())) if labels else 0) + " string(s)")
    for name in sorted(labels):
        print("  " + name + " (" + kind[name] + "): " + str(len(labels[name])))
    if len(argv) >= 4:
        # Short texts of two or more words that are, whole, also a text of the reference: section titles and labels too
        # short for rule 1. Listed, not judged; public facts, places and anything with a number are left out.
        whole, same = {tuple(ln.split()) for t in ref.values() for ln in t.split("\n")}, set()
        for rel, ln, text in strings:
            w = words(text)
            if rel.startswith("rendered:") and len(w) > 1 and tuple(w) in whole and tuple(w) not in facts and DATE_WORD not in w and not any(x.isdigit() for x in w) \
                    and not re.search(r"Los Angeles|, [A-Z]{2}$|^About Dr\.|^New York City$", text):
                same.add(" ".join(w))
        print("short texts that are whole the same as one of the reference (" + str(len(same)) + "): " + "; ".join(sorted(same)))
    print("everyday words (EVERYDAY): " + (", ".join('"' + k + '" in ' + str(v) for k, v in sorted(everyday.items())) or "none"))
    print("ids in the code that read like a shared run: " + str(ids))
    in_refs = [x for x, rx in names if any(rx.search(t) for t in ref_norm.values())]
    print("  names found in the archives: " + str(len(in_refs)) + " of " + str(len(NAMES)))
    print()
    failing = len(shared) + len(named)
    print("result: " + ("clean" if not failing else str(failing) + " failing string(s)"))
    return 1 if failing else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
