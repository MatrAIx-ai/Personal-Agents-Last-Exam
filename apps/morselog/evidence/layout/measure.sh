#!/bin/bash
# Measures eight Morselog pages beside the eight saved Cronometer pages at 1920, 1280 and 390 px and compares them with the
# gui-layout-compare skill. Everything runs in containers; the Host listens on 127.0.0.1 only.
#
#   measure.sh CLONE OUT PWNODE PWDEPS [CAPTURES]
#     CLONE     a clean clone of the repository (read only here)
#     OUT       the folder for the results, this one for example
#     PWNODE    a folder whose node_modules holds playwright 1.56.1
#     PWDEPS    a folder with the Playwright package for Python 1.56
#     CAPTURES  the private folder with the archives; without it the references are not measured again
set -euo pipefail
clone=$(realpath "$1"); mkdir -p "$2"; out=$(realpath "$2"); pwnode=$(realpath "$3"); deps=$(realpath "$4"); refs=${5:+$(realpath "$5")}; port=${PORT:-8871}
skill=$clone/skills/env/skills/gui-layout-compare/scripts; me="$(id -u):$(id -g)"
py() { docker run --rm --network "$1" --user "$me" -e HOME=/tmp -e PYTHONPATH=/deps -v "$deps:/deps:ro" -v "$skill:/scripts:ro" -v "$out:/out" ${refs:+-v "$refs:/refs:ro"} -w /out \
  mcr.microsoft.com/playwright/python:v1.56.0-noble "${@:2}"; }
pairs="diary add-food biometrics custom-foods recipes recipe-editor targets sharing"
sizes="1920x1080 1280x1080 390x844"
if [ -n "$refs" ]; then
  for s in $sizes; do w=${s%x*}; rm -rf "$out/shots-ref/$w"; mkdir -p "$out/shots-ref/$w"
    py none python3 /scripts/layout_facts.py /out/reference-$w.json --width $w --height ${s#*x} --browser chromium --shots /out/shots-ref/$w $(for n in $pairs; do echo "$n=file:///refs/$n.mhtml"; done)
  done
fi
docker run --rm -d --name ml-layout-host --network host --user "$me" -e HOME=/tmp -v "$clone:/repo:ro" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
  sh -c "mkdir /tmp/state && node apps/morselog/tests/browser/support/host.cjs --seed default --run ml-layout --state-dir /tmp/state --port $port" > /dev/null
trap 'docker stop -t 3 ml-layout-host > /dev/null' EXIT
for _ in $(seq 60); do url=$(docker logs ml-layout-host 2>&1 | grep -o 'http://127[^"]*#access=[^"]*' | head -1 || true); [ -n "$url" ] && break; sleep 1; done
base=${url%%/#*}
for s in $sizes; do w=${s%x*}; rm -rf "$out/shots-app/$w"; mkdir -p "$out/shots-app/$w"
  py host python3 /scripts/layout_facts.py /out/candidate-$w.json --width $w --height ${s#*x} --browser chromium --settle-ms 9000 --shots /out/shots-app/$w --first "$url" \
    diary="$base/diary/2026-11-16" add-food="$base/diary/2026-11-16?add=food&q=apple" biometrics="$base/diary/2026-11-16?add=biometric" custom-foods="$base/foods/custom" \
    recipes="$base/foods/recipes" recipe-editor="$base/foods/recipes/rcp-0015/edit" targets="$base/targets" sharing="$base/more/sharing"
  py none python3 /scripts/layout_compare.py reference-$w.json candidate-$w.json --title "Morselog and Cronometer Basic at $w px" $([ $w = 1920 ] && echo "--report report" || echo "--no-report") > "$out/layout-compare-$w.txt" || true
done
# short names for the pictures, and one copy of each: the report page shows the ones in shots-ref/ and shots-app/
python3 -I - "$out" <<'P'
import hashlib, json, os, re, shutil, sys
out = sys.argv[1]; digest = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest(); seen = {}
for kind, folder in (('reference', 'shots-ref'), ('candidate', 'shots-app')):
    for w in ('1920', '1280', '390'):
        j = os.path.join(out, kind + '-' + w + '.json'); facts = json.load(open(j))
        for name, page in facts.items():
            old = os.path.join(out, folder, w, os.path.basename(page['shot'])); ext = os.path.splitext(old)[1]; new = os.path.join(out, folder, w, name + ext)
            if old != new: os.replace(old, new)
            page['shot'] = folder + '/' + w + '/' + name + ext; seen[digest(new)] = page['shot']
        json.dump(facts, open(j, 'w'), indent=1); open(j, 'a').write('\n')
index = os.path.join(out, 'report', 'index.html'); html = open(index).read()
for f in os.listdir(os.path.join(out, 'report', 'shots')): html = html.replace('shots/' + f, '../' + seen[digest(os.path.join(out, 'report', 'shots', f))])
assert not re.search(r'["(]shots/', html); open(index, 'w').write(html); shutil.rmtree(os.path.join(out, 'report', 'shots'))
P
grep -h '^average' "$out"/layout-compare-*.txt
