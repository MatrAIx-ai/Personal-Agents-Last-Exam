"""Run from the checkout root. Keep raw responses local, including any failed retrieval log."""

import subprocess, json, time, datetime, hashlib
from pathlib import Path

root = Path(".artifacts/raw")
root.mkdir(exist_ok=True, parents=True)
ua = "EdgarDeskBenchmarkBuilder/1.0 (hithejunwei@gmail.com)"


def fetch(name, url):
    path = root / (name + ".json")
    metadata = path.with_suffix(".meta")
    if metadata.exists():
        return json.loads(path.read_bytes())
    time.sleep(0.4)
    body = subprocess.check_output(["curl", "-fsS", "--max-time", "120", "-A", ua, url])
    row = json.loads(body)
    path.write_bytes(body)
    metadata.write_text(
        json.dumps(
            dict(
                url=url,
                sha256=hashlib.sha256(body).hexdigest(),
                collected_at=datetime.datetime.now(datetime.timezone.utc).isoformat(
                    timespec="seconds"
                ),
            )
        )
    )
    print(name, len(body), flush=True)
    return row


if __name__ == "__main__":
    for cik in "0000320193 0000789019 0001018724 0001045810 0001652044 0001326801 0001318605 0000051143".split():
        for key, route in [("sub", "submissions"), ("facts", "api/xbrl/companyfacts")]:
            try:
                fetch(key + cik, f"https://data.sec.gov/{route}/CIK{cik}.json")
            except subprocess.CalledProcessError as e:
                print(e)
    index = "https://www.sec.gov/Archives/edgar/data/320193/000114036126042798/0001140361-26-042798-index.htm"
    if not (root / "index.meta").exists():
        time.sleep(0.4)
        body = subprocess.check_output(["curl", "-fsS", "-A", ua, index])
        (root / "index.htm").write_bytes(body)
        (root / "index.meta").write_text(
            json.dumps(
                dict(
                    url=index,
                    sha256=hashlib.sha256(body).hexdigest(),
                    collected_at=datetime.datetime.now(datetime.timezone.utc).isoformat(
                        timespec="seconds"
                    ),
                )
            )
        )
