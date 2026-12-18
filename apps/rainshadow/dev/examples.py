#!/usr/bin/env python3
"""Draw the side-by-side pictures of the records that the real-data check draws (env-real-data rule 12).

    python3 dev/examples.py --raw DIR [--ids ID ...]

For each record ID (by default the ones `check_real_data.py --json` names, read from evidence/data/real-data-report.json),
the picture shows on the left the saved page the record was read from (its file under the collection folder DIR, the
excerpt that holds the record, its SHA-256 and collection time) and on the right the record as the seed stores it,
with its label. The pages are public National Weather Service and AirNow data; they hold no personal data. Writes
evidence/data/examples/<record id>.png. Needs Pillow and the DejaVu Sans Mono font.
"""
import argparse, hashlib, json, os, textwrap
from datetime import datetime, timezone
from PIL import Image, ImageDraw, ImageFont

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'
BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def seeds():
    clocks = json.load(open(os.path.join(APP, 'datasets/full-window/clocks.json')))
    for f in clocks['clocks']:
        yield 'datasets/full-window/' + f, json.load(open(os.path.join(APP, 'datasets/full-window', f)))


def find(rid):
    for name, seed in seeds():
        for kind in ('observations', 'issuances', 'alerts'):
            for x in seed[kind]:
                if x['id'] == rid:
                    return kind, name, x
    raise SystemExit('No record ' + rid)


def utc(iso):
    return datetime.fromisoformat(iso).astimezone(timezone.utc)


def excerpt(kind, record, text):
    lines = text.splitlines()
    if kind == 'observations':
        # The archive's header and the report's own line: station and valid time in UTC.
        when = utc(record['observed_at']).strftime('%Y-%m-%d %H:%M')
        row = next(l for l in lines if l.split(',')[1:2] == [when])
        head = lines[0].split(',')
        return ['(CSV header and the line of this report, one field to a line)'] + [f'{k:>15} = {v}' for k, v in zip(head, row.split(','))]
    if kind == 'issuances':
        # The segment of the Point Forecast Matrices for this place (or the MOS run's rows).
        name = record.get('_place_name')
        start = next((i for i, l in enumerate(lines) if name and l.strip().upper().startswith(name.upper())), 0)
        return lines[max(0, start - 1):start + 34]
    # Alerts: the product segment of the thread's first message.
    m = record['messages'][0]
    start = next((i for i, l in enumerate(lines) if m.get('vtec', '@@') in l), 0)
    return lines[max(0, start - 1):start + 34]


def draw(rid, raw, out):
    kind, seed_name, record = find(rid)
    label = json.load(open(os.path.join(APP, 'evidence/data/labels.json')))[rid]
    page = os.path.join(raw, label['page'])
    data = open(page, 'rb').read()
    assert hashlib.sha256(data).hexdigest() == label['page_sha256'], 'the saved page differs from its label'
    text = data.decode('utf-8', 'replace')
    if kind == 'alerts' and label['page'].endswith('.json'):
        ev = json.loads(text)
        text = '\n\n'.join(x.get('text', '') for x in (ev.get('report') or []) + (ev.get('svs') or []) if isinstance(x, dict))
    if kind == 'issuances':
        places = next(s for n, s in seeds() if n == seed_name)['places']
        record = {**record, '_place_name': next(p['name'] for p in places if p['id'] == record['place_id'])}
    left = excerpt(kind, record, text)
    record.pop('_place_name', None)
    shown = dict(record)
    for k in ('hourly', 'daily', 'messages'):
        if isinstance(shown.get(k), list) and len(shown[k]) > 2:
            shown[k] = shown[k][:2] + [f'... {len(record[k]) - 2} more']
    right = json.dumps(shown, indent=1, ensure_ascii=False).splitlines()
    wrap = lambda rows, w: [s for r in rows for s in (textwrap.wrap(r, w, replace_whitespace=False, drop_whitespace=False) or [''])]
    left, right = wrap(left, 92)[:70], wrap(right, 92)[:70]
    f, b = ImageFont.truetype(FONT, 13), ImageFont.truetype(BOLD, 15)
    W, H = 1640, 150 + 17 * max(len(left), len(right))
    im = Image.new('RGB', (W, H), 'white')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 34], fill='#0c4a7d')
    d.text((14, 8), f'{rid}: the saved page beside the stored record ({kind}, label {label["label"]})', font=b, fill='white')
    cols = [(14, 'Saved page: ' + label['page'], [f'SHA-256 {label["page_sha256"][:32]}... collected {label["collected_at"]} ({label["source_id"]})'], left),
            (W // 2 + 7, 'Seed record: ' + seed_name, [('changed fields: ' + ', '.join(label.get('fields', []))) if label['label'] == 'mixed' else 'stored as published'], right)]
    for x, title, sub, rows in cols:
        d.text((x, 48), title, font=b, fill='#0c4a7d')
        d.text((x, 70), sub[0][:110], font=f, fill='#555555')
        y = 100
        for r in rows:
            d.text((x, y), r, font=f, fill='#111111')
            y += 17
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
