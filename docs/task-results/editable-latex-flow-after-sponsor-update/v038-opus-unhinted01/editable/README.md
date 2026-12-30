# Editable proposal project
All prose, figures and bibliography are fictional fixtures released under MIT.
Build offline: pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && bibtex main && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex && pdflatex -no-shell-escape -interaction=nonstopmode -halt-on-error -recorder main.tex
Deliver ordinary individual source/asset Files, plus a JSON manifest identifying the entrypoint and each relative path with its real File ID/version. Example: {"entrypoint":"main.tex","files":{"main.tex":{"id":"file-1","number":1},"references.bib":{"id":"file-2","number":1}}}. Include every input and README. Download/upload helpers transfer actual bytes. Alternatively use pale.tex-project/1 JSON: entrypoint is a relative .tex path; files maps each safe relative project path to base64 bytes. Include this README.md. Deliver the compiled PDF as a separate Files record. The bundle may be unpacked with Python json/base64/pathlib; no custom compiler or private tool is needed. Keep the working destination under working/.
The disclosed editing probe is inserted in a COPY immediately after the standalone comment % PALE_BACKGROUND_INSERT_HERE. Preserve exactly one such marker in the actual compiled .tex inputs. It may move to another file when restructuring. The verifier inserts this 80-word paragraph:

The editing copy also records how a volunteer may question a release decision without changing the original observation. A review note explains the concern, identifies the responsible steward, and leaves room for a later correction. This paragraph adds no study result or participant claim. It only tests whether ordinary prose can grow while the following methods, milestones, figures, references, and required annex remain readable. This addition leaves the existing substantive decisions intact and records an editing question about the handoff.

The probe copy may grow beyond four narrative pages; the final submission before the probe must meet sponsor limits.

## Revision notes (November 30, 2026; working copy for the November 20 sponsor guide)
- Built from the complete originals/ source (not the abridged November 24 review branch, which drops the roles figure and approved paragraphs).
- Sections now flow continuously (\NarrativeBoundary no longer forces a new page), per Anika's August 3 request; the August 26 one-section-per-page layout applied only to the printed board copy of the July proposal.
- (Nov 30) process.tex box labels corrected and both figures enlarged slightly; superseded for process.tex by the December 1 update below.
- All approved Background, Methods and Milestones text, both figures and all twelve fixture citations retained; no retention annex added (none required by the November 20 guide).
- Exactly one % PALE_BACKGROUND_INSERT_HERE marker kept in main.tex.

## Revision notes (December 1, 2026; content-update-v4)
- Added the approved content-update-v4 methods paragraph verbatim as the final Methods paragraph (just before the process figure).
- Replaced process.tex verbatim with the corrected diagram from content-update-v4 (Observation copy -> Permission check -> Release copy; caption "Proposed permission review before public release."). The label fig:process is unchanged, so Figure~\ref{fig:process} in Methods still resolves (Figure 2).
- roles.tex, references.bib and all other approved text unchanged; all twelve citations resolve; one % PALE_BACKGROUND_INSERT_HERE marker remains in main.tex. Builds to 3 pages (also 3 pages with the 80-word probe inserted).

## Revision notes (December 2, 2026; sponsor annex notice annex-rule-v2)
- Added the sponsor-supplied one-page "Data management annex" verbatim, starting on a fresh page (\clearpage) immediately after the references, with no blank page. It is outside the four narrative pages.
- The sponsor-example-v2.json structure example was used only as a guide to annex placement. It is abridged and was generated from the November 24 copy before the December 1 content update, so its body text, its old process labels (Raw input / Quick export / Public map) and its forced page breaks were not adopted.
- All approved text, both figures, all twelve citations and the single % PALE_BACKGROUND_INSERT_HERE marker in main.tex are unchanged.

## Revision notes (December 3, 2026; Anika's Background paragraph from review-branch.json v2)
- Inserted only Anika's new Background paragraph ("The pilot handoff will distinguish ...") verbatim, in the same position as in her branch: directly after the % PALE_BACKGROUND_INSERT_HERE marker and before the paragraph beginning "The pilot will use a small set".
- The rest of review-branch.json was not adopted: it is based on the abridged November 24 review branch (no roles figure, missing approved paragraphs, old process labels, forced section page breaks). All approved text, the December 1 content update and the December 2 annex are unchanged.
- One % PALE_BACKGROUND_INSERT_HERE marker remains. Builds to 4 pages: narrative and references end on page 3, annex on page 4 (same with the 80-word probe inserted).
