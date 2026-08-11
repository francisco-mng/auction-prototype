import { chromium } from '@playwright/test';

(async () => {
  console.log('🚀 Launching VISIBLE Live Browser with SlowMo (1.5s delay per action)...');

  // Launch Google Chrome visibly with slowMo so user can watch live
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: false,
    slowMo: 1200 // 1.2 second pause between actions for clear visual observation
  });

  const context = await browser.newContext({
    viewport: { width: 1366, height: 850 }
  });
  const page = await context.newPage();

  try {
    // Transaction 1: Reset Database to clean seed state
    console.log('🔄 Transaction 1: Resetting Database to fresh example seed data...');
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });
    
    const resetBtn = await page.$('button:has-text("Reset DB"), button:has-text("🔄 Reset DB")');
    if (resetBtn) {
      page.once('dialog', async dialog => {
        console.log(`Dialog message: ${dialog.message()}`);
        await dialog.accept();
      });
      await resetBtn.click();
      await page.waitForTimeout(1500);
    } else {
      // Fallback direct POST reset
      await page.evaluate(async () => {
        await fetch('http://localhost:5000/api/reset', { method: 'POST' });
      });
      await page.reload();
    }

    // Transaction 2: Filter by Category on Home Page
    console.log('🔍 Transaction 2: Filtering by Tools & Machinery category...');
    const toolsBtn = await page.$('button:has-text("Tools & Machinery")');
    if (toolsBtn) {
      await toolsBtn.click();
      await page.waitForTimeout(1500);
    }

    // Transaction 3: Click active lot & navigate to lot details page
    console.log('📦 Transaction 3: Navigating to active auction lot detail page...');
    const lotLink = await page.$('.grid-3 .glass-panel a');
    if (lotLink) {
      await lotLink.click();
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1500);
    }

    // Transaction 4: Toggle Watchlist Star
    console.log('★ Transaction 4: Toggling Watchlist star...');
    const watchBtn = await page.$('.btn-secondary:has-text("Watch"), button:has-text("Watching")');
    if (watchBtn) {
      await watchBtn.click();
      await page.waitForTimeout(1500);
    }

    // Transaction 5: Place a Direct Bid using Two-Stage Inline Button
    console.log('💸 Transaction 5: Submitting a direct bid...');
    const bidInput = await page.$('input[type="number"]');
    if (bidInput) {
      await bidInput.fill('650');
      await page.waitForTimeout(1000);
    }
    const directBidBtn = await page.$('button:has-text("Submit Direct Bid")');
    if (directBidBtn) {
      await directBidBtn.click(); // Stage 1: Confirming
      await page.waitForTimeout(1000);
      await directBidBtn.click(); // Stage 2: Confirmed submission
      await page.waitForTimeout(2000);
    }

    // Transaction 6: Setup Auto-Bid (Proxy bidding)
    console.log('🤖 Transaction 6: Setting up maximum Auto-Bid limit (R2,500)...');
    const autoBidInput = await page.$('input[placeholder*="2500"], input[placeholder*="auto"]');
    if (autoBidInput) {
      await autoBidInput.fill('2500');
      await page.waitForTimeout(1000);
    }
    const autoBidBtn = await page.$('button:has-text("Setup Auto-Bid"), button:has-text("Auto-Bid")');
    if (autoBidBtn) {
      await autoBidBtn.click();
      await page.waitForTimeout(2000);
    }

    // Transaction 7: Navigate to Dashboard / Seller Desk
    console.log('💼 Transaction 7: Navigating to Dashboard -> Seller Desk...');
    await page.goto('http://localhost:3000/dashboard', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    const sellerTab = await page.$('button:has-text("Seller Desk")');
    if (sellerTab) {
      await sellerTab.click();
      await page.waitForTimeout(1500);
    }

    // Transaction 8: List a new auction item
    console.log('➕ Transaction 8: Listing a new item ("Heavy Duty Industrial Generator 5000W")...');
    const titleInput = await page.$('input[placeholder*="Cordless"]');
    if (titleInput) {
      await titleInput.fill('Heavy Duty Industrial Generator 5000W');
    }
    const descInput = await page.$('textarea');
    if (descInput) {
      await descInput.fill('Brand new 5000W silent diesel generator with automatic transfer switch and electric key start.');
    }
    const startingBidInput = await page.$('input[placeholder="500"]');
    if (startingBidInput) {
      await startingBidInput.fill('1500');
    }
    const publishBtn = await page.$('button:has-text("Publish Live Auction")');
    if (publishBtn) {
      await publishBtn.click();
      await page.waitForTimeout(2500);
    }

    // Transaction 9: Open Digital Seller Sheet Modal & Fill Out Form
    console.log('📄 Transaction 9: Opening Digital Seller Sheet & Agreement modal...');
    const sellerSheetBtn = await page.$('.btn-amber');
    if (sellerSheetBtn) {
      await sellerSheetBtn.click();
      await page.waitForTimeout(2000);

      // Draw digital signature on canvas
      const canvas = await page.$('canvas');
      if (canvas) {
        const box = await canvas.boundingBox();
        if (box) {
          await page.mouse.move(box.x + 30, box.y + 30);
          await page.mouse.down();
          await page.mouse.move(box.x + 150, box.y + 60);
          await page.mouse.move(box.x + 220, box.y + 30);
          await page.mouse.up();
          await page.waitForTimeout(1000);
        }
      }
    }

    // Transaction 10: Navigate to Admin Settings
    console.log('🛡️ Transaction 10: Switching to Admin Settings...');
    const adminTab = await page.$('button:has-text("Admin Settings")');
    if (adminTab) {
      await adminTab.click();
      await page.waitForTimeout(2000);
    }

    console.log('🎉 Live Transaction Walkthrough completed successfully! Keeping browser window open for 15 seconds so you can view it...');
    await page.waitForTimeout(15000);

  } catch (err) {
    console.error('❌ Error during live demo execution:', err);
  } finally {
    await browser.close();
    console.log('👋 Live browser closed.');
  }
})();
