#!/usr/bin/env python3
"""Measure the YouTube reference pages for Kitewatch's layout comparison, with the skill's own FACTS, load, click, shoot
and shot_name (capture/skill.py), in installed Google Chrome, and write the facts in layout_facts.py's JSON shape.

    python3 youtube.py OUT.json SHOTS_DIR --mhtml-dir DIR          # desktop, 1360x900
    python3 youtube.py OUT.json SHOTS_DIR --phone --mhtml-dir DIR  # phone, 390x844, m.youtube.com
    python3 youtube.py OUT.json SHOTS_DIR ... --only home,history  # only these pages (merge_facts.py adds them to a facts file)

Pages:
- Public pages, signed out, live: search results, the channel's Videos tab, the watch page (as it opens, with its
  transcript open, and with its comments loaded) and a public playlist of the same channel.
- Signed-in pages, from MHTML files saved by hand in the contributor's Brave browser (Chromium), "Webpage, Single File"
  (Brave's ad blocking may have removed ad slots before the save; ADS below removes any that remain):
  - desktop: Home, All subscriptions, the Home feed with the bell's Notifications panel open (notifications.mhtml; it was the You page, /feed/you, until 2026-12-05), History, Playlists and Watch later;
  - phone: Home, All subscriptions, History, Playlists and Watch later of YouTube's phone site (m.youtube.com, which
    `?app=m&persist_app=1` serves in a normal tab), rendered at 390x844. The phone site has no notifications to measure: no bell, and
    m.youtube.com/feed/notifications opens an empty page.
  The MHTML files stay outside the repository (--mhtml-dir); OUT.json names each page by its YouTube URL instead of
  the file's local path (for a phone page, the address it was saved from, without its query).

Before the facts are taken, ad slots are removed from the page, so that no measured block is an ad. After the facts,
and only for the picture, the page is blurred:
- signed-in pages: everything the account shows, so that no history, subscription, playlist, notification, name or
  picture of the account can be read: every picture and the account's avatar, menu and logo at 20 px, and every text
  at 8 px or more (about 0.6 of its type size), except YouTube's own interface words (INTERFACE, matched whole: menu
  entries, buttons, headings such as "Watch history") and the search box, which stay readable;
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

sys.dont_write_bytecode = True   # no __pycache__ in the package: it would change the package hash

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from skill import FACTS, CHALLENGE, load, click, shoot, shot_name, summary, DESKTOP, PHONE, SETTLE  # noqa: E402
from playwright.async_api import async_playwright  # noqa: E402

VID = "zsIf7zoJEiA"
CHANNEL = "@zumkellerwoodshop4224"
PLAYLIST = "PLXaKa7Ze0T9edURMa-qs6_ahdYfEiXbfE"   # a public playlist of the channel that holds the watched video
QUERY = "card+scraper+sharpening"


# No phone notifications page: the phone site has no bell, and m.youtube.com/feed/notifications opens an empty page.
PHONE_SIGNED_IN = [("home", "/", "phone-home.mhtml"), ("subscriptions", "/feed/channels", "phone-subscriptions.mhtml"),
                   ("history", "/feed/history", "phone-history.mhtml"), ("playlists", "/feed/playlists", "phone-playlists.mhtml"),
                   ("watch-later", "/playlist?list=WL", "phone-watch-later.mhtml")]


def saved_url(path):
    """the YouTube address a saved page came from (MHTML's Snapshot-Content-Location), without a query except Watch later's"""
    with open(path, "rb") as fh:
        head = fh.read(4000).decode("latin-1")
    m = re.search(r"Snapshot-Content-Location: (https://(?:www|m)\.youtube\.com/\S*)", head)
    if not m:
        return None
    u = m.group(1)
    return u if u.endswith("/playlist?list=WL") else re.sub(r"[?#].*$", "", u)


def pages(phone):
    w = "https://m.youtube.com" if phone else "https://www.youtube.com"
    public = [("search", w + "/results?search_query=" + QUERY, "scroll"),
              ("channel", w + "/" + CHANNEL + "/videos", "scroll"),
              ("watch", w + "/watch?v=" + VID, [])]
    if phone:
        # the signed-in phone pages: YouTube's phone site, saved by the contributor (m.youtube.com, served by ?app=m&persist_app=1)
        return (public + [("playlist", w + "/playlist?list=" + PLAYLIST, "scroll")]
                + [(n, w + u, None, f) for n, u, f in PHONE_SIGNED_IN])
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

# A signed-in page: everything the account shows is blurred (pictures at 20 px, texts at 8 px or 0.6 of their size if larger): the history, the
# subscriptions, the playlists, the notifications, the account's name, picture and logo. YouTube's own interface text
# (its menus, buttons, tabs, chips and headings: the words in INTERFACE, exactly) stays readable, as the blur rule asks.
INTERFACE = ["Home", "Shorts", "Subscriptions", "You", "History", "Playlists", "Your videos", "Watch later", "Liked videos", "Downloads",
             "Your clips", "Your courses", "Your movies & TV", "Explore", "Trending", "Shopping", "Music", "Movies & TV", "Movies", "Live", "Gaming",
             "News", "Sports", "Courses", "Learning", "Fashion & Beauty", "Podcasts", "Playables", "More from YouTube", "YouTube Premium",
             "YouTube Studio", "YouTube Music", "YouTube Kids", "YouTube TV", "Settings", "Report history", "Help", "Send feedback", "Show more",
             "Show less", "All", "Videos", "Posts", "Today", "Yesterday", "This week", "This month", "Older", "Watch history", "Search watch history",
             "Clear all watch history", "Pause watch history", "Turn on watch history", "Manage all history", "Comments", "Community posts",
             "Live chat", "Manage all activity", "All subscriptions", "Most relevant", "New activity", "A-Z", "Subscribed", "Notifications",
             "View all", "Play all", "Shuffle", "Sort", "Sort by", "Recently added", "Date added (newest)", "Date added (oldest)", "Most popular",
             "Date published (newest)", "Date published (oldest)", "Private", "Public", "Unlisted", "Playlist", "Edit", "Share", "Download",
             "Mixes", "Recently watched", "Saved", "Created by you", "Liked", "Your channel", "Search", "Cancel", "Pause", "Save", "New playlist",
             "Create", "Manage", "Library", "Account", "Following", "Recent", "Search or ask a question", "Ask", "Explore more topics",
             "Watch history is off", "Your watch history is off", "Your watch history is paused", "Turn on", "Manage history",
             "Watch history isn't viewable when signed out."]
BLUR_ACCOUNT = r"""(words) => {
  const keep = new Set(words);
  const st = document.createElement('style');
  // the account's picture, menu and logo (a Premium logo shows the account's subscription), and every picture
  st.textContent = '#masthead #end, #avatar-btn, ytd-topbar-logo-renderer, #masthead #logo, ytd-notification-topbar-button-renderer, #country-code,'
    + ' ytm-topbar-menu-button-renderer, .mobile-topbar-header-endpoint, ytm-home-logo {filter: blur(20px) !important}'
    + ' img, yt-img-shadow, yt-image, yt-avatar-shape, yt-thumbnail-view-model, ytm-thumbnail-cover, .video-thumbnail-container-large, .compact-media-item-image,'
    + ' [style*="background-image"] {filter: blur(20px) !important}';
  document.head.appendChild(st);
  // every text on the page but YouTube's own interface words (matched whole) and the search box
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), parents = new Set();
  for (let n; (n = walk.nextNode());) if (n.data.trim() && n.parentElement) parents.add(n.parentElement);
  let blurred = 0, kept = 0;
  for (const p of parents) {
    if (p.closest('style, script, #masthead #search, ytd-searchbox, ytm-searchbox, form[role=search]')) continue;
    const t = p.textContent.replace(/\s+/g, ' ').trim();
    if (keep.has(t)) { kept++; continue; }
    // the blur grows with the type: 8 px for body text, about 0.6 of the size for headings (a 36 px name gets 22 px)
    const px = Math.max(8, Math.ceil(parseFloat(getComputedStyle(p).fontSize || '14') * 0.6));
    p.style.setProperty('filter', 'blur(' + px + 'px)', 'important'); blurred++;
  }
  return {blurred, kept};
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
    ap.add_argument("--mhtml-dir", help="the folder with the signed-in MHTML files (desktop, and phone-*.mhtml from the phone site)")
    ap.add_argument("--only", help="measure only these pages (names, comma-separated); with merge_facts.py they join an existing facts file")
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
        only = set(a.only.split(",")) if a.only else None
        for job in pages(a.phone):
            name, url, how = job[0], job[1], job[2]
            if only is not None and name not in only:
                continue
            mhtml = job[3] if len(job) > 3 else None
            page = await context.new_page()
            try:
                if mhtml:
                    if not a.mhtml_dir:
                        raise RuntimeError("needs --mhtml-dir for the signed-in page " + mhtml)
                    path = os.path.join(a.mhtml_dir, mhtml)
                    if a.phone:   # the address the phone page was saved from (never the local file); desktop pages keep their listed address
                        url = saved_url(path) or url
                    await load(page, "file://" + os.path.abspath(path), SETTLE)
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
                blurred = await page.evaluate(BLUR_ACCOUNT, INTERFACE) if mhtml else await page.evaluate(BLUR_PUBLIC, VID)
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
