import { expect, Page, test } from '@playwright/test';

function getCreds(role: 'ADMIN' | 'AUDITOR' | 'TECHNICIAN') {
  const username = process.env[`EVAL_${role}_USERNAME`];
  const password = process.env[`EVAL_${role}_PASSWORD`];
  if (!username || !password) {
    throw new Error(`Missing EVAL_${role}_USERNAME or EVAL_${role}_PASSWORD env var.`);
  }
  return { username, password };
}

async function loginAs(page: Page, role: 'ADMIN' | 'AUDITOR' | 'TECHNICIAN') {
  const { username, password } = getCreds(role);
  await page.goto('/login');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: 'Warehouse Floor Map' })).toBeVisible();
}

async function findFirstFreeSlot(page: Page): Promise<string> {
  const freeSlot = page.locator('button[data-testid^="slot-"]:has-text("Free")').first();
  await expect(freeSlot).toBeVisible();
  const testId = await freeSlot.getAttribute('data-testid');
  if (!testId) throw new Error('Could not find free slot testId');
  return testId.replace('slot-', '');
}

test('RBAC navigation and controls per role', async ({ page }) => {
  await loginAs(page, 'AUDITOR');
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Load Pallet' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Logout' }).click();

  await loginAs(page, 'TECHNICIAN');
  await expect(page.getByRole('button', { name: 'Load Pallet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Users' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Logout' }).click();

  await loginAs(page, 'ADMIN');
  await expect(page.getByRole('button', { name: 'Load Pallet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Users' })).toBeVisible();
});

test('Technician can load and unload a pallet in a free slot', async ({ page }) => {
  await loginAs(page, 'TECHNICIAN');
  const slot = await findFirstFreeSlot(page);
  const unique = Date.now();
  const palletNum = `PLT-E2E-${unique}`;
  const barcode = `BC-E2E-${unique}`;

  await page.getByTestId(`slot-${slot}`).click();
  await page.getByLabel('Pallet Number').fill(palletNum);
  await page.getByLabel('Barcode').fill(barcode);
  await page.getByLabel('Item / Product Name').fill('E2E Test Widget');
  await page.getByLabel('Quantity').fill('15');
  await page.getByRole('button', { name: 'Submit Load' }).click();

  const slotBtn = page.getByTestId(`slot-${slot}`);
  await expect(slotBtn).toContainText('Occupied');
  await expect(slotBtn).toContainText(palletNum);

  await slotBtn.click();
  await expect(page.getByText('E2E Test Widget', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Unload Pallet' }).click();
  await expect(slotBtn).toContainText('Free');
});

test('Multi-session map syncs within 5 seconds', async ({ browser }) => {
  const techCtx = await browser.newContext();
  const audCtx = await browser.newContext();
  const techPage = await techCtx.newPage();
  const audPage = await audCtx.newPage();

  try {
    await loginAs(techPage, 'TECHNICIAN');
    await loginAs(audPage, 'AUDITOR');

    const slot = await findFirstFreeSlot(techPage);
    const unique = Date.now();
    const palletNum = `PLT-SYNC-${unique}`;

    await techPage.getByTestId(`slot-${slot}`).click();
    await techPage.getByLabel('Pallet Number').fill(palletNum);
    await techPage.getByLabel('Barcode').fill(`BC-SYNC-${unique}`);
    await techPage.getByLabel('Item / Product Name').fill('Sync Item');
    await techPage.getByLabel('Quantity').fill('8');
    await techPage.getByRole('button', { name: 'Submit Load' }).click();

    await expect(audPage.getByTestId(`slot-${slot}`)).toContainText(palletNum, { timeout: 5000 });

    // Cleanup
    await techPage.getByTestId(`slot-${slot}`).click();
    await techPage.getByRole('button', { name: 'Unload Pallet' }).click();
    await expect(techPage.getByTestId(`slot-${slot}`)).toContainText('Free');
  } finally {
    await techCtx.close();
    await audCtx.close();
  }
});

test('Shuttle status and Auditor dashboard render DB-backed data', async ({ page }) => {
  await loginAs(page, 'AUDITOR');
  await page.getByRole('link', { name: 'Shuttle' }).click();
  await expect(page.getByText('SH-01')).toBeVisible();
  await expect(page.getByText('%')).toBeVisible();

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page.getByText('7-Day Occupancy & Free Capacity')).toBeVisible();
  await expect(page.getByText('Active Pallets')).toBeVisible();
  await expect(page.getByText('Recent Stock Movements')).toBeVisible();
});

test('Admin can create, edit, and delete a user', async ({ page }) => {
  await loginAs(page, 'ADMIN');
  await page.getByRole('link', { name: 'Users' }).click();

  const tempUser = `e2e_user_${Date.now()}`;
  await page.getByRole('button', { name: 'Create User' }).click();
  await page.getByLabel('Username').fill(tempUser);
  await page.getByLabel('Password').fill('TempPass12345!');
  await page.getByLabel('Role').selectOption('technician');
  await page.getByRole('button', { name: 'Create', exact: true }).click();

  const row = page.locator('tr', { hasText: tempUser });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Edit / Reset' }).click();
  await page.getByLabel('Role').selectOption('auditor');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('auditor');

  await row.getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);
});

test('Duplicate pallet number returns 409 conflict error in Load dialog', async ({ page }) => {
  await loginAs(page, 'TECHNICIAN');
  const slot1 = await findFirstFreeSlot(page);
  const unique = Date.now();
  const palletNum = `PLT-DUP-${unique}`;

  await page.getByTestId(`slot-${slot1}`).click();
  await page.getByLabel('Pallet Number').fill(palletNum);
  await page.getByLabel('Barcode').fill(`BC-DUP1-${unique}`);
  await page.getByLabel('Item / Product Name').fill('Valve');
  await page.getByLabel('Quantity').fill('5');
  await page.getByRole('button', { name: 'Submit Load' }).click();
  await expect(page.getByTestId(`slot-${slot1}`)).toContainText(palletNum);

  const slot2 = await findFirstFreeSlot(page);
  await page.getByTestId(`slot-${slot2}`).click();
  await page.getByLabel('Pallet Number').fill(palletNum);
  await page.getByLabel('Barcode').fill(`BC-DUP2-${unique}`);
  await page.getByLabel('Item / Product Name').fill('Valve');
  await page.getByLabel('Quantity').fill('5');
  await page.getByRole('button', { name: 'Submit Load' }).click();
  await expect(page.getByRole('alert')).toContainText('Conflict');

  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByTestId(`slot-${slot1}`).click();
  await page.getByRole('button', { name: 'Unload Pallet' }).click();
  await expect(page.getByTestId(`slot-${slot1}`)).toContainText('Free');
});

test('Direct URL navigation respects RBAC and mobile layout fits 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await loginAs(page, 'TECHNICIAN');

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/users');
  await expect(page).toHaveURL(/\/$/);

  await expect(page.getByTestId('slot-A1')).toBeVisible();
  await expect(page.getByTestId('slot-E5')).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Shuttle' })).toBeVisible();
  await page.getByRole('button', { name: 'Close navigation' }).click();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 2
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test('Technician can shift a pallet to another free slot', async ({ page }) => {
  await loginAs(page, 'TECHNICIAN');
  const slot1 = await findFirstFreeSlot(page);
  const unique = Date.now();
  const palletNum = `PLT-SHIFT-${unique}`;

  await page.getByTestId(`slot-${slot1}`).click();
  await page.getByLabel('Pallet Number').fill(palletNum);
  await page.getByLabel('Barcode').fill(`BC-SHIFT-${unique}`);
  await page.getByLabel('Item / Product Name').fill('Shift Bearing');
  await page.getByLabel('Quantity').fill('12');
  await page.getByRole('button', { name: 'Submit Load' }).click();
  await expect(page.getByTestId(`slot-${slot1}`)).toContainText(palletNum);

  const slot2 = await findFirstFreeSlot(page);
  await page.getByTestId(`slot-${slot1}`).click();
  await page.getByLabel('Shift destination').selectOption(slot2);
  await page.getByRole('button', { name: 'Shift Pallet' }).click();

  await expect(page.getByTestId(`slot-${slot1}`)).toContainText('Free');
  await expect(page.getByTestId(`slot-${slot2}`)).toContainText(palletNum);

  // Cleanup
  await page.getByTestId(`slot-${slot2}`).click();
  await page.getByRole('button', { name: 'Unload Pallet' }).click();
  await expect(page.getByTestId(`slot-${slot2}`)).toContainText('Free');
});

const API_BASE = (
  process.env.VITE_API_BASE_URL ??
  process.env.API_BASE_URL ??
  process.env.REACT_APP_API_BASE_URL ??
  'http://127.0.0.1:8000'
).replace(/\/+$/, '');

test('Auditor 403 enforcement and A1 rejection on API', async ({ page, request }) => {
  await loginAs(page, 'AUDITOR');
  const audToken = await page.evaluate(() => localStorage.getItem('wms_token'));
  expect(audToken).toBeTruthy();

  const freeSlot = await findFirstFreeSlot(page);
  await expect(page.getByTestId(`slot-${freeSlot}`)).toBeDisabled();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  const loadRes = await request.post(`${API_BASE}/api/pallets/load/`, {
    headers: { Authorization: `Token ${audToken}` },
    data: { pallet_number: 'P-AUD', barcode: 'B-AUD', item_name: 'X', quantity: 1, location: freeSlot },
  });
  expect(loadRes.status()).toBe(403);

  const usersRes = await request.get(`${API_BASE}/api/users/`, {
    headers: { Authorization: `Token ${audToken}` },
  });
  expect(usersRes.status()).toBe(403);

  await page.getByRole('button', { name: 'Logout' }).click();
  await loginAs(page, 'TECHNICIAN');
  const techToken = await page.evaluate(() => localStorage.getItem('wms_token'));
  const a1Res = await request.post(`${API_BASE}/api/pallets/load/`, {
    headers: { Authorization: `Token ${techToken}` },
    data: { pallet_number: 'P-A1', barcode: 'B-A1', item_name: 'X', quantity: 1, location: 'A1' },
  });
  expect(a1Res.status()).toBe(400);
});

test('Password reset revokes token and logs user out on 401', async ({ browser }) => {
  const adminCtx = await browser.newContext();
  const userCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  const userPage = await userCtx.newPage();
  const tempUser = `e2e_401_${Date.now()}`;

  try {
    await loginAs(adminPage, 'ADMIN');
    await adminPage.getByRole('link', { name: 'Users' }).click();
    await adminPage.getByRole('button', { name: 'Create User' }).click();
    await adminPage.getByLabel('Username').fill(tempUser);
    await adminPage.getByLabel('Password').fill('InitialPass123!');
    await adminPage.getByLabel('Role').selectOption('technician');
    await adminPage.getByRole('button', { name: 'Create', exact: true }).click();
    const row = adminPage.locator('tr', { hasText: tempUser });
    await expect(row).toBeVisible();

    await userPage.goto('/login');
    await userPage.getByLabel('Username').fill(tempUser);
    await userPage.getByLabel('Password').fill('InitialPass123!');
    await userPage.getByRole('button', { name: 'Sign In' }).click();
    await expect(userPage.getByRole('heading', { name: 'Warehouse Floor Map' })).toBeVisible();

    await row.getByRole('button', { name: 'Edit / Reset' }).click();
    await adminPage.getByLabel('New Password (optional)').fill('ResetPass123!');
    await adminPage.getByRole('button', { name: 'Save' }).click();
    await expect(adminPage.getByRole('dialog')).toHaveCount(0);

    await userPage.getByRole('button', { name: 'Refresh' }).click();
    await expect(userPage).toHaveURL(/\/login$/, { timeout: 5000 });

    await row.getByRole('button', { name: 'Delete' }).click();
    await expect(row).toHaveCount(0);
  } finally {
    await userCtx.close();
    await adminCtx.close();
  }
});
