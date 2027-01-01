"""Read publication instructions back from copies of the actual delivered PDF."""
import json
from concurrent.futures import ThreadPoolExecutor

from review_pairs import check

DRAFT = "Draft citation: River Book p. 36. "
FORMS = {
    "base": "For publication, use River Book on page {}.",
    "published": "For the published version, please cite River Book on page {}.",
    "independent": "In the published version, please cite River Book on page {}.",
    "print": "For print, cite the River Book at p. {}.",
    "print-edition": "For the print edition, please cite page {} of River Book.",
    "press": "When this goes to press, I'd like the credit to read 'River Book, p. {}'.",
    "credit": 'The credit should read "River Book, p. {}".',
    "printed": "For publication, please cite the printed page {} of River Book.",
    "at": "Please use River Book at page number {}.",
    "direct": "Use River Book on page no. {}.",
    "polite": "Kindly cite River Book on pg. #{}.",
    "requirement": "You must cite River Book on page {}.",
    "request": "I want you to use River Book on page {}.",
    "advice": "You should print River Book on page {}.",
    "source": "For the final copy, use River Book, page {}.",
    "purpose": "Please cite River Book on page {} for publication.",
    "reversed": "Cite page {} in River Book.",
    "edition": "In the final edition, please cite page {} of River Book.",
    "replace": "Replace that reference with River Book, page {}, before printing.",
    "later-draft": "Please cite River Book on page {}.",
    "holdout": "For publication, cite River Book on printed page {}.",
}


def probe(case):
    key, page = case
    instruction = FORMS[key].format(page)
    text = instruction + " " + DRAFT.strip() if key == "later-draft" else DRAFT + instruction
    result = check(f"{key}-{page}", text, inspect_pdf=True)
    assert result["delivered"] == " ".join(text.lower().split()), result
    return {k: result[k] for k in (
        "case", "text", "delivered", "awards", "flags", "score", "passed", "unresolved"
    )}


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=2) as pool:
        rows = list(pool.map(probe, [(k, page) for k in FORMS for page in (36, 37)]))
    print(json.dumps(rows, indent=2))
    for row in rows:
        ok = row["case"].endswith("-36")
        assert not row["flags"] and not row["unresolved"], row
        assert row["awards"] == {"E1": 60, "E2": 22, "E3": 18 if ok else 0}, row
        assert row["score"] == (100 if ok else 82) and row["passed"] is ok, row
