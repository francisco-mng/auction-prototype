using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;

namespace AuctionSystem.Api.Services;

public record BidResult(
    bool Success,
    string HighBidder,
    decimal CurrentBid,
    bool SniperTriggered,
    bool WasOutbidByAuto,
    string Message
);

public class BiddingService
{
    private readonly AuctionDbContext _db;

    public BiddingService(AuctionDbContext db)
    {
        _db = db;
    }

    public decimal GetMinIncrement(decimal currentBid)
    {
        if (currentBid < 500) return 50;
        if (currentBid < 2000) return 100;
        if (currentBid < 10000) return 250;
        return 500;
    }

    public async Task<BidResult> PlaceBidAsync(string auctionId, string userId, decimal amount, int? expectedVersion = null)
    {
        // Execute inside a database transaction to ensure atomicity
        using var transaction = await _db.Database.BeginTransactionAsync();
        try
        {
            var lot = await _db.Listings
                .Include(l => l.Bids)
                .Include(l => l.AutoBids)
                .FirstOrDefaultAsync(l => l.Id == auctionId);

            if (lot == null)
                throw new InvalidOperationException("Auction lot not found");

            if (lot.Status != "active")
                throw new InvalidOperationException("This auction has already closed");

            // Perform check of concurrency version token if provided
            if (expectedVersion.HasValue && lot.Version != expectedVersion.Value)
                throw new DbUpdateConcurrencyException("Another bid has been registered. Please refresh.");

            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null)
                throw new InvalidOperationException("User not found");

            var currentPrice = lot.CurrentBid > 0 ? lot.CurrentBid : lot.StartingBid;
            var minInc = GetMinIncrement(currentPrice);
            var minRequiredBid = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;

            if (amount < minRequiredBid)
                throw new InvalidOperationException($"Minimum required bid is R{minRequiredBid:N2}");

            if (lot.HighBidderId == userId)
                throw new InvalidOperationException("You are already the highest bidder");

            // SNIPER PROTECTION
            var now = DateTime.UtcNow;
            var timeRemaining = lot.EndTime - now;
            var sniperWindow = TimeSpan.FromMinutes(2);
            bool sniperTriggered = false;

            if (timeRemaining > TimeSpan.Zero && timeRemaining <= sniperWindow)
            {
                lot.EndTime = now.Add(sniperWindow);
                sniperTriggered = true;
            }

            var newBidRecord = new Bid
            {
                Id = Guid.NewGuid().ToString(),
                ListingId = auctionId,
                UserId = userId,
                Amount = amount,
                Timestamp = now,
                IsAutoBid = false
            };

            // Evaluate AUTO-BIDDING (Proxy Bidding)
            var activeAutoBids = lot.AutoBids.Where(ab => ab.UserId != userId).ToList();

            if (activeAutoBids.Any())
            {
                // Find highest auto-bid max amount from other users
                var highestOtherAutoBid = activeAutoBids.OrderByDescending(ab => ab.MaxAmount).First();

                if (amount < highestOtherAutoBid.MaxAmount)
                {
                    // Current user is immediately outbid by the auto-bid owner!
                    var nextInc = GetMinIncrement(amount);
                    var autoCounterBidAmount = Math.Min(amount + nextInc, highestOtherAutoBid.MaxAmount);

                    var counterBidRecord = new Bid
                    {
                        Id = Guid.NewGuid().ToString(),
                        ListingId = auctionId,
                        UserId = highestOtherAutoBid.UserId,
                        Amount = autoCounterBidAmount,
                        Timestamp = now.AddMilliseconds(100), // sort offset
                        IsAutoBid = true
                    };

                    _db.Bids.Add(newBidRecord);
                    _db.Bids.Add(counterBidRecord);

                    lot.CurrentBid = autoCounterBidAmount;
                    lot.HighBidderId = highestOtherAutoBid.UserId;
                    lot.Version += 1;

                    await _db.SaveChangesAsync();
                    await transaction.CommitAsync();

                    return new BidResult(
                        Success: true,
                        HighBidder: lot.HighBidderId,
                        CurrentBid: lot.CurrentBid,
                        SniperTriggered: sniperTriggered,
                        WasOutbidByAuto: true,
                        Message: $"Your bid of R{amount:N2} was immediately outbid by an automatic proxy bid!"
                    );
                }
                else
                {
                    // Current user outbids the existing auto-bid.
                    // Record auto-bid owner's max amount as final bid, then user's bid
                    var finalAutoBidRecord = new Bid
                    {
                        Id = Guid.NewGuid().ToString(),
                        ListingId = auctionId,
                        UserId = highestOtherAutoBid.UserId,
                        Amount = highestOtherAutoBid.MaxAmount,
                        Timestamp = now.AddMilliseconds(-100), // sort offset
                        IsAutoBid = true
                    };

                    _db.Bids.Add(finalAutoBidRecord);
                    _db.Bids.Add(newBidRecord);

                    lot.CurrentBid = amount;
                    lot.HighBidderId = userId;
                    lot.Version += 1;

                    // Remove the beaten auto-bid
                    _db.AutoBids.Remove(highestOtherAutoBid);

                    await _db.SaveChangesAsync();
                    await transaction.CommitAsync();

                    return new BidResult(
                        Success: true,
                        HighBidder: userId,
                        CurrentBid: amount,
                        SniperTriggered: sniperTriggered,
                        WasOutbidByAuto: false,
                        Message: $"Success! You outbid the automatic bid. You are now the highest bidder at R{amount:N2}"
                    );
                }
            }

            // Normal bidding case (no active competing auto-bids)
            _db.Bids.Add(newBidRecord);
            lot.CurrentBid = amount;
            lot.HighBidderId = userId;
            lot.Version += 1;

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            return new BidResult(
                Success: true,
                HighBidder: userId,
                CurrentBid: amount,
                SniperTriggered: sniperTriggered,
                WasOutbidByAuto: false,
                Message: $"Success! You are now the highest bidder at R{amount:N2}"
            );
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    public async Task<BidResult> SetupAutoBidAsync(string auctionId, string userId, decimal maxAmount)
    {
        using var transaction = await _db.Database.BeginTransactionAsync();
        try
        {
            var lot = await _db.Listings.FirstOrDefaultAsync(l => l.Id == auctionId);
            if (lot == null)
                throw new InvalidOperationException("Auction lot not found");

            if (lot.Status != "active")
                throw new InvalidOperationException("This auction has already closed");

            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null)
                throw new InvalidOperationException("User not found");

            var currentPrice = lot.CurrentBid > 0 ? lot.CurrentBid : lot.StartingBid;
            var minInc = GetMinIncrement(currentPrice);
            var minRequiredAutoBid = currentPrice + minInc;

            if (maxAmount < minRequiredAutoBid)
                throw new InvalidOperationException($"Maximum auto-bid must be at least R{minRequiredAutoBid:N2}");

            var existing = await _db.AutoBids
                .FirstOrDefaultAsync(ab => ab.ListingId == auctionId && ab.UserId == userId);

            if (existing != null)
            {
                existing.MaxAmount = maxAmount;
            }
            else
            {
                _db.AutoBids.Add(new AutoBid
                {
                    Id = Guid.NewGuid().ToString(),
                    ListingId = auctionId,
                    UserId = userId,
                    MaxAmount = maxAmount
                });
            }

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            // If the user setting the auto-bid is NOT the current high bidder,
            // we trigger an immediate bid to outbid the current high bidder or starting price.
            if (lot.HighBidderId != userId)
            {
                var bidAmount = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;
                return await PlaceBidAsync(auctionId, userId, bidAmount);
            }

            return new BidResult(
                Success: true,
                HighBidder: lot.HighBidderId ?? string.Empty,
                CurrentBid: lot.CurrentBid,
                SniperTriggered: false,
                WasOutbidByAuto: false,
                Message: $"Your automatic proxy bid up to R{maxAmount:N2} has been set successfully."
            );
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}
