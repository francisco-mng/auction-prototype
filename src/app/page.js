'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuctions } from '@/context/AuctionContext';
import CountdownTimer from '@/components/CountdownTimer';

// Categories available in seed data
const CATEGORIES = ['All', 'Tools & Machinery', 'Gadgets & Electronics', 'Furniture'];

// Helper to render high-end custom category illustrations
function CategoryIllustration({ category }) {
  let gradient = 'linear-gradient(135deg, #4b5563, #1f2937)';
  let icon = '📦';

  if (category === 'Tools & Machinery') {
    gradient = 'linear-gradient(135deg, #b45309, #78350f)';
    icon = '⚙️';
  } else if (category === 'Gadgets & Electronics') {
    gradient = 'linear-gradient(135deg, #6d28d9, #4c1d95)';
    icon = '💻';
  } else if (category === 'Furniture') {
    gradient = 'linear-gradient(135deg, #047857, #064e3b)';
    icon = '🛋️';
  }

  return (
    <div 
      style={{ 
        width: '100%', 
        height: '180px', 
        background: gradient, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        fontSize: '4rem',
        borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <span style={{ position: 'relative', zIndex: 2 }}>{icon}</span>
      {/* Abstract premium glows */}
      <div 
        style={{
          position: 'absolute',
          top: '-20%',
          right: '-20%',
          width: '60%',
          height: '60%',
          background: 'rgba(255, 255, 255, 0.05)',
          borderRadius: '50%',
          filter: 'blur(30px)'
        }}
      />
    </div>
  );
}

export default function Home() {
  const { listings, currentUser, watchlist, toggleWatchlist, loading, error } = useAuctions();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Filter listings
  const filteredListings = listings.filter((lot) => {
    const matchesSearch = 
      lot.title.toLowerCase().includes(search.toLowerCase()) || 
      lot.description.toLowerCase().includes(search.toLowerCase());
    
    const matchesCategory = 
      selectedCategory === 'All' || 
      lot.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const activeAuctions = filteredListings.filter(l => l.status === 'active');
  const closedAuctions = filteredListings.filter(l => l.status === 'closed');

  if (loading) {
    return (
      <div className="container flex-center" style={{ minHeight: '50vh', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ 
          width: '50px', 
          height: '50px', 
          border: '5px solid var(--bg-tertiary)', 
          borderTopColor: 'var(--accent-gold)', 
          borderRadius: '50%',
          animation: 'spin 1s linear infinite'
        }} />
        <p>Synchronizing with active auctions...</p>
        <style dangerouslySetInnerHTML={{ __html: `
          @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
        `}} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container" style={{ margin: '4rem auto', textAlign: 'center' }}>
        <div className="glass-panel" style={{ padding: '2rem', borderColor: 'var(--accent-rose)', maxWidth: '500px', margin: '0 auto' }}>
          <h3 style={{ color: 'var(--accent-rose)', marginBottom: '1rem' }}>⚠️ Synchronisation Failed</h3>
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      {/* Hero Intro */}
      <section className="hero">
        <div className="container">
          <h1 className="hero-title">Weekly Liquidation Auctions</h1>
          <p className="hero-subtitle">
            Bid on industrial machinery, state-of-the-art tools, and premium gadgets. All sales subject to a 10% buyer commission. Fast courier shipping across South Africa.
          </p>
        </div>
      </section>

      {/* Main Filter & Listing Section */}
      <section className="container">
        {/* Filter Toolbar */}
        <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', gap: '1rem', width: '100%', flexWrap: 'wrap' }}>
            {/* Search */}
            <div style={{ flex: '1', minWidth: '280px', position: 'relative' }}>
              <input 
                type="text" 
                placeholder="🔍 Search active items..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="form-input"
              />
            </div>
            
            {/* Category Pills */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ borderRadius: 'var(--radius-full)' }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Active Auctions */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            🔥 Live Lots <span className="badge badge-live" style={{ fontSize: '0.8rem' }}>{activeAuctions.length} Active</span>
          </h2>

          {activeAuctions.length === 0 ? (
            <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
              <p>No active auctions match your search criteria. Check back soon or list an item!</p>
            </div>
          ) : (
            <div className="grid-3">
              {activeAuctions.map((lot) => {
                const isHighBidder = currentUser && lot.highBidder === currentUser.id;
                const hasBidded = currentUser && lot.bids.some(b => b.userId === currentUser.id);
                const isWatched = watchlist.includes(lot.id);

                return (
                  <div key={lot.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                    {/* Image Area */}
                    <div style={{ position: 'relative' }}>
                      <CategoryIllustration category={lot.category} />
                      
                      {/* Watchlist Star Toggle */}
                      {currentUser && currentUser.role === 'buyer' && (
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            toggleWatchlist(lot.id);
                          }}
                          style={{
                            position: 'absolute',
                            top: '12px',
                            right: '12px',
                            background: 'rgba(9, 9, 11, 0.75)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '50%',
                            width: '40px',
                            height: '40px',
                            cursor: 'pointer',
                            fontSize: '1.2rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 3,
                            transition: 'all var(--transition-fast)'
                          }}
                          title={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
                        >
                          {isWatched ? '⭐' : '☆'}
                        </button>
                      )}

                      {/* Lot number Badge */}
                      <span 
                        style={{ 
                          position: 'absolute', 
                          bottom: '12px', 
                          left: '12px', 
                          background: 'var(--bg-primary)',
                          padding: '0.25rem 0.5rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.8rem',
                          fontWeight: '600',
                          border: '1px solid var(--border-color)'
                        }}
                      >
                        LOT #{lot.id.replace('lot-', '')}
                      </span>
                    </div>

                    {/* Card details */}
                    <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', flex: '1' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--accent-gold)', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.25rem', display: 'block' }}>
                        {lot.category}
                      </span>
                      <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem', minHeight: '2.5rem' }}>
                        {lot.title}
                      </h3>
                      <p style={{ fontSize: '0.9rem', marginBottom: '1.25rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', height: '2.8rem' }}>
                        {lot.description}
                      </p>

                      {/* Timer and Prices */}
                      <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', marginBottom: '1.25rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Ending In:</span>
                          <CountdownTimer endTime={lot.endTime} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Current Bid:</span>
                          <span style={{ fontSize: '1.3rem', color: 'var(--text-primary)', fontWeight: '800' }}>
                            R {(lot.currentBid || lot.startingBid).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Statuses and Actions */}
                      <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {/* Winner/Outbid status tags */}
                        {currentUser && hasBidded && (
                          <div style={{ flex: '1' }}>
                            {isHighBidder ? (
                              <span className="badge badge-won" style={{ display: 'flex', justifyContent: 'center', padding: '0.5rem', width: '100%' }}>
                                🏆 Winning
                              </span>
                            ) : (
                              <span className="badge" style={{ display: 'flex', justifyContent: 'center', padding: '0.5rem', width: '100%', background: 'rgba(244, 63, 94, 0.1)', color: 'var(--accent-rose)', border: '1px solid rgba(244, 63, 94, 0.2)' }}>
                                ❌ Outbid
                              </span>
                            )}
                          </div>
                        )}
                        <Link href={`/auction/${lot.id}`} className="btn btn-primary" style={{ flex: '2', padding: '0.6rem 1rem' }}>
                          {currentUser ? 'Place Bid' : 'View Details'}
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Closed Auctions */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            🏁 Closed Lots <span className="badge badge-closed" style={{ fontSize: '0.8rem' }}>{closedAuctions.length} Concluded</span>
          </h2>

          {closedAuctions.length === 0 ? (
            <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center' }}>
              <p>No recently closed auctions matching your criteria.</p>
            </div>
          ) : (
            <div className="grid-3" style={{ opacity: 0.6 }}>
              {closedAuctions.map((lot) => {
                const hasBids = lot.bids.length > 0;
                
                return (
                  <div key={lot.id} className="glass-panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', pointerEvents: 'none' }}>
                    <CategoryIllustration category={lot.category} />
                    <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', flex: '1' }}>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.25rem', display: 'block' }}>
                        {lot.category}
                      </span>
                      <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>
                        {lot.title}
                      </h3>
                      <div style={{ background: 'rgba(255, 255, 255, 0.03)', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)', margin: '1rem 0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Status:</span>
                          <span className="badge badge-closed">Ended</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Final Price:</span>
                          <span style={{ fontSize: '1.2rem', color: 'var(--text-primary)', fontWeight: '700' }}>
                            {hasBids ? `R ${lot.currentBid.toLocaleString()}` : 'No Bids (Unsold)'}
                          </span>
                        </div>
                      </div>
                      <Link href={`/auction/${lot.id}`} className="btn btn-secondary btn-sm" style={{ pointerEvents: 'auto', marginTop: 'auto' }}>
                        View Bid History
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
