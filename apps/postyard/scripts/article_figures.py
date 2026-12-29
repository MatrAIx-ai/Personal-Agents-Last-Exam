"""Find the pictures in an article's Markdown and keep local, credited copies of them.

Used by collect-real-posts.py. Originals are read from the pinned checkout (or fetched from
the recorded commit when a sparse checkout lacks them) and cached outside the App.
"""
import hashlib, html, io, json, os, posixpath, re, subprocess, tempfile, urllib.request
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit

APP = Path(__file__).resolve().parent.parent
PUBLIC = APP / 'gui/web/public'
FOLDER = 'figures'
RETRIEVED = '2026-12-29'
MAX_WIDTH = 1280
MAX_HEIGHT = 2400
CHECKOUTS = {'kubernetes-blog': 'k8s-repo', 'go-blog': 'go-repo', 'rust-blog': 'rust-repo'}
PREFIX = {'kubernetes-blog': 'k8s', 'go-blog': 'go', 'rust-blog': 'rust'}
# go.dev serves /gopls/ from the gopls documentation in golang/tools.
MOUNTS = {('go-blog', '/gopls/'): ('https://github.com/golang/tools', '66a63a6d836f16b937a6f68912d4005e5f360dd4', 'gopls/doc/')}
# Hosts outside the source repository from which an embedded picture may be copied.
EXTERNAL_HOSTS = {'github.com': '/user-attachments/assets/', 'static.crates.io': '/og-images/'}
# Pictures the App already shows as the article's header picture (see gui/web/pictures.js).
HEADERS = {
    'https://go.dev/blog/17years/go17.png': 'covers/go-17years.jpg',
    'https://kubernetes.io/blog/2025/04/23/kubernetes-v1-33-release/k8s-1.33.svg': 'covers/k8s-1-33.jpg',
    'https://kubernetes.io/blog/2025/12/17/kubernetes-v1-35-release/k8s-v1.35.png': 'covers/k8s-1-35.jpg',
    'https://kubernetes.io/blog/2026/04/22/kubernetes-v1-36-release/k8s-v1.36.svg': 'covers/k8s-1-36.jpg',
    'https://kubernetes.io/blog/2026/08/26/kubernetes-v1-37-release/k8s-v1.37.svg': 'covers/k8s-1-37.jpg',
}
# Descriptions written for pictures whose source gives neither alt text nor a caption.
DESCRIBED = {
    'https://go.dev/gopls/assets/inline-before.png': 'Before inlining: the function six calls sum, with the Inline call to sum action offered',
    'https://go.dev/gopls/assets/inline-after.png': 'After inlining: the loop from sum now sits inside the function six',
    'https://go.dev/blog/type-construction-and-cycle-detection/01.svg':
        'Type checker state: T is under construction (yellow), its underlying field points to nil, and []U is not evaluated yet (black)',
    'https://go.dev/blog/type-construction-and-cycle-detection/02.svg':
        'Type checker state: T and the slice []U are both under construction (yellow), and both point to nil',
    'https://go.dev/blog/http-connection-reuse/http-cost.svg':
        'Sequence diagram with 50 ms one-way latency: TCP handshake, TLS handshake, then the HTTP request and response between client and server',
}

MARK = '\x01%d\x01'
MARK_LINE = re.compile(r'^\x01(\d+)\x01$')
ATTR = re.compile(r'''([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)''')
IMG = r'<img\b(?:[^>"\']|"[^"]*"|\'[^\']*\')*>'
LABEL = r'\[((?:[^\[\]]|\[[^\[\]]*\])*)\]'
DEST = r'\(\s*(<[^>]+>|(?:[^()\s]|\([^()\s]*\))+)(?:\s+["\']([^"\']*)["\'])?\s*\)'
MD_IMAGE = r'(?<![#\\])!' + LABEL + DEST
FIGURE = re.compile('|'.join([
    r'(?P<chart><!-- Chart (?P<chart_id>\S+) start -->.*?<!-- Chart (?P=chart_id) end -->)',
    r'(?P<hugo>\{\{<\s*figure\b(?P<hugo_attrs>.*?)>?\}\})',
    r'(?P<go>\{\{\s*image\s+"(?P<go_src>[^"]+)"\s*\}\})',
    r'(?P<fig><figure\b[^>]*>\s*(?P<fig_img>' + IMG + r')\s*(?:<figcaption\b[^>]*>(?P<fig_cap>.*?)</figcaption>)?\s*</figure>)',
    r'(?P<center><center\b[^>]*>\s*(?P<center_img>' + IMG + r')\s*<p>\s*<em>(?P<center_cap>.*?)</em>\s*</p>\s*</center>)',
    r'(?P<img>' + IMG + ')',
    r'(?P<linked>\[' + MD_IMAGE + r'\]\([^)\s]*\))',
    r'(?P<md>' + MD_IMAGE + ')',
    r'(?P<ref>(?<![#\\])!' + LABEL + r'\[([^\[\]]*)\])',
]), re.S | re.I)
HUGO_DIAGRAM = re.compile(r'\{\{<\s*mermaid\b[^>]*>\}\}(.*?)\{\{<\s*/mermaid\s*>\}\}', re.S)
FENCED_DIAGRAM = re.compile(r'^[ \t]*(`{3,}|~{3,})\s*(mermaid|plantuml|graphviz|dot)\s*\n(.*?)\n[ \t]*\1[ \t]*$', re.S)
VIDEO = re.compile(r'\{\{<\s*youtube\s+(?P<k8s>[^>]*?)\s*>\}\}|\{\{\s*video\s+"(?P<go>[^"]+)"\s*\}\}|<iframe\b(?P<frame>[^>]*)>\s*</iframe>', re.S)


def attrs(text):
    return {m[1].lower(): html.unescape(next(v for v in m.groups()[1:] if v is not None)) for m in ATTR.finditer(text)}


def plain(text):
    text = re.sub(r'\[([^\]]*)\]\([^)]*\)', r'\1', text or '')
    text = html.unescape(re.sub(r'</?[A-Za-z][^<>]*>', '', text))
    text = re.sub(r'(\*\*|__)(.+?)\1', r'\2', text).replace('`', '')
    return ' '.join(text.split())


def css_px(style, name):
    m = re.search(r'(?<![\w-])' + name + r'\s*:\s*([\d.]+)(px|em|rem)', style or '')
    return round(float(m[1]) * (1 if m[2] == 'px' else 16)) if m else None


def from_img(tag):
    a = attrs(tag)
    style = a.get('style', '')
    width = css_px(style, 'width') or css_px(style, 'max-width') or (int(a['width']) if a.get('width', '').isdigit() else None)
    background = re.search(r'background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,8})', style)
    return dict(kind='image', src=a.get('src', ''), alt=plain(a.get('alt')), caption='',
                display=width, background=background and background[1])


def diagram(language, source):
    return dict(kind=language.lower(), source='\n'.join(line.rstrip() for line in source.strip().split('\n')),
                alt='', caption='', display=None, background=None)


def parse(m, definitions):
    g = m.group
    if g('chart'):
        tags = re.findall(IMG, g('chart'), re.S)
        if len(tags) != 1:
            raise ValueError('Expected one picture in chart ' + g('chart_id'))
        f = from_img(tags[0])
        words = g('chart_id').replace('-', ' ').replace('_', ' ')
        words = re.sub(r'\brust\b', 'Rust', words)
        f.update(alt='Survey chart: ' + words, alt_source='derived from the chart identifier')
        return f
    if g('hugo'):
        a = attrs(g('hugo_attrs'))
        title, caption = plain(a.get('title')), plain(a.get('caption'))
        if a.get('attr'):
            caption = (caption + ' ' + plain(a['attr'])).strip()
        shown = title + ('' if title.endswith(('.', ':', '!', '?')) else '.') + ' ' + caption if title and caption else title or caption
        display = {'release-logo': 420, 'diagram-medium': 560}.get(a.get('class'))
        return dict(kind='image', src=a.get('src', ''), alt=plain(a.get('alt')), caption=shown, display=display, background=None)
    if g('go'):
        return dict(kind='image', src=g('go_src'), alt='', caption='', display=None, background=None)
    if g('fig') or g('center'):
        f = from_img(g('fig_img') or g('center_img'))
        f['caption'] = plain(g('fig_cap') or g('center_cap'))
        return f
    if g('img'):
        return from_img(g('img'))
    if g('ref'):
        label, key = re.fullmatch(r'!' + LABEL + r'\[([^\[\]]*)\]', g('ref'), re.S).groups()
        src = definitions.get((key or label).casefold())
        return dict(kind='image', src=src, alt=plain(label), caption='', display=None, background=None) if src else None
    label, src, _ = re.search(MD_IMAGE, g('linked') or g('md'), re.S).groups()
    return dict(kind='image', src=src.strip('<>'), alt=plain(label), caption='', display=None, background=None)


def definitions_of(body):
    return {m[1].casefold(): m[2].strip('<>') for m in re.finditer(r'^ {0,3}\[([^\]^\n][^\]\n]*)\]:[ \t]*(?:\n[ \t]*)?(\S+)', body, re.M)}


def mask(text):
    """Blank out comments (except chart markers), scripts and code spans, keeping offsets."""
    blank = lambda m: re.sub(r'[^\n]', ' ', m[0])
    text = re.sub(r'<!--(?! Chart ).*?-->|<(style|script|pre)\b[^>]*>.*?</\1>', blank, text, flags=re.S | re.I)
    return re.sub(r'(?<![\\`])(`+)(?!`)(?:(?!\n[ \t]*\n).)*?(?<!`)\1(?!`)',
                  lambda m: blank(m) if re.search(r'!\[|<img|\{\{', m[0]) else m[0], text, flags=re.S)


def find(body, blocks, definitions):
    """Return (start, end, figure) for every picture in body, in source order."""
    # Indented diagram source can look like a code block, so these are found in the whole body.
    found = [(m.start(), m.end(), diagram('mermaid', m[1])) for m in HUGO_DIAGRAM.finditer(body)]
    for a, e, _ in found:
        body = body[:a] + re.sub(r'[^\n]', ' ', body[a:e]) + body[e:]
    offset = 0
    for code, chunk in blocks(body):
        if code:
            m = FENCED_DIAGRAM.match(chunk)
            if m:
                found.append((offset, offset + len(chunk), diagram(m[2], m[3])))
        else:
            for m in FIGURE.finditer(mask(chunk)):
                original = FIGURE.fullmatch(chunk, m.start(), m.end())
                f = parse(original, definitions) if original else None
                if f and (f['kind'] != 'image' or f['src']):
                    found.append((offset + m.start(), offset + m.end(), f))
        offset += len(chunk) + 1
    return sorted(found, key=lambda x: x[0])


def extend(body, end, found):
    """Move an excerpt's end past pictures that directly follow its last paragraph."""
    for a, e, f in found:
        if a < end < e:
            end = e
        elif a >= end and f['kind'] == 'image' and not re.sub(r'<!--.*?-->|</?(?:center|div|p|aside|noscript)\b[^>]*>', '', body[end:a], flags=re.S).strip():
            end = e
    return end


def video_link(m):
    """Write an embedded YouTube video out as a link, as other links are."""
    title = ''
    if m['k8s'] is not None:
        a = attrs(m['k8s'])
        vid, title = a.get('id') or m['k8s'].strip(), plain(a.get('title'))
    else:
        src = m['go'] or attrs(m['frame']).get('src', '')
        hit = re.match(r'https://www\.youtube(?:-nocookie)?\.com/embed/([\w-]+)', src)
        vid = hit and hit[1]
    if not vid or not re.fullmatch(r'[\w-]{6,}', vid):
        return m[0]
    return '\n\n' + ('Video: ' + title if title else 'Video') + ' (https://www.youtube.com/watch?v=' + vid + ')\n\n'


def mark(text, found):
    """Replace each picture with a marker line and each embedded video with a link."""
    out, videos, last = [], 0, 0

    def prose(part):
        def swap(m):
            nonlocal videos
            link = video_link(m)
            videos += link != m[0]
            return link
        return VIDEO.sub(swap, part)
    for i, (a, e, _) in enumerate(found):
        out += [prose(text[last:a]), '\n\n' + MARK % i + '\n\n']
        last = e
    out.append(prose(text[last:]))
    return ''.join(out), videos


def unmark(body):
    """Drop marker lines. Return the body and the line before which each picture belongs."""
    lines, places = [], []
    for line in body.split('\n'):
        m = MARK_LINE.match(line.strip())
        if m:
            places.append((int(m[1]), len(lines)))
        elif line.strip() or not (places and places[-1][1] == len(lines)):
            lines.append(line)
    result = '\n'.join(lines)
    assert '\x01' not in result, 'A picture marker was not kept on its own line'
    return result, places


def fingerprint(text):
    """FNV-1a over UTF-16 code units, matching gui/web/pictures.js."""
    h, data = 0x811c9dc5, text.encode('utf-16-le')
    for i in range(0, len(data), 2):
        h = ((h ^ (data[i] | data[i + 1] << 8)) * 0x01000193) & 0xffffffff
    return '%08x' % h


def sha(data):
    return hashlib.sha256(data).hexdigest()


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def locate(record, repo, src):
    """Resolve a picture address to where its original bytes live."""
    sid = record['source_id']
    public = urljoin(record['url'], src)
    parts = urlsplit(src)
    if parts.scheme in ('http', 'https'):
        allowed = EXTERNAL_HOSTS.get(parts.netloc)
        if not allowed or not parts.path.startswith(allowed):
            raise ValueError('%s: no licence decision for external picture %s' % (record['path'], src))
        return dict(original_url=src, fetch=src, external=True)
    path = unquote(parts.path)
    if path.startswith('/'):
        for (owner, prefix), (other, commit, root) in MOUNTS.items():
            if owner == sid and path.startswith(prefix):
                return dict(original_url=public, repository=other, commit=commit, path=root + path[len(prefix):])
        inside = {'kubernetes-blog': 'static', 'go-blog': '_content', 'rust-blog': 'static'}[sid] + path
    else:
        inside = posixpath.normpath(posixpath.join(posixpath.dirname(record['path']), path))
    return dict(original_url=public, repository=repo, commit=record['commit'], path=inside, checkout=CHECKOUTS[sid])


def raw_url(where):
    return where.get('fetch') or 'https://raw.githubusercontent.com/%s/%s/%s' % (
        where['repository'].removeprefix('https://github.com/'), where['commit'], quote(where['path']))


def describe_diagram(source):
    lines = [line.strip() for line in source.split('\n') if line.strip()]
    kind = {'sequenceDiagram': 'Sequence diagram', 'graph': 'Flow diagram', 'flowchart': 'Flow diagram'}.get(lines[0].split()[0], 'Diagram')
    steps = []
    for line in lines[1:]:
        if line.startswith(('participant ', 'actor ')):
            continue
        steps.append(line.split(':', 1)[1].strip() if ':' in line else line.replace('-->', '→'))
    return kind + ': ' + '; '.join(steps)


class Store:
    def __init__(self, cache):
        self.cache = Path(cache)
        self.manifest = PUBLIC / 'CREDITS.json'
        self.entries = json.loads(self.manifest.read_text(encoding='utf8'))
        self.previous = {e['file']: e for e in self.entries if e.get('kind') in ('figure', 'diagram')}
        self.kept = [e for e in self.entries if e['file'] not in self.previous]
        self.new, self.by_content, self.jobs, self.displays = {}, {}, [], {}
        self.tmp = tempfile.mkdtemp(prefix='postyard-figures-')

    def original(self, where):
        if where.get('checkout'):
            local = Path(where['checkout']) / where['path']
            if local.is_file():
                return local.read_bytes()
        url = raw_url(where)
        cached = self.cache / sha(url.encode())
        if not cached.is_file():
            self.cache.mkdir(parents=True, exist_ok=True)
            request = urllib.request.Request(url, headers={'User-Agent': 'postyard-collector'})
            with urllib.request.urlopen(request, timeout=60) as response:
                cached.write_bytes(response.read())
        return cached.read_bytes()

    def add(self, record, source, credit, f, number):
        """Register one picture. Returns the archive entry; files are finished in save()."""
        article = slug(record['url'].rstrip('/').rsplit('/', 1)[1])[:48].strip('-')
        entry = {'alt': f['alt'], 'title': '', 'author': credit, 'license': source['license'],
                 'license_url': source['license_url'], 'source_url': record['url'], 'original_url': record['url'],
                 'date': record['date'].date().isoformat(), 'kind': 'figure',
                 'source_repository': source['repo'], 'source_commit': record['commit'], 'source_path': record['path'],
                 'retrieved_at': RETRIEVED}
        if f['kind'] == 'image':
            where = locate(record, source['repo'], f['src'])
            if where['original_url'] in HEADERS:
                return {'file': 'gui/web/public/' + HEADERS[where['original_url']], 'placement': 'header'}
            base = posixpath.basename(urlsplit(f['src']).path)
            stem = slug(posixpath.splitext(base)[0])[:40].strip('-')
            entry['original_url'] = where['original_url']
            entry['download_url'] = raw_url(where)
            if where.get('external'):
                entry['origin'] = 'Embedded in the pinned source from an address outside the repository'
            else:
                entry.update(file_repository=where['repository'], file_commit=where['commit'], file_path=where['path'])
            if not entry['alt']:
                if f['caption']:
                    entry['alt'], f['alt_source'] = f['caption'], 'caption'
                elif where['original_url'] in DESCRIBED:
                    entry['alt'], f['alt_source'] = DESCRIBED[where['original_url']], 'written for Postyard; the source has none'
                else:
                    raise ValueError('No alt text for ' + where['original_url'])
            entry['title'] = '%s (%s)' % (base, plain(record['title']))
            identity = entry['download_url']
        else:
            if f['kind'] != 'mermaid':
                raise ValueError('No renderer for %s diagrams in %s' % (f['kind'], record['path']))
            stem, where = 'diagram-%d' % number, None
            entry.update(kind='diagram', alt=describe_diagram(f['source']), title='Diagram %d (%s)' % (number, plain(record['title'])),
                         rendered_from='mermaid', diagram_source=f['source'])
            f['alt_source'] = 'derived from the diagram source'
            identity = record['url'] + '#' + stem
        entry['alt_source'] = f.get('alt_source', 'source')

        name = 'gui/web/public/%s/%s-%s-%s.webp' % (FOLDER, PREFIX[record['source_id']], article, stem)
        item = {'file': name, 'placement': 'body'}
        if f['caption']:
            item['caption'] = f['caption']
        if identity in self.by_content:
            item['file'] = self.by_content[identity]
            return item
        if name in self.new:
            raise ValueError('Two pictures map to ' + name)
        self.by_content[identity] = name
        entry = {'file': name, **entry}
        self.new[name] = entry
        old = self.previous.get(name)
        if old and (APP / name).is_file() and old.get('download_url') == entry.get('download_url') \
                and old.get('diagram_source') == entry.get('diagram_source') and sha((APP / name).read_bytes()) == old.get('sha256'):
            for key in ('retrieved_at', 'original_sha256', 'width', 'height', 'display_width', 'sha256', 'changes'):
                entry[key] = old[key]
            return item
        job = {'entry': entry, 'output': os.path.join(self.tmp, '%d.png' % len(self.jobs))}
        display = f['display']
        if where is None:
            entry['original_sha256'] = sha(f['source'].encode())
            job.update(kind='mermaid', source=f['source'])
        else:
            data = self.original(where)
            entry['original_sha256'] = sha(data)
            job['input'] = os.path.join(self.tmp, '%d.src' % len(self.jobs))
            Path(job['input']).write_bytes(data)
            job['kind'] = 'svg' if b'<svg' in data[:4096] else 'raster'
            if f['background']:
                job['background'] = f['background']
        self.displays[name] = display
        self.jobs.append(job)
        return item

    def convert(self):
        if not self.jobs:
            return
        from PIL import Image, ImageOps
        drawn = [j for j in self.jobs if j['kind'] != 'raster']
        if drawn:
            request = [{k: v for k, v in j.items() if k != 'entry'} for j in drawn]
            done = subprocess.run(['node', str(APP / 'scripts/render-figures.cjs')], input=json.dumps(request),
                                  capture_output=True, text=True)
            if done.returncode:
                raise RuntimeError(done.stderr)
            for j, size in zip(drawn, json.loads(done.stdout)):
                j['size'] = size
        (PUBLIC / FOLDER).mkdir(exist_ok=True)
        for j in self.jobs:
            entry = j['entry']
            image = Image.open(j['input'] if j['kind'] == 'raster' else j['output'])
            fmt = image.format
            if getattr(image, 'n_frames', 1) > 1:
                raise ValueError('Animated picture needs a decision: ' + entry['original_url'])
            image = ImageOps.exif_transpose(image).convert('RGBA')
            flat = Image.new('RGB', image.size, 'white')
            flat.paste(image, mask=image.getchannel('A'))
            before = flat.size
            display = self.displays[entry['file']] or (j['size']['width'] if 'size' in j else before[0])
            limit = min(MAX_WIDTH, display * 2) if self.displays[entry['file']] else MAX_WIDTH
            flat.thumbnail((limit, MAX_HEIGHT), Image.LANCZOS)
            out = io.BytesIO()
            flat.save(out, 'WEBP', quality=78 if fmt == 'JPEG' else 86, method=6)
            data = out.getvalue()
            (APP / entry['file']).write_bytes(data)
            if j['kind'] == 'mermaid':
                change = 'Rendered from the Mermaid source in the original article to a %d x %d WebP image.' % flat.size
            elif j['kind'] == 'svg':
                change = 'SVG original rasterized on a plain background to a %d x %d WebP image.' % flat.size
            elif flat.size != before:
                change = '%s original resized from %d x %d to %d x %d and saved as WebP.' % ((fmt,) + before + flat.size)
            else:
                change = '%s original saved as WebP at its original size.' % fmt
            entry.update(width=flat.size[0], height=flat.size[1], display_width=display, sha256=sha(data), changes=change)

    def save(self, articles):
        self.convert()
        for name in self.previous:
            if name not in self.new and (APP / name).is_file():
                (APP / name).unlink()
        entries = self.kept + list(self.new.values())
        self.manifest.write_text(json.dumps(entries, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
        self.write_credits(len(entries))
        self.write_index(articles)

    def write_credits(self, total):
        path = PUBLIC / 'CREDITS.md'
        head = path.read_text(encoding='utf8').split('\n## Pictures inside imported articles')[0].rstrip() + '\n'
        head = re.sub(r'shows \d+ licensed pictures', 'shows %d licensed pictures' % total, head)
        head = re.sub(r'and \d+ pictures inside imported articles', 'and %d pictures inside imported articles' % len(self.new), head)
        cell = lambda v: v.replace('|', '/').replace('[', '(').replace(']', ')')
        rows = ['', '## Pictures inside imported articles', '',
                'Each file in `figures/` is a picture from the body of an imported article, shown where the original places it. '
                'The credit is the article\'s byline and publisher, and the licence is the one the publisher gives for the article. '
                'Files were taken from the recorded commit of the source repository; the Go screenshots under `/gopls/` come from '
                '`golang/tools`, which go.dev serves there. A few pictures that the pinned source embeds from GitHub attachments or '
                'crates.io were downloaded from that address. Diagrams written as Mermaid source were rendered to images. '
                'Pictures were flattened onto a plain background, scaled down when larger than needed (at most %d pixels wide), and saved as WebP. '
                '`CREDITS.json` records the commit, path, checksums and change for every file.' % MAX_WIDTH, '',
                '| File | Credit | Licence | Original article | Change |', '|---|---|---|---|---|']
        for e in self.new.values():
            rows.append('| `%s` | %s | [%s](%s) | [%s](%s) | %s |' % (e['file'].removeprefix('gui/web/public/'), cell(e['author']),
                        e['license'], e['license_url'], cell(e['title']), e['source_url'], e['changes']))
        path.write_text(head + '\n'.join(rows) + '\n', encoding='utf8')

    def write_index(self, articles):
        index = {}
        for url, body, figures in articles:
            shown = []
            for f in figures:
                if f['placement'] != 'body':
                    continue
                e = self.new[f['file']]
                row = {'line': f['line'], 'src': '/' + f['file'].removeprefix('gui/web/public/'), 'alt': e['alt'],
                       'width': e['width'], 'height': e['height'],
                       'display': e['display_width']}
                if f.get('caption'):
                    row['caption'] = f['caption']
                shown.append(row)
            if shown:
                index[url] = {'body': fingerprint(body), 'figures': shown}
        text = ',\n'.join('  %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in index.items())
        (APP / 'gui/web/figures.js').write_text(
            '// Written by scripts/collect-real-posts.py. Pictures inside imported articles, by source URL.\n'
            '// line is the body line before which the picture stands; body fingerprints that body.\n'
            'export const articleFigures = {\n' + text + '\n};\n', encoding='utf8')
