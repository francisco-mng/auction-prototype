import { NextResponse } from 'next/server';
import { readDb, writeDb } from '@/lib/db';

export async function GET() {
  try {
    const db = readDb();
    const currentUser = db.currentUser;
    const userObj = db.users.find(u => u.id === currentUser);
    return NextResponse.json({
      currentUser: userObj,
      allUsers: db.users
    });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const db = readDb();
    const userExists = db.users.some(u => u.id === userId);

    if (!userExists) {
      return NextResponse.json({ error: 'User does not exist' }, { status: 404 });
    }

    db.currentUser = userId;
    writeDb(db);

    return NextResponse.json({ success: true, currentUser: db.users.find(u => u.id === userId) });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
