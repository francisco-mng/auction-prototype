using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;
using AuctionSystem.Api.Services;

namespace AuctionSystem.Tests;

public class BiddingServiceTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AuctionDbContext _db;
    private readonly BiddingService _service;

    public BiddingServiceTests()
    {
        _connection = new SqliteConnection("Filename=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AuctionDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new AuctionDbContext(options);
        _db.Database.EnsureCreated();

        _service = new BiddingService(_db, new ResourceLockManager());

        // Seed basic users
        _db.Users.AddRange(
            new User { Id = "buyer_1", Name = "Buyer One", Role = "buyer" },
            new User { Id = "buyer_2", Name = "Buyer Two", Role = "buyer" },
            new User { Id = "seller_1", Name = "Seller One", Role = "seller" }
        );
        _db.SaveChanges();
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    [Theory]
    [InlineData(100, 50)]
    [InlineData(499, 50)]
    [InlineData(500, 100)]
    [InlineData(1999, 100)]
    [InlineData(2000, 250)]
    [InlineData(9999, 250)]
    [InlineData(10000, 500)]
    public void GetMinIncrement_ShouldReturnCorrectValue(decimal currentBid, decimal expectedIncrement)
    {
        var result = _service.GetMinIncrement(currentBid);
        Assert.Equal(expectedIncrement, result);
    }

    [Fact]
    public async Task PlaceBidAsync_ShouldWorkForValidManualBid()
    {
        var lot = new Listing
        {
            Id = "lot-1",
            Title = "Test Generator",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var result = await _service.PlaceBidAsync("lot-1", "buyer_1", 1000);

        Assert.True(result.Success);
        Assert.Equal("buyer_1", result.HighBidder);
        Assert.Equal(1000, result.CurrentBid);
        Assert.False(result.SniperTriggered);

        var updatedLot = await _db.Listings.Include(l => l.Bids).FirstAsync(l => l.Id == "lot-1");
        Assert.Single(updatedLot.Bids);
        Assert.Equal(1000, updatedLot.CurrentBid);
    }

    [Fact]
    public async Task PlaceBidAsync_ShouldTriggerSniperProtection()
    {
        var originalEndTime = DateTime.UtcNow.AddMinutes(1);
        var lot = new Listing
        {
            Id = "lot-2",
            Title = "Test Sniper Item",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = originalEndTime,
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var result = await _service.PlaceBidAsync("lot-2", "buyer_1", 1000);

        Assert.True(result.Success);
        Assert.True(result.SniperTriggered);

        var updatedLot = await _db.Listings.FirstAsync(l => l.Id == "lot-2");
        var diff = updatedLot.EndTime - DateTime.UtcNow;
        Assert.True(diff > TimeSpan.FromSeconds(110) && diff <= TimeSpan.FromSeconds(120));
    }

    [Fact]
    public async Task SetupAutoBidAsync_ShouldCompeteCorrectly()
    {
        var lot = new Listing
        {
            Id = "lot-3",
            Title = "Test AutoBid Item",
            StartingBid = 1000,
            CurrentBid = 1000,
            HighBidderId = "buyer_1",
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        // Add buyer 1's bid
        _db.Bids.Add(new Bid { Id = "bid-1", ListingId = "lot-3", UserId = "buyer_1", Amount = 1000, Timestamp = DateTime.UtcNow.AddMinutes(-5) });
        await _db.SaveChangesAsync();

        // Buyer 2 sets an auto bid with Max R2000
        var autoResult = await _service.SetupAutoBidAsync("lot-3", "buyer_2", 2000);

        // Buyer 2 immediately places initial bid (1000 + increment 100 = 1100)
        Assert.True(autoResult.Success);
        Assert.Equal("buyer_2", autoResult.HighBidder);
        Assert.Equal(1100, autoResult.CurrentBid);

        // Now Buyer 1 manual bids R1500
        var manualResult = await _service.PlaceBidAsync("lot-3", "buyer_1", 1500);

        // Buyer 1 should be immediately outbid by Buyer 2's auto bid proxy!
        // Increment of 1500 is 100. Counter bid is 1500 + 100 = 1600.
        Assert.True(manualResult.Success);
        Assert.Equal("buyer_2", manualResult.HighBidder);
        Assert.Equal(1600, manualResult.CurrentBid);
        Assert.True(manualResult.WasOutbidByAuto);

        // Verify both Buyer 1's manual bid (1500) AND Buyer 2's counter auto bid (1600) were recorded in history
        var lotBids = await _db.Bids.Where(b => b.ListingId == "lot-3").OrderBy(b => b.Timestamp).ToListAsync();
        Assert.Contains(lotBids, b => b.UserId == "buyer_1" && b.Amount == 1500 && !b.IsAutoBid);
        Assert.Contains(lotBids, b => b.UserId == "buyer_2" && b.Amount == 1600 && b.IsAutoBid);
    }

    [Fact]
    public async Task SetupAutoBidAsync_MultiUserProxyWar_ShouldAutomaticallyResolveToHighestMax()
    {
        var lot = new Listing
        {
            Id = "lot-proxy-war",
            Title = "Proxy War Item",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        // Buyer 1 sets AutoBid Max R5,000
        var res1 = await _service.SetupAutoBidAsync("lot-proxy-war", "buyer_1", 5000);
        Assert.True(res1.Success);
        Assert.Equal("buyer_1", res1.HighBidder);
        Assert.Equal(1000, res1.CurrentBid);

        // Buyer 2 sets AutoBid Max R7,000
        var res2 = await _service.SetupAutoBidAsync("lot-proxy-war", "buyer_2", 7000);
        Assert.True(res2.Success);

        // Proxy battle should automatically resolve:
        // Buyer 1 bids up to max 5000. Buyer 2 counters at 5000 + 250 (increment on 5000) = 5250.
        Assert.Equal("buyer_2", res2.HighBidder);
        Assert.Equal(5250, res2.CurrentBid);

        var updatedLot = await _db.Listings
            .Include(l => l.Bids)
            .Include(l => l.AutoBids)
            .FirstAsync(l => l.Id == "lot-proxy-war");

        // Buyer 1's beaten auto-bid should be removed
        Assert.Single(updatedLot.AutoBids);
        Assert.Equal("buyer_2", updatedLot.AutoBids.First().UserId);

        // Bids history should capture both Buyer 1's max (5000) and Buyer 2's winning bid (5250)
        Assert.Contains(updatedLot.Bids, b => b.UserId == "buyer_1" && b.Amount == 5000);
        Assert.Contains(updatedLot.Bids, b => b.UserId == "buyer_2" && b.Amount == 5250);
    }

    [Fact]
    public async Task PlaceBidAsync_ConcurrentBids_ShouldEnforceConcurrencyConflict()
    {
        var lot = new Listing
        {
            Id = "lot-concurrency",
            Title = "Concurrency Test Lot",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active",
            Version = 1
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        // Simulate two clients fetching the lot at the same time (both read Version = 1)
        var client1Version = 1;
        var client2Version = 1;

        // Client 1 places bid of R1000 successfully (version increases to 2 in DB)
        var result1 = await _service.PlaceBidAsync("lot-concurrency", "buyer_1", 1000, client1Version);
        Assert.True(result1.Success);

        // Client 2 attempts to place a bid of R1100 with the stale version (1)
        // This should throw DbUpdateConcurrencyException
        await Assert.ThrowsAsync<DbUpdateConcurrencyException>(async () =>
        {
            await _service.PlaceBidAsync("lot-concurrency", "buyer_2", 1100, client2Version);
        });
    }

    [Fact]
    public async Task PlaceBidAsync_ShouldThrowException_WhenSellerBidsOnOwnLot()
    {
        var lot = new Listing
        {
            Id = "lot-self-bid-1",
            Title = "Self Bid Test Lot",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.PlaceBidAsync("lot-self-bid-1", "seller_1", 1000);
        });

        Assert.Equal("Sellers cannot bid on their own items", ex.Message);
    }

    [Fact]
    public async Task SetupAutoBidAsync_ShouldThrowException_WhenSellerSetsAutoBidOnOwnLot()
    {
        var lot = new Listing
        {
            Id = "lot-self-bid-2",
            Title = "Self Auto Bid Test Lot",
            StartingBid = 1000,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.SetupAutoBidAsync("lot-self-bid-2", "seller_1", 2000);
        });

        Assert.Equal("Sellers cannot bid on their own items", ex.Message);
    }

    [Fact]
    public async Task PlaceBidAsync_BannedUser_ThrowsException()
    {
        var bannedUser = new User
        {
            Id = "banned_user_1",
            Name = "Banned User",
            AccountStatus = "Banned",
            HasLatePayments = true
        };
        _db.Users.Add(bannedUser);

        var lot = new Listing
        {
            Id = "lot-banned-test",
            Title = "Banned Test Lot",
            StartingBid = 500,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.PlaceBidAsync("lot-banned-test", "banned_user_1", 500);
        });

        Assert.Contains("banned", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task SetupAutoBidAsync_BannedUser_ThrowsException()
    {
        var bannedUser = new User
        {
            Id = "banned_user_2",
            Name = "Banned User 2",
            AccountStatus = "Banned",
            HasLatePayments = true
        };
        _db.Users.Add(bannedUser);

        var lot = new Listing
        {
            Id = "lot-banned-auto-test",
            Title = "Banned Auto Test Lot",
            StartingBid = 500,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.SetupAutoBidAsync("lot-banned-auto-test", "banned_user_2", 1500);
        });

        Assert.Contains("banned", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task PlaceBidAsync_AdminUser_ThrowsConflictOfInterestException()
    {
        var adminUser = new User
        {
            Id = "admin_test_1",
            Name = "Platform Admin Test",
            Role = "admin",
            IsAdmin = true,
            IsBuyer = false,
            IsSeller = true
        };
        _db.Users.Add(adminUser);

        var lot = new Listing
        {
            Id = "lot-admin-test-1",
            Title = "Admin Test Lot",
            StartingBid = 500,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.PlaceBidAsync("lot-admin-test-1", "admin_test_1", 500);
        });

        Assert.Contains("Conflict of Interest", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task SetupAutoBidAsync_AdminUser_ThrowsConflictOfInterestException()
    {
        var adminUser = new User
        {
            Id = "admin_test_2",
            Name = "Platform Admin Test 2",
            Role = "admin",
            IsAdmin = true,
            IsBuyer = false,
            IsSeller = true
        };
        _db.Users.Add(adminUser);

        var lot = new Listing
        {
            Id = "lot-admin-test-2",
            Title = "Admin Test Lot 2",
            StartingBid = 500,
            CurrentBid = 0,
            StartTime = DateTime.UtcNow.AddMinutes(-10),
            EndTime = DateTime.UtcNow.AddMinutes(10),
            SellerId = "seller_1",
            Status = "active"
        };
        _db.Listings.Add(lot);
        await _db.SaveChangesAsync();

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(async () =>
        {
            await _service.SetupAutoBidAsync("lot-admin-test-2", "admin_test_2", 1500);
        });

        Assert.Contains("Conflict of Interest", ex.Message, StringComparison.OrdinalIgnoreCase);
    }
}
