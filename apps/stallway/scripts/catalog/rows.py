"""Step 1 of the catalogue: one short row per public listing that has an English name and a main picture.

usage: python -I rows.py LISTINGS_METADATA_DIR ROWS.json
"""
import glob, gzip, json, sys
from concurrent.futures import ProcessPoolExecutor


def en(values):
    for tag in ('en_US', None):
        for v in values or []:
            if (v.get('language_tag') == tag) if tag else str(v.get('language_tag', '')).startswith('en'):
                return v.get('value')


def every(values):
    return [v['value'] for v in values or [] if v.get('language_tag', '').startswith('en')]


def read(path):
    out = []
    for line in gzip.open(path, 'rt'):
        d = json.loads(line)
        if not d.get('main_image_id') or not en(d.get('item_name')):
            continue
        out.append(dict(id=d['item_id'], cc=d['country'], t=d['product_type'][0]['value'], n=en(d['item_name']), b=en(d.get('brand')) or '', img=d['main_image_id'], oth=d.get('other_image_id') or [],
                        c=en(d.get('color')), m=en(d.get('model_name')), mn=(d.get('model_number') or [{}])[0].get('value'), bl=every(d.get('bullet_point')), dim=d.get('item_dimensions'), w=d.get('item_weight'),
                        mat=every(d.get('material')), st=en(d.get('style')), node=(d.get('node') or [{}])[0].get('node_name', '')))
    return out


if __name__ == '__main__':
    rows = []
    with ProcessPoolExecutor(8) as pool:
        for part in pool.map(read, sorted(glob.glob(sys.argv[1] + '/*.gz'))):
            rows += part
    json.dump(rows, open(sys.argv[2], 'w'))
    print(len(rows), 'rows,', sum(r['cc'] == 'US' for r in rows), 'from the US')
