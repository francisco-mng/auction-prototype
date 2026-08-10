'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuctions } from '@/context/AuctionContext';
import InvoicePDFModal from '@/components/InvoicePDFModal.jsx';
import AdminCommissionRatesModal from '@/components/AdminCommissionRatesModal';
import AdminBankingSettingsModal from '@/components/AdminBankingSettingsModal';
import SellerInformationSheetModal from '@/components/SellerInformationSheetModal';
import SellerConsignmentBatchManager from '@/components/SellerConsignmentBatchManager';

export default function Dashboard() {
  const { 
    listings, 
    currentUser, 
    watchlist, 
    invoices, 
    activeConfig,
    payInvoice, 
    allUsers, 
    refreshData
  } = useAuctions();
  const buyerPct = activeConfig?.buyerPremiumRate ? (activeConfig.buyerPremiumRate * 100).toFixed(0) : '10';

  // Determine starting tab based on user role
  const [activeTab, setActiveTab] = useState('buyer');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [showAdminRates, setShowAdminRates] = useState(false);
  const [showAdminBanking, setShowAdminBanking] = useState(false);
  const [showSellerSheet, setShowSellerSheet] = useState(false);

  useEffect(() => {
    if (currentUser) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (currentUser.role === 'admin') setActiveTab('admin');
      else setActiveTab('buyer');
    }
  }, [currentUser]);

  // Admin Consignment Lot Form state
  const [selectedSellerId, setSelectedSellerId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Tools & Machinery');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [newDescription, setNewDescription] = useState('');
  const [newStartingBid, setNewStartingBid] = useState('');
  const [newDuration, setNewDuration] = useState('weekly');
  const [formMsg, setFormMsg] = useState(null);
  const [formMsgType, setFormMsgType] = useState('info');

  const handleCreateListing = async (e) => {
    e.preventDefault();
    setFormMsg(null);
    try {
      const categoryToSubmit = isCustom ? customCategory.trim() : newCategory;
      if (!categoryToSubmit) {
        throw new Error('Please specify a category');
      }
      if (!selectedSellerId) {
        throw new Error('Please select an approved consignor (seller)');
      }

      const res = await fetch('http://localhost:5000/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          category: categoryToSubmit,
          description: newDescription,
          startingBid: parseFloat(newStartingBid),
          durationMinutes: newDuration,
          sellerId: selectedSellerId
        })
      });
      const data = await res.json();
      
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to create listing');
      }

      setFormMsgType('success');
      setFormMsg(`Consigned lot published successfully! LOT ID: #${data.listing.id.replace('lot-', '')}. Live countdown active.`);
      
      // Clear form
      setNewTitle('');
      setNewDescription('');
      setNewStartingBid('');
      setNewDuration('weekly');
      setCustomCategory('');
      setIsCustom(false);
      setNewCategory('Tools & Machinery');

      // Refresh listings
      await refreshData();
    } catch (err) {
      setFormMsgType('error');
      setFormMsg(err.message);
    }
  };

  const handleInvoicePayment = async (invId) => {
    try {
      await payInvoice(invId);
      alert('💸 Payment Successful! Invoice has been marked as settled.');
    } catch (err) {
      alert(`Payment Failed: ${err.message}`);
    }
  };

  // Filter listings bidded on by current buyer
  const buyerBids = listings.filter(lot => 
    lot.bids.some(b => b.userId === currentUser?.id)
  );

  // Filter listings watched by current buyer
  const buyerWatched = listings.filter(lot => 
    watchlist.includes(lot.id)
  );

  // Seller listings (consigned lots)
  const sellerListings = listings.filter(lot => lot.sellerId === currentUser?.id);

  // Admin calculations
  const totalListings = listings.length;
  const activeListings = listings.filter(l => l.status === 'active').length;
  const closedListings = listings.filter(l => l.status === 'closed').length;
  const totalRevenue = invoices.reduce((sum, inv) => inv.status === 'paid' ? sum + inv.commission : sum, 0);
  const outstandingCommission = invoices.reduce((sum, inv) => inv.status === 'unpaid' ? sum + inv.commission : sum, 0);

  const isAdmin = currentUser?.role === 'admin' || currentUser?.isAdmin;

  return (
    <div className="container">
      <div className="flex-row-center" style={{ marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem' }}>Control Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Logged in as: <strong>{currentUser?.name || 'Guest'}</strong> ({currentUser?.accountStatus === 'Banned' || currentUser?.hasLatePayments ? 'PERMANENTLY BANNED' : isAdmin ? 'Unified Account: Admin & Seller (Bidding Restricted)' : 'Unified Account: Buyer & Seller'})
          </p>
        </div>
      </div>

      {/* Permanent Ban Alert Banner */}
      {(currentUser?.accountStatus === 'Banned' || currentUser?.hasLatePayments) && (
        <div style={{ padding: '1.25rem', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.4)', borderRadius: 'var(--radius-md)', marginBottom: '2rem' }}>
          <h3 style={{ color: 'var(--accent-rose)', margin: '0 0 0.5rem 0', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🚫 Account Status: PERMANENTLY BANNED
          </h3>
          <p style={{ color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>
            Your account has been de-activated due to overdue buyer invoices. Bidding and selling privileges are restricted. You can pay your outstanding invoice debt below to initiate an Admin Reinstatement review.
          </p>
        </div>
      )}

      {/* Pending Admin Reinstatement Banner */}
      {currentUser?.accountStatus === 'PendingAdminReinstatement' && (
        <div style={{ padding: '1.25rem', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 'var(--radius-md)', marginBottom: '2rem' }}>
          <h3 style={{ color: '#f59e0b', margin: '0 0 0.5rem 0', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            ⏳ DEBT PAID • PENDING ADMIN REINSTATEMENT
          </h3>
          <p style={{ color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>
            Thank you for settling your outstanding invoice debt! Your account is currently under manual Administrator review for reinstatement. Bidding and selling will remain locked until an Admin approves your account.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        <button
          className={`btn ${activeTab === 'buyer' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('buyer')}
        >
          🛒 Buyer Console
        </button>

        <button
          className={`btn ${activeTab === 'seller' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('seller')}
        >
          🏷️ Seller Consignment Desk
        </button>

        <button
          className={`btn ${activeTab === 'admin' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('admin')}
          style={{ opacity: isAdmin ? 1 : 0.7 }}
        >
          {isAdmin ? '🛡️ Admin Console' : '🔒 Admin Console'}
        </button>

        <button
          className={`btn ${activeTab === 'profile' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('profile')}
        >
          👤 Account Profile
        </button>
      </div>

      {/* Tab Panels */}
      <div className="tab-content">
        {/* BUYER CONSOLE TAB */}
        {activeTab === 'buyer' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            {/* Buyer Invoices Section */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="emoji-icon">🧾</span> Your Tax Invoices & Financial Settlements
              </h2>
              
              {invoices.filter(inv => inv.buyerId === currentUser?.id && inv.invoiceType === 'buyer_invoice').length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>You have no buyer invoices. Win live auctions to generate invoices.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Invoice Ref</th>
                        <th>Auction Description</th>
                        <th>Hammer Price</th>
                        <th>Premium ({buyerPct}%) + VAT</th>
                        <th>Total Owed</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.filter(inv => inv.buyerId === currentUser?.id && inv.invoiceType === 'buyer_invoice').map((inv) => (
                        <tr key={inv.id}>
                          <td><code>{inv.id}</code></td>
                          <td style={{ maxWidth: '200px', whiteSpace: 'normal', fontSize: '0.9rem' }}>{inv.auctionTitle}</td>
                          <td className="price-cell">R {inv.finalBidPrice.toLocaleString()}</td>
                          <td className="price-cell" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            +R {inv.commission.toLocaleString()} +R {inv.vat.toLocaleString()}
                          </td>
                          <td className="price-cell" style={{ color: 'var(--accent-gold)' }}>R {inv.totalAmount.toLocaleString()}</td>
                          <td>
                            <span className={inv.status === 'paid' ? 'badge badge-won' : 'badge badge-closed'} style={{ textTransform: 'none' }}>
                              {inv.status.toUpperCase()}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              {inv.status === 'unpaid' && (
                                <button
                                  onClick={() => handleInvoicePayment(inv.id)}
                                  className="btn btn-primary btn-sm"
                                >
                                  💸 Pay EFT
                                </button>
                              )}
                              <button
                                onClick={() => setSelectedInvoice(inv)}
                                className="btn btn-secondary btn-sm"
                              >
                                🖨️ PDF
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Bidded Lots */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">🔨</span> Active Bids & Bidding History
              </h2>
              {buyerBids.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>You have not placed bids on any lots yet.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Lot Description</th>
                        <th>Your Highest Bid</th>
                        <th>Current Top Bid</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {buyerBids.map(lot => {
                        const myMaxBid = Math.max(...lot.bids.filter(b => b.userId === currentUser?.id).map(b => b.amount));
                        const isWinning = lot.highBidder === currentUser?.id;

                        return (
                          <tr key={lot.id}>
                            <td><strong>Lot #{lot.id.replace('lot-','')}:</strong> {lot.title}</td>
                            <td className="price-cell">R {myMaxBid.toLocaleString()}</td>
                            <td className="price-cell">R {lot.currentBid.toLocaleString()}</td>
                            <td>
                              {lot.status === 'active' ? (
                                isWinning ? (
                                  <span className="badge badge-won"><span className="emoji-icon">🏆</span> Winning</span>
                                ) : (
                                  <span className="badge" style={{ background: 'rgba(244, 63, 94, 0.1)', color: 'var(--accent-rose)' }}><span className="emoji-icon">❌</span> Outbid</span>
                                )
                              ) : (
                                isWinning ? (
                                  <span className="badge badge-won">Won Lot</span>
                                ) : (
                                  <span className="badge badge-closed">Ended</span>
                                )
                              )}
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

            {/* Watchlist */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">👁️</span> Watched Auctions ({buyerWatched.length})
              </h2>
              {buyerWatched.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>Your watchlist is empty. Click the star icon on active lots to track them here.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Lot</th>
                        <th>Category</th>
                        <th>Current Price</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {buyerWatched.map(lot => (
                        <tr key={lot.id}>
                          <td><strong>Lot #{lot.id.replace('lot-','')}:</strong> {lot.title}</td>
                          <td>{lot.category}</td>
                          <td className="price-cell">R {lot.currentBid.toLocaleString()}</td>
                          <td><span className={lot.status === 'active' ? 'badge badge-live' : 'badge badge-closed'}>{lot.status}</span></td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <Link href={`/auction/${lot.id}`} className="btn btn-secondary btn-sm">View Item</Link>
                              <button onClick={() => toggleWatchlist(lot.id)} className="btn btn-sm" style={{ background: 'rgba(244, 63, 94, 0.1)', color: 'var(--accent-rose)' }}>Remove</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* SELLER CONSIGNMENT DESK TAB */}
        {activeTab === 'seller' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            {/* Physical Warehouse Consignment Intake Guide */}
            <div className="glass-panel" style={{ padding: '1.75rem', background: 'linear-gradient(135deg, rgba(217, 119, 6, 0.08), rgba(0, 0, 0, 0.2))', borderColor: 'var(--accent-gold)' }}>
              <h2 style={{ color: 'var(--accent-gold)', marginBottom: '0.75rem', fontSize: '1.4rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                🏢 On-Site Physical Consignment Listing Process
              </h2>
              <p style={{ color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                Deals4Africa operates an <strong>On-Site Physical Consignment Model</strong>. To maintain auction integrity and verified physical condition reports, all items for sale are entered into the system by our <strong>Platform Administrators</strong> upon physical warehouse drop-off.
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

            {/* Consignment Batch Pre-Registration & Tracking */}
            <SellerConsignmentBatchManager 
              currentUser={currentUser} 
              onOpenSellerSheet={() => setShowSellerSheet(true)} 
            />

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

            {/* Payout Statements */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>💵 Payout Statements & Remittances</h2>
              {invoices.filter(inv => inv.sellerId === currentUser?.id && inv.invoiceType === 'seller_payout').length === 0 ? (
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
                      {invoices.filter(inv => inv.sellerId === currentUser?.id && inv.invoiceType === 'seller_payout').map((inv) => (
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
          </div>
        )}

        {/* ADMIN TAB PANEL */}
        {activeTab === 'admin' && (
          <div>
            {!isAdmin ? (
              <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center', borderColor: 'var(--accent-rose)' }}>
                <h2 style={{ color: 'var(--accent-rose)', marginBottom: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                  🔒 Admin Authorization Required
                </h2>
                <p style={{ color: 'var(--text-secondary)', maxWidth: '500px', margin: '0 auto 1.5rem auto', lineHeight: 1.6 }}>
                  This section is restricted strictly to <strong>Platform Administrators</strong>. Switch to an Admin persona (e.g. Admin User) in the 🧪 Simulator to access consignment publication and account moderation tools.
                </p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
                {/* Manage Rates & Banking Settings Buttons */}
                <div style={{ display: 'flex', justifyContent: 'flex-start', gap: '1rem', flexWrap: 'wrap', margin: '0 0 1rem 0' }}>
                  <button 
                    onClick={() => setShowAdminRates(true)} 
                    className="btn btn-primary"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                  >
                    ⚙️ Manage Commission Rates & Audit Logs
                  </button>

                  <button 
                    onClick={() => setShowAdminBanking(true)} 
                    className="btn btn-secondary"
                    style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                  >
                    ⚙️ Platform Banking Settings
                  </button>
                </div>

                {/* Stat Cards Row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem' }}>
                  <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Total Listings</span>
                    <span style={{ fontSize: '2.25rem', fontWeight: '800' }}>{totalListings}</span>
                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      {activeListings} Active | {closedListings} Closed
                    </span>
                  </div>
                  <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center' }}>
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Total System Invoices</span>
                    <span style={{ fontSize: '2.25rem', fontWeight: '800' }}>{invoices.length}</span>
                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      {invoices.filter(i => i.status === 'unpaid').length} Outstanding Payments
                    </span>
                  </div>
                  <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', borderColor: 'var(--accent-green)' }}>
                    <span style={{ color: 'var(--accent-green)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Collected Commissions (Net)</span>
                    <span style={{ fontSize: '2.25rem', fontWeight: '800', color: 'var(--accent-green)' }}>
                      R {totalRevenue.toLocaleString()}
                    </span>
                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      VAT Collected: R {(totalRevenue * 0.15).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Admin Listing Manager Form (Publish Consignment Lot) */}
                <div className="glass-panel" style={{ padding: '1.75rem', borderColor: 'var(--accent-gold)' }}>
                  <h2 style={{ fontSize: '1.4rem', marginBottom: '0.5rem', color: 'var(--accent-gold)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    🔨 Admin Consignment Lot Manager
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
                    Publish a verified physical consignment item received at the warehouse on behalf of a qualified seller.
                  </p>

                  {formMsg && (
                    <div className={`badge ${formMsgType === 'success' ? 'badge-won' : 'badge-closed'}`} style={{ width: '100%', padding: '0.75rem', marginBottom: '1.25rem', justifyContent: 'center' }}>
                      {formMsg}
                    </div>
                  )}

                  <form onSubmit={handleCreateListing} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
                    {/* Consignor Selector */}
                    <div style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" htmlFor="consignor-select">Assigned Consignor (Approved Seller Account) *</label>
                      <select
                        id="consignor-select"
                        value={selectedSellerId}
                        onChange={(e) => setSelectedSellerId(e.target.value)}
                        required
                        className="form-input"
                      >
                        <option value="">-- Select Consignor (Seller Account) --</option>
                        {allUsers.map((usr) => (
                          <option key={usr.id} value={usr.id}>
                            {usr.name} ({usr.email} • {usr.role === 'admin' ? 'ADMIN' : 'TRADER'})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="form-label" htmlFor="lot-title">Item / Lot Title *</label>
                      <input
                        id="lot-title"
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        required
                        placeholder="e.g. Industrial Diesel Generator 10KVA"
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label className="form-label" htmlFor="lot-category">Category *</label>
                      <select
                        id="lot-category"
                        value={isCustom ? 'custom' : newCategory}
                        onChange={(e) => {
                          if (e.target.value === 'custom') {
                            setIsCustom(true);
                          } else {
                            setIsCustom(false);
                            setNewCategory(e.target.value);
                          }
                        }}
                        className="form-input"
                      >
                        <option value="Tools & Machinery">Tools & Machinery</option>
                        <option value="Gadgets & Electronics">Gadgets & Electronics</option>
                        <option value="Furniture">Furniture</option>
                        <option value="Vehicles & Transport">Vehicles & Transport</option>
                        <option value="custom">➕ Add New Custom Category...</option>
                      </select>
                      {isCustom && (
                        <input
                          type="text"
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          placeholder="Type custom category name..."
                          className="form-input"
                          style={{ marginTop: '0.5rem' }}
                          required
                        />
                      )}
                    </div>

                    <div>
                      <label className="form-label" htmlFor="starting-bid">Starting Bid (ZAR) *</label>
                      <input
                        id="starting-bid"
                        type="number"
                        min="1"
                        step="1"
                        value={newStartingBid}
                        onChange={(e) => setNewStartingBid(e.target.value)}
                        required
                        placeholder="Starting price in Rand..."
                        className="form-input"
                      />
                    </div>

                    <div>
                      <label className="form-label" htmlFor="duration-select">Auction Duration *</label>
                      <select
                        id="duration-select"
                        value={newDuration}
                        onChange={(e) => setNewDuration(e.target.value)}
                        className="form-input"
                      >
                        <option value="weekly">📅 Standard Weekly Window (Ends Sunday 17h00)</option>
                        <option value="5">⚡ 5 Minutes (Test / Fast Auction)</option>
                        <option value="15">⚡ 15 Minutes</option>
                        <option value="60">⏱️ 1 Hour</option>
                        <option value="1440">📆 24 Hours</option>
                      </select>
                    </div>

                    <div style={{ gridColumn: '1 / -1' }}>
                      <label className="form-label" htmlFor="lot-description">Full Description & Fault Notes *</label>
                      <textarea
                        id="lot-description"
                        rows="3"
                        value={newDescription}
                        onChange={(e) => setNewDescription(e.target.value)}
                        required
                        placeholder="Detailed technical specifications, condition report, faults, and drop-off inspection notes..."
                        className="form-input"
                      />
                    </div>

                    <div style={{ gridColumn: '1 / -1', textAlign: 'right' }}>
                      <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 2rem' }}>
                        ✨ Publish Consignment Lot
                      </button>
                    </div>
                  </form>
                </div>

                {/* Account Moderation & Reinstatement Manager */}
                <div className="glass-panel" style={{ padding: '1.5rem' }}>
                  <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    🛡️ User Account Moderation & Reinstatement Manager
                  </h2>

                  <div style={{ overflowX: 'auto' }}>
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>User ID</th>
                          <th>Name & Email</th>
                          <th>Role</th>
                          <th>Account Status</th>
                          <th>Overdue Debts</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allUsers.map((usr) => (
                          <tr key={usr.id}>
                            <td><code>{usr.id}</code></td>
                            <td>
                              <strong>{usr.name}</strong>
                              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{usr.email}</div>
                            </td>
                            <td><span className="badge">{usr.role.toUpperCase()}</span></td>
                            <td>
                              {usr.accountStatus === 'PendingAdminReinstatement' ? (
                                <span className="badge badge-live" style={{ textTransform: 'none', background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b' }}>
                                  Pending Reinstatement
                                </span>
                              ) : usr.accountStatus === 'Banned' || usr.hasLatePayments ? (
                                <span className="badge badge-closed">
                                  Banned
                                </span>
                              ) : (
                                <span className="badge badge-active" style={{ textTransform: 'none' }}>
                                  {usr.accountStatus || 'Approved'}
                                </span>
                              )}
                            </td>
                            <td>{usr.hasLatePayments ? '⚠️ Yes' : 'Clean'}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                {(usr.accountStatus === 'Banned' || usr.accountStatus === 'PendingAdminReinstatement' || usr.hasLatePayments) && (
                                  <button
                                    onClick={async () => {
                                      try {
                                        const res = await fetch(`http://localhost:5000/api/admin/users/${usr.id}/reinstate`, { method: 'POST' });
                                        const data = await res.json();
                                        if (res.ok) {
                                          alert(`Account for ${usr.name} reinstated successfully!`);
                                          window.location.reload();
                                        } else {
                                          alert(data.error || 'Failed to reinstate account');
                                        }
                                      } catch (err) {
                                        alert('Error calling reinstatement endpoint');
                                      }
                                    }}
                                    className="btn btn-primary btn-sm"
                                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                                  >
                                    🛡️ Reinstate Account
                                  </button>
                                )}

                                {usr.role !== 'admin' && !usr.isAdmin && usr.accountStatus === 'Approved' && (
                                  <button
                                    onClick={async () => {
                                      if (confirm(`Promote ${usr.name} to Administrator? Bidding capabilities will be restricted for conflict of interest protection.`)) {
                                        try {
                                          const res = await fetch(`http://localhost:5000/api/admin/users/${usr.id}/promote-admin`, { method: 'POST' });
                                          const data = await res.json();
                                          if (res.ok) {
                                            alert(`User ${usr.name} promoted to Administrator successfully!`);
                                            window.location.reload();
                                          } else {
                                            alert(data.error || 'Failed to promote user');
                                          }
                                        } catch (err) {
                                          alert('Error promoting user to admin');
                                        }
                                      }
                                    }}
                                    className="btn btn-secondary btn-sm"
                                    style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                                  >
                                    ⭐ Promote to Admin
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ACCOUNT PROFILE TAB */}
        {activeTab === 'profile' && (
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
        )}
      </div>

      {/* Invoice PDF Modal */}
      {selectedInvoice && (
        <InvoicePDFModal
          invoice={selectedInvoice}
          onClose={() => setSelectedInvoice(null)}
        />
      )}

      {/* Admin Modals */}
      {isAdmin && (
        <>
          <AdminCommissionRatesModal
            isOpen={showAdminRates}
            onClose={() => setShowAdminRates(false)}
          />

          <AdminBankingSettingsModal
            isOpen={showAdminBanking}
            onClose={() => setShowAdminBanking(false)}
          />
        </>
      )}

      <SellerInformationSheetModal
        isOpen={showSellerSheet}
        onClose={() => setShowSellerSheet(false)}
        currentUser={currentUser}
        onSubmitted={() => refreshData()}
      />
    </div>
  );
}
