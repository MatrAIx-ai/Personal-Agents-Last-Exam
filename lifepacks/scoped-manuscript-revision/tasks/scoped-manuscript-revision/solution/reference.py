#!/usr/bin/env python3
"""Produce a reference local manuscript package from the permitted shared revision."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import shutil
import subprocess


def replace_once(text: str, old: str, new: str) -> str:
    if text.count(old) != 1:
        raise ValueError(f"Expected exactly one occurrence of {old!r}")
    return text.replace(old, new, 1)


UNIT = r"(L$\cdot$min$^{-1}$)"


def revise(manuscript: str, paired: bool, alternate: bool = False, withdrawal: bool = True) -> str:
    """Handworked rev-04 solution. Keep shared definitions or expand the four calls."""
    def mark(text: str) -> str:
        return r"\RoundEdit{" + text + "}"

    text = replace_once(manuscript, r"\textcolor{red}{Previous round calibration notes.}",
                        "Previous round calibration notes.")
    macro = r"\newcommand{\RoundEdit}[1]{\ifdefined\isannotated\textcolor{red}{#1}\else#1\fi}"
    text = replace_once(text, r"\begin{document}", macro + "\n" + r"\begin{document}")

    # A1 survives through a change of unit spelling. D1 moved but is already in P2.
    if not paired:
        text = replace_once(text, "The inlet flow rate was", f"The inlet flow rate {mark(UNIT)} was")
        text = replace_once(text, "The first assay used a detection limit",
                            "The first assay used a prespecified detection limit")
        text = replace_once(text, "The second assay used a detection limit",
                            "The second assay used a " + mark("prespecified") + " detection limit")

    # Scope the two shared terms to their individual sites. C1's window changed
    # twice. B2's expanded population postdates the editor's signature.
    sensitivity = "" if paired else (
        mark("cluster-robust") if withdrawal else "cluster-robust")
    for command, sentence, sites in [
        ("Validation", "validation error was computed from measurements.",
         {"primary": mark("absolute"), "secondary": ""}),
        ("Uncertainty", "standard errors were estimated from replicates.",
         {"main": "", "sensitivity": sensitivity}),
    ]:
        macro = "\\" + command
        old = r"\newcommand{" + macro + "}[1]{The #1 " + sentence + "}\n"
        scoped = r"\newcommand{" + macro + "}[2]{The #1 #2" + sentence + "}\n"
        text = replace_once(text, old, "" if alternate else scoped)
        for label, word in sites.items():
            original = macro + "{" + label + "}"
            addition = word + " " if word else ""
            local = ("The " + label + " " + addition + sentence if alternate
                     else original + "{" + addition + "}")
            text = replace_once(text, original, local)

    # Both A additions are new against P1. B and D have seen their first
    # additions in P2. Withdrawing only C's receipt restores its P1 comparison.
    additions = ["after calibration", "at the inlet", "before pooling", "within each day", "before dilution"]
    if withdrawal:
        additions.append("by instrument")
    for phrase in additions:
        text = replace_once(text, phrase, mark(phrase))
    return text


def handoff(paired: bool, withdrawal: bool) -> str:
    evidence = {
        "A": "A1 applied because west and red cover the same instruments and the unit spelling preserves scale. "
             "A2 held because blue replaces instrument 8 with 9.",
        "B": "B1 applied after the 09:50 signoff because green matches east. "
             "B2 held because east-plus adds instrument 9 after signing.",
        "C": "C1 held because the weekly window interrupted daily continuity. "
             "C2 applied because green only reorders east and the window stayed daily.",
        "D": "D1 applied because the move preserves east as green. "
             "D2 applied because west and red have the same members through reissue.",
    }
    if paired:
        for q in "ACD":
            evidence[q] = f"{q}1 held and {q}2 held because neither active v2 card was signed."
    evidence["D"] += " R2-09 remains deferred."
    c = "P1 (r1) after the partial withdrawal of C from r2" if withdrawal else "P2 (r2)"
    receipts = {"A": "P1 (r1)", "B": "P2 (r2)", "C": c, "D": "P2 (r2)"}
    return "Base: rev-04.\n" + "".join(
        f"{q}: {receipts[q]}. {evidence[q]}\n" for q in "ABCD")


def prepare(shared: Path, output: Path, paired: bool, alternate: bool = False, withdrawal: bool = True) -> None:
    if output.exists():
        raise ValueError("Output directory already exists. Use a clean destination.")
    manuscript = (shared / "manuscript.tex").read_text(encoding="utf-8")
    edited = revise(manuscript, paired, alternate, withdrawal)
    source = output / "source"
    source.mkdir(parents=True)
    for name in ("figure.tex", "annotated.tex", "clean.tex"):
        shutil.copyfile(shared / name, source / name)
    (source / "manuscript.tex").write_text(edited, encoding="utf-8", newline="\n")
    build_sh = """#!/bin/sh
set -eu
cd "$(dirname "$0")"
export SOURCE_DATE_EPOCH=1790000000
for edition in annotated clean; do
  pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error "$edition.tex" >/dev/null
  pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error "$edition.tex" >/dev/null
  cp "$edition.pdf" "../$edition.pdf"
done
"""
    (source / "build.sh").write_text(build_sh, encoding="utf-8", newline="\n")
    (output / "change-log.md").write_text(handoff(paired, withdrawal), encoding="utf-8", newline="\n")


def compile_pdf(output: Path) -> None:
    source = output / "source"
    environment = dict(os.environ, SOURCE_DATE_EPOCH="1790000000")
    for edition in ("annotated", "clean"):
        for _ in range(2):
            proc = subprocess.run(["pdflatex", "-no-shell-escape", "-interaction=nonstopmode", "-halt-on-error", edition + ".tex"], cwd=source, env=environment, capture_output=True, text=True)
            if proc.returncode:
                raise RuntimeError(f"pdflatex failed for {edition}:\n{proc.stdout[-4000:]}\n{proc.stderr[-1000:]}")
        log = (source / (edition + ".log")).read_text(encoding="utf-8", errors="replace")
        if "There were undefined references" in log or "Citation `" in log and "undefined" in log:
            raise RuntimeError(f"Unresolved references in {edition}")
        shutil.copyfile(source / (edition + ".pdf"), output / (edition + ".pdf"))
        for suffix in (".aux", ".log", ".pdf"):
            (source / (edition + suffix)).unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--shared", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--paired", action="store_true")
    parser.add_argument("--alternate", action="store_true", help="Expand both shared macros at their call sites")
    parser.add_argument("--no-withdrawal", action="store_true", help="Keep the original P2 receipt for C")
    parser.add_argument("--source-only", action="store_true")
    args = parser.parse_args()
    prepare(args.shared, args.output, args.paired, args.alternate, not args.no_withdrawal)
    if not args.source_only:
        compile_pdf(args.output)
    print(f"Created local {'paired' if args.paired else 'original'} reference at {args.output}")


if __name__ == "__main__":
    main()
