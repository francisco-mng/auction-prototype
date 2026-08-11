'use client';

import React, { useState, useEffect } from 'react';
import { useAuctions } from '@/context/AuctionContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import SellerInformationSheetModal from '@/components/SellerInformationSheetModal';

export default function SellerConsignmentsPage() {
  const { listings, currentUser } = useAuctions();
  const router = useRouter();
  const [showSellerSheet, setShowSellerSheet] = useState(false);

  // Protect Seller Route
  useEffect(() => {
    if (currentUser && currentUser.role === 'trader' && !currentUser.isSeller) {
      // Allow trader to see the intake guide to become a seller, but maybe they shouldn't be here?
      // Actually, any user can become a seller by viewing the intake guide.
    } else if (!currentUser) {
      router.push('/');
    }
  }, [currentUser, router]);

  if (!currentUser) return null;

  const sellerListings = listings.filter(lot => lot.sellerId === currentUser.id);

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '3rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>My Consignments</h1>

      {/* Physical Warehouse Consignment Intake Guide */}
      <div className="glass-panel" style={{ padding: '1.75rem', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.08), rgba(0, 0, 0, 0.2))', borderColor: 'var(--accent-gold)', marginBottom: '2.5rem' }}>
        <h2 style={{ color: 'var(--accent-gold)', marginBottom: '0.75rem', fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          🏢 On-Site Physical Consignment Listing Process
        </h2>
        <p style={{ color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
          Auctions Trading SA operates an <strong>On-Site Physical Consignment Model</strong>. To maintain auction integrity and verified physical condition reports, all items for sale are entered into the system by our <strong>Platform Administrators</strong> upon physical warehouse drop-off.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
          <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-gold)', fontSize: '0.9rem' }}>1. Bring Physical Items</h4>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Deliver your liquidation goods to 14 Auction Way, Linbro Business Park during drop-off hours with full item descriptions.
            </p>
          </div>

          <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-gold)', fontSize: '0.9rem' }}>2. Admin Verification & Intake</h4>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Admin inspects inventory, verifies your seller agreement and banking details, and creates the digital listing on your behalf.
            </p>
          </div>

          <div style={{ background: 'var(--bg-tertiary)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--accent-gold)', fontSize: '0.9rem' }}>3. Live Tracking & Payouts</h4>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Monitor live bids on your consigned lots below. Net payouts are transferred automatically post buyer settlement.
            </p>
          </div>
        </div>

        <div style={{ marginTop: '1.25rem' }}>
          <button
            onClick={() => setShowSellerSheet(true)}
            className="btn btn-secondary btn-sm"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
          >
            📝 {currentUser?.bankName ? 'View / Update Payout Banking Details' : 'Complete Digital Seller Agreement'}
          </button>
        </div>
      </div>

      {/* Consigned Lots Inventory */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          📦 Your Consigned Lots (Admin Published)
        </h2>
        
        {sellerListings.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>No items have been listed on your behalf yet. Bring items to our warehouse to initiate physical consignment.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Lot Ref</th>
                  <th>Starting Price</th>
                  <th>Current Top Bid</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellerListings.map(lot => {
                  const hasBids = lot.currentBid > 0;

                  return (
                    <tr key={lot.id}>
                      <td><strong>Lot #{lot.id.replace('lot-','')}:</strong> {lot.title}</td>
                      <td className="price-cell">R {lot.startingBid.toLocaleString()}</td>
                      <td className="price-cell">
                        {hasBids ? `R ${lot.currentBid.toLocaleString()}` : 'No Bids'}
                      </td>
                      <td>
                        <span className={lot.status === 'active' ? 'badge badge-live' : 'badge badge-closed'}>
                          {lot.status}
                        </span>
                      </td>
                      <td>
                        <Link href={`/auction/${lot.id}`} className="btn btn-secondary btn-sm">View Item</Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SellerInformationSheetModal
        isOpen={showSellerSheet}
        onClose={() => setShowSellerSheet(false)}
      />
    </div>
  );
}
