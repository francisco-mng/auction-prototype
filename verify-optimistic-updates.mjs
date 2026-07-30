import assert from 'assert';

// Mock TanStack Query behaviors to test the hook lifecycle
class MockQueryClient {
  constructor() {
    this.queries = new Map();
    this.cancelled = [];
    this.invalidated = [];
  }

  cancelQueries({ queryKey }) {
    this.cancelled.push(queryKey);
    return Promise.resolve();
  }

  invalidateQueries({ queryKey }) {
    this.invalidated.push(queryKey);
  }

  getQueryData(queryKey) {
    return this.queries.get(JSON.stringify(queryKey));
  }

  setQueryData(queryKey, updater) {
    const keyStr = JSON.stringify(queryKey);
    const old = this.queries.get(keyStr);
    const newValue = typeof updater === 'function' ? updater(old) : updater;
    this.queries.set(keyStr, newValue);
  }
}

// Simulating our hook logic
async function simulateOnMutate(queryClient, auctionId, userId, amount) {
  await queryClient.cancelQueries({ queryKey: ['auctions', auctionId] });
  const previousAuction = queryClient.getQueryData(['auctions', auctionId]);

  if (previousAuction) {
    queryClient.setQueryData(['auctions', auctionId], (old) => {
      if (!old) return old;
      return {
        ...old,
        currentBid: amount,
        highBidder: userId,
        highBidderId: userId,
        version: (old.version || 0) + 1,
        bids: [
          {
            id: `temp-${Date.now()}`,
            amount,
            userId: userId,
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
}

function simulateOnError(queryClient, auctionId, context) {
  if (context?.previousAuction) {
    queryClient.setQueryData(['auctions', auctionId], context.previousAuction);
  }
}

function simulateOnSettled(queryClient, auctionId) {
  queryClient.invalidateQueries({ queryKey: ['auctions', auctionId] });
  queryClient.invalidateQueries({ queryKey: ['auctions'] });
}

// Running Tests
console.log('🧪 Starting Optimistic Update Lifecycle Tests...');

// Setup Mock Client & Data
const client = new MockQueryClient();
const auctionId = 'lot-102';
const initialData = {
  id: auctionId,
  currentBid: 1000,
  highBidderId: 'buyer_2',
  version: 1,
  bids: [
    { id: 'bid-1', amount: 1000, userId: 'buyer_2', timestamp: '2026-07-30T00:00:00.000Z', isAutoBid: false }
  ]
};
client.queries.set(JSON.stringify(['auctions', auctionId]), initialData);

// Test 1: onMutate executes and optimistically updates cache
console.log('\n[Test 1] Executing optimistic update (onMutate)...');
const context = await simulateOnMutate(client, auctionId, 'buyer_1', 1500);

const optimisticData = client.getQueryData(['auctions', auctionId]);
assert.strictEqual(optimisticData.currentBid, 1500, 'Current bid should be optimistically set to 1500');
assert.strictEqual(optimisticData.highBidderId, 'buyer_1', 'High bidder should be optimistically set to buyer_1');
assert.strictEqual(optimisticData.version, 2, 'Version should increment');
assert.strictEqual(optimisticData.bids[0].isOptimistic, true, 'First bid in history should be marked optimistic');
console.log('✅ onMutate cache update verification passed!');

// Test 2: onError rolls back to snapshot
console.log('\n[Test 2] Executing rollback (onError)...');
simulateOnError(client, auctionId, context);

const rolledBackData = client.getQueryData(['auctions', auctionId]);
assert.strictEqual(rolledBackData.currentBid, 1000, 'Current bid should roll back to 1000');
assert.strictEqual(rolledBackData.highBidderId, 'buyer_2', 'High bidder should roll back to buyer_2');
assert.strictEqual(rolledBackData.version, 1, 'Version should roll back to 1');
console.log('✅ onError rollback verification passed!');

// Test 3: onSettled invalidates query keys
console.log('\n[Test 3] Settling mutation (onSettled)...');
simulateOnSettled(client, auctionId);
assert.deepStrictEqual(client.invalidated, [['auctions', auctionId], ['auctions']], 'Auctions query keys should be invalidated');
console.log('✅ onSettled invalidation verification passed!');

console.log('\n🎉 All Optimistic Update Verification Tests Passed Successfully!');
