import { test, expect } from '@playwright/test';

test('mobile workspace keeps navigation reachable and pages within the screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const quick = page.getByRole('navigation', { name: 'Quick navigation' });
  await expect(quick).toBeVisible();
  await expect(page.locator('.single-day')).toBeVisible();
  const filters = page.getByRole('button', { name: 'Search & filters' });
  const search = page.getByRole('textbox', { name: 'Search events in this period' });
  await expect(search).toBeHidden();
  await filters.click();
  await expect(search).toBeVisible();
  await filters.click();
  await expect(search).toBeHidden();
  for (const name of ['Today', 'Calendar', 'Assistant', 'Routines']) {
    await quick.getByRole('button', { name, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(quick).toBeInViewport();
  }
  await quick.getByRole('button', { name: 'More pages' }).click();
  const menu = page.getByRole('navigation', { name: 'Workspace', exact: true });
  await expect(menu).toBeVisible();
  await menu.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(menu).not.toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '.runtime/screenshots/mobile-settings.png', fullPage: true });
  await quick.getByRole('button', { name: 'Assistant', exact: true }).click();
  await expect(page.locator('#chat-input')).toBeInViewport();
  await page.screenshot({ path: '.runtime/screenshots/mobile-assistant.png', fullPage: true });
  await page.setViewportSize({ width: 360, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('#chat-input')).toBeInViewport();
});

test.describe('phone composer', () => {
  test.use({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });

  test('keeps the send button reachable and Enter inserts a newline', async ({ page }) => {
    await page.goto('/#assistant');
    const input = page.locator('#chat-input');
    await input.fill('First line');
    await input.press('End');
    await input.press('Enter');
    await input.pressSequentially('Second line');
    await expect(input).toHaveValue('First line\nSecond line');
    await page.setViewportSize({ width: 360, height: 375 });
    await expect(page.getByRole('button', { name: 'Send message' })).toBeInViewport();
    await expect(page.getByRole('navigation', { name: 'Quick navigation' })).toBeHidden();
    await input.blur();
    await expect(page.getByRole('navigation', { name: 'Quick navigation' })).toBeInViewport();
  });
});
