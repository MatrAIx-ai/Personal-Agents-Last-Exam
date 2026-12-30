"""Offline sensitivity check from recorded controller byte counts. No provider client."""
import argparse
import json
from pathlib import Path
from math import ceil

from cp21_transport import MAX_OUTPUT, usage_cost

# Hypothetical completion tokens, not observed usage. The raw route inspects
# nine dated publications. The alternate reads four and uses local worksheets.
TAIL = ((180, 160, 2300), (240, 110, 1540, 540))
OUTPUT = {"unhinted": ((160, 220, 180, 240, 280, 120, 3100), *TAIL),
          "hinted": ((160, 220, 180, 240, 3100), *TAIL)}
VARIANTS = ("baseline", "growth", "double_output", "extra", "no_prefix", "growth_extra")
LIMIT = 3_000_000


def project(sizes, variant, density, arm):
    spent = peak = count = total = generated = 0
    stop = None
    for sid, os in enumerate(OUTPUT[arm]):
        calls = [(sizes[count+i], n) for i,n in enumerate(os)]
        if sid == 2 and variant in ("extra", "growth_extra"):
            calls.append((calls[-1][0] + 16000, 1000))
        prev_bytes = prev_tokens = 0
        for size, out in calls:
            count += 1
            if variant in ("growth", "growth_extra"):
                size, out = ceil(1.2*size), ceil(1.2*out)
            if variant == "double_output":
                out *= 2
            assert size >= prev_bytes and 0 <= out <= MAX_OUTPUT
            estimate = ceil(size / density)
            reserve = size if variant == "no_prefix" else (prev_tokens + size - prev_bytes)
            forecast = spent + usage_cost(dict(prompt_tokens=reserve + 4096, completion_tokens=MAX_OUTPUT))
            if stop is None:
                peak = max(peak, forecast)
                if forecast > LIMIT:
                    stop = count
            spent += usage_cost(dict(prompt_tokens=estimate, completion_tokens=out))
            total += estimate
            generated += out
            prev_bytes, prev_tokens = size, estimate
    return dict(input_estimate=total, assumed_output=generated, full_arm_usd=spent/1e6,
                peak_preflight_usd=peak/1e6, blocked_at=stop)


def summarize(path):
    report = json.loads((path / "summary.json").read_bytes())
    assert report["freeze"]["mode"] == "offline" and len(report["trials"]) == 2
    sizes = {}
    for arm in ("unhinted", "hinted"):
        lines = (path / (arm+"-usage.jsonl")).read_bytes().splitlines()
        rows = [json.loads(line) for line in lines]
        assert len(rows) == sum(map(len, OUTPUT[arm]))
        assert all(r["index"] == i and r["offline"] and r["model"] == "offline-cp21"
                   and r["estimated_micro_usd"] == 0 for i,r in enumerate(rows, 1))
        sizes[arm] = [r["input_bytes"] for r in rows]
    estimates = {}
    for density in (4, 3.5, 3):
        results = estimates[str(density)] = {}
        for mode in VARIANTS:
            arms = {arm: project(s,mode,density,arm) for arm,s in sizes.items()}
            results[mode] = dict(**arms, hypothetical_pair_usd=round(sum(x["full_arm_usd"]
                                     for x in arms.values()),6))
    return dict(status="Scripted bytes only. No measured model tokens or billing.", actual_model_calls=0,
                wire_input_bytes=sizes, assumed_output=OUTPUT, sessions={a:list(map(len,g)) for a,g in OUTPUT.items()},
                guard_usd_per_trial=LIMIT/1e6, per_request_output_reservation=MAX_OUTPUT,
                assumptions=["All estimated input is charged at the controller's non-hit rate.",
                             "Opening requests reserve all bytes plus 4096. Later requests assume exact continuation except no_prefix.",
                             "Growth scales inputs and outputs by 20%. Extra adds a final request with 16000 additional bytes and 1000 output tokens.",
                             "Full costs ignore stops. Encrypted reasoning and live tool choices can change sizes and request counts."],
                scenarios_by_assumed_bytes_per_input_token=estimates)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("scripted_pair", type=Path)
    print(json.dumps(summarize(parser.parse_args().scripted_pair), indent=2))
