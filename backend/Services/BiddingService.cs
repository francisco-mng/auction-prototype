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
    private readonly ResourceLockManager _lockManager;

    public BiddingService(AuctionDbContext db, ResourceLockManager lockManager)
    {
        _db = db;
        _lockManager = lockManager;
    }

    public decimal GetMinIncrement(decimal currentBid)
    {
        if (currentBid < 500) return 50;
        if (currentBid < 2000) return 100;
        if (currentBid < 10000) return 250;
        return 500;
    }

    public async Task EvaluateAutoBidsAsync(Listing lot, DateTime now)
    {
        while (true)
        {
            var activeAutoBids = lot.AutoBids.ToList();
            if (!activeAutoBids.Any()) break;

            var otherAutoBids = activeAutoBids.Where(ab => ab.UserId != lot.HighBidderId).ToList();
            if (!otherAutoBids.Any()) break;

            var highestOtherAutoBid = otherAutoBids.OrderByDescending(ab => ab.MaxAmount).ThenBy(ab => ab.Id).First();
            var currentHighBidderAutoBid = activeAutoBids.FirstOrDefault(ab => ab.UserId == lot.HighBidderId);

            var currentPrice = lot.CurrentBid > 0 ? lot.CurrentBid : lot.StartingBid;
            var minInc = GetMinIncrement(currentPrice);
            var requiredBidToOutbid = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;

            if (currentHighBidderAutoBid == null)
            {
                if (highestOtherAutoBid.MaxAmount >= requiredBidToOutbid)
                {
                    var counterBidAmount = Math.Min(requiredBidToOutbid, highestOtherAutoBid.MaxAmount);
                    _db.Bids.Add(new Bid
                    {
                        Id = Guid.NewGuid().ToString(),
                        ListingId = lot.Id,
                        UserId = highestOtherAutoBid.UserId,
                        Amount = counterBidAmount,
                        Timestamp = now.AddMilliseconds(50),
                        IsAutoBid = true
                    });

                    lot.CurrentBid = counterBidAmount;
                    lot.HighBidderId = highestOtherAutoBid.UserId;
                    lot.Version += 1;

                    if (counterBidAmount >= highestOtherAutoBid.MaxAmount)
                    {
                        _db.AutoBids.Remove(highestOtherAutoBid);
                        lot.AutoBids.Remove(highestOtherAutoBid);
                    }
                }
                else if (highestOtherAutoBid.MaxAmount >= lot.CurrentBid)
                {
                    var counterBidAmount = highestOtherAutoBid.MaxAmount;
                    if (counterBidAmount > lot.CurrentBid || (counterBidAmount == lot.CurrentBid && lot.HighBidderId != highestOtherAutoBid.UserId))
                    {
                        _db.Bids.Add(new Bid
                        {
                            Id = Guid.NewGuid().ToString(),
                            ListingId = lot.Id,
                            UserId = highestOtherAutoBid.UserId,
                            Amount = counterBidAmount,
                            Timestamp = now.AddMilliseconds(50),
                            IsAutoBid = true
                        });

                        lot.CurrentBid = counterBidAmount;
                        lot.HighBidderId = highestOtherAutoBid.UserId;
                        lot.Version += 1;
                    }

                    _db.AutoBids.Remove(highestOtherAutoBid);
                    lot.AutoBids.Remove(highestOtherAutoBid);
                }
                else
                {
                    _db.AutoBids.Remove(highestOtherAutoBid);
                    lot.AutoBids.Remove(highestOtherAutoBid);
                }
            }
            else
            {
                var topMaxUser = currentHighBidderAutoBid.MaxAmount >= highestOtherAutoBid.MaxAmount
                    ? currentHighBidderAutoBid
                    : highestOtherAutoBid;

                var runnerUp = topMaxUser == currentHighBidderAutoBid
                    ? highestOtherAutoBid
                    : currentHighBidderAutoBid;

                if (topMaxUser.MaxAmount == runnerUp.MaxAmount)
                {
                    var winningUser = currentHighBidderAutoBid;
                    var losingUser = highestOtherAutoBid;

                    if (lot.CurrentBid < winningUser.MaxAmount)
                    {
                        _db.Bids.Add(new Bid
                        {
                            Id = Guid.NewGuid().ToString(),
                            ListingId = lot.Id,
                            UserId = losingUser.UserId,
                            Amount = losingUser.MaxAmount,
                            Timestamp = now.AddMilliseconds(20),
                            IsAutoBid = true
                        });

                        _db.Bids.Add(new Bid
                        {
                            Id = Guid.NewGuid().ToString(),
                            ListingId = lot.Id,
                            UserId = winningUser.UserId,
                            Amount = winningUser.MaxAmount,
                            Timestamp = now.AddMilliseconds(40),
                            IsAutoBid = true
                        });

                        lot.CurrentBid = winningUser.MaxAmount;
                        lot.HighBidderId = winningUser.UserId;
                        lot.Version += 1;
                    }

                    _db.AutoBids.Remove(losingUser);
                    _db.AutoBids.Remove(winningUser);
                    lot.AutoBids.Remove(losingUser);
                    lot.AutoBids.Remove(winningUser);
                }
                else
                {
                    var runnerUpMax = runnerUp.MaxAmount;
                    var inc = GetMinIncrement(runnerUpMax);
                    var winningPrice = Math.Min(runnerUpMax + inc, topMaxUser.MaxAmount);

                    if (runnerUpMax > lot.CurrentBid)
                    {
                        _db.Bids.Add(new Bid
                        {
                            Id = Guid.NewGuid().ToString(),
                            ListingId = lot.Id,
                            UserId = runnerUp.UserId,
                            Amount = runnerUpMax,
                            Timestamp = now.AddMilliseconds(20),
                            IsAutoBid = true
                        });
                    }

                    _db.Bids.Add(new Bid
                    {
                        Id = Guid.NewGuid().ToString(),
                        ListingId = lot.Id,
                        UserId = topMaxUser.UserId,
                        Amount = winningPrice,
                        Timestamp = now.AddMilliseconds(40),
                        IsAutoBid = true
                    });

                    lot.CurrentBid = winningPrice;
                    lot.HighBidderId = topMaxUser.UserId;
                    lot.Version += 1;

                    _db.AutoBids.Remove(runnerUp);
                    lot.AutoBids.Remove(runnerUp);

                    if (winningPrice >= topMaxUser.MaxAmount)
                    {
                        _db.AutoBids.Remove(topMaxUser);
                        lot.AutoBids.Remove(topMaxUser);
                    }
                }
            }
        }
    }

    public async Task<BidResult> PlaceBidAsync(string auctionId, string userId, decimal amount, int? expectedVersion = null)
    {
        using var resourceLock = await _lockManager.LockAsync($"listing:{auctionId}");
        using var transaction = await _db.Database.BeginTransactionAsync();
        try
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null)
                throw new InvalidOperationException("User not found");

            if (user.IsAdmin || user.Role == "admin" || !user.IsBuyer)
                throw new InvalidOperationException("Conflict of Interest: Platform Administrators are prohibited from bidding on auction lots. Please use a separate personal trader account to participate as a buyer.");

            if (user.AccountStatus == "PendingAdminReinstatement")
                throw new InvalidOperationException("Debt settled. Account pending manual admin reinstatement review before bidding is enabled.");

            if (user.AccountStatus == "Banned" || user.HasLatePayments)
                throw new InvalidOperationException("Account permanently banned due to overdue unpaid buyer invoices.");

            if (user.AccountStatus == "Deactivated" || user.AccountStatus == "Rejected")
                throw new InvalidOperationException("Your account is not active.");

            var lot = await _db.Listings
                .Include(l => l.Bids)
                .Include(l => l.AutoBids)
                .FirstOrDefaultAsync(l => l.Id == auctionId);

            if (lot == null)
                throw new InvalidOperationException("Auction lot not found");

            if (lot.Status != "active")
                throw new InvalidOperationException("This auction has already closed");

            if (expectedVersion.HasValue && lot.Version != expectedVersion.Value)
                throw new DbUpdateConcurrencyException("Another bid has been registered. Please refresh.");

            var currentPrice = lot.CurrentBid > 0 ? lot.CurrentBid : lot.StartingBid;
            var minInc = GetMinIncrement(currentPrice);
            var minRequiredBid = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;

            if (amount < minRequiredBid)
                throw new InvalidOperationException($"Minimum required bid is R{minRequiredBid:N2}");

            if (lot.SellerId == userId)
                throw new InvalidOperationException("Sellers cannot bid on their own items");

            if (lot.HighBidderId == userId)
                throw new InvalidOperationException("You are already the highest bidder");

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

            _db.Bids.Add(newBidRecord);
            lot.CurrentBid = amount;
            lot.HighBidderId = userId;
            lot.Version += 1;

            await EvaluateAutoBidsAsync(lot, now);

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            bool wasOutbidByAuto = lot.HighBidderId != userId;
            string message = wasOutbidByAuto
                ? $"Your bid of R{amount:N2} was registered, but you were immediately outbid by an automatic proxy bid!"
                : $"Success! You are now the highest bidder at R{lot.CurrentBid:N2}";

            return new BidResult(
                Success: true,
                HighBidder: lot.HighBidderId ?? string.Empty,
                CurrentBid: lot.CurrentBid,
                SniperTriggered: sniperTriggered,
                WasOutbidByAuto: wasOutbidByAuto,
                Message: message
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
        using var resourceLock = await _lockManager.LockAsync($"listing:{auctionId}");
        using var transaction = await _db.Database.BeginTransactionAsync();
        try
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null)
                throw new InvalidOperationException("User not found");

            if (user.IsAdmin || user.Role == "admin" || !user.IsBuyer)
                throw new InvalidOperationException("Conflict of Interest: Platform Administrators are prohibited from bidding on auction lots. Please use a separate personal trader account to participate as a buyer.");

            if (user.AccountStatus == "Banned" || user.HasLatePayments)
                throw new InvalidOperationException("Account permanently banned due to overdue unpaid buyer invoices.");

            if (user.AccountStatus == "Deactivated" || user.AccountStatus == "Rejected")
                throw new InvalidOperationException("Your account is not active.");

            var lot = await _db.Listings
                .Include(l => l.Bids)
                .Include(l => l.AutoBids)
                .FirstOrDefaultAsync(l => l.Id == auctionId);

            if (lot == null)
                throw new InvalidOperationException("Auction lot not found");

            if (lot.Status != "active")
                throw new InvalidOperationException("This auction has already closed");

            if (lot.SellerId == userId)
                throw new InvalidOperationException("Sellers cannot bid on their own items");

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
                var autoBidObj = new AutoBid
                {
                    Id = Guid.NewGuid().ToString(),
                    ListingId = auctionId,
                    UserId = userId,
                    MaxAmount = maxAmount
                };
                _db.AutoBids.Add(autoBidObj);
            }

            var now = DateTime.UtcNow;

            if (lot.HighBidderId != userId)
            {
                var bidAmount = lot.CurrentBid > 0 ? lot.CurrentBid + minInc : lot.StartingBid;
                if (maxAmount >= bidAmount)
                {
                    _db.Bids.Add(new Bid
                    {
                        Id = Guid.NewGuid().ToString(),
                        ListingId = auctionId,
                        UserId = userId,
                        Amount = bidAmount,
                        Timestamp = now,
                        IsAutoBid = true
                    });

                    lot.CurrentBid = bidAmount;
                    lot.HighBidderId = userId;
                    lot.Version += 1;
                }
            }

            await EvaluateAutoBidsAsync(lot, now);

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            bool wasOutbidByAuto = lot.HighBidderId != userId;
            string message = wasOutbidByAuto
                ? $"Your automatic proxy bid up to R{maxAmount:N2} was set, but you were outbid by a higher proxy bid at R{lot.CurrentBid:N2}."
                : $"Success! Your automatic proxy bid up to R{maxAmount:N2} is active. You are highest bidder at R{lot.CurrentBid:N2}.";

            return new BidResult(
                Success: true,
                HighBidder: lot.HighBidderId ?? string.Empty,
                CurrentBid: lot.CurrentBid,
                SniperTriggered: false,
                WasOutbidByAuto: wasOutbidByAuto,
                Message: message
            );
        }
        catch (Exception)
        {
            await transaction.RollbackAsync();
            throw;
        }
    }
}
