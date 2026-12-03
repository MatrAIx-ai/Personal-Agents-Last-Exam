# Live hotel workflow layout comparison

This run measures two public Premier Inn business pages against the corresponding StayReady hotel-information and breakfast-options pages: **2/2 pairs measured, average 0.64 → layout pass** at the default 0.50 threshold. The reference is genuine live DOM captured on **2 December 2026**, saved through Chrome's `Page.captureSnapshot`, then measured from those MHTML files using the repository's unmodified **FACTS v9**. The [offline side-by-side report](report/index.html) opens from a checkout; GitHub displays its HTML source. [Raw facts](reference.json), [candidate facts](candidate.json) and the [comparison output](layout-compare.txt) reproduce the score without the original pages.

The result applies to these two public page pairs only. It is a structural measurement, not proof that a hotel accepted a request, that all original post-booking screens were accessible, or that the App is accepted. The ordered [business browser sequence](../browser.md) separately checks functioning controls and state transitions.

## Measured pages and scope

| Pair | Real original state and capture | Candidate state | Intentional differences |
| --- | --- | --- | --- |
| `hotel-details` | [Premier Inn London King's Cross](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-kings-cross.html), public hotel information: description, facilities, photo collage, location and room information. MHTML captured 2026-12-02 18:00:31 UTC. | `#/hotel`: Harbor Lantern Hotel information in the synthetic fixed two-night/two-person booking. | The public original has search, prices, a geographic map, reviews and alternative room types. StayReady has an existing fixed room, fictional address, entrance/access information and its current stay summary. It does not claim a real map, invent reviews, offer room inventory or add payments. Its original illustrations depict the fictional property. |
| `breakfast-options` | Premier Inn **Extras / Customise your stay**, reached through the same public hotel page: choose 15–17 December 2026, two adults and one room; Search → Book now → stop at Extras. MHTML captured 2026-12-02 18:04:24 UTC. | `#/services/breakfast`: two current guests' breakfast preferences and request actions, with the fixed stay summary. | The original is **pre-booking** meal selection with three meal products, quantity/price controls and a checkout summary. StayReady manages each of the two existing guests' breakfast needs and dates, with request/reply status. It does not copy purchase, payment, dinner or Wi-Fi behavior. This is a comparison of meal customisation structure, not a claimed reference for post-booking request/confirmation screens. |

The Extras endpoint is `https://www.premierinn.com/gb/en/booking-a1/ancillaries?reservationId=[anonymous-draft-omitted]`. Its short-lived anonymous draft ID is not published. No guest details, account login, payment, final booking, hotel message or service request was submitted. The `Book now` action only opened the public Extras step; `Continue` was not used. Public pages expose no publication date, so these are **capture dates**, not claimed publication dates.

Both sides use **1360 × 920 CSS pixels**, device scale 1, Google Chrome **158.0.8127.91**, Python Playwright **1.56.0**, and a **2,000 ms** settle after loading/fonts. The skill samples the first 2,400 px outside the footer. The original screenshots were inspected after MHTML replay: hotel photos, location map, room panels, meal rows and stay summary remain readable. Minor live/replay width differences from Chrome scrollbar/layout rendering are retained as measured; no structure values were edited. The committed report uses the MHTML replay consistently.

## Coverage that remains N/A

| Original workflow state | Structural measurement | Reason and retained evidence |
| --- | --- | --- |
| Current guest's booking-management overview | N/A | No authorized real customer reservation. The historical official management video in [reference comparisons](../reference/README.md) is context, not live DOM and not a scored substitute. |
| Late-arrival or access request form, preview and sent receipt | N/A | No publicly reproducible original guest-reservation state was available. Public policy/help articles describe requests but are not those product screens. StayReady's corresponding UI and MCP transitions remain in the ordered implementation evidence. |
| Hotel acknowledgment, confirmation, partial breakfast reply, withdrawal or changed-contact reply | N/A | These require an actual original booking conversation/hotel response; no private guest account or hotel action was used. We do not infer these original screens from a FAQ or manufacture reference DOM. |
| Service amendment and service cancellation preview/result | N/A | Protected reservation/service state was unavailable. The existing official tutorial shows **whole-room booking** cancellation and does not establish an identical service-cancellation workflow. |
| Cross-App sharing grants, unreadable source and replacement guest | N/A | These are StayReady's declared synthetic Contacts/Notes integration cases, not a demonstrated original hotel-product screen. Their behavior is evaluated in the implementation/dependency evidence. |

The [protected-workflow gallery](workflow-gallery.html) places each unavailable-original reason beside the actual retained implementation screenshot, including sent, acknowledged, confirmed, refused, partial, withdrawn, pending cancellation and clearing a preference while retaining a promise. Its **16 unchanged PNG copies** make the gallery self-contained. The [gallery capture record](workflow-capture.json) supplies each image's SHA-256, action and checked outcome, selected from the successful **90-check / 51-frame** browser run begun on 2 December 2026 at 18:16:29 UTC. These are implementation pictures with an explicit original-side N/A; they are not additional scored reference pairs.

The previously inspected [public Travelodge booking gate](../reference/travelodge-manage-booking-gate.jpg) asks for booking identification or account access; it was left empty. It documents an access limit, not the protected business page. FAQs, PDFs and tutorial frames are not used for any score. The table above is omitted from both measurement lists under the skill's justified-N/A rule. **Both expected public pairs remain in the lists**, including through unsuccessful attempts and subsequent recovery. A maintainer decision on the remaining original-screen alternatives remains outstanding; the two-page layout result does not silently accept them.

## Reproduction and capture record

The raw MHTML files remain outside version control in `.git/codex-pr44/revision-dec02/raw-reference/`, with exact copies at `/tmp/stayready-layout-reference-dec02/` for the recorded measurement. They contain the original site's whole page and the anonymous draft identifier, so they are intentionally **not committed**. The [capture record](capture.json) records each archive's SHA-256, source, capture time and screenshot hashes. It contains no access token, cookie, guest reservation or anonymous draft identifier.

The final candidate recapture on **3 December 2026** uses App `stayready` **0.1.0** and shared public Host **1.6.0**. It runs `stayready-layout-dec03`, profile `sandbox`, with `fixtures/minimal.json` explicitly loaded through Infra, virtual time `2026-12-01T18:00:00Z` and synthetic `account-1` / owner Alex Morgan (`person-1`). The account contains Alex Morgan and Jamie Chen for the fixed two-night stay. Its manifest declares no hard App dependencies. The baseline includes imported source snapshots; this read-only layout capture performs no new optional Contacts/Notes import or hotel event. The separate full browser and dependency suites exercise those operations. Host state is local under `.git/codex-pr44/revision-dec03/layout-state`.

The final [input snapshot](inputs.json) records the capture HEAD, runtime/App versions, per-file SHA-256 inventory, GUI digest and Host digest. It covers **all 399 App files outside `evidence/`**, including tests, scripts, documentation, datasets and GUI media. Evidence is excluded to avoid a self-referential package hash. The recorded capture HEAD is the parent of the uncommitted revision being tested, not a claim that it already contains the rendered GUI. Exact input hashes bind the measured worktree; the final PR commit supplies its retrievable source revision.

From the repository root, with Python dependencies from `tests/gui_layout_compare/requirements.txt` installed:

```sh
PYTHON=.git/codex-pr44/revision-dec02/layout-venv/bin/python
SKILL=skills/env/skills/gui-layout-compare/scripts
OUT=apps/stayready/evidence/layout

"$PYTHON" "$SKILL/layout_facts.py" "$OUT/reference.json" \
  --width 1360 --height 920 --settle-ms 2000 --shots "$OUT/shots-ref" \
  hotel-details=file:///tmp/stayready-layout-reference-dec02/hotel-details.mhtml \
  breakfast-options=file:///tmp/stayready-layout-reference-dec02/breakfast-options.mhtml

# Start the documented public Host with the baseline fixture. Use the fresh
# access URL it prints; never store that URL or its token in the evidence.
"$PYTHON" "$SKILL/layout_facts.py" "$OUT/candidate.json" \
  --width 1360 --height 920 --settle-ms 2000 --shots "$OUT/shots-app" \
  --first "$STAYREADY_LAYOUT_ACCESS_URL" \
  "hotel-details=$STAYREADY_LAYOUT_ORIGIN/#/hotel" \
  "breakfast-options=$STAYREADY_LAYOUT_ORIGIN/#/services/breakfast"

"$PYTHON" "$SKILL/layout_compare.py" "$OUT/reference.json" "$OUT/candidate.json" \
  --title 'StayReady / Premier Inn public workflow structure' > "$OUT/layout-compare.txt"
```

The original public capture used a fresh isolated Chrome profile and `--disable-http2` after the first network failure. Its real controls selected the dates/guest count before navigation; no original DOM was reconstructed. Reacquiring Extras may require new dates with live room availability. Record the new dates and state rather than reusing an expired draft URL. Only the facts JSON is needed to rerun the last scoring command.

## Attempts and interpretation

1. [Initial independent capture](attempts/01-http2-capture.json) failed with `ERR_HTTP2_PROTOCOL_ERROR` for both expected pages. Neither error page was measured as the hotel product.
2. [Protocol retry](attempts/02-direct-url-capture.json) captured the genuine hotel page; direct navigation to the dated search URL timed out. The breakfast pair remained expected. It was recovered by using the visible datepicker, guest-count, Search and Book now controls in a separate fresh Chrome profile.
3. [First complete result](attempts/03-first-complete-result.json) measured both pairs: hotel 0.31, breakfast 0.66, average 0.49, **fail**. Its [input inventory](attempts/03-first-complete-inputs.json) and original candidate pictures are retained. This revealed missing lower-page hotel imagery and a breakfast internal-scroll issue; later captures must record actual GUI changes, not altered facts.

4. The hotel page gained its actual room and entrance illustrations alongside real fixture information, and the breakfast page's unnecessary internal scroll was removed. A second genuine run measured 0.63 overall. A subsequent visible Refresh control restored failed-navigation recovery; the next capture measured 0.64. The final 3 December recapture uses a fresh isolated Host and the same fixture state, after confirming that all 399 source files remain byte-identical. Measurements before and after that capture had identical GUI, App-input, Host and measurement-script hashes.

| Final pair | Score | Worst rows and interpretation |
| --- | --- | --- |
| `hotel-details` | **0.61** | Candidate has six grouped booking-summary cells (174 × 98 px); the public hotel page has no corresponding card grid, so all three card measures score zero. Picture share is 24% versus 35%; a fictional entrance/room illustration replaces the original live geographic map and multiple room types. Both pages have two columns, with widest columns 604 versus 600 px. |
| `breakfast-options` | **0.66** | The original has three meal-product rows (880 × 166 px, two detected cells). StayReady has two real guests, so the skill's minimum-three-rows detector reports no list and its three list measures score zero. Both have the 96 px header, two columns, and pictures beside meal details. No third guest or duplicate row was added for the metric. |

The comparison warns that breakfast is more alike the hotel reference (0.70) than its own reference (0.66). Both actual pictures and page titles were inspected: the original is **Extras / Customise your stay** and the candidate is **Customise your stay**, each with breakfast choices left and a stay summary right. The warning follows the missing third repeated row and shared two-column structures; it is retained in the output. No pair was relabeled or removed. The final average is **0.64, complete, pass**; the N/A states and acceptance boundary above remain unchanged.
