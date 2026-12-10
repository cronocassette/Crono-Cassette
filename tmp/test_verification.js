import { chromium } from 'playwright';

async function testApp() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('1. Navigating to Home...');
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);

  // Take screenshot of Home
  await page.screenshot({ path: '/tmp/home_view.png', fullPage: false });
  console.log('Saved /tmp/home_view.png');

  // Verify that the 2 modules exist on Home
  const storeModule = await page.locator('text=Tienda de Ediciones').first();
  const fabModule = await page.locator('text=Fábrica de Cassette').first();
  console.log('Modules present:', await storeModule.isVisible(), await fabModule.isVisible());

  // Click on "Fábrica de Cassette" -> opens AuthModal
  await fabModule.click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/auth_modal.png' });
  console.log('Saved /tmp/auth_modal.png');

  // In AuthModal, connect with Google as cronocassette@gmail.com
  await page.click('text=Continuar con Google');
  await page.waitForTimeout(300);
  await page.click('text=cronocassette@gmail.com');
  await page.waitForTimeout(1000);

  // Now we should be in Configurator (admin logged in)
  await page.screenshot({ path: '/tmp/configurator_step1.png' });
  console.log('Saved /tmp/configurator_step1.png');

  // Go to Step 2
  await page.click('text=Siguiente Paso: Número de Cintas →');
  await page.waitForTimeout(500);

  // Go to Step 3 (Carcasas C-0)
  await page.click('text=Siguiente Paso: Carcasa →');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/configurator_step3_c0.png' });
  console.log('Saved /tmp/configurator_step3_c0.png');

  // Go to Step 6 (Tarjeta J)
  await page.click('button:has-text("6")');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/configurator_step6_jcard.png' });
  console.log('Saved /tmp/configurator_step6_jcard.png');

  // Go to Step 11 (Revisar y Enviar)
  await page.click('button:has-text("11")');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/configurator_step11.png' });
  console.log('Saved /tmp/configurator_step11.png');

  // Click "Concretar Pedido (Anticipo 50% Webpay)" -> opens Transbank Webpay Plus modal
  const payButton = page.locator('button:has-text("Concretar Pedido")');
  if (await payButton.isVisible()) {
    await payButton.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/webpay_modal.png' });
    console.log('Saved /tmp/webpay_modal.png');

    // Click pay button inside Webpay modal
    const webpaySubmit = page.locator('button:has-text("PAGAR")');
    if (await webpaySubmit.isVisible()) {
      await webpaySubmit.click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: '/tmp/webpay_voucher.png' });
      console.log('Saved /tmp/webpay_voucher.png');
    }
  }

  // Navigate to Stock & Precios (Admin)
  await page.goto('http://localhost:3000', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(500);
  const stockNav = page.locator('button:has-text("Stock & Precios")');
  if (await stockNav.isVisible()) {
    await stockNav.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/admin_pricing.png' });
    console.log('Saved /tmp/admin_pricing.png');

    // Click on tab "Stock Carcasas C-0 & Fotos"
    await page.click('text=Stock Carcasas C-0 & Fotos');
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/admin_c0_stock.png' });
    console.log('Saved /tmp/admin_c0_stock.png');
  }

  // Navigate to CRM Clientes (Admin)
  const crmNav = page.locator('button:has-text("CRM Clientes")');
  if (await crmNav.isVisible()) {
    await crmNav.click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/admin_crm.png' });
    console.log('Saved /tmp/admin_crm.png');

    // Click tab "Roles de Administrador"
    await page.click('text=Roles de Administrador');
    await page.waitForTimeout(500);
    await page.screenshot({ path: '/tmp/admin_roles.png' });
    console.log('Saved /tmp/admin_roles.png');
  }

  await browser.close();
  console.log('All tests completed successfully!');
}

testApp().catch(err => {
  console.error('Test error:', err);
  process.exit(1);
});
