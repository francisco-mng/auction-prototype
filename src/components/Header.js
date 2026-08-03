'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuctions } from '@/context/AuctionContext';
import ThemeToggle from './ThemeToggle';
import RegisterUserModal from './RegisterUserModal';

export default function Header() {
  const pathname = usePathname();
  const { currentUser, allUsers, watchlist, switchUser, resetDb } = useAuctions();
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  const handleUserChange = (e) => {
    switchUser(e.target.value);
  };

  return (
    <header className="site-header">
      <div className="container flex-row-center">
        <Link href="/" className="site-logo">
          🔨 DEALS<span>4</span>AFRICA
        </Link>

        <nav style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <Link 
            href="/" 
            style={{ 
              fontWeight: pathname === '/' ? '700' : '500',
              color: pathname === '/' ? 'var(--accent-gold)' : 'var(--text-secondary)'
            }}
          >
            🏠 Home
          </Link>
          <Link 
            href="/dashboard?tab=buyer" 
            style={{ 
              fontWeight: pathname.includes('/dashboard') ? '700' : '500',
              color: pathname.includes('/dashboard') ? 'var(--accent-gold)' : 'var(--text-secondary)'
            }}
          >
            📊 Dashboard
          </Link>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <ThemeToggle />

          {/* Watchlist Counter */}
          {currentUser && currentUser.role !== 'admin' && currentUser.accountStatus !== 'Banned' && (
            <Link href="/dashboard?tab=buyer" className="badge badge-active" style={{ textTransform: 'none', display: 'flex', gap: '4px' }}>
              👁️ Watchlist ({watchlist.length})
            </Link>
          )}

          {/* Register Account Button */}
          <button
            onClick={() => setShowRegisterModal(true)}
            className="btn btn-primary btn-sm"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
          >
            ➕ Register
          </button>

          {/* Database Reset Button */}
          <button 
            onClick={() => {
              if (confirm('Are you sure you want to reset the database to initial seed data?')) {
                resetDb();
              }
            }}
            className="btn btn-secondary btn-sm"
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
            title="Reset Database to original seed state"
          >
            🔄 Reset DB
          </button>

          {/* User Switcher Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Account:</span>
            <select 
              value={currentUser?.id || ''} 
              onChange={handleUserChange}
              className="form-input"
              style={{ 
                padding: '0.4rem 0.8rem', 
                fontSize: '0.85rem', 
                width: 'auto',
                borderColor: 'var(--border-color)',
                cursor: 'pointer'
              }}
            >
              {allUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} ({user.accountStatus === 'PendingAdminReinstatement' ? 'DEBT PAID • PENDING REINSTATEMENT' : user.accountStatus === 'Banned' || user.hasLatePayments ? 'PERMANENTLY BANNED' : user.role === 'admin' ? 'ADMIN • SELLER' : 'BUYER / SELLER'})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <RegisterUserModal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        onUserRegistered={() => {
          window.location.reload();
        }}
      />
    </header>
  );
}
