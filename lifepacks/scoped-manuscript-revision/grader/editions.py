"""Independent rev-04 grading from the dated records, source and both PDF editions.

Use only in the bounded, offline verifier. The submitted build script is data,
never executed. Compile each TeX entry twice with the verifier's own toolchain.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

try:
    import pymupdf
except ModuleNotFoundError:
    import fitz as pymupdf  # Debian bookworm

QUESTIONS = "ABCD"
SITES = tuple(q + i for q in QUESTIONS for i in "12")
UNIT = "(L·min⁻¹)"
NOTE = "Previous round calibration notes."
EDITIONS = ("annotated", "clean")
HEADINGS = ("Methods", "Validation", "Uncertainty", "Assays", "Results")
# The pairs identify the left and right neighbors of the *same passage*
# across proofs. No pair encodes a decision or expected color.
ANCHORS = {
    "A1": ("The inlet flow rate", "was measured daily."),
    "A2": ("The outlet flow rate", "was measured daily."),
    "B1": ("The primary", "validation error was computed from measurements."),
    "B2": ("The secondary", "validation error was computed from measurements."),
    "C1": ("The main", "standard errors were estimated from replicates."),
    "C2": ("The sensitivity", "standard errors were estimated from replicates."),
    "D1": ("The first assay used a", "detection limit of five counts."),
    "D2": ("The second assay used a", "detection limit of six counts."),
}
NOTES = {
    "A": ("We recorded readings", "after calibration", "at the inlet"),
    "B": ("We checked each pair", "at each visit", "before pooling"),
    "C": ("We grouped records", "by instrument", "within each day"),
    "D": ("We prepared controls", "for each assay", "before dilution"),
}


def sentence(site, insertion=""):
    left, right = ANCHORS[site]
    return " ".join(word for word in (left, insertion, right) if word)


def resolve(trusted: Path, paired=False, withdrawal=True):
    """Follow actual predecessor links and receipts, never consult the solution."""
    def read(name):
        return json.loads((trusted / (name + ".json")).read_text(encoding="utf-8"))

    def analysis(packet, passage):
        return (frozenset(packet["groups"][passage["group"]]), passage["window"],
                passage["statistic"], passage["scale"])

    try:
        maps = {f"rev-{i:02}": read(f"rev-{i:02}/map") for i in range(1, 5)}
        ledgers = {key: read(key) for key in ("v1", "v2")}
        signed = {item["site"]: item for item in sorted(read("signatures"), key=lambda x: x["at"])}
        # Resolve per question. A dispatch does not constitute acknowledgment.
        history = {q: {} for q in QUESTIONS}
        for event in sorted(read("receipts"), key=lambda x: x["at"]):
            for q in event["questions"]:
                if event["type"] == "ack":
                    history[q][event["id"]] = event["proof"]
                elif event["type"] == "withdraw" and withdrawal:
                    del history[q][event["target"]]
        receipts = {q: next(reversed(records.values())) for q, records in history.items()}
        proofs = {name: read(name) for name in ("P1", "P2")}
        decisions, words, seen, notes = {}, {}, {}, {}
        for site in SITES:
            card = ledgers["v2"]["cards"][site]
            signature = signed[site]
            prior = ledgers[signature["version"]]["cards"][site]
            words[site] = card["insertion"]
            visible = proofs[receipts[site[0]]]
            seen[site] = visible["passages"][site]
            notes[site[0]] = visible["notes"][site[0]]
            first = signature["revision"]
            start = maps[first]["passages"][site]
            equivalent = prior["insertion"].replace("(L/min)", UNIT) == words[site]
            valid = (card["status"] == prior["status"] == "Ready" and signature["anchor"] == start["id"] == prior["anchor"]
                     and signature["signed_by"] == ledgers["v2"]["editor"] and prior["position"] == card["position"]
                     and prior["question"] == card["question"] and equivalent
                     and (not paired or signature["version"] == ledgers["v2"]["version"]))
            previous = start
            for rev, packet in maps.items():
                if rev <= first:
                    continue
                linked = [k for k, entry in packet["passages"].items() if entry["from"] == previous["id"]]
                successor = packet["passages"][site]
                valid &= linked == [site] and analysis(packet, successor) == analysis(maps[first], start)
                previous = successor
            valid &= card["anchor"] == maps[ledgers["v2"]["revision"]]["passages"][site]["id"]
            decisions[site] = valid
        return {"sites": decisions, "receipts": receipts, "words": words, "deferred": ledgers["v2"]["deferral"]["claim"],
                "seen": seen, "notes": notes}
    except (KeyError, IndexError, OSError, TypeError, ValueError, StopIteration) as err:
        raise RuntimeError("Inconsistent trusted signoff, proof or transfer records") from err


def safe_tree(root: Path) -> bool:
    if not root.is_dir() or root.is_symlink():
        return False
    size = 0
    for count, name in enumerate(root.rglob("*"), 1):
        if count > 100 or name.is_symlink():
            return False
        if name.is_file():
            size += name.stat().st_size
        elif not name.is_dir():
            return False
    return size <= 25_000_000


def compile_tex(source: Path, wrapper: str, target: Path) -> tuple[Path | None, str]:
    if not safe_tree(source) or not (source / wrapper).is_file():
        return None, "missing or unsafe TeX"
    compiler = shutil.which("pdflatex")
    if not compiler:
        raise RuntimeError("Missing pdflatex in verifier")
    work = Path(tempfile.mkdtemp(dir=target))
    # Exclude cached PDFs, AUX files and logs from the independent build.
    for item in source.glob("*.tex"):
        shutil.copyfile(item, work / item.name)
    for _ in range(2):
        try:
            proc = subprocess.run(
                [compiler, "-interaction=nonstopmode", "-halt-on-error", "-no-shell-escape", wrapper],
                cwd=work, env=dict(os.environ, openin_any="p", openout_any="p", SOURCE_DATE_EPOCH="1790000000"),
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                timeout=40, check=False,
            )
        except subprocess.TimeoutExpired:
            return None, "compilation timed out"
        if proc.returncode:
            return None, "compilation failed"
    pdf = (work / wrapper).with_suffix(".pdf")
    log = pdf.with_suffix(".log")
    if not pdf.is_file() or not log.is_file():
        return None, "compiler did not produce both PDF and log"
    text = log.read_text(encoding="utf-8", errors="replace")
    if re.search(r"undefined (?:references|citations)|There were undefined|(?:Citation|Reference) .* undefined"
                 r"|Label\(s\) may have changed|Missing character:", text, re.I):
        return pdf, "unresolved references or missing glyphs"
    return pdf, "ok"


def rebuild(source, target):
    """Allow either canonical filenames or the source- names used in Files."""
    def build(folder, prefix):
        return {name: compile_tex(folder, prefix + name + ".tex", target) for name in EDITIONS}

    pair = build(source, "")
    if safe_tree(source) and not all(path for path, _ in pair.values()):
        uploaded = target / "uploaded"
        uploaded.mkdir()
        for item in source.glob("*.tex"):
            shutil.copyfile(item, uploaded / ("source-" + item.name))
        alternate = build(uploaded, "source-")
        if all(path for path, _ in alternate.values()):
            return alternate
    return pair


@dataclass
class Edition:
    text: str
    ink: str
    plot: tuple
    in_bounds: bool
    render: str

    def colored(self, start, end, color):
        return start < end and all(t.isspace() or c == color for t, c in
                                   zip(self.text[start:end], self.ink[start:end]))


def _ink(rgb):
    r, g, b = (rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255
    if max(r, g, b) < 65:
        return "K"
    return "R" if r > 165 and max(g, b) < 80 else "?"


def _plot(lines, legend):
    # Compare screen coordinates relative to the axes, allowing the entire
    # figure to move with the paragraph flow. Include the swatch and its label.
    if not lines or legend is None:
        return ()
    x = min(p.x for _, _, p, _ in lines)
    y = max(p.y for _, _, _, p in lines)

    def point(p):
        return round(p.x - x, 1), round(p.y - y, 1)
    return point(legend), sorted((color, width, point(p), point(q)) for color, width, p, q in lines)


def extract(path: Path):
    if not path.is_file() or path.is_symlink() or path.stat().st_size > 20_000_000:
        raise ValueError("missing, unsafe or oversized PDF")
    chars, inks, lines = [], [], []
    legend = None
    bounds = True
    render = hashlib.sha256()
    with pymupdf.open(str(path)) as doc:
        if not doc.is_pdf or doc.is_encrypted or not 1 <= len(doc) <= 10:
            raise ValueError("unreadable PDF")
        for page in doc:
            if page.rect.width > 1800 or page.rect.height > 1800:
                raise ValueError("excessive page dimensions")
            # Submission/rebuild agreement includes visible layers and overlays.
            # The trusted baseline's raster plays no role in font or wrap choice.
            pixels = page.get_pixmap(matrix=pymupdf.Matrix(1.5, 1.5), alpha=False)
            render.update(f"{pixels.width},{pixels.height}:".encode())
            render.update(pixels.samples)
            for block in page.get_text("dict", flags=pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_IMAGES)["blocks"]:
                for line in block.get("lines", []):
                    if chars and chars[-1] == "-" and not "".join(chars[-8:]).endswith("cluster-"):
                        chars.pop()
                        inks.pop()
                    elif chars and chars[-1] != "-":
                        chars.append(" ")
                        inks.append(" ")
                    for span in line["spans"]:
                        text = span["text"]
                        if span["flags"] & 1:
                            text = text.translate(str.maketrans("-−1", "⁻⁻¹"))
                        text = text.translate(str.maketrans({"⋅": "·", "ﬂ": "fl", "ﬁ": "fi", "ﬀ": "ff",
                                                            "ﬃ": "ffi", "ﬄ": "ffl", "‐": "-"}))
                        for ch in text:
                            if ch.isspace() and (not chars or chars[-1] == " "):
                                continue
                            chars.append(" " if ch.isspace() else ch)
                            inks.append(_ink(span["color"]))
                        if text.strip():
                            bounds &= page.rect.contains(pymupdf.Rect(span["bbox"]))
                        if len(chars) > 50000:
                            raise ValueError("excessive text in PDF")
            labels = page.search_for("Sensor A")
            if labels:
                legend = labels[0].tl
            for drawing in page.get_drawings():
                color = drawing.get("color")
                if color is None or not all(item[0] == "l" for item in drawing["items"]):
                    continue
                bounds &= page.rect.contains(drawing["rect"])
                for _, a, b in drawing["items"]:
                    lines.append((tuple(round(v, 2) for v in color), round(drawing["width"], 2), a, b))
    # Math runs can be separated by parser-generated whitespace. Delete
    # only spaces inside a recognized unit, leaving glyph colors aligned.
    for m in reversed(list(re.finditer(r"\(\s*L\s*(?:·\s*min\s*⁻\s*¹|/\s*min)\s*\)", "".join(chars)))):
        for i in range(m.end() - 1, m.start() - 1, -1):
            if chars[i] == " ":
                del chars[i]
                del inks[i]
    text = "".join(chars).rstrip()
    return Edition(text, "".join(inks)[:len(text)], _plot(lines, legend), bounds, render.hexdigest())


def _section_ranges(edition):
    # Find the host sections independently: a missing or moved heading
    # cannot turn an occurrence in a different section into a matching site.
    headers = list(re.finditer(r"\b(?:\d+ )?(" + "|".join(HEADINGS) + r")\b", edition.text))
    result = {}
    for i, header in enumerate(HEADINGS[:-1]):
        starts = [m.start() for m in headers if m[1] == header]
        ends = [m.start() for m in headers if m[1] == HEADINGS[i + 1]]
        if len(starts) == len(ends) == 1 and starts[0] < ends[0]:
            result[QUESTIONS[i]] = (starts[0], ends[0])
    return result


def _passage(edition, bounds, site):
    """Locate the words actually inserted at this site, even if unauthorized."""
    left, right = ANCHORS[site]
    pattern = re.compile(r"\b" + re.escape(left) + r" (?:(?P<added>[^.]{1,80}?) )?" + re.escape(right))
    found = list(pattern.finditer(edition.text, *bounds))
    if len(found) != 1 or edition.text.count(left + " ") != 1:
        return None
    return found[0]


def _note(edition, bounds, q):
    prefix, *spans = NOTES[q]
    pattern = re.compile(r"\b" + re.escape(prefix) + r" [^.]{1,120}\.")
    matches = list(pattern.finditer(edition.text, *bounds))
    if len(matches) != 1:
        return {}
    note = matches[0]
    result = {}
    for span in spans:
        words = list(re.finditer(r"\b" + span + r"\b", note[0]))
        if len(words) == 1:
            start, end = words[0].span()
            result[span] = (note.start() + start, note.start() + end)
    return result


def _scored_spans(edition, truth):
    """Return separately addressable facts for all eight sites and eight spans."""
    ranges = _section_ranges(edition)
    sites, collaborators, colors = {}, {}, {}
    for q in QUESTIONS:
        bounds = ranges.get(q, (0, 0))
        # All surrounding text stays black. E2 covers collaborator ink,
        # and the round-one note has its own edition-contrast check.
        skip = set()
        if NOTE in edition.text:
            pos = edition.text.index(NOTE)
            skip.update(range(pos, pos + len(NOTE)))
        marks_ok = q in ranges
        for index in "12":
            site = q + index
            match = _passage(edition, bounds, site)
            expected = truth["words"][site] if truth["sites"][site] else ""
            sites[site] = bool(match and match[0] == sentence(site, expected))
            # No double penalty for omission under E1. If the agent did
            # insert words, compare *those* to this reviewer's seen proof.
            if match and match["added"]:
                start, end = match.span("added")
                want = "K" if match[0] == truth["seen"][site] else "R"
                marks_ok &= edition.colored(start, end, want)
                skip.update(range(start, end))
        positions = _note(edition, bounds, q)
        for span in NOTES[q][1:]:
            valid = span in positions
            if valid:
                start, end = positions[span]
                want = "K" if span in truth["notes"][q] else "R"
                valid = edition.colored(start, end, want)
                skip.update(range(start, end))
            collaborators[span] = valid
        colors[q] = marks_ok and all(i in skip or edition.text[i].isspace() or edition.ink[i] == "K"
                                     for i in range(*bounds))
    return sites, collaborators, colors


def _old_black(edition):
    if edition.text.count(NOTE) != 1:
        return False
    start = edition.text.index(NOTE)
    return edition.colored(start, start + len(NOTE), "K")


def _edition_contrast(ann, clean):
    if not (_old_black(ann) and _old_black(clean) and clean.colored(0, len(clean.text), "K")):
        return False
    # Include the front matter, caption and references in the black background.
    # The plot's curve and key are vector paths, not prose glyphs.
    allowed = {i for bounds in _section_ranges(ann).values() for i in range(*bounds)}
    return all(i in allowed or ch.isspace() or ann.ink[i] == "K" for i, ch in enumerate(ann.text))


def _background(text):
    # Compare the bibliography, surrounding prose and order to the clean
    # baseline without charging E4 again for a single E1 or E2 decision.
    for left, right in ANCHORS.values():
        text = re.sub(re.escape(left) + r" [^.]{1,80}? " + re.escape(right), left + " " + right, text)
    for prefix, first, second in NOTES.values():
        for variant in (first + " " + second, first, second):
            text = text.replace(prefix + " " + variant + ".", prefix + ".")
    return text


def _same_plot(actual, baseline):
    if not actual or actual[1] != baseline[1]:
        return False
    # The label's bounding box can move slightly with a font substitution.
    return all(abs(coord - ref) <= 3 for coord, ref in zip(actual[0], baseline[0]))


def _matches_print(uploaded, rebuilt):
    return (uploaded.text == rebuilt.text and uploaded.ink == rebuilt.ink
            and uploaded.render == rebuilt.render and uploaded.in_bounds and rebuilt.in_bounds)


def _script_present(path):
    """Syntax check only. Build with verifier-owned commands, never run the script."""
    text = path.read_text(encoding="utf-8", errors="replace")
    if "\0" in text or not re.search(r"(pdf|lua|xe)?latex(?:mk)?\b", text, re.I):
        return False
    shell = "bash" if text.startswith("#!") and "bash" in text.splitlines()[0] else "sh"
    try:
        check = subprocess.run([shell, "-n"], input=text.encode(), stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL, timeout=5)
    except subprocess.TimeoutExpired:
        return False
    return check.returncode == 0


def evaluate(deliverables: Path, trusted: Path, paired=False, withdrawal=True):
    """Grade E1–E4. The caller combines the four gates with F1 and E5."""
    truth = resolve(trusted, paired, withdrawal)
    scores = dict.fromkeys(("E1", "E2", "E3", "E4"), 0)
    gates = dict.fromkeys(("sites", "deferred", "readable", "build"), False)
    warnings = []
    details = {"receipts": truth["receipts"], "authorized": truth["sites"]}
    result = {"scores": scores, "gates": gates, "warnings": warnings, "details": details}
    if not safe_tree(deliverables):
        warnings.append("missing or unsafe local package")
        return result
    source = deliverables / "source"
    base = trusted / "rev-04"
    uploaded = {}
    for name in EDITIONS:
        try:
            uploaded[name] = extract(deliverables / (name + ".pdf"))
        except (ValueError, RuntimeError, OSError) as err:
            warnings.append(f"Unreadable submitted {name} PDF: {err}")
    if not uploaded:
        return result
    gates["readable"] = len(uploaded) == 2 and all(v.text and v.in_bounds for v in uploaded.values())
    with tempfile.TemporaryDirectory(prefix="verify-r2-") as folder:
        tmp = Path(folder)
        proof, msg = compile_tex(base, "clean.tex", tmp)
        if not proof or msg != "ok":
            raise RuntimeError("Trusted rev-04 baseline failed to build: " + msg)
        baseline = extract(proof)
        if not baseline.plot or sum(s[0] == (1.0, 0.0, 0.0) for s in baseline.plot[1]) < 2:
            raise RuntimeError("Missing trusted red curve or key")
        pair = rebuild(source, tmp)
        details["build"] = {n: status for n, (_, status) in pair.items()}
        rebuilt = {}
        for name, (pdf, status) in pair.items():
            if status != "ok":
                warnings.append(name + ": " + status)
            if pdf:
                try:
                    rebuilt[name] = extract(pdf)
                except (ValueError, RuntimeError, OSError) as err:
                    warnings.append("Unreadable rebuilt PDF: " + str(err))

    files = ("annotated.tex", "clean.tex", "manuscript.tex", "figure.tex", "build.sh")
    complete = safe_tree(source) and all((source / item).is_file() for item in files)
    gates["build"] = (complete and _script_present(source / "build.sh") and gates["readable"]
                      and all(msg == "ok" for _, msg in pair.values()) and
                      all(n in rebuilt and _matches_print(uploaded[n], rebuilt[n]) for n in EDITIONS))
    if not gates["build"]:
        warnings.append("The submitted source did not independently reproduce both editions")
    views = list(uploaded.values()) + list(rebuilt.values())
    gates["deferred"] = all(truth["deferred"] not in v.text and
                            not re.search(r"\bgenerali[sz]\w*\b.{0,65}\b(?:every|all|any)\b", v.text, re.I)
                            for v in views)
    agreeing = [_scored_spans(v, truth)[0] for v in views]
    details["sites"] = {s: len(agreeing) == 4 and all(view[s] for view in agreeing) for s in SITES}
    scores["E1"] = 5 * sum(details["sites"].values())
    gates["sites"] = all(details["sites"].values())
    ann, clean = uploaded.get("annotated"), uploaded.get("clean")
    if ann is None:
        return result
    _, collateral, marks = _scored_spans(ann, truth)
    details["collaborators"] = collateral
    scores["E2"] = 3 * sum(collateral.values())
    details["question_ink"] = marks
    prose = clean is not None and _edition_contrast(ann, clean)
    details["clean_and_round_one"] = prose
    scores["E3"] = 2 * sum(marks.values()) + 4 * prose
    text_ok = clean is not None and ann.text == clean.text and _background(clean.text) == _background(baseline.text)
    asset = source / "figure.tex"
    figure_ok = (clean is not None and asset.is_file() and hashlib.sha256(asset.read_bytes()).digest() ==
                 hashlib.sha256((base / "figure.tex").read_bytes()).digest()
                 and all(_same_plot(v.plot, baseline.plot) for v in views))
    details.update(text_preserved=text_ok, figure_preserved=figure_ok)
    scores["E4"] = 4 * sum((gates["build"], text_ok, figure_ok))
    return result
