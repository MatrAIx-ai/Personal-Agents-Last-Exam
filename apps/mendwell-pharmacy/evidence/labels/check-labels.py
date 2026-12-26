"""Checks label-data.json against saved DailyMed pages and the App's own data. It only reads local files.

usage: python3 -I check-labels.py PAGES --app APP [--data label-data.json]
  PAGES  the folder with one saved page for each medication, named <drug_id>.html
  APP    the App's folder (apps/mendwell-pharmacy)
It ends with exit code 0 if everything matches, and 1 if it finds a problem.
"""
import argparse, html, json, os, re, sys

# By design, these four have only text. The other eight have one simple drawing each.
NO_DRAWING = {'d-warfarin-5', 'd-amlodipine-5', 'd-albuterol-90', 'd-amoxicillin-250-5'}
# Imprints, score lines and sizes are never drawn.
TEXT_ONLY = ['imprint', 'score line', 'size', 'other details']
VALUES = ['Color', 'Score', 'Shape', 'Size', 'Imprint Code']
PRODUCT_DATA = 'INGREDIENTS AND APPEARANCE'
SHAPES = {'round': 'round', 'circular': 'round', 'oval': 'oval', 'capsule': 'capsule', 'caplet': 'capsule', 'octagon': 'octagon', 'diamond': 'diamond', 'square': 'square', 'triangle': 'triangle'}
# The only maker's name allowed: warfarin's quoted imprint, in its section 16 quote and in its product data.
ALLOWED_NAME = {('d-warfarin-5', 'quote'): 'engraved with "WARFARIN" on top of "TARO"', ('d-warfarin-5', 'Imprint Code'): '5;WARFARIN;TARO'}
# Ordinary words in company names. Any other word in a company name on a saved page must not be in the data.
ORDINARY = set('pharmaceuticals pharmaceutical pharma inc ltd limited llc private laboratories laboratory industries healthcare health life sciences corporation corp company usa india unit business operations and the for'.split())
FIELDS = {
    'file': {'publisher': str, 'pages_read_on': str, 'text_only_reasons': dict, 'medications': list},
    'medication': {'drug_id': str, 'name': str, 'strength': str, 'form': str, 'set_id': str, 'version': int, 'link': dict, 'quotes': list, 'note': (str, type(None)),
                   'product_data': list, 'drawing': (dict, type(None)), 'no_drawing_reason': (str, type(None)), 'text_only': list},
    'link': {'before': str, 'linked': str, 'after': str, 'url': str},
    'quote': {'section': str, 'text': str},
    'product data': {'section': str, 'values': dict},
    'values': {k: str for k in VALUES},
    'drawing': {'shape': str, 'colors': list},
}
PICTURE = '￼'  # stands for a picture, so that no quote can run across one


def text(part):
    part = re.sub(r'(?is)<!--.*?-->|<(script|style)\b.*?</\1>', ' ', part)
    part = re.sub(r'(?i)<img\b[^>]*>', ' ' + PICTURE + ' ', part)
    part = re.sub(r'(?i)</?(?:a|b|strong|i|em|u|span|font|sup|sub)\b[^>]*>', '', part)
    return ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', part)).split())


def amounts(s):
    found = re.findall(r'(?<![\w.,])(\d[\d,]*(?:\.\d+)?)\s*(mg|mcg|ug)\b', s)
    return [(float(n.replace(',', '')), 'mcg' if unit == 'ug' else unit) for n, unit in found]


def shapes(s):
    return {SHAPES[w] for w in re.findall(r'[a-z]+', s.lower().replace('capsules', 'capsule').replace('caplets', 'caplet')) if w in SHAPES}


def read_page(raw):
    page = {'set_ids': set(re.findall(r'(?i)setid=([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})', raw)), 'version': None, 'sections': {}, 'products': []}
    table = re.search(r'(?s)id="modal-label-archives".*?</table>', raw)
    current = re.findall(r'<td>\s*(\d+)\s*\(current\)', table.group(0)) if table else []
    if len(current) == 1:
        page['version'] = int(current[0])
    titles = list(re.finditer(r'(?is)<a\b[^>]*\bid="anch_dj_dj[^"]*"[^>]*>(.*?)</a>', raw))
    for here, following in zip(titles, titles[1:] + [None]):
        body = raw[here.end():following.start() if following else len(raw)]
        page['sections'].setdefault(text(here.group(1)), text(body))
        if text(here.group(1)) == PRODUCT_DATA:
            for block in re.split(r'Product Information\s*</td>', body)[1:]:
                strength = re.search(r'(?s)Basis of Strength.*?</tr>(.*?)</table>', block)
                cells = re.findall(r'(?s)<td\b[^>]*>(.*?)</td>', strength.group(1)) if strength else []
                values = re.search(r'(?s)Product Characteristics\s*</td>(.*?)</table>', block)
                pairs = re.findall(r'(?s)<td\b[^>]*"formLabel"[^>]*>(.*?)</td>\s*<td\b[^>]*"formItem"[^>]*>(.*?)</td>', values.group(1)) if values else []
                page['products'].append((amounts(text(cells[2])) if len(cells) > 2 else [], {text(k): text(v) for k, v in pairs}))
    return page


def company_words(raw):
    # A page can give a company's name in its fields, after "Mfd. by:", "Dist. by:" and similar words, or in other text, such as a number to call.
    names = re.findall(r'(?s)(?:Packager:|Labeler\s*-)\s*(?:&nbsp;|\s|<[^>]+>)*([^<]+)', raw)
    for table in re.findall(r'(?s)Establishment\s*</span>.*?</table>', raw):
        names += [text(row) for row in re.findall(r'(?s)<tr class="formTableRow[^"]*">\s*<td\b[^>]*>(.*?)</td>', table)]
    words = text(raw)
    name = r"((?:[A-Z][\w.’'&-]*,?\s?){1,4})"
    after = re.findall(r'\b(?i:(?:re)?(?:manuf|mfd|mfg|made|produced|dist|market|mktd|pack|pkgd|label)[a-z]*\.? (?:by|for))\s*:?\s*' + name, words)
    names += [re.split(r'(?i),|\b(?:inc|ltd|limited|llc|corp)\b', n)[0] for n in after]  # without the address
    names += re.findall(r"((?:[A-Z][\w.’'&-]*,? ){1,4})(?i:inc|ltd|llc|corp)\b", words)
    return {w for name in names for w in re.findall(r'[a-z]{3,}', html.unescape(name).lower())} - ORDINARY


def fields_ok(kind, value, where, problems):
    want = FIELDS[kind]
    if not isinstance(value, dict):
        problems.append(f'{where}: {kind} must be an object')
        return False
    optional = {'parts'} if kind == 'drawing' else set()
    before = len(problems)
    problems += [f'{where}: unknown field "{k}" in {kind}' for k in value if k not in want and k not in optional]
    problems += [f'{where}: missing field "{k}" in {kind}' for k in want if k not in value]
    problems += [f'{where}: wrong type for "{k}" in {kind}' for k in want if k in value and (not isinstance(value[k], want[k]) or isinstance(value[k], bool))]
    return len(problems) == before


def check_medication(r, page, problems):
    key = r['drug_id']
    say = lambda message: problems.append(f'{key}: {message}')
    if page['set_ids'] != {r['set_id']}:
        return say('the set ID differs from the saved page')
    if page['version'] is None:
        return say('the saved page doesn’t show exactly one current version')
    if page['version'] != r['version']:
        age = 'newer' if page['version'] > r['version'] else 'older'
        return say(f'the saved page has version {page["version"]}, which is {age} than the cited version {r["version"]}. It can’t confirm the quotes, so nothing more was compared for this medication')
    mine = amounts(r['strength'])
    # Each quote is in its section, word for word, and about this strength.
    for q in r['quotes']:
        words, section = ' '.join(q['text'].split()), page['sections'].get(q['section'])
        if section is None:
            say(f'the saved page has no section "{q["section"]}"')
            continue
        places = [m.start() for m in re.finditer(r'(?<![\w.])' + re.escape(words) + r'(?!\w)', section)] if words else []
        if not places or PICTURE in words or len(words) > 300:
            say(f'not a short exact quote from this section: {words[:60]}')
        elif not any(set(amounts(words) or amounts(section[:at])[-1:]) <= set(mine) for at in places):
            say(f'this quote is about another strength: {words[:60]}')
    # The product data is complete: every different appearance that the page lists for this strength.
    listed, same = [], [values for strength, values in page['products'] if set(strength) & set(mine)]
    if not same:
        say('the saved page has no product with this strength')
    for values in same:
        values = {k: values.get(k, '') for k in VALUES}
        if any(values.values()) and values not in listed:
            listed.append(values)
    if any(p['section'] != PRODUCT_DATA for p in r['product_data']) or [p['values'] for p in r['product_data']] != listed:
        say('the product data isn’t the same as on the saved page')
    if not r['quotes'] and not r['product_data']:
        say('nothing is quoted')
    # A drawing needs exactly one appearance, one shape and the label's own words for it.
    quoted = ' '.join(q['text'] for q in r['quotes']).lower()
    shape = shapes(listed[0]['Shape']) | shapes(quoted) if len(listed) == 1 else set()
    if (len(shape) == 1) == (key in NO_DRAWING):
        say('what the saved page says about the appearance doesn’t match the rule for drawings')
    d = r['drawing']
    if (d is None) != (key in NO_DRAWING):
        say('this medication must have only text' if d else 'this medication must have a drawing')
    if (d is None) != bool(r['no_drawing_reason']):
        say('only a medication without a drawing needs a reason for it, and it always needs one')
    if r['text_only'] != (TEXT_ONLY if d else ['everything']):
        say('the list of what stays text only is wrong')
    if d and len(listed) == 1:
        if {d['shape']} != shape:
            say('the shape of the drawing isn’t the one on the label')
        colors = [{w.strip().lower() for w in re.split(r'[()]', c) if w.strip()} for c in re.split(r',(?![^(]*\))', listed[0]['Color'])]
        if len(colors) != len(d['colors']) or any(c not in allowed for c, allowed in zip(d['colors'], colors)) or any(quoted and c not in quoted for c in d['colors']):
            say('the colors of the drawing aren’t the ones on the label')
        parts = d.get('parts', [])
        if len(parts) != (len(d['colors']) if len(d['colors']) > 1 else 0) or any(not re.search(re.escape(str(c)) + r' colou?red ' + re.escape(str(p)), quoted) for c, p in zip(d['colors'], parts)):
            say('the parts of the drawing don’t have the label’s colors')


def check_app(r, publisher, seed, drug, problems):
    if any(r[a] != drug[b] for a, b in (('drug_id', 'drug_id'), ('name', 'generic_name'), ('strength', 'strength'), ('form', 'form'))):
        problems.append(f'{r["drug_id"]}: the name, strength or form differs from {seed}')
    cited = (publisher, r['set_id'], r['version'], r['link']['url'])
    if not drug['facts'] or any(cited != tuple(f['source'][k] for k in ('publisher', 'set_id', 'version', 'url')) for f in drug['facts']):
        problems.append(f'{r["drug_id"]}: the citation differs from {seed}')


def strings(value, path=()):
    if isinstance(value, dict):
        for k, v in value.items():
            yield path, k
            yield from strings(v, path + (k,))
    elif isinstance(value, list):
        for v in value:
            yield from strings(v, path)
    elif isinstance(value, str):
        yield path, value


def check_names(data, words, problems):
    if not words:
        return
    pattern = re.compile(r'(?i)(?<![a-z])(?:' + '|'.join(sorted(words)) + r')(?![a-z])')
    for part in [{k: v for k, v in data.items() if k != 'medications'}] + data['medications']:
        owner = part.get('drug_id') if isinstance(part, dict) else None
        for path, value in strings(part):
            kind = 'quote' if path == ('quotes', 'text') else path[-1] if path else ''
            allowed = ALLOWED_NAME.get((owner, kind)) if isinstance(owner, str) else None
            if pattern.search(value.replace(allowed, '', 1) if allowed else value):
                problems.append(f'{owner or "the file"}: the name of a maker or labeler in "{"/".join(path)}"')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('pages')
    p.add_argument('--app', required=True)
    p.add_argument('--data', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'label-data.json'))
    a = p.parse_args()
    read = lambda *path: open(os.path.join(*path), encoding='utf-8').read()
    data, problems = json.loads(read(a.data)), []
    if not fields_ok('file', data, 'the file', problems):
        return problems
    if not re.fullmatch(r'\d{4}-\d\d-\d\d', data['pages_read_on']) or set(data['text_only_reasons']) != set(TEXT_ONLY) or not all(data['text_only_reasons'].values()):
        problems.append('the file: the date or the reasons for what stays text only are wrong')
    seeds = {name: {d['drug_id']: d for d in json.loads(read(a.app, *name.split('/')))['drugs']} for name in ('fixtures/minimal.json', 'dataset/base.json', 'dataset/full.json')}
    ids = [r.get('drug_id') if isinstance(r, dict) else None for r in data['medications']]
    for name, drugs in seeds.items():
        problems += [f'{i}: missing, but it’s in {name}' for i in sorted(set(drugs) - set(ids))]
        problems += [f'{i}: extra or repeated, compared with {name}' for n, i in enumerate(ids) if i not in drugs or i in ids[:n]]
    words = set()
    for r in data['medications']:
        where = str(r.get('drug_id')) if isinstance(r, dict) else 'a medication'
        ok = fields_ok('medication', r, where, problems)
        if ok:
            ok = all([fields_ok('link', r['link'], where, problems)]
                     + [fields_ok('quote', q, where, problems) for q in r['quotes']]
                     + [fields_ok('product data', x, where, problems) and fields_ok('values', x['values'], where, problems) for x in r['product_data']]
                     + ([fields_ok('drawing', r['drawing'], where, problems)] if r['drawing'] is not None else []))
        if not ok:
            continue
        link = r['link']
        if [link['before'], link['linked'], link['after']] != [f'version {r["version"]} (', 'see the current label', ')'] or not link['url'].endswith('/drugInfo.cfm?setid=' + r['set_id']):
            problems.append(f'{where}: the link text or its page is wrong')
        if any(int(n) != r['version'] for n in re.findall(r'version (\d+)', r['note'] or '')):
            problems.append(f'{where}: the note names another version')
        for name, drugs in seeds.items():
            if r['drug_id'] in drugs:
                check_app(r, data['publisher'], name, drugs[r['drug_id']], problems)
        file = os.path.join(a.pages, r['drug_id'] + '.html')
        if not re.fullmatch(r'[a-z0-9-]+', r['drug_id']) or not os.path.isfile(file):
            problems.append(f'{where}: there’s no saved page')
            continue
        raw = read(file)
        found = company_words(raw)
        if not found:
            problems.append(f'{where}: the saved page names no company, so names can’t be checked')
        words |= found
        page = read_page(raw)
        before = len(problems)
        check_medication(r, page, problems)
        print(f'{where}: version {page["version"]} on the saved page, {len(r["quotes"])} quotes, {len(r["product_data"])} appearances, '
              + ('a drawing' if r['drawing'] else 'only text') + (', with problems' if len(problems) > before else ', no problems with the page'))
    check_names(data, words, problems)
    return problems


if __name__ == '__main__':
    found = main()
    print('\n'.join('PROBLEM ' + x for x in found) if found else 'Everything matches.')
    sys.exit(1 if found else 0)
