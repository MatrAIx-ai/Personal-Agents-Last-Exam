#!/usr/bin/env python3
"""Log out of Visitwise by clicks, so that the next page is the one a visitor sees: python3 log-out.py ACCESS_URL

The reference pages were saved by somebody who was not signed in. measure.sh measures the home page a second time after
this. The state is the App's: it stays logged out for the run. Needs Playwright for Python."""
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1920, "height": 1080})
    page.goto(sys.argv[1])
    page.wait_for_selector('body[data-ready="true"]')
    page.locator("header .menu-btn:visible").last.click()
    page.get_by_role("menuitem", name="Sign out").click()
    page.get_by_role("link", name="Sign up").first.wait_for(timeout=20000)
    b.close()
