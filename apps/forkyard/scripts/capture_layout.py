#!/usr/bin/env python3
"""Measure the Forkyard layout pairs with pale-env:gui-layout-compare.

  python3 apps/forkyard/scripts/capture_layout.py OUT_DIR --side ref --width 390 --height 844
  python3 apps/forkyard/scripts/capture_layout.py OUT_DIR --side app --width 390 --height 844 --access "$ACCESS_URL"

Each page goes through layout_facts.measure unchanged. A page that fails to load, or that is answered with
an error or sign-in page, is tried again up to twice. A page that still fails stays in the output with its
measurement error, so the comparison reports an incomplete run.
"""
import argparse, asyncio, contextlib, io, json, os, re, sys
from urllib.parse import urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
BAD = re.compile(r'title "(Page not found|Sign in to GitHub|Too many requests|Rate limit|Server Error|Whoa there|Unicorn|[^"]*not found)', re.I)


async def run(facts, a, jobs):
    shots_dir = os.path.join(a.out, 'shots-' + a.side)
    os.makedirs(shots_dir, exist_ok=True)
    shots = (shots_dir, 'shots-' + a.side)
    got = {}
    todo = jobs
    for attempt in range(1, 4):
        if attempt > 1:
            print(f'retry {attempt - 1}: ' + ', '.join(n for n, _ in todo), flush=True)
            await asyncio.sleep(5 * attempt)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            res = await facts.measure(todo, a.width, a.height, 'chrome', a.settle_ms, a.access, {}, shots)
        log = buf.getvalue()
        print(log, end='', flush=True)
        bad = {line.split(':', 1)[0] for line in log.splitlines() if BAD.search(line)}
        for name, url in todo:
            if name in bad:
                res[name] = {'facts_version': 9, 'url': url, 'measurement_error': 'an error or sign-in page was served'}
            got[name] = res[name]
        todo = [(n, u) for n, u in todo if 'measurement_error' in got[n]]
        if not todo:
            break
    return {n: got[n] for n, _ in jobs}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--side', choices=['ref', 'app'], required=True)
    ap.add_argument('--width', type=int, required=True)
    ap.add_argument('--height', type=int, required=True)
    ap.add_argument('--settle-ms', type=int, default=2500)
    ap.add_argument('--access', help='access URL printed by serve-demo.cjs (app side)')
    ap.add_argument('--pairs', default=os.path.join(ROOT, 'apps/forkyard/evidence/layout/pairs.json'))
    ap.add_argument('--scripts', default=os.path.join(ROOT, 'skills/env/skills/gui-layout-compare/scripts'))
    ap.add_argument('--only', help='comma-separated pair names, for local checks')
    a = ap.parse_args()
    sys.dont_write_bytecode = True
    sys.path.insert(0, a.scripts)
    import layout_facts
    with open(a.pairs) as fh:
        pairs = json.load(fh)
    if a.only:
        pairs = [p for p in pairs if p['name'] in a.only.split(',')]
    if a.side == 'app':
        if not a.access:
            ap.error('--access is required for the app side')
        u = urlsplit(a.access)
        jobs = [(p['name'], f'{u.scheme}://{u.netloc}{p["app"]}') for p in pairs]
        out = 'candidate.json'
    else:
        jobs = [(p['name'], p['reference']) for p in pairs]
        out = 'reference.json'
    os.makedirs(a.out, exist_ok=True)
    got = asyncio.run(run(layout_facts, a, jobs))
    with open(os.path.join(a.out, out), 'w') as fh:
        json.dump(got, fh, indent=1)
    done = sum('measurement_error' not in f for f in got.values())
    print(f'{done} of {len(jobs)} pages measured -> {out}')
    sys.exit(0 if done == len(jobs) else 1)


if __name__ == '__main__':
    main()
