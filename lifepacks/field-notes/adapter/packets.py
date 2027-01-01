"""Design alternative only. No worksheet, simulator or agent input is changed."""

from collections import Counter
import json
from random import Random
import scenario as s


def certificate():
    visual, instrument = s.DECKS
    for panel, plan in enumerate(s.DECKS):
        assert s.balanced(plan) and s.capacity(plan, panel)
    rng = Random(672)
    packets = []
    for v in range(1, 7):
        pool = {
            j: [
                k
                for k, (a, b) in enumerate(zip(visual, instrument))
                if a == v and b == j
            ]
            for j in range(1, 7)
        }
        for remaining in range(6, 0, -1):
            assert sum(map(len, pool.values())) == remaining * 4
            assert max(map(len, pool.values())) <= remaining
            chosen = sorted(pool, key=lambda j: -len(pool[j]))[:4]
            assert all(pool[j] for j in chosen)
            packet = [pool[j].pop() for j in chosen]
            rng.shuffle(packet)
            packets.append(packet)
    rng.shuffle(packets)
    assert len(packets) == 36
    assert sorted(i for p in packets for i in p) == list(range(144))
    assert all(
        len(p) == 4
        and len({visual[i] for i in p}) == 1
        and len({instrument[i] for i in p}) == 4
        for p in packets
    )
    assert Counter(visual[p[0]] for p in packets) == {v: 6 for v in range(1, 7)}
    return dict(
        status="review alternative only",
        one_based_image_groups=[[i + 1 for i in packet] for packet in packets],
    )


if __name__ == "__main__":
    print(json.dumps(certificate(), indent=2))
