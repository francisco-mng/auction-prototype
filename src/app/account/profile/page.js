'use client';

import React from 'react';
import { useAuctions } from '@/context/AuctionContext';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function ProfilePage() {
  const { currentUser } = useAuctions();
  const router = useRouter();

  useEffect(() => {
    if (!currentUser) {
      router.push('/');
    }
  }, [currentUser, router]);

  if (!currentUser) return null;

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>My Account</h1>
      
      <div className="glass-panel" style={{ padding: '2rem', maxWidth: '650px' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--accent-gold)' }}>
          👤 Account Details & Capabilities
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.95rem' }}>
          <div><strong>Full Name:</strong> {currentUser?.name}</div>
          <div><strong>Email Address:</strong> {currentUser?.email}</div>
          <div><strong>ID / Passport Number:</strong> {currentUser?.idNumber || 'Not provided'}</div>
          <div><strong>Account Role:</strong> <span className="badge" style={{ textTransform: 'uppercase' }}>{currentUser?.role}</span></div>
          <div><strong>Account Status:</strong> <span className="badge badge-active">{currentUser?.accountStatus || 'Approved'}</span></div>
          <div><strong>Buyer Capabilities:</strong> {currentUser?.isBuyer !== false ? '✅ Enabled (Can Place Bids)' : '❌ Restricted (Admin Conflict of Interest Protection)'}</div>
          <div><strong>Seller Capabilities:</strong> {currentUser?.isSeller ? '✅ Qualified Seller' : 'ℹ️ Consignment Intake Subject to FICA & Agreement'}</div>
        </div>
      </div>
    </div>
  );
}
