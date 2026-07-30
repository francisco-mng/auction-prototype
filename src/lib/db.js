import fs from 'fs';
import path from 'path';

const dbPath = path.join(process.cwd(), 'src/lib/db.json');

// Helper to read the DB file
export function readDb() {
  try {
    if (!fs.existsSync(dbPath)) {
      // Return empty database schema if file doesn't exist
      return { users: [], listings: [], invoices: [], watchlists: {}, currentUser: 'buyer_1' };
    }
    const data = fs.readFileSync(dbPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading database:', error);
    return { users: [], listings: [], invoices: [], watchlists: {}, currentUser: 'buyer_1' };
  }
}

// Helper to write to the DB file
export function writeDb(data) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error writing database:', error);
    return false;
  }
}

// Calculate minimum bid increment based on current high bid
export function getMinIncrement(currentBid) {
  if (currentBid < 500) return 50;
  if (currentBid < 2000) return 100;
  if (currentBid < 10000) return 250;
  return 500;
}

// Automatically close expired auctions and generate invoices
// This is run lazily on every db read/write request
export function updateAuctionStatuses() {
  const db = readDb();
  let updated = false;
  const now = new Date();

  db.listings = db.listings.map((lot) => {
    if (lot.status === 'active' && new Date(lot.endTime) <= now) {
      lot.status = 'closed';
      updated = true;

      // Generate Invoice if there is a winning bidder
      if (lot.highBidder && lot.currentBid > 0) {
        const invoiceId = `INV-${1000 + db.invoices.length + 1}`;
        const finalBidPrice = lot.currentBid;
        const commission = parseFloat((finalBidPrice * 0.10).toFixed(2)); // 10% Commission
        const vat = parseFloat((commission * 0.15).toFixed(2)); // 15% VAT on commission
        const totalAmount = parseFloat((finalBidPrice + commission + vat).toFixed(2));

        const buyer = db.users.find((u) => u.id === lot.highBidder) || { name: 'Unknown Bidder' };

        const invoice = {
          id: invoiceId,
          auctionId: lot.id,
          auctionTitle: lot.title,
          buyerId: lot.highBidder,
          buyerName: buyer.name,
          sellerId: lot.sellerId,
          finalBidPrice,
          commission,
          vat,
          totalAmount,
          status: 'unpaid',
          createdAt: new Date().toISOString(),
        };

        db.invoices.push(invoice);
      }
    }
    return lot;
  });

  if (updated) {
    writeDb(db);
  }
  return db;
}

// Calculate the Friday 5 PM - Sunday 5 PM weekly window
export function getWeeklyAuctionWindow(now = new Date()) {
  const day = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const hours = now.getHours();
  
  let startTime = new Date(now);
  let endTime = new Date(now);
  
  // Check if we are currently inside a weekend auction window (Friday 17:00 to Sunday 17:00)
  let isInside = false;
  if (day === 5 && hours >= 17) isInside = true; // Friday after 5pm
  if (day === 6) isInside = true;                // Saturday all day
  if (day === 0 && hours < 17) isInside = true;  // Sunday before 5pm
  
  if (isInside) {
    // Started this week's Friday at 5pm
    let daysSinceFriday = day === 0 ? 2 : day - 5;
    startTime.setDate(now.getDate() - daysSinceFriday);
    startTime.setHours(17, 0, 0, 0);
    
    // Ends this week's Sunday at 5pm
    let daysToSunday = day === 0 ? 0 : 7 - day;
    endTime.setDate(now.getDate() + daysToSunday);
    endTime.setHours(17, 0, 0, 0);
  } else {
    // Calculate upcoming weekend window
    let daysToFriday = (5 - day + 7) % 7;
    if (daysToFriday === 0 && hours >= 17) {
      daysToFriday = 7;
    }
    
    startTime.setDate(now.getDate() + daysToFriday);
    startTime.setHours(17, 0, 0, 0);
    
    endTime = new Date(startTime);
    endTime.setDate(startTime.getDate() + 2);
    endTime.setHours(17, 0, 0, 0);
  }
  
  return {
    startTime: startTime.toISOString(),
    endTime: endTime.toISOString()
  };
}

// Reset database to initial seed data
export function resetDatabase() {
  const weekly = getWeeklyAuctionWindow();
  
  const seed = {
    users: [
      {
        id: "buyer_1",
        name: "John Doe (Buyer)",
        email: "john@deals.co.za",
        role: "buyer",
        idNumber: "9001015012083"
      },
      {
        id: "buyer_2",
        name: "Jane Smith (Buyer)",
        email: "jane@deals.co.za",
        role: "buyer",
        idNumber: "9210155099081"
      },
      {
        id: "seller_1",
        name: "Alice Vance (Seller)",
        email: "alice@shop.co.za",
        role: "seller"
      },
      {
        id: "admin",
        name: "Platform Admin",
        email: "admin@auctionsystem.co.za",
        role: "admin"
      }
    ],
    listings: [
      {
        id: "lot-101",
        title: "Industrial Power Generator 5.5KVA",
        description: "Heavy-duty petrol generator, key start, low noise levels. Ideal for load shedding backups. Brand new in box with 1-year warranty.",
        category: "Tools & Machinery",
        image: "generator.jpg",
        reservePrice: 8500,
        startingBid: 1500,
        currentBid: 2800,
        highBidder: "buyer_2",
        bids: [
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 1500,
            timestamp: "2026-06-08T00:00:00.000Z",
            isAutoBid: false
          },
          {
            userId: "buyer_2",
            userName: "Jane Smith (Buyer)",
            amount: 1800,
            timestamp: "2026-06-08T00:05:00.000Z",
            isAutoBid: false
          },
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 2200,
            timestamp: "2026-06-08T00:10:00.000Z",
            isAutoBid: false
          },
          {
            userId: "buyer_2",
            userName: "Jane Smith (Buyer)",
            amount: 2800,
            timestamp: "2026-06-08T00:15:00.000Z",
            isAutoBid: false
          }
        ],
        startTime: weekly.startTime,
        endTime: weekly.endTime,
        sellerId: "seller_1",
        status: "active",
        autoBids: []
      },
      {
        id: "lot-102",
        title: "Professional Tool Chest (150 Pieces)",
        description: "Chrome vanadium steel toolset in heavy-duty rolling chest. Includes socket sets, spanners, screwdrivers, and pliers. Lifetime warranty on hand tools.",
        category: "Tools & Machinery",
        image: "toolchest.jpg",
        reservePrice: 4500,
        startingBid: 800,
        currentBid: 0,
        highBidder: null,
        bids: [],
        startTime: weekly.startTime,
        endTime: weekly.endTime,
        sellerId: "seller_1",
        status: "active",
        autoBids: []
      },
      {
        id: "lot-103",
        title: "Smart Home Security Kit (8 Cameras)",
        description: "4K Ultra-HD wireless outdoor cameras, color night vision, active deterrence sirens, smart motion detection, and 2TB local storage hub.",
        category: "Gadgets & Electronics",
        image: "security.jpg",
        reservePrice: 6200,
        startingBid: 1000,
        currentBid: 1200,
        highBidder: "buyer_1",
        bids: [
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 1000,
            timestamp: "2026-06-08T00:02:00.000Z",
            isAutoBid: false
          },
          {
            userId: "buyer_2",
            userName: "Jane Smith (Buyer)",
            amount: 1100,
            timestamp: "2026-06-08T00:08:00.000Z",
            isAutoBid: false
          },
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 1200,
            timestamp: "2026-06-08T00:12:00.000Z",
            isAutoBid: false
          }
        ],
        startTime: new Date().toISOString(),
        endTime: new Date(Date.now() + 2 * 60000).toISOString(), // Ends in 2 minutes (ideal for sniper testing)
        sellerId: "seller_1",
        status: "active",
        autoBids: []
      },
      {
        id: "lot-104",
        title: "High-Spec Gaming Laptop RTX 4070",
        description: "Intel Core i7 13th Gen, 16GB DDR5 RAM, 1TB NVMe SSD, 16-inch 165Hz Display, GeForce RTX 4070 8GB Graphics. Immaculate condition.",
        category: "Gadgets & Electronics",
        image: "laptop.jpg",
        reservePrice: 18000,
        startingBid: 5000,
        currentBid: 11500,
        highBidder: "buyer_1",
        bids: [
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 6000,
            timestamp: new Date(Date.now() - 3600000).toISOString(),
            isAutoBid: false
          },
          {
            userId: "buyer_2",
            userName: "Jane Smith (Buyer)",
            amount: 8000,
            timestamp: new Date(Date.now() - 1800000).toISOString(),
            isAutoBid: false
          },
          {
            userId: "buyer_1",
            userName: "John Doe (Buyer)",
            amount: 11500,
            timestamp: new Date(Date.now() - 600000).toISOString(),
            isAutoBid: false
          }
        ],
        startTime: new Date(Date.now() - 7200000).toISOString(),
        endTime: new Date(Date.now() - 1000).toISOString(), // Ended 1 second ago
        sellerId: "seller_1",
        status: "closed",
        autoBids: []
      }
    ],
    invoices: [
      {
        id: "INV-1001",
        auctionId: "lot-104",
        auctionTitle: "High-Spec Gaming Laptop RTX 4070",
        buyerId: "buyer_1",
        buyerName: "John Doe (Buyer)",
        sellerId: "seller_1",
        finalBidPrice: 11500,
        commission: 1150,
        vat: 172.5,
        totalAmount: 12822.5,
        status: "unpaid",
        createdAt: new Date(Date.now() - 1000).toISOString()
      }
    ],
    watchlists: {
      "buyer_1": ["lot-101", "lot-103"],
      "buyer_2": ["lot-101"]
    },
    currentUser: "buyer_1"
  };
  writeDb(seed);
  return seed;
}

// Core function to place a bid, including auto-bid evaluations and sniper protection
export function placeBid(auctionId, userId, amount) {
  const db = updateAuctionStatuses(); // ensure all statuses are current
  const lot = db.listings.find((l) => l.id === auctionId);
  if (!lot) throw new Error('Auction lot not found');
  if (lot.status !== 'active') throw new Error('This auction has already closed');

  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found');

  const now = new Date();
  const currentPrice = lot.currentBid || lot.startingBid;
  const minInc = getMinIncrement(currentPrice);
  const minRequiredBid = lot.currentBid > 0 ? lot.currentBid + minInc : lot.startingBid;

  if (amount < minRequiredBid) {
    throw new Error(`Minimum required bid is R${minRequiredBid.toLocaleString()}`);
  }

  if (lot.highBidder === userId) {
    throw new Error('You are already the highest bidder');
  }

  // SNIPER PROTECTION
  // If bid is placed within 2 minutes of the end time, extend end time by 2 minutes
  const timeRemainingMs = new Date(lot.endTime) - now;
  const sniperWindowMs = 2 * 60 * 1000; // 2 minutes
  let sniperTriggered = false;
  if (timeRemainingMs > 0 && timeRemainingMs <= sniperWindowMs) {
    const newEndTime = new Date(now.getTime() + sniperWindowMs);
    lot.endTime = newEndTime.toISOString();
    sniperTriggered = true;
  }

  // Create the main bid record
  const newBidRecord = {
    userId,
    userName: user.name,
    amount,
    timestamp: now.toISOString(),
    isAutoBid: false,
  };

  // Evaluate AUTO-BIDDING (Proxy Bidding)
  // Check if there are other auto-bids on this lot from other users
  const activeAutoBids = lot.autoBids.filter((ab) => ab.userId !== userId);
  
  if (activeAutoBids.length > 0) {
    // Find the highest auto-bid max amount from others
    const highestOtherAutoBid = activeAutoBids.reduce((max, current) => 
      current.maxAmount > max.maxAmount ? current : max
    , activeAutoBids[0]);

    if (amount < highestOtherAutoBid.maxAmount) {
      // User is outbid by the auto-bid!
      // System automatically places a counter-bid for the auto-bid owner
      const nextInc = getMinIncrement(amount);
      const autoCounterBidAmount = Math.min(amount + nextInc, highestOtherAutoBid.maxAmount);
      
      const autoUser = db.users.find((u) => u.id === highestOtherAutoBid.userId);
      const counterBidRecord = {
        userId: highestOtherAutoBid.userId,
        userName: autoUser ? autoUser.name : 'Automatic Bidder',
        amount: autoCounterBidAmount,
        timestamp: new Date(now.getTime() + 100).toISOString(), // microsecond offset to sort properly
        isAutoBid: true,
      };

      // Add both bids to history
      lot.bids.push(newBidRecord);
      lot.bids.push(counterBidRecord);

      // Auto-bid user remains the high bidder
      lot.currentBid = autoCounterBidAmount;
      lot.highBidder = highestOtherAutoBid.userId;

      writeDb(db);
      return {
        success: true,
        highBidder: lot.highBidder,
        currentBid: lot.currentBid,
        sniperTriggered,
        wasOutbidByAuto: true,
        message: `Your bid of R${amount.toLocaleString()} was immediately outbid by an automatic proxy bid!`,
      };
    } else {
      // User outbids the existing auto-bid. 
      // The auto-bid owner's max amount is recorded as their final bid, and then user's bid is recorded above it
      const finalAutoBidRecord = {
        userId: highestOtherAutoBid.userId,
        userName: db.users.find((u) => u.id === highestOtherAutoBid.userId)?.name || 'Automatic Bidder',
        amount: highestOtherAutoBid.maxAmount,
        timestamp: new Date(now.getTime() - 100).toISOString(),
        isAutoBid: true,
      };

      lot.bids.push(finalAutoBidRecord);
      lot.bids.push(newBidRecord);

      lot.currentBid = amount;
      lot.highBidder = userId;

      // Remove the beaten auto-bid from the list
      lot.autoBids = lot.autoBids.filter((ab) => ab.userId !== highestOtherAutoBid.userId);

      writeDb(db);
      return {
        success: true,
        highBidder: userId,
        currentBid: amount,
        sniperTriggered,
        wasOutbidByAuto: false,
        message: `Success! You outbid the automatic bid. You are now the highest bidder at R${amount.toLocaleString()}`,
      };
    }
  }

  // Normal bidding case (no other auto-bids)
  lot.bids.push(newBidRecord);
  lot.currentBid = amount;
  lot.highBidder = userId;

  writeDb(db);
  return {
    success: true,
    highBidder: userId,
    currentBid: amount,
    sniperTriggered,
    wasOutbidByAuto: false,
    message: `Success! You are now the highest bidder at R${amount.toLocaleString()}`,
  };
}

// Function to set or update auto-bid max amount for a user
export function setupAutoBid(auctionId, userId, maxAmount) {
  const db = updateAuctionStatuses();
  const lot = db.listings.find((l) => l.id === auctionId);
  if (!lot) throw new Error('Auction lot not found');
  if (lot.status !== 'active') throw new Error('This auction has already closed');

  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error('User not found');

  const currentPrice = lot.currentBid || lot.startingBid;
  const minInc = getMinIncrement(currentPrice);
  const minRequiredAutoBid = currentPrice + minInc;

  if (maxAmount < minRequiredAutoBid) {
    throw new Error(`Maximum auto-bid must be at least R${minRequiredAutoBid.toLocaleString()}`);
  }

  // Add or update the auto-bid
  const existingIndex = lot.autoBids.findIndex((ab) => ab.userId === userId);
  if (existingIndex > -1) {
    lot.autoBids[existingIndex].maxAmount = maxAmount;
  } else {
    lot.autoBids.push({ userId, maxAmount });
  }

  writeDb(db);

  // If the user setting the auto-bid is NOT the current high bidder,
  // we trigger a bid immediately to outbid the current high bidder or current price.
  if (lot.highBidder !== userId) {
    const bidAmount = currentPrice > 0 ? currentPrice + minInc : lot.startingBid;
    return placeBid(auctionId, userId, bidAmount);
  }

  return {
    success: true,
    message: `Your automatic proxy bid up to R${maxAmount.toLocaleString()} has been set successfully.`,
  };
}
