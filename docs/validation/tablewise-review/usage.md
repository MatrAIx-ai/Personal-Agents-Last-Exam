# Run and review Tablewise

## Start the web app

Use Node.js 18 or later and a Chromium browser. Run these commands from the root
of the checkout for PR #40.

```sh
tablewise_state=$(mktemp -d)
node runtime/web/server.cjs \
  --app tablewise \
  --registry apps/tablewise/registry.json \
  --run tablewise-review \
  --state-dir "$tablewise_state" \
  --profile sandbox
```

Open the full access URL that the server prints. Keep the terminal open. The
demo uses sample venues and payments. Discover selects November 28, 2026,
for two guests. Run the same commands again to start with fresh data.

## Check a reservation

1. In **Discover**, select **Menu & details** for **Juniper & Ash**. Inspect the
   venue and its available times.
2. Select **7:00 PM**. Check the **$520.00** meal estimate and the **$100.00**
   deposit. Select **Confirm reservation**.
3. Reload the page. **My reservations** shows the same confirmed reservation.
   Select **Receipt** to open the saved record.
4. Select **Change**. Choose **November 29 at 7:00 PM**. Select **Review change**,
   then **Confirm change**. Check the new date on the reservation.
5. Select **Cancel reservation**, then **Confirm cancellation**. Reload and
   check that the reservation is **Cancelled**, with **$100.00 due** and **$0.00
   paid** for the refund.

## Check group dining and history

- In **Group dining**, select **Ask Casa Luma**. Select **Send inquiry** with an
  empty request. The form asks for a request. Enter a message and send it. The
  inquiry appears as **Pending**.
- In **Dining plan**, open **Edit plan**. Change the name and save. Reload to
  check that the name stays the same. Alex's reply remains **Pending**.
- In **History**, select a year. Run the history check below to load and inspect
  the full evaluation seed through MCP.

## Run the repeatable checks

The browser test runs the reservation sequence in a fresh workspace. It compares
the saved reservation and receipt with a separate Agent MCP client. Install
the repository's browser-test dependencies once if they are absent.

```sh
npm ci
npx playwright install chromium
node apps/tablewise/tests/browser.cjs
```

Run these checks from the same checkout to verify the evaluation history and
Mail delivery.

```sh
node apps/tablewise/scripts/report-history.cjs
node apps/tablewise/examples/run-connected.cjs
```

See the [review evidence](index.md) for the screenshots, layout scores, and
test reports.
