"""Draws the menu and bell icons of the web pages (gui/img/icons/*.png, 48 x 48, transparent background).

Each icon is a stroke drawing on a 24 x 24 grid, drawn by a headless Chromium at twice the size. The pages show PNG
files because contribution/gui.json declares SVG disabled. No network. Run from the package with Python Playwright:
    python3 scripts/gui-icons.py
"""
import os
from playwright.sync_api import sync_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gui', 'img', 'icons')
ICONS = {
    'timeline': ['M4 5h2M4 12h2M4 19h2M9 5h11M9 12h11M9 19h11'],
    'person': ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5'],
    'calendar': ['M4 6h16v15H4z', 'M4 10h16M8 3v5M16 3v5'],
    'team': ['M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', 'M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6',
             'M16 4.5a3.2 3.2 0 0 1 0 6.3M18 14.3c2 .7 3.5 2.6 3.5 5.7'],
    'swap': ['M4 8h13l-3.5-3.5M20 16H7l3.5 3.5'],
    'book': ['M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4z', 'M9 8h6M9 12h6'],
    'bell': ['M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
}

os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(device_scale_factor=2, viewport={'width': 200, 'height': 200})
    for name, paths in ICONS.items():
        svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" '
               'stroke="#17616a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
               + ''.join(f'<path d="{d}"/>' for d in paths) + '</svg>')
        page.set_content(f'<html><body style="margin:0;background:transparent"><div id="i" style="width:24px;height:24px">{svg}</div></body></html>')
        page.locator('#i').screenshot(path=os.path.join(OUT, name + '.png'), omit_background=True)
        print(name)
    browser.close()
