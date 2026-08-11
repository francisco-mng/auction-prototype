'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuctions } from '@/context/AuctionContext';
import ThemeToggle from './ThemeToggle';
import ContactModal from './ContactModal';

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, allUsers, watchlist, switchUser, resetDb } = useAuctions();

  // Dropdown visibility states
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showSimulatorCapsule, setShowSimulatorCapsule] = useState(false);

  const navRef = useRef(null);

  // Close dropdowns on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setShowAccountMenu(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowAccountMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleUserChange = (e) => {
    switchUser(e.target.value);
  };

  const handleLogout = () => {
    switchUser(''); // Clear user selection to simulate guest state
    setShowAccountMenu(false);
    router.push('/');
  };

  return (
    <header className="site-header" ref={navRef}>
      <div className="container flex-row-center" style={{ position: 'relative' }}>
        {/* Brand Logo */}
        <Link href="/" className="site-logo">
          🔨 AUCTIONS<span>TRADING</span>SA
        </Link>

        {/* Center Main Navigation matching mockup design */}
        <nav style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
          {/* HOME Link */}
          <Link 
            href="/" 
            style={{ 
              fontWeight: pathname === '/' ? '700' : '600',
              color: pathname === '/' ? 'var(--accent-gold)' : 'var(--text-secondary)',
              letterSpacing: '0.5px',
              fontSize: '0.9rem'
            }}
          >
            HOME
          </Link>

          {/* DASHBOARD Link */}
          <Link 
            href="/dashboard" 
            style={{ 
              fontWeight: pathname.startsWith('/dashboard') ? '700' : '600',
              color: pathname.startsWith('/dashboard') ? 'var(--accent-gold)' : 'var(--text-secondary)',
              letterSpacing: '0.5px',
              fontSize: '0.9rem'
            }}
          >
            DASHBOARD
          </Link>

          {/* Role-Specific Navigation */}
          {currentUser && currentUser.role === 'admin' && (
            <>
              <Link 
                href="/admin/lots" 
                style={{ 
                  fontWeight: pathname.startsWith('/admin/lots') ? '700' : '600',
                  color: pathname.startsWith('/admin/lots') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                LOTS
              </Link>
              <Link 
                href="/admin/settings" 
                style={{ 
                  fontWeight: pathname.startsWith('/admin/settings') ? '700' : '600',
                  color: pathname.startsWith('/admin/settings') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                SETTINGS
              </Link>
            </>
          )}

          {currentUser && currentUser.role === 'seller' && (
            <>
              <Link 
                href="/seller/consignments" 
                style={{ 
                  fontWeight: pathname.startsWith('/seller/consignments') ? '700' : '600',
                  color: pathname.startsWith('/seller/consignments') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                MY CONSIGNMENTS
              </Link>
              <Link 
                href="/seller/payouts" 
                style={{ 
                  fontWeight: pathname.startsWith('/seller/payouts') ? '700' : '600',
                  color: pathname.startsWith('/seller/payouts') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                PAYOUTS
              </Link>
            </>
          )}

          {currentUser && currentUser.role === 'trader' && (
            <>
              <Link 
                href="/dashboard?tab=watchlist" 
                style={{ 
                  fontWeight: pathname.includes('tab=watchlist') ? '700' : '600',
                  color: pathname.includes('tab=watchlist') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                WATCHLIST {watchlist.length > 0 && `(${watchlist.length})`}
              </Link>
              <Link 
                href="/dashboard?tab=invoices" 
                style={{ 
                  fontWeight: pathname.includes('tab=invoices') ? '700' : '600',
                  color: pathname.includes('tab=invoices') ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                INVOICES
              </Link>
              <Link 
                href="/seller/consignments" 
                style={{ 
                  fontWeight: '600',
                  color: 'var(--accent-gold)',
                  letterSpacing: '0.5px',
                  fontSize: '0.9rem'
                }}
              >
                WANT TO SELL?
              </Link>
            </>
          )}

          {/* CONTACT Link */}
          <button
            onClick={() => setShowContactModal(true)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontWeight: '600',
              letterSpacing: '0.5px',
              fontSize: '0.9rem',
              cursor: 'pointer',
              padding: '0.4rem 0'
            }}
          >
            CONTACT
          </button>

          {/* MY ACCOUNT / USER NAME Dropdown */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => {
                setShowAccountMenu(!showAccountMenu);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: currentUser ? 'var(--accent-gold)' : 'var(--text-secondary)',
                fontWeight: '700',
                letterSpacing: '0.5px',
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem',
                textTransform: 'uppercase',
                padding: '0.4rem 0'
              }}
              aria-expanded={showAccountMenu}
            >
              {currentUser ? currentUser.name : 'MY ACCOUNT'} <span style={{ fontSize: '0.75rem' }}>▼</span>
            </button>

            {showAccountMenu && (
              <div 
                className="glass-panel"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 0.5rem)',
                  right: 0,
                  minWidth: '180px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-sm)',
                  boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                  zIndex: 200,
                  display: 'flex',
                  flexDirection: 'column',
                  padding: '0.5rem 0'
                }}
              >
                {currentUser ? (
                  <>
                    <Link 
                      href="/account/profile" 
                      onClick={() => setShowAccountMenu(false)}
                      style={{ padding: '0.6rem 1.25rem', color: 'var(--text-primary)', fontSize: '0.85rem' }}
                      className="dropdown-item"
                    >
                      My Details
                    </Link>
                    <button 
                      onClick={handleLogout}
                      style={{ 
                        padding: '0.6rem 1.25rem', 
                        color: 'var(--accent-rose)', 
                        fontSize: '0.85rem',
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        width: '100%'
                      }}
                      className="dropdown-item"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link 
                      href="/register" 
                      onClick={() => setShowAccountMenu(false)}
                      style={{ padding: '0.6rem 1.25rem', color: 'var(--accent-gold)', fontWeight: '600', fontSize: '0.85rem' }}
                      className="dropdown-item"
                    >
                      Register
                    </Link>
                    <button 
                      onClick={() => {
                        setShowSimulatorCapsule(true);
                        setShowAccountMenu(false);
                      }}
                      style={{ 
                        padding: '0.6rem 1.25rem', 
                        color: 'var(--text-primary)', 
                        fontSize: '0.85rem',
                        background: 'none',
                        border: 'none',
                        textAlign: 'left',
                        cursor: 'pointer',
                        width: '100%'
                      }}
                      className="dropdown-item"
                    >
                      Login (Switch Persona)
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Right Utility Bar (Theme Toggle & Prototype Simulator Control) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <ThemeToggle />

          {/* Demo Simulator Pill */}
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setShowSimulatorCapsule(!showSimulatorCapsule)}
              className="btn btn-secondary btn-sm"
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.75rem', borderRadius: 'var(--radius-full)' }}
              title="Prototype User Switcher & Database Control"
            >
              🧪 Simulator
            </button>

            {showSimulatorCapsule && (
              <div 
                className="glass-panel"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 0.5rem)',
                  right: 0,
                  width: '280px',
                  padding: '1rem',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.4)',
                  zIndex: 250
                }}
              >
                <div style={{ fontSize: '0.8rem', fontWeight: '700', color: 'var(--accent-gold)', marginBottom: '0.5rem' }}>
                  🧪 Prototype Simulator Controls
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem' }}>
                    Active User Persona:
                  </label>
                  <select 
                    value={currentUser?.id || ''} 
                    onChange={(e) => {
                      handleUserChange(e);
                      setShowSimulatorCapsule(false);
                    }}
                    className="form-input"
                    style={{ width: '100%', fontSize: '0.8rem', padding: '0.35rem' }}
                  >
                    <option value="">(Logged Out / Guest)</option>
                    {allUsers.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name} ({user.role === 'admin' ? 'ADMIN' : 'TRADER'})
                      </option>
                    ))}
                  </select>
                </div>

                <button 
                  onClick={() => {
                    if (confirm('Reset database to initial seed data?')) {
                      resetDb();
                      setShowSimulatorCapsule(false);
                    }
                  }}
                  className="btn btn-secondary btn-sm"
                  style={{ width: '100%', fontSize: '0.75rem' }}
                >
                  🔄 Reset Seed DB
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contact Info Modal */}
      <ContactModal 
        isOpen={showContactModal} 
        onClose={() => setShowContactModal(false)} 
      />
    </header>
  );
}
