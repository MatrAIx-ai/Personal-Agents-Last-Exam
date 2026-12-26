# Reference screenshots: notice

The images in this folder are screenshots of public web pages of E-ZPass New York
(https://www.e-zpassny.com) and Tolls by Mail New York (https://tollsbymailny.com, which
redirects to the shared e-zpassny.com site). One image (`mta-tolls-archive.png`) is a
web.archive.org (Wayback Machine) capture of the public MTA Bridges and Tunnels toll page
that the E-ZPass NY "Toll Rates" menu links to; it is labelled as an archive capture.

- The page content, logos and images belong to their respective owners (E-ZPass New York,
  Tolls by Mail New York and their operators, and the MTA for the archive capture).
- They are included only as review comparison evidence for the Crossway App's workflows
  (paying and disputing a toll bill or violation, vehicles and plates, prepaid balance
  replenishment, tag management, toll rates).
- They are NOT covered by the package license (MIT / CC0) and are NOT used as runtime
  assets of the App.
- Captured on 2026-11-28 (UTC) with headless Playwright Chromium (default user agent,
  1280x800 viewport) by `capture-reference.cjs`.
- No sign-in, no form input or submission, no account creation and no personal data were
  involved. The only interactions were opening navigation menus by hover, switching FAQ
  categories, expanding FAQ answers and stepping the home page alert carousel. The sample
  toll invoice and "DAV 999" plate on `tbm-pay-toll.png` are the site's own published
  illustrations.

## Signed-in account screens (added 2026-12-01 UTC)

The author has no E-ZPass account, so the reference for signed-in screens is official
public material that shows them with the publisher's own sample or masked data. These
files were captured on 2026-12-01 (UTC) by `capture-account-references.cjs` with
Playwright Chromium (default user agent, 1280px-wide viewport), without sign-in, account
creation, form input or submission:

- `tollsny-appstore-listing.jpg`: the public App Store listing of Tolls NY, the official
  E-ZPass New York and Tolls by Mail app (publisher: Conduent Inc.), captured as a full
  page; and five account screenshots published on that listing (`tollsny-app-*.png|jpg`),
  each opened at its own address and captured at its own size (600x1300).
- `patollpay-app-*.png|jpg`: three account screenshots published on the App Store
  listing of PA Toll Pay, the Pennsylvania Turnpike Commission's E-ZPass and Toll By
  Plate app. Account, invoice, plate and transponder numbers were masked by the publisher.
- `itr-guide-*.png|jpg`: single pages of the Indiana Toll Road's "New E-ZPass Site
  Tutorial" guides (Indiana Toll Road Concession Company, an E-ZPass agency), opened in
  Chromium's PDF viewer and fitted to the page width. They show signed-in web pages.
- `wsdot-guide-toll-bill-summary.jpg`: page 2 of a Washington State Department of
  Transportation Good To Go! guide, captured the same way. Its sample bill is in the
  name of "Sally Sunshine" at "123 address Ave NE", the publisher's own placeholder.

The same terms apply as above: the content, logos and marks belong to their publishers
(Conduent Inc. and E-ZPass New York, the Pennsylvania Turnpike Commission, the Indiana
Toll Road Concession Company, WSDOT, and Apple for the listing page frame); the files
are review comparison evidence only, are not covered by the package license and are not
runtime assets. They are kept to one image per screen compared. One guide page was left
out because it shows a person's name in the page header (page 2 of the Indiana "View
Account Balance" guide); another page of the same series shows the same account
summary with the name replaced by "LOGIN NAME" and is used instead. No image was
edited, cropped or drawn on.

Not captured: the official walkthrough videos cited in `../README.md` (Kansas Turnpike
Authority "DriveKS: How to Dispute Toll Activity" and others). They are cited by
address and time code only.

## Files

Per-file details (workflow, page title, final URL, requested URL, capture timestamp,
viewport, bytes, notes) and the list of blocked URLs are in `sources.json`.

| File | Workflow | Source URL |
| --- | --- | --- |
| tbm-pay-toll.png | pay_notice | https://www.e-zpassny.com/tbm/pay-toll |
| tbm-ways-to-pay.png | pay_notice | https://www.e-zpassny.com/tbm/ways-to-pay |
| tbm-faq-pay-toll-bill.png | pay_notice | https://www.e-zpassny.com/tbm/faq#payments |
| ezpass-faq-pay-violation.png | pay_notice | https://www.e-zpassny.com/faq#violations |
| tbm-faq-dispute-violation.png | dispute_notice | https://www.e-zpassny.com/tbm/faq#violations |
| tbm-faq-not-my-vehicle.png | dispute_notice | https://www.e-zpassny.com/tbm/faq#general-questions |
| ezpass-faq-dispute-violation.png | dispute_notice | https://www.e-zpassny.com/faq#violations |
| ezpass-faq-plates.png | vehicles_plates | https://www.e-zpassny.com/faq#vehicles-&-tags |
| ezpass-faq-update-account.png | vehicles_plates | https://www.e-zpassny.com/faq#account-updates |
| ezpass-faq-replenish.png | topup_replenish | https://www.e-zpassny.com/faq#payments |
| ezpass-home-rebill-alert.png | topup_replenish | https://www.e-zpassny.com/ |
| ezpass-faq-tags.png | transponder | https://www.e-zpassny.com/faq#vehicles-&-tags |
| ezpass-account-types.png | transponder | https://www.e-zpassny.com/ezpass/account-types |
| mta-tolls-archive.png | rates | https://web.archive.org/web/20261104030145/https://www.mta.info/fares-tolls/tolls (archive capture, snapshot 2026-11-04 03:01:45 UTC) |

| tollsny-appstore-listing.jpg | account screens (listing) | https://apps.apple.com/us/app/tolls-ny/id1503631764 |
| tollsny-app-dashboard.png | account overview | listing screenshot 3 of the above |
| tollsny-app-add-funds.png | add funds | listing screenshot 4 |
| tollsny-app-transactions.png | toll activity | listing screenshot 5 |
| tollsny-app-bills.jpg | notices, payment | listing screenshot 2 |
| tollsny-app-account-menu.png | account sections | listing screenshot 6 |
| patollpay-app-home.jpg | account overview | https://apps.apple.com/us/app/pa-toll-pay/id1448386870, screenshot 2 |
| patollpay-app-activity.jpg | toll activity | the same listing, screenshot 4 |
| patollpay-app-invoices.png | notices, payment | the same listing, screenshot 6 |
| itr-guide-my-vehicles.png | vehicles and tags | https://www.indianatollroad.org/wp-content/uploads/2023/08/Manage-Your-Vehicles-3.pdf, page 3 |
| itr-guide-make-a-payment.jpg | account summary, add funds | https://www.indianatollroad.org/wp-content/uploads/2023/08/Manage-Your-Payments-3.pdf, page 4 |
| itr-guide-unpaid-toll.jpg | one unpaid toll, payment | https://www.indianatollroad.org/wp-content/uploads/2023/08/Pay-Unpaid-Toll-3.pdf, page 3 |
| wsdot-guide-toll-bill-summary.jpg | bill summary, pay or dispute | https://wsdot.wa.gov/sites/default/files/2024-03/Toll-Guide-CreateAccountFromBill.pdf, page 2 |

The first fourteen files were captured on 2026-11-28 (UTC); the thirteen account-screen
files on 2026-12-01 (UTC). The exact image address of each listing screenshot is in
`sources.json` (`url`, with the listing in `listing_url`). The live MTA page
https://www.mta.info/fares-tolls/tolls returned HTTP 403 "Access Denied" to headless
Chromium and was not captured directly (see `blocked` in `sources.json`).
