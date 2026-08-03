'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useAuctions } from '@/context/AuctionContext';
import CountdownTimer from '@/components/CountdownTimer';

// Helper to render high-end custom category illustrations
function CategoryIllustration({ category }) {
  let gradient = 'linear-gradient(135deg, #2B2B2B, #B3B3B3)';
  let icon = '📦';

  if (category === 'Tools & Machinery') {
    gradient = 'linear-gradient(135deg, #1C1C1C, #B3B3B3)';
    icon = '⚙️';
  } else if (category === 'Gadgets & Electronics') {
    gradient = 'linear-gradient(135deg, #FFFFFF, #D4D4D4)';
    icon = '💻';
  } else if (category === 'Furniture') {
    gradient = 'linear-gradient(135deg, #D4D4D4, #2B2B2B)';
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
  
  // Pagination & Page Size States
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(6);
  const gridTopRef = useRef(null);

  // Extract dynamic categories from actual database listings
  const categories = ['All', ...Array.from(new Set(listings.map(lot => lot.category || 'General')))];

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

  // Handlers resetting page to 1
  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setCurrentPage(1);
  };

  const handleCategoryChange = (cat) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  };

  const handleItemsPerPageChange = (e) => {
    setItemsPerPage(e.target.value);
    setCurrentPage(1);
  };

  // Calculate paginated slices
  const effectivePerPage = itemsPerPage === 'All' ? Math.max(activeAuctions.length, 1) : Number(itemsPerPage);
  const totalPages = Math.ceil(activeAuctions.length / effectivePerPage) || 1;
  const startIndex = (currentPage - 1) * effectivePerPage;
  const paginatedActiveAuctions = activeAuctions.slice(startIndex, startIndex + effectivePerPage);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      if (gridTopRef.current) {
        gridTopRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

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
      <section className="container" ref={gridTopRef}>
        {/* Filter & Page Size Toolbar */}
        <div className="glass-panel" style={{ padding: '1.25rem', marginBottom: '2.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div style={{ display: 'flex', gap: '1rem', width: '100%', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Search */}
            <div style={{ flex: '1', minWidth: '280px' }}>
              <input 
                type="text" 
                placeholder="🔍 Search active items..." 
                value={search}
                onChange={handleSearchChange}
                className="form-input"
              />
            </div>
            
            {/* Items Per Page Selector */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Show per page:</span>
              <select
                value={itemsPerPage}
                onChange={handleItemsPerPageChange}
                className="form-input"
                style={{ width: 'auto', padding: '0.4rem 0.8rem', fontSize: '0.85rem', cursor: 'pointer' }}
              >
                <option value={3}>3</option>
                <option value={6}>6</option>
                <option value={9}>9</option>
                <option value={12}>12</option>
                <option value="All">All</option>
              </select>
            </div>
          </div>

          {/* Category Pills */}
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginRight: '0.5rem' }}>Category:</span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryChange(cat)}
                className={`btn btn-sm ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                style={{ borderRadius: 'var(--radius-full)' }}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Active Auctions */}
        <div style={{ marginBottom: '4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: 0 }}>
              <span className="emoji-icon">🔥</span> Live Lots <span className="badge badge-live" style={{ fontSize: '0.8rem' }}>{activeAuctions.length} Active</span>
            </h2>
            
            {activeAuctions.length > 0 && itemsPerPage !== 'All' && (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                Showing {startIndex + 1}–{Math.min(startIndex + effectivePerPage, activeAuctions.length)} of {activeAuctions.length}
              </span>
            )}
          </div>

          {activeAuctions.length === 0 ? (
            <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
              <p>No active auctions match your search criteria. Check back soon or list an item!</p>
            </div>
          ) : (
            <>
              <div className="grid-3">
                {paginatedActiveAuctions.map((lot) => {
                  const isHighBidder = currentUser && lot.highBidder === currentUser.id;
                  const hasBidded = currentUser && lot.bids.some(b => b.userId === currentUser.id);
                  const isWatched = watchlist.includes(lot.id);

                  return (
                    <div key={lot.id} className="glass-panel lot-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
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
                            className={`watchlist-btn ${isWatched ? 'active' : ''}`}
                            title={isWatched ? 'Remove from watchlist' : 'Add to watchlist'}
                          >
                            {isWatched ? '★' : '☆'}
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
                            <span className="price-cell" style={{ fontSize: '1.3rem', color: 'var(--text-primary)' }}>
                              R {(lot.currentBid || lot.startingBid).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {/* Statuses and Actions */}
                        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          {currentUser && hasBidded && (
                            <div style={{ flex: '1' }}>
                              {isHighBidder ? (
                                <span className="badge badge-won" style={{ display: 'flex', justifyContent: 'center', padding: '0.5rem', width: '100%' }}>
                                  <span className="emoji-icon">🏆</span> Winning
                                </span>
                              ) : (
                                <span className="badge" style={{ display: 'flex', justifyContent: 'center', padding: '0.5rem', width: '100%', background: 'rgba(244, 63, 94, 0.1)', color: 'var(--accent-rose)', border: '1px solid rgba(244, 63, 94, 0.2)' }}>
                                  <span className="emoji-icon">❌</span> Outbid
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

              {/* Pagination Controls Bar */}
              {itemsPerPage !== 'All' && totalPages > 1 && (
                <div 
                  className="glass-panel" 
                  style={{ 
                    marginTop: '2.5rem', 
                    padding: '1rem 1.5rem', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1rem'
                  }}
                >
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className="btn btn-secondary btn-sm"
                    style={{ opacity: currentPage === 1 ? 0.5 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer' }}
                  >
                    ← Previous
                  </button>

                  <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`btn btn-sm ${currentPage === pageNum ? 'btn-primary' : 'btn-secondary'}`}
                        style={{ minWidth: '36px', height: '36px', padding: 0 }}
                      >
                        {pageNum}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className="btn btn-secondary btn-sm"
                    style={{ opacity: currentPage === totalPages ? 0.5 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer' }}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Closed Auctions */}
        <div style={{ marginBottom: '4rem' }}>
          <h2 style={{ marginBottom: '1.5rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="emoji-icon">🏁</span> Closed Lots <span className="badge badge-closed" style={{ fontSize: '0.8rem' }}>{closedAuctions.length} Concluded</span>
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
                  <div key={lot.id} className="glass-panel lot-card" style={{ display: 'flex', flexDirection: 'column', height: '100%', pointerEvents: 'none' }}>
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
