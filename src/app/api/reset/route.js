import { NextResponse } from 'next/server';
import { resetDatabase } from '@/lib/db';

export async function POST() {
  try {
    const freshDb = resetDatabase();
    return NextResponse.json({ success: true, message: 'Database reset successfully', db: freshDb });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
