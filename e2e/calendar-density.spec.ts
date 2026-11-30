import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/progress') return route.abort();
    const events = Array.from({ length: 12 }, (_, i) => ({
      id: `crowded-${i}`,
      calendarId: 'primary',
      summary: `${i < 8 ? 'All-day planning' : 'Project review'} ${i + 1} with a long descriptive title that must stay readable`,
      start:
        i === 7
          ? { dateTime: '2026-10-19T00:00:00+03:00' }
          : i < 8
            ? { date: '2026-10-19' }
            : { dateTime: `2026-10-19T${String(i + 1).padStart(2, '0')}:00:00+03:00` },
      end:
        i === 7
          ? { dateTime: '2026-10-19T23:59:00+03:00' }
          : i < 8
            ? { date: '2026-10-20' }
            : { dateTime: `2026-10-19T${String(i + 2).padStart(2, '0')}:00:00+03:00` },
    }));
    let data: unknown = [];
    if (path === '/api/session')
      data = {
        csrf: 'fixture',
        demo: true,
        owner: 'layout@example.org',
        preferences: { timeZone: 'Europe/Istanbul', language: 'en' },
      };
    if (path === '/api/calendars') data = [{ id: 'primary', summary: 'Personal' }];
    if (path === '/api/events') data = events;
    if (path === '/api/history') data = { operations: [], jobs: [] };
    if (path === '/api/planner') data = { items: [], partial: false };
    await route.fulfill({ json: data });
  });
});

test('busy month stays bounded with every item available in the selected-day list', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByLabel('Go to date').fill('2026-10-19');
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  const cell = page
    .locator('.month-day')
    .filter({ has: page.getByRole('button', { name: 'Show 2026-10-19, 12 items', exact: true }) });
  await expect(cell.locator('.month-event')).toHaveCount(2);
  expect(
    await cell
      .locator('.month-more')
      .evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          el.parentElement!.parentElement!.getBoundingClientRect().bottom,
      ),
  ).toBe(true);
  await cell.locator('.month-more').click();
  await expect(page.locator('.month-agenda-event')).toHaveCount(12);
  expect(await cell.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(160);
  await expect(page.locator('.assistant-panel')).not.toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.runtime/screenshots/calendar-month-desktop.png', fullPage: true });
});

test('phone month shows the full schedule inline and dates jump to their items', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route('**/api/planner?*', (route) =>
    route.fulfill({
      json: {
        partial: false,
        items: [
          {
            id: 'completed-plan',
            source: 'program',
            sourceId: 'weekly-plan',
            status: 'done',
            summary: 'Finish calendar review',
            start: { dateTime: '2026-10-22T09:00:00+03:00' },
            end: { dateTime: '2026-10-22T10:00:00+03:00' },
          },
        ],
      },
    }),
  );
  await page.goto('/');
  await page.getByLabel('Go to date').fill('2026-10-20');
  const month = page.getByRole('button', { name: 'Month', exact: true });
  await month.click();
  const schedule = page.getByRole('region', { name: 'Month schedule' });
  const busyDate = page.getByRole('button', { name: 'Show 2026-10-19, 12 items', exact: true });
  const busyHeading = page.getByRole('heading', { name: 'Monday 19 October' });
  const busyDayItems = schedule
    .locator('.month-agenda-day')
    .filter({ has: busyHeading })
    .locator('.month-agenda-event');
  await expect(busyDayItems).toHaveCount(12);
  await expect(busyDayItems.nth(7).locator('time')).toHaveText('All day');
  await expect(schedule.getByRole('button', { name: /Finish calendar review.*Done/ })).toBeVisible();
  await expect(schedule.getByText('No items scheduled for this day.')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await schedule.getByRole('button', { name: 'Add event on this day' }).click();
  const editor = page.getByRole('dialog', { name: 'New event' });
  await expect(editor.getByLabel('Start', { exact: true })).toHaveValue('2026-10-20T09:00');
  await editor.getByRole('button', { name: 'Close', exact: true }).click();
  await busyDate.click();
  await expect(busyHeading).toBeFocused();
  await expect(busyHeading).toBeInViewport();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await schedule.getByRole('button', { name: 'Back to month dates' }).click();
  await expect(busyDate).toBeFocused();
  await expect(busyDate).toBeInViewport();

  await page.getByRole('button', { name: 'Search & filters' }).click();
  await page.getByRole('textbox', { name: 'Search events in this period' }).fill('Project review 12');
  await expect(month).toHaveAttribute('aria-pressed', 'true');
  await expect(schedule.locator('.month-agenda-event')).toHaveCount(1);
  await page.getByRole('button', { name: 'Clear calendar search' }).click();
  await expect(schedule.locator('.month-agenda-event')).toHaveCount(13);
  await page.getByRole('button', { name: 'Search & filters' }).click();
  await busyDate.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.runtime/screenshots/calendar-month-mobile.png', fullPage: false });
  await busyDayItems.last().click();
  await expect(page.getByLabel('Event title', { exact: true })).toHaveValue(/Project review 12/);
});

test('all-day records stay compact, expand explicitly and leave room for the timeline', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByLabel('Go to date').fill('2026-10-19');
  await page.getByRole('button', { name: 'Week', exact: true }).click();
  const cell = page.locator('.all-day-cell').first();
  await expect(cell.locator(':scope > .all-day-event')).toHaveCount(2);
  await expect(page.locator('.grid-event')).toHaveCount(4);
  expect(await cell.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(120);
  await cell.locator('summary').click();
  await expect(cell.locator('details')).toHaveAttribute('open', '');
  await expect(cell.locator('details .all-day-event')).toHaveCount(6);
  expect(await cell.evaluate((el) => el.getBoundingClientRect().height)).toBeLessThanOrEqual(120);
  await cell.locator('summary').click();
  for (const scrollTop of [0, 900]) {
    await page.locator('.week-scroll').evaluate((el, top) => {
      el.scrollTop = top;
    }, scrollTop);
    await expect
      .poll(async () => {
        const header = await page.locator('.day-header').first().boundingBox();
        const band = await cell.boundingBox();
        return Math.abs(band!.y - (header!.y + header!.height));
      })
      .toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: '.runtime/screenshots/calendar-week-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Day', exact: true }).click();
  await expect(page.locator('.all-day-cell')).toHaveCount(1);
  await page.locator('.week-scroll').evaluate((el) => {
    el.scrollTop = 1000;
  });
  await expect
    .poll(async () => {
      const header = await page.locator('.day-header').boundingBox();
      const band = await page.locator('.all-day-cell').boundingBox();
      return Math.abs(band!.y - (header!.y + header!.height));
    })
    .toBeLessThanOrEqual(1);
  await page.screenshot({ path: '.runtime/screenshots/calendar-day-pinned-mobile.png', fullPage: false });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Ask C.O.R.' }).click();
  await expect(page.locator('.assistant-panel')).toBeVisible();
});

test('first-of-month ranges and dark tablet layout remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByLabel('Go to date').fill('2026-11-01');
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(page.locator('.month-date').first()).toHaveAttribute('aria-label', /2026-10-26/);
  await expect(page.locator('.month-date')).toHaveCount(42);
  await page.getByLabel('Go to date').fill('2026-02-01');
  await expect(page.locator('.month-date').first()).toHaveAttribute('aria-label', /2026-01-26/);
  await expect(page.locator('.month-date')).toHaveCount(35);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.runtime/screenshots/calendar-tablet-dark.png', fullPage: true });
});
