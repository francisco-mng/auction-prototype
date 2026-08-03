'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuctions } from '@/context/AuctionContext';
import CountdownTimer from '@/components/CountdownTimer';
import TwoStageInlineBidButton from '@/components/TwoStageInlineBidButton';
import { usePlaceBidMutation, useSetupAutoBidMutation } from '@/hooks/use-auction-queries';

// Local helper to avoid importing backend 'fs' module in client-side code
function getMinIncrement(currentBid) {
  if (currentBid < 500) return 50;
  if (currentBid < 2000) return 100;
  if (currentBid < 10000) return 250;
  return 500;
}

export default function AuctionDetail({ params }) {
  const unwrappedParams = React.use(params);
  const { id } = unwrappedParams;
  
  const { listings, currentUser, toggleWatchlist, watchlist } = useAuctions();
  
  const placeBidMutation = usePlaceBidMutation(id, currentUser?.id);
  const setupAutoBidMutation = useSetupAutoBidMutation(id, currentUser?.id);
  
  const [bidAmount, setBidAmount] = useState('');
  const [autoBidAmount, setAutoBidAmount] = useState('');
  const [message, setMessage] = useState(null);
  const [msgType, setMsgType] = useState('info'); // 'success' | 'error' | 'info'
  const [flashUpdate, setFlashUpdate] = useState(false);

  // Find listing
  const lot = listings.find((l) => l.id === id);

  // Get pricing calculations
  const calculateFees = (val) => {
    const num = parseFloat(val) || 0;
    const commission = num * 0.10;
    const vat = commission * 0.15;
    const total = num + commission + vat;
    return {
      commission: commission.toFixed(2),
      vat: vat.toFixed(2),
      total: total.toFixed(2),
    };
  };

  // Determine current min bid required
  const currentPrice = lot ? (lot.currentBid || lot.startingBid) : 0;
  const minInc = lot ? getMinIncrement(currentPrice) : 0;
  const minRequiredBid = lot ? (lot.currentBid > 0 ? lot.currentBid + minInc : lot.startingBid) : 0;

  // Flash card on bid updates
  useEffect(() => {
    if (lot?.currentBid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFlashUpdate(true);
      const timer = setTimeout(() => setFlashUpdate(false), 1500);
      return () => clearTimeout(timer);
    }
  }, [lot?.currentBid]);

  // Set default bid amount on load or price update
  useEffect(() => {
    if (minRequiredBid) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBidAmount(minRequiredBid.toString());
      setAutoBidAmount((minRequiredBid + minInc).toString());
    }
  }, [minRequiredBid, minInc]);

  if (!lot) {
    return (
      <div className="container" style={{ margin: '4rem auto', textAlign: 'center' }}>
        <h2>Lot Not Found</h2>
        <p>The auction lot you are looking for does not exist or has been removed.</p>
        <Link href="/" className="btn btn-primary" style={{ marginTop: '1.5rem' }}>
          Back to Auctions
        </Link>
      </div>
    );
  }

  const isHighBidder = currentUser && lot.highBidder === currentUser.id;
  const isWatched = watchlist.includes(lot.id);
  const hasBids = lot.bids.length > 0;

  const handleBidSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const amount = parseFloat(bidAmount);
      if (isNaN(amount) || amount < minRequiredBid) {
        throw new Error(`Minimum bid required is R${minRequiredBid.toLocaleString()}`);
      }
      
      const result = await placeBidMutation.mutateAsync({ amount, expectedVersion: lot.version });
      
      if (result.wasOutbidByAuto) {
        setMsgType('info');
        setMessage(result.message);
      } else {
        setMsgType('success');
        setMessage(result.message || 'Bid placed successfully!');
      }

      if (result.sniperTriggered) {
        alert('⏱️ Sniper Protection Triggered! This auction has been extended by 2 minutes.');
      }
    } catch (err) {
      setMsgType('error');
      setMessage(err.message);
    }
  };

  const handleAutoBidSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    try {
      const amount = parseFloat(autoBidAmount);
      const minRequiredAutoBid = currentPrice + minInc;
      if (isNaN(amount) || amount < minRequiredAutoBid) {
        throw new Error(`Minimum auto-bid limit is R${minRequiredAutoBid.toLocaleString()}`);
      }

      const result = await setupAutoBidMutation.mutateAsync({ maxAmount: amount });
      
      if (result.wasOutbidByAuto) {
        setMsgType('info');
        setMessage(result.message);
      } else {
        setMsgType('success');
        setMessage(result.message || 'Auto-bid setup successfully!');
      }

      if (result.sniperTriggered) {
        alert('⏱️ Sniper Protection Triggered! This auction has been extended by 2 minutes.');
      }
    } catch (err) {
      setMsgType('error');
      setMessage(err.message);
    }
  };

  // Fees calculator for input boxes
  const bidFees = calculateFees(bidAmount);
  const autoBidFees = calculateFees(autoBidAmount);

  return (
    <div className="container lot-detail" style={{ marginTop: '1.5rem' }}>
      {/* Back Button and Path */}
      <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.9rem' }}>
        <Link href="/" style={{ color: 'var(--text-secondary)' }}>Home</Link>
        <span style={{ color: 'var(--text-muted)' }}>/</span>
        <span style={{ color: 'var(--text-muted)' }}>{lot.category}</span>
        <span style={{ color: 'var(--text-muted)' }}>/</span>
        <span style={{ color: 'var(--accent-gold)' }}>Lot #{lot.id.replace('lot-', '')}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
        {/* Left Column: Details, description, and history */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Card Block */}
          <div className="glass-panel" style={{ overflow: 'hidden' }}>
            {/* Visual Container */}
            {(() => {
              let categoryGradient = 'linear-gradient(135deg, #2B2B2B, #B3B3B3)';
              let categoryIcon = '📦';

              if (lot.category === 'Tools & Machinery') {
                categoryGradient = 'linear-gradient(135deg, #1C1C1C, #B3B3B3)';
                categoryIcon = '⚙️';
              } else if (lot.category === 'Gadgets & Electronics') {
                categoryGradient = 'linear-gradient(135deg, #FFFFFF, #D4D4D4)';
                categoryIcon = '💻';
              } else if (lot.category === 'Furniture') {
                categoryGradient = 'linear-gradient(135deg, #D4D4D4, #2B2B2B)';
                categoryIcon = '🛋️';
              }

              return (
                <div 
                  style={{ 
                    height: '320px', 
                    background: categoryGradient, 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    fontSize: '6rem'
                  }}
                >
                  {categoryIcon}
                </div>
              );
            })()}

            {/* Content Area */}
            <div style={{ padding: '2rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <div>
                  <span className="badge badge-active" style={{ marginBottom: '0.5rem' }}>{lot.category}</span>
                  <h1 style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{lot.title}</h1>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Lot Reference: #{lot.id} | Listed by: {lot.sellerId === 'seller_1' ? 'Alice Vance (Seller)' : lot.sellerId}</span>
                </div>

                {currentUser && currentUser.role === 'buyer' && (
                  <button 
                    onClick={() => toggleWatchlist(lot.id)}
                    className={`btn btn-secondary ${isWatched ? 'btn-active-watched' : ''}`}
                    style={{ padding: '0.5rem 1rem' }}
                  >
                    {isWatched ? '★ Watching' : '☆ Watch Lot'}
                  </button>
                )}
              </div>

              <p style={{ fontSize: '1.05rem', color: 'var(--text-primary)', marginBottom: '1.5rem' }}>
                {lot.description}
              </p>

              {/* Commission warning notice */}
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)' }}>
                <h4 style={{ color: 'var(--text-primary)', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  ⚠️ Platform Commissions Notice
                </h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                  A **10% Buyer&apos;s Commission** plus **15% VAT on the commission** is added to the final bidding price. Total commission = 11.5% of the final bid. Collection or courier services can be arranged upon invoice settlement.
                </p>
              </div>
            </div>
          </div>

          {/* Bid History Stream */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h3 style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              📜 Bid History ({lot.bids.length})
            </h3>
            
            {!hasBids ? (
              <div style={{ padding: '2rem', textAlign: 'center', border: '1px dashed var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                <p style={{ color: 'var(--text-muted)' }}>No bids have been placed yet. Be the first to place a bid on this lot!</p>
              </div>
            ) : (
              <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th>Bidder</th>
                      <th>Amount</th>
                      <th>Time</th>
                      <th>Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Sort bids descending */}
                    {[...lot.bids].reverse().map((bid, index) => {
                      const isCurrentUserBid = currentUser && bid.userId === currentUser.id;
                      const isWinningBid = lot.highBidder === currentUser?.id && bid.amount === lot.currentBid;
                      const rowBgColor = isCurrentUserBid 
                        ? (isWinningBid ? 'rgba(16, 185, 129, 0.05)' : 'rgba(244, 63, 94, 0.04)')
                        : 'transparent';
                      return (
                        <tr key={index} style={{ backgroundColor: rowBgColor }}>
                          <td style={{ fontWeight: isCurrentUserBid ? '700' : 'normal' }}>
                            {bid.userName} {isCurrentUserBid && '(You)'}
                          </td>
                          <td style={{ fontWeight: '700', color: 'var(--text-primary)' }}>
                            R {bid.amount.toLocaleString()}
                          </td>
                          <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            {new Date(bid.timestamp).toLocaleTimeString()} ({new Date(bid.timestamp).toLocaleDateString()})
                          </td>
                          <td>
                            {bid.isAutoBid ? (
                              <span className="badge" style={{ background: 'var(--bg-secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)', fontSize: '0.65rem' }}>Auto</span>
                            ) : (
                              <span className="badge" style={{ background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-secondary)', border: '1px solid var(--border-color)', fontSize: '0.65rem' }}>Manual</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Timer, Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.0fr' }}>
          {/* Live bidding box */}
          <div 
            className={`glass-panel ${flashUpdate ? 'flash-update' : ''}`}
            style={{ 
              padding: '1.5rem',
              borderWidth: isHighBidder ? '2px' : '1px',
              borderColor: isHighBidder ? 'var(--accent-green)' : 'var(--border-color)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Listing Status:</span>
              <CountdownTimer endTime={lot.endTime} />
            </div>

            {/* Price Box */}
            <div style={{ background: 'rgba(255, 255, 255, 0.02)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '1.5rem', textAlign: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.25rem' }}>
                Current Highest Bid
              </span>
              <span style={{ fontSize: '2rem', fontWeight: '800', color: 'var(--accent-gold)' }}>
                R {(lot.currentBid || lot.startingBid).toLocaleString()}
              </span>
              
              {/* High Bidder details */}
              {lot.highBidder ? (
                <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', background: 'var(--accent-green)', borderRadius: '50%', display: 'inline-block' }}></span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    High Bidder: <strong>{isHighBidder ? 'You' : lot.bids[lot.bids.length-1]?.userName.split(' ')[0]}</strong>
                  </span>
                </div>
              ) : (
                <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  No bids placed. Starting bid is R {lot.startingBid.toLocaleString()}
                </span>
              )}
            </div>

            {/* Status alerts */}
            {message && (
              <div 
                style={{ 
                  padding: '0.75rem 1rem', 
                  borderRadius: 'var(--radius-md)', 
                  marginBottom: '1rem',
                  fontSize: '0.85rem',
                  fontWeight: '500',
                  background: msgType === 'success' ? 'rgba(16, 185, 129, 0.1)' : msgType === 'error' ? 'rgba(244, 63, 94, 0.1)' : 'var(--bg-tertiary)',
                  color: msgType === 'success' ? 'var(--accent-green)' : msgType === 'error' ? 'var(--accent-rose)' : 'var(--text-primary)',
                  border: `1px solid ${msgType === 'success' ? 'rgba(16, 185, 129, 0.2)' : msgType === 'error' ? 'rgba(244, 63, 94, 0.2)' : 'var(--border-color)'}`
                }}
              >
                {message}
              </div>
            )}

            {/* Interactive Forms */}
            {lot.status === 'active' ? (
              currentUser ? (
                (currentUser.role !== 'admin' && !currentUser.isAdmin && currentUser.accountStatus !== 'Banned' && !currentUser.hasLatePayments) ? (
                  <div>
                    {/* STANDARD BID FORM */}
                    <form onSubmit={handleBidSubmit} style={{ marginBottom: '1.5rem' }}>
                      <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                        <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>Place Standard Bid</span>
                          <span style={{ color: 'var(--text-muted)' }}>Min required: R {minRequiredBid.toLocaleString()}</span>
                        </label>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <span style={{ alignSelf: 'center', fontSize: '1.1rem', fontWeight: 'bold' }}>R</span>
                          <input 
                            type="number" 
                            step="50"
                            min={minRequiredBid}
                            value={bidAmount}
                            onChange={(e) => setBidAmount(e.target.value)}
                            className="form-input"
                            style={{ flex: 1 }}
                          />
                        </div>
                      </div>

                      {/* Bid Calculator details */}
                      <div style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '0.5rem 0.75rem', marginBottom: '0.75rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                          <span>Your Bid:</span>
                          <span>R {(parseFloat(bidAmount) || 0).toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem', color: 'var(--text-muted)' }}>
                          <span>Commission (10%):</span>
                          <span>R {parseFloat(bidFees.commission).toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>
                          <span>VAT (15% on commission):</span>
                          <span>R {parseFloat(bidFees.vat).toLocaleString()}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '0.4rem', fontWeight: '700' }}>
                          <span>Total Payable:</span>
                          <span style={{ color: 'var(--accent-gold)' }}>R {parseFloat(bidFees.total).toLocaleString()}</span>
                        </div>
                      </div>

                      <TwoStageInlineBidButton
                        onConfirm={async () => {
                          const mockEvt = { preventDefault: () => {} };
                          await handleBidSubmit(mockEvt);
                        }}
                        initialText={isHighBidder ? 'You Are Highest Bidder' : 'Submit Direct Bid'}
                        confirmText="Confirm Bid"
                        submittingText="Submitting Direct Bid..."
                        disabled={isHighBidder}
                      />
                    </form>

                    {/* PROXY AUTO BID FORM */}
                    <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
                      <form onSubmit={handleAutoBidSubmit}>
                        <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                          <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--accent-purple)' }}>⚙️ Setup Proxy Auto-Bid</span>
                            <span style={{ color: 'var(--text-muted)' }}>Min limit: R {(currentPrice + minInc).toLocaleString()}</span>
                          </label>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <span style={{ alignSelf: 'center', fontSize: '1.1rem', fontWeight: 'bold' }}>R</span>
                            <input 
                              type="number" 
                              step="100"
                              min={currentPrice + minInc}
                              value={autoBidAmount}
                              onChange={(e) => setAutoBidAmount(e.target.value)}
                              className="form-input"
                              style={{ flex: 1 }}
                            />
                          </div>
                          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.25rem' }}>
                            The system will bid automatically on your behalf up to this maximum limit.
                          </span>
                        </div>

                        {/* Auto Bid Calculator details */}
                        <div style={{ fontSize: '0.8rem', background: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '0.5rem 0.75rem', marginBottom: '0.75rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                            <span>Max Bid Limit:</span>
                            <span>R {(parseFloat(autoBidAmount) || 0).toLocaleString()}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem', color: 'var(--text-muted)' }}>
                            <span>Max Commission:</span>
                            <span>R {parseFloat(autoBidFees.commission).toLocaleString()}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: 'var(--text-muted)' }}>
                            <span>Max VAT:</span>
                            <span>R {parseFloat(autoBidFees.vat).toLocaleString()}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '0.4rem', fontWeight: '700' }}>
                            <span>Max Total Payable:</span>
                            <span style={{ color: 'var(--accent-purple)' }}>R {parseFloat(autoBidFees.total).toLocaleString()}</span>
                          </div>
                        </div>

                        <TwoStageInlineBidButton
                          onConfirm={async () => {
                            const mockEvt = { preventDefault: () => {} };
                            await handleAutoBidSubmit(mockEvt);
                          }}
                          initialText="Enable Auto-Bidding"
                          confirmText="Confirm Auto-Bid"
                          submittingText="Setting up Auto-Bid..."
                          variant="purple"
                        />
                      </form>
                    </div>
                  </div>
                 ) : (currentUser.role === 'admin' || currentUser.isAdmin) ? (
                  <div style={{ textAlign: 'center', padding: '1.25rem', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '0.95rem', color: 'var(--text-primary)', margin: 0, fontWeight: 'bold' }}>
                      🛡️ Bidding Restricted (Admin Account)
                    </p>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '0.4rem 0 0 0' }}>
                      Platform Administrators are prohibited from bidding to prevent conflicts of interest and maintain market integrity. Please use a separate personal trader account to participate as a buyer.
                    </p>
                  </div>
                ) : currentUser.accountStatus === 'PendingAdminReinstatement' ? (
                  <div style={{ textAlign: 'center', padding: '1.25rem', background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '0.95rem', color: 'var(--accent-gold)', margin: 0, fontWeight: 'bold' }}>
                      ⏳ Debt Settled — Pending Admin Reinstatement
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.4rem 0 0 0' }}>
                      Thank you for settling your outstanding invoice. Your account is currently under manual admin review for reinstatement. Bidding will be re-enabled once approved.
                    </p>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '1.25rem', background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.3)', borderRadius: 'var(--radius-md)' }}>
                    <p style={{ fontSize: '0.95rem', color: 'var(--accent-rose)', margin: 0, fontWeight: 'bold' }}>
                      🚫 Account Permanently Banned
                    </p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0.4rem 0 0 0' }}>
                      Bidding and auto-bidding are disabled due to overdue unpaid buyer invoices. Please settle your invoice in the Control Dashboard.
                    </p>
                  </div>
                )
              ) : (
                <div style={{ textAlign: 'center', padding: '1rem 0' }}>
                  <p>Please select an active account in the top header selector to bid.</p>
                </div>
              )
            ) : (
              <div style={{ textAlign: 'center', padding: '1.5rem', background: 'rgba(255,255,255,0.02)', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-color)' }}>
                <h4 style={{ color: 'var(--text-muted)', marginBottom: '0.5rem' }}>🏁 Auction Concluded</h4>
                {lot.highBidder ? (
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', margin: 0 }}>
                    Lot was won by <strong>{isHighBidder ? 'You' : lot.bids[lot.bids.length-1]?.userName}</strong> for <strong>R {lot.currentBid.toLocaleString()}</strong>. Invoice has been generated.
                  </p>
                ) : (
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: 0 }}>
                    Auction ended without any bids. Listing passed.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
