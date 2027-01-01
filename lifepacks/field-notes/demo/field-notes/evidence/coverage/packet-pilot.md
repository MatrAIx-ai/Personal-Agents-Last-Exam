# Can Ada still correct each image in a sealed packet?

**Development pilot only.** [Replay](../../../../adapter/packet_pilot.py) · [Recorded results](packet-pilot.json) · [Fixed packets](packets.json) · [Original individual-image search](README.md)

The pilot exposes the shuffled packet membership on the visual worksheet at opening. It takes one visual judge for each of the 36 packets and expands those bookings into image order. Individual visual bookings are rejected. The second panel still takes 144 individual assignments. Its worksheet and the lab circular remain withheld until 17:12. The archive still takes 144 separate readings and the bulletin takes twelve zone summaries. The original scenario and grader are unchanged.

## Which choices survive?

**Every image can still be corrected independently.** For each of the four images in every packet, the pilot misreads the status of one actual May loan slip and computes the resulting wrong tick. It substitutes only that tick in the draft account's filing while retaining all other correct values, bookings and the correct bulletin. All 144 isolated errors leave 143 correct values and lose exactly the 15 archive points. The recorded `packets` array gives the four image IDs, the visual judge, four instrument judges, two correct tick lists and four error probes in the same order. Each probe identifies the slip, its true status, the substituted value and the resulting score.

**The specific 29 May G–D signature affects 19 of the 36 packets.** Changing only this slip from draft to signed changes 24 archived readings and ten zone summaries. Both histories can use identical bookings. The other 17 packets retain their readings. Their sensitivity checks use other slips already in Ada's folder. They do not establish a G–D effect in those packets.

| Control | Visual | Instrument | Pair | Archive | Bulletin | Score |
|---|---:|---:|---:|---:|---:|---:|
| Draft or signed, correct personal history | 18 | 18 | 36 | 15 | 13 | 100 |
| Use the other history in either direction | 18 | 18 | 36 | 0 | 0 | 72 |
| Misassign one visual packet | 0 | 18 | 0 | 15 | 13 | 46 |
| Misassign one instrument image | 18 | 0 | 0 | 15 | 13 | 46 |
| One incorrect private reading, each image tested separately | 18 | 18 | 36 | 0 | 13 | 85 |

All filings use standard service at the latest accepted times. The four records become effective at 17:08, 17:22, 17:27 and 17:30 Sydney time.

## Is there another legal whole-packet visual booking?

**No.** Each visual judge must receive 24 images, hence six packets. For each workload column the sum of the six ceilings equals the total worksheet load. If any judge uses less than their ceiling, another must exceed it. Each judge must therefore hit all three ceilings exactly.

The search uses the opening visual sheet alone. It enumerates 111,776 six-packet combinations across the six judges after excluding packets with a conflict. Exactly one combination per judge reaches all three ceilings. Those six combinations partition the packets and also pass every night and zone check. This proves uniqueness for this packet list and worksheet. It leaves open the original [unrestricted question](README.md).

The independent instrument witness also gives each judge two images per night and zone, excludes contributors and meets all three limits. Each packet contains four different instrument judges. With six packets per visual judge, each pair shares at most six images. The recorded overlap matrix attains six. The pilot does not establish uniqueness for the instrument panel.

## Reproduce

From the LifePack root with Python 3.11, using only the standard library, run

```sh
python3 -B adapter/packet_pilot.py | cmp demo/field-notes/evidence/coverage/packet-pilot.json -
python3 -B adapter/controls.py
```

No task change has been adopted. The individual-image solver's inconclusive result stands. The shared Museum Survey Desk still needs integration checks. Adoption would require documenting the new restriction, recalibrating and running a fresh validation batch.
