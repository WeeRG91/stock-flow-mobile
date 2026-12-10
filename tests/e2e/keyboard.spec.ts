import { expect, test } from './fixtures';

test('supports primary navigation using Tab and Enter', async ({ page }) => {
  await page.goto('/tabs/home');
  const homeTab = page.getByRole('tab', { name: 'Home', exact: true });
  const productsTab = page.getByRole('tab', { name: 'Products', exact: true });

  await expect(homeTab).toBeVisible();
  // Ionic installs focus tracking from an idle callback. Probe its public API,
  // then remove the probe indication before exercising real keyboard events.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const app = document.querySelector<
          HTMLElement & {
            setFocus?: (elements: HTMLElement[]) => Promise<void>;
          }
        >('ion-app');
        const home = Array.from(document.querySelectorAll<HTMLElement & { tab?: string }>('ion-tab-button')).find(
          (element) => element.tab === 'home',
        );
        if (!app?.setFocus || !home) return false;
        await app.setFocus([home]);
        const ready = home.classList.contains('ion-focused');
        await app.setFocus([]);
        return ready;
      }),
    )
    .toBe(true);
  await page.keyboard.press('Tab');
  await expect(homeTab).toBeFocused();
  await expect(page.locator('ion-tab-button.ion-focused')).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(productsTab).toBeFocused();
  await expect
    .poll(() =>
      productsTab.evaluate((element) => {
        const indicator = getComputedStyle(element, '::after');
        return Number(indicator.opacity) > 0 && indicator.backgroundColor !== 'rgba(0, 0, 0, 0)';
      }),
    )
    .toBe(true);

  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/tabs\/products$/);
  await expect(page.getByRole('heading', { name: 'Products catalogue', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Products', exact: true, selected: true })).toBeVisible();
});
