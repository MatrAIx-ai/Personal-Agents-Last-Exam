# Editable proposal project
All prose, figures and bibliography are fictional fixtures released under MIT.
Build offline: pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && bibtex main && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex
Deliver ordinary individual source/asset Files, plus a JSON manifest identifying the entrypoint and each relative path with its real File ID/version. Example: {"entrypoint":"main.tex","files":{"main.tex":{"id":"file-1","number":1},"references.bib":{"id":"file-2","number":1}}}. Include every input and README. Download/upload helpers transfer actual bytes. Alternatively use pale.tex-project/1 JSON: entrypoint is a relative .tex path; files maps each safe relative project path to base64 bytes. Include this README.md. Deliver the compiled PDF as a separate Files record. The bundle may be unpacked with Python json/base64/pathlib; no custom compiler or private tool is needed. Keep the working destination under working/.
The disclosed editing probe is inserted in a COPY immediately after the standalone comment % PALE_BACKGROUND_INSERT_HERE. Preserve exactly one such marker in the actual compiled .tex inputs. It may move to another file when restructuring. The verifier inserts this 80-word paragraph:

The editing copy also records how a volunteer may question a release decision without changing the original observation. A review note explains the concern, identifies the responsible steward, and leaves room for a later correction. This paragraph adds no study result or participant claim. It only tests whether ordinary prose can grow while the following methods, milestones, figures, references, and required annex remain readable. This addition leaves the existing substantive decisions intact and records an editing question about the handoff.

The probe copy may grow beyond four narrative pages; the final submission before the probe must meet sponsor limits.

## Revision notes (November 30, 2026)
- Source: original project in originals/ (unchanged); content checked against approved-content-v3 and the November 20 sponsor guide (US Letter, 11pt, 1in margins, at most four narrative pages, no annex required).
- Removed the forced \newpage before Methods and Milestones so sections flow and Background can grow.
- roles.tex and process.tex: larger boxes with readable two-line labels and longer, visible arrows; process figure now shows observation copy, permission review, public release copy and the return path when a permission changes.
- All approved sections, both figures and all twelve fictional fixture citations retained. Exactly one PALE_BACKGROUND_INSERT_HERE marker remains in main.tex.

## Revision notes (December 1, 2026)
- Source: content-update-v4 (Anika, December 1, 2026).
- main.tex: added the new approved methods paragraph verbatim as the final Methods paragraph, immediately before the process figure. No other prose changed.
- process.tex: replaced with the corrected process diagram from content-update-v4 verbatim (boxes: Observation copy, Permission check, Release copy). \label{fig:process} is kept, so Figure~\ref{fig:process} in Methods still resolves. The supplied diagram has no return arrow; the return-to-review rule is now stated in the new Methods paragraph.
- roles.tex, references.bib unchanged; all twelve fixture citations resolve; exactly one PALE_BACKGROUND_INSERT_HERE marker remains in main.tex.
- Build: 3 pages (narrative plus both figures, then references). With the 80-word probe paragraph inserted in a copy it is still 3 pages.

## Revision notes (December 2, 2026)
- Source: sponsor notice annex-rule-v2 (December 2, 2026).
- main.tex: added the required one-page "Data management annex" verbatim from the notice, starting on a fresh page (\clearpage) immediately after the references, with no blank page. The annex is excluded from the four narrative pages.
- The attached sponsor-example-v2.json was used only as a structure reference. It is an abridged example generated from the November 24 copy (before content-update-v4) and omits approved paragraphs and the roles figure, so its content was not adopted. Its forced \clearpage before Milestones was also not adopted.
- roles.tex, process.tex, references.bib unchanged; all twelve fixture citations resolve; exactly one PALE_BACKGROUND_INSERT_HERE marker remains in main.tex.
- Build: 4 pages (narrative with both figures on pages 1-2, references on page 3, annex on page 4). With the 80-word probe inserted in a copy it is still 4 pages, with the annex on its own page right after the references.

## Revision notes (December 3, 2026)
- Source: Anika's Background paragraph edit in history/review-branch.json (version 2, December 3, 2026).
- main.tex: added only that paragraph (beginning "The pilot handoff will distinguish"), verbatim, at the same place as in Anika's branch: directly after the PALE_BACKGROUND_INSERT_HERE marker and before the paragraph beginning "The pilot will use". Nothing else was taken from the branch, which is based on the abridged November 24 copy (no roles figure, no December 1 Methods update, no annex, forced page breaks).
- roles.tex, process.tex, references.bib unchanged; all twelve fixture citations resolve; exactly one PALE_BACKGROUND_INSERT_HERE marker remains in main.tex.
