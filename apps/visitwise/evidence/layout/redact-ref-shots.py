#!/usr/bin/env python3
# Draws the reference pictures in shots-ref/: each saved Zocdoc page (MHTML) rendered offline as the whole page, at
# 1920 x 1080, 1280 x 800 and 390 x 844, with personal data and session details covered by flat grey boxes and every
# business fact left as Zocdoc shows it. Saved as JPEG: shots-ref/<pair>.jpg (1920), <pair>-1280.jpg, <pair>-390.jpg.
# See README.md, "Reference pictures", for what is covered and why. Run it in docker with no network, so the archive
# cannot fetch anything:
#
#   docker run --rm --network none --user "$(id -u):$(id -g)" -e HOME=/tmp -v /tmp/pwdeps:/deps:ro -e PYTHONPATH=/deps \
#     -v ARCHIVES:/refs:ro -v "$PWD/apps/visitwise/evidence/layout":/work -v CHECK_DIR:/check \
#     mcr.microsoft.com/playwright/python:v1.56.0-noble \
#     python3 /work/redact-ref-shots.py /refs /work/shots-ref /check
#
# ARCHIVES holds home.mhtml, results.mhtml, provider.mhtml, specialties.mhtml and specialty-city.mhtml. Also writes
# widths-ref.json next to OUT_DIR: per page and width, how wide the page is laid out (numbers only, no text). For the
# check, CHECK_DIR (outside the repository) gets residual-<pair>-<width>.txt: what was covered, how many covered
# kinds are still readable (want 0), and every text and field value still visible.
import json, os, sys
from playwright.sync_api import sync_playwright

if len(sys.argv) < 4:
    sys.exit("usage: redact-ref-shots.py ARCHIVE_DIR OUT_DIR CHECK_DIR [PAIR...]")
ARCHIVES, OUT, CHECK = sys.argv[1:4]
PAIRS = sys.argv[4:] or ["home", "results", "provider", "specialties", "specialty-city"]
WIDTHS = [(1920, 1080, ""), (1280, 800, "-1280"), (390, 844, "-390")]
QUALITY = 70
HERE = os.path.dirname(os.path.abspath(__file__))
WIDTH_JS = open(os.path.join(HERE, "page-width.js")).read()

# What is covered. Business facts stay: clinicians' names, credentials, portraits, practices, addresses, distances,
# phones, maps, ratings, review counts and dates, plans, carriers, availability, bios and Zocdoc's own page.
# Covered: what a patient wrote or chose to show of their name, and what the capturing browser filled in by itself.
KINDS = r"""
const GENERIC = /^(initials hidden|verified patient|a verified patient|anonymous|zocdoc patient)$/i;
const NAME_IDS = /(^|-)(review-author|testimonial-username|reviewer-name|review-username)$/i;
const TEXT_IDS = /(^|-)(regular-text-section|highlighted-text-section|text-section|review-summary-comment|testimonial-text|review-text|review-body)$/i;
const LABEL_IDS = /(author|date|source|rating|virtual|username|star|icon)/i;
const dt = el => (el.getAttribute && el.getAttribute('data-test')) || '';
// A reviewer's name or initials as shown; Zocdoc's own label for a hidden or verified reviewer is not a name.
const reviewerNames = () => [...document.querySelectorAll('[data-test]')].filter(el => NAME_IDS.test(dt(el)) && !GENERIC.test(el.innerText.trim()));
// What patients wrote: review bodies, the review quoted in the rating box, testimonials. Inside a review, any longer
// text outside its labelled parts (author, date, source, stars) counts too, in case a review uses another section id.
const patientText = () => {
  const out = [...document.querySelectorAll('[data-test]')].filter(el => TEXT_IDS.test(dt(el)));
  for (const r of document.querySelectorAll('[data-test="review"]')) {
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const el = n.parentElement;
      if (n.nodeValue.trim().length < 25 || !el || out.some(o => o.contains(el))) continue;
      let labelled = false;
      for (let a = el; a && a !== r; a = a.parentElement) if (LABEL_IDS.test(dt(a))) labelled = true;
      if (!labelled) out.push(el);
    }
  }
  return out;
};
// A reviewer's name written as Zocdoc writes it outside a review's labelled parts, as in the rating box's quote
// ("Ana R. · September 29, 2026"): a first name and one initial with its dot, at the start of a text.
const NAME_TEXT = /^\s*([A-Z][a-z'’-]+\s+[A-Z]\.)(?=\s*(?:[·•|,]|$))/;
const nameTexts = () => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) if (NAME_TEXT.test(n.nodeValue) && n.parentElement && !n.parentElement.closest('script, style, noscript')) out.push(n);
  return out; };
// A field the browser filled with its own location guess (a ZIP), unless it is the search the URL names.
const locationGuesses = keep => [...document.querySelectorAll('input')].filter(el => /\b\d{5}\b/.test(el.value || '') && !keep.includes(el.value));
"""
REDACT = "(keep) => {" + KINDS + r"""
  const GREY = '#c4c9d0';
  const log = {reviewer_names: 0, patient_text: 0, location_guess: 0};
  const set = (el, props) => { for (const [k, v] of Object.entries(props)) el.style.setProperty(k, v, 'important'); };
  const ink = el => set(el, {color: 'transparent', '-webkit-text-fill-color': 'transparent', 'text-shadow': 'none',
    'text-decoration-color': 'transparent', 'caret-color': 'transparent'});
  // The ink goes and a grey box stays where the text was, the same size, so the layout is unchanged.
  const box = (el, kind) => {
    if (!el || el.closest('[data-vw-redact]')) return;
    el.setAttribute('data-vw-redact', kind); log[kind]++;
    ink(el); set(el, {'background-color': GREY, 'background-image': 'none', 'border-radius': '4px'});
    for (const d of el.querySelectorAll('*')) ink(d);
  };
  for (const el of reviewerNames()) box(el, 'reviewer_names');
  for (const el of patientText()) box(el, 'patient_text');
  for (const el of locationGuesses(keep)) box(el, 'location_guess');
  for (const n of nameTexts()) {
    if (n.parentElement.closest('[data-vw-redact]')) continue;
    const m = NAME_TEXT.exec(n.nodeValue), start = m.index + m[0].indexOf(m[1]);
    const mid = n.splitText(start); mid.splitText(m[1].length);
    const span = document.createElement('span'); mid.parentNode.insertBefore(span, mid); span.appendChild(mid);
    box(span, 'reviewer_names');
  }
  return log;
}"""
# After the boxes: how many covered kinds are still readable (want 0), and the visible text and field values.
CHECK_JS = "(keep) => {" + KINDS + r"""
  const red = el => !!(el && el.closest('[data-vw-redact]'));
  const hidden = el => { for (let e = el; e; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) return true; } return false; };
  const readable = els => els.filter(el => !red(el) && !hidden(el) && el.getBoundingClientRect().width > 0).length;
  const text = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.trim(); const el = n.parentElement;
    if (!t || !el || red(el) || el.closest('script, style, noscript')) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1 || r.left > innerWidth || r.right < 0 || hidden(el)) continue;
    text.push(Math.round(r.top + scrollY) + '\t' + Math.round(r.left) + '\t' + t);
  }
  for (const el of document.querySelectorAll('input, textarea, select')) {
    if (red(el) || hidden(el) || el.getBoundingClientRect().width < 1) continue;
    const v = el.tagName === 'SELECT' ? (el.selectedOptions[0] || {}).text : el.value;
    if (v) text.push(Math.round(el.getBoundingClientRect().top + scrollY) + '\t' + Math.round(el.getBoundingClientRect().left) + '\t[field] ' + v);
  }
  return {still_readable: {reviewer_names: readable(reviewerNames()) + readable(nameTexts().map(n => n.parentElement)), patient_text: readable(patientText()), location_guess: readable(locationGuesses(keep))}, text};
}"""
# Whether the page lays anything out: an element of its own of at least 50 x 50 px that is visible.
SHOWS_JS = "() => [...document.querySelectorAll('[data-test]')].some(e => { const r = e.getBoundingClientRect(); return r.width > 50 && r.height > 50 && getComputedStyle(e).visibility !== 'hidden'; })"
KEEP = ['Los Angeles, CA 90034']   # the results page's own query (address=... in its URL)
os.makedirs(OUT, exist_ok=True)
os.makedirs(CHECK, exist_ok=True)
widths = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for name in PAIRS:
        for (w, h, suffix) in WIDTHS:
            ctx = b.new_context(viewport={"width": w, "height": h})
            page = ctx.new_page()
            page.goto("file://" + os.path.abspath(os.path.join(ARCHIVES, name + ".mhtml")), wait_until="domcontentloaded")
            try: page.wait_for_load_state("networkidle", timeout=20000)
            except Exception: pass
            try: page.evaluate("document.fonts.ready.then(() => true)")
            except Exception: pass
            page.wait_for_timeout(1200)
            log = page.evaluate(REDACT, KEEP)
            page.wait_for_timeout(400)
            late = page.evaluate(REDACT, KEEP)   # anything drawn late
            facts = widths.setdefault(name, {})[str(w)] = page.evaluate(WIDTH_JS)
            shot = os.path.join(OUT, name + suffix + ".jpg")
            # A saved page can hold no layout for a window this narrow: Zocdoc's own CSS hides the desktop page
            # (the profile sheet below 1,024 px) and its phone layout is drawn by script, which an archive does not
            # run. Such a width gets no picture, and widths-ref.json says so.
            facts["blank"] = not page.evaluate(SHOWS_JS)
            if facts["blank"]:
                if os.path.exists(shot): os.remove(shot)
                print(name, w, "blank: the saved page lays out nothing at this width; no picture")
                ctx.close()
                continue
            page.screenshot(path=shot, full_page=True, type="jpeg", quality=QUALITY)
            chk = page.evaluate(CHECK_JS, KEEP)
            with open(os.path.join(CHECK, "residual-%s-%d.txt" % (name, w)), "w") as f:
                f.write("covered " + json.dumps(log) + " late " + json.dumps(late) + "\nstill readable " + json.dumps(chk["still_readable"]) + "\n\n" + "\n".join(chk["text"]) + "\n")
            print(name, w, "covered", json.dumps(log), "still readable", json.dumps(chk["still_readable"]), "page", json.dumps(widths[name][str(w)]["page"]), os.path.getsize(shot), "bytes")
            ctx.close()
    b.close()
with open(os.path.join(os.path.dirname(os.path.abspath(OUT)), "widths-ref.json"), "w") as f:
    json.dump({"note": "Each saved Zocdoc page laid out offline at each window width: see page-width.js.", "pages": widths}, f, indent=1)
    f.write("\n")
