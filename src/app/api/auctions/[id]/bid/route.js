import { NextResponse } from 'next/server';
import { readDb, placeBid, setupAutoBid } from '@/lib/db';

export async function POST(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { amount, isAutoBid } = body;

    if (!amount || isNaN(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Valid bid amount is required' }, { status: 400 });
    }

    const db = readDb();
    const userId = db.currentUser;

    if (isAutoBid) {
      // Setup proxy auto-bidding
      const result = setupAutoBid(id, userId, parseFloat(amount));
      return NextResponse.json(result);
    } else {
      // Place direct bid
      const result = placeBid(id, userId, parseFloat(amount));
      return NextResponse.json(result);
    }
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
}
