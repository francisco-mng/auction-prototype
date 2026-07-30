# TanStack Query & Optimistic Updates Architecture Design

This document details the architectural design, caching strategies, mutation lifecycles, and SignalR integration for managing client state using **TanStack Query (@tanstack/react-query v5)** in the Auction System.

---

## 1. Overview & Objectives

In a real-time auction system, responsive user experience and state integrity are paramount:
- **Instant UI Response:** When a user clicks **"Submit Bid"** or **"Set Auto-Bid"**, the UI must update immediately without waiting for server network latency.
- **State Integrity & Conflict Handling:** If two users bid simultaneously and the ASP.NET Core Minimal API rejects a bid due to **Optimistic Concurrency Control (OCC)** (`409 Conflict`), the client cache must roll back smoothly to the previous valid state.
- **Real-Time Sync via SignalR:** When another user outbids the current user, SignalR WebSockets deliver a live push notification, which triggers automated TanStack Query cache invalidation (`invalidateQueries`).

```mermaid
sequenceDiagram
    autonumber
    actor Buyer as Buyer (React UI)
    participant TQ as TanStack Query Cache
    participant API as ASP.NET Core Minimal API
    participant Hub as SignalR WebSocket Hub
    actor Others as Other Active Clients

    Buyer->>TQ: Submit Bid (useMutation)
    Note over TQ: onMutate Lifecycle:<br/>1. Cancel ongoing refetches<br/>2. Snapshot previous cache<br/>3. Optimistically update UI
    TQ-->>Buyer: Render Optimistic Bid State

    TQ->>API: POST /api/auctions/{id}/bid

    alt Option A: Success (200 OK)
        API-->>TQ: BidResult (Success, NewCurrentBid, HighBidder)
        API->>Hub: Broadcast "ReceiveBid" SignalR Event
        Hub-->>Others: Push WebSocket Update
        Note over TQ: onSettled:<br/>Invalidate & Sync Cache
    else Option B: Concurrency Conflict (409 Conflict / Error)
        API-->>TQ: HTTP 409 Conflict / Error Response
        Note over TQ: onError Lifecycle:<br/>Rollback Cache to Snapshot
        TQ-->>Buyer: Restore Previous State & Toast Alert
        Note over TQ: onSettled:<br/>Invalidate & Fetch Latest Server State
    end
```

---

## 2. Query Keys & Cache Organization

All queries managed by TanStack Query are structured hierarchically:

| Query Key | Data Type | Purpose | Cache Policy |
| :--- | :--- | :--- | :--- |
| `['auctions']` | `Listing[]` | List of all active and closed listings | `staleTime: 5000ms`, `gcTime: 10m` |
| `['auctions', lotId]` | `Listing` | Single auction details, bid history, auto-bids | `staleTime: 0ms` (Always fresh) |
| `['invoices']` | `Invoice[]` | User invoices and payment statuses | `staleTime: 10000ms` |
| `['users']` | `User[]` | Active simulated users and current profile | `staleTime: Infinity` |

---

## 3. Optimistic Mutation Lifecycle Specification

### `usePlaceBidMutation` Hook Blueprint

```javascript
import { useMutation, useQueryClient } from '@tanstack/react-query';

export function usePlaceBidMutation(auctionId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ amount, expectedVersion }) => {
      const res = await fetch(`/api/auctions/${auctionId}/bid`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, isAutoBid: false, expectedVersion }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to place bid');
      }

      return res.json();
    },

    // 1. Optimistic Cache Update before API request finishes
    onMutate: async ({ amount }) => {
      // Cancel any outgoing refetches so they don't overwrite optimistic update
      await queryClient.cancelQueries({ queryKey: ['auctions', auctionId] });

      // Snapshot the previous query data for rollback if needed
      const previousAuction = queryClient.getQueryData(['auctions', auctionId]);

      // Optimistically update the cache with the new bid
      if (previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], (old) => ({
          ...old,
          currentBid: amount,
          highBidder: 'currentUser', // or active user ID
          version: (old.version || 1) + 1,
          bids: [
            {
              id: `temp-${Date.now()}`,
              amount: amount,
              userId: 'currentUser',
              timestamp: new Date().toISOString(),
              isAutoBid: false,
              isOptimistic: true,
            },
            ...(old.bids || []),
          ],
        }));
      }

      return { previousAuction };
    },

    // 2. Rollback on Error (e.g. 409 Concurrency Conflict or Outbid)
    onError: (err, variables, context) => {
      if (context?.previousAuction) {
        queryClient.setQueryData(['auctions', auctionId], context.previousAuction);
      }
      alert(`Bid Error: ${err.message}`);
    },

    // 3. Always refetch server state after mutation settles
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
      queryClient.invalidateQueries({ queryKey: ['auctions'] });
    },
  });
}
```

---

## 4. SignalR WebSocket & Cache Invalidation Integration

To bridge real-time WebSockets with TanStack Query caching:

```javascript
// Inside SignalR event listener in AuctionContext
connection.on('ReceiveBid', (data) => {
  console.log('Real-time SignalR bid update received:', data);

  // Invalidate TanStack Query cache for this auction
  queryClient.invalidateQueries({ queryKey: ['auctions', data.listingId] });
  queryClient.invalidateQueries({ queryKey: ['auctions'] });
});
```

When any client places a bid:
1. SignalR broadcasts `ReceiveBid` to all connected clients.
2. All listening clients call `queryClient.invalidateQueries()`.
3. TanStack Query automatically refetches the latest authoritative state from ASP.NET Core backend in the background without UI flicker!

---

## 5. Benefits Summary

- **0ms Perceived Latency:** Users see their bid reflected instantly on button click.
- **Self-Healing State:** Concurrency conflicts cleanly roll back without leaving corrupt UI state.
- **Simplified Codebase:** Replaces manual state tracking (`useState`, manual `useEffect` refetches) with standard query caching.
