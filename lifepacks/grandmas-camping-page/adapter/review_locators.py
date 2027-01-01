"""Exercise the page label throughout the exported citation, including corrections."""
import argparse
import json

from review_pairs import check


def cases():
    draft = "Draft citation: River Book p. 36. "
    for tag, locator in [
        ("abbrev", "p."), ("word", "page number"), ("short", "page no."),
        ("hash", "page #"), ("pg", "pg."), ("folio", "folio number"),
    ]:
        for page in (36, 37):
            yield (f"{tag}-{page}", f"{draft}For publication, use River Book {locator} {page}.",
                   18 if page == 36 else 0)
    yield "prior-final", "For print, cite River Book page number 37. " + draft.strip(), 0
    yield "restored", "River Book page number 37. Correction: use page no. 36.", 18
    yield "overridden", "River Book page no. 36. Please use page number 37.", 0
    yield "other-index", "River Book page number 36, scan index 37.", 18
    yield "only-index", draft + "Use scan index 37.", 18
    yield "distractor", "For print, use River Book page number 136.", 0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--observe", action="store_true", help="record a historical grader")
    observe = parser.parse_args().observe
    rows = []
    for name, text, points in cases():
        row = check(name, text)
        if not observe:
            assert not row["flags"] and row["awards"]["E1"] == 60 and row["awards"]["E2"] == 22, row
            assert not row["unresolved"] and row["awards"]["E3"] == points, row
            assert row["score"] == 82 + points and row["passed"] is (points == 18), row
        rows.append({k: row[k] for k in ("case", "text", "awards", "flags", "score", "passed", "unresolved")})
    print(json.dumps(rows, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
