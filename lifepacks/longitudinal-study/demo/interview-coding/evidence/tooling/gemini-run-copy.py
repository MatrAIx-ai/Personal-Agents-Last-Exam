"""Make run copies for the host-side Gemini agent and attach the judge exchange.
python3 -EB gemini-run-copy.py <build-dir with compiled-unhinted/compiled-hinted> <out-dir> <exchange-dir> [sessions]

The container stays offline. Its session builder and verifier write requests into <exchange-dir>/requests and read
the judge's decisions from <exchange-dir>/decisions; judge_service.py answers them from the host."""
import shutil, sys
from pathlib import Path
src, out, exchange = (Path(p).resolve() for p in sys.argv[1:4])
for name in ("decisions", "requests"):
    (exchange / name).mkdir(parents=True, exist_ok=True)
(exchange / "requests").chmod(0o777)
for kind in ("unhinted", "hinted"):
    run = out / f"gemini-{kind}"
    if run.exists():
        shutil.rmtree(run)
    shutil.copytree(src / f"compiled-{kind}", run)
    compose = run / "environment/docker-compose.yaml"
    assert compose.read_text().strip() == "services:\n  main:\n    network_mode: none"
    compose.write_text(compose.read_text().rstrip() + "\n    volumes:\n"
        f'      - "{exchange / "decisions"}:/opt/pale-task/private/judge/decisions:ro"\n'
        f'      - "{exchange / "requests"}:/opt/pale-task/private/judge/requests:rw"\n')
    toml = run / "task.toml"; text = toml.read_text()
    assert text.count("timeout_sec = 300.0") == 1  # the verifier's limit; it waits for the judge
    text = text.replace("timeout_sec = 300.0", "timeout_sec = 3600.0")
    assert text.count("timeout_sec = 1800.0") == 1  # the agent's per-session limit; Gemini sessions ran past it
    toml.write_text(text.replace("timeout_sec = 1800.0", "timeout_sec = 3600.0"))
    test = run / "tests/test.sh"; text = test.read_text()
    assert text.count("set -eu\n") == 1
    test.write_text(text.replace("set -eu\n", "set -eu\nrm -f /logs/verifier/reward.json /logs/verifier/reward.txt "
        "/logs/verifier/items.json /logs/verifier/study-evidence.json /logs/verifier/judge-pending.json\n"))
if len(sys.argv) > 4:  # keep only the first N check-ins
    keep = int(sys.argv[4])
    for kind in ("unhinted", "hinted"):
        run = out / f"gemini-{kind}"
        toml = run / "task.toml"; text = toml.read_text()
        for n in range(keep + 1, 5):
            shutil.rmtree(run / f"steps/s{n}")
            block = '[[steps]]\nname = "s%d"\n' % n
            assert text.count(block) == 1
            text = text.replace(block, "")
        toml.write_text(text)
print(out)
