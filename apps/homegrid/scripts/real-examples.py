#!/usr/bin/env python3
"""Side-by-side pictures for the records the real-data check draws (env-real-data skill, rule 12).

For each drawn record ID: on the left, the source as saved on the contributor's machine (the shutoff table row,
the EAGLE-I county readings or the outage-map feed entry; for an advisory, the issue and rescission releases),
with identifying names masked; on the right, the record as the seed stores it. Contributor tool (needs Pillow and
the raw folder):

    python3 apps/homegrid/scripts/real-examples.py --raw <raw folder> <record id> ...
"""
import argparse, csv, json, os, re, textwrap
from datetime import datetime, timedelta, timezone
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
FONT = ImageFont.truetype('/usr/share/fonts/truetype/DejaVuSansMono.ttf', 15)
BOLD = ImageFont.truetype('/usr/share/fonts/truetype/DejaVuSansMono-Bold.ttf', 17)
MASK = '█████'


def seeds():
    man = json.load(open(os.path.join(APP, 'evidence/data/real-data.json')))
    for f in man['seed_files']:
        yield f, json.load(open(os.path.join(APP, f)))


def stored(rid):
    for f, s in seeds():
        for kind in ('outages', 'advisories'):
            for r in s.get(kind, []):
                if r.get('outage_id', r.get('advisory_id')) == rid:
                    return f, r
    raise SystemExit('not in any seed: ' + rid)


def pacific(ms):
    # Pacific wall clock, as the pool keeps it (DST by the US rule; the window's offsets are -08:00 or -07:00).
    t = datetime.fromtimestamp(ms / 1000, timezone.utc)
    y = t.year
    start = datetime(y, 3, 8 + (6 - datetime(y, 3, 8).weekday()) % 7, 10, tzinfo=timezone.utc)
    end = datetime(y, 11, 1 + (6 - datetime(y, 11, 1).weekday()) % 7, 9, tzinfo=timezone.utc)
    return (t + timedelta(hours=-7 if start <= t < end else -8)).strftime('%Y-%m-%dT%H:%M')


def source_lines(raw, label, pool):
    rec = pool[label['record']]
    lines = [f"source: {label['source_id']}  (raw file sha256 {label['page_sha256'][:16]}…)", '']
    if rec['basis'] == 'psps':
        for l in open(os.path.join(raw, 'history/outages-history.jsonl')):
            r = json.loads(l)
            if r['source'] != 'pge-psps-post-event-tables' or r['customers'] != rec['customers']:
                continue
            if r['start'][:16].replace('T', 'T') [:16] and rec['start'] in pacific(int(datetime.fromisoformat(r['start']).timestamp() * 1000)):
                lines += [f"workbook: {os.path.basename(r['raw_file'])}", f"table: {r['event']}", '',
                          f"Circuit: {MASK}    County: {MASK}", f"De-energization ({r.get('published_time_zone_label')}): {r['start']}",
                          f"All clear: {r.get('all_clear')}", f"Restoration: {r['restored']}",
                          f"Total customers: {r['customers']}  (residential {r.get('customers_residential')}, commercial {r.get('customers_commercial_industrial')})",
                          f"HFTD: {r.get('hftd_tier')}"]
                return lines
    if rec['basis'] == 'county':
        for l in open(os.path.join(raw, 'history/outages-history-eaglei-derived.jsonl')):
            r = json.loads(l)
            if r['customers'] == rec['customers'] and pacific(int(datetime.fromisoformat(r['start']).timestamp() * 1000)) == rec['start']:
                lines += [f"file: {os.path.basename(r['raw_file'])} (15-minute readings, UTC)", f"county: {MASK}, California", '',
                          f"first reading >= 1,000 out: {r['start']}", f"first reading below:      {r['restored']}",
                          f"peak customers out:       {r['customers']}", '', 'episode rule: ' + r.get('derivation', '')]
                return lines
    if rec['basis'] == 'live':
        d = os.path.join(raw, 'pge-outages')
        for f in sorted(os.listdir(d)):
            if not f.startswith('l4-'):
                continue
            try:
                feats = json.load(open(os.path.join(d, f))).get('features', [])
            except ValueError:
                continue
            for x in feats:
                a = x['attributes']
                if pacific(a['OUTAGE_START']) == rec['start'] and a.get('EST_CUSTOMERS', 0) <= rec['customers']:
                    lines += [f"snapshot: {f}", '', f"OUTAGE_ID: {MASK}   SPID: {MASK}", f"OUTAGE_START_TEXT: {a['OUTAGE_START_TEXT']}",
                              f"EST_CUSTOMERS: {a['EST_CUSTOMERS']}", f"OUTAGE_CAUSE: {a['OUTAGE_CAUSE']}", f"CREW_CURRENT_STATUS: {a['CREW_CURRENT_STATUS']}",
                              f"CURRENT_ETOR_TEXT: {a['CURRENT_ETOR_TEXT']}", f"LAST_UPDATE_TEXT: {a['LAST_UPDATE_TEXT']}", '',
                              f"restored: first snapshot without it, {rec['restored']} Pacific"]
                    return lines
    return lines + ['(source row not found)']


def panel(title, lines, width):
    wrapped = []
    for l in lines:
        wrapped += textwrap.wrap(l, width // 10) or ['']
    img = Image.new('RGB', (width, 60 + 21 * len(wrapped)), 'white')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, width - 1, 40], fill='#eef2f7')
    d.text((14, 10), title, font=BOLD, fill='#123')
    for i, l in enumerate(wrapped):
        d.text((14, 52 + 21 * i), l, font=FONT, fill='#111')
    return img


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--raw', required=True)
    ap.add_argument('ids', nargs='+')
    a = ap.parse_args()
    labels = json.load(open(os.path.join(APP, 'evidence/data/labels.json')))
    pool = {r['id']: r for r in json.load(open(os.path.join(APP, 'data/real/outages.json')))['records']}
    os.makedirs(os.path.join(APP, 'evidence/data/examples'), exist_ok=True)
    for rid in a.ids:
        f, rec = stored(rid)
        lab = labels[rid]
        left = panel('Saved source (names masked)', source_lines(a.raw, lab, pool), 760)
        right = panel(f'Stored in {f}', json.dumps(rec, indent=1).splitlines() + ['', 'label: ' + json.dumps(lab)[:600]], 760)
        h = max(left.height, right.height)
        out = Image.new('RGB', (1540, h), '#c9d1db')
        out.paste(left, (0, 0)); out.paste(right, (780, 0))
        out.save(os.path.join(APP, 'evidence/data/examples', rid + '.png'))
        print('wrote', rid)


if __name__ == '__main__':
    main()
