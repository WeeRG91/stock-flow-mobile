import { expect, test } from '@playwright/test';

for (const entryPath of ['/', '/home']) {
  test(`shows the home page when visiting ${entryPath}`, async ({ page }) => {
    await page.goto(entryPath);

    await expect(page).toHaveURL(/\/tabs\/home$/);
    await expect(page.getByRole('tab', { name: 'Home', exact: true })).toBeVisible();
    // Ionic's condensed title is also in the DOM; verify the visible toolbar title.
    await expect(page.locator('ion-header').first().locator('ion-title')).toHaveText('Stock Flow Mobile');
    await expect(page.locator('ion-header').first().locator('ion-title')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile', exact: true })).toBeVisible();

    await expect(
      page.getByText('Product and inventory features are not available yet.', { exact: true }),
    ).toBeVisible();
  });
}

test('navigates from Home to Products and back using the primary tabs', async ({ page }) => {
  await page.goto('/tabs/home');

  const homeTab = page.getByRole('tab', { name: 'Home', exact: true });
  const productsTab = page.getByRole('tab', { name: 'Products', exact: true });

  await expect(homeTab).toHaveAttribute('aria-selected', 'true');
  await productsTab.click();
  await expect(page).toHaveURL(/\/tabs\/products$/);
  await expect(productsTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: 'Home', exact: true, selected: false })).toBeVisible();
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Products catalogue', exact: true })).toBeVisible();
  await expect(page.getByText('Not available yet', { exact: true })).toBeVisible();

  await homeTab.click();
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(homeTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile', exact: true })).toBeVisible();
});

test('navigates through Inventory, Products and Home with one active tab', async ({ page }) => {
  await page.goto('/tabs/home');

  const inventoryTab = page.getByRole('tab', { name: 'Inventory', exact: true });
  await inventoryTab.click();
  await expect(page).toHaveURL(/\/tabs\/inventory$/);
  await expect(page.getByRole('tab', { name: 'Inventory', exact: true, selected: true })).toBeVisible();
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Inventory overview', exact: true })).toBeVisible();
  await expect(page.getByText('Warehouse stock information will be introduced in a future task.')).toBeVisible();

  await page.getByRole('tab', { name: 'Products', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/products$/);
  await expect(page.getByRole('heading', { name: 'Products catalogue', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Inventory', exact: true, selected: false })).toBeVisible();

  await page.getByRole('tab', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(page.getByRole('tab', { name: 'Home', exact: true, selected: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome to Stock Flow Mobile', exact: true })).toBeVisible();
});

test('opens More directly and navigates back to Home', async ({ page }) => {
  await page.goto('/tabs/more');

  for (const name of ['Home', 'Products', 'Inventory', 'More']) {
    await expect(page.getByRole('tab', { name, exact: true })).toBeVisible();
  }
  await expect(page.getByRole('tab', { name: 'More', exact: true, selected: true })).toBeVisible();
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'More options', exact: true })).toBeVisible();
  await expect(page.getByText('Sign in with your existing Stock Flow account.', { exact: true })).toBeVisible();

  await page.getByRole('tab', { name: 'Home', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/home$/);
  await expect(page.getByRole('tab', { name: 'Home', exact: true, selected: true })).toBeVisible();
  await page.getByRole('tab', { name: 'More', exact: true }).click();
  await expect(page).toHaveURL(/\/tabs\/more$/);
  await expect(page.getByRole('heading', { name: 'More options', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { selected: true })).toHaveCount(1);
});
