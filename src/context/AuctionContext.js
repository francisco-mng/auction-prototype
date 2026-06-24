'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuctionContext = createContext(null);

export function AuctionProvider({ children }) {
  const [listings, setListings] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [allUsers, setAllUsers] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Fetch all auction data
  const fetchData = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      // Fetch auctions
      const res = await fetch('/api/auctions');
      if (!res.ok) throw new Error('Failed to fetch auctions');
      const data = await res.json();
      
      setListings(data.listings || []);
      setAllUsers(data.users || []);
      
      const user = data.users?.find(u => u.id === data.currentUser);
      setCurrentUser(user || null);
      
      setWatchlist(data.watchlists?.[data.currentUser] || []);

      // Fetch invoices
      const invRes = await fetch('/api/invoices');
      if (invRes.ok) {
        const invData = await invRes.json();
        setInvoices(invData.invoices || []);
      }
      
      setError(null);
    } catch (err) {
      console.error('Auction data fetch error:', err);
      setError(err.message);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  // Poll database for updates every 1.5 seconds (simulates live WebSocket)
  useEffect(() => {
    fetchData(true);

    const interval = setInterval(() => {
      fetchData(false);
    }, 1500);

    return () => clearInterval(interval);
  }, [fetchData]);

  // Submit a manual bid
  const placeBid = async (auctionId, amount) => {
    try {
      const res = await fetch(`/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to place bid');
      
      // Update immediately
      await fetchData(false);
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Submit an auto-bid
  const placeAutoBid = async (auctionId, maxAmount) => {
    try {
      const res = await fetch(`/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: maxAmount, isAutoBid: true }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to setup auto-bid');
      
      // Update immediately
      await fetchData(false);
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Toggle watchlist
  const toggleWatchlist = async (auctionId) => {
    try {
      const res = await fetch(`/api/auctions/${auctionId}/watch`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to update watchlist');
      
      setWatchlist(data.watchlist || []);
      return data.watched;
    } catch (err) {
      throw err;
    }
  };

  // Switch User Profile
  const switchUser = async (userId) => {
    setLoading(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to switch user');
      
      await fetchData(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Settle Invoice
  const payInvoice = async (invoiceId) => {
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to pay invoice');
      
      await fetchData(false);
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Reset database back to seed data
  const resetDb = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to reset database');
      
      await fetchData(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuctionContext.Provider value={{
      listings,
      currentUser,
      allUsers,
      watchlist,
      invoices,
      loading,
      error,
      placeBid,
      placeAutoBid,
      toggleWatchlist,
      switchUser,
      payInvoice,
      resetDb,
      refreshData: fetchData
    }}>
      {children}
    </AuctionContext.Provider>
  );
}

export function useAuctions() {
  const context = useContext(AuctionContext);
  if (!context) {
    throw new Error('useAuctions must be used within an AuctionProvider');
  }
  return context;
}
