#!/usr/bin/env python3
"""Layout measurement of Fernshelf's pages against the Immich demo (evidence/layout/).

Reaches each pair's state with Playwright, on both sides, then evaluates the repository skill's FACTS
(skills/env/skills/gui-layout-compare/scripts/layout_facts.py, unmodified) on the page and saves the facts and a
picture in the JSON shape layout_facts.py writes, for layout_compare.py to score. Python standard library and
Playwright only.

    python3 -I apps/fernshelf/scripts/layout_states.py SIDE OUT.json SHOTS_DIR --width W --height H [--access URL] [--only a,b]

SIDE is ref | cand | ref-phone | cand-phone. For cand and cand-phone, pass the access URL the shared Web Host
prints for a fresh sandbox run of this App. The pair names are the same on both sides.

Immich demo (https://demo.immich.app, signed in with the demo login its login page publishes): nothing is created,
changed or deleted. Dialogs (Add to album, the Add photos picker, Share, Create link, Delete album) are opened,
measured and cancelled. On the App side the states follow scripts/capture-workflows.cjs in the run's own state; three
of them share one scratch album made there ("Gig Harbor", the photos of one day out).
"""
import argparse, asyncio, json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
# the repository's skill: apps/fernshelf/scripts -> repository root
SKILL = os.environ.get('LAYOUT_SKILL_SCRIPTS') or os.path.join(HERE, '..', '..', '..', 'skills', 'env', 'skills', 'gui-layout-compare', 'scripts')
sys.path.insert(0, SKILL)
import layout_facts as LF  # noqa: E402

IM = 'https://demo.immich.app'
SETTLE = 3000
# Reference albums chosen to hold about as much as the Fernshelf album of the same pair. ALBUM_SEVEN (P08, P09, P10):
# "2019'06 - June's Pictures", 7 photographs on two days (2019-06-28 and -29), not shared, created 2026-01-22 and not
# modified since (album updatedAt 2026-01-22T11:37:10Z, read 2026-12-11), like "Gig Harbor" with the 7 photos of one day
# out. Until the 2026-12-11 00:01 run these pairs used album 1e7afa79-..., which the demo's visitors keep editing (3 photos, then 7 on
# two days on 2026-12-08, 3 again on 2026-12-11). ALBUM_TWELVE holds 14 on three days, like Reunion 2026 (12). The
# demo's albums change when it is reset; these were checked on the capture date.
ALBUM_SEVEN = IM + '/albums/51a75ac6-c945-4e45-87fe-ab753ec5063f'
ALBUM_TWELVE = IM + '/albums/cebb37e1-5b4e-4dc9-b2e5-ec0ca97d264d'
ALBUM_REDCARS = IM + '/albums/c7e09884-c687-4ca3-8820-a5be692b1f37'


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


# ---------------------------------------------------------------- reference states (Immich demo)
async def immich_login(ctx):
    p = await ctx.new_page()
    await go(p, IM + '/auth/login')
    body = await p.inner_text('body')
    print('immich login page shows "Login as demo user":', 'Login as demo user' in body, flush=True)
    await p.get_by_text('Login as demo user').click()
    await p.wait_for_url('**/photos**', timeout=30000)
    await settle(p, 2000)
    ver = await p.evaluate("() => fetch('/api/server/version').then(r => r.json()).catch(e => String(e))")
    print('after immich login:', p.url, 'server version', ver, flush=True)
    await p.close()


def url_state(u, ms=SETTLE):
    async def f(p):
        await go(p, u, ms)
    return f


async def visible_click(loc):
    n = await loc.count()
    for i in range(n):
        if await loc.nth(i).is_visible():
            await loc.nth(i).click()
            return
    raise RuntimeError('no visible element')


async def ref_filters(p):
    await go(p, IM + '/photos')
    await p.locator('input[placeholder*="Search"]').first.click()
    await p.wait_for_timeout(800)
    await p.get_by_role('button', name='Advanced filters').first.click(timeout=8000)
    await p.wait_for_timeout(1500)


def ref_viewer_info(url):
    async def f(p):
        await go(p, url)
        if not await p.get_by_text('Details', exact=False).first.is_visible():
            await p.keyboard.press('i')
            await p.wait_for_timeout(1500)
        print('  info panel visible:', await p.get_by_text('Details', exact=False).first.is_visible(), flush=True)
    return f


async def ref_add_to_album(p):
    await go(p, IM + '/photos')
    t = p.locator('[data-thumbnail-focus-container]').nth(2)
    await t.hover(); await p.wait_for_timeout(600)
    await t.locator('button[role="checkbox"]').click(timeout=5000)
    await p.wait_for_timeout(800)
    await p.get_by_role('button', name='Add to album', exact=True).first.click(timeout=5000)
    await p.wait_for_timeout(1500)


async def ref_add_photos_picker(p):
    await go(p, ALBUM_SEVEN)
    await visible_click(p.get_by_role('button', name='Add photos'))
    await p.wait_for_timeout(3000)


def ref_share(url):
    async def f(p):
        await go(p, url)
        await visible_click(p.get_by_role('button', name='Share', exact=True))
        await p.wait_for_timeout(1500)
    return f


async def ref_create_link(p):
    await go(p, ALBUM_SEVEN)
    await visible_click(p.get_by_role('button', name='Share', exact=True))
    await p.wait_for_timeout(1200)
    await p.get_by_role('button', name='Create link').first.click(timeout=5000)
    await p.wait_for_timeout(1500)


async def ref_delete_album_confirm(p):
    await go(p, ALBUM_TWELVE)
    await p.get_by_role('button', name='Album options').click(timeout=5000)
    await p.wait_for_timeout(700)
    await p.get_by_text('Delete album').first.click(timeout=5000)
    await p.wait_for_timeout(1200)
    # must be a confirmation with a Cancel button; otherwise stop
    if not await p.get_by_role('button', name='Cancel').count():
        raise RuntimeError('no confirmation dialog')


# Immich loads its thumbnails as they come into view, after the network may already look idle: before the facts
# are taken, wait until every picture in the window is loaded and decoded (up to 30 s), and say how many.
REF_IMAGES = """() => {
  const imgs = [...document.images].filter(i => { const r = i.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; });
  return {visible: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length};
}"""


async def ref_images(p):
    r = None
    for _ in range(150):
        r = await p.evaluate(REF_IMAGES)
        if r['visible'] and r['loaded'] == r['visible']:
            break
        await p.wait_for_timeout(200)
    await p.wait_for_timeout(1000)
    r = await p.evaluate(REF_IMAGES)
    print(f"  reference pictures in the window: {r['loaded']} of {r['visible']} loaded", flush=True)
    return r


REF = {
    'p01-photos-grid': url_state(IM + '/photos'),
    'p02-search-filters': ref_filters,
    # Search results of about the size of Fernshelf's (Place: Kenmore, 11 photos): the demo's search by one person.
    # Checked 2026-12-08 through the demo's own people list (read only): the people with 5 to 14 photos are
    # "The Rabbit" (9; its result page has no grid, list or text column the skill can score) and two unnamed
    # people (11 and 13); the 11-photo person is used. The demo's earlier pair used the text search "beach",
    # several dozen results, which is not the same amount of content.
    'p03-search-filtered': url_state(IM + '/search?query=%7B%22personIds%22%3A%5B%22019e7328-da48-4906-a308-36e2645a97d6%22%5D%7D', 4500),
    'p04-photo-who-can-see': ref_viewer_info(IM + '/photos/a37649fb-4a2c-4ef4-967a-d1fec6689ba0'),
    'p05-storage': url_state(IM + '/user-settings?isOpen=user-usage-info'),
    'p06-add-to-album': ref_add_to_album,
    'p07-albums': url_state(IM + '/albums'),
    'p08-album-page': url_state(ALBUM_SEVEN),
    'p09-add-items-picker': ref_add_photos_picker,
    'p10-create-link-form': ref_create_link,
    'p11-change-role': ref_share(ALBUM_REDCARS),
    'p12-sharing': url_state(IM + '/sharing'),
    'p13-delete-album-confirm': ref_delete_album_confirm,
    'p16-trash': url_state(IM + '/trash'),
}
# Not measured (N/A, left out of both lists): p15-stack-versions, because none of the demo's assets is in a
# stack on the capture date, and p17-compare-copies, because the demo's duplicate finder lists none
# ("Duplicates (0)"); an empty page cannot be scored, and making a stack or a duplicate would change the
# shared demo.
REF_PHONE = {
    'p18-phone-photos': url_state(IM + '/photos', 3500),
    'p19-phone-photo-info': ref_viewer_info(IM + '/photos/11b84a96-f89e-4059-988f-67cb50a807dd'),
    'p20-phone-album': url_state(ALBUM_TWELVE, 3500),
}


# ---------------------------------------------------------------- candidate states (Fernshelf), as capture-workflows.cjs
# Pictures load as tiles come near the window and album covers after their read: scroll the window and every scroll
# box of the open dialog (or of the page) through and back, then wait until each picture box holds a decoded
# picture, as scripts/page-settle.cjs does for the capture script and the browser test.
SCROLL_THROUGH = """async () => {
  const scope = document.querySelector('dialog.fs-dialog[open]') || document.querySelector('dialog.fs-viewer[open]') || document;
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const boxes = [...(scope === document ? [document.scrollingElement] : []),
    ...[...(scope === document ? [] : [scope]), ...scope.querySelectorAll('*')].filter(n => n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY))];
  for (const box of boxes) {
    const step = Math.max(200, Math.floor((box === document.scrollingElement ? innerHeight : box.clientHeight) * 0.8));
    for (let y = 0; y < box.scrollHeight; y += step) { box.scrollTop = y; await pause(40); }
    box.scrollTop = box.scrollHeight; await pause(80);
  }
  for (const box of boxes) box.scrollTop = 0;
}"""
PICTURES = """() => {
  const scope = document.querySelector('dialog.fs-dialog[open]') || document.querySelector('dialog.fs-viewer[open]') || document;
  const boxes = [...scope.querySelectorAll('.fs-media')].filter(b => !b.classList.contains('fs-plus') && b.dataset.empty !== 'true' && b.checkVisibility({checkVisibilityCSS: true}) && (r => r.width > 0 && r.height > 0 && r.right > 0 && r.left < innerWidth)(b.getBoundingClientRect()));
  const decoded = boxes.filter(b => { const i = b.querySelector('img'); return i && i.complete && i.naturalWidth > 0; }).length;
  const failed = boxes.filter(b => b.dataset.failed === 'true').length;
  return {tiles: boxes.length, decoded, failed, pending: boxes.filter(b => { const i = b.querySelector('img'); return i && !i.complete; }).length};
}"""


async def idle(p):
    await p.locator('#app[aria-busy=false]').wait_for(timeout=90000)


async def img_settle(p):
    await p.wait_for_timeout(350)
    for _ in range(60):
        if 'Loading image…' not in await p.evaluate('document.body.innerText') and 'Checking who can see it…' not in await p.evaluate('document.body.innerText'):
            break
        await p.wait_for_timeout(200)
    await p.evaluate(SCROLL_THROUGH)
    r = None
    for _ in range(200):
        r = await p.evaluate(PICTURES)
        if r['decoded'] + r['failed'] == r['tiles'] and not r['pending']:
            break
        await p.wait_for_timeout(150)
    if r['decoded'] != r['tiles']:
        raise RuntimeError('a picture box without a decoded picture: ' + json.dumps(r))
    return r


async def frame_settle(p):
    """Like the capture script's frame(): every picture of the page (or the open dialog) loaded and decoded."""
    return await img_settle(p)


def viewer(p):
    return p.locator('dialog.fs-viewer[open]')


def dlg(p):
    return p.locator('dialog[open]:not(.fs-viewer)')


async def close_viewer(p):
    if await viewer(p).count():
        await viewer(p).locator('.fs-back').click()
        await viewer(p).wait_for(state='detached')


async def nav(p, label):
    await close_viewer(p)
    # an album page takes the whole window: its back button returns to the views
    if await p.locator('.fs-album-back').is_visible():
        await p.locator('.fs-album-back').click(); await idle(p)
    if await p.locator('.fs-menu-button').is_visible():
        await p.locator('.fs-menu-button').click()
    await p.wait_for_timeout(250)
    await p.locator('nav button').filter(has_text=label).first.click()
    await idle(p)


async def select(p, rid):
    await close_viewer(p)
    await p.locator(f'#records [data-record-id="{rid}"]').first.click()
    await viewer(p).wait_for()
    await p.locator(f'.detail[data-selected-id="{rid}"]').wait_for(state='attached')
    await idle(p)


async def album_menu(p, name):
    await p.locator('.fs-album-head .fs-more summary').click()
    await p.locator('.fs-album-head .fs-menu').get_by_role('button', name=name, exact=True).click()


def cand(*steps):
    async def f(p, base):
        await p.goto(base, wait_until='domcontentloaded', timeout=60000)
        await idle(p)
        await p.locator('#records .fs-tile').first.wait_for(timeout=30000)
        for s in steps:
            await s(p)
        await frame_settle(p)
        await p.wait_for_timeout(800)
    return f


def go_nav(label):
    async def f(p):
        await nav(p, label)
    return f


async def featured_ready(p):
    await p.locator('#records .fs-tile img').first.wait_for(timeout=30000)
    await idle(p)


async def filters(p):
    # as capture-workflows.cjs: the Filters panel with a place chosen
    await p.get_by_role('button', name='Search filters').click()
    await dlg(p).locator('select[data-filter=place]').select_option('Kenmore, Washington')


async def filtered(p):
    # Results of about the reference's size (11 photographs of one person): Place: Kenmore, Washington (11). The
    # person filters give at most 8 (Dana); the single filters that give 11 are the places Kenmore and Vancouver, and
    # the first by name is used.
    await filters(p)
    await dlg(p).locator('button[type=submit]').click()
    await dlg(p).wait_for(state='hidden'); await idle(p)


async def portrait_photo(p):
    # P04: the reference shows a portrait photograph from the timeline with Info open; ours opens a portrait from the
    # Photos grid with Info open: "Christmas lights in Mount Pleasant" (2120 x 2970), in the shared album "Christmas
    # trip north", so "who can see this" has its members to show. Before 2026-12-10 this pair opened the landscape
    # photo "From our seats, the whole pitch" (a state match, as P20's three-day album).
    await select(p, 'it-2612-0527')
    await p.locator('.detail .fs-exposure .fs-surface').first.wait_for()
    await p.locator('.detail .fs-exposure').first.scroll_into_view_if_needed()


async def add_to_album_chooser(p):
    # as on the reference: one tile of the Photos grid selected, then Add to album
    t = p.locator('#records .fs-tile').nth(2)
    await t.hover(); await t.locator('.fs-check').click()
    await p.locator('.fs-bulk').get_by_role('button', name='Add to album', exact=True).click()
    await dlg(p).wait_for()


GIG = 'Gig Harbor'


async def gig_album(p, add=True):
    """The album of one day out, as capture-workflows.cjs makes it: created once in the run (by the first
    state that needs it), then the picker filtered by the place and every photo it shows picked."""
    await nav(p, 'Albums')
    if await p.locator(f'[data-album-id]', has_text=GIG).count():
        await p.locator(f'[data-album-id]', has_text=GIG).first.click(); await idle(p)
    else:
        await p.get_by_role('button', name='New album', exact=True).click()
        await dlg(p).locator('[data-field=title]').fill(GIG)
        await dlg(p).locator('button[type=submit]').click(); await dlg(p).wait_for(state='hidden'); await idle(p)
    await p.locator(f'.fs-album-meta[data-album-title="{GIG}"]').first.wait_for()
    if await p.locator('#records .fs-tile').count() and not add:
        raise RuntimeError('the picker state needs the album still empty')
    if await p.locator('#records .fs-tile').count():
        return
    await p.get_by_role('button', name='Add items', exact=True).click()
    await dlg(p).locator('.fs-picker-tools input[type=search]').fill(GIG)
    picks = dlg(p).locator('[data-pick-id]')
    for _ in range(50):
        if 5 <= await picks.count() < 12:
            break
        await p.wait_for_timeout(200)
    for i in range(await picks.count()):
        await picks.nth(i).click()
    if add:
        await dlg(p).locator('button[type=submit]').click(); await dlg(p).wait_for(state='hidden'); await idle(p)
        await p.wait_for_function("() => document.querySelectorAll('#records .fs-tile').length >= 5", timeout=30000)


async def add_items_done(p):
    await gig_album(p, True)


async def add_items_picker(p):
    await gig_album(p, False)


async def share(p):
    await p.locator('.fs-album-tools').get_by_role('button', name='Share', exact=True).click()
    await dlg(p).wait_for()


async def create_link_form(p):
    await gig_album(p, True)
    await share(p)
    await dlg(p).get_by_role('button', name='Create link', exact=True).click()
    await dlg(p).wait_for()


async def christmas(p):
    # P20: an album of three days, like the reference's (three day sections): "Christmas trip north",
    # 24 to 26 December, 8 items.
    await nav(p, 'Albums')
    await p.locator('[data-album-id="al-vancouver-xmas"]').click(); await idle(p)


async def reunion(p):
    await nav(p, 'Albums')
    await p.locator('[data-album-id="al-reunion-2026"]').click(); await idle(p)


async def change_role(p):
    await reunion(p)
    await share(p)
    await p.locator('.fs-person', has_text='Kofi Darrow').get_by_role('button', name='Change role').click()
    await dlg(p).locator('select[data-field=role]').select_option('contributor')


async def delete_end_access(p):
    # the same dialog over Reunion 2026, an album with joined members and an active link
    await reunion(p)
    await album_menu(p, 'Delete album')
    await dlg(p).locator('input[type=checkbox]').check()


async def stack_versions(p):
    await select(p, 'it-2611-0942')
    await p.locator('.detail .fs-versions').first.scroll_into_view_if_needed()


async def compare_copies(p):
    await nav(p, 'Storage')
    dup = p.locator('#records .fs-day-tiles').last.locator('.fs-tile').first
    await dup.click(); await idle(p); await p.locator('#records .fs-compare-copy').nth(1).wait_for()


async def phone_info(p):
    # the stacked photo the reference pair shows a stack of (edited versions)
    sel = 'it-2611-0942'
    await p.locator(f'#records [data-record-id="{sel}"]').first.click()
    await viewer(p).wait_for(); await p.wait_for_timeout(800)
    await viewer(p).get_by_role('button', name='Info').click(); await p.wait_for_timeout(600)


CAND = {
    'p01-photos-grid': cand(featured_ready),
    'p02-search-filters': cand(filters),
    'p03-search-filtered': cand(filtered),
    'p04-photo-who-can-see': cand(portrait_photo),
    'p05-storage': cand(go_nav('Storage')),
    'p06-add-to-album': cand(add_to_album_chooser),
    'p07-albums': cand(go_nav('Albums')),
    'p09-add-items-picker': cand(add_items_picker),
    'p08-album-page': cand(add_items_done),
    'p10-create-link-form': cand(create_link_form),
    'p11-change-role': cand(change_role),
    'p12-sharing': cand(go_nav('Sharing')),
    'p13-delete-album-confirm': cand(delete_end_access),
    'p16-trash': cand(go_nav('Trash')),
}
CAND_PHONE = {
    'p18-phone-photos': cand(),
    'p19-phone-photo-info': cand(phone_info),
    'p20-phone-album': cand(christmas),
}


async def cancel_dialogs(p, ref):
    try:
        if ref:
            c = p.get_by_role('button', name='Cancel')
            if await c.count() and await c.last.is_visible():
                await c.last.click(); await p.wait_for_timeout(500)
        await p.keyboard.press('Escape'); await p.wait_for_timeout(400)
        await p.keyboard.press('Escape'); await p.wait_for_timeout(300)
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
    phone = a.side.endswith('phone')
    from playwright.async_api import async_playwright
    view = {'viewport': {'width': a.width, 'height': a.height}, 'device_scale_factor': 1,
            'locale': 'en-US', 'timezone_id': 'America/Los_Angeles'}
    if phone:
        view.update(is_mobile=True, has_touch=True)
    ref = a.side.startswith('ref')
    async with async_playwright() as pw:
        b = await pw.chromium.launch(headless=True)
        if ref:
            # log in with a desktop context (the login page is the same), then reuse its storage
            lc = await b.new_context(viewport={'width': 1280, 'height': 900}, locale='en-US', timezone_id='America/Los_Angeles')
            await immich_login(lc)
            st = await lc.storage_state(); await lc.close()
            ctx = await b.new_context(**view, storage_state=st)
        else:
            ctx = await b.new_context(**view)
            p = await ctx.new_page()
            await p.goto(a.access, wait_until='domcontentloaded'); await settle(p, 1500); await p.close()
            base = a.access.split('#')[0]
        for name, job in jobs.items():
            p = await ctx.new_page()
            p.set_default_timeout(60000)
            run = job(p) if ref else job(p, base)
            try:
                await run
                if ref:
                    f_img = await ref_images(p)
                seen = await p.evaluate("() => (document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)")
                if LF.CHALLENGE.search(seen):
                    raise RuntimeError('the page is a bot check or queue, not the page itself')
                f = await p.evaluate(LF.FACTS)
                if ref:
                    # The demo's photographs show real people: after the facts are taken, every picture on the
                    # reference page is blurred for the saved screenshot (a filter, so the layout does not move).
                    await p.add_style_tag(content='img,video,canvas,picture,[style*="background-image"]{filter:blur(9px)!important}')
                    await p.wait_for_timeout(300)
                await LF.shoot(p, os.path.join(a.shots, LF.shot_name(name)), f)
                f['shot'] = os.path.join(rel, LF.shot_name(name))
                if ref:
                    f['pictures_loaded'] = f_img
                got[name] = f
                print(f'{LF.summary(name, f)}  title "{(await p.title()).strip()[:60]}"  url {p.url[:100]}', flush=True)
            except Exception as e:
                got[name] = {'facts_version': 9, 'url': p.url, 'measurement_error': f'{type(e).__name__} {e}'[:200]}
                print(f'{name}: not measured: {got[name]["measurement_error"]}', flush=True)
            await cancel_dialogs(p, ref)
            await p.close()
        await b.close()
    with open(a.out, 'w') as fh:
        json.dump(got, fh, indent=1)
    print(f"{sum('measurement_error' not in v for v in got.values())} of {len(got)} measured -> {a.out}")


asyncio.run(main())
