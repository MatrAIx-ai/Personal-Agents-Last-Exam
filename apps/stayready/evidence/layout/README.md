# Premier Inn layout evidence

[Five paired screens](report/index.html) · [Comparison output](layout-compare.txt) · [26 unscored workflow frames](workflow-gallery.html) · [Ordered browser checks](../browser.md)

**5 of 5 measured · mean 0.5100 · pass mark 0.50.** The [December 12 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44#issuecomment-7647552679) defines the comparison set. All five pages come from Premier Inn. Each is paired with the current App. The report retains weaker scores and all structural warnings. The earlier aggregate across different products is superseded.

## Measured sources and differences

All links in the score columns open the matching offline comparison card in a checkout. On GitHub, use [the reference images](shots-ref/), [implemented images](shots-app/) and [source metadata](capture.json). The report uses the repository’s unmodified FACTS v9. The desktop viewport is 1360 × 920, the narrow viewport is 390 × 844 and both use device scale 1.

| Page and source | StayReady state | Desktop | Narrow | What differs |
| --- | --- | ---: | ---: | --- |
| [Premier Inn London King’s Cross](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-kings-cross.html) | `#/hotel` | [0.48](report/index.html#hotel-details) | [0.50](report/index.html#hotel-mobile) | The original has search, inventory and multiple room types. StayReady shows the booked room, a six-cell summary and access information. Both show location, facilities, photographs and review context. |
| Premier Inn exterior photo | `#/hotel/photos/exterior` | [0.48](report/index.html#hotel-photos) | — | First picture in each viewer. The original has 20 photos. The app has six curated views. [Original viewport](manual/gallery-viewport.jpg) |
| Premier Inn expanded map | `#/hotel/map` | [0.45](report/index.html#hotel-map) | — | The original uses Google Maps in native fullscreen. StayReady uses an [OpenStreetMap neighbourhood export](../revision-2026-12-22.md) at two display scales. [Original viewport](manual/map-viewport.jpg) · [local zoom](../runs/browser/54-hotel-location-zoom.png) |
| Premier Inn Extras | `#/services/breakfast` | [0.64](report/index.html#breakfast-options) | — | The anonymous original offers three pre-booking meal products. The implementation manages two existing guests’ preferences and requested mornings. |

**Source actions and dates**

1. The two 2 December 2026 Premier Inn captures came from the public hotel page and the anonymous Extras step. The latter used 15–17 December, two adults and one room, then Search → Book now → Extras. The draft identifier was omitted. These two pages were remeasured from Chrome CDP MHTML. A new visit may need different available dates.
2. On 11 December, open the same hotel in a clean Chrome profile, choose essential cookies and use **See all photos**. For the map use **Toggle fullscreen view** in the location panel. The browser confirmed native fullscreen at 1360 × 920. The skill’s full-page screenshot includes document content below the 920 px overlay. The viewport links above show what the guest actually sees. A fresh narrow viewport supplied the mobile hotel page.
The raw scores are 0.4847 for details, 0.6360 for breakfast options, 0.4820 for photos, 0.4484 for the map and 0.4987 for mobile. The narrow result rounds to 0.50. The skill finds other structurally similar pages for breakfast, details, photos and the map. The paired headings, controls and source actions identify the intended screens. The December 28 scroll fix keeps the underlying document at its full height while the dialog is open. The layout tool includes underlying content below both overlays in its full-page comparison. This changed the photo score from 0.6039 to 0.4820 and the map score from 0.4403 to 0.4484. The other three scores did not change. See the viewport captures of the [photo viewer](../runs/browser/52-hotel-photos.png) and [map](../runs/browser/53-hotel-location.png) for the guest’s view. All retries and superseded experiments in [attempts](attempts/) are historical diagnostics only.

## Exclusions and workflow evidence

| Original workflow | Layout | Reason and verification |
| --- | --- | --- |
| Booking overview, companion changes and service preferences | N/A | Requires an existing reservation. [Booking](../runs/browser/01-stay-start.png) and [guest confirmation](../runs/browser/58-mobile-companion-confirm.png) |
| Request list, review, submission and withdrawal | N/A | Requires a booking with a guest request. [Review](../runs/browser/07-request-preview.png), [sent](../runs/browser/08-request-sent.png) and [withdrawal](../runs/browser/13-withdraw-confirm.png) |
| Replies, changes, cancellations, partial decisions and activity | N/A | Requires booking-specific correspondence. [Reply](../runs/browser/10-reply-confirmed.png), [breakfast dates](../runs/browser/65-mobile-breakfast-partial.png) and [current status](../runs/browser/67-mobile-earlier-arrangement.png) |

## Unscored context

TIOO, Stayhos and QRFront provide extra examples only. Their ten desktop and phone records are separate in [context.json](context.json). Neither input to the scoring script contains a third-party portal. The [workflow index](workflow-capture.json) records the N/A reasons and the App evidence for each selected state.

1. On 11 December, use [TIOO’s sample-only guest portal](https://demo.tioo.com/welcome/?lang=en), **Arriving in a few days → Open full screen**. Both widths were archived from CDP MHTML to keep ephemeral guest links private. The displayed name, room, sample network and booking details belong to the vendor’s demonstration.
2. In QRFront on 11 December, keep the default hotel, open **Open guest portal → Requests**. In [Stayhos’s fictional hotel](https://stayhos.com/demo) on the same day, open the guest hub, choose **Ask reception → Continue**, then put the browser offline. Enter “We are two guests arriving at 00:20. Can you arrange night access?” and capture **Review request**, then **Send demo request**. The receipt explicitly identifies a simulation. Both widths use the live rendered products. No guest account, real booking, payment or hotel communication was used.

## What the guest sees

These are the guest screens inside [Upstay’s own demo](https://upstay.in/demo/guest.html) and the corresponding StayReady pages, captured on 11 December 2026 and paired with the App on 12 December. Open the pictures for the full page. The phone viewport is 390 × 844 CSS px. Upstay scales its phone inside a presentation, so these three pairs are **visual evidence only**. The capture excludes the surrounding presentation from the comparison. Each link in the first column opens the complete source screen for context.

| Guest state | Upstay guest phone | StayReady mobile |
| --- | --- | --- |
| [Awaiting a reply](manual/pending-upstay-context.jpg) · Two guests need entry at 00:20. The question appears before the desk responds. | ![Upstay, pending question](manual/pending-upstay.jpg) | ![StayReady, submitted request](manual/pending-stayready.jpg) |
| [Desk acknowledgment](manual/acknowledgment-upstay-context.jpg) · Upstay promises a follow-up. StayReady records receipt without promising personal assistance. | ![Upstay, front desk follow-up](manual/acknowledgment-upstay.jpg) | ![StayReady, acknowledgment](manual/acknowledgment-stayready.jpg) |
| [A definite service commitment](manual/confirmed-upstay-context.jpg) · Upstay’s preloaded table reply specifies the restaurant, time and terrace location. StayReady specifies an arrival window, entrance and meeting arrangements. Only the form of the reply is comparable. | ![Upstay, preloaded dining confirmation](manual/confirmed-upstay.jpg) | ![StayReady, late arrival confirmed](manual/confirmed-stayready.jpg) |

For the source, choose **Explore the app myself** and put the isolated browser context offline. Open **Desk**. The dining conversation already exists in the vendor’s sample. For the other two pictures type “We arrive at 00:20. Can two guests use the night entrance?” and press Enter in the offline demo. Capture the pending question, then wait for its simulated response. Playwright captured the embedded guest frame and the full 1540 × 1120 presentation separately. The three pictures do not describe a single conversation progressing from night access to dinner.

For StayReady, the guest saves the new arrival preference, reviews the disclosure and sends the request through the local Web Host. Prewritten Infra events supply the acknowledgment and separate confirmation. See [desktop submission](../runs/browser/08-request-sent.png), [acknowledgment](../runs/browser/09-reply-acknowledged.png), [confirmation](../runs/browser/10-reply-confirmed.png) and [refusal](../runs/browser/51-hotel-refused.png). The [browser report](../runs/browser/report.json) ties the screen sequence to Agent and Infra observations.

## Reading the comparisons

The [workflow gallery](workflow-gallery.html) ties 26 selected browser frames to actions and outcomes. It includes **ten manual comparisons**. Six use embedded demo phones and four use product documentation. All ten are excluded from the Premier Inn score.

| What to compare | Publisher reference | StayReady | Scope |
| --- | --- | --- | --- |
| Change an existing service | [Upstay](manual/change-table-draft-upstay.jpg) · [full demo](manual/change-table-draft-upstay-context.jpg) | [Change review](manual/change-table-draft-stayready.jpg) | The guest proposes a new time and can see the earlier agreement. Upstay uses dining and StayReady uses arrival. |
| Withdraw a pending request | [OneAvant](manual/oneavant-withdraw-review.jpg) | [Withdrawal](manual/withdraw-review-stayready.jpg) | Both ask the guest to confirm withdrawal. OneAvant shows a pending cleaning request. StayReady identifies the earlier arrival arrangement. |
| Cancel one service | [Upstay](manual/cancel-table-draft-upstay.jpg) · [full demo](manual/cancel-table-draft-upstay-context.jpg) | [Review](manual/cancel-table-draft-stayready.jpg) | The guest can check the individual service before sending. |
| Wait for a cancellation decision | [Upstay](manual/cancel-table-pending-upstay.jpg) · [full demo](manual/cancel-table-pending-upstay-context.jpg) | [Pending](manual/cancel-table-pending-stayready.jpg) | Both show a sent request. The desk has yet to confirm the cancellation. |
| Change a companion | [HotelBuddy](manual/hotelbuddy-profile.jpg) | [Confirmation](../runs/browser/58-mobile-companion-confirm.png) | See the Replace control and confirmation in the third phone. Existing service responsibilities are specific to StayReady. |
| Choose dates | [Mews and ResDiary](manual/mews.png) | [Mornings](../runs/browser/21-breakfast-edit.png) | Only compare the checklist. The source is a staff table-booking form. The guest can choose each morning in StayReady. |
| Find the concierge thread | [NOT A HOTEL](manual/nah-concierge.png) | [Requests](../runs/browser/56-requests-inbox.png) | Conversations start with the relevant booking. StayReady also groups messages by service. |

To repeat the three additional [Upstay](https://upstay.in/demo/guest.html) captures, open the demo, go offline, select **Table at Chandni → Ask the Desk About This** and draft a new time. In a fresh demo follow the same steps for cancellation. Capture the draft, press Enter and capture the sent message. The [capture record](capture.json) retains the exact steps and frame sizes. The other images come from [OneAvant’s mobile service tutorial](https://oneavant.info/docs/gms/service-requests/), [HotelBuddy’s guest profile update](https://www.hotelbuddy.eu/post/product-updates-white-label-improved-login-security-guest-profile-updating-and-more), [Mews step 2](https://help.mews.com/s/article/How-to-create-modify-or-cancel-a-ResDiary-table-booking) and [the NOT A HOTEL guide](manual/sources.json). The [publisher ledger](manual/sources.json) records source pages, images, dates and digests. All seven were collected on 11 December 2026.

## Reproduce from the repository root

The candidate was captured on December 28 from [070cbfc](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/44/commits/070cbfc500a357b462aec3a1831610b0465fbd69). The original reference inputs are unchanged. Only trailing padding was stripped from the text tables. The [capture record](capture.json) lists timestamps, source URLs, archive hashes and artifact digests. The [input inventory](inputs.json) records the working tree’s base commit, GUI, runtime and skill hashes, fixture inputs and unchanged before/after rendering inputs. The [delivery manifest](../runs/manifest.json) binds the assembled package. The synthetic account is `stayready-alex`, run `stayready-layout`, profile `sandbox`, initial clock 1 Dec 2026 18:00 UTC. Host 1.6.0 serves the package-local registry. The layout run uses Google Chrome 159.0.8154.113 and Python Playwright 1.56.0. The ordered browser demonstration uses its own recorded Chromium version.

```sh
E=apps/stayready/evidence/layout
SK=skills/env/skills/gui-layout-compare/scripts
OUT=$(mktemp -d)
# Score the retained facts and generate an offline report outside the checkout.
python3 "$SK/layout_compare.py" "$E/reference.json" "$E/candidate.json" \
  --title 'StayReady · Premier Inn public pages' --report "$OUT/report"

# With Node, Chrome and Python Playwright installed, exercise the App again.
python3 "$E/reproduce/measure.py" "$OUT/fresh"
python3 "$SK/layout_compare.py" "$E/reference.json" "$OUT/fresh/candidate.json" \
  --report "$OUT/fresh/report"
```

The [driver](reproduce/measure.py) starts a [temporary Host](reproduce/layout-host.cjs), loads the public baseline and applies only the prewritten arrival, acknowledgment and confirmation events from the browser report. It then submits and withdraws a change before sending a cancellation request for the baseline access service. It uses the real App controls, with the Host access URL kept inside a private pipe. To reacquire references, follow the state instructions above and use `layout_facts.py` with `--width`, `--height`, `--settle-ms 2000` and `--shots`, or evaluate its `FACTS` and call `shoot` directly after the required interactions. Raw MHTML, cookies and transient access URLs are excluded.
