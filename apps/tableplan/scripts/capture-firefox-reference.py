"""Capture live public ezCater menu/configuration with Firefox + geckodriver.

Usage: python3 capture-firefox-reference.py OUTPUT_DIRECTORY
Requires Firefox, geckodriver on PATH; saves outside the repository.
No account sign-in, cart mutation, purchase or order changes are performed.
Uses one session, waits 60/90/120 seconds, and performs at most two refreshes.
"""
import base64
import json
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
import runpy

ROOT = Path(__file__).resolve().parents[3]
URL = 'https://www.ezcater.com/catering/meal-new-york'


def main():
    if len(sys.argv) != 2 or sys.argv[1] == '--help':
        print(__doc__)
        return
    out = Path(sys.argv[1]).resolve()
    if out == ROOT or ROOT in out.parents:
        raise ValueError('Capture to a directory outside the repository.')
    out.mkdir(parents=True, exist_ok=False, mode=0o700)
    driver = shutil.which('geckodriver')
    if not driver:
        raise RuntimeError('Install geckodriver and add it to PATH.')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    log = (out / 'geckodriver.log').open('w')
    process = subprocess.Popen([driver, '--host', '127.0.0.1', '--port', str(port)], stdout=log, stderr=log)
    session = None
    attempts = []
    reference = {name: {'facts_version': 9, 'url': URL, 'measurement_error': 'Not captured by this public-page run.'}
                 for name in ['menu', 'draft', 'quote', 'orders', 'detail', 'amendment', 'cancellation']}

    def call(method, route, data=None):
        request = urllib.request.Request(f'http://127.0.0.1:{port}' + route,
            data=None if data is None else json.dumps(data).encode(),
            headers={'Content-Type': 'application/json'}, method=method)
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                value = json.load(response)['value']
        except urllib.error.HTTPError as error:
            value = json.load(error)['value']
        if isinstance(value, dict) and value.get('error'):
            raise RuntimeError(value.get('message', value['error']))
        return value

    def js(code):
        return call('POST', session + '/execute/sync', {'script': code, 'args': []})

    def navigate(suffix, data):
        try:
            call('POST', session + suffix, data)
        except RuntimeError as error:
            if 'Navigation timed out' not in str(error):
                raise
            # A navigation timeout can leave a usable page or a challenge.
            # Observe the existing document after the normal waiting period.
            attempts.append({'navigation_timeout': True, 'operation': suffix})

    def settle():
        # A DOM observation does not initiate another navigation. Keep the
        # same profile and allow the site to finish before retrying slowly.
        for number, delay in enumerate((60, 90, 120), 1):
            print(f'Waiting {delay}s in the same Firefox session (attempt {number}/3)', flush=True)
            for _ in range(delay // 30):
                time.sleep(30)
            state = js('return {title:document.title, '
                       'challenge:/just a moment|performing security verification|verify you are human/i.test(document.title+document.body.innerText.slice(0,600)), '
                       'ready:document.fonts.status === "loaded" && '
                       'getComputedStyle(document.body).fontFamily.toLowerCase().indexOf("times") < 0 && getComputedStyle(document.body).fontFamily !== "serif" && '
                       '[...document.querySelectorAll("button")].some(b => b.innerText === "Edit")}')
            attempts.append(dict(state, attempt=number, waited_seconds=delay,
                observed_at=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())))
            print(json.dumps(attempts[-1]), flush=True)
            if state['ready'] and not state['challenge']:
                return
            if number < 3:
                navigate('/refresh', {})
        raise RuntimeError('Styled interactive menu unavailable after three spaced observations and at most two normal refreshes.')

    def capture(name):
        for _ in range(4):
            d = js('return {w:innerWidth,h:innerHeight,ow:outerWidth,oh:outerHeight}')
            if (d['w'], d['h']) == (1280, 900):
                break
            call('POST', session + '/window/rect', {'width': d['ow'] + 1280 - d['w'], 'height': d['oh'] + 900 - d['h']})
            time.sleep(1)
        assert js('return innerWidth===1280 && innerHeight===900'), 'Viewport mismatch'
        assert 'Just a moment' not in js('return document.title'), 'Access challenge'
        facts_code = runpy.run_path(str(ROOT / 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py'))['FACTS']
        facts = js('return (' + facts_code + ')();')
        # These states use an inner scroll container. Do not silently capture
        # only the viewport if a future site release changes that structure.
        assert facts['scroll_h'] == 900, 'Page scrolling changed; full-page capture required'
        file = name + '.png'
        (out / file).write_bytes(base64.b64decode(call('GET', session + '/screenshot')))
        reference[name] = dict(facts, shot=file, title=js('return document.title'),
            browser='Firefox ' + version, viewport_height=900,
            captured_at=time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()))

    try:
        for _ in range(50):
            try:
                call('GET', '/status')
                break
            except Exception:
                time.sleep(.2)
        created = call('POST', '/session', {'capabilities': {'alwaysMatch': {
            'browserName': 'firefox', 'pageLoadStrategy': 'eager',
            'moz:firefoxOptions': {'args': ['-headless']}}}})
        session = '/session/' + created['sessionId']
        version = created['capabilities']['browserVersion']
        call('POST', session + '/timeouts', {'pageLoad': 45000, 'script': 30000})
        navigate('/url', {'url': URL})
        settle()
        capture('menu')
        js('const b=[...document.querySelectorAll("button")].find(b=>b.innerText==="Edit" && b.getBoundingClientRect().width>0); b.click(); return true')
        time.sleep(2)
        assert js('return [...document.querySelectorAll("[role=dialog]")].some(d=>d.innerText.includes("Add event details"))'), 'Wrong draft state'
        capture('draft')
    except Exception as error:
        for name in ('menu', 'draft'):
            if 'measurement_error' in reference[name]:
                reference[name]['measurement_error'] = str(error)
        raise
    finally:
        (out / 'attempts.json').write_text(json.dumps(attempts, indent=2) + '\n')
        (out / 'reference.json').write_text(json.dumps(reference, indent=2) + '\n')
        if session:
            try:
                call('DELETE', session)
            except Exception:
                pass
        process.terminate()
        try:
            process.wait(10)
        except subprocess.TimeoutExpired:
            process.kill()
        log.close()
    print('Captured menu and draft; five remaining states are explicitly unscored.')


if __name__ == '__main__':
    main()
