'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

async function fetchAuctions() {
  const res = await fetch(`${API_BASE}/api/auctions`);
  if (!res.ok) throw new Error('Failed to fetch auctions');
  return res.json();
}

async function fetchAuctionDetails(id) {
  const res = await fetch(`${API_BASE}/api/auctions/${id}`);
  if (!res.ok) throw new Error('Failed to fetch auction details');
  return res.json();
}

async function fetchInvoices() {
  const res = await fetch(`${API_BASE}/api/invoices`);
  if (!res.ok) throw new Error('Failed to fetch invoices');
  return res.json();
}

export function useAuctionsQuery() {
  return useQuery({
    queryKey: ['auctions'],
    queryFn: fetchAuctions,
  });
}

export function useAuctionDetailsQuery(id) {
  return useQuery({
    queryKey: ['auctions', id],
    queryFn: () => fetchAuctionDetails(id),
    enabled: !!id,
  });
}

export function useInvoicesQuery() {
  return useQuery({
    queryKey: ['invoices'],
    queryFn: fetchInvoices,
  });
}

export function usePlaceBidMutation(auctionId, currentUserId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ amount, expectedVersion }) => {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, expectedVersion }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to place bid');
      return data;
    },
    onMutate: async ({ amount }) => {
      await queryClient.cancelQueries({ queryKey: ['auctions', auctionId] });
      const previousAuction = queryClient.getQueryData(['auctions', auctionId]);

      if (previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], (old) => {
          if (!old) return old;
          return {
            ...old,
            currentBid: amount,
            highBidder: currentUserId,
            highBidderId: currentUserId,
            version: (old.version || 0) + 1,
            bids: [
              {
                id: `temp-${Date.now()}`,
                amount,
                userId: currentUserId,
                timestamp: new Date().toISOString(),
                isAutoBid: false,
                isOptimistic: true
              },
              ...(old.bids || [])
            ]
          };
        });
      }

      return { previousAuction };
    },
    onError: (err, variables, context) => {
      if (context?.previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], context.previousAuction);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    }
  });
}

export function useSetupAutoBidMutation(auctionId, currentUserId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ maxAmount }) => {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: maxAmount, isAutoBid: true }),
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to setup auto-bid');
      return data;
    },
    onMutate: async ({ maxAmount }) => {
      await queryClient.cancelQueries({ queryKey: ['auctions', auctionId] });
      const previousAuction = queryClient.getQueryData(['auctions', auctionId]);

      if (previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], (old) => {
          if (!old) return old;
          return {
            ...old,
            autoBids: [
              {
                id: `temp-ab-${Date.now()}`,
                userId: currentUserId,
                maxAmount
              },
              ...(old.autoBids || [])
            ]
          };
        });
      }

      return { previousAuction };
    },
    onError: (err, variables, context) => {
      if (context?.previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], context.previousAuction);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    }
  });
}

export function useToggleWatchlistMutation(auctionId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API_BASE}/api/auctions/${auctionId}/watch`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || 'Failed to update watchlist');
      return data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    }
  });
}
