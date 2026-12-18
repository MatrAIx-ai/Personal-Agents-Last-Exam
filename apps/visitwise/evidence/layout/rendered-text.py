#!/usr/bin/env python3
"""Write the text Visitwise's pages render, one block per line, for wording-audit.py's third argument.

    python3 rendered-text.py ACCESS_URL OUT.txt PATH [PATH ...]

ACCESS_URL is the access link the PALE Web Host prints (http://127.0.0.1:PORT/#access=...); each PATH is a page of
the App (/, /search?specialty=pediatrics, /doctor/<id>, ...). Needs Playwright for Python. Menus, the filter popups
and the plan picker are opened so their text is included.
"""
import asyncio
import sys
from playwright.async_api import async_playwright

BLOCKS = r"""() => {
  const out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,label,option,dt,dd,span,th,td,.menu-item,.chip,.tab')) {
    const t = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t && !seen.has(t)) { seen.add(t); out.push(t); }
    for (const a of ['aria-label', 'title', 'placeholder', 'data-later']) {
      const v = el.getAttribute(a);
      if (v && !seen.has(v)) { seen.add(v); out.push(v); }
    }
  }
  return out;
}"""

async def main(access, out, paths):
    base = access.split('/#')[0]
    lines = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await (await browser.new_context(viewport={'width': 1920, 'height': 1080})).new_page()
        await page.goto(access)
        await page.wait_for_selector('body[data-ready="true"]')
        for path in paths:
            await page.goto(base + path)
            await page.wait_for_selector('body[data-ready="true"]')
            await page.wait_for_timeout(400)
            # Open every menu list so its items are laid out, then read the blocks.
            await page.evaluate("() => document.querySelectorAll('.menu-list[hidden]').forEach(m => m.hidden = false)")
            lines += await page.evaluate(BLOCKS)
            if await page.locator('text=Choose your plan').count():
                await page.locator('text=Choose your plan').first.click()
                await page.wait_for_selector('dialog.modal[open]')
                lines += await page.evaluate(BLOCKS)
                await page.keyboard.press('Escape')
        await browser.close()
    with open(out, 'w', encoding='utf-8') as fh:
        fh.write('\n'.join(dict.fromkeys(lines)) + '\n')

if __name__ == '__main__':
    if len(sys.argv) < 4:
        sys.stderr.write(__doc__)
        sys.exit(2)
    asyncio.run(main(sys.argv[1], sys.argv[2], sys.argv[3:]))
