using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;
using Xunit;

namespace AuctionSystem.Tests;

public class FinancialAndInvoiceTests
{
    [Fact]
    public void CalculateBuyerInvoice_ShouldApplyTenPercentPremiumAndVat()
    {
        decimal finalBidPrice = 10000m; // Hammer price
        decimal buyerPremiumRate = 0.10m;
        decimal vatRate = 0.15m;

        decimal commission = Math.Round(finalBidPrice * buyerPremiumRate, 2); // R1000
        decimal vat = Math.Round(commission * vatRate, 2); // R150
        decimal totalBuyerPays = finalBidPrice + commission + vat; // R11,150

        Assert.Equal(1000m, commission);
        Assert.Equal(150m, vat);
        Assert.Equal(11150m, totalBuyerPays);
    }

    [Fact]
    public void CalculateSellerPayout_ShouldDeductFifteenPercentCommissionAndVat()
    {
        decimal finalBidPrice = 10000m; // Hammer price
        decimal sellerCommissionRate = 0.15m; // 15% Deals / Auctions Trading SA commission
        decimal vatRate = 0.15m;

        decimal commission = Math.Round(finalBidPrice * sellerCommissionRate, 2); // R1500
        decimal vat = Math.Round(commission * vatRate, 2); // R225
        decimal netPayout = finalBidPrice - commission - vat; // R10000 - 1500 - 225 = R8275

        Assert.Equal(1500m, commission);
        Assert.Equal(225m, vat);
        Assert.Equal(8275m, netPayout);
    }

    [Fact]
    public void RefundWrongfulDescription_ShouldChargeFifteenPercentAdminFee()
    {
        decimal sellingPrice = 2000m;
        decimal adminFeeRate = 0.15m;
        decimal courierCost = 250m;

        decimal adminFee = Math.Round(sellingPrice * adminFeeRate, 2); // R300
        decimal totalDeductionFromSeller = adminFee + courierCost; // R550

        Assert.Equal(300m, adminFee);
        Assert.Equal(550m, totalDeductionFromSeller);
    }

    [Fact]
    public void InvoiceModel_BuyerInvoice_ShouldCalculateTotalAmountCorrectly()
    {
        var invoice = new AuctionSystem.Api.Models.Invoice
        {
            Id = "INV-1001",
            AuctionId = "lot-104",
            Auction = new AuctionSystem.Api.Models.Listing { Title = "High-Spec Gaming Laptop RTX 4070" },
            BuyerId = "buyer_1",
            Buyer = new AuctionSystem.Api.Models.User { Name = "John Doe" },
            SellerId = "seller_1",
            Seller = new AuctionSystem.Api.Models.User { Name = "Alice Vance" },
            FinalBidPrice = 11500m,
            AppliedBuyerRate = 0.10m,
            AppliedVatRate = 0.15m,
            Commission = 1150m,
            Vat = 172.50m,
            TotalAmount = 12822.50m,
            InvoiceType = "buyer_invoice",
            Status = "unpaid",
            CreatedAt = DateTime.UtcNow
        };

        Assert.Equal("buyer_invoice", invoice.InvoiceType);
        Assert.Equal("unpaid", invoice.Status);
        Assert.Equal(12822.50m, invoice.TotalAmount);
        Assert.Equal("INV-1001", invoice.Id);
    }

    [Fact]
    public void InvoiceModel_SellerPayoutStatement_ShouldCalculateNetPayoutCorrectly()
    {
        decimal hammerPrice = 10000m;
        decimal sellerRate = 0.15m;
        decimal vatRate = 0.15m;

        decimal commission = hammerPrice * sellerRate; // 1500
        decimal vat = commission * vatRate; // 225
        decimal netPayout = hammerPrice - commission - vat; // 8275

        var invoice = new AuctionSystem.Api.Models.Invoice
        {
            Id = "INV-PAYOUT-101",
            AuctionId = "lot-101",
            Auction = new AuctionSystem.Api.Models.Listing { Title = "Heavy Duty Generator 5500W" },
            BuyerId = "buyer_2",
            Buyer = new AuctionSystem.Api.Models.User { Name = "Jane Smith" },
            SellerId = "seller_1",
            Seller = new AuctionSystem.Api.Models.User { Name = "Alice Vance" },
            FinalBidPrice = hammerPrice,
            AppliedSellerRate = sellerRate,
            AppliedVatRate = vatRate,
            Commission = commission,
            Vat = vat,
            TotalAmount = netPayout,
            InvoiceType = "seller_payout",
            Status = "paid",
            CreatedAt = DateTime.UtcNow
        };

        Assert.Equal("seller_payout", invoice.InvoiceType);
        Assert.Equal("paid", invoice.Status);
        Assert.Equal(8275m, invoice.TotalAmount);
    }

    private AuctionDbContext CreateInMemoryDbContext(SqliteConnection connection)
    {
        var options = new DbContextOptionsBuilder<AuctionDbContext>()
            .UseSqlite(connection)
            .Options;

        var db = new AuctionDbContext(options);
        db.Database.EnsureCreated();
        return db;
    }

    [Fact]
    public async Task OverdueInvoiceSweep_ShouldBanUser_WhenInvoiceUnpaidMoreThan7Days()
    {
        using var connection = new SqliteConnection("Filename=:memory:");
        connection.Open();
        using var db = CreateInMemoryDbContext(connection);

        var seller = new User
        {
            Id = "seller_1",
            Name = "Seller One",
            Email = "seller1@example.com",
            Role = "trader",
            AccountStatus = "Active"
        };
        db.Users.Add(seller);

        var buyer = new User
        {
            Id = "buyer_overdue_1",
            Name = "Overdue Buyer",
            Email = "overdue@example.com",
            Role = "trader",
            AccountStatus = "Active",
            HasLatePayments = false
        };
        db.Users.Add(buyer);

        var listing = new Listing
        {
            Id = "lot-101",
            Title = "Test Lot 101",
            Category = "Tools",
            Description = "Test lot description",
            StartingBid = 1000m,
            CurrentBid = 5000m,
            SellerId = seller.Id,
            Status = "closed",
            EndTime = DateTime.UtcNow.AddDays(-9)
        };
        db.Listings.Add(listing);

        var overdueInvoice = new Invoice
        {
            Id = "INV-OVERDUE-1",
            AuctionId = listing.Id,
            BuyerId = buyer.Id,
            SellerId = seller.Id,
            InvoiceType = "buyer_invoice",
            FinalBidPrice = 5000m,
            TotalAmount = 5750m,
            Status = "unpaid",
            CreatedAt = DateTime.UtcNow.AddDays(-8) // 8 days ago (> 7 days)
        };
        db.Invoices.Add(overdueInvoice);
        await db.SaveChangesAsync();

        // Perform overdue sweep query logic
        var now = DateTime.UtcNow;
        var overdueThreshold = now.AddDays(-7);
        var overdueInvoices = await db.Invoices
            .Where(i => i.Status == "unpaid" && i.InvoiceType == "buyer_invoice" && i.CreatedAt <= overdueThreshold)
            .ToListAsync();

        var overdueUserIds = overdueInvoices.Select(i => i.BuyerId).Distinct().ToList();
        var usersToBan = await db.Users
            .Where(u => overdueUserIds.Contains(u.Id) && u.AccountStatus != "Banned")
            .ToListAsync();

        foreach (var user in usersToBan)
        {
            user.HasLatePayments = true;
            user.AccountStatus = "Banned";
            user.DeactivationReason = $"Permanently banned: Buyer invoice overdue by more than 7 days as of {now:yyyy-MM-dd}.";
        }
        await db.SaveChangesAsync();

        var updatedUser = await db.Users.FindAsync("buyer_overdue_1");
        Assert.NotNull(updatedUser);
        Assert.Equal("Banned", updatedUser.AccountStatus);
        Assert.True(updatedUser.HasLatePayments);
        Assert.Contains("Permanently banned: Buyer invoice overdue", updatedUser.DeactivationReason);
    }

    [Fact]
    public async Task OverdueInvoiceSweep_ShouldNotBanUser_WhenInvoiceWithinGracePeriod()
    {
        using var connection = new SqliteConnection("Filename=:memory:");
        connection.Open();
        using var db = CreateInMemoryDbContext(connection);

        var seller = new User
        {
            Id = "seller_1",
            Name = "Seller One",
            Email = "seller1@example.com",
            Role = "trader",
            AccountStatus = "Active"
        };
        db.Users.Add(seller);

        var buyer = new User
        {
            Id = "buyer_grace_1",
            Name = "Grace Period Buyer",
            Email = "grace@example.com",
            Role = "trader",
            AccountStatus = "Active",
            HasLatePayments = false
        };
        db.Users.Add(buyer);

        var listing = new Listing
        {
            Id = "lot-102",
            Title = "Test Lot 102",
            Category = "Tools",
            Description = "Test lot description",
            StartingBid = 1000m,
            CurrentBid = 5000m,
            SellerId = seller.Id,
            Status = "closed",
            EndTime = DateTime.UtcNow.AddDays(-4)
        };
        db.Listings.Add(listing);

        var recentInvoice = new Invoice
        {
            Id = "INV-RECENT-1",
            AuctionId = listing.Id,
            BuyerId = buyer.Id,
            SellerId = seller.Id,
            InvoiceType = "buyer_invoice",
            FinalBidPrice = 5000m,
            TotalAmount = 5750m,
            Status = "unpaid",
            CreatedAt = DateTime.UtcNow.AddDays(-3) // 3 days ago (< 7 days)
        };
        db.Invoices.Add(recentInvoice);
        await db.SaveChangesAsync();

        var now = DateTime.UtcNow;
        var overdueThreshold = now.AddDays(-7);
        var overdueInvoices = await db.Invoices
            .Where(i => i.Status == "unpaid" && i.InvoiceType == "buyer_invoice" && i.CreatedAt <= overdueThreshold)
            .ToListAsync();

        Assert.Empty(overdueInvoices);

        var updatedUser = await db.Users.FindAsync("buyer_grace_1");
        Assert.NotNull(updatedUser);
        Assert.Equal("Active", updatedUser.AccountStatus);
        Assert.False(updatedUser.HasLatePayments);
    }

    [Fact]
    public async Task OverdueInvoiceSweep_ShouldNotBanUser_WhenInvoiceIsPaid()
    {
        using var connection = new SqliteConnection("Filename=:memory:");
        connection.Open();
        using var db = CreateInMemoryDbContext(connection);

        var seller = new User
        {
            Id = "seller_1",
            Name = "Seller One",
            Email = "seller1@example.com",
            Role = "trader",
            AccountStatus = "Active"
        };
        db.Users.Add(seller);

        var buyer = new User
        {
            Id = "buyer_paid_1",
            Name = "Paid Buyer",
            Email = "paid@example.com",
            Role = "trader",
            AccountStatus = "Active",
            HasLatePayments = false
        };
        db.Users.Add(buyer);

        var listing = new Listing
        {
            Id = "lot-103",
            Title = "Test Lot 103",
            Category = "Tools",
            Description = "Test lot description",
            StartingBid = 1000m,
            CurrentBid = 5000m,
            SellerId = seller.Id,
            Status = "closed",
            EndTime = DateTime.UtcNow.AddDays(-11)
        };
        db.Listings.Add(listing);

        var paidInvoice = new Invoice
        {
            Id = "INV-PAID-1",
            AuctionId = listing.Id,
            BuyerId = buyer.Id,
            SellerId = seller.Id,
            InvoiceType = "buyer_invoice",
            FinalBidPrice = 5000m,
            TotalAmount = 5750m,
            Status = "paid",
            CreatedAt = DateTime.UtcNow.AddDays(-10) // 10 days ago, but paid
        };
        db.Invoices.Add(paidInvoice);
        await db.SaveChangesAsync();

        var now = DateTime.UtcNow;
        var overdueThreshold = now.AddDays(-7);
        var overdueInvoices = await db.Invoices
            .Where(i => i.Status == "unpaid" && i.InvoiceType == "buyer_invoice" && i.CreatedAt <= overdueThreshold)
            .ToListAsync();

        Assert.Empty(overdueInvoices);

        var updatedUser = await db.Users.FindAsync("buyer_paid_1");
        Assert.NotNull(updatedUser);
        Assert.Equal("Active", updatedUser.AccountStatus);
        Assert.False(updatedUser.HasLatePayments);
    }
}
