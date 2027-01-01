#!/usr/bin/env python3
"""Write the text Visitwise's pages render, one block per line, for wording-audit.py's third argument.

    python3 rendered-text.py ACCESS_URL OUT.txt PATHS.txt [WHERE.tsv]

ACCESS_URL is the access link the PALE Web Host prints (http://127.0.0.1:PORT/#access=...). PATHS.txt names one page
of the App a line (/, /search?specialty=pediatricians, /doctor/<id>, ...), written by audit-pages.cjs. Needs Playwright
for Python. On every page the menus, the folded sections, the phone menu and the filters are opened, and the plan
picker once, so that their text is included, with the aria-label, title, placeholder and alt texts. The line "!hold"
holds an open time on a clinician's page by clicks and reads the booking page; "!out" logs out, so the lines after it
are read as somebody who is not logged in. OUT.txt has each distinct line once; WHERE.tsv names the first page each
line was seen on. The lines before "!out" are read in four tabs.
"""
import asyncio
import sys
from playwright.async_api import async_playwright

BLOCKS = r"""() => {
  document.querySelectorAll('[hidden]').forEach(m => { m.hidden = false; });
  document.querySelectorAll('details').forEach(d => { d.open = true; });
  const out = new Set();
  // The text of an element with a space between its parts, which the page separates by style only.
  const textOf = el => { const parts = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) if (!n.parentElement.closest('script, style, svg')) parts.push(n.nodeValue); return parts.join(' ').replace(/\s+/g, ' ').trim(); };
  for (const el of document.querySelectorAll('h1,h2,h3,h4,h5,p,li,a,button,label,option,dt,dd,span,th,td,legend,summary,small,b,figcaption,div,input,textarea,select,img,title')) {
    // A div only where it holds text of its own: otherwise its parts are read, each as one line.
    const own = el.tagName !== 'DIV' || [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    const t = own ? textOf(el) : '';
    if (t && t.length < 3000) out.add(t);
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v && v.trim()) out.add(v.replace(/\s+/g, ' ').trim()); }
  }
  return [...out];
}"""
READY = 'body[data-ready="true"]'


async def read(page, base, path, lines, where):
    await page.goto(base + path)
    await page.wait_for_selector(READY, timeout=60000)
    await page.wait_for_timeout(150)
    for t in await page.evaluate(BLOCKS):
        lines.setdefault(t, where)


async def hold(page, base, lines):
    await page.goto(base + '/doctor/prv-z12637')
    await page.wait_for_selector(READY, timeout=60000)
    for _ in range(3):
        times = page.locator('button').filter(has_text=__import__('re').compile(r'^\s*\d{1,2}:\d\d [AP]M'))
        if await times.count():
            break
        days = page.locator('button.day-cell:not([disabled]), button[class*="day"]:not([disabled])')
        for i in range(await days.count()):
            await days.nth(i).click()
            await page.wait_for_timeout(700)
            if await times.count():
                break
    await times.first.click()
    await page.wait_for_url('**/book/**', timeout=60000)
    await page.wait_for_selector(READY, timeout=60000)
    for t in await page.evaluate(BLOCKS):
        lines.setdefault(t, '/book/<hold>')
    print('held a time:', page.url.split('/book/')[1])


async def main(access, out, paths, where_file):
    base, lines = access.split('/#')[0], {}
    paths = [x.strip() for x in open(paths, encoding='utf-8') if x.strip()]
    cut = paths.index('!out') if '!out' in paths else len(paths)
    first, after = paths[:cut], paths[cut + 1:]
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        ctx = await browser.new_context(viewport={'width': 1920, 'height': 1080})
        page = await ctx.new_page()
        await page.goto(access)
        await page.wait_for_selector(READY, timeout=60000)
        queue, failed = [p for p in first if p != '!hold'], []

        async def worker():
            tab = await ctx.new_page()
            while queue:
                p = queue.pop(0)
                try:
                    await read(tab, base, p, lines, p)
                except Exception as e:
                    failed.append(p + ': ' + str(e).split('\n')[0])
            await tab.close()
        await asyncio.gather(*[worker() for _ in range(4)])
        if '!hold' in first:
            await hold(page, base, lines)
        await page.goto(base + '/')
        await page.wait_for_selector(READY, timeout=60000)
        picker = page.locator('.sb-plan').first
        await picker.click()
        await page.wait_for_selector('dialog[open]', timeout=20000)
        for t in await page.evaluate(BLOCKS):
            lines.setdefault(t, '/ (plan picker)')
        await page.keyboard.press('Escape')
        if after:
            await page.goto(base + '/account/settings')
            await page.wait_for_selector(READY, timeout=60000)
            await page.evaluate("() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Sign out'); b.click(); }")
            await page.wait_for_timeout(1500)
            for p in after:
                try:
                    await read(page, base, p, lines, p + ' (logged out)')
                except Exception as e:
                    failed.append(p + ' (logged out): ' + str(e).split('\n')[0])
        await browser.close()
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(lines) + '\n')
    if where_file:
        with open(where_file, 'w', encoding='utf-8') as fh:
            fh.writelines(w + '\t' + t + '\n' for t, w in lines.items())
    print(len(first) + len(after) - len(failed), 'pages read,', len(failed), 'failed;', len(lines), 'distinct lines')
    for f in failed:
        print('failed:', f)
    return 1 if failed else 0

if __name__ == '__main__':
    if len(sys.argv) not in (4, 5):
        sys.stderr.write(__doc__)
        sys.exit(2)
    sys.exit(asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) == 5 else None)))
