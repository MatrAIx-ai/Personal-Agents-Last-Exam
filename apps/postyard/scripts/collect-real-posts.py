# Offline inputs are the pinned k8s-repo, go-repo and rust-repo checkouts.
# From their parent directory run python3 /path/to/apps/postyard/scripts/collect-real-posts.py,
# then copy real-posts.json to apps/postyard/data/real/posts.json and rebuild the partition seeds.
# Pictures inside each excerpt are stored under apps/postyard/gui/web/public/figures/ and credited in
# gui/web/public/CREDITS.json (see article_figures.py). Copies already stored there are reused.
# To clean the existing archive in place, run with --renormalize apps/postyard/data/real/posts.json.
import argparse
import glob, re, json, hashlib, html, subprocess, datetime as dt
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo
import article_figures as figures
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

FENCE = re.compile(r'^([ \t]*(?:>[ \t]*)*)(`{3,}|~{3,})')
ITEM = re.compile(r'^(\s*)(?:[-+*]|\d+[.)])[ \t]+')
CODE_SPAN = re.compile(r'(?<![\\`])(`+)(?!`)((?:(?!\n[ \t]*\n).)*?)(?<!`)\1(?!`)', re.S)
# Preserve code spans while normalizing math delimiters and escaped prose punctuation.
ARCHIVED_INLINE = re.compile(CODE_SPAN.pattern + r'|\\{1,2}\((?P<math>[^\n]*?)\\{1,2}\)' + r"|\\(?P<escape>[#\[\]`'.-])", re.S)
ASSET_LABELS = re.compile(r'\s*\[(?:png|svg|jpe?g|gif|webp|pdf)\](?:\s*\[[^\[\]\n]+\])*\s*', re.I)
REFERENCE = re.compile(r'^ {0,3}\[([^\]^\n][^\]\n]*)\]:[ \t]*(?:\n[ \t]*)?\S+[^\n]*$', re.M)
LABEL = r'\[((?:[^\[\]]|\[[^\[\]]*\])*)\]'
# Parentheses in destinations occur in both API names and Wikipedia URLs.
DEST = r'(<[^>]+>|(?:[^()]|\((?:[^()]|\([^()]*\))*\))*)'
LINK = re.compile(r'(!?)' + LABEL + r'\(' + DEST + r'\)')
BLOCK_LINE = re.compile(r'^\s*(?:#{1,6}(?:\s|$)|\||(?:-{3,}|={3,}|\*{3,}|_{3,})\s*$)')


def literal_blocks(body):
    """Yield prose and verbatim code separately, before running any substitutions."""
    lines = body.split('\n')
    start = i = 0
    list_levels = []
    while i < len(lines):
        line = lines[i]
        indent = len(line.expandtabs(4)) - len(line.expandtabs(4).lstrip())
        item = ITEM.match(line)
        if line.strip() and (item or i == 0 or not lines[i - 1].strip()):
            while list_levels and indent < list_levels[-1]:
                list_levels.pop()
        list_indent = list_levels[-1] if list_levels else 0
        fence = FENCE.match(line)
        if fence:
            prefix, marker = fence.groups()
            close = re.compile(r'^[ \t]*(?:>[ \t]*){' + str(prefix.count('>')) + '}'
                               + marker[0] + '{' + str(len(marker)) + r',}[ \t]*$')
            end = i + 1
            while end < len(lines) and not close.fullmatch(lines[end]):
                end += 1
            end = min(end + 1, len(lines))
        elif (line.strip() and indent >= list_indent + 4 and
              (i == 0 or not lines[i - 1].strip()) and not (item and list_indent) and
              not re.fullmatch(r'\{\{raw\s+`', line.strip())):
            end = i + 1
            while end < len(lines):
                if lines[end].strip() and not lines[end].expandtabs(4).startswith(' ' * (list_indent + 4)):
                    break
                end += 1
            while end > i + 1 and not lines[end - 1].strip():
                end -= 1
        else:
            if item:
                list_levels.append(item.end())
            i += 1
            continue
        if start < i:
            yield False, '\n'.join(lines[start:i])
        yield True, '\n'.join(lines[i:end])
        start = i = end
    if start < len(lines):
        yield False, '\n'.join(lines[start:])


# These source headings and a noscript fallback retained their HTML indentation.
GOAL_HEADINGS = {
    'Bring the Async Rust experience closer to parity with sync Rust',
    'Resolve the biggest blockers to Linux building on stable Rust',
    'Organize Rust All-Hands 2025',
}
JS_NOTICE = 'For the best experience, view this blog post in a browser with JavaScript enabled.'


def math_text(expression):
    expression = re.sub(r'ceil\\left\\lceil\s*(.*?)\s*\\right\\rceil', r'ceil(\1)', expression)
    expression = expression.replace(r'\times', '×').replace(r'\left\lceil', '⌈').replace(r'\right\rceil', '⌉')
    return re.sub(r'\\frac\{(\w+)\}\{(\w+)\}', r'\1/\2', expression)


def finish_body(body):
    """Clean archived prose without running the source-to-excerpt conversion again."""
    out = []
    removed = False
    for code, chunk in literal_blocks(body):
        lines = chunk.split('\n')
        if code and lines[0] == '```math' and lines[-1] == '```':
            out.append(math_text('\n'.join(lines[1:-1])))
            continue
        if chunk == '    ' + JS_NOTICE:
            removed = True
            continue
        if len(lines) == 1 and chunk.startswith('    ') and chunk.strip() in GOAL_HEADINGS:
            out.append('### ' + chunk.strip())
            continue
        # Indented chart captions survive HTML removal looking like code. Only
        # discard a whole such block when every nonblank line is an asset label.
        if code and not all(not line.strip() or ASSET_LABELS.fullmatch(line) for line in lines):
            out.append(chunk)
            removed = False
            continue
        chunk = chunk.replace('`external-provisioner` `\n', '`external-provisioner`\n')
        chunk = ARCHIVED_INLINE.sub(lambda m: math_text(m['math']) if m['math'] is not None else m['escape'] or m[0], chunk)
        for line in chunk.split('\n'):
            if line.startswith('    ') and line.strip() in GOAL_HEADINGS:
                line = '### ' + line.strip()
            if ASSET_LABELS.fullmatch(line):
                removed = True
            elif not (removed and not line and (not out or not out[-1])):
                out.append(line)
                removed = False
    if removed and out and not out[-1]:
        out.pop()
    return '\n'.join(out)


def paragraphs(text):
    """Fold only prose, keeping quote depth, item indentation and block boundaries."""
    out = []
    pending = ''
    quote = ''
    lines = text.split('\n')
    table = False
    for i, line in enumerate(lines):
        # A table may omit its outside pipes; the separator identifies its header.
        table = '|' in line and (table or i + 1 < len(lines) and
                                 re.fullmatch(r'[ \t|:-]+', lines[i + 1]) and '|' in lines[i + 1])
        prefix = re.match(r'^(?:[ \t]*> ?)+', line)
        current = prefix[0] if prefix else ''
        content = line[len(current):].rstrip().removesuffix('\\')
        if ASSET_LABELS.fullmatch(content):
            content = ''
        separate = table or BLOCK_LINE.match(content) or content.endswith('|') or figures.MARK_LINE.match(content)
        if not content.strip() or separate or ITEM.match(content) or quote != current:
            if pending:
                out.append(pending)
            pending = ''
        quote = current
        if not content.strip() or separate:
            out.append((quote + content).rstrip())
        elif pending:
            pending += ' ' + content.strip()
        else:
            pending = quote + content
    if pending:
        out.append(pending)
    return out


def published_link(base, destination, rust_paths):
    target = urlsplit(destination)
    if target.path.startswith('@/'):
        path = rust_paths.get(target.path[2:])
        if not path:
            return None
        destination = target._replace(path='/' + path.strip('/') + '/').geturl()
    return urljoin(base, destination)


def clean(body, base, references, rust_paths):
    literals = []
    def protect(value):
        literals.append(value)
        return '\x00%d\x00' % (len(literals) - 1)

    def restore(text):
        return re.sub(r'\x00(\d+)\x00', lambda m: literals[int(m[1])], text)

    blocks = []
    references = references.copy()
    for code, chunk in literal_blocks(body):
        if code:
            blocks.append((True, chunk))
            continue
        chunk = re.sub(r'^\s*\{\{raw[ \t]+`[ \t]*$|^[ \t]*`[ \t]*\}\}[ \t]*$', '', chunk, flags=re.M)
        def preformatted(m):
            sample = html.unescape(re.sub(r'</?code\b[^>]*>', '', m[1])).strip('\n')
            return '\n\n' + protect('\n'.join('    ' + line if line else '' for line in sample.split('\n'))) + '\n\n'
        chunk = re.sub(r'<pre(?:\s[^>]*)?>(.*?)(?:</pre>|$)', preformatted, chunk, flags=re.S)
        chunk = CODE_SPAN.sub(lambda m: protect(m[0].replace('\n', ' ')), chunk)
        chunk = re.sub(r'<!--.*?-->|<(style|script)\b[^>]*>.*?</\1>', '', chunk, flags=re.S | re.I)
        chunk = re.sub(r'\{\{<.*?>\}\}|\{\{%.*?%\}\}|\{\{(?:image|video|code|play)\b.*?\}\}', '', chunk, flags=re.S)
        chunk = re.sub(r'<sup>\s*[\d^]+\s*</sup>', '', chunk, flags=re.I)
        chunk = re.sub(r'(\]\(\s*)<([^<>\n]+)>', lambda m: m[1] + protect(m[2]), chunk)
        chunk = re.sub(r'<(https?://[^>\s]+)>', lambda m: protect(m[1]), chunk)
        chunk = re.sub(r'<li\b[^>]*>', '- ', chunk)
        chunk = re.sub(r'</p>|<br\s*/?>', '\n\n', chunk, flags=re.I)
        chunk = re.sub(r'</?[A-Za-z][\w-]*(?:\s+[^<>]*?)?\s*/?>', '', chunk)
        chunk = html.unescape(chunk)
        def reference(m):
            references.add(restore(m[1]).casefold())
            # A destination on its own line survived the archived conversion.
            if '\n' in m[0]:
                return m[1] + ' (' + m[0].split('\n', 1)[1].strip() + ')'
            return ''
        chunk = REFERENCE.sub(reference, chunk)
        # The archived importer skipped definition lines with inline text, but
        # retained their continuation lines. Keep those words as wrapped prose.
        chunk = re.sub(r'^ {0,3}\[\^[^\]\n]+\]:[ \t]*\S[^\n]*(?:\n[ \t]+([^\n]+))?',
                       lambda m: m[1].lstrip() if m[1] else '', chunk, flags=re.M)
        chunk = re.sub(r' ?\[\^[^\]\n]+\]', '', chunk)
        blocks.append((False, chunk))

    def link(m):
        image, label, destination = m.groups()
        if image:
            return ''
        # Discard the optional Markdown title. Whitespace surrounding a wrapped
        # destination disappears when the source paragraph is folded.
        url = re.split(r'''\s+(?=["'(])''', restore(destination).strip(), maxsplit=1)[0].strip('<>')
        if not url or url.startswith('#'):
            return label
        resolved = published_link(base, url.replace(' ', ''), rust_paths)
        return label + ' (' + protect(resolved) + ')' if resolved else label

    out = []
    for code, chunk in blocks:
        if code:
            out.append(protect(chunk))
            continue
        for line in paragraphs(chunk):
            line = LINK.sub(link, line)
            line = re.sub(r'!?' + LABEL + r'\[[^\]]*\]', lambda m: '' if m[0].startswith('!') else m[1], line)
            line = re.sub(LABEL, lambda m: m[1] if restore(m[1]).casefold() in references else m[0], line)
            # Protect bare URLs too: their paths may contain emphasis delimiters.
            line = re.sub(r'https?://[^\s\x00<>*]+(?<!_)', lambda m: protect(m[0]), line)
            for marker in ('***', '___', '**', '__', '*', '_'):
                delim = re.escape(marker)
                # An underscore before a semicolon or closing bracket is a Rust
                # wildcard. Only a word boundary may open or close emphasis.
                opening = r'(?![\s;\]])' if marker[0] == '_' else r'(?!\s)'
                line = re.sub(r'(?<![^\W_])(?<!\\)' + delim + opening + r'(.+?)(?<!\s)' + delim + r'(?![^\W_])',
                              r'\1', line)
            line = re.sub(r'(?<=\w)\*\*$', '', line)
            out.append(line.replace('\\_', '_').replace('\\!', '!').rstrip())
    return restore(re.sub(r'\n{3,}', '\n\n', '\n'.join(out)).strip('\n'))


def archive_line(line, base, in_fence):
    """Project a source line into the original archive's character budget."""
    if re.match(r'^\s*(```|~~~)', line):
        return line.strip(), not in_fence
    if in_fence:
        return line, in_fence
    line = re.sub(r'\{\{[<%].*?[%>]\}\}', '', line)
    line = re.sub(r'!\[[^\]]*\]\([^)]*\)', '', line)
    line = html.unescape(re.sub(r'<[^>]+>', '', line))

    def link(m):
        label, url = m[1], m[2].split(' ')[0]
        if url.startswith('/'):
            url = base + url
        return label + ' (' + url + ')' if url.startswith('http') else label

    line = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, line)
    line = re.sub(r'\[([^\]]+)\]\[[^\]]*\]', r'\1', line)
    if re.match(r'^\s*\[[^\]]+\]:\s*\S+', line):
        return None, in_fence
    spans = re.split(r'(`+[^`]*`+)', line.replace('\\!', '!'))
    for i in range(0, len(spans), 2):
        spans[i] = re.sub(r'\*\*(.+?)\*\*', r'\1', spans[i])
    return ''.join(spans).rstrip(), in_fence


def select_body(body, site):
    """Measure the archived rendering, then cut the corresponding raw source."""
    # Multiline comments disappeared before the archive split lines. Retain
    # the original offsets so literal code still comes from the source.
    ends = [m.start() for m in re.finditer(r'<!--.*?-->|(\n)', body, re.S) if m[1]]
    ends.append(len(body))
    lines = re.sub(r'<!--.*?-->', '', body, flags=re.S).split('\n')
    measured = []
    content_ends = []
    in_fence = False
    for line, end in zip(lines, ends, strict=True):
        rendered, in_fence = archive_line(line, site, in_fence)
        if rendered is not None:
            measured.append(rendered)
            if rendered.strip():
                content_ends.append(end)

    text = re.sub(r'\n{3,}', '\n\n', '\n'.join(measured)).strip()
    if len(text) <= MAXLEN:
        return body, False, len(text)

    paragraphs = text.split('\n\n')
    length = len(paragraphs[0])
    for paragraph in paragraphs[1:]:
        if length + 2 + len(paragraph) > MAXLEN:
            break
        length += 2 + len(paragraph)
    selected = text[:length]
    count = sum(bool(line.strip()) for line in selected.split('\n'))
    raw = body[:content_ends[count - 1]]
    # The archive allowed an oversized first paragraph, with a word-boundary
    # fallback for exceptionally long ones.
    suffix = '\n```' if selected.count('```') % 2 else ''
    if length + len(suffix) > MAXLEN + 1500:
        raw = selected[:MAXLEN].rsplit(' ', 1)[0] + ' ...'
        suffix = '\n```' if raw.count('```') % 2 else ''
    return raw + suffix, True, len(text)


def assigned_time(day, key):
    h = int(hashlib.sha256(key.encode()).hexdigest(), 16)
    minute = 8 * 60 + h % (9 * 60)
    return dt.datetime(day.year, day.month, day.day, minute // 60, minute % 60, tzinfo=LA)

parser = argparse.ArgumentParser(description='Collect articles from pinned local source checkouts.')
parser.add_argument('archive', type=Path, nargs='?', default=Path('real-posts.json'))
parser.add_argument('--renormalize', action='store_true', help='clean only the bodies in an existing archive in place')
parser.add_argument('--figure-cache', type=Path, default=Path('figure-cache'), help='where downloaded original pictures are kept')
args = parser.parse_args()
if args.renormalize:
    posts = json.loads(args.archive.read_text(encoding='utf8'))
    changed = 0
    for post in posts:
        body = finish_body(post['body'])
        changed += body != post['body']
        post['body'] = body
    if changed:
        args.archive.write_text(json.dumps(posts, indent=1, ensure_ascii=False), encoding='utf8')
    print(f'Cleaned {changed} of {len(posts)} archived bodies.')
    raise SystemExit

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
            author = m.group(1).strip()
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
rust_paths = {}
rc = commit('rust-repo')
for p in sorted(glob.glob('rust-repo/content/**/*.md', recursive=True)):
    head, body = split_front(open(p, encoding='utf8').read())
    path = toml_field(head, 'path')
    if not path: continue
    path = path.strip('"')
    rust_paths[p.removeprefix('rust-repo/content/')] = path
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
store = figures.Store(args.figure_cache)
illustrated = []
for r in sorted(records, key=lambda r: (r['date'], r['url'] or '')):
    if r['date'] > CUTOFF or not r['title'] or EXCLUDE_TITLE.search(r['title']): continue
    s = SRC[r['source_id']]
    selected, short, archive_length = select_body(r['body'], r['base'])
    if archive_length < 200: continue
    # Shortcut reference labels can be defined beyond the excerpt boundary.
    references = {m[1].casefold() for m in REFERENCE.finditer(r['body'])}
    by = clean(r['authors'], r['url'], set(), rust_paths) if r['authors'] else (s['name'] + ' (the source gives no byline)')
    every = figures.find(r['body'], literal_blocks, figures.definitions_of(r['body']))
    if short and r['body'].startswith(selected):
        selected = r['body'][:figures.extend(r['body'], len(selected), every)]
        shown = [x for x in every if x[1] <= len(selected)]
    elif short:
        shown = [x for x in every if x[1] <= len(selected) - len('\n```') and selected.startswith(r['body'][:x[1]])]
    else:
        shown = every
    marked, videos = figures.mark(selected, shown)
    text = clean(marked, r['url'], references, rust_paths)
    byline = re.sub(r'\s*\(https?://[^)]*\)', '', by).strip(' ,')
    credit = (byline + ', ' if r['authors'] else '') + s['copyright']
    kept = [store.add(r, s, credit, f, n + 1) for n, (_, _, f) in enumerate(shown)]
    changes = ['Markdown converted to Postyard text']
    if every:
        changes.append('pictures in the shown text kept as resized local copies' if any(k['placement'] == 'body' for k in kept)
                       else 'picture shown as the article header' if kept else 'pictures outside the excerpt left out')
        if any(f['kind'] == 'mermaid' for _, _, f in shown): changes.append('Mermaid diagram rendered as an image')
    if videos: changes.append('embedded videos written out as links')
    changes += ['embedded HTML and site shortcodes removed', 'links written out as URLs']
    if short: changes.append('shortened to the opening sections')
    title = r['title'][:200]
    attribution = ('Originally published on %s by %s: %s. %s, licensed under %s (%s). Changes: %s.'
                   % (s['name'], by, r['url'], 'Copyright ' + s['copyright'], s['license'], s['license_url'], '; '.join(changes)))
    body = 'By ' + by + '\n\n' + text + ('\n\n[Excerpt. Read the full post at ' + r['url'] + ']' if short else '') + '\n\n' + attribution
    out.append(dict(
        source_id=r['source_id'], publication=s['name'], title=title, authors=by,
        published_at=r['date'].astimezone(LA).isoformat(), time_of_day='assigned' if r['assigned'] else 'source',
        source_url=r['url'], source_repository=s['repo'], source_commit=r['commit'], source_path=r['path'],
        license=s['license'], license_url=s['license_url'], license_page=s['license_page'],
        retrieved_at=RETRIEVED, changes=changes, tags=sorted(set(t[:40] for t in r['tags']))[:20], body=None,
        sha256_source=hashlib.sha256(r['body'].encode()).hexdigest()))
    body, places = figures.unmark(finish_body(body))
    assert [i for i, _ in places] == list(range(len(kept))), r['path']
    for i, line in places:
        if kept[i]['placement'] == 'body': kept[i]['line'] = line
    out[-1]['body'] = body
    if every:
        out[-1]['source_figures'] = len(every)
        out[-1]['figures'] = kept
        illustrated.append((r['url'], body, kept))
store.save(illustrated)
with args.archive.open('w', encoding='utf8') as output:
    json.dump(out, output, indent=1, ensure_ascii=False)
import collections
print(len(out), collections.Counter(o['source_id'] for o in out))
print('max body', max(len(o['body']) for o in out), 'total MB', sum(len(o['body']) for o in out)/1e6)
print('missing url', sum(1 for o in out if not o['source_url']))
c = collections.Counter(o['published_at'][:7] for o in out); print(sorted(c.items()))
