#!/usr/bin/env python3
"""Draw the side-by-side pictures of the records that the real-data check draws (env-real-data rule 12).

    python3 dev/examples.py --raw DIR [--ids ID ...]

For each record ID (by default the ones `check_real_data.py --json` names, read from evidence/data/real-data-report.json),
the picture shows on the left the saved page the record was read from (its file under the collection folder DIR, the
excerpt that holds the record, its SHA-256 and collection time) and on the right the record as the seed stores it,
with its label. The pages are public records of the National Weather Service and NOAA; they hold no personal data. Writes
evidence/data/examples/<record id>.png. Needs Pillow and the DejaVu Sans Mono font.
"""
import argparse, hashlib, json, os, textwrap
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from PIL import Image, ImageDraw, ImageFont

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
KINDS = ('issuances', 'station_logs', 'alerts', 'products', 'hazard_maps', 'gauges', 'pictures', 'places', 'offices')


def find(rid):
    clocks = json.load(open(os.path.join(APP, 'datasets/full-window/clocks.json')))
    for f in clocks['clocks']:
        seed = json.load(open(os.path.join(APP, 'datasets/full-window', f)))
        for kind in KINDS:
            for x in seed.get(kind) or []:
                if x['id'] == rid:
                    return kind, 'datasets/full-window/' + f, x, {p['id']: p for p in seed['places']}
    raise SystemExit('No record ' + rid)


def from_line(lines, test, before=1, count=36):
    start = next((i for i, l in enumerate(lines) if test(l)), 0)
    return lines[max(0, start - before):start + count]


def excerpt(kind, record, places, text, page):
    lines = text.splitlines()
    if kind == 'station_logs':
        # The archive's lines of the reports that the record holds: station, valid time in UTC, the values, the report.
        days = [str(date.fromisoformat(record['date']) + timedelta(days=k)) for k in (0, 1)]
        kept = [r.split(' AUTO')[0][:30] for r in record['reports'].splitlines()]
        return [lines[0]] + [l for l in lines if any(d in l[:16] for d in days) and any(r in l for r in kept)][:30]
    if kind == 'issuances' and record['source_id'] == 'ndfd':
        grid, name = json.loads(text), record['place_id']
        k = grid['points'].index(name)
        out = ['The grid cell under the point, by element: hours after the reference time, value']
        for element, f in grid['files'].items():
            out.append(f'{element}: ' + ', '.join(f"{r['ft']} h {r['v'][k]}" for r in f['rows'][:7]) + ' …')
        return out
    if kind == 'issuances':
        name = places[record['place_id']]['name'].split(',')[0].upper()
        return from_line(lines, lambda l: l.strip().upper().startswith(name[:14]))
    if kind == 'hazard_maps':
        rows = json.loads(text)['data']
        return [f'{len(rows)} rows: a zone or county and the event in effect there. The first of them:'] + [json.dumps({k: r.get(k) for k in ('ugc', 'wfo', 'phenomena', 'significance', 'eventid', 'utc_issue', 'utc_expire')}) for r in rows[:16]] + ['', 'Rows by phenomenon and significance:'] + [f'{k}: {n}' for k, n in Counter(r['phenomena'] + '.' + r['significance'] for r in rows).most_common(20)]
    if kind == 'gauges':
        return [lines[0]] + [l for l in lines if record['lid'] in l][-30:]
    if kind in ('alerts', 'products') and page.endswith('.json'):
        event = json.loads(text)
        texts = [x for x in [event.get('report'), *(event.get('svs') or [])] if isinstance(x, dict) and x.get('text')]
        if kind == 'products':
            texts = [x for x in texts if x.get('product_id') == record['id']] or texts
            return texts[0]['text'].splitlines()[:36]
        zones = (record['messages'][0].get('ugc') or '@@').splitlines()[0]
        return from_line(texts[0]['text'].splitlines(), lambda l: l.strip() == zones.strip(), before=0)
    if page.endswith('.json'):
        return json.dumps(json.loads(text), indent=1).splitlines()[:40]
    return lines[:36]


def draw(rid, raw, out):
    kind, seed_name, record, places = find(rid)
    label = json.load(open(os.path.join(APP, 'evidence/data/labels.json')))[rid]
    page, picture, note = os.path.join(raw, label['page']), None, ''
    if os.path.isfile(page):
        data = open(page, 'rb').read()
        assert hashlib.sha256(data).hexdigest() == label['page_sha256'], 'the saved page differs from its label'
    if kind == 'pictures':
        # A picture drawn from a grid or cut from a larger one was kept as the picture alone.
        file = record['file'].replace('/img', 'r9') if record['kind'] == 'air_quality' else label['page'].replace('.png', '.webp')
        picture = Image.open(page if os.path.isfile(page) else os.path.join(raw, file)).convert('RGB')
        left = []
        if not os.path.isfile(page):
            note = ' (kept as the picture drawn from it)'
    else:
        left = excerpt(kind, record, places, data.decode('utf-8', 'replace'), label['page'])
    shown = dict(record)
    for k in ('hourly', 'daily', 'messages', 'hazards', 'observed', 'forecast'):
        if isinstance(shown.get(k), list) and len(shown[k]) > 2:
            shown[k] = shown[k][:2] + [f'... {len(record[k]) - 2} more']
    right = json.dumps(shown, indent=1, ensure_ascii=False).splitlines()
    wrap = lambda rows, w: [s for r in rows for s in (textwrap.wrap(r, w, replace_whitespace=False, drop_whitespace=False) or [''])]
    left, right = wrap(left, 92)[:70], wrap(right, 92)[:70]
    f, b = ImageFont.truetype(FONT, 13), ImageFont.truetype(BOLD, 15)
    W, H = 1640, 150 + 17 * max(len(left), len(right), 30 if picture else 0)
    im = Image.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 34], fill='#0c4a7d')
    d.text((14, 8), f'{rid}: the saved page beside the stored record ({kind}, label {label["label"]})', font=b, fill='white')
    cols = [(14, 'Saved page: ' + label['page'] + note, f'SHA-256 {label["page_sha256"][:32]}... collected {label["collected_at"]} ({label["source_id"]})', left),
            (W // 2 + 7, 'Seed record: ' + seed_name, ('changed fields: ' + ', '.join(label.get('fields', []))) if label['label'] == 'mixed' else 'stored as published', right)]
    for x, title, sub, rows in cols:
        d.text((x, 48), title, font=b, fill='#0c4a7d')
        d.text((x, 70), sub[:110], font=f, fill='#555555')
        for i, r in enumerate(rows):
            d.text((x, 100 + 17 * i), r, font=f, fill='#111111')
    if picture:
        picture.thumbnail((W // 2 - 30, H - 120))
        im.paste(picture, (14, 100))
    d.line([(W // 2, 40), (W // 2, H - 10)], fill='#c9d3dc', width=2)
    os.makedirs(out, exist_ok=True)
    im.save(os.path.join(out, rid + '.png'))
    return os.path.join(out, rid + '.png')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True)
    ap.add_argument('--ids', nargs='*')
    a = ap.parse_args()
    ids = a.ids or [x for k in json.load(open(os.path.join(APP, 'evidence/data/real-data-report.json')))['samples'].values() for x in k]
    for rid in ids:
        print(draw(rid, a.raw, os.path.join(APP, 'evidence/data/examples')))


if __name__ == '__main__':
    main()
