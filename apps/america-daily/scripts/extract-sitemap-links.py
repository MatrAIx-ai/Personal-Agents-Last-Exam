#!/usr/bin/env python3
"""Extract every story/video/gallery link and the headline text under it from the saved sitemap day PDFs.

Usage: python3 -I scripts/extract-sitemap-links.py OUT.json sitemap-2026-12-07.pdf ... sitemap-2026-12-14.pdf
Needs pypdf and poppler's pdftotext. Link targets come from the PDF link annotations; the headline is the
text whose line centre falls inside the link rectangle (from `pdftotext -bbox-layout`), in page order.
"""
import html, json, re, subprocess, sys
from pypdf import PdfReader

out = {}
for f in sys.argv[2:]:
    day = re.search(r'2026-12-(\d\d)', f).group(1)
    reader = PdfReader(f)
    links = []
    for pi, page in enumerate(reader.pages):
        height = float(page.mediabox[3])
        for a in page.get('/Annots') or []:
            a = a.get_object()
            uri = a.get('/A', {}).get('/URI') if a.get('/Subtype') == '/Link' else None
            if uri:
                links.append((pi, [float(x) for x in a['/Rect']], str(uri), height))
    bbox = subprocess.run(['pdftotext', '-bbox-layout', f, '-'], capture_output=True, text=True, check=True).stdout
    lines = []
    for pi, pg in enumerate(bbox.split('<page ')[1:]):
        for m in re.finditer(r'<line xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)</line>', pg, re.S):
            words = re.findall(r'<word[^>]*>(.*?)</word>', m.group(5))
            lines.append((pi, float(m.group(1)), float(m.group(2)), float(m.group(3)), float(m.group(4)), html.unescape(' '.join(words))))
    rows = []
    for pi, (x0, y0, x1, y1), uri, height in links:
        if not re.search(r'/(story|videos|picture-gallery)/', uri):
            continue
        top, bottom = height - y1, height - y0
        text = [s for (p, a, b, c, e, s) in lines if p == pi and top <= (b + e) / 2 <= bottom and a < x1 and c > x0]
        rows.append({'uri': uri, 'text': ' '.join(text).strip()})
    out[day] = rows
json.dump(out, open(sys.argv[1], 'w'), indent=0)
