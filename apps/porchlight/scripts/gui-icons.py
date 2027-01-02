"""Draws the icons of the web pages (gui/img/icons/*.png, transparent background): the side menu, the card titles, the top
bar, and the one picture shown for everyone who has no photo.

Each icon is a drawing of our own on a 24 x 24 grid, drawn by a headless Chromium at twice the size. The menu's
icons come in two colours: pale, and navy for the chosen item ("-on"); a card title has the pale one. The pages show PNG
files because contribution/gui.json declares SVG disabled. No network. Run from the package with Python Playwright:
    python3 scripts/gui-icons.py            # PORCHLIGHT_BROWSER_CHANNEL=chrome uses an installed Chrome
"""
import os
from playwright.sync_api import sync_playwright

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gui', 'img', 'icons')
PALE, NAVY, WHITE = '#b9bdd8', '#242f65', '#ffffff'
F = 'fill="currentColor"'
L = 'fill="none" stroke="currentColor" stroke-width="{}" stroke-linecap="round" stroke-linejoin="round"'
# The menu's icons and those of the card titles: solid shapes, drawn pale and navy.
SOLID = {
    'timeline': f'<path {F} d="M3 3.5h4v4H3zM3 10h4v4H3zM3 16.5h4v4H3z"/><path {L.format(2.4)} d="M11 5.5h9.5M11 12h9.5M11 18.5h9.5"/>',
    'person': f'<circle {F} cx="12" cy="7.5" r="4.5"/><path {F} d="M3.5 21c0-4.8 3.8-7.5 8.5-7.5s8.5 2.7 8.5 7.5z"/>',
    'calendar': f'<path {F} d="M3 6a1.5 1.5 0 0 1 1.5-1.5h15A1.5 1.5 0 0 1 21 6v2.5H3z"/><path {F} fill-rule="evenodd" d="M3 10h18v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19.5zM6.5 12.5v2h2.5v-2zM10.75 12.5v2h2.5v-2zM15 12.5v2h2.5v-2zM6.5 16.5v2h2.5v-2zM10.75 16.5v2h2.5v-2z"/><path {L.format(2)} d="M7.5 2.8v3M16.5 2.8v3"/>',
    'team': f'<circle {F} cx="8.5" cy="8" r="3.8"/><path {F} d="M1.5 20c0-4.1 3.1-6.5 7-6.5s7 2.4 7 6.5z"/><circle {F} cx="17" cy="8.8" r="2.9"/><path {F} d="M17.3 20h5.2c0-3.9-2.4-6.2-5.7-6.2-.6 0-1.1.1-1.6.2 1.4 1.5 2.1 3.5 2.1 6z"/>',
    'requests': f'<path {L.format(2.2)} d="M12 3.5v17M3.5 12h17"/>',
    'details': f'<path {F} fill-rule="evenodd" d="M5 2.5h10l4.5 4.5v13a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 20V4A1.5 1.5 0 0 1 5 2.5zM7 10v1.8h9V10zM7 13.5v1.8h9v-1.8zM7 17v1.8h5.5V17z"/>',
    'tasks': f'<path {L.format(2.2)} d="M3 5.5l1.7 1.7L8 4M3 12l1.7 1.7L8 10.5M3 18.5l1.7 1.7L8 17M12 6h9M12 12.5h9M12 19h9"/>',
    'log': f'<path {F} fill-rule="evenodd" d="M9 2h6v2h3.5A1.5 1.5 0 0 1 20 5.5v15a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20.5v-15A1.5 1.5 0 0 1 5.5 4H9zM12 17.8l3.9-3.9a2.1 2.1 0 0 0-3-3l-.9.9-.9-.9a2.1 2.1 0 0 0-3 3z"/>',
    'files': f'<path {L.format(2)} d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>',
    'access': f'<path {L.format(2.2)} d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5"/><rect {F} x="4.5" y="10.5" width="15" height="11" rx="1.5"/>',
    'notices': f'<path {F} d="M5 17.5l1.5-2V11a5.5 5.5 0 0 1 11 0v4.5l1.5 2zM9.7 19h4.6a2.3 2.3 0 0 1-4.6 0z"/><path {L.format(2)} d="M12 3.5v2"/>',
}
MENU = ('timeline', 'person', 'calendar', 'team', 'requests')
# The top bar's and the small ones beside a text, in one colour.
BAR = {
    'bell': SOLID['notices'],
    'chat': f'<path {F} fill-rule="evenodd" d="M5 3.5h14A2 2 0 0 1 21 5.5v9a2 2 0 0 1-2 2h-8l-5 4.5v-4.5H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM7 7.5v1.7h10V7.5zM7 11v1.7h7V11z"/>',
    'back': f'<path {L.format(2.4)} d="M20 12H4.5M11 5l-7 7 7 7"/>',
    'pin': f'<path {F} fill-rule="evenodd" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 4.5a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z"/>',
    'clock': f'<circle {L.format(2)} cx="12" cy="12" r="9"/><path {L.format(2)} d="M12 7v5.3l3.4 2"/>',
}
# Everyone without a photo: a head and shoulders on a blue disc.
FACE = ('<circle cx="12" cy="12" r="12" fill="#5b8fd0"/><circle cx="12" cy="9.3" r="4" fill="#fff"/>'
        '<path d="M4.6 19.6c.9-3.6 3.8-5.2 7.4-5.2s6.5 1.6 7.4 5.2a10.7 10.7 0 0 1-14.8 0z" fill="#fff"/>')

os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    channel = os.environ.get('PORCHLIGHT_BROWSER_CHANNEL')
    browser = p.chromium.launch(**({'channel': channel} if channel else {}))
    page = browser.new_page(device_scale_factor=2, viewport={'width': 200, 'height': 200})

    def draw(name, body, colour=NAVY, size=24):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 24 24" color="{colour}" style="display:block">{body}</svg>'
        page.set_content(f'<html><body style="margin:0;background:transparent"><div id="i" style="width:{size}px;height:{size}px">{svg}</div></body></html>')
        page.locator('#i').screenshot(path=os.path.join(OUT, name + '.png'), omit_background=True)
        print(name)

    for name, body in SOLID.items():
        draw(name, body, PALE)
        if name in MENU:
            draw(name + '-on', body)
    for name, body in BAR.items():
        draw(name, body, PALE if name in ('pin', 'clock') else NAVY)
    draw('someone', FACE, size=150)
    browser.close()
