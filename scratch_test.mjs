import { chromium } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

(async () => {
  console.log('🚀 Launching Playwright browser audit on local app...');
  const outputDir = path.join(__dirname, 'test_screenshots');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  let browser;
  try {
    try {
      browser = await chromium.launch({ channel: 'chrome', headless: false });
      console.log('Using live Google Chrome browser');
    } catch (e) {
      console.log('Using Playwright bundled Chromium browser');
      browser = await chromium.launch({ headless: false });
    }

    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 }
    });
    const page = await context.newPage();

    console.log('🌐 1. Navigating to Home Page http://localhost:3000 ...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(outputDir, '01_homepage_dark.png') });

    // Test Theme Toggle to Light Mode
    console.log('☀️ 2. Toggling theme to Light Mode...');
    const themeBtn = await page.$('.theme-toggle-btn');
    if (themeBtn) {
      await themeBtn.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(outputDir, '02_homepage_light.png') });
      await themeBtn.click(); // Switch back to dark
      await page.waitForTimeout(500);
    }

    // Click first lot card
    console.log('📦 3. Navigating to Lot Detail Page...');
    const lotLink = await page.$('.grid-3 .glass-panel a');
    if (lotLink) {
      await lotLink.click();
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: path.join(outputDir, '03_lot_detail.png') });
    }

    // Navigate to Dashboard
    console.log('📊 4. Navigating to Control Dashboard /dashboard ...');
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(outputDir, '04_dashboard_buyer.png') });

    // Click Seller Tab
    console.log('💼 5. Switching to Seller Desk tab...');
    const tabs = await page.$$('.tab-btn');
    for (const tab of tabs) {
      const text = await tab.textContent();
      if (text.includes('Seller Desk')) {
        await tab.click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(outputDir, '05_dashboard_seller.png') });
        break;
      }
    }

    // Open Digital Seller Sheet modal
    console.log('📄 6. Opening Digital Seller Sheet modal...');
    const sellerSheetBtn = await page.$('.btn-amber');
    if (sellerSheetBtn) {
      await sellerSheetBtn.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: path.join(outputDir, '06_seller_sheet_modal.png') });
      
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
    }

    // Click Admin Tab
    console.log('🛡️ 7. Switching to Admin Settings tab...');
    const tabs2 = await page.$$('.tab-btn');
    for (const tab of tabs2) {
      const text = await tab.textContent();
      if (text.includes('Admin Settings')) {
        await tab.click();
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(outputDir, '07_dashboard_admin.png') });
        break;
      }
    }

    console.log('✅ Audit script completed successfully! Screenshots saved in test_screenshots.');
  } catch (err) {
    console.error('❌ Error during browser audit:', err);
  } finally {
    if (browser) await browser.close();
  }
})();
