"""Render the checker's drawn examples from locally saved public HTML and the seed."""
import argparse
import base64
import gzip
import html
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

APP=Path(__file__).resolve().parents[1]


def render(private, reports):
    seed=json.loads((APP/'fixtures/year-end.json').read_text(encoding='utf8'))
    by_id={r['id']:r for rows in seed['catalogue'].values() for r in rows}
    sources=json.loads((APP/'evidence/public-sources.json').read_text(encoding='utf8'))
    examples=APP/'evidence/data/examples'
    examples.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        raw=browser.new_page(viewport={'width':700,'height':500},java_script_enabled=False)
        # Render the exact archived body. External resources are deliberately offline.
        raw.route('**/*',lambda route:route.abort())
        board=browser.new_page(viewport={'width':1210,'height':610})
        done=set()
        for report in reports:
            samples=json.loads(Path(report).read_text(encoding='utf8'))['samples']
            for kind,ids in samples.items():
                for rid in ids:
                    if rid in done:continue
                    done.add(rid)
                    row=by_id[rid]
                    month=rid[:7]
                    prefix='international-rates' if kind=='rates' else kind
                    capture=private/(prefix+'-'+month.replace('-','')+'.html.gz')
                    original=gzip.decompress(capture.read_bytes()).decode('utf8')
                    raw.set_content(original,wait_until='domcontentloaded')
                    name=row.get('name') or row['source']['name']
                    matches=raw.get_by_text(name,exact=True).all()
                    visible=next((e for e in matches if e.is_visible()),None)
                    if visible is None and kind=='phones':
                        visible=raw.locator('fi-device-card[label="'+name+'"]').first
                    assert visible and visible.count(),rid
                    # A country can occur in both an index and the body. Capture the
                    # actual text rectangle after layout, even on long archive pages.
                    raw.evaluate("document.fonts.ready")
                    if kind == 'rates':
                        bounds=visible.evaluate('''element => {
                            const range = document.createRange();
                            range.selectNodeContents(element);
                            const box = range.getBoundingClientRect();
                            return {x: box.x + scrollX, y: box.y + scrollY,
                                    width: box.width, height: box.height};
                        }''')
                        left=max(0, int(bounds['x'])-100)
                        top=max(0, int(bounds['y'])-200)
                        assert bounds['width'] > 0 and bounds['height'] > 0, rid
                        assert bounds['x']+bounds['width'] <= left+700, rid
                        assert bounds['y']+bounds['height'] <= top+500, rid
                        shot=raw.screenshot(clip={'x':left,'y':top,'width':700,'height':500},
                                            full_page=True,animations='disabled')
                    else:
                        visible.evaluate("e=>e.scrollIntoView({block:'center'})")
                        shot=raw.screenshot(animations='disabled')
                    source=sources[month][kind]
                    excerpt=''
                    if kind=='phones':
                        tag=visible.evaluate("e=>e.closest('fi-device-card')?.outerHTML.split('>')[0]||e.outerHTML")
                        excerpt='<small>Saved card markup</small><pre>'+html.escape(tag[:700])+'</pre>'
                    board.set_content('<style>body{font:18px Arial;color:#162a3e;margin:24px}main{display:grid;grid-template-columns:700px 1fr;gap:24px}img{max-width:100%;border:1px solid #ddd}pre,footer{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}h2{font-size:21px}footer{margin-top:12px}</style><main><div><h2>Archived Google Fi page · '+month+'</h2><img src="data:image/png;base64,'+base64.b64encode(shot).decode()+'"></div><div><h2>Stored record</h2><pre>'+html.escape(json.dumps(row,indent=2,ensure_ascii=False))+'</pre>'+excerpt+'</div></main><footer>'+html.escape(source['download'])+'<br>Raw HTML SHA-256 '+source['sha256']+'</footer>')
                    board.screenshot(path=examples/(rid+'.png'),full_page=True)
        browser.close()


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('private',type=Path)
    p.add_argument('reports',nargs='+')
    args=p.parse_args()
    render(args.private,args.reports)
