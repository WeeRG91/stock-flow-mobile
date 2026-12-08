import { expect, test } from '@playwright/test';

test('updates page surfaces and selected tab when the system theme changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/tabs/more');

  const content = page.locator('ion-content');
  const background = page.locator('ion-content #background-content');
  const toolbar = page.locator('ion-toolbar .toolbar-background');
  const selectedTab = page.getByRole('tab', { name: 'More', exact: true, selected: true });

  await expect(background).toHaveCSS('background-color', 'rgb(245, 247, 251)');
  await expect(content).toHaveCSS('color', 'rgb(23, 36, 59)');
  await expect(toolbar).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(selectedTab).toHaveCSS('color', 'rgb(15, 118, 110)');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(background).toHaveCSS('background-color', 'rgb(17, 24, 39)');
  await expect(content).toHaveCSS('color', 'rgb(241, 245, 249)');
  await expect(toolbar).toHaveCSS('background-color', 'rgb(31, 41, 55)');
  await expect(selectedTab).toHaveCSS('color', 'rgb(94, 234, 212)');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(background).toHaveCSS('background-color', 'rgb(245, 247, 251)');
  await expect(page.getByRole('tab', { name: 'More', exact: true, selected: true })).toBeVisible();
});
