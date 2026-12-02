#!/usr/bin/env python3
"""Measure the YouTube reference pages for Kitewatch's layout comparison, with the skill's own FACTS, load, click, shoot
and shot_name (capture/skill.py), in installed Google Chrome, and write the facts in layout_facts.py's JSON shape.

    python3 youtube.py OUT.json SHOTS_DIR --mhtml-dir DIR          # desktop, 1360x900
    python3 youtube.py OUT.json SHOTS_DIR --phone                  # phone, 390x844, m.youtube.com

Pages:
- Public pages, signed out, live: search results, the channel's Videos tab, the watch page (as it opens, with its
  transcript open, and with its comments loaded) and a public playlist of the same channel.
- Signed-in pages (desktop only): Home, All subscriptions, the You page with the Notifications panel open, History,
  Playlists and Watch later, from MHTML files the contributor saved in their own Chrome ("Webpage, Single File").
  The MHTML files stay outside the repository (--mhtml-dir); OUT.json names each page by its YouTube URL instead of
  the file's local path.

Before the facts are taken, ad slots are removed from the page, so that no measured block is an ad. After the facts,
and only for the picture, the page is blurred:
- signed-in pages: everything the account shows (the whole page area, the guide with its subscriptions, the account
  menu, the notifications and any popup), so that no history, subscription, playlist, notification, name or picture
  of the account can be read; the logo and the search box stay sharp;
- public pages, by the one rule for every published reference picture: every third-party picture (every thumbnail,
  the watched video's and its chapter frames included, every avatar, channel picture and banner), every person's
  name (channel names and handles wherever they appear, comment authors with their comments, and the names, handles
  and links in a description) and the country code under the logo. The player is covered by a plain box, because it
  may be showing an ad. The page structure, YouTube's interface text, and titles and headlines stay readable.
The blur changes the picture only, never the facts. Each page prints a line with its facts, title and what was done.
"""
import argparse
import asyncio
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skill import FACTS, CHALLENGE, load, click, shoot, shot_name, summary, DESKTOP, PHONE, SETTLE  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

VID = "zsIf7zoJEiA"
CHANNEL = "@zumkellerwoodshop4224"
PLAYLIST = "PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE"   # a public playlist of the channel that holds the watched video
QUERY = "card+scraper+sharpening"


def pages(phone):
    w = "https://m.youtube.com" if phone else "https://www.youtube.com"
    public = [("search", w + "/results?search_query=" + QUERY, "scroll"),
              ("channel", w + "/" + CHANNEL + "/videos", "scroll"),
              ("watch", w + "/watch?v=" + VID, [])]
    if phone:
        return public + [("playlist", w + "/playlist?list=" + PLAYLIST, "scroll")]
    # (name, the page's YouTube URL, how to reach the state, the MHTML file for a signed-in page)
    return ([("home", w + "/", None, "home.mhtml")]
            + [p + (None,) for p in public[:2]]
            + [("watch", w + "/watch?v=" + VID, [], None),
               ("transcript", w + "/watch?v=" + VID, ["more", "Show transcript"], None),
               ("comments", w + "/watch?v=" + VID, "comments", None),
               ("subscriptions", w + "/feed/channels", None, "subscriptions.mhtml"),
               ("notifications", w + "/feed/you", None, "notifications.mhtml"),
               ("history", w + "/feed/history", None, "history.mhtml"),
               ("playlists", w + "/feed/playlists", None, "playlists.mhtml"),
               ("watch-later", w + "/playlist?list=WL", None, "watch-later.mhtml"),
               ("playlist", w + "/playlist?list=" + PLAYLIST, "scroll", None)])


ADS = ("ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer, ytd-display-ad-renderer,"
       " ytd-banner-promo-renderer, ytd-statement-banner-renderer, ytd-primetime-promo-renderer, #player-ads, #masthead-ad,"
       " ad-slot-renderer, ytm-promoted-sparkles-web-renderer, ytm-promoted-video-renderer, ytm-companion-slot, ytm-ad-slot-renderer")
UNADS = "s => { let n = 0; for (const e of document.querySelectorAll(s)) { e.remove(); n++; } return n; }"

# A signed-in page: blur everything the account shows. The logo and the search box stay sharp.
BLUR_ACCOUNT = r"""() => {
  const st = document.createElement('style');
  st.textContent = 'ytd-page-manager, #guide, tp-yt-app-drawer, ytd-mini-guide-renderer, #masthead #end, ytd-popup-container,'
    + ' iron-dropdown, tp-yt-iron-dropdown, #country-code, ytd-notification-topbar-button-renderer, #avatar-btn, ytd-topbar-logo-renderer, #masthead #logo'
    + '{filter: blur(20px) !important}';
  document.head.appendChild(st);
  return document.querySelectorAll('ytd-page-manager, #guide, ytd-popup-container').length;
}"""

# A public page: other people's pictures and names, and the country code. Rules as well as marks, so that anything
# YouTube adds while the picture is taken is blurred too.
BLUR_PUBLIC = r"""vid => {
  const mark = n => n && n.setAttribute('data-kw-blur', '');
  document.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
  const st = document.createElement('style');
  // Every picture (YouTube replaces pictures as they load, so a rule, not a mark), the player's video, page headers'
  // avatars, and each item's channel line.
  // Pictures get a strong blur (20 px), names and text a lighter one (8 px) that still hides every letter.
  st.textContent = 'video{opacity: 0 !important} img:not(#masthead-container img):not(ytd-masthead img), yt-image-banner-view-model{filter: blur(20px) !important}'
    + ' #movie_player .ytp-ad-module,'
    + ' #movie_player .ytp-ad-player-overlay-layout, #movie_player .ytp-cued-thumbnail-overlay, .video-ads, .ytp-ad-overlay-container,'
    + ' yt-page-header-view-model yt-content-metadata-view-model, yt-page-header-view-model yt-avatar-shape, yt-avatar-stack-view-model,'
    + ' yt-lockup-view-model .ytContentMetadataViewModelMetadataRow:first-child, ytd-playlist-video-renderer #channel-name,'
    + ' [data-kw-blur], #country-code, ytd-comment-thread-renderer, ytd-comment-view-model, ytm-comment-section-renderer, ytm-comments-entry-point-header-renderer,'
    + ' ytm-shorts-lockup-view-model img, ytd-reel-shelf-renderer img,'
    + ' ytd-video-renderer ytd-channel-name, ytd-video-renderer #channel-info, ytd-video-owner-renderer #channel-name, ytd-video-owner-renderer #avatar, #owner-sub-count,'
    + ' ytd-video-description-infocards-section-renderer, ytd-channel-name, #channel-header yt-avatar-shape, yt-page-header-renderer yt-avatar-shape,'
    + ' yt-page-header-renderer yt-content-metadata-view-model, ytd-playlist-header-renderer yt-avatar-shape,'
    + ' ytm-slim-owner-renderer, ytm-channel-thumbnail-with-link-renderer, ytm-badge-and-byline-renderer, .ytm-badge-and-byline-item-byline,'
    + ' ytm-profile-icon, ytm-c4-tabbed-header-renderer, ytm-playlist-header-renderer .ytm-playlist-header-renderer-owner'
    + '{filter: blur(8px) !important}';
  document.head.appendChild(st);
  // search results: the description snippets, which often name people (titles stay readable)
  document.querySelectorAll('ytd-video-renderer .metadata-snippet-container, ytd-video-renderer .metadata-snippet-text, ytd-video-renderer #description-text,'
    + ' ytd-video-renderer yt-formatted-string[class*=metadata-snippet], #expandable-metadata').forEach(mark);
  // Shorts on a phone: where the title sits inside the picture, the line under it is the channel's name
  for (const s of document.querySelectorAll('ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2'))
    if (s.querySelector('.shortsLockupViewModelHostInlineMetadata')) s.querySelectorAll('.shortsLockupViewModelHostOutsideMetadata').forEach(mark);
  // a channel page's header title is the channel's name
  if (/^\/@[^/]+/.test(location.pathname)) document.querySelectorAll('.ytPageHeaderViewModelTitle, yt-page-header-renderer h1').forEach(mark);
  // the player: covered by a plain box (it may be showing an ad, whose frames no filter reliably reaches)
  for (const p of document.querySelectorAll('#movie_player, #player-container-id, .player-container, ytm-player')) {
    const r = p.getBoundingClientRect();
    if (r.width < 100 || r.height < 60) continue;
    const box = document.createElement('div');
    box.setAttribute('data-kw-cover', '');
    box.style.cssText = 'position:absolute;left:' + (r.left + scrollX) + 'px;top:' + (r.top + scrollY) + 'px;width:' + r.width + 'px;height:' + r.height + 'px;background:#272727;z-index:2147483647;border-radius:12px';
    document.body.appendChild(box);
  }
  // the channel's name and handle wherever they appear (the header, the owner row, a phone's top bar)
  const names = new Set();
  for (const n of document.querySelectorAll('ytd-video-owner-renderer #channel-name a, ytd-channel-name a, .slim-owner-channel-name, .ytPageHeaderViewModelTitle'))
    if (n.textContent.trim()) names.add(n.textContent.trim().toLowerCase());
  if (/\/@[^/]+\/videos/.test(location.pathname)) names.add(document.title.replace(/ - YouTube$/, '').trim().toLowerCase());
  for (const n of document.querySelectorAll('body *')) {
    if (n.childElementCount || n.closest('#masthead-container, ytd-masthead, ytm-searchbox, form')) continue;
    const t = n.textContent.trim().toLowerCase();
    if (t && (names.has(t) || /(^|\s)@[\w.-]{3,}/.test(t))) mark(n);
  }
  // the channel's name and handles anywhere in the description
  const owner = (document.querySelector('ytd-video-owner-renderer #channel-name')?.innerText || '').trim().toLowerCase();
  const token = owner.replace(/[^a-z0-9]/g, '');
  for (const root of document.querySelectorAll('#description, ytd-text-inline-expander, ytm-expandable-video-description-body-renderer')) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
    for (let t; (t = w.nextNode());) { const s = t.textContent, flat = s.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (/@[\w.-]+/.test(s) || /https?:|www\./.test(s) || /Music:/.test(s) || (token.length > 3 && flat.includes(token))) hits.push(t); }
    for (const t of hits) { const sp = document.createElement('span'); mark(sp); t.parentNode.insertBefore(sp, t); sp.appendChild(t); }
    root.querySelectorAll('a').forEach(mark);
  }
  return document.querySelectorAll('[data-kw-blur]').length;
}"""


async def reach(page, how, name):
    """the state: scroll so lazy parts load, open the comments, or click controls by name with the skill's click"""
    done = []
    if how == "scroll":
        for _ in range(5):
            await page.mouse.wheel(0, 500)
            await page.wait_for_timeout(600)
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(SETTLE)
        done.append("scrolled through the first 2400 px and back, so the pictures load")
    elif how == "comments":
        for _ in range(8):
            await page.mouse.wheel(0, 600)
            await page.wait_for_timeout(700)
        await page.wait_for_selector("ytd-comment-thread-renderer", timeout=20000)
        await page.wait_for_timeout(SETTLE)
        await page.evaluate("window.scrollTo(0, 0)")
        await page.wait_for_timeout(SETTLE)
        n = await page.evaluate("document.querySelectorAll('ytd-comment-thread-renderer').length")
        done.append(f"scrolled until the comments load ({n} threads), then back to the top")
    elif how:
        for text in how:
            if not await click(page, text, SETTLE):
                raise RuntimeError(f'no visible control named "{text}"')
            done.append(f'after "{text}"')
    return done


SEEN = ("() => (document.title + ' ' + [...document.querySelectorAll('iframe')].map(f => f.src).join(' ') + ' '"
        " + (document.body ? document.body.innerText : '')).slice(0, 2000)")


async def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("out")
    ap.add_argument("shots")
    ap.add_argument("--mhtml-dir", help="the folder with the signed-in MHTML files (desktop)")
    ap.add_argument("--phone", action="store_true", help="390x844 on m.youtube.com, as a phone")
    a = ap.parse_args()
    os.makedirs(a.shots, exist_ok=True)
    rel = os.path.relpath(a.shots, os.path.dirname(os.path.abspath(a.out)))
    view = PHONE if a.phone else DESKTOP
    got = {}
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel="chrome", headless=True)
        if a.phone:
            context = await browser.new_context(viewport=view, device_scale_factor=1, is_mobile=True, has_touch=True,
                                                user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 "
                                                           "(KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1")
        else:
            context = await browser.new_context(viewport=view, device_scale_factor=1)
        for job in pages(a.phone):
            name, url, how = job[0], job[1], job[2]
            mhtml = job[3] if len(job) > 3 else None
            page = await context.new_page()
            try:
                if mhtml:
                    if not a.mhtml_dir:
                        raise RuntimeError("needs --mhtml-dir for the signed-in page " + mhtml)
                    await load(page, "file://" + os.path.abspath(os.path.join(a.mhtml_dir, mhtml)), SETTLE)
                else:
                    await load(page, url, SETTLE)
                if CHALLENGE.search(await page.evaluate(SEEN)):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                done = await reach(page, how, name)
                ads = await page.evaluate(UNADS, ADS)
                if ads:
                    done.append(f"removed {ads} ad slot(s) before measuring")
                if CHALLENGE.search(await page.evaluate(SEEN)):
                    raise RuntimeError("the page is a bot check or queue, not the page itself")
                got[name] = await page.evaluate(FACTS)
                got[name]["url"] = url   # never the MHTML's local path
                blurred = await page.evaluate(BLUR_ACCOUNT) if mhtml else await page.evaluate(BLUR_PUBLIC, VID)
                await page.wait_for_timeout(500)
                await shoot(page, os.path.join(a.shots, shot_name(name)), got[name])
                got[name]["shot"] = os.path.join(rel, shot_name(name))
                where = "signed-in MHTML" if mhtml else "live, signed out"
                print(f'{summary(name, got[name])}  title "{(await page.title())[:50]}"  {where}; '
                      + "; ".join(done) + f"  [blur: {blurred}]", flush=True)
            except Exception as e:
                got[name] = {"facts_version": 9, "url": url, "measurement_error": f"{type(e).__name__} {e}"[:200]}
                print(f"{name}: not measured: {got[name]['measurement_error']}", flush=True)
            await page.close()
        await browser.close()
    with open(a.out, "w") as fh:
        json.dump(got, fh, indent=1)
        fh.write("\n")


if __name__ == "__main__":
    asyncio.run(main())
