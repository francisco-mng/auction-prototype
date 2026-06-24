import { NextResponse } from 'next/server';
import { readDb, writeDb, updateAuctionStatuses } from '@/lib/db';

export async function GET() {
  try {
    const db = updateAuctionStatuses();
    const currentUser = db.currentUser;
    const user = db.users.find(u => u.id === currentUser);

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    let userInvoices = [];
    if (user.role === 'admin') {
      userInvoices = db.invoices;
    } else if (user.role === 'seller') {
      userInvoices = db.invoices.filter(inv => inv.sellerId === currentUser);
    } else {
      userInvoices = db.invoices.filter(inv => inv.buyerId === currentUser);
    }

    return NextResponse.json({ invoices: userInvoices });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { invoiceId } = body;

    if (!invoiceId) {
      return NextResponse.json({ error: 'Invoice ID is required' }, { status: 400 });
    }

    const db = readDb();
    const invoiceIndex = db.invoices.findIndex(inv => inv.id === invoiceId);

    if (invoiceIndex === -1) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    // Verify currentUser is either the buyer or admin
    const currentUser = db.currentUser;
    const invoice = db.invoices[invoiceIndex];

    if (invoice.buyerId !== currentUser && db.users.find(u => u.id === currentUser)?.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized to pay this invoice' }, { status: 403 });
    }

    db.invoices[invoiceIndex].status = 'paid';
    writeDb(db);

    return NextResponse.json({ success: true, invoice: db.invoices[invoiceIndex] });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
