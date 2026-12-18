#!/usr/bin/env python3
"""Copy a successful clean-room run into review evidence and index its captures."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]
LABELS = {
    '01-select': 'Open the rider page and inspect pickup/destination selection.',
    '02-quote': 'Click Search (Try again first on retry). Check the $12.23 UberX / standard quote and fare breakdown.',
    'requested-after-reload': 'Click Confirm ride and reload; the same requested trip persists without a duplicate booking.',
    '03-matched': 'Trusted Infra injects a match event; browser polling displays matched.',
    '04-in-progress': 'Trusted Infra advances the trip to its start; the browser displays in_progress.',
    'unavailable': 'Inject unavailable while supply is absent; the first attempt has no receipt and supports Try again.',
    '04-cancel-preview': 'Click Cancel ride; show the applicable free or $5.00 cancellation charge for confirmation.',
    'stale-cancel-rejected': 'Cross the free-cancellation deadline while its dialog is open; stale confirmation is rejected and receipt count remains zero.',
    '05-receipt': 'Complete the trip or confirm cancellation; check the terminal status and backend receipt amount.',
    '06-activity': 'Click Activity and reload; the history retains the actual trips.',
    '07-mobile': 'Open a receipt from history and switch to 390×844; check for horizontal overflow.',
    'unselected-destination-rejected': 'Enter an unknown destination and submit after polling; show an error without generating a quote.',
    '08-pilot-destination': 'Search for and select a third destination, then request a quote; the map and quote match the directed route.',
}


def read(path):
    return json.loads(path.read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', required=True, type=Path)
    parser.add_argument('--label', required=True, help='Directory name under runs/, e.g. 2026-12-14')
    parser.add_argument('--failed-run', action='append', type=Path, default=[])
    args = parser.parse_args()
    if not args.label or any(c not in '0123456789abcdefghijklmnopqrstuvwxyz-_' for c in args.label):
        raise ValueError('Use a simple directory label')
    report = read(args.run / 'clean-room-report.json')
    if not report['passed'] or not all(s['status'] == 'passed' for s in report['stages']):
        raise ValueError('Only a successful run can become the current evidence')
    manifest = read(args.run / 'source-manifest.json')
    assert sha(args.run / 'source-manifest.json') == report['source_manifest_sha256']
    for name, expected in manifest['files'].items():
        assert sha(REPO / name) == expected, 'Working payload differs from tested payload: ' + name
    destination = HERE / 'runs' / args.label
    shutil.copytree(args.run, destination)  # Refuse to overwrite a published run.
    for index, attempt in enumerate(args.failed_run, 1):
        assert read(attempt / 'clean-room-report.json')['passed'] is False
        shutil.copytree(attempt, destination / 'attempts' / str(index))
    prefix = destination.relative_to(HERE).as_posix()
    lines = ['# Ordered implementation workflow evidence', '',
             'All screenshots show the local simulator, not the original Uber product. The browser performs rider interactions; trusted Infra supplies virtual time and driver events. This is not a model-agent rollout.', '',
             f'App {manifest["app_version"]}; public base `{manifest["public_base_revision"]}`; runnable payload SHA-256 `{manifest["payload_sha256"]}`.', '',
             f'Each capture records its viewport, virtual time, version, trips, and receipt summary in the [pilot report]({prefix}/artifacts/browser/pilot-report.json) or [smoke report]({prefix}/artifacts/browser/report.json).', '',
             'Each state.json contains final synthetic business records read through Infra; Web Host access tokens are not copied. Sequence numbers preserve separate images before and after retries so that the second quote does not overwrite the first.', '']
    images = 0
    for filename, title in [('pilot-report.json', '68-place pilot'), ('report.json', 'Two-place smoke fixture')]:
        browser = read(destination / 'artifacts/browser' / filename)
        lines.extend([f'## {title}', '', f'Chromium `{browser["browser"]}`; captured at `{browser["captured_at"]}`; runtime `{browser["runtime_version"]}`.', ''])
        for scenario in browser['scenarios']:
            state_link = prefix + '/artifacts/browser/' + scenario['state_file']
            lines.extend([f'### {scenario["id"]}', '',
                          f'Run `{scenario["run_id"]}`, synthetic account `{scenario["account_id"]}`; [final state, quotes, trips, and receipts]({state_link}).', '',
                          f'Final statuses: `{scenario["statuses"]}`; receipts in cents: `{scenario["receipts_cents"]}`; browser errors: 0; non-local network requests: 0; direct Infra administration request: HTTP {scenario["infra_request_http_status"]}.', '',
                          '| Sequence | Action and expected result | Screenshot / observed status | Virtual time / state version | Viewport |',
                          '| --- | --- | --- | --- | --- |'])
            for cap in scenario['captures']:
                assert (destination / 'artifacts/browser' / cap['file']).is_file()
                state = ', '.join(t['id'] + ': ' + t['status'] for t in cap['trips']) or 'No trips yet'
                version = f"{cap['version']['epoch']}:{cap['version']['revision']}"
                viewport = f"{cap['viewport']['width']}×{cap['viewport']['height']}"
                lines.append(f"| {cap['sequence']} | {LABELS[cap['label']]} | [Open]({prefix}/artifacts/browser/{cap['file']}); {state} | {cap['virtual_now']} / {version} | {viewport} |")
                images += 1
            lines.append('')
    lines.extend(['## Documented launcher', '',
                  f'The [launcher report]({prefix}/artifacts/browser/launcher-report.json) verifies the documented launch command, independent automatic Infra driver, 68-place seed, completed trip, and $12.23 receipt.', '',
                  f'- [Desktop completion]({prefix}/artifacts/browser/launcher-completed.png)',
                  f'- [Mobile completion]({prefix}/artifacts/browser/launcher-mobile.png)', ''])
    history_report = destination / 'artifacts/history/report.json'
    if history_report.exists():
        history = read(history_report)
        assert history['passed']
        lines.extend(['## Historical rider activity', '',
                      f"The [history report]({prefix}/artifacts/history/report.json) records {len(history['checks'])} checks using real MCP processes, documented import/reset commands, and the browser launcher. The dataset contains 336 trips, 336 quotes, and 312 receipts, all synthetic.", '',
                      f"[Restored baseline records]({prefix}/artifacts/history/restored-state.json) show the state after a new ride was completed and then reset.", '',
                      '| Step | Observed workflow | Capture | Viewport |', '| --- | --- | --- | --- |'])
        descriptions = ['Open Activity with 336 imported trips and paginated results.', 'Filter October 2025 completed trips: 10 trips, $112.94; GUI and MCP agree.', 'Open a historical receipt and match its ID and amount to MCP.', 'Read the same receipt on mobile without horizontal overflow.', 'Search for a nonexistent place and observe an explicit empty result.', 'Book and complete a new ride on top of the imported history.', 'Reset through Infra and observe restoration of 336 trips and 312 receipts.']
        for index, (cap, description) in enumerate(zip(history['captures'], descriptions), 1):
            assert (destination / 'artifacts/history' / cap['file']).is_file()
            viewport = str(cap['viewport']['width']) + '×' + str(cap['viewport']['height'])
            lines.append(f"| {index} | {description} | [Open]({prefix}/artifacts/history/{cap['file']}) | {viewport} |")
        lines.append('')
    city_report = destination / 'artifacts/cities/report.json'
    if city_report.exists():
        city_data = read(city_report)
        assert city_data['passed']
        lines.extend(['## Additional city pilots', '', f'[Multi-city integration report]({prefix}/artifacts/cities/report.json). Each city is launched with its own map, timezone and historical baseline; browser booking, MCP receipts, history filtering, reset, and cross-city run protection are checked.', ''])
        for city in city_data['cities']:
            lines.extend([f"### {city['id']}", '', f"{city['locations']} places, {city['routes']} directed routes, {len(city['checks'])} checks.", ''])
            for cap in city['captures']:
                assert (destination / 'artifacts/cities' / cap['file']).is_file()
                lines.append(f"- [{cap['label']}]({prefix}/artifacts/cities/{cap['file']})")
            lines.append('')
    matrix_report = destination / 'artifacts/city-scenarios/report.json'
    if matrix_report.exists():
        matrix = read(matrix_report)
        city_ids = ['chicago', 'new-york', 'los-angeles', 'san-francisco', 'seattle']
        scenario_ids = ['completed', 'free-cancellation', 'paid-cancellation', 'unavailable-retry']
        expected = {(city, scenario) for city in city_ids for scenario in scenario_ids}
        assert matrix['passed'] and matrix['passed_cases'] == 20 and matrix['passed_replays'] == 40
        assert len(matrix['cases']) == 20 and {(c['city_id'], c['scenario']) for c in matrix['cases']} == expected
        matrix_lines = ['# Five-city × four-scenario acceptance', '',
                        f"App {manifest['app_version']}; payload SHA-256 `{manifest['payload_sha256']}`.", '',
                        f"[Machine-readable report]({prefix}/artifacts/city-scenarios/report.json). All 20 combinations passed twice: 40 browser executions, with identical complete business data and virtual time after reset. Captures show the first execution; both executions retain their independently observed business records and state hashes.", '',
                        'The documented launcher runs the actual automatic Infra driver. Rider mutations use page controls; an independent Agent MCP client checks trips, quotes and receipts. Each run starts with an empty-history city pilot. Existing history suites separately cover populated accounts. The matrix exercises one selected route per city; route-integrity checks separately cover the complete published route tables.', '',
                        '| City | Scenario | Result | Receipt USD | First execution | Reset replay |',
                        '| --- | --- | --- | ---: | --- | --- |']
        for case in matrix['cases']:
            assert case['passed'] and case['reset_replay_identical'] and len(case['replays']) == 2
            first, second = case['replays']
            assert first['passed'] and second['passed']
            assert first['final_data_sha256'] == second['final_data_sha256']
            assert first['virtual_now'] == second['virtual_now']
            for replay in case['replays']:
                state = read(destination / 'artifacts/city-scenarios' / replay['state_file'])
                assert state['final_data_sha256'] == replay['final_data_sha256']
                assert state['virtual_now'] == replay['virtual_now']
                assert all((destination / 'artifacts/city-scenarios' / cap['file']).is_file() for cap in replay['captures'])
            matrix_lines.append(f"| {case['city_id']} | {case['scenario']} | Passed; identical replay | {first['receipt_cents']/100:.2f} | [Records]({prefix}/artifacts/city-scenarios/{first['state_file']}) | [Records]({prefix}/artifacts/city-scenarios/{second['state_file']}) |")
        matrix_lines.extend(['', '## Ordered browser captures', '',
                             'Normal and retry receipts preserve the accepted city-route quote. Free cancellation is checked exactly at matched + 120 seconds; paid cancellation at +121 seconds requires explicit $5.00 consent. The unavailable attempt has no receipt and remains uncharged. Completed cases retry a deliberately lost booking response without duplicate trips or charges.', ''])
        for case in matrix['cases']:
            matrix_lines.extend([f"### {case['city_id']} / {case['scenario']}", '',
                                 f"Selected endpoints: `{case['origin_id']}` → `{case['destination_id']}`. Run `{case['run_id']}`.", '',
                                 '| Capture | Virtual time | Viewport |', '| --- | --- | --- |'])
            for cap in case['replays'][0]['captures']:
                matrix_lines.append(f"| [{cap['label']}]({prefix}/artifacts/city-scenarios/{cap['file']}) | {cap['virtual_now']} | {cap['viewport']['width']}×{cap['viewport']['height']} |")
            matrix_lines.append('')
        matrix_lines.extend(['## Reproduce', '', '```sh', 'node apps/uber/tests/city-scenarios.cjs', '```', '',
                             'This is technical acceptance of the four simulated workflows, not full Uber parity, real curb approval, historical realism approval, or final maintainer acceptance. See [scope differences](SCOPE.md).'])
        (HERE / 'MATRIX.md').write_text('\n'.join(matrix_lines) + '\n')
        lines.extend(['## Five-city × four-scenario acceptance', '',
                      '[Matrix, both reset-replay records, and ordered screenshots](MATRIX.md): 20 combinations, 40 successful browser executions through the actual launcher and automatic driver.', ''])
    web_path = destination / 'artifacts/web-pages/report.json'
    if web_path.exists():
        web = read(web_path)
        assert web['passed']
        lines.extend(['## Rider web pages and interactions', '',
                      f"[Page acceptance report]({prefix}/artifacts/web-pages/report.json): {len(web['checks'])} checks, Chromium {web['browser']}. Original-page comparison and access gaps are indexed in [references](references/README.md).", '',
                      '| Sequence | Local page / interaction | Viewport |', '| --- | --- | --- |'])
        for index, cap in enumerate(web['captures'], 1):
            assert (destination / 'artifacts/web-pages' / cap['file']).is_file()
            lines.append(f"| {index} | [{cap['label']}]({prefix}/artifacts/web-pages/{cap['file']}) | {cap['viewport']['width']}×{cap['viewport']['height']} |")
        lines.append('')
    booking_path = destination / 'artifacts/booking/report.json'
    if booking_path.exists():
        booking = read(booking_path)
        assert booking['passed'] and all(c['passed'] for c in booking['cities'])
        lines.extend(['## Reservations and guest rides', '',
                      f"[Five-city browser/MCP/reset report]({prefix}/artifacts/booking/report.json). See [booking rules](../BOOKING.md).", ''])
        for city in booking['cities']:
            lines.extend([f"### {city['city']}", '', f"{len(city['checks'])} checks passed; reserved guest completion repeated identically after reset, reserved self cancellation, and immediate guest cancellation.", ''])
            for file in city['captures']:
                assert (destination / 'artifacts/booking' / file).is_file()
                lines.append(f'- [Local {file}]({prefix}/artifacts/booking/{file})')
            for replay in range(2):
                file = city['city'] + '-replay-' + str(replay) + '.json'
                assert (destination / 'artifacts/booking' / file).is_file()
                lines.append(f'- [Replay {replay + 1} state]({prefix}/artifacts/booking/{file})')
            lines.append('')
    requirements_path = destination / 'artifacts/requirements/report.json'
    if requirements_path.exists():
        requirements = read(requirements_path)
        assert requirements['passed'] and all(c['passed'] for c in requirements['cities'])
        lines.extend(['## Rider requirements and driver cancellation', '',
                      f"[Five-city browser/MCP report]({prefix}/artifacts/requirements/report.json). [Rules](../REQUIREMENTS.md).", ''])
        for city in requirements['cities']:
            lines.extend([f"### {city['city']}", '', f"{len(city['checks'])} checks: rejected budget, eligible XL, reload, forbidden administration, driver cancellation, zero receipt and explicit retry.", ''])
            for cap in city['captures']:
                assert (destination / 'artifacts/requirements' / cap['file']).is_file()
                lines.append(f"- [{cap['label']}]({prefix}/artifacts/requirements/{cap['file']}): {cap['virtual_now']}")
            lines.append(f"- [Final business state]({prefix}/artifacts/requirements/{city['city']}-state.json)")
            lines.append('')
    (HERE / 'WORKFLOWS.md').write_text('\n'.join(lines))
    outputs = {p.relative_to(destination).as_posix(): sha(p) for p in sorted(destination.rglob('*')) if p.is_file()}
    (destination / 'artifact-manifest.json').write_text(json.dumps({'schema': 'uber.evidence-artifacts.v1', 'files': outputs}, indent=2) + '\n')
    print(json.dumps({'published_directory': str(destination), 'ordered_captures': images, 'launcher_captures': 2, 'artifact_files': len(outputs)}))


if __name__ == '__main__':
    main()
