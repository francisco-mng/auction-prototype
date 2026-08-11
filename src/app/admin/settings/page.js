'use client';

import React, { useState, useEffect } from 'react';
import { useAuctions } from '@/context/AuctionContext';
import { useRouter } from 'next/navigation';
import AdminCommissionRatesModal from '@/components/AdminCommissionRatesModal';
import AdminBankingSettingsModal from '@/components/AdminBankingSettingsModal';

export default function AdminSettingsPage() {
  const { currentUser } = useAuctions();
  const router = useRouter();

  const [showAdminRates, setShowAdminRates] = useState(false);
  const [showAdminBanking, setShowAdminBanking] = useState(false);

  useEffect(() => {
    if (currentUser && currentUser.role !== 'admin') {
      router.push('/');
    }
  }, [currentUser, router]);

  if (!currentUser || currentUser.role !== 'admin') return null;

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Platform Settings</h1>

      <div className="glass-panel" style={{ padding: '2rem', maxWidth: '800px' }}>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1.5rem', color: 'var(--accent-gold)' }}>
          Platform Economics & Banking
        </h2>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', lineHeight: '1.6' }}>
          Manage the global commission structure (buyer premium and seller fees) and view the historical audit log. 
          You can also update the master banking details used to generate seller payout statements.
        </p>

        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <button 
            onClick={() => setShowAdminRates(true)} 
            className="btn btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem' }}
          >
            ⚙️ Manage Commission Rates & Audit Logs
          </button>

          <button 
            onClick={() => setShowAdminBanking(true)} 
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem' }}
          >
            💳 Platform Banking Settings
          </button>
        </div>
      </div>

      <AdminCommissionRatesModal
        isOpen={showAdminRates}
        onClose={() => setShowAdminRates(false)}
      />

      <AdminBankingSettingsModal
        isOpen={showAdminBanking}
        onClose={() => setShowAdminBanking(false)}
      />
    </div>
  );
}
