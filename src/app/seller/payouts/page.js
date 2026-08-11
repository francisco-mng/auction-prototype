'use client';

import React, { useState, useEffect } from 'react';
import { useAuctions } from '@/context/AuctionContext';
import { useRouter } from 'next/navigation';
import InvoicePDFModal from '@/components/InvoicePDFModal';

export default function SellerPayoutsPage() {
  const { currentUser, invoices } = useAuctions();
  const router = useRouter();
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  // Protect Seller Route
  useEffect(() => {
    if (!currentUser) {
      router.push('/');
    }
  }, [currentUser, router]);

  if (!currentUser) return null;

  const payoutInvoices = invoices.filter(inv => inv.sellerId === currentUser.id && inv.invoiceType === 'seller_payout');

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Payout Statements</h1>

      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>💵 Remittances</h2>
        {payoutInvoices.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No payout statements available. Payout statements are generated automatically upon buyer invoice settlement.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Payout ID</th>
                  <th>Lot Description</th>
                  <th>Hammer Price</th>
                  <th>Seller Fee + VAT</th>
                  <th>Net Payout</th>
                  <th>Settlement Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payoutInvoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><code>{inv.id}</code></td>
                    <td style={{ maxWidth: '180px', whiteSpace: 'normal', fontSize: '0.9rem' }}>{inv.auctionTitle}</td>
                    <td className="price-cell">R {inv.finalBidPrice.toLocaleString()}</td>
                    <td className="price-cell" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      -R {inv.commission.toLocaleString()} ({(inv.appliedSellerRate * 100).toFixed(1)}%) -R {inv.vat.toLocaleString()}
                    </td>
                    <td className="price-cell" style={{ color: 'var(--accent-green)' }}>R {inv.totalAmount.toLocaleString()}</td>
                    <td>
                      <span className={inv.status === 'settled' ? 'badge badge-won' : 'badge badge-live'} style={{ textTransform: 'none', textAlign: 'center', display: 'inline-flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                        {inv.status === 'settled' ? 'Settled & Transferred' : 'Awaiting Buyer Payment'}
                      </span>
                    </td>
                    <td>
                      <button
                        onClick={() => setSelectedInvoice(inv)}
                        className="btn btn-secondary btn-sm"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedInvoice && (
        <InvoicePDFModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}
    </div>
  );
}
