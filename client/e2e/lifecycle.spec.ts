import { expect, test } from '@playwright/test';

const apiURL = process.env.E2E_API_URL ?? 'http://127.0.0.1:5000/api';
const demoPassword = process.env.DEMO_PASSWORD ?? 'TradeTrustDemo!2026';

// This is an integration smoke test: run it only against an isolated, seeded demo database.
test('signup, shop, checkout, merchant delivery, and customer order update', async ({ browser, page, request }) => {
  const reset = await request.post(`${apiURL}/demo/reset`);
  expect(reset.ok(), `Demo reset failed: ${await reset.text()}`).toBeTruthy();

  const email = `e2e+${Date.now()}@tradetrust.example`;
  await page.goto('/signup');
  await page.locator('#auth-name').fill('E2E Customer');
  await page.locator('#auth-email').fill(email);
  await page.locator('#auth-password').fill(demoPassword);
  await page.locator('input[type="radio"][value="customer"]').check();
  await page.getByRole('button', { name: /Create my account/ }).click();
  await expect(page).toHaveURL(/\/workspace\/dashboard/, { timeout: 30_000 });

  await page.goto('/products');
  await page.getByRole('searchbox', { name: 'Search products' }).fill('OnePlus Nord CE 3 Lite');
  const productCard = page.locator('.product-card-premium').filter({ hasText: 'OnePlus Nord CE 3 Lite' }).first();
  await expect(productCard).toBeVisible();
  const productName = (await productCard.locator('h3').innerText()).trim();
  await productCard.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.locator('.products-cart-link')).toContainText('1');

  await page.goto('/cart');
  await expect(page.locator('.cart-line')).toContainText(productName);
  await page.getByRole('link', { name: /Continue to checkout/ }).click();
  await expect(page.getByRole('heading', { name: 'Where should we deliver?' })).toBeVisible();

  await page.getByLabel('Recipient').fill('E2E Customer');
  await page.getByLabel('Phone').fill('9876543210');
  await page.getByLabel('Address line 1').fill('42 Demo Street');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('State').fill('Karnataka');
  await page.getByLabel('Pincode').fill('560001');
  await page.getByRole('button', { name: 'Continue to payment' }).click();

  await page.locator('input[value="pay_now"]').check();
  await page.getByRole('button', { name: /Check my eligibility/ }).click();
  await expect(page.locator('.eligibility-result')).toContainText('This option is available');
  await page.getByRole('button', { name: 'Review your order' }).click();
  await page.getByLabel('Test card number').fill('4242424242424242');
  await page.getByRole('button', { name: /Pay and place order/ }).click();
  await expect(page).toHaveURL(/\/order-success\//, { timeout: 30_000 });

  const merchantContext = await browser.newContext();
  try {
    const merchantPage = await merchantContext.newPage();
    await merchantPage.goto('/login');
    await merchantPage.locator('#auth-email').fill('gadget@tradetrust.example');
    await merchantPage.locator('#auth-password').fill(demoPassword);
    await merchantPage.getByRole('button', { name: /Sign in securely/ }).click();
    await expect(merchantPage).toHaveURL(/\/workspace\/merchant/, { timeout: 30_000 });
    await merchantPage.goto('/workspace/merchant/orders');

    const order = merchantPage.locator('.merchant-order-card').filter({ hasText: productName }).first();
    await expect(order).toBeVisible({ timeout: 30_000 });
    await order.getByRole('button', { name: 'Accept' }).click();
    await order.getByRole('button', { name: 'Mark packed' }).click();
    await order.getByPlaceholder('Courier tracking ID').fill(`E2E-${Date.now()}`);
    await order.getByRole('button', { name: 'Ship order' }).click();
    await order.getByRole('button', { name: 'Mark delivered' }).click();
    await expect(order).toContainText('Delivered');
  } finally {
    await merchantContext.close();
  }

  await page.goto('/workspace/orders');
  const customerOrder = page.locator('.order-card').filter({ hasText: productName }).first();
  await expect(customerOrder).toBeVisible({ timeout: 30_000 });
  await expect(customerOrder.locator('.status-tag')).toHaveAttribute('data-status', 'delivered');
});

test('low-score persona is declined for pay-later with visible reason codes', async ({ request, page }) => {
  const reset = await request.post(`${apiURL}/demo/reset`);
  expect(reset.ok(), `Demo reset failed: ${await reset.text()}`).toBeTruthy();

  const persona = await request.post(`${apiURL}/demo/switch-persona`, {
    data: { persona: 'low' }
  });
  expect(persona.ok(), `Persona switch failed: ${await persona.text()}`).toBeTruthy();
  const personaBody = await persona.json();
  const token = personaBody.data?.token;
  expect(token).toBeTruthy();

  await page.addInitScript(({ authToken, user, customerId }) => {
    localStorage.setItem('tradetrust.session', JSON.stringify({ token: authToken, user, customerId }));
  }, { authToken: token, user: personaBody.data?.user, customerId: personaBody.data?.customerId });

  await page.goto('/products');
  await page.getByRole('searchbox', { name: 'Search products' }).fill('OnePlus Nord CE 3 Lite');
  const productCard = page.locator('.product-card-premium').filter({ hasText: 'OnePlus Nord CE 3 Lite' }).first();
  await expect(productCard).toBeVisible();
  await productCard.getByRole('button', { name: 'Add to bag' }).click();

  await page.goto('/cart');
  await page.getByRole('link', { name: /Continue to checkout/ }).click();
  await page.getByRole('button', { name: 'Add address' }).click();
  await expect(page.getByLabel('Recipient')).toBeVisible();
  await page.getByLabel('Recipient').fill('Ravi Mehta');
  await page.getByLabel('Phone').fill('9876543210');
  await page.getByLabel('Address line 1').fill('12 Low Score Lane');
  await page.getByLabel('City').fill('Bengaluru');
  await page.getByLabel('State').fill('Karnataka');
  await page.getByLabel('Pincode').fill('560001');
  await page.getByRole('button', { name: 'Continue to payment' }).click();

  await page.locator('input[value="pay_later"]').check();
  await page.getByRole('button', { name: /Check my eligibility/ }).click();
  await expect(page.locator('.eligibility-result')).toContainText('not currently available');
  await expect(page.locator('.eligibility-result')).toContainText(/SCORE_BELOW_MIN|SCORE_IN_REVIEW_BAND|INSUFFICIENT_CREDIT_LIMIT/i);
});
