#!/usr/bin/env python3
"""Generate the 24 one-page venue/vendor agreement PDFs from the default seed
records and refresh contribution/assets.catalog.json (subjects, integrity,
alt text). Each PDF is a plain agreement: parties, date in words, price terms,
capacity/category, confirmation and cancellation terms, signature lines.
Paths are relative to this file, so the script runs in any checkout."""
import json, hashlib, pathlib, textwrap
from datetime import date
ROOT = pathlib.Path(__file__).resolve().parent.parent
seed = json.load(open(ROOT / 'dataset/seeds/wedding-001.json'))
wedding = seed['weddings'][0]

def esc(s):
    return str(s).replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')

def pdf(lines):
    content = ['BT', '/F1 17 Tf', '56 742 Td', f'({esc(lines[0])}) Tj']
    y = 742
    for line in lines[1:]:
        size = 12 if line.startswith('## ') else 10.5
        text = line[3:] if line.startswith('## ') else line
        step = 26 if line.startswith('## ') else 17
        y -= step
        content.append(f'1 0 0 1 56 {y} Tm /F1 {size} Tf')
        content.append(f'({esc(text)}) Tj')
    content.append('ET')
    stream = '\n'.join(content).encode('latin-1', 'replace')
    objs = [b'<< /Type /Catalog /Pages 2 0 R >>',
            b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] '
            b'/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream']
    out = bytearray(b'%PDF-1.4\n')
    offsets = []
    for i, body in enumerate(objs, 1):
        offsets.append(len(out))
        out += f'{i} 0 obj\n'.encode() + body + b'\nendobj\n'
    xref = len(out)
    out += f'xref\n0 {len(objs)+1}\n0000000000 65535 f \n'.encode()
    for off in offsets:
        out += f'{off:010d} 00000 n \n'.encode()
    out += (f'trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n').encode()
    return bytes(out)

def money(cents):
    return f"${cents/100:,.2f}"

def words(iso):
    d = date.fromisoformat(iso[:10])
    return d.strftime('%A, %B ') + str(d.day) + d.strftime(', %Y')

def contract_lines(kind, r):
    couple = ' and '.join(wedding['couple_names'])
    label = 'Venue' if kind == 'venue' else 'Vendor'
    lines = [f"{label} agreement - {r['name']}",
             '## Parties',
             f"Couple: {couple}",
             f"{label}: {r['name']}" + (f" ({r['category_label']})" if kind == 'vendor' else ''),
             f"Location: {r.get('location') or 'To be confirmed'}",
             '## Event',
             f"Wedding date: {words(wedding['wedding_date'])}",
             f"Guests expected: {wedding['guest_count']}"]
    if kind == 'venue' and r.get('capacity'):
        lines.append(f"Venue capacity: up to {r['capacity']} guests")
    lines += ['## Price',
              f"Agreed starting price: {money(r['price_cents'])}"]
    if r.get('price_note'):
        lines += textwrap.wrap(f"Pricing terms: {r['price_note']}.", 78)
    lines += ['The final amount is the amount confirmed by the couple for the',
              'prepared terms; that amount is committed in the couple budget.',
              '## Confirmation and cancellation',
              'Preparing terms does not book anything. A booking is made only',
              'when the couple confirms the exact prepared amount and date.',
              'Either side may cancel before the wedding date; on cancellation',
              'the budget commitment is released and the related planning item',
              'is marked for review so a replacement can be arranged.',
              '## Signatures',
              '',
              f"Signed for the couple: ______________________________",
              '',
              f"Signed for {r['name']}: ______________________________",
              '',
              f"Date: {words('2026-11-15')}"]
    return lines

catalog = json.load(open(ROOT / 'contribution/assets.catalog.json'))
by_id = {a['asset_id']: a for a in catalog['assets']}
total = 0
for kind, coll in [('venue', seed['venues']), ('vendor', seed['vendors'][:12])]:
    for i, r in enumerate(coll, 1):
        asset_id = f"{kind}-contract-{i:03d}"
        data = pdf(contract_lines(kind, r))
        path = ROOT / 'assets' / f'{asset_id}.pdf'
        path.write_bytes(data)
        total += len(data)
        a = by_id[asset_id]
        a['subjects'] = [{'app_id': 'vowplan', 'account_id': 'couple-001',
                          'object_type': kind, 'object_id': r['id']}]
        a['integrity'] = {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
        a['presentation'] = {'alt_text': f"{kind.capitalize()} agreement for {r['name']}"}
        a['provenance'] = {'dataset_id': 'vowplan-evaluation',
                           'source_ids': ['listing-anchors'] if r['provenance'] == 'mixed'
                           else ['synthetic-generator']}
        a['media'] = {'document': {'page_count': 1}}
json.dump(catalog, open(ROOT / 'contribution/assets.catalog.json', 'w'), indent=2)
print('contracts total bytes', total)
