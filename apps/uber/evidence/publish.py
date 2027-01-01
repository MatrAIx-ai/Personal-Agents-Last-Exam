#!/usr/bin/env python3
"""Publish one compact run. Raw artifacts stay in the ignored run directory."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[2]


def read(path):
    return json.loads(path.read_text())


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def write(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--run', required=True, type=Path)
    parser.add_argument('--label', required=True)
    args = parser.parse_args()
    if not args.label or any(c not in '0123456789abcdefghijklmnopqrstuvwxyz-_' for c in args.label):
        raise ValueError('Use a simple label')
    run = args.run
    report = read(run / 'clean-room-report.json')
    source = read(run / 'source-manifest.json')
    assert report['passed'] and report['payload_unchanged']
    assert all(s['status'] == 'passed' for s in report['stages'])
    assert sha(run / 'source-manifest.json') == report['source_manifest_sha256']
    for name, expected in source['files'].items():
        assert sha(REPO / name) == expected, name
    dest = HERE / 'runs' / args.label
    dest.mkdir(parents=True, exist_ok=False)
    prefix = dest.relative_to(HERE).as_posix()

    def keep(name):
        target = dest / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(run / name, target)

    keep('clean-room-report.json')
    keep('source-manifest.json')
    for stage in report['stages']:
        keep(stage['log'])
    keep('artifacts/scenarios.json')
    for name in ['report.json', 'receipt.html', 'receipt.pdf']:
        keep('artifacts/web-pages/' + name)
    workflow = ['# Browser and MCP acceptance', '',
                'Captures are from the simulator. The rider uses browser controls. Infra provides time and driver events. GUI and MCP read the same records.', '',
                f"Source `{source['app_commit']}`. [Stage log index]({prefix}/clean-room-report.json). [Prewritten event script and both receipts]({prefix}/artifacts/scenarios.json).", '']
    for suite in ['web-pages', 'booking', 'requirements', 'cities', 'history']:
        folder = 'artifacts/' + suite + '/'
        result = read(run / folder / 'report.json')
        assert result['passed']
        workflow.extend([f'## {suite}', '', f"[Checks and capture metadata]({prefix}/{folder}report.json) · Chromium {result.get('browser', 'see web-pages')}", ''])
        records = result.get('cities', [result])
        for row in records:
            city = row.get('city', row.get('id', 'chicago'))
            captures = row['captures']
            if city != 'chicago':
                selected = []
                if city == 'boston' and suite == 'cities':
                    selected = [cap for cap in captures if cap['label'] == 'quote']
                if city == 'boston' and suite == 'booking':
                    selected = [cap for cap in captures if cap == 'boston-mobile-quote.png']
                row['omitted_capture_count'] = len(captures) - len(selected)
                row['captures'] = captures = selected
            for cap in captures:
                file = cap if isinstance(cap, str) else cap['file']
                keep(folder + file)
                workflow.append(f'- [{file}]({prefix}/{folder}{file})')
        workflow.append('')
        (dest / folder).mkdir(parents=True, exist_ok=True)
        if 'cities' in result:
            write(dest / folder / 'report.json', result)
        else:
            keep(folder + 'report.json')
    matrix = read(run / 'artifacts/city-scenarios/report.json')
    cities = read(HERE.parent / 'data/cities/registry.json')['cities']
    scenarios = ['completed', 'free-cancellation', 'paid-cancellation', 'unavailable-retry']
    expected = {(c['id'], s) for c in cities for s in scenarios}
    assert matrix['passed'] and matrix['passed_cases'] == len(expected) == len(matrix['cases'])
    assert matrix['passed_replays'] == 2 * len(expected)
    assert {(c['city_id'], c['scenario']) for c in matrix['cases']} == expected
    lines = ['# Ten cities × four scenarios', '',
             f'[All checks]({prefix}/artifacts/city-scenarios/report.json). The browser books the first directed pair in each pilot. Each case runs again after reset. Both records retain the selected route, trip history, receipt, clock and full state digest. Route validators cover the other directed pairs.', '',
             '| City | Scenario | Receipt (USD) | First run | After reset |', '| --- | --- | ---: | --- | --- |']
    sub = 'artifacts/city-scenarios/'
    workflow.extend(['## City scenarios', '', '[All scenarios and reset comparisons](MATRIX.md)', ''])
    for case in matrix['cases']:
        assert case['passed'] and case['reset_replay_identical']
        first, second = case['replays']
        assert first['final_data_sha256'] == second['final_data_sha256']
        assert first['virtual_now'] == second['virtual_now']
        for replay in case['replays']:
            state = read(run / sub / replay['state_file'])
            assert replay['passed'] and state['final_data_sha256'] == replay['final_data_sha256']
            keep(sub + replay['state_file'])
            selected = []
            for cap in replay['captures']:
                if case['city_id'] == 'chicago' and cap['label'] in ('cancel-preview', 'unavailable', 'receipt'):
                    keep(sub + cap['file'])
                    selected.append(cap)
                    workflow.append(f"- [{case['scenario']} / {cap['label']}]({prefix}/{sub}{cap['file']})")
            replay['omitted_capture_count'] = len(replay['captures']) - len(selected)
            replay['captures'] = selected
        lines.append(f"| {case['city_id']} | {case['scenario']} | {first['receipt_cents']/100:.2f} | [State]({prefix}/{sub}{first['state_file']}) | [State]({prefix}/{sub}{second['state_file']}) |")
    write(dest / sub / 'report.json', matrix)
    (HERE / 'MATRIX.md').write_text('\n'.join(lines) + '\n')
    (HERE / 'WORKFLOWS.md').write_text('\n'.join(workflow) + '\n')
    files = {str(p.relative_to(dest)): sha(p) for p in sorted(dest.rglob('*')) if p.is_file()}
    write(dest / 'artifact-manifest.json', {'algorithm': 'sha256', 'files': files})
    print(f'{len(files)} retained files, {len(source["files"])} tested files')


if __name__ == '__main__':
    main()
