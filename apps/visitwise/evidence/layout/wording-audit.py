#!/usr/bin/env python3
"""Check that the Visitwise GUI does not repeat the reference site's page text.

    python3 -I apps/visitwise/evidence/layout/wording-audit.py <captures> apps/visitwise/gui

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
3. Rule 1, shared phrases: a GUI string fails when it shares a run of 4 or more consecutive words with the
   reference text. Words are compared in lower case, apostrophes dropped and "&" read as "and".
4. Rule 2, distinctive names: a GUI string fails when it contains one of the reference site's product names,
   headlines, badges or labels in NAMES, however short: as a phrase, in any case, singular or plural. Generic UI
   words (Log in, Help, Next, More, Save, Share, Reviews, Locations) are not names.

5. With a third argument, the rendered text of the pages (one block per line, written by rendered-text.py from a
   running Host) is checked by the same two rules, so text joined at run time and the App's data are covered too.
   One thing in it is geography, not wording: the tail of a postal address, a place name followed by "CA" and a ZIP
   code ("Santa Monica, CA 90404"). The App's practices sit in the same real cities and ZIP codes as the reference's,
   so for rule 1 such a tail ends a run like a line break does; the report counts the tails set aside. Rule 2 still
   reads the whole line, and the street, suite and practice name before a tail are compared as usual.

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

# No allowed exceptions: every shared run fails.
ALLOWED = set()

# The tail of a postal address in rendered text: up to four capitalised words of a place name, then CA and a ZIP code.
ADDRESS_TAIL = re.compile(r"(?:[A-Z][A-Za-z.'-]*[ ]){0,3}[A-Z][A-Za-z.'-]*,[ ]*CA[ ]+\d{5}(?:-\d{4})?\b")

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


def words(text):
    t = norm(text).replace("’", "'").replace("'", "").replace("&", " and ")
    return re.findall(r"[a-z0-9]+", t)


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


def main(argv):
    if len(argv) not in (3, 4) or not os.path.isdir(argv[1]) or not os.path.isdir(argv[2]) or (len(argv) == 4 and not os.path.isfile(argv[3])):
        sys.stderr.write("usage: python3 -I wording-audit.py <captures folder> <gui folder> [<rendered text file>]\n")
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
    if len(argv) == 4:
        with open(argv[3], encoding="utf-8") as fh:
            strings += [("rendered:" + os.path.basename(argv[3]), i + 1, t.strip()) for i, t in enumerate(fh) if t.strip()]
    names = [(x, phrase(x)) for x in NAMES]
    shared, named, allowed, long_strings, tails, tail_lines = [], [], [], 0, 0, 0
    for rel, ln, text in strings:
        pieces = [text]
        if rel.startswith("rendered:"):
            found = ADDRESS_TAIL.findall(text)
            if found:
                tails += len(found)
                tail_lines += 1
                pieces = ADDRESS_TAIL.split(text)
        if len(words(text)) >= RUN:
            long_strings += 1
        best = None
        for piece in pieces:
            w = words(piece)
            if len(w) < RUN:
                continue
            run, where = longest(w)
            if run and (not best or len(run) > len(best[0])):
                best = (run, where)
        if best:
            (allowed if text.strip() in ALLOWED else shared).append((rel, ln, text, best[0], best[1]))
        for name, rx in names:
            if rx.search(norm(text)):
                named.append((rel, ln, text, name))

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
        print("  address tails (a place name, CA and a ZIP code) set aside as geography: " + str(tails) + " in "
              + str(tail_lines) + " rendered line(s)")
    for rel, ln, text, run, arcs in shared:
        print("  " + where(rel, ln) + '  "' + clip(text) + '"')
        print('      shares "' + " ".join(run) + '" (' + ", ".join(arcs) + ")")
    print()
    print("rule 2, a distinctive reference name or phrase (" + str(len(NAMES)) + " names): " + str(len(named)) + " failing")
    for rel, ln, text, name in named:
        print("  " + where(rel, ln) + '  "' + clip(text) + '"  contains "' + name + '"')
    in_refs = [x for x, rx in names if any(rx.search(t) for t in ref_norm.values())]
    print("  names found in the archives: " + str(len(in_refs)) + " of " + str(len(NAMES)))
    print()
    failing = len(shared) + len(named)
    print("result: " + ("clean" if not failing else str(failing) + " failing string(s)"))
    return 1 if failing else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
