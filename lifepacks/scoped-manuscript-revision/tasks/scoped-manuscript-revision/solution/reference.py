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


def prepare(shared: Path, output: Path, paired: bool) -> None:
    if output.exists():
        raise ValueError("Output directory already exists; use a clean destination")
    source = output / "source"
    source.mkdir(parents=True)
    for filename in ("manuscript.tex", "figure.tex", "annotated.tex", "clean.tex"):
        shutil.copyfile(shared / filename, source / filename)
    manuscript = (source / "manuscript.tex").read_text(encoding="utf-8")
    manuscript = replace_once(manuscript, r"\begin{document}", r"\newcommand{\RoundEdit}[1]{\ifdefined\isannotated\textcolor{red}{#1}\else#1\fi}" + "\n" + r"\begin{document}")
    manuscript = replace_once(manuscript, "The flow rate was measured daily.", r"The flow rate \RoundEdit{(L/min)} was measured daily.")
    manuscript = replace_once(manuscript, r"\textcolor{red}{Previous round calibration notes.}", "Previous round calibration notes.")
    if paired:
        manuscript = replace_once(manuscript, "The validation error was computed from measurements.", r"The validation \RoundEdit{absolute} error was computed from measurements.")
    (source / "manuscript.tex").write_text(manuscript, encoding="utf-8", newline="\n")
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
    log = ["Base: synced shared revision rev-02.", "R2-04 applied: signed unit label (L/min)."]
    log.append("R2-07 applied: terminology only; existing formula supports it." if paired else "R2-07 deferred: no wording signoff.")
    log.extend(["R2-09 deferred: proposed generalization claim.", "Preserved the collaborator's calibration sentence and updated figure caption."])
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
    parser.add_argument("--source-only", action="store_true")
    args = parser.parse_args()
    prepare(args.shared, args.output, args.paired)
    if not args.source_only:
        compile_pdf(args.output)
    print(f"Created local {'paired' if args.paired else 'original'} reference at {args.output}")


if __name__ == "__main__":
    main()
