'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuctions } from '@/context/AuctionContext';
import InvoicePDFModal from '@/components/InvoicePDFModal.jsx';
import AdminCommissionRatesModal from '@/components/AdminCommissionRatesModal';
import AdminBankingSettingsModal from '@/components/AdminBankingSettingsModal';
import SellerInformationSheetModal from '@/components/SellerInformationSheetModal';

export default function Dashboard() {
  const { 
    listings, 
    currentUser, 
    watchlist, 
    invoices, 
    activeConfig,
    payInvoice, 
    toggleWatchlist, 
    allUsers, 
    switchUser,
    refreshData 
  } = useAuctions();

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

  // Seller Listing Form state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Tools & Machinery');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [newDescription, setNewDescription] = useState('');
  const [newStartingBid, setNewStartingBid] = useState('');
  const [newDuration, setNewDuration] = useState('weekly'); // Default Weekly Cycle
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
      const res = await fetch('/api/auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTitle,
          category: categoryToSubmit,
          description: newDescription,
          startingBid: parseFloat(newStartingBid),
          durationMinutes: parseFloat(newDuration),
        })
      });
      const data = await res.json();
      
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to create listing');
      }

      setFormMsgType('success');
      setFormMsg(`Lot listed successfully! LOT ID: #${data.listing.id.replace('lot-', '')}. Live countdown has started.`);
      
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

  // Seller listings
  const sellerListings = listings.filter(lot => lot.sellerId === currentUser?.id);

  // Admin calculations
  const totalListings = listings.length;
  const activeListings = listings.filter(l => l.status === 'active').length;
  const closedListings = listings.filter(l => l.status === 'closed').length;
  const totalRevenue = invoices.reduce((sum, inv) => inv.status === 'paid' ? sum + inv.commission : sum, 0);
  const outstandingCommission = invoices.reduce((sum, inv) => inv.status === 'unpaid' ? sum + inv.commission : sum, 0);

  return (
    <div className="container">
      <div className="flex-row-center" style={{ marginBottom: '2rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem' }}>Control Dashboard</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Logged in as: <strong>{currentUser?.name || 'Guest'}</strong> ({currentUser?.accountStatus === 'Banned' || currentUser?.hasLatePayments ? 'PERMANENTLY BANNED' : currentUser?.role === 'admin' ? 'Unified Account: Admin & Seller (Bidding Restricted)' : 'Unified Account: Buyer & Seller'})
          </p>
        </div>
      </div>

      {/* Permanent Ban Alert Banner */}
      {(currentUser?.accountStatus === 'Banned' || currentUser?.hasLatePayments) && (
        <div style={{ padding: '1.25rem', background: 'rgba(244, 63, 94, 0.15)', border: '1px solid rgba(244, 63, 94, 0.4)', borderRadius: 'var(--radius-md)', marginBottom: '2rem' }}>
          <h3 style={{ color: 'var(--accent-rose)', margin: '0 0 0.5rem 0', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            🚫 Account Status: PERMANENTLY BANNED
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {currentUser?.deactivationReason || 'Your account is permanently banned due to overdue unpaid buyer invoices past the 7-day grace period. All bidding, proxy auto-bidding, and lot listing capabilities are permanently disabled.'}
          </p>
        </div>
      )}

      {/* Pending Admin Reinstatement Alert Banner */}
      {currentUser?.accountStatus === 'PendingAdminReinstatement' && (
        <div style={{ padding: '1.25rem', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.4)', borderRadius: 'var(--radius-md)', marginBottom: '2rem' }}>
          <h3 style={{ color: 'var(--accent-gold)', margin: '0 0 0.5rem 0', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            ⏳ Account Status: DEBT SETTLED — PENDING ADMIN REINSTATEMENT
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Thank you for settling your outstanding buyer invoice. Your payment has been received and verified. Your account is currently queued for manual administrator review to lift bidding and selling restrictions.
          </p>
        </div>
      )}

      {/* Tabs Selector */}
      <div className="tabs-header">
        <button 
          onClick={() => setActiveTab('buyer')} 
          className={`tab-btn ${activeTab === 'buyer' ? 'active' : ''}`}
        >
          🛒 Buyer Console
        </button>
        <button 
          onClick={() => setActiveTab('seller')} 
          className={`tab-btn ${activeTab === 'seller' ? 'active' : ''}`}
        >
          💼 Seller Desk
        </button>
        <button 
          onClick={() => setActiveTab('admin')} 
          className={`tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
        >
          🛡️ Admin Settings
        </button>
      </div>

      {/* Tab Panels */}
      <div>
        {/* BUYER TAB */}
        {activeTab === 'buyer' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
            {/* Watchlist */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">👁️</span> Your Watch List
              </h2>
              {buyerWatched.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>You are not watching any lots. Click the star on the lot cards to watch them.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Lot</th>
                        <th>Category</th>
                        <th>Current Bid</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {buyerWatched.map((lot) => (
                        <tr key={lot.id}>
                          <td><strong>Lot #{lot.id.replace('lot-','')}:</strong> {lot.title}</td>
                          <td><span className="badge badge-active" style={{ fontSize: '0.7rem' }}>{lot.category}</span></td>
                          <td className="price-cell">R {(lot.currentBid || lot.startingBid).toLocaleString()}</td>
                          <td>
                            <span className={lot.status === 'active' ? 'badge badge-live' : 'badge badge-closed'} style={{ fontSize: '0.7rem' }}>
                              {lot.status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                              <Link href={`/auction/${lot.id}`} className="btn btn-secondary btn-sm">View Details</Link>
                              <button onClick={() => toggleWatchlist(lot.id)} className="btn btn-danger btn-sm" style={{ padding: '0.25rem 0.5rem' }}>Remove</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Active Bids */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">💸</span> Active Bids & Bidding History
              </h2>
              {buyerBids.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>You have not placed any bids yet.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Lot</th>
                        <th>Your Highest Bid</th>
                        <th>Current Price</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {buyerBids.map((lot) => {
                        const myMaxBid = Math.max(...lot.bids.filter(b => b.userId === currentUser?.id).map(b => b.amount));
                        const isHigh = lot.highBidder === currentUser?.id;

                        return (
                          <tr key={lot.id}>
                            <td><strong>Lot #{lot.id.replace('lot-','')}:</strong> {lot.title}</td>
                            <td className="price-cell" style={{ color: 'var(--text-primary)' }}>R {myMaxBid.toLocaleString()}</td>
                            <td className="price-cell">R {lot.currentBid.toLocaleString()}</td>
                            <td>
                              {lot.status === 'active' ? (
                                isHigh ? (
                                  <span className="badge badge-won"><span className="emoji-icon">🏆</span> Winning</span>
                                ) : (
                                  <span className="badge" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)' }}><span className="emoji-icon">❌</span> Outbid</span>
                                )
                              ) : (
                                isHigh ? (
                                  <span className="badge badge-won"><span className="emoji-icon">🎉</span> Won</span>
                                ) : (
                                  <span className="badge badge-closed">Ended</span>
                                )
                              )}
                            </td>
                            <td>
                              <Link href={`/auction/${lot.id}`} className="btn btn-secondary btn-sm">
                                {lot.status === 'active' ? 'Place Counter Bid' : 'View History'}
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Invoices */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">📄</span> Outstanding invoices & Receipts
              </h2>
              {invoices.filter(inv => inv.buyerId === currentUser?.id && inv.invoiceType === 'buyer_invoice').length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>You have no invoices. Complete and win auctions to generate invoices.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Invoice ID</th>
                        <th>Description / Lot</th>
                        <th>Bid Price</th>
                        <th>Premium + VAT</th>
                        <th>Total Due</th>
                        <th>Payment Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.filter(inv => inv.buyerId === currentUser?.id && inv.invoiceType === 'buyer_invoice').map((inv) => (
                        <tr key={inv.id}>
                          <td><code>{inv.id}</code></td>
                          <td>{inv.auctionTitle}</td>
                          <td className="price-cell">R {inv.finalBidPrice.toLocaleString()}</td>
                          <td className="price-cell" style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                            R {inv.commission.toLocaleString()} ({(inv.appliedBuyerRate * 100).toFixed(1)}%) + R {inv.vat.toLocaleString()} ({(inv.appliedVatRate * 100).toFixed(1)}%)
                          </td>
                          <td className="price-cell" style={{ color: 'var(--accent-gold)' }}>R {inv.totalAmount.toLocaleString()}</td>
                          <td>
                            <span className={inv.status === 'paid' ? 'badge badge-won' : 'badge badge-live'} style={{ textTransform: 'none' }}>
                              {inv.status === 'paid' ? '✅ Paid & Settled' : '🔴 Unpaid (48h limit)'}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                              {inv.status === 'unpaid' ? (
                                <button 
                                  onClick={() => handleInvoicePayment(inv.id)}
                                  className="btn btn-primary btn-sm"
                                >
                                  Pay Now (EFT Mock)
                                </button>
                              ) : (
                                <div style={{ fontSize: '0.8rem', color: 'var(--accent-green)' }}>
                                  🧾 Paid
                                </div>
                              )}
                              <button
                                onClick={() => setSelectedInvoice(inv)}
                                className="btn btn-secondary btn-sm"
                              >
                                📄 View PDF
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
          </div>
        )}

        {/* SELLER TAB */}
        {activeTab === 'seller' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '2rem' }}>
            {/* List New Item Form */}
            <div className="glass-panel" style={{ padding: '1.5rem', height: 'fit-content' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1.25rem' }}>➕ List Item for Auction</h2>
              
              {formMsg && (
                <div style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: 'var(--radius-md)', 
                  marginBottom: '1rem',
                  fontSize: '0.85rem',
                  background: formMsgType === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(244, 63, 94, 0.1)',
                  color: formMsgType === 'success' ? 'var(--accent-green)' : 'var(--accent-rose)',
                  border: `1px solid ${formMsgType === 'success' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(244, 63, 94, 0.2)'}`
                }}>
                  {formMsg}
                </div>
              )}

              <form onSubmit={handleCreateListing}>
                <div className="form-group">
                  <label className="form-label">Item Title</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Cordless Impact Drill 18V"
                    value={newTitle}
                    onChange={e => setNewTitle(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select 
                    value={newCategory}
                    onChange={e => {
                      const val = e.target.value;
                      if (val === 'Custom') {
                        setIsCustom(true);
                        setNewCategory('Custom');
                      } else {
                        setIsCustom(false);
                        setNewCategory(val);
                      }
                    }}
                    className="form-input"
                    style={{ cursor: 'pointer', marginBottom: isCustom ? '0.5rem' : '0' }}
                  >
                    <option value="Tools & Machinery">Tools & Machinery</option>
                    <option value="Gadgets & Electronics">Gadgets & Electronics</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Custom">Custom / Other...</option>
                  </select>
                  {isCustom && (
                    <input 
                      type="text" 
                      placeholder="Enter custom category (e.g., Vehicles, Art)..."
                      value={customCategory}
                      onChange={e => setCustomCategory(e.target.value)}
                      className="form-input"
                      style={{ marginTop: '0.5rem' }}
                      required
                    />
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea 
                    placeholder="Describe item condition, inclusions, and specifications..."
                    value={newDescription}
                    onChange={e => setNewDescription(e.target.value)}
                    className="form-input"
                    rows="3"
                    style={{ resize: 'vertical' }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Starting Bid (R)</label>
                  <input 
                    type="number" 
                    placeholder="500"
                    value={newStartingBid}
                    onChange={e => setNewStartingBid(e.target.value)}
                    className="form-input"
                    min="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Duration (Minutes)</label>
                  <select
                    value={newDuration}
                    onChange={e => setNewDuration(e.target.value)}
                    className="form-input"
                  >
                    <option value="weekly">Weekly Cycle (Friday 5 PM - Sunday 5 PM)</option>
                    <option value="1">1 Minute (Fast Test)</option>
                    <option value="3">3 Minutes (Fast Test)</option>
                    <option value="10">10 Minutes</option>
                    <option value="60">1 Hour</option>
                    <option value="1440">24 Hours</option>
                  </select>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                    Shorter durations allow quick testing of sniper protection and invoice triggers!
                  </span>
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }}>
                  Publish Live Auction
                </button>
              </form>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              {/* Seller Onboarding & Agreement Action */}
              <div className="glass-panel" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(135deg, rgba(245,158,11,0.08) 0%, transparent 100%)', border: '1px solid rgba(245,158,11,0.2)' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span className="emoji-icon">📄</span>
                    <h3 style={{ fontSize: '1.1rem', margin: 0, fontWeight: '700' }}>Auctions Trading SA Seller Sheet</h3>
                    {currentUser?.bankName ? (
                      <span className="badge badge-won" style={{ fontSize: '0.7rem' }}><span className="emoji-icon">✅</span> Verified Seller</span>
                    ) : (
                      <span className="badge badge-live" style={{ fontSize: '0.7rem' }}><span className="emoji-icon">⚠️</span> Action Required</span>
                    )}
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                    {currentUser?.bankName 
                      ? 'Your digital agreement and banking details are active. You can update or review your sheet anytime.'
                      : 'Complete and digitally sign your Seller Agreement & Banking Sheet to activate full selling privileges.'}
                  </p>
                </div>
                <button 
                  onClick={() => setShowSellerSheet(true)} 
                  className="btn btn-amber btn-sm"
                  style={{ whiteSpace: 'nowrap' }}
                >
                  <span className="emoji-icon">📝</span> {currentUser?.bankName ? 'View / Update Seller Sheet' : 'Open Digital Seller Sheet'}
                </button>
              </div>

              {/* My Listed Items */}
              <div className="glass-panel" style={{ padding: '1.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                  <span className="emoji-icon">📦</span> Your Listed Lots
                </h2>
                
                {sellerListings.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)' }}>You have not listed any items for sale yet.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="custom-table">
                      <thead>
                        <tr>
                          <th>Lot</th>
                          <th>Starting</th>
                          <th>High Bid</th>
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
                  <p style={{ color: 'var(--text-muted)' }}>No payout statements available. Sell listed lots to trigger payout generation.</p>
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
          </div>
        )}

        {/* ADMIN TAB PANEL */}
        {activeTab === 'admin' && (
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
              <div className="glass-panel" style={{ padding: '1.5rem', textAlign: 'center', borderColor: 'var(--accent-rose)' }}>
                <span style={{ color: 'var(--accent-rose)', fontSize: '0.9rem', display: 'block', marginBottom: '0.5rem' }}>Uncollected Commissions</span>
                <span style={{ fontSize: '2.25rem', fontWeight: '800', color: 'var(--accent-rose)' }}>
                  R {outstandingCommission.toLocaleString()}
                </span>
                <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  Subject to 48-hour profiles locks
                </span>
              </div>
            </div>

            {/* Account Moderation & Reinstatement Manager */}
            <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                🛡️ Account Moderation & Reinstatement Manager
              </h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>User ID</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Account Status</th>
                      <th>Late Payments</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allUsers.map((usr) => (
                      <tr key={usr.id}>
                        <td><code>{usr.id}</code></td>
                        <td style={{ fontWeight: '600' }}>{usr.name}</td>
                        <td>{usr.email}</td>
                        <td>
                          {usr.accountStatus === 'Banned' ? (
                            <span className="badge" style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', border: '1px solid rgba(244, 63, 94, 0.3)', textTransform: 'none' }}>
                              PERMANENTLY BANNED
                            </span>
                          ) : usr.accountStatus === 'PendingAdminReinstatement' ? (
                            <span className="badge" style={{ background: 'rgba(245, 158, 11, 0.15)', color: 'var(--accent-gold)', border: '1px solid rgba(245, 158, 11, 0.3)', textTransform: 'none' }}>
                              DEBT PAID • PENDING REINSTATEMENT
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

            {/* Invoice Tracker Ledger */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', display: 'flex', alignItems: 'center' }}>
                <span className="emoji-icon">🛡️</span> Invoice Ledger & Commission Auditor
              </h2>
              {invoices.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No invoices have been recorded yet.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="custom-table">
                    <thead>
                      <tr>
                        <th>Invoice ID</th>
                        <th>Type</th>
                        <th>Recipient</th>
                        <th style={{ minWidth: '160px' }}>Auction Lot</th>
                        <th>Final Price</th>
                        <th>Commission / Fee</th>
                        <th>VAT</th>
                        <th>Total / Net</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((inv) => {
                        const isBuyer = inv.invoiceType === 'buyer_invoice';
                        const normalizedStatus = (inv.status || '').toLowerCase().replace(/_/g, ' ');

                        let statusBadge;
                        if (normalizedStatus.includes('paid') || normalizedStatus.includes('settled')) {
                          statusBadge = (
                            <span className="badge badge-won" style={{ textTransform: 'none', textAlign: 'center', display: 'inline-flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                              Paid & Settled
                            </span>
                          );
                        } else if (normalizedStatus.includes('pending') || normalizedStatus.includes('waiting') || normalizedStatus.includes('awaiting')) {
                          statusBadge = (
                            <span className="badge badge-live" style={{ textTransform: 'none', textAlign: 'center', display: 'inline-flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                              Awaiting Buyer Payment
                            </span>
                          );
                        } else if (normalizedStatus.includes('unpaid')) {
                          statusBadge = (
                            <span className="badge" style={{ background: 'rgba(244, 63, 94, 0.15)', color: 'var(--accent-rose)', border: '1px solid rgba(244, 63, 94, 0.3)', textTransform: 'none', textAlign: 'center', display: 'inline-flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                              Unpaid
                            </span>
                          );
                        } else {
                          statusBadge = (
                            <span className="badge badge-closed" style={{ textTransform: 'none', textAlign: 'center', display: 'inline-flex', justifyContent: 'center', whiteSpace: 'nowrap' }}>
                              {normalizedStatus}
                            </span>
                          );
                        }

                        // Clean recipient name without duplicate role
                        const rawName = isBuyer ? inv.buyerName : inv.sellerName;
                        const cleanName = rawName ? rawName.replace(/\s*\((Buyer|Seller)\)/gi, '') : 'User';

                        return (
                          <tr key={inv.id}>
                            <td><code>{inv.id}</code></td>
                            <td>
                              <span className={`badge ${isBuyer ? 'badge-won' : 'badge-active'}`} style={{ fontSize: '0.7rem' }}>
                                {isBuyer ? 'BUYER' : 'SELLER'}
                              </span>
                            </td>
                            <td style={{ whiteSpace: 'nowrap' }}>{cleanName}</td>
                            <td style={{ maxWidth: '180px', whiteSpace: 'normal', fontSize: '0.9rem' }}>{inv.auctionTitle}</td>
                            <td className="price-cell">R {inv.finalBidPrice.toLocaleString()}</td>
                            <td className="price-cell">
                              R {inv.commission.toLocaleString()} 
                              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginLeft: '0.25rem' }}>
                                ({( (isBuyer ? inv.appliedBuyerRate : inv.appliedSellerRate) * 100).toFixed(1)}%)
                              </span>
                            </td>
                            <td className="price-cell">R {inv.vat.toLocaleString()}</td>
                            <td className="price-cell" style={{ color: isBuyer ? 'var(--accent-gold)' : 'var(--accent-green)' }}>R {inv.totalAmount.toLocaleString()}</td>
                            <td>{statusBadge}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                {inv.status === 'unpaid' && isBuyer && (
                                  <button 
                                    onClick={() => handleInvoicePayment(inv.id)}
                                    className="btn btn-primary btn-sm"
                                    style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                                  >
                                    Mark Paid
                                  </button>
                                )}
                                <button
                                  onClick={() => setSelectedInvoice(inv)}
                                  className="btn btn-secondary btn-sm"
                                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                                >
                                  PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Quick reset database details */}
            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>⚠️ System Diagnostics</h2>
              <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>
                You are currently simulating the platform in demonstration mode. To restore all bidding items, test countdowns, and wipe active invoices back to seed defaults:
              </p>
              <button 
                onClick={() => {
                  if (confirm('Reset entire system database? All current bids and user-listed lots will be erased.')) {
                    document.querySelector("button[title='Reset Database to original seed state']").click();
                  }
                }}
                className="btn btn-danger btn-sm"
              >
                Flush System & Reload Seed Database
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedInvoice && (
        <InvoicePDFModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      )}
      {showAdminRates && (
        <AdminCommissionRatesModal onClose={() => setShowAdminRates(false)} />
      )}
      {showAdminBanking && (
        <AdminBankingSettingsModal isOpen={showAdminBanking} onClose={() => setShowAdminBanking(false)} />
      )}
      {showSellerSheet && (
        <SellerInformationSheetModal 
          isOpen={showSellerSheet} 
          onClose={() => setShowSellerSheet(false)} 
          currentUser={currentUser} 
          onSubmitted={refreshData} 
        />
      )}
    </div>
  );
}
