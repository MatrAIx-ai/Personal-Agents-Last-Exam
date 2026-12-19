"""Run with the pinned Playwright dependency; CI requires these real-browser regressions."""
import asyncio
import contextlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'skills/env/skills/gui-layout-compare/scripts'))
from playwright.async_api import async_playwright
from layout_compare import evaluate
from layout_facts import FACTS, measure


def page_html(style='', inner_style=''):
    paragraphs = ''.join(f'<p>Article paragraph {i} has enough text to measure its layout.</p>' for i in range(18))
    return ('<!doctype html><style>body{margin:0}main{padding:40px}p{font:16px Arial;margin:10px 0}</style>'
            f'<main style="{style}"><section style="{inner_style}">{paragraphs}</section></main>')


class BlockPages(BaseHTTPRequestHandler):
    """/forbidden: an ordinary article served with status 403; /framed: a page whose only content is a challenge
    iframe (served from a path named after the challenge host, so the check needs no outside network)"""
    def do_GET(self):
        pages = {'/forbidden': (403, page_html()),
                 '/framed': (200, '<!doctype html><title>example.com</title>'
                                  '<iframe src="/geo.captcha-delivery.com/captcha" width="400" height="300"></iframe>'),
                 '/geo.captcha-delivery.com/captcha': (200, '<!doctype html><p></p>'),
                 '/incapsula': (200, '<!doctype html><title></title>'
                                     '<iframe src="/_Incapsula_Resource?SWUDNSAI=31" width="400" height="300"></iframe>'),
                 '/_Incapsula_Resource?SWUDNSAI=31': (200, '<!doctype html><p></p>')}
        status, body = pages.get(self.path, (404, ''))
        self.send_response(status)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.end_headers()
        self.wfile.write(body.encode())

    def log_message(self, *args):
        pass


class BrowserChecks(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.playwright = await async_playwright().start()
        channel = os.environ.get('LAYOUT_BROWSER_CHANNEL', 'chromium')
        self.launch = {'channel': channel} if channel != 'chromium' else {}
        self.browser = await self.playwright.chromium.launch(headless=True, **self.launch)
        self.page = await self.browser.new_page(viewport={'width': 1336, 'height': 950})

    async def asyncTearDown(self):
        await self.browser.close()
        await self.playwright.stop()

    async def get_facts(self, html):
        await self.page.set_content(html)
        return await self.page.evaluate(FACTS)

    async def test_transparent_ancestors_produce_blank_candidate_score(self):
        reference = await self.get_facts(page_html())
        for style, inner in [('opacity:0', ''), ('opacity:.2', 'opacity:.2')]:
            with self.subTest(style=style, inner=inner):
                candidate = await self.get_facts(page_html(style, inner))
                self.assertIsNone(candidate['content'])
                self.assertIsNone(candidate['cards'])
                self.assertIsNone(candidate['rows'])
                report, summary = evaluate({'page': reference}, {'page': candidate})
                self.assertEqual(report['page']['score'], 0)
                self.assertEqual(summary['status'], 'fail')

    async def test_visible_override_of_visibility_hidden_still_counts(self):
        reference = await self.get_facts(page_html())
        candidate = await self.get_facts(page_html('visibility:hidden', 'visibility:visible'))
        self.assertEqual(candidate['content'], reference['content'])
        self.assertEqual(evaluate({'page': reference}, {'page': candidate})[1]['average'], 1)

    async def test_capture_keeps_failed_pages_and_noncolliding_screenshots(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory); shots = root / 'shots'; shots.mkdir()
            url = 'data:text/html,' + quote(page_html())
            jobs = [('checkout/confirmation', url), ('checkout:confirmation', url),
                    ('load-failure', (root / 'not-present.html').as_uri()),
                    ('click-failure', url), ('bot-check', 'data:text/html,<title>Verify you are human</title>')]
            channel = 'chrome' if self.launch.get('channel') == 'chrome' else 'chromium'
            with contextlib.redirect_stdout(io.StringIO()):
                result = await measure(jobs, 1336, 950, channel, 0,
                                       clicks={'click-failure': ['Missing control']}, shots=(str(shots), 'shots'))
            self.assertEqual(set(result), {name for name, _ in jobs})
            for name in ['load-failure', 'click-failure', 'bot-check']:
                self.assertIn('measurement_error', result[name])
            image_paths = [result[name]['shot'] for name in ['checkout/confirmation', 'checkout:confirmation']]
            self.assertEqual(len(set(image_paths)), 2)
            for relative in image_paths:
                self.assertTrue((root / relative).read_bytes().startswith(b'\xff\xd8'))
            _, summary = evaluate(result, json.loads(json.dumps(result)))
            self.assertEqual(summary['expected_pairs'], 5)
            self.assertEqual(summary['scored_pages'], 2)
            self.assertEqual(summary['status'], 'incomplete')

    async def test_error_status_and_framed_challenge_are_not_measured(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), BlockPages)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            base = f'http://127.0.0.1:{server.server_address[1]}'
            jobs = [('forbidden', base + '/forbidden'), ('framed', base + '/framed'), ('incapsula', base + '/incapsula'),
                    ('forbidden-click', base + '/forbidden')]
            channel = 'chrome' if self.launch.get('channel') == 'chrome' else 'chromium'
            with contextlib.redirect_stdout(io.StringIO()):
                result = await measure(jobs, 1336, 950, channel, 0, clicks={'forbidden-click': ['Missing control']})
        finally:
            await asyncio.to_thread(server.shutdown)
            server.server_close()
        self.assertEqual(result['forbidden']['measurement_error'], 'the page answered HTTP 403, not the page itself')
        self.assertEqual(result['framed']['measurement_error'], 'the page is a bot check or queue, not the page itself')
        self.assertEqual(result['incapsula']['measurement_error'], 'the page is a bot check or queue, not the page itself')
        # the status is reported before --click looks for controls the block page does not have
        self.assertEqual(result['forbidden-click']['measurement_error'],
                         'the page answered HTTP 403, not the page itself')


if __name__ == '__main__':
    unittest.main(verbosity=2)
