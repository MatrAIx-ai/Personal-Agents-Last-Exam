'use strict';

// Capture the ordered GUI evidence from the running Health Hub host.
// Usage: node apps/health-hub/scripts/capture_evidence.cjs <host-access-url>
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '../evidence');
const accessUrl = process.argv[2];
if (!accessUrl) throw new Error('Pass the Health Hub host access URL as the first argument.');

async function main() {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.HEALTH_HUB_CHROMIUM_PATH ? { executablePath: process.env.HEALTH_HUB_CHROMIUM_PATH } : {})
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('dialog', (dialog) => dialog.accept());

  const shot = async (folder, name) => {
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(root, folder, name), animations: 'disabled' });
  };
  const go = async (hash) => {
    await page.goto(`${new URL(accessUrl).origin}/${hash}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hub-main');
    await page.waitForTimeout(1400);
  };
  const submitAndWait = async (selector) => {
    await page.locator(selector).click();
    await page.waitForTimeout(2200);
    if (await page.locator('#add-workout-dialog').evaluate((dialog) => dialog.open)) {
      const toast = await page.locator('#toast').innerText().catch(() => '');
      throw new Error(`Activity form did not close after submit. ${toast}`);
    }
  };

  try {
    await page.goto(accessUrl, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#overview-activities-tbody tr');
    await page.waitForTimeout(1000);

    // 01: Dashboard, unified Health page, gaps, validation, and the separate Health plots.
    await go('#/overview'); await shot('01_biometrics', '01_overview.png');
    await go('#/health'); await shot('01_biometrics', '02_health.png');
    await page.locator('#metrics-start').fill('2025-10-14');
    await page.locator('#metrics-end').fill('2025-10-15');
    await submitAndWait('#metrics-filter-form button[type="submit"]');
    await shot('01_biometrics', '03_gap.png');
    await page.locator('#metrics-start').fill('2025-12-31');
    await page.locator('#metrics-end').fill('2025-01-01');
    await submitAndWait('#metrics-filter-form button[type="submit"]');
    await shot('01_biometrics', '04_invalid.png');
    // Restore a valid range so later GUI mutations can refresh the complete app state.
    await page.locator('#metrics-start').fill('2025-10-01');
    await page.locator('#metrics-end').fill('2026-12-31');
    await submitAndWait('#metrics-filter-form button[type="submit"]');
    await go('#/health');
    await page.locator('.plot-grid').scrollIntoViewIfNeeded();
    await shot('01_biometrics', '05_trends.png');

    // 02: Plan, complete, and cancel activities through the GUI.
    await go('#/workouts'); await shot('02_workouts', '01_initial.png');
    const actionRow = page.locator('#workouts-tbody tr').first();
    await actionRow.getByRole('button', { name: /Actions for/ }).click();
    await shot('02_workouts', '06_actions_menu.png');
    await page.keyboard.press('Escape');
    await page.locator('#activities-add-btn').click();
    await page.locator('#wkt-title').fill('Evidence tempo session');
    await page.locator('#wkt-activity').selectOption('tempo_run');
    await page.locator('#wkt-scheduled').fill('2026-01-05T07:00');
    await page.locator('#wkt-duration').fill('50');
    await page.locator('#wkt-distance').fill('10');
    await page.locator('#wkt-weather').selectOption('Fair');
    await shot('02_workouts', '02_form.png');
    await submitAndWait('#plan-workout-form button[type="submit"]');
    // The newly scheduled session sorts to the first row.
    const planned = page.locator('#workouts-tbody tr').first();
    await planned.waitFor();
    await shot('02_workouts', '03_planned.png');
    await planned.getByRole('button', { name: /Actions for/ }).click();
    await page.getByRole('button', { name: 'View details' }).click();
    await page.getByRole('button', { name: 'Complete' }).click();
    await page.waitForTimeout(1800);
    await go('#/workouts');
    await shot('02_workouts', '04_completed.png');

    await page.locator('#activities-add-btn').click();
    await page.locator('#wkt-title').fill('Evidence cancelled session');
    await page.locator('#wkt-activity').selectOption('running');
    await page.locator('#wkt-scheduled').fill('2026-01-06T07:00');
    await page.locator('#wkt-duration').fill('35');
    await submitAndWait('#plan-workout-form button[type="submit"]');
    const cancelled = page.locator('#workouts-tbody tr').first();
    await cancelled.waitFor();
    await cancelled.getByRole('button', { name: /Actions for/ }).click();
    await page.getByRole('button', { name: 'View details' }).click();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.waitForTimeout(1800);
    await go('#/workouts');
    await shot('02_workouts', '05_cancelled.png');

    // 03: Goal validation, creation, detail view, and archive lifecycle.
    await go('#/goals'); await shot('03_goals', '01_initial.png');
    await page.locator('#goals-list .row-action-trigger').first().click();
    await shot('03_goals', '06_actions_menu.png');
    await page.keyboard.press('Escape');
    await page.locator('#open-add-goal-btn').click();
    await page.locator('#goal-title').fill('Evidence weekly distance');
    await page.locator('#goal-metric').selectOption('running_distance_km');
    await page.locator('#goal-target').fill('40');
    await page.locator('#goal-maximum').fill('20');
    await page.locator('#create-goal-form button[type="submit"]').click();
    await shot('03_goals', '02_invalid.png');
    await page.locator('#goal-maximum').fill('60');
    await page.locator('#goal-description').fill('A weekly target tracked from logged running activities.');
    await page.locator('#create-goal-form button[type="submit"]').click();
    await page.waitForTimeout(1800);
    const goal = page.locator('#goals-list .goal-row').filter({ hasText: 'Evidence weekly distance' });
    await goal.waitFor();
    await shot('03_goals', '03_planned.png');
    await goal.click();
    await page.waitForTimeout(700);

    // Commit a concurrent edit from a second GUI session, then exercise the stale-version guard here.
    const concurrentPage = await context.newPage();
    await concurrentPage.goto(`${new URL(accessUrl).origin}/#/goals`, { waitUntil: 'domcontentloaded' });
    await concurrentPage.waitForSelector('#goals-list .goal-row');
    await concurrentPage.locator('#goals-list .goal-row').filter({ hasText: 'Evidence weekly distance' }).click();
    await concurrentPage.getByRole('button', { name: 'Edit goal' }).click();
    await concurrentPage.locator('#goal-description').fill('Concurrent edit used to verify stale updates are rejected.');
    await concurrentPage.locator('#create-goal-form button[type="submit"]').click();
    await concurrentPage.waitForTimeout(1600);
    await concurrentPage.close();
    await page.getByRole('button', { name: 'Mark achieved' }).click();
    await page.waitForTimeout(700);
    await shot('03_goals', '05_stale_version.png');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#detail-title');
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Abandon' }).click();
    await page.waitForTimeout(1800);
    await shot('03_goals', '04_archived.png');

    // 04: Routine draft -> active -> archived.
    await go('#/routines'); await shot('04_routines', '01_initial.png');
    await page.locator('#open-add-routine-btn').click();
    await page.locator('#rtn-title').fill('Evidence morning routine');
    await page.locator('#rtn-block-name').fill('Mobility warm-up');
    await page.locator('#rtn-block-duration').fill('18');
    await shot('04_routines', '05_add_dialog.png');
    await submitAndWait('#create-routine-form button[type="submit"]');
    const routine = page.locator('.routine-card').filter({ hasText: 'Evidence morning routine' });
    await routine.waitFor();
    await shot('04_routines', '02_drafted.png');
    await routine.getByRole('button', { name: /Actions for/ }).click();
    await shot('04_routines', '06_actions_menu.png');
    await page.keyboard.press('Escape');
    await routine.getByRole('button', { name: /Actions for/ }).click();
    await page.getByRole('button', { name: 'Activate routine' }).click();
    await page.waitForTimeout(1800);
    await shot('04_routines', '03_activated.png');
    await routine.getByRole('button', { name: /Actions for/ }).click();
    await page.getByRole('button', { name: 'Archive routine' }).click();
    await page.waitForTimeout(1800);
    await shot('04_routines', '04_archived.png');

    console.log('Updated ordered Health Hub screenshots in evidence/01_biometrics through evidence/04_routines.');
  } finally {
    await browser.close();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
