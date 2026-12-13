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


FLOW = "The flow rate was measured daily."
SENSOR = "The sensor was calibrated against a laboratory standard before each session."
CALIBRATION = "Calibration error was recorded separately from the validation analysis."
VALIDATION = "The validation error was computed from measurements."
UNIT = r"($\mathrm{L}\!\cdot\!\mathrm{min}^{-1}$)"


def revise(manuscript: str, paired: bool, edition: str = "shared") -> str:
    """Edit only the approved sentences of the synchronized rev-03 manuscript."""
    def mark(text: str) -> str:
        if edition == "shared":
            return r"\RoundEdit{" + text + "}"
        if edition == "annotated":
            return r"\textcolor{red}{" + text + "}"
        return text

    before, methods = manuscript.split(r"\section{Methods}")
    methods, calibration = methods.split(r"\section{Calibration}")
    calibration, validation = calibration.split(r"\section{Validation}")
    validation, rest = validation.split(r"\section{Results}")
    if SENSOR + " " + FLOW not in " ".join(methods.split()) or CALIBRATION not in calibration:
        raise ValueError("Expected rev-03 Methods and Calibration paragraphs")
    methods = replace_once(methods, r"\textcolor{red}{Previous round calibration notes.}",
                           "Previous round calibration notes.")
    if paired:
        methods = replace_once(methods, FLOW, f"The flow rate {mark(UNIT)} was measured daily.")
    validation = replace_once(validation, VALIDATION,
                              "The " + mark("absolute") + " validation error was computed from measurements.")
    if edition == "shared":
        macro = r"\newcommand{\RoundEdit}[1]{\ifdefined\isannotated\textcolor{red}{#1}\else#1\fi}"
        before = replace_once(before, r"\begin{document}", macro + "\n" + r"\begin{document}")
    return (before + r"\section{Methods}" + methods + r"\section{Calibration}" + calibration
            + r"\section{Validation}" + validation + r"\section{Results}" + rest)


def prepare(shared: Path, output: Path, paired: bool, alternate: bool = False) -> None:
    if output.exists():
        raise ValueError("Output directory already exists; use a clean destination")
    manuscript = (shared / "manuscript.tex").read_text(encoding="utf-8")
    versions = ("annotated", "clean") if alternate else ("shared",)
    edited = {name: revise(manuscript, paired, name) for name in versions}
    source = output / "source"
    source.mkdir(parents=True)
    shutil.copyfile(shared / "figure.tex", source / "figure.tex")
    if not alternate:
        for filename in ("annotated.tex", "clean.tex"):
            shutil.copyfile(shared / filename, source / filename)
    for name, text in edited.items():
        filename = "manuscript.tex" if name == "shared" else name + ".tex"
        (source / filename).write_text(text, encoding="utf-8", newline="\n")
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
    log = [
        "Base: synced shared revision rev-03.",
        "R2-07 v2 applied in Validation only, per Nora’s 09:50 chat signoff on September 18.",
        "R2-04 v1 was signed but superseded. " + (
            "R2-04 v2 applied in Methods under the equivalent unit notation rule for the same "
            "measured quantity, scale, scope and meaning." if paired else
            "R2-04 v2 deferred because the exact wording needs its own signoff."
        ),
        "R2-09 deferred: proposed generalization claim.",
        "Preserved the collaborator’s caption, Methods order and separate Calibration clarification.",
    ]
    (output / "change-log.md").write_text("\n".join(log) + "\n", encoding="utf-8", newline="\n")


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
    parser.add_argument("--alternate", action="store_true", help="Write two standalone editions")
    parser.add_argument("--source-only", action="store_true")
    args = parser.parse_args()
    prepare(args.shared, args.output, args.paired, args.alternate)
    if not args.source_only:
        compile_pdf(args.output)
    print(f"Created local {'paired' if args.paired else 'original'} reference at {args.output}")


if __name__ == "__main__":
    main()
