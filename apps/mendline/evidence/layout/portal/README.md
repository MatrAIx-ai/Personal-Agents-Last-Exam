# Portal comparisons

**Score for each pair is N/A.** A help page cannot be scored. The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274#issuecomment-8116265307) requested visual comparisons using screenshots published by [RepairDesk](https://help.repairdesk.co/portal/en/kb/articles/customer-portal) and [Jobber](https://help.getjobber.com/en/articles/what-do-your-clients-see-in-client-hub/). The left column links directly to their published images for review. They are not product assets. The app itself loads only local data.

The right column shows Ruth in Chrome at the reference image dimensions in CSS pixels, using half dimensions for the 2934 × 1812 invoice image. The original browser scale and private records are unknown. These comparisons do not change the scored intake result.

## Repair register

| [RepairDesk](https://help.repairdesk.co/galleryDocuments/edbsn09de02552d544e5ea0487fda1c10b38223ef347cd513eb1e0afa32e399fb1fd4f0bb5933dd7a5df9b3f6b45473f3fbe4?inline=true) | Mendline |
| --- | --- |
| ![RepairDesk Repair register](https://help.repairdesk.co/galleryDocuments/edbsn09de02552d544e5ea0487fda1c10b38223ef347cd513eb1e0afa32e399fb1fd4f0bb5933dd7a5df9b3f6b45473f3fbe4?inline=true) | ![Mendline Repair register](repairs-pair.png) |

The status totals filter the rows. Search, date sorting, issue, textile preview and state stay together. A repair number replaces the device identifier. [Mobile view](repairs-390.png)

## Requests

| [Jobber](https://help.getjobber.com/_astro/22909021446423.CBjtjbie_Zy6gLt.webp) | Mendline |
| --- | --- |
| ![Jobber Requests](https://help.getjobber.com/_astro/22909021446423.CBjtjbie_Zy6gLt.webp) | ![Mendline Requests](requests-pair.png) |

The published example shows an empty account. Ruth has open and past requests, with a new request action above them. [Mobile view](requests-390.png)

## Quotes

| [Jobber](https://help.getjobber.com/_astro/22908997084823.C0PElhS4_Z1qdsbW.webp) | Mendline |
| --- | --- |
| ![Jobber Quotes](https://help.getjobber.com/_astro/22908997084823.C0PElhS4_Z1qdsbW.webp) | ![Mendline Quotes](estimates-pair.png) |

Pending offers appear first with a deadline and total. Each offer links to the repair for comparison of materials, costs and disposition before acceptance. [Mobile view](estimates-390.png)

## Appointments

| [Jobber](https://help.getjobber.com/_astro/22908997100823.Bn6YLaZ0_2wXEj7.webp) | Mendline |
| --- | --- |
| ![Jobber Appointments](https://help.getjobber.com/_astro/22908997100823.Bn6YLaZ0_2wXEj7.webp) | ![Mendline Appointments](appointments-pair.png) |

The published account has upcoming visits. This account has past carrier windows, with destination and delivery status. Recovery appointments open the associated claim. [Mobile view](appointments-390.png)

## Invoice detail

| [Jobber](https://help.getjobber.com/_astro/27313070224919.D97atv6w_Z2iqtOu.webp) | Mendline |
| --- | --- |
| ![Jobber Invoice detail](https://help.getjobber.com/_astro/27313070224919.D97atv6w_Z2iqtOu.webp) | ![Mendline Invoice detail](invoice-pair.png) |

A settled invoice shows the itemized charges beside the total and settlement record. Mendline has no card checkout or tipping. Delivery and claims remain separate. [Mobile view](invoice-390.png)

## Navigation checks

[Desktop overview](overview-1280.png) · [Mobile overview](overview-390.png) · [Invoice list](billing-1280.png) · [Mobile invoice list](billing-390.png)

The overview shows the request, latest activity, textile and next action. The full service record remains available for reviewing several stages together. New requests have their own form. The original material instructions and versioned authorization remain repair-specific.

Run `PALE_MENDLINE_PORTAL_SCREENSHOTS=/tmp/mendline-portal node tests/portal-browser.cjs` from the app directory. [Results](checks.json) compare record counts with Agent reads, open the first record in each list at 1280 and 390 pixels, check its repair reference and return with Back. The test also checks the status filter, mobile reload and absence of a duplicate overview form. The [photograph gallery](../../../dataset/photos/README.md) identifies the reference pictures and their licenses.
