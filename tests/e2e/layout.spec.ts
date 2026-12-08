import { expect, test } from '@playwright/test';

test('keeps the placeholder and primary tabs usable at narrow and wider widths', async ({ page }) => {
  await page.goto('/tabs/products');

  for (const width of [320, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const placeholder = page.locator('.feature-unavailable');
    await expect(placeholder).toBeVisible();
    await expect
      .poll(async () => {
        const bounds = await placeholder.boundingBox();
        return bounds !== null && bounds.x >= 0 && bounds.x + bounds.width <= width;
      })
      .toBe(true);
    await expect
      .poll(() =>
        page.locator('ion-content .inner-scroll').evaluate((element) => element.scrollWidth <= element.clientWidth),
      )
      .toBe(true);

    for (const name of ['Home', 'Products', 'Inventory', 'More']) {
      const tab = page.getByRole('tab', { name, exact: true });
      await expect(tab).toBeVisible();
      const bounds = await tab.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.width).toBeGreaterThanOrEqual(44);
      expect(bounds!.height).toBeGreaterThanOrEqual(44);
    }
  }
});
