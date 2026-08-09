'use client';

import React, { createContext, useContext, useEffect, useCallback } from 'react';
import { HubConnectionBuilder } from '@microsoft/signalr';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export const AuctionContext = createContext(null);
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export function AuctionProvider({ children }) {
  const queryClient = useQueryClient();

  // Query to fetch all auctions, users, watchlists
  const { 
    data: auctionsData, 
    isLoading: auctionsLoading, 
    error: auctionsError,
    refetch: refetchAuctions
  } = useQuery({
    queryKey: ['auctions'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/api/auctions`);
      if (!res.ok) throw new Error('Failed to fetch auctions');
      return res.json();
    }
  });

  // Query to fetch invoices
  const { 
    data: invoicesData,
    isLoading: invoicesLoading,
    refetch: refetchInvoices
  } = useQuery({
    queryKey: ['invoices'],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/api/invoices`);
      if (!res.ok) throw new Error('Failed to fetch invoices');
      return res.json();
    }
  });

  // Extract variables to match legacy state shapes
  const listings = auctionsData?.listings || [];
  const allUsers = auctionsData?.users || [];
  const currentUser = auctionsData?.users?.find(u => u.id === auctionsData?.currentUser) || null;
  const watchlist = auctionsData?.watchlists?.[auctionsData?.currentUser] || [];
  const invoices = invoicesData?.invoices || [];
  const activeConfig = auctionsData?.activeConfig || null;
  const loading = auctionsLoading || invoicesLoading;
  const error = auctionsError ? auctionsError.message : null;

  // SignalR WebSocket Sync
  useEffect(() => {
    const connection = new HubConnectionBuilder()
      .withUrl(`${API_BASE}/hubs/auctions`)
      .withAutomaticReconnect()
      .build();

    // Listen for live bids
    connection.on('ReceiveBid', (data) => {
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['auctions', data.auctionId] });

      queryClient.setQueryData(['auctions'], (old) => {
        if (!old) return old;
        return {
          ...old,
          listings: old.listings.map(lot => {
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
        };
      });

      if (data.sniperTriggered) {
        console.warn(`Sniper protection triggered for lot ${data.auctionId}. End time extended!`);
      }
    });

    // Listen for auction close events (generates invoice & payout)
    connection.on('AuctionClosed', (data) => {
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['auctions', data.auctionId] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
  
      queryClient.setQueryData(['auctions'], (old) => {
        if (!old) return old;
        return {
          ...old,
          listings: old.listings.map(lot => {
            if (lot.id === data.auctionId) {
              return {
                ...lot,
                status: data.status
              };
            }
            return lot;
          })
        };
      });
  
      if (data.invoice || data.sellerPayout) {
        queryClient.setQueryData(['invoices'], (old) => {
          const oldInvoices = old?.invoices || [];
          let updated = [...oldInvoices];
          if (data.invoice && !updated.some(inv => inv.id === data.invoice.id)) {
            updated.push(data.invoice);
          }
          if (data.sellerPayout && !updated.some(inv => inv.id === data.sellerPayout.id)) {
            updated.push(data.sellerPayout);
          }
          return {
            ...old,
            invoices: updated
          };
        });
      }
    });

    // Listen for live invoice paid updates
    connection.on('InvoicePaid', (data) => {
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    });

    // Listen for live user banned updates
    connection.on('UserBanned', (data) => {
      console.warn(`User moderation alert: Account ${data?.userId} was banned (${data?.reason}).`);
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    });

    connection.start()
      .then(() => console.log('Successfully connected to ASP.NET Core SignalR hub.'))
      .catch(err => console.error('SignalR connection failed: ', err));

    return () => {
      connection.stop();
    };
  }, [queryClient]);

  // Submit manual bid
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
      
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Submit auto-bid
  const placeAutoBid = async (auctionId, maxAmount) => {
    try {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: maxAmount, isAutoBid: true }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to setup auto-bid');
      
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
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
      
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      return data.watched;
    } catch (err) {
      throw err;
    }
  };

  // Switch User Profile
  const switchUser = async (userId) => {
    try {
      const res = await fetch(`${API_BASE}/api/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to switch user');
      
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      console.error('Failed to switch user:', err.message);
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
      
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      return data;
    } catch (err) {
      throw err;
    }
  };

  // Reset database
  const resetDb = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/reset`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to reset database');
      
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
      queryClient.invalidateQueries({ queryKey: ['invoices'] });
    } catch (err) {
      console.error('Database reset failed:', err.message);
    }
  };

  const refreshData = useCallback(async () => {
    await refetchAuctions();
    await refetchInvoices();
  }, [refetchAuctions, refetchInvoices]);

  return (
    <AuctionContext.Provider value={{
      listings,
      currentUser,
      allUsers,
      watchlist,
      invoices,
      activeConfig,
      loading,
      error,
      placeBid,
      placeAutoBid,
      toggleWatchlist,
      switchUser,
      payInvoice,
      resetDb,
      refreshData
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
