# Offline inputs are the pinned k8s-repo, go-repo and rust-repo checkouts.
# From their parent directory run python3 /path/to/apps/postyard/scripts/collect-real-posts.py,
# then copy real-posts.json to apps/postyard/data/real/posts.json and rebuild both seeds.
import glob, re, json, hashlib, html, subprocess, datetime as dt
from zoneinfo import ZoneInfo
LA = ZoneInfo('America/Los_Angeles')
RETRIEVED = '2026-12-09'
CUTOFF = dt.datetime(2026, 12, 9, 23, 59, tzinfo=LA)
MAXLEN = 3000

def commit(repo):
    return subprocess.check_output(['git', '-C', repo, 'rev-parse', 'HEAD'], text=True).strip()

def split_front(t):
    for fence in ('---', '+++'):
        if t.startswith(fence):
            e = t.find('\n' + fence, 3)
            return t[3:e], t[e + 4:].lstrip('\n')
    return '', t

def yaml_field(head, key):
    m = re.search(r'^' + key + r':\s*(.*)$', head, re.M)
    if not m: return None
    v = m.group(1).strip()
    if v in ('>', '|', '>-', '|-', ''):
        lines = []
        for line in head[m.end():].split('\n')[1:]:
            if line.startswith((' ', '\t')) or not line.strip():
                if line.strip().startswith('- '): lines.append(line.strip()[2:])
                elif line.strip(): lines.append(line.strip())
            else: break
        v = ' '.join(lines) if lines and v else ', '.join(lines)
    return v.strip().strip('"').strip("'")

def toml_field(head, key):
    m = re.search(r'^' + key + r'\s*=\s*(.+)$', head, re.M)
    return m.group(1).strip() if m else None

def clean(body, base):
    body = re.sub(r'<!--.*?-->', '', body, flags=re.S)
    out = []
    infence = False
    for line in body.split('\n'):
        if re.match(r'^\s*(```|~~~)', line):
            infence = not infence; out.append(line.strip()); continue
        if infence: out.append(line); continue
        line = re.sub(r'\{\{[<%].*?[%>]\}\}', '', line)
        line = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', line)
        line = re.sub(r'<[^>]+>', '', line)
        line = html.unescape(line)
        def link(m):
            text, url = m.group(1), m.group(2).split(' ')[0]
            if url.startswith('#'): return text
            if url.startswith('/'): url = base + url
            if not url.startswith('http'): return text
            return text + ' (' + url + ')'
        line = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, line)
        line = re.sub(r'\[([^\]]+)\]\[[^\]]*\]', r'\1', line)
        if re.match(r'^\s*\[[^\]]+\]:\s*\S+', line): continue
        line = line.replace('\\!', '!')
        # Preserve inline code when removing emphasis from prose.
        spans = re.split(r'(`+[^`]*`+)', line)
        for i in range(0, len(spans), 2):
            spans[i] = re.sub(r'\*\*(.+?)\*\*', r'\1', spans[i])
        out.append(''.join(spans).rstrip())
    text = '\n'.join(out)
    text = re.sub(r'\n{3,}', '\n\n', text).strip()
    return text

def shorten(text):
    if len(text) <= MAXLEN: return text, False
    paras = text.split('\n\n'); acc = []; n = 0
    for p in paras:
        if n + len(p) > MAXLEN and acc: break
        acc.append(p); n += len(p) + 2
    s = '\n\n'.join(acc)
    if s.count('```') % 2: s += '\n```'
    if len(s) > MAXLEN + 1500: s = s[:MAXLEN].rsplit(' ', 1)[0] + ' ...'
    if s.count('```') % 2: s += '\n```'
    return s, True

def assigned_time(day, key):
    h = int(hashlib.sha256(key.encode()).hexdigest(), 16)
    minute = 8 * 60 + h % (9 * 60)
    return dt.datetime(day.year, day.month, day.day, minute // 60, minute % 60, tzinfo=LA)

records = []
SRC = {
 'kubernetes-blog': dict(name='Kubernetes Blog', site='https://kubernetes.io', license='CC BY 4.0',
     license_url='https://creativecommons.org/licenses/by/4.0/', license_page='https://github.com/kubernetes/website/blob/main/LICENSE',
     repo='https://github.com/kubernetes/website', copyright='The Kubernetes Authors'),
 'go-blog': dict(name='The Go Blog', site='https://go.dev', license='CC BY 4.0',
     license_url='https://creativecommons.org/licenses/by/4.0/', license_page='https://go.dev/copyright',
     repo='https://github.com/golang/website', copyright='The Go Authors'),
 'rust-blog': dict(name='Rust Blog', site='https://blog.rust-lang.org', license='MIT OR Apache-2.0',
     license_url='https://github.com/rust-lang/blog.rust-lang.org/blob/main/LICENSE-MIT', license_page='https://github.com/rust-lang/blog.rust-lang.org/blob/main/README.md',
     repo='https://github.com/rust-lang/blog.rust-lang.org', copyright='The Rust Project Developers'),
}
EXCLUDE_TITLE = re.compile(r'memoriam|passed away|obituar', re.I)

# Kubernetes
kc = commit('k8s-repo')
for p in sorted(glob.glob('k8s-repo/content/en/blog/_posts/202[56]/**/*.md', recursive=True)):
    head, body = split_front(open(p, encoding='utf8').read())
    if re.search(r'^draft:\s*true', head, re.M): continue
    date = yaml_field(head, 'date')
    if not date: continue
    title = yaml_field(head, 'title'); author = yaml_field(head, 'author') or yaml_field(head, 'authors')
    slug = yaml_field(head, 'slug')
    d = date.replace(' ', 'T')
    if len(d) == 10:
        day = dt.date.fromisoformat(d); when = assigned_time(day, p); assigned = True
    else:
        when = dt.datetime.fromisoformat(d.replace('Z', '+00:00'));
        if when.tzinfo is None: when = when.replace(tzinfo=LA)
        assigned = False
    if not author:
        m = re.search(r'^\s*\*\*Authors?\*\*\s*:?\s*(.+)$', body, re.M) or re.search(r'^\s*\*\*Authors?:\*\*\s*(.+)$', body, re.M)
        if m:
            author = re.sub(r'\[([^\]]+)\]\([^)]*\)', r'\1', m.group(1)).strip()
            body = body[:m.start()] + body[m.end():]
    rel = p[len('k8s-repo/'):]
    y, mo, da = when.astimezone(LA).strftime('%Y %m %d').split()
    url = 'https://kubernetes.io/blog/%s/%s/%s/%s/' % (y, mo, da, slug) if slug else None
    records.append(dict(source_id='kubernetes-blog', path=rel, commit=kc, title=title, authors=author, date=when, assigned=assigned, url=url, tags=['kubernetes'], body=body, base='https://kubernetes.io'))

# Go
gc = commit('go-repo')
for p in sorted(glob.glob('go-repo/_content/blog/*.md')):
    head, body = split_front(open(p, encoding='utf8').read())
    date = yaml_field(head, 'date')
    if not date or date[:4] not in ('2025', '2026'): continue
    title = yaml_field(head, 'title')
    by = re.search(r'^by:\s*\n((?:\s*-\s*.+\n)+)', head + '\n', re.M)
    authors = ', '.join(x.strip()[2:].strip() for x in by.group(1).strip().split('\n')) if by else None
    tags = re.search(r'^tags:\s*\n((?:\s*-\s*.+\n)+)', head + '\n', re.M)
    tags = ['go'] + [x.strip()[2:].strip().lower() for x in tags.group(1).strip().split('\n')] if tags else ['go']
    name = p.split('/')[-1][:-3]
    when = assigned_time(dt.date.fromisoformat(date[:10]), p)
    records.append(dict(source_id='go-blog', path=p[len('go-repo/'):], commit=gc, title=title, authors=authors, date=when, assigned=True, url='https://go.dev/blog/' + name, tags=tags, body=body, base='https://go.dev'))

# Rust
rc = commit('rust-repo')
for p in sorted(glob.glob('rust-repo/content/**/*.md', recursive=True)):
    head, body = split_front(open(p, encoding='utf8').read())
    path = toml_field(head, 'path')
    if not path: continue
    path = path.strip('"')
    m = re.match(r'(?:inside-rust/)?(\d{4})/(\d{2})/(\d{2})/', path)
    if not m or m.group(1) not in ('2025', '2026'): continue
    title = json.loads(toml_field(head, 'title')) if toml_field(head, 'title', ).startswith('"') else toml_field(head, 'title')
    authors = toml_field(head, 'authors')
    authors = ', '.join(json.loads(authors)) if authors and authors.startswith('[') else authors
    team = re.search(r'^team\s*=\s*"([^"]+)"', head, re.M)
    if team: authors = (authors + ' on behalf of ' + team.group(1)) if authors else team.group(1)
    when = assigned_time(dt.date(int(m.group(1)), int(m.group(2)), int(m.group(3))), p)
    tags = ['rust'] + (['inside-rust'] if path.startswith('inside-rust') else [])
    records.append(dict(source_id='rust-blog', path=p[len('rust-repo/'):], commit=rc, title=title, authors=authors, date=when, assigned=True, url='https://blog.rust-lang.org/' + path.rstrip('/') + '/', tags=tags, body=body, base='https://blog.rust-lang.org'))

out = []
for r in sorted(records, key=lambda r: (r['date'], r['url'] or '')):
    if r['date'] > CUTOFF or not r['title'] or EXCLUDE_TITLE.search(r['title']): continue
    s = SRC[r['source_id']]
    text = clean(r['body'], r['base'])
    if len(text) < 200: continue
    text, short = shorten(text)
    changes = ['Markdown converted to Postyard text', 'images, embedded HTML and site shortcodes removed', 'links written out as URLs']
    if short: changes.append('shortened to the opening sections')
    by = r['authors'] or (s['name'] + ' (the source gives no byline)')
    title = r['title'][:200]
    attribution = ('Originally published on %s by %s: %s. %s, licensed under %s (%s). Changes: %s.'
                   % (s['name'], by, r['url'], 'Copyright ' + s['copyright'], s['license'], s['license_url'], '; '.join(changes)))
    body = 'By ' + by + '\n\n' + text + ('\n\n[Excerpt. Read the full post at ' + r['url'] + ']' if short else '') + '\n\n' + attribution
    out.append(dict(
        source_id=r['source_id'], publication=s['name'], title=title, authors=by,
        published_at=r['date'].astimezone(LA).isoformat(), time_of_day='assigned' if r['assigned'] else 'source',
        source_url=r['url'], source_repository=s['repo'], source_commit=r['commit'], source_path=r['path'],
        license=s['license'], license_url=s['license_url'], license_page=s['license_page'],
        retrieved_at=RETRIEVED, changes=changes, tags=sorted(set(t[:40] for t in r['tags']))[:20], body=body,
        sha256_source=hashlib.sha256(r['body'].encode()).hexdigest()))
json.dump(out, open('real-posts.json', 'w'), indent=1, ensure_ascii=False)
import collections
print(len(out), collections.Counter(o['source_id'] for o in out))
print('max body', max(len(o['body']) for o in out), 'total MB', sum(len(o['body']) for o in out)/1e6)
print('missing url', sum(1 for o in out if not o['source_url']))
c = collections.Counter(o['published_at'][:7] for o in out); print(sorted(c.items()))
