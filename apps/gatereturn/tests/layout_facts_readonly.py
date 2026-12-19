"""Run the gui-layout-compare skill's layout_facts.py unchanged, with two additions for GateReturn's evidence:

- Read-only originals: every browser context aborts requests to other hosts unless they are GET or HEAD, so a live
  original page (Delta's form) is only loaded, never written to (no form posts, no analytics beacons). Requests to the
  local Web Host (127.0.0.1, localhost) and file:// pages are untouched: the GateReturn pages call the Host with POST.
- The browser build that measured the pages, and the number of blocked requests, are printed for the evidence.

Usage: python tests/layout_facts_readonly.py SCRIPTS_DIR <the arguments of layout_facts.py>
"""
import os
import runpy
import sys
from urllib.parse import urlsplit

LOCAL = {"127.0.0.1", "localhost", "::1"}
blocked = []


def main():
    scripts = os.path.abspath(sys.argv[1])
    from playwright.async_api import Browser, BrowserType

    launch = BrowserType.launch
    new_context = Browser.new_context
    new_page = Browser.new_page

    async def guard(route):
        request = route.request
        parts = urlsplit(request.url)
        if parts.scheme in ("http", "https") and parts.hostname not in LOCAL and request.method not in ("GET", "HEAD"):
            blocked.append(request.method + " " + parts.scheme + "://" + (parts.hostname or "") + parts.path)
            await route.abort()
        else:
            await route.continue_()

    async def launch_logged(self, *args, **kwargs):
        browser = await launch(self, *args, **kwargs)
        print("browser: " + self.name + " " + browser.version, flush=True)
        return browser

    async def context_guarded(self, *args, **kwargs):
        context = await new_context(self, *args, **kwargs)
        await context.route("**/*", guard)
        return context

    async def page_guarded(self, *args, **kwargs):
        # Browser.new_page makes a context owned by the page; make the same through the guarded context instead.
        context = await context_guarded(self, *args, **kwargs)
        return await context.new_page()

    BrowserType.launch = launch_logged
    Browser.new_context = context_guarded
    Browser.new_page = page_guarded

    sys.argv = [os.path.join(scripts, "layout_facts.py")] + sys.argv[2:]
    sys.path.insert(0, scripts)
    try:
        runpy.run_path(sys.argv[0], run_name="__main__")
    finally:
        print("blocked non-GET requests to other hosts: " + str(len(blocked))
              + ("" if not blocked else " (" + ", ".join(sorted(set(blocked)))[:600] + ")"), flush=True)


if __name__ == "__main__":
    main()
