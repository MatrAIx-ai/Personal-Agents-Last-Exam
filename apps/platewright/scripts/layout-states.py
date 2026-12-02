#!/usr/bin/env python3
"""Reach each layout pair's state in a real browser and measure it with the repository's gui-layout-compare skill.

    python3 scripts/layout-states.py SIDE OUT.json SHOTS_DIR --width W --height H [--access URL] [--only a,b]

SIDE is ref | cand | ref-phone | cand-phone. `ref` opens the public demos of Mealie, Tandoor and Grocy, `cand` opens
Platewright on the shared Web Host (--access is the access URL the Host prints). For every state the script evaluates
the skill's FACTS and saves the facts and a picture with the skill's shoot(), in the JSON shape layout_facts.py writes,
so layout_compare.py scores the two files. Python standard library and playwright only; the skill's scripts are found
in the checkout (skills/env/skills/gui-layout-compare/scripts) or in LAYOUT_SKILL_SCRIPTS.

Nothing is created, saved or deleted on any demo: Mealie is signed in with the demo account its login page prints
(read from the page), Tandoor with its README's demo auto-login link, Grocy needs no sign-in; dialogs are opened,
measured and closed with Escape; no form is submitted. On the App side no form is submitted either.
"""
import argparse, asyncio, json, os, re, sys

sys.path.insert(0, os.environ.get('LAYOUT_SKILL_SCRIPTS') or os.path.join(
    os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'skills', 'env', 'skills', 'gui-layout-compare', 'scripts'))
import layout_facts as LF  # noqa: E402

M, T, G = 'https://demo.mealie.io', 'https://app.tandoor.dev', 'https://demo.grocy.info'
# The Mealie demo is reset and edited by its visitors, so a recipe or list can disappear. These are the ones the
# committed measurement used; MEALIE_RECIPE and MEALIE_LIST (environment) point the script at others.
MEALIE_RECIPE = M + '/g/home/r/' + os.environ.get('MEALIE_RECIPE', 'sausage-rigatoni-rosa-with-zucchini-parm')
MEALIE_LIST = M + '/shopping-lists/' + os.environ.get('MEALIE_LIST', '74815547-1650-428d-b34e-4a401da81165')
SETTLE = 2500


async def settle(p, ms=SETTLE):
    try:
        await p.wait_for_load_state('networkidle', timeout=20000)
    except Exception:
        pass
    try:
        await p.evaluate('document.fonts.ready')
    except Exception:
        pass
    await p.wait_for_timeout(ms)


async def go(p, url, ms=SETTLE):
    await p.goto(url, wait_until='domcontentloaded', timeout=90000)
    await settle(p, ms)


# ---------------------------------------------------------------- reference states
async def mealie_login(ctx):
    p = await ctx.new_page()
    await go(p, M + '/login')
    body = await p.inner_text('body')
    # The demo prints its account on the login page; use exactly what it prints.
    user = re.search(r'Username:\s*(\S+)', body)
    word = re.search(r'Password:\s*(\S+)', body)
    if not (user and word):
        raise RuntimeError('the Mealie demo no longer prints its demo account on the login page')
    print('mealie demo banner:', body.split('\n')[0][:80], flush=True)
    await p.locator('input').first.fill(user.group(1))
    await p.locator('input[type=password]').fill(word.group(1))
    await p.get_by_role('button', name='Login').first.click()
    await settle(p, 4000)
    print('after mealie login:', p.url, flush=True)
    await p.close()


async def tandoor_login(ctx):
    p = await ctx.new_page()
    await go(p, T + '/e/demo-auto-login/', 3000)
    print('after tandoor auto-login:', p.url, flush=True)
    await p.close()


async def ref_mealie_delete(p):
    await go(p, MEALIE_RECIPE + '?edit=true')
    await p.get_by_role('button', name='Delete', exact=True).first.click(timeout=8000)
    await p.wait_for_timeout(1500)


async def ref_mealie_add_item(p):
    await go(p, MEALIE_LIST)
    i = p.get_by_placeholder('Add item', exact=False).first
    if await i.count():
        await i.click(timeout=5000)
    else:
        await p.locator('.v-field:has(label:has-text("Add item"))').first.click(timeout=8000)
    await p.wait_for_timeout(1500)
    print('p13 focused element:', await p.evaluate("() => document.activeElement && document.activeElement.outerHTML.slice(0, 160)"), flush=True)


async def ref_tandoor_plan_dialog(p):
    await go(p, T + '/mealplan', 3000)
    await p.mouse.click(1050, 520)
    await p.wait_for_timeout(2500)


async def ref_grocy_clear(p):
    await go(p, G + '/shoppinglist')
    await p.locator('#clear-shopping-list').click(timeout=5000)
    await p.wait_for_timeout(1500)


def url_state(u, ms=SETTLE):
    async def f(p):
        await go(p, u, ms)
    return f


MEALIE_WEEK = M + '/household/mealplan/planner/view?start=2026-11-30&end=2026-12-06'
REF = {
    'p01-week': ('mealie', url_state(MEALIE_WEEK)),
    'p02-home': ('tandoor', url_state(T + '/', 3500)),
    'p03-plan-form': ('tandoor', ref_tandoor_plan_dialog),
    'p04-flags': ('mealie', url_state(MEALIE_WEEK)),
    'p05-cook-form': ('grocy', url_state(G + '/consume')),
    'p06-recipe-box': ('mealie', url_state(M + '/g/home')),
    'p07-recipe': ('mealie', url_state(MEALIE_RECIPE)),
    'p08-edit-form': ('mealie', url_state(MEALIE_RECIPE + '?edit=true')),
    'p09-archive-confirm': ('mealie', ref_mealie_delete),
    'p11-household': ('mealie', url_state(M + '/household/members')),
    'p12-shopping': ('tandoor', url_state(T + '/shopping', 3500)),
    'p13-add-item': ('mealie', ref_mealie_add_item),
    'p14-update-confirm': ('grocy', ref_grocy_clear),
    'p15-pantry': ('grocy', url_state(G + '/stockoverview')),
    'p16-activity': ('mealie', url_state(M + '/g/home/recipes/timeline')),
}
REF_PHONE = {
    'p17-phone-week': ('tandoor', url_state(T + '/mealplan', 3500)),
    'p18-phone-recipe': ('mealie', url_state(MEALIE_RECIPE)),
    'p19-phone-shopping': ('grocy', url_state(G + '/shoppinglist')),
}


# ---------------------------------------------------------------- candidate states (Platewright)
IDLE = """() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false'
  && !document.querySelector('#records .empty h3')?.textContent.startsWith('Loading')
  && !document.querySelector('.pw-panel[aria-busy="true"]')"""


async def idle(p):
    await p.wait_for_function(IDLE, timeout=20000)
    await p.wait_for_timeout(400)


def cand(*steps):
    async def f(p, base):
        await p.goto(base, wait_until='domcontentloaded', timeout=60000)
        await p.wait_for_selector('.pw-day', timeout=20000)
        await idle(p)
        for s in steps:
            await s(p)
        await settle(p, 1200)
    return f


def nav(label):
    async def f(p):
        await p.click(f'nav button:has-text("{label}")')
        await idle(p)
    return f


def click(sel):
    async def f(p):
        await p.click(sel)
        await idle(p)
    return f


async def plan_form(p):
    await p.click('button[aria-label="Next week"]'); await idle(p)
    await p.click('button[aria-label^="Plan a meal on Tuesday"]')
    d = p.locator('dialog[data-operation="platewright.plan.slot.set"]'); await d.wait_for(timeout=20000)
    await d.locator('select').nth(0).select_option('breakfast')
    await d.locator('input[aria-label="Find a recipe"]').first.fill('pancakes')
    await d.locator('[role=option][data-recipe-id="rec-banana-pancakes"]').click()
    await d.locator('button:has-text("+ Add a guest")').click()
    await d.locator('input[aria-label="Guest name"]').fill('Priya')
    await d.locator('select[aria-label="Guest need"]').select_option('allergy')
    await d.locator('select[aria-label="Guest need"] + span select').select_option('egg')
    await d.locator('button:has-text("Add need")').click()
    await p.wait_for_function("() => /Priya: Unsafe/.test(document.querySelector('dialog[open] .pw-chosen')?.textContent || '')", timeout=20000)


async def flags(p):
    await p.click('button[aria-label="Next week"]'); await idle(p)
    await p.click('[data-slot-id="2026-11-14:dinner"]'); await idle(p)


async def cook_form(p):
    await p.click('.pw-bar button:has-text("This week")'); await idle(p)
    await p.click('[data-slot-id="2026-11-08:dinner"]'); await idle(p)
    await p.click('dialog.pw-sheet .pw-actions button:has-text("Mark cooked")')
    d = p.locator('[data-operation="platewright.plan.slot.mark"]'); await d.wait_for(timeout=20000)
    await d.locator('label.pw-checks input[type=checkbox]').check()


async def open_curry(p):
    await p.click('[data-record-id="rec-green-curry"]'); await idle(p)


async def edit_form(p):
    await open_curry(p)
    await p.click('.pw-actions button:has-text("Edit recipe")')
    d = p.locator('dialog[data-operation="platewright.recipes.update"]'); await d.wait_for(timeout=20000)
    await d.locator('label.field:has-text("Title") input').fill('Sweet potato green curry for Saturdays')


async def archive_confirm(p):
    # the same confirmation over a recipe that exists in the reference household; it is closed, not confirmed
    await open_curry(p)
    await p.click('.pw-actions button:has-text("Archive")')
    await p.locator('dialog[data-operation="platewright.recipes.update"]').wait_for(timeout=20000)


async def add_form(p):
    await p.fill('.pw-quickadd input', 'Paper napkins'); await p.click('.pw-quickadd button')
    await p.locator('dialog[data-operation="platewright.shopping.item.set"]').wait_for(timeout=20000)


async def regen_confirm(p):
    await p.click('#records .pw-banner button:has-text("Update the list")')
    await p.locator('dialog[data-operation="platewright.shopping.generate"]').wait_for(timeout=20000)


CAND = {
    'p01-week': cand(click('.pw-past')),
    'p02-home': cand(),
    'p03-plan-form': cand(plan_form),
    'p04-flags': cand(flags),
    'p05-cook-form': cand(cook_form),
    'p06-recipe-box': cand(nav('Recipes')),
    'p07-recipe': cand(nav('Recipes'), open_curry),
    'p08-edit-form': cand(nav('Recipes'), edit_form),
    'p09-archive-confirm': cand(nav('Recipes'), archive_confirm),
    'p11-household': cand(nav('Household'), click('[data-member-id="person-evan"]')),
    'p12-shopping': cand(nav('Shopping list')),
    'p13-add-item': cand(nav('Shopping list'), add_form),
    'p14-update-confirm': cand(nav('Shopping list'), regen_confirm),
    'p15-pantry': cand(nav('Pantry')),
    'p16-activity': cand(nav('Activity')),
}
CAND_PHONE = {
    'p17-phone-week': cand(nav('Meal plan')),
    'p18-phone-recipe': cand(nav('Recipes'), open_curry),
    'p19-phone-shopping': cand(nav('Shopping list')),
}


async def cancel_dialogs(p):
    try:
        await p.keyboard.press('Escape')
        await p.wait_for_timeout(300)
    except Exception:
        pass


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('side'); ap.add_argument('out'); ap.add_argument('shots')
    ap.add_argument('--width', type=int, required=True); ap.add_argument('--height', type=int, required=True)
    ap.add_argument('--access'); ap.add_argument('--only', default='')
    a = ap.parse_args()
    jobs = {'ref': REF, 'ref-phone': REF_PHONE, 'cand': CAND, 'cand-phone': CAND_PHONE}[a.side]
    if a.only:
        jobs = {k: v for k, v in jobs.items() if k in a.only.split(',')}
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    got = json.load(open(a.out)) if a.only and os.path.exists(a.out) else {}
    from playwright.async_api import async_playwright
    view = {'viewport': {'width': a.width, 'height': a.height}, 'device_scale_factor': 1,
            'locale': 'en-US', 'timezone_id': 'America/New_York'}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(headless=True)
        ctxs = {}
        if a.side.startswith('ref'):
            for site in sorted({s for s, _ in jobs.values()}):
                ctxs[site] = await b.new_context(**view)
                if site == 'mealie':
                    await mealie_login(ctxs[site])
                elif site == 'tandoor':
                    await tandoor_login(ctxs[site])
        else:
            ctxs['app'] = await b.new_context(**view)
            p = await ctxs['app'].new_page()
            await p.goto(a.access, wait_until='domcontentloaded'); await settle(p, 1500); await p.close()
            base = a.access.split('#')[0]
        for name, job in jobs.items():
            failed = {'facts_version': 9, 'url': ''}
            if a.side.startswith('ref'):
                site, fn = job
                p = await ctxs[site].new_page()
                run = fn(p)
            else:
                p = await ctxs['app'].new_page()
                run = job(p, base)
            try:
                await run
                seen = await p.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if LF.CHALLENGE.search(seen):
                    raise RuntimeError('the page is a bot check or queue, not the page itself')
                f = await p.evaluate(LF.FACTS)
                await LF.shoot(p, os.path.join(a.shots, LF.shot_name(name)), f)
                f['shot'] = os.path.join(rel, LF.shot_name(name))
                got[name] = f
                print(f'{LF.summary(name, f)}  title "{(await p.title()).strip()[:60]}"  url {p.url[:100]}', flush=True)
            except Exception as e:
                got[name] = {**failed, 'url': p.url, 'measurement_error': f'{type(e).__name__} {e}'[:200]}
                print(f'{name}: not measured: {got[name]["measurement_error"]}', flush=True)
            await cancel_dialogs(p)
            await p.close()
        await b.close()
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    print(f"{sum('measurement_error' not in v for v in got.values())} of {len(got)} measured -> {a.out}")


asyncio.run(main())
