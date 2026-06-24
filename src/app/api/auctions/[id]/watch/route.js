import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const db = readDb();
    const userId = db.currentUser;

    if (!db.watchlists[userId]) {
      db.watchlists[userId] = [];
    }

    const index = db.watchlists[userId].indexOf(id);
    let watched = false;
    
    if (index > -1) {
      // Remove from watchlist
      db.watchlists[userId].splice(index, 1);
    } else {
      // Add to watchlist
      db.watchlists[userId].push(id);
      watched = true;
    }

    writeDb(db);
    return NextResponse.json({ success: true, watched, watchlist: db.watchlists[userId] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
