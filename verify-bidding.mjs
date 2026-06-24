import { resetDatabase, readDb, writeDb, placeBid, setupAutoBid, updateAuctionStatuses, getMinIncrement } from './src/lib/db.js';

console.log('🚀 Running Real-time Auction Logic Verification...');

// 1. Reset Database
console.log('\n--- 1. Resetting Database ---');
const db = resetDatabase();
console.log('✅ Database reset complete. Active listings:', db.listings.length);

// 2. Place standard manual bid
console.log('\n--- 2. Placing Standard Bid ---');
const lot102 = db.listings.find(l => l.id === 'lot-102');
console.log(`Starting bid for Lot #102: R${lot102.startingBid}`);
// Place bid of R1000
const bidResult = placeBid('lot-102', 'buyer_1', 1000);
console.log(`Bid result message: "${bidResult.message}"`);
console.log(`New High Bidder: ${bidResult.highBidder}, Price: R${bidResult.currentBid}`);
if (bidResult.highBidder === 'buyer_1' && bidResult.currentBid === 1000) {
  console.log('✅ Standard Bidding Verification passed!');
} else {
  console.error('❌ Standard Bidding Verification failed!');
}

// 3. Set up Proxy Auto-Bidding
console.log('\n--- 3. Setting Up Auto-Bidding (Proxy) ---');
// Buyer 2 sets auto bid of R2500 on Lot 102
const autoBidResult = setupAutoBid('lot-102', 'buyer_2', 2500);
console.log(`Auto-bid configuration result: "${autoBidResult.message}"`);
// In db.js, setting an auto-bid if the user is NOT high bidder triggers a bid immediately.
// Current price was R1000. Min increment is R100 (for bids < R2000).
// So buyer 2 should bid R1100 automatically.
const updatedDb = readDb();
const lot102Updated = updatedDb.listings.find(l => l.id === 'lot-102');
console.log(`New High Bidder: ${lot102Updated.highBidder}, Price: R${lot102Updated.currentBid}`);
if (lot102Updated.highBidder === 'buyer_2' && lot102Updated.currentBid === 1100) {
  console.log('✅ Auto-Bid setup & initial bid verification passed!');
} else {
  console.error('❌ Auto-Bid verification failed!');
}

// 4. Place a bid below the auto-bid limit
console.log('\n--- 4. Placing Bid BELOW Auto-Bid Max Limit ---');
// Buyer 1 bids R1500 (below Buyer 2's max limit of R2500)
// In db.js, this should record Buyer 1's bid, then place Buyer 2's counter-bid of R1500 + increment (R100) = R1600.
const belowAutoResult = placeBid('lot-102', 'buyer_1', 1500);
console.log(`Result: "${belowAutoResult.message}"`);
const afterBelowDb = readDb();
const lot102After = afterBelowDb.listings.find(l => l.id === 'lot-102');
console.log(`High Bidder (should be buyer_2): ${lot102After.highBidder}`);
console.log(`Current Price (should be R1600): R${lot102After.currentBid}`);
console.log('Bid History log counts:', lot102After.bids.length);
if (lot102After.highBidder === 'buyer_2' && lot102After.currentBid === 1600) {
  console.log('✅ Proxy bidding counter-bid verification passed!');
} else {
  console.error('❌ Proxy bidding counter-bid verification failed!');
}

// 5. Place a bid ABOVE the auto-bid limit
console.log('\n--- 5. Placing Bid ABOVE Auto-Bid Max Limit ---');
// Buyer 1 bids R2800 (above Buyer 2's max of R2500)
// This should record Buyer 2's final auto bid of R2500, then Buyer 1's bid of R2800.
const aboveAutoResult = placeBid('lot-102', 'buyer_1', 2800);
console.log(`Result: "${aboveAutoResult.message}"`);
const afterAboveDb = readDb();
const lot102Final = afterAboveDb.listings.find(l => l.id === 'lot-102');
console.log(`High Bidder (should be buyer_1): ${lot102Final.highBidder}`);
console.log(`Current Price (should be R2800): R${lot102Final.currentBid}`);
if (lot102Final.highBidder === 'buyer_1' && lot102Final.currentBid === 2800) {
  console.log('✅ Proxy outbidding verification passed!');
} else {
  console.error('❌ Proxy outbidding verification failed!');
}

// 6. Test Sniper Protection
console.log('\n--- 6. Testing Sniper Protection ---');
// Let's modify a listing to end in 30 seconds
const dbForSniper = readDb();
const sniperLot = dbForSniper.listings.find(l => l.id === 'lot-101');
const originalEndTime = new Date(sniperLot.endTime);
// Set end time to 30 seconds from now
const newEnd = new Date(Date.now() + 30 * 1000);
sniperLot.endTime = newEnd.toISOString();
writeDb(dbForSniper);

console.log(`Original End Time: ${originalEndTime.toLocaleTimeString()}`);
console.log(`Mocked End Time (ending in 30s): ${newEnd.toLocaleTimeString()}`);

// Place bid to trigger sniper protection
const sniperResult = placeBid('lot-101', 'buyer_1', 3100);
console.log(`Sniper triggered state: ${sniperResult.sniperTriggered}`);

const dbAfterSniper = readDb();
const sniperLotAfter = dbAfterSniper.listings.find(l => l.id === 'lot-101');
const extendedEndTime = new Date(sniperLotAfter.endTime);
console.log(`Extended End Time: ${extendedEndTime.toLocaleTimeString()}`);

// Difference should be 2 minutes (120 seconds) from now
const timeDiffSeconds = Math.round((extendedEndTime - Date.now()) / 1000);
console.log(`Time left now: ${timeDiffSeconds} seconds`);
if (sniperResult.sniperTriggered && timeDiffSeconds >= 110 && timeDiffSeconds <= 125) {
  console.log('✅ Sniper Protection verification passed!');
} else {
  console.error('❌ Sniper Protection verification failed!');
}

// 7. Test Invoicing & Commission Calculations
console.log('\n--- 7. Testing Invoice Generation & Commissions ---');
// Let's force an active listing to be in the past to trigger closing logic
const dbForInvoice = readDb();
const closingLot = dbForInvoice.listings.find(l => l.id === 'lot-101');
// Set end time to 5 seconds ago
closingLot.endTime = new Date(Date.now() - 5000).toISOString();
writeDb(dbForInvoice);

// Run the update status trigger (which generates invoices)
const dbAfterClose = updateAuctionStatuses();
const closedLot = dbAfterClose.listings.find(l => l.id === 'lot-101');
console.log(`Lot status after closing: ${closedLot.status}`);

const newInvoices = dbAfterClose.invoices.filter(i => i.auctionId === 'lot-101');
console.log(`Generated invoices count for lot-101: ${newInvoices.length}`);
if (newInvoices.length > 0) {
  const inv = newInvoices[0];
  console.log(`Invoice ID: ${inv.id}`);
  console.log(`Final Bid Price: R${inv.finalBidPrice}`);
  console.log(`10% Commission: R${inv.commission}`);
  console.log(`15% VAT on Commission: R${inv.vat}`);
  console.log(`Total Payable: R${inv.totalAmount}`);
  
  // Verify math
  const expectedCommission = parseFloat((inv.finalBidPrice * 0.10).toFixed(2));
  const expectedVat = parseFloat((expectedCommission * 0.15).toFixed(2));
  const expectedTotal = parseFloat((inv.finalBidPrice + expectedCommission + expectedVat).toFixed(2));
  
  if (inv.commission === expectedCommission && inv.vat === expectedVat && inv.totalAmount === expectedTotal) {
    console.log('✅ Invoice Commission & VAT verification passed!');
  } else {
    console.error('❌ Invoice calculation verification failed!');
  }
} else {
  console.error('❌ Lot did not generate an invoice!');
}

console.log('\n🌟 Logic Verification Complete! 🌟');
resetDatabase(); // restore clean database state for web use
