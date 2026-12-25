import { test, expect } from '@playwright/test';

const routes = [
  ['/kalkulyator-grunta/', '600 л'],
  ['/kalkulyator-shchebnya/', '1,05 м³'],
  ['/kalkulyator-peska/', '0,42 м³'],
];

for (const width of [390, 1440]) {
  test(`critical calculation, invalid state and restoration at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    for (const [route, expected] of routes) {
      await page.goto(route);
      await page.getByRole('button', { name: 'Подставить пример' }).click();
      await expect(page.locator('#result-primary')).toHaveText(expected);
      await page.locator('#length').fill('bad');
      await expect(page.locator('#result-valid')).toBeHidden();
      await expect(page.locator('#mobile-result')).toBeHidden();
      await page.getByRole('button', { name: 'Подставить пример' }).click();
      await page.reload();
      await expect(page.locator('#result-primary')).toHaveText(expected);
      if (width === 390) await expect(page.locator('#mobile-result')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      expect(errors).toEqual([]);
    }
  });
}
