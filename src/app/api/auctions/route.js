import { NextResponse } from 'next/server';
import { readDb, writeDb, updateAuctionStatuses, getWeeklyAuctionWindow } from '@/lib/db';

export async function GET() {
  try {
    const db = updateAuctionStatuses();
    return NextResponse.json({
      listings: db.listings,
      currentUser: db.currentUser,
      watchlists: db.watchlists,
      users: db.users
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { title, description, category, reservePrice, startingBid, durationMinutes } = body;

    if (!title || !description || !category || !reservePrice || !startingBid || !durationMinutes) {
      return NextResponse.json({ error: 'All fields are required' }, { status: 400 });
    }

    const db = readDb();
    const currentUser = db.currentUser;
    const userObj = db.users.find(u => u.id === currentUser);

    if (!userObj || (userObj.role !== 'seller' && userObj.role !== 'admin')) {
      return NextResponse.json({ error: 'Unauthorized: Only sellers can list items' }, { status: 403 });
    }

    const newLotId = `lot-${100 + db.listings.length + 1}`;
    const now = new Date();
    
    let startTime = now.toISOString();
    let endTimeStr;

    if (durationMinutes === 'weekly') {
      const weekly = getWeeklyAuctionWindow(now);
      startTime = weekly.startTime;
      endTimeStr = weekly.endTime;
    } else {
      endTimeStr = new Date(now.getTime() + parseFloat(durationMinutes) * 60000).toISOString();
    }

    const newListing = {
      id: newLotId,
      title,
      description,
      category,
      image: 'generic-item.jpg', // Seed image or default
      reservePrice: parseFloat(reservePrice),
      startingBid: parseFloat(startingBid),
      currentBid: 0,
      highBidder: null,
      bids: [],
      startTime,
      endTime: endTimeStr,
      sellerId: currentUser,
      status: 'active',
      autoBids: []
    };

    db.listings.push(newListing);
    writeDb(db);

    return NextResponse.json({ success: true, listing: newListing });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
