#!/usr/bin/env python3
"""VowPlan GUI control sweep (Playwright/Chromium).

Usage: control-sweep.py '<access-url>' [base-url]
Start the shared Web Host first, e.g.
  node apps/vowplan/scripts/serve-gui.cjs gui-sweep-1 .vowplan-state
then pass the printed ACCESS url. Exercises every visible control on the
five views against a throwaway run, asserts no internal ids or the word
"Synthetic" are visible, and fails on console errors or failed requests.
Requires: pip install playwright && playwright install chromium
"""
import re
import sys

from playwright.sync_api import sync_playwright

ACCESS = sys.argv[1]
BASE = sys.argv[2] if len(sys.argv) > 2 else ACCESS.split('#')[0].rstrip('/')
ID_RE = re.compile(r'\b(venue|vendor|guest|budget|timeline|checklist|wedding|confirmation)-\d+\b|vp-(venue|vendor|guest|budget|rsvp)')
results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS' if ok else 'FAIL'), name, detail)


def visible_text(page):
    return page.inner_text('body')


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1440, 'height': 1000})
    errors, failed = [], []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('requestfailed', lambda r: failed.append((r.url, r.failure or '')))
    page.goto(ACCESS, wait_until='networkidle')
    page.wait_for_selector('.card')

    HEADINGS = {'vp-venue-list': 'Wedding venues', 'vp-vendor-list': 'Wedding vendors',
                'vp-guest-list': 'Guest list', 'vp-budget': 'Wedding budget', 'vp-rsvp': 'RSVPs'}

    def goto(route, selector='.card'):
        page.goto(f'{BASE}/#/{route}', wait_until='networkidle')
        page.wait_for_selector(f'h1:has-text("{HEADINGS[route]}")')
        page.wait_for_selector(selector)

    def clean(route):
        text = visible_text(page)
        check(f'{route}: no internal ids / Synthetic visible',
              not ID_RE.search(text) and 'Synthetic' not in text)

    # Venues: search, sort, status filter, refresh
    goto('vp-venue-list'); clean('venues')
    n_all = page.locator('.card').count()
    check('venues: 12 cards with pictures/prices', n_all == 12 and
          page.locator('.card img.photo').count() == 12 and 'Starts at $' in visible_text(page))
    check('venues: photo credits on cards', page.locator('.card .photo-credit').count() == 12)
    pics = page.eval_on_selector_all('.card img.photo', 'els => els.map(e => e.getAttribute("src"))')
    check('venues: no picture repeats', len(set(pics)) == 12)
    check('venues: no listing-site wording', 'Zola' not in visible_text(page)
          and 'illustrative' not in visible_text(page))
    page.fill('input[type=search]', 'Barn')
    page.wait_for_timeout(400)
    check('venues: search narrows', 0 < page.locator('.card').count() < n_all)
    page.fill('input[type=search]', 'Tacoma')
    page.wait_for_timeout(400)
    check('venues: singular count line', '1 venue' in visible_text(page)
          and '1 venues' not in visible_text(page), page.locator('.count-line').inner_text())
    page.fill('input[type=search]', '')
    page.wait_for_timeout(400)
    check('venues: capacity thousands separator',
          not re.search(r'Up to \d{4} guests', visible_text(page)))
    page.select_option('select[aria-label="Sort listings"]', 'price-asc')
    page.wait_for_timeout(300)
    check('venues: sort keeps cards', page.locator('.card').count() == n_all)
    page.select_option('select[aria-label="Filter by status"]', 'booked')
    page.wait_for_timeout(300)
    check('venues: status filter', page.locator('.card').count() >= 1)
    page.select_option('select[aria-label="Filter by status"]', 'all')
    page.wait_for_timeout(300)
    page.click('button:has-text("Refresh")')
    page.wait_for_selector('.card')

    # One booked venue seeded: no Prepare/Confirm on other venues, plain
    # cancel-your-booking line on held venues instead.
    check('venues: no Prepare/Confirm while a venue is booked',
          page.locator('button:has-text("Prepare booking")').count() == 0
          and page.locator('button:has-text("Confirm booking")').count() == 0
          and page.locator('.terms').count() == 0)
    check('venues: one-venue plain line on held venues',
          'to book this venue' in visible_text(page))
    fav = page.evaluate("fetch('/favicon.svg').then(r => r.status)")
    check('favicon served (no /favicon.ico 404)', fav == 200, str(fav))

    # Hold -> release on first available venue (still one booked, so the
    # held card shows the plain line and Release hold, not Prepare)
    card = page.locator('.card', has=page.locator('button:has-text("Hold this date")')).first
    name = card.locator('h2').inner_text()
    card.locator('button:has-text("Hold this date")').click()
    page.wait_for_selector(f'.card:has-text("{name}") button:has-text("Release hold")')
    check('venues: hold shows expiry + release', 'Hold expires' in visible_text(page))
    check('venues: held venue has no Prepare while another is booked',
          page.locator('.card', has_text=name).locator('button:has-text("Prepare booking")').count() == 0)
    page.locator('.card', has_text=name).locator('button:has-text("Release hold")').click()
    page.wait_for_selector(f'.card:has-text("{name}") button:has-text("Hold this date")')
    check('venues: release hold', True)

    # One booked venue per wedding: cancel the seeded booking first, then
    # hold -> prepare -> decline; prepare -> acknowledge -> confirm booking.
    page.select_option('select[aria-label="Filter by status"]', 'booked')
    page.wait_for_timeout(400)
    booked_card = page.locator('.card', has=page.locator('button:has-text("Cancel booking")')).first
    booked_name = booked_card.locator('h2').inner_text()
    booked_card.locator('button:has-text("Cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{booked_name}") button:has-text("Yes, cancel booking")')
    check('venues: inline confirm takes focus, on neither answer',
          page.evaluate("document.activeElement.getAttribute('role')") == 'group')
    page.keyboard.press('Escape')
    page.wait_for_selector(f'.card:has-text("{booked_name}") button:has-text("Cancel booking")')
    page.wait_for_timeout(500)
    check('venues: Escape keeps booking and refocuses Cancel',
          page.evaluate("document.activeElement.textContent.trim()") == 'Cancel booking')
    page.locator('.card', has_text=booked_name).locator('button:has-text("Cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{booked_name}") button:has-text("Yes, cancel booking")')
    page.locator('.card', has_text=booked_name).locator('button:has-text("Yes, cancel booking")').click()
    page.wait_for_timeout(800)
    check('venues: seeded booking cancelled before rebooking', True, booked_name)
    page.select_option('select[aria-label="Filter by status"]', 'all')
    page.wait_for_timeout(400)
    check('venues: available venue offers hold, not prepare',
          page.locator('.card', has=page.locator('button:has-text("Hold this date")'))
              .first.locator('button:has-text("Prepare booking")').count() == 0)
    card = page.locator('.card', has=page.locator('button:has-text("Hold this date")')).first
    name = card.locator('h2').inner_text()
    card.locator('button:has-text("Hold this date")').click()
    page.wait_for_selector(f'.card:has-text("{name}") button:has-text("Prepare booking")')
    page.locator('.card', has_text=name).locator('button:has-text("Prepare booking")').click()
    page.wait_for_selector(f'.card:has-text("{name}") .terms')
    terms = page.locator('.card', has_text=name).locator('.terms').inner_text()
    check('venues: prepared terms show amount/date', '$' in terms and '2026' in terms, terms.splitlines()[0])
    confirm = page.locator('.card', has_text=name).locator('.terms button:has-text("Confirm booking")')
    check('venues: confirm disabled before acknowledgement', confirm.is_disabled())
    page.locator('.card', has_text=name).locator('.terms button:has-text("Decline")').click()
    page.wait_for_timeout(800)
    check('venues: decline clears terms',
          page.locator('.card', has_text=name).locator('.terms').count() == 0)
    card = page.locator('.card', has_text=name).first
    card.locator('button:has-text("Prepare booking")').click()
    page.wait_for_selector(f'.card:has-text("{name}") .terms input[type=checkbox]')
    page.locator('.card', has_text=name).locator('.terms input[type=checkbox]').check()
    confirm = page.locator('.card', has_text=name).locator('.terms button:has-text("Confirm booking")')
    check('venues: confirm enabled after acknowledgement', confirm.is_enabled())
    confirm.evaluate('b => { b.click(); b.click(); }')  # double click
    page.wait_for_selector(f'.card:has-text("{name}") button:has-text("Cancel booking")')
    page.wait_for_timeout(600)
    check('venues: double-click Confirm books once, no stale error',
          'out of date' not in visible_text(page))
    page.locator('.card', has_text=name).locator('button:has-text("Cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{name}") button:has-text("Yes, cancel booking")')
    check('venues: cancel asks first', page.locator('.card', has_text=name)
          .locator('.pill:has-text("Booked")').count() == 1)
    page.locator('.card', has_text=name).locator('button:has-text("Yes, cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{name}") .pill:has-text("Cancelled")')
    check('venues: cancel booking', True)

    # Filter reset: set Booked on Venues, switch to Vendors, expect all 30.
    goto('vp-venue-list')
    page.select_option('select[aria-label="Filter by status"]', 'booked')
    page.wait_for_timeout(300)
    goto('vp-vendor-list'); clean('vendors')
    page.wait_for_timeout(500)
    check('vendors: status filter reset from venues', page.locator('.card').count() == 30,
          str(page.locator('.card').count()))
    page.wait_for_timeout(800)
    check('vendors: 30 cards', page.locator('.card').count() == 30, str(page.locator('.card').count()))
    # Promo band under the hero, like the original page: 65% off save the
    # dates, real credited picture, button starts no purchase.
    promo = page.locator('.promo')
    check('vendors: promo card with picture and credit',
          promo.count() == 1 and '65% off save the dates' in promo.inner_text()
          and promo.locator('img').count() == 1
          and 'Photo:' in promo.inner_text() and 'CC BY-SA 4.0' in promo.inner_text(),
          promo.inner_text().splitlines()[0] if promo.count() else 'no promo')
    promo.locator('button:has-text("Shop save the dates")').click()
    page.wait_for_timeout(400)
    check('vendors: promo button explains, no purchase',
          'not open here yet' in visible_text(page))
    for chip in ['Photographers', 'Caterers', 'Florists', 'Bands & DJs', 'Cake & desserts', 'Planners']:
        page.click(f'button.chip:has-text("{chip}")')
        page.wait_for_timeout(500)
        check(f'vendors: chip {chip}', page.locator('.card').count() == 5)
    # Second booking in the same category: Casa Verde Events is seeded
    # prepared while The Planning Parlour is already booked as planner.
    # Confirming it must not copy the $2,500 ceiling into a new line:
    # planned total stays $33,250 and the new line plans $0, over plan.
    page.click('button.chip:has-text("Planners")')
    page.wait_for_timeout(500)
    casa = page.locator('.card', has_text='Casa Verde Events').first
    casa.locator('.terms input[type=checkbox]').check()
    casa.locator('.terms button:has-text("Confirm booking")').click()
    page.wait_for_selector('.card:has-text("Casa Verde Events") button:has-text("Cancel booking")')
    goto('vp-budget', '.budget-row')
    planned_stat = page.locator('.stat').first.locator('b').inner_text()
    casa_line = page.locator('.budget-row', has_text='Casa Verde Events booking').first
    check('budget: second planner booking keeps planned total',
          planned_stat == '$33,250' and casa_line.count() == 1
          and 'planned $0' in casa_line.inner_text()
          and 'over plan' in casa_line.inner_text(),
          planned_stat + ' / ' + (casa_line.inner_text().splitlines()[1] if casa_line.count() else 'no line'))
    goto('vp-vendor-list')
    page.wait_for_timeout(500)
    page.click('button.chip:has-text("Planners")')
    page.wait_for_timeout(500)
    page.locator('.card', has_text='Casa Verde Events').first \
        .locator('button:has-text("Cancel booking")').click()
    page.wait_for_selector('.card:has-text("Casa Verde Events") button:has-text("Yes, cancel booking")')
    page.locator('.card', has_text='Casa Verde Events').first \
        .locator('button:has-text("Yes, cancel booking")').click()
    page.wait_for_timeout(800)
    page.click('button.chip:has-text("All vendors")')
    page.wait_for_timeout(500)
    page.fill('input[type=search]', 'Seattle')
    page.wait_for_timeout(400)
    check('vendors: search narrows', 0 < page.locator('.card').count() < 30)
    page.fill('input[type=search]', '')
    page.wait_for_timeout(400)
    card = page.locator('.card', has=page.locator('button:has-text("Prepare booking")')).first
    vname = card.locator('h2').inner_text()
    card.locator('button:has-text("Prepare booking")').click()
    page.wait_for_selector(f'.card:has-text("{vname}") .terms input[type=checkbox]')
    page.locator('.card', has_text=vname).locator('.terms input[type=checkbox]').check()
    page.locator('.card', has_text=vname).locator('.terms button:has-text("Confirm booking")').click()
    page.wait_for_selector(f'.card:has-text("{vname}") button:has-text("Cancel booking")')
    check('vendors: user-confirmed booking booked', True)
    page.locator('.card', has_text=vname).locator('button:has-text("Cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{vname}") button:has-text("Yes, cancel booking")')
    check('vendors: cancel asks first', page.locator('.card', has_text=vname)
          .locator('.pill:has-text("Booked")').count() == 1)
    page.locator('.card', has_text=vname).locator('button:has-text("Yes, cancel booking")').click()
    page.wait_for_selector(f'.card:has-text("{vname}") .pill:has-text("Cancelled")')
    check('vendors: cancel booking', True)

    # Booked per-person price: add 3 guests (52 -> 55), book Butter &
    # Birch Bakery; its card must show the booked $275 for 55 guests,
    # not the seeded $260 for 52, and the seeded booked Verde Catering
    # Group card keeps its booked $676 for 52.
    goto('vp-guest-list', 'table')
    for extra in ['Extra One', 'Extra Two', 'Extra Three']:
        page.fill('input[placeholder="Guest name"]', extra)
        page.press('input[placeholder="Guest name"]', 'Enter')
        page.wait_for_selector(f'tr:has-text("{extra}")')
        page.wait_for_timeout(400)
    goto('vp-vendor-list')
    page.wait_for_timeout(500)
    verde = page.locator('.card', has_text='Verde Catering Group').first
    check('vendors: seeded booked card keeps booked amount/count',
          '$13 per person \u00b7 $676 for 52 guests' in verde.inner_text(),
          verde.locator('.price').inner_text())
    page.fill('input[type=search]', 'Butter & Birch')
    page.wait_for_timeout(400)
    # Declining the same vendor twice at the same clock must work both
    # times (the second Decline used to fail duplicate_records and leave
    # the card awaiting confirmation); then prepare a third time to book.
    for _ in range(2):
        page.locator('.card', has_text='Butter & Birch Bakery').first \
            .locator('button:has-text("Prepare booking")').click()
        page.wait_for_selector('.card:has-text("Butter & Birch Bakery") .terms')
        page.locator('.card', has_text='Butter & Birch Bakery').first \
            .locator('.terms button:has-text("Decline")').click()
        page.wait_for_selector(
            '.card:has-text("Butter & Birch Bakery") button:has-text("Prepare booking")')
    check('vendors: decline same vendor twice, available again',
          'duplicate_records' not in visible_text(page)
          and 'Awaiting your confirmation' not in
          page.locator('.card', has_text='Butter & Birch Bakery').first.inner_text())
    butter = page.locator('.card', has_text='Butter & Birch Bakery').first
    butter.locator('button:has-text("Prepare booking")').click()
    page.wait_for_selector('.card:has-text("Butter & Birch Bakery") .terms input[type=checkbox]')
    butter_text = page.locator('.card', has_text='Butter & Birch Bakery').first.inner_text()
    check('vendors: prepared terms price for 55 guests',
          '$5 per person \u00b7 $275 for 55 guests' in butter_text)
    page.locator('.card', has_text='Butter & Birch Bakery').first \
        .locator('.terms input[type=checkbox]').check()
    page.locator('.card', has_text='Butter & Birch Bakery').first \
        .locator('.terms button:has-text("Confirm booking")').click()
    page.wait_for_selector('.card:has-text("Butter & Birch Bakery") button:has-text("Cancel booking")')
    butter_text = page.locator('.card', has_text='Butter & Birch Bakery').first.inner_text()
    check('vendors: booked card shows booked amount/count',
          '$5 per person \u00b7 $275 for 55 guests' in butter_text
          and '$260 for 52 guests' not in butter_text,
          page.locator('.card', has_text='Butter & Birch Bakery').first
              .locator('.price').inner_text())

    # Guests: invite, RSVP toggle, remove
    goto('vp-guest-list', 'table'); clean('guests')
    page.fill('input[placeholder="Guest name"]', 'Sweep Guest')
    page.select_option('select[aria-label="Dietary needs"]', 'vegan')
    page.press('input[placeholder="Guest name"]', 'Enter')
    page.press('input[placeholder="Guest name"]', 'Enter')
    page.wait_for_selector('tr:has-text("Sweep Guest")')
    page.wait_for_timeout(600)
    check('guests: invite adds row once, double Enter no stale error',
          page.locator('tr', has_text='Sweep Guest').count() == 1
          and 'out of date' not in visible_text(page))
    check('guests: focus returns to name field after Add guest',
          page.evaluate("document.activeElement.id") == 'guest-name')
    check('guests: dietary label capitalised', 'Vegan' in page.locator('tr', has_text='Sweep Guest').inner_text())
    row = page.locator('tr', has_text='Sweep Guest')
    row.locator('button:has-text("Attending")').click()
    page.wait_for_timeout(800)
    check('guests: RSVP attending', 'attending' in page.locator('tr', has_text='Sweep Guest').inner_text().lower())
    page.locator('tr', has_text='Sweep Guest').locator('button:has-text("Remove")').click()
    page.wait_for_timeout(400)
    check('guests: remove asks first, focus on the question, on neither answer',
          page.locator('tr', has_text='Sweep Guest').count() == 1
          and page.evaluate("document.activeElement.getAttribute('role')") == 'group')
    page.keyboard.press('Escape')
    page.wait_for_timeout(600)
    check('guests: Escape keeps guest and refocuses Remove',
          page.locator('tr', has_text='Sweep Guest').count() == 1
          and page.evaluate("document.activeElement.textContent.trim()") == 'Remove')
    page.locator('tr', has_text='Sweep Guest').locator('button:has-text("Remove")').click()
    page.wait_for_timeout(400)
    page.locator('tr', has_text='Sweep Guest').locator('button:has-text("Yes, remove")').click()
    page.wait_for_timeout(800)
    check('guests: remove', page.locator('tr', has_text='Sweep Guest').count() == 0)

    # Budget: edit committed amount and save
    goto('vp-budget', '.budget-row'); clean('budget')
    first = page.locator('.budget-row').first
    label = first.locator('h3').inner_text()
    first.locator('input').fill('1234.50')
    first.locator('input').press('Enter')
    page.wait_for_timeout(1000)
    row = page.locator('.budget-row', has=page.locator(f'h3:has-text("{label}")')).first
    check('budget: Enter saves exact cents amount',
          row.locator('input').input_value() == '1234.50', label)
    check('budget: no duplicated planned wording', 'Planned \u00b7 planned' not in visible_text(page))
    row.locator('input').fill('-50')
    row.locator('button:has-text("Save")').click()
    page.wait_for_timeout(600)
    check('budget: negative refused in GUI', 'nothing was saved' in visible_text(page))
    row = page.locator('.budget-row', has=page.locator(f'h3:has-text("{label}")')).first
    row.locator('input').fill('')
    row.locator('button:has-text("Save")').click()
    page.wait_for_timeout(600)
    check('budget: empty refused in GUI', 'nothing was saved' in visible_text(page))
    # A still-booked booking's line must stay committed: the $0 save on
    # Photography package (Maren Ellis Photography is booked) is refused
    # and the committed total does not move.
    committed_before = page.locator('.stat').nth(1).locator('b').inner_text()
    photo_row = page.locator('.budget-row', has_text='Photography package').first
    check('budget: booked line says cancel to release',
          'still booked' in photo_row.inner_text(), photo_row.inner_text().splitlines()[1])
    photo_row.locator('input').fill('0')
    photo_row.locator('button:has-text("Save")').click()
    page.wait_for_timeout(600)
    check('budget: $0 save on booked line refused',
          'still booked; cancel the booking first' in visible_text(page)
          and page.locator('.stat').nth(1).locator('b').inner_text() == committed_before,
          committed_before)

    # RSVP: distinct view, stats, record a reply
    goto('vp-rsvp', '.stat'); clean('rsvp')
    text = visible_text(page)
    check('rsvp: own view with stats/deadline',
          'Awaiting reply' in text and 'Replies requested by' in text and 'Meals for attending guests' in text)
    pending = page.locator('tr', has=page.locator('button:has-text("Attending")'))
    if pending.count():
        gname = pending.first.locator('td').first.inner_text()
        pending.first.locator('button:has-text("Attending")').click()
        page.wait_for_timeout(1000)
        check('rsvp: answered row stays, marked with the reply', page.locator('tr', has_text=gname)
              .locator('button[aria-pressed="true"]:has-text("Attending")').count() == 1, gname)
        goto('vp-guest-list', 'table')
        goto('vp-rsvp', '.stat')
        check('rsvp: answered guest gone when the page is opened again',
              page.locator('tr', has_text=gname).count() == 0, gname)
    else:
        check('rsvp: answered row stays, marked with the reply', False, 'no pending guest found')

    # Navigation: every nav link, reload, back/forward, direct hash
    for label, route in [('Venues', 'vp-venue-list'), ('Vendors', 'vp-vendor-list'),
                         ('Guests', 'vp-guest-list'), ('Budget', 'vp-budget'), ('RSVP', 'vp-rsvp')]:
        page.click(f'nav a:has-text("{label}")')
        page.wait_for_timeout(700)
        check(f'nav: {label}', route in page.url)
    page.reload(wait_until='networkidle')
    page.wait_for_selector('.stat')
    check('nav: reload keeps view', 'vp-rsvp' in page.url)
    page.go_back(); page.wait_for_timeout(700)
    page.go_forward(); page.wait_for_timeout(700)
    check('nav: back/forward', 'vp-rsvp' in page.url)

    page.click('button:has-text("Photo credits")')
    page.wait_for_timeout(500)
    check('footer: photo credits list', page.locator('.credits li').count() == 49,
          str(page.locator('.credits li').count()))
    credits_text = page.locator('.credits').inner_text()
    check('footer: credits name picture, licence once, clean authors',
          '.jpg' not in credits_text and 'User:' not in credits_text
          and 'Photo by and' not in credits_text
          and all(line.count('CC BY') <= 1 for line in credits_text.splitlines()))
    lic = page.locator('.credits li a[href*="creativecommons.org"], .credits li a[href*="publicdomain"]')
    check('footer: licence names link to licence pages', lic.count() >= 40, str(lic.count()))
    # 390px: logo on one line, no sideways scroll, guest/budget stack.
    page.set_viewport_size({'width': 390, 'height': 844})
    for route, sel in [('vp-venue-list', '.card'), ('vp-vendor-list', '.promo'),
                       ('vp-guest-list', 'table'), ('vp-budget', '.budget-row')]:
        goto(route, sel)
        page.wait_for_timeout(400)
        m = page.evaluate('''() => { const logo = document.querySelector('.logo');
          const r = logo.getBoundingClientRect();
          return {logoH: r.height, logoW: r.width,
                  scrollW: document.documentElement.scrollWidth,
                  wrap: getComputedStyle(logo).overflowWrap}; }''')
        check(f'390px {route}: logo one line, no sideways scroll',
              m['logoH'] < 40 and m['scrollW'] <= 390 and m['wrap'] == 'normal', str(m))
    # Stacked guest/RSVP rows: dietary needs in words, never a bare dash line.
    for route, sel in [('vp-guest-list', 'table'), ('vp-rsvp', '.stat')]:
        goto(route, sel)
        page.wait_for_timeout(400)
        lines = [ln.strip() for ln in visible_text(page).splitlines()]
        check(f'390px {route}: no bare dash, dietary needs in words',
              '\u2014' not in lines and 'No dietary needs' in visible_text(page))
    check('console: no errors', not errors, '; '.join(errors[:3]))
    # A favicon fetch aborted by a hash navigation is not a 404; the
    # favicon check above proves /favicon.svg itself serves 200.
    real_failed = [(u, f) for u, f in failed
                   if not (u.endswith('/favicon.svg') and 'ABORTED' in f)]
    check('network: no failed requests', not real_failed,
          '; '.join(u + ' ' + f for u, f in real_failed[:3]))
    browser.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'control sweep: {passed}/{len(results)} passed')
sys.exit(0 if passed == len(results) else 1)
