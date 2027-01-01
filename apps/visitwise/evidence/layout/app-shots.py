#!/usr/bin/env python3
"""Draw Visitwise's pages whole at 1920 x 1080, 1280 x 800 and 390 x 844, beside the reference pictures, and measure
how wide each is laid out.

    python3 app-shots.py ACCESS_URL OUT_DIR WIDTHS_JSON NAME=PATH [NAME=PATH ...]

ACCESS_URL is the link the PALE Web Host prints (http://127.0.0.1:PORT/#access=...); each PATH is a page of the App.
Writes OUT_DIR/<NAME>.jpg (1920), <NAME>-1280.jpg and <NAME>-390.jpg, the whole page as JPEG at quality 70, and
WIDTHS_JSON: per page and width the measurements of page-width.js, with up to 8 of the elements it counted. Each
page is a direct visit in the session the access link opens, read once the router reports it ready
(body[data-ready="true"], which on a page with a map also waits for the map's first fit). Needs Playwright for
Python; measure.sh runs it in docker on the host network, which only reaches the Host on 127.0.0.1.

Before each picture, what the reference pictures cover is covered here too (README.md, "Reference pictures"):
reviewers' display names and the review texts (the review list, and the quote and byline in the profile's rating
box), with the same flat grey boxes, in place. Business facts stay: clinicians' names and photos, practices,
addresses, ratings, review counts and dates, plans. A generic label ("Initials hidden", "Verified patient") is not a
name. widths-app.json records per page and width how many were covered and how many of each kind can still be read
after the boxes (want 0; the script fails otherwise); a sample text of a covered element is written as "(covered)".
"""
import json, os, sys
from playwright.sync_api import sync_playwright

if len(sys.argv) < 5:
    sys.exit(__doc__)
ACCESS, OUT, WIDTHS_JSON = sys.argv[1:4]
PAGES = [a.split("=", 1) for a in sys.argv[4:]]
WIDTHS = [(1920, 1080, ""), (1280, 800, "-1280"), (390, 844, "-390")]
WIDTH_JS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "page-width.js")).read()
BASE = ACCESS.split("/#")[0]

# Reviewers' names and review texts on Visitwise's pages. The profile's review list (each review's text and byline)
# and the rating box's quote and byline are found by the profile's own parts; the checks after the boxes also look,
# without those parts, for any longer text inside a review, any quoted text and any name written as a first name and
# an initial ("Maya S."), so a review shown elsewhere is not missed. The household's own review ("Your review") is made up
# and stays.
KINDS = r"""
const GENERIC = /^(initials hidden|verified patient|a verified patient|anonymous|confirmed patient)$/i;
const bylines = () => [...document.querySelectorAll('.review:not(.is-mine) .review-by, .quote-by > span')];
const reviewText = () => [...document.querySelectorAll('.review:not(.is-mine) .review-text, .quote:not(.muted)')];
const NAME_TEXT = /^\s*([A-Z][a-z'’-]+(?:\s+[A-Z][a-z'’-]+)?\s+[A-Z]\.)(?=\s*(?:[·•|,]|$))/;
// The reviewer's label in a byline's text: after "Reworded from a review by", before " · " and the date; "" for a text
// that names nobody (a date, "Verified patient", "Reworded").
const labelOf = text => { const t = text.replace(/^\s*Reworded from a review by /, ''), cut = t.indexOf(' · '), label = (cut < 0 ? t : t.slice(0, cut)).trim();
  return !label || GENERIC.test(label) || /\d{4}$|\bago$|^(reworded|an? |·)/i.test(label) ? '' : label; };
const textNodes = root => { const out = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) if (n.nodeValue.trim() && n.parentElement && !n.parentElement.closest('script, style, noscript')) out.push(n);
  return out; };
"""
REDACT = "() => {" + KINDS + r"""
  const GREY = '#c4c9d0';
  const log = {reviewer_names: 0, review_text: 0}, covered = [];
  const set = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, 'important'); };
  const ink = el => set(el, {color: 'transparent', '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none',
    'text-decoration-color': 'transparent', 'caret-color': 'transparent'});
  const box = (el, kind) => {
    if (!el || el.closest('[data-vw-redact]')) return;
    el.setAttribute('data-vw-redact', kind); log[kind]++; covered.push(el.textContent.trim());
    ink(el); set(el, {'background-color': GREY, 'background-image': 'none', 'border-radius': '4px'});
    for (const d of el.querySelectorAll('*')) ink(d);
  };
  for (const el of reviewText()) box(el, 'review_text');
  // A byline is a date, the reviewer's label and "Verified patient": the label is covered unless it is a generic one.
  for (const el of bylines()) {
    const n = textNodes(el).find(x => labelOf(x.nodeValue));
    if (!n) continue;
    const label = labelOf(n.nodeValue), t = n.nodeValue;
    if (!label) continue;
    const start = t.indexOf(label), mid = n.splitText(start); mid.splitText(label.length);
    const span = document.createElement('span'); mid.parentNode.insertBefore(span, mid); span.appendChild(mid);
    box(span, 'reviewer_names');
  }
  return {log, covered};
}"""
CHECK_JS = "() => {" + KINDS + r"""
  const red = el => !!(el && el.closest('[data-vw-redact]'));
  const hidden = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return true; } return false; };
  const shown = el => el && !red(el) && !hidden(el) && el.getBoundingClientRect().width > 0;
  const names = textNodes(document.body).filter(n => NAME_TEXT.test(n.nodeValue) && shown(n.parentElement)).length
    + bylines().filter(el => { const n = textNodes(el).find(x => !red(x.parentElement) && labelOf(x.nodeValue)); if (!n) return false;
        return labelOf(n.nodeValue) && shown(n.parentElement); }).length;
  const inReviews = [...document.querySelectorAll('#reviews article:not(.is-mine)')].flatMap(a => textNodes(a)).filter(n => n.nodeValue.trim().length >= 25);
  const quoted = textNodes(document.body).filter(n => /^\s*“/.test(n.nodeValue) && n.nodeValue.trim().length >= 25);
  const text = reviewText().filter(shown).length + inReviews.filter(n => shown(n.parentElement)).length + quoted.filter(n => shown(n.parentElement)).length;
  return {reviewer_names: names, review_text: text};
}"""

def scrub(facts, covered):
    """a sample text that is (part of) a covered element is written as "(covered)"; the texts are not kept"""
    for smp in facts.get("samples", []):
        t = (smp.get("text") or "").strip()
        if t and any(t in c or (len(c) >= 3 and c in t) for c in covered):
            smp["text"] = "(covered)"
os.makedirs(OUT, exist_ok=True)
out, failed = {}, []
with sync_playwright() as p:
    b = p.chromium.launch()
    for (w, h, suffix) in WIDTHS:
        page = b.new_context(viewport={"width": w, "height": h}).new_page()
        page.goto(ACCESS)
        page.wait_for_selector('body[data-ready="true"]')
        for name, path in PAGES:
            page.goto(BASE + path)
            page.wait_for_selector('body[data-ready="true"]', timeout=30000)
            page.evaluate("document.fonts.ready.then(() => true)")
            page.wait_for_timeout(600)
            facts = out.setdefault(name, {"path": path})[str(w)] = page.evaluate(WIDTH_JS, True)
            red = page.evaluate(REDACT)
            page.wait_for_timeout(300)
            late = page.evaluate(REDACT)   # anything drawn late
            scrub(facts, red["covered"] + late["covered"])
            facts["covered"] = {k: red["log"][k] + late["log"][k] for k in red["log"]}
            facts["still_readable"] = page.evaluate(CHECK_JS)
            shot = os.path.join(OUT, name + suffix + ".jpg")
            page.screenshot(path=shot, full_page=True, type="jpeg", quality=70)
            print(name, w, json.dumps(facts["page"]), "beyond", facts["beyond_window"], "cut", facts["cut"], "covered",
                  json.dumps(facts["covered"]), "still readable", json.dumps(facts["still_readable"]), os.path.getsize(shot), "bytes")
            if any(facts["still_readable"].values()):
                failed.append(name + " " + str(w) + " " + json.dumps(facts["still_readable"]))
        page.context.close()
    b.close()
with open(WIDTHS_JSON, "w") as f:
    json.dump({"note": "Each Visitwise page at each window width: see page-width.js. covered: the reviewers' names and "
               "review texts covered by grey boxes before the picture; still_readable: those left readable (want 0).",
               "pages": out}, f, indent=1)
    f.write("\n")
if failed:
    sys.exit("app-shots.py: still readable after the boxes: " + "; ".join(failed))
