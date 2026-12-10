"""Rebuild the offline catalogue from local Fi HTML captures. Requires beautifulsoup4 and lxml."""
import gzip
import hashlib
import json
import re
import sys
from datetime import datetime
from pathlib import Path

from bs4 import BeautifulSoup


def plans(html, soup, text):
    # Early cards use aggregate-prices. Exclude alt-aggregate-prices (promotions).
    matrix = list(dict.fromkeys(re.findall(r'\saggregate-prices="([^"]+)"', html)))
    prices = [json.loads(row) for row in matrix]
    if not prices:
        pairs = re.findall(r'\$(\d+) per month for (\d) line', text)[:48]
        if not pairs:
            pairs = re.findall(r'\$(\d+) for (\d)\b', text)[:48]
        if pairs[0] == pairs[1]:
            assert pairs[::2] == pairs[1::2], "Unexpected desktop/mobile prices"
            pairs = pairs[::2]
        pairs = pairs[:24]
        assert [int(n) for _, n in pairs] == list(range(1, 7))*4
        prices = [[int(p) for p, _ in pairs[i:i+6]] for i in range(0,len(pairs),6)]
    if len(prices) == 3 and 'Simply Unlimited' in text:
        ids = ('family', 'global', 'metered')
        limits = [(35, 5), (50, None), (15, None)]
    else:
        ids = ('global', 'family', 'basic', 'metered')
        limits = [(100, 50), (50, 25), (30, 0), (15, None)]
    assert len(prices) == len(ids)
    out = {}
    for key, row, (data, hotspot) in zip(ids, prices, limits):
        assert len(row) == 6 and all(0 < p <= 300 for p in row)
        assert re.search(rf'\b{data}\s*GB', text)
        if hotspot:
            assert re.search(rf'\b{hotspot}\s*GB', text)
        out[key] = dict(cents=[round(p*100) for p in row], data_gb=data, hotspot_gb=hotspot)
    assert '$10/GB' in text
    out['metered']['per_gb_cents'] = 1000
    return out


def rates(html, soup, text):
    # A few one-destination groups are plain text nodes rather than paragraphs.
    labels = list(soup.stripped_strings)
    start = labels.index('Afghanistan')
    end = labels.index('Zambia', start)
    places = [' '.join(s.split()) for s in labels[start:end+1] if len(s) > 1]
    assert len(places) == len(set(places)) and 200 < len(places) < 260
    assert '20¢/min' in text and 'Free texts' in text
    assert all(k in places for k in ('Canada','Mexico','Japan','South Korea','Germany','France'))
    return dict(destinations=sorted(places), abroad_call_cents_per_minute=20,
                included_calls=['Canada', 'Mexico'], text_cents=0)


def alias(label):
    for pattern, series in [(r'Google Pixel ', 'Orbit '), (r'Samsung Galaxy ', 'Nova '),
                            (r'motorola razr ', 'Flip '), (r'moto g stylus ', 'Pen '),
                            (r'moto g ', 'Everyday ')]:
        name = re.sub('^'+pattern, series, ' '.join(label.split()), flags=re.I)
        if name != ' '.join(label.split()):
            return name
    raise ValueError('Unmapped product '+label)


def walk(item):
    if isinstance(item, list):
        yield item
        for sub in item:
            yield from walk(sub)


def phones(html, soup, text):
    cards = soup.select('fi-device-card[label]')
    if cards:
        # The legacy page kept its pricing response outside the archived document.
        return {alias(c['label']): None for c in cards}
    raw = html.split("AF_initDataCallback({key: 'ds:0'", 1)[1].split('data:', 1)[1]
    data = json.JSONDecoder().raw_decode(raw)[0]
    if data[0] is None:
        # Transitional rendering embedded the legacy card markup in a JSON string.
        labels = [c['label'] for part in walk(data) for item in part
                  if isinstance(item, str) and '<fi-device-card ' in item
                  for c in BeautifulSoup(item, 'lxml').select('fi-device-card[label]')]
        assert labels
        return {alias(label): None for label in labels}
    names = {}
    for part in walk(data[0]):
        if len(part) < 13 or not isinstance(part[6], list):
            continue
        try:
            label, key = part[6][1], part[11][0][0][0]
        except (IndexError, TypeError):
            continue
        if isinstance(key, str) and key.startswith('fam_') and isinstance(label, str):
            names[key] = alias(label)
    amounts = {}
    for item in data[2]:
        key = item[0][1][1]
        micros, currency = item[1][1][3][0][1][1][6]
        assert currency == "USD" and micros%10000 == 0 and 0 < micros <= 4000000000
        amounts[key] = micros//10000
    assert set(amounts) == set(names) and len(set(names.values())) == len(names)
    return {label: amounts[k] for k, label in names.items()}


def main(directory):
    months, sources = {}, {}
    for meta in sorted(directory.glob('*.meta')):
        kind, stamp = meta.stem.rsplit('-', 1)
        if kind not in ('plans','international-rates','phones'):
            continue
        src = json.loads(meta.read_text(encoding="utf8"))
        key = stamp[:4]+'-'+stamp[4:]
        body = gzip.decompress(meta.with_suffix('.html.gz').read_bytes())
        assert hashlib.sha256(body).hexdigest() == src['sha256']
        date = src['source_date']
        if date.isdigit():
            date = datetime.strptime(date,'%Y%m%d%H%M%S').isoformat()+'Z'
        assert date.startswith(key)
        html = body.decode('utf8')
        soup = BeautifulSoup(html, 'lxml')
        text = ' '.join(soup.get_text(' ',strip=True).split())
        name = 'rates' if kind == 'international-rates' else kind
        fn = {'rates': rates, 'plans': plans, 'phones': phones}[name]
        try:
            records = fn(html, soup, text)
        except Exception as error:
            raise ValueError(meta.name) from error
        assert records
        months.setdefault(key,{})[name] = dict(observed_at=date, records=records)
        sources.setdefault(key,{})[name] = src
    assert len(months)==24 and all(len(m)==3 for m in months.values())
    app = Path(__file__).resolve().parents[1]
    for target, data in [('src/observations.json', months), ('evidence/public-sources.json', sources)]:
        (app/target).write_text(json.dumps(data,indent=2,ensure_ascii=False,sort_keys=True)+'\n',encoding='utf8')


if __name__ == '__main__':
    main(Path(sys.argv[1]))
