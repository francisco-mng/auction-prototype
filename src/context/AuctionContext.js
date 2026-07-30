'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { HubConnectionBuilder } from '@microsoft/signalr';

const AuctionContext = createContext(null);
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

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
      const res = await fetch(`${API_BASE}/api/auctions`);
      if (!res.ok) throw new Error('Failed to fetch auctions');
      const data = await res.json();
      
      setListings(data.listings || []);
      setAllUsers(data.users || []);
      
      const user = data.users?.find(u => u.id === data.currentUser);
      setCurrentUser(user || null);
      
      setWatchlist(data.watchlists?.[data.currentUser] || []);

      // Fetch invoices
      const invRes = await fetch(`${API_BASE}/api/invoices`);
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

  // Establish SignalR WebSocket connection & setup data sync
  useEffect(() => {
    fetchData(true);

    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/auctions`)
      .withAutomaticReconnect()
      .build();

    // Listen for live bids
    connection.on('ReceiveBid', (data) => {
      // data: { auctionId, highBidder, currentBid, bids, endTime, sniperTriggered, version }
      setListings(prevListings =>
        prevListings.map(lot => {
          if (lot.id === data.auctionId) {
            return {
              ...lot,
              highBidder: data.highBidder,
              currentBid: data.currentBid,
              bids: data.bids,
              endTime: data.endTime,
              version: data.version
            };
          }
          return lot;
        })
      );

      // If sniper is triggered, we can push a small toast/alert or log
      if (data.sniperTriggered) {
        console.warn(`Sniper protection triggered for lot ${data.auctionId}. End time extended!`);
      }
    });

    // Listen for auction close events (generates invoice client-side)
    connection.on('AuctionClosed', (data) => {
      // data: { auctionId, status, invoice }
      setListings(prevListings =>
        prevListings.map(lot => {
          if (lot.id === data.auctionId) {
            return {
              ...lot,
              status: data.status
            };
          }
          return lot;
        })
      );

      if (data.invoice) {
        setInvoices(prevInvoices => {
          if (prevInvoices.some(inv => inv.id === data.invoice.id)) return prevInvoices;
          return [...prevInvoices, data.invoice];
        });
      }
    });

    connection.start()
      .then(() => console.log('Successfully connected to ASP.NET Core SignalR hub.'))
      .catch(err => console.error('SignalR connection failed: ', err));

    // Slow fallback sweep poll every 15 seconds to sync users, watchlists, paid invoices, etc.
    const fallbackPoll = setInterval(() => {
      fetchData(false);
    }, 15000);

    return () => {
      clearInterval(fallbackPoll);
      connection.stop();
    };
  }, [fetchData]);

  // Submit a manual bid
  const placeBid = async (auctionId, amount) => {
    try {
      const lot = listings.find(l => l.id === auctionId);
      const expectedVersion = lot ? lot.version : null;

      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, expectedVersion }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to place bid');
      
      // Update local state immediately
      await fetchData(false);
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Submit an auto-bid
  const placeAutoBid = async (auctionId, maxAmount) => {
    try {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: maxAmount, isAutoBid: true }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to setup auto-bid');
      
      // Update local state immediately
      await fetchData(false);
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Toggle watchlist
  const toggleWatchlist = async (auctionId) => {
    try {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/watch`, {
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
      const res = await fetch(`${API_BASE}/api/users`, {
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
      const res = await fetch(`${API_BASE}/api/invoices`, {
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
      const res = await fetch(`${API_BASE}/api/reset`, { method: 'POST' });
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
