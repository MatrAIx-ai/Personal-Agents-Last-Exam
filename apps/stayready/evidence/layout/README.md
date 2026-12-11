# Guest requests, replies and layout evidence

[Open the 15-pair report](report/index.html) · [Browse 26 workflow states](workflow-gallery.html) · [Read the ordered browser run](../browser.md) · [Inspect the raw comparison](layout-compare.txt)

**15 of 15 measured, mean 0.6343, layout pass at 0.50.** Five pairs use the Premier Inn website (mean 0.5402). Ten more compare public hotel software demos across desktop and mobile (mean 0.6814). Those are five distinct guest workflows at two widths. The score describes rendered structure. The browser run checks actions and persisted outcomes. Maintainer review of the alternate sources remains open.

## What the guest sees

These are the guest screens inside [Upstay’s own demo](https://upstay.in/demo/guest.html) and the corresponding StayReady pages, captured on 11 December 2026. Open the pictures for the full page. The phone viewport is 390 × 844 CSS px. Upstay scales its phone inside a presentation, so these three pairs are **visual evidence only**. The capture excludes the surrounding presentation from the comparison. Each link in the first column opens the complete source screen for context.

| Guest state | Upstay guest phone | StayReady mobile |
| --- | --- | --- |
| [Awaiting a reply](manual/pending-upstay-context.jpg) · Two guests need entry at 00:20. The question appears before the desk responds. | ![Upstay, pending question](manual/pending-upstay.jpg) | ![StayReady, submitted request](manual/pending-stayready.jpg) |
| [Desk acknowledgment](manual/acknowledgment-upstay-context.jpg) · Upstay promises a follow-up. StayReady records receipt without promising night entry. | ![Upstay, front desk follow-up](manual/acknowledgment-upstay.jpg) | ![StayReady, acknowledgment](manual/acknowledgment-stayready.jpg) |
| [A definite service commitment](manual/confirmed-upstay-context.jpg) · Upstay’s preloaded table reply specifies the restaurant, time and terrace location. StayReady specifies an arrival window, entrance and access method. Only the form of the reply is comparable. | ![Upstay, preloaded dining confirmation](manual/confirmed-upstay.jpg) | ![StayReady, late arrival confirmed](manual/confirmed-stayready.jpg) |

For the source, choose **Explore the app myself** and put the isolated browser context offline. Open **Desk**. The dining conversation already exists in the vendor’s sample. For the other two pictures type “We arrive at 00:20. Can two guests use the night entrance?” and press Enter in the offline demo. Capture the pending question, then wait for its simulated response. Playwright captured the embedded guest frame and the full 1540 × 1120 presentation separately. The three pictures do not describe a single conversation progressing from night access to dinner.

For StayReady, the guest saves the new arrival preference, reviews the disclosure and sends the request through the local Web Host. Prewritten Infra events supply the acknowledgment and separate confirmation. See [desktop submission](../runs/browser/08-request-sent.png), [acknowledgment](../runs/browser/09-reply-acknowledged.png), [confirmation](../runs/browser/10-reply-confirmed.png) and [refusal](../runs/browser/51-hotel-refused.png). The [browser report](../runs/browser/report.json) ties the screen sequence to Agent and Infra observations.

## Measured sources and differences

All links in the score columns open the matching offline comparison card in a checkout. On GitHub, use [the reference images](shots-ref/), [implemented images](shots-app/) and [source metadata](capture.json). The report uses the repository’s unmodified FACTS v9. The desktop viewport is 1360 × 920, the narrow viewport is 390 × 844 and both use device scale 1.

| Page and source | StayReady state | Desktop | Narrow | What differs |
| --- | --- | ---: | ---: | --- |
| [Premier Inn London King’s Cross](https://www.premierinn.com/gb/en/hotels/england/greater-london/london/london-kings-cross.html) | `#/hotel` | [0.48](report/index.html#hotel-details) | [0.50](report/index.html#hotel-mobile) | The original has search, inventory and multiple room types. StayReady shows the booked room, a six-cell summary and access information. Both show location, facilities, photographs and review context. |
| Premier Inn exterior photo | `#/hotel/photos/exterior` | [0.62](report/index.html#hotel-photos) | — | First picture in each viewer. The original has 20 photos. The app has six curated views. [Original viewport](manual/gallery-viewport.jpg) |
| Premier Inn expanded map | `#/hotel/map` | [0.44](report/index.html#hotel-map) | — | The original uses Google Maps in native fullscreen. StayReady has two local map scales. [Original viewport](manual/map-viewport.jpg) · [local zoom](../runs/browser/54-hotel-location-zoom.png) |
| Premier Inn Extras | `#/services/breakfast` | [0.66](report/index.html#breakfast-options) | — | The anonymous original offers three pre-booking meal products. The implementation manages two existing guests’ preferences and requested mornings. |
| [TIOO sample booking](https://demo.tioo.com/demo-guest/?open=soon&lang=en) | `#/stay` | [0.40](report/index.html#stay-overview) | [0.51](report/index.html#stay-overview-mobile) | Two-night pre-arrival overview. TIOO includes door access, ID upload and a list of stay details. StayReady focuses on people and service arrangements. |
| [Stayhos Guest Hub](https://stayhos.com/demo/guest-hub) | `#/services` | [0.88](report/index.html#service-selection) | [0.75](report/index.html#service-selection-mobile) | The demo’s four room-service choices differ from the three services linked to this stay. |
| [QRFront guest preview](https://qrfront.com/demo) | `#/requests` | [0.58](report/index.html#requests-inbox) | [0.81](report/index.html#requests-inbox-mobile) | Both have shortcuts and an empty request history. QRFront keeps a phone-width panel on desktop. StayReady also exposes commitments and history. [Later populated inbox](../runs/browser/56-requests-inbox.png) |
| Stayhos request review | `#/services/arrival/review` | [0.88](report/index.html#arrival-review) | [0.70](report/index.html#arrival-review-mobile) | Both review pages show the booking before sending. StayReady lists the service, arrival time, both guests and disclosure. |
| Stayhos receipt | `#/requests/hotel-request-1` | [0.61](report/index.html#arrival-receipt) | [0.69](report/index.html#arrival-receipt-mobile) | Both display the request before a desk decision. StayReady keeps a durable thread and withdrawal action. |

**Source actions and dates**

1. The two 2 December 2026 Premier Inn captures came from the public hotel page and the anonymous Extras step. The latter used 15–17 December, two adults and one room, then Search → Book now → Extras. The draft identifier was omitted. These two pages were remeasured from Chrome CDP MHTML. A new visit may need different available dates.
2. On 11 December, open the same hotel in a clean Chrome profile, choose essential cookies and use **See all photos**. For the map use **Toggle fullscreen view** in the location panel. The browser confirmed native fullscreen at 1360 × 920. The skill’s full-page screenshot includes document content below the 920 px overlay. The viewport links above show what the guest actually sees. A fresh narrow viewport supplied the mobile hotel page.
3. On 11 December, use [TIOO’s sample-only guest portal](https://demo.tioo.com/welcome/?lang=en), **Arriving in a few days → Open full screen**. Both widths were archived and measured from CDP MHTML to keep ephemeral guest links private. The displayed name, room, sample network and booking details belong to the vendor’s demonstration.
4. In QRFront on 11 December, keep the default hotel, open **Open guest portal → Requests**. In [Stayhos’s fictional hotel](https://stayhos.com/demo) on the same day, open the guest hub, choose **Ask reception → Continue**, then put the browser offline. Enter “We are two guests arriving at 00:20. Can you arrange night access?” and capture **Review request**, then **Send demo request**. The receipt explicitly identifies a simulation. Both widths use the live rendered products. No guest account, real booking, payment or hotel communication was used.

## Reading the comparisons

The [workflow gallery](workflow-gallery.html) ties 26 selected browser frames to actions and outcomes. It includes **ten manual comparisons**. Six use embedded demo phones and four use product documentation. These sources complement the 15 measured desktop and mobile pairs. Only pages measured with the repository skill enter the score.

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

For decisions and follow-up states specific to the simulation, the gallery marks layout N/A and gives the reason per frame. For example, a date picker has no hotel decision about a subset of dates. The [recorded sequence](../browser.md) and [22 workflow examples](../runs/guest-states/index.html) demonstrate how those outcomes affect the stay. A product reference documents the interaction shown in that product. The App’s service terms and hotel replies are simulated.

The average includes every planned pair, even the weak matches. Twelve comparisons flag a closer structural match elsewhere. We checked the headings, requested state, action and screenshots for each pair. Repeated layouts across device sizes, hotel overlays and the Stayhos wizard explain much of that ambiguity. The review page now displays four booking details and labelled rows. The phone header is taller than the source. The map records 100% image coverage against 28% because the original page retains its underlying body. The narrow hotel page scores 0.4987 before rounding. The public breakfast page has three product rows, while the candidate has two guest rows. All warnings and individual measurements remain in [the comparison output](layout-compare.txt).

The [early network failure](attempts/01-http2-capture.json) and [direct Extras timeout](attempts/02-direct-url-capture.json) were recovered with a clean Chrome profile, HTTP/2 disabled and normal controls. The [prior capture and its failed first result](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/d760272ac14caed26deffead2b393fc19cbe044c/apps/stayready/evidence/layout/attempts) stay in revision history. This revision records [hotel navigation retries](attempts/04-reference-navigation.json), the [first 10-pair run](attempts/06-pilot-desktop.txt) at 0.41, [mobile launch retries](attempts/07-mobile-navigation.json) and the [first 15-pair run](attempts/08-pilot-responsive.txt) at 0.4993, below the threshold despite rounding to 0.50. The [earlier revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/eea07dd492c511d28038e428badcb79e31fe6464/apps/stayready/evidence/layout/README.md) reached 0.5746. Moving review to a dedicated page raised the desktop review score from 0.29 to 0.88 and the phone score from 0.40 to 0.70. All 15 pairs were rerun after the interface was frozen.

## Reproduce from the repository root

Only trailing padding was stripped from the text tables. The [capture record](capture.json) lists timestamps, source URLs, archive hashes and artifact digests. The [input inventory](inputs.json) records the working tree’s base commit, GUI, runtime and skill hashes, fixture inputs and unchanged before/after rendering inputs. The [delivery manifest](../runs/manifest.json) binds the assembled package. The synthetic account is `stayready-alex`, run `stayready-layout`, profile `sandbox`, initial clock 1 Dec 2026 18:00 UTC. Host 1.6.0 serves the package-local registry. The layout run uses Google Chrome 159.0.8154.58 and Python Playwright 1.56.0. The ordered browser demonstration uses its own recorded Chromium version.

```sh
E=apps/stayready/evidence/layout
SK=skills/env/skills/gui-layout-compare/scripts
OUT=$(mktemp -d)
# Score the retained facts and generate an offline report outside the checkout.
python3 "$SK/layout_compare.py" "$E/reference.json" "$E/candidate.json" \
  --title 'StayReady · Premier Inn and guest-service demonstrations' --report "$OUT/report"

# With Node, Chrome and Python Playwright installed, exercise the App again.
python3 "$E/reproduce/measure.py" "$OUT/fresh"
python3 "$SK/layout_compare.py" "$E/reference.json" "$OUT/fresh/candidate.json" \
  --report "$OUT/fresh/report"
```

The [driver](reproduce/measure.py) starts a [temporary Host](reproduce/layout-host.cjs), loads the public baseline and applies only the prewritten arrival, acknowledgment and confirmation events from the browser report. It then submits and withdraws a change before sending a cancellation request for the baseline access service. It uses the real App controls, with the Host access URL kept inside a private pipe. To reacquire references, follow the state instructions above and use `layout_facts.py` with `--width`, `--height`, `--settle-ms 2000` and `--shots`, or evaluate its `FACTS` and call `shoot` directly after the required interactions. Raw MHTML, cookies and transient access URLs are excluded.
