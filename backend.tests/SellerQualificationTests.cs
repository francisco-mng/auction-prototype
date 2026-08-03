using System;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;
using AuctionSystem.Api.Services;
using Xunit;

namespace AuctionSystem.Tests;

public class SellerQualificationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AuctionDbContext _db;
    private readonly SellerQualificationService _service;

    public SellerQualificationTests()
    {
        _connection = new SqliteConnection("Filename=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AuctionDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new AuctionDbContext(options);
        _db.Database.EnsureCreated();
        _service = new SellerQualificationService(_db);
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Dispose();
    }

    [Fact]
    public async Task CheckQualification_UnqualifiedNewUser_ReturnsFalse()
    {
        var user = new User
        {
            Id = "user_new",
            Name = "New Prospective Seller",
            AccountStatus = "PendingDocumentSubmission",
            SubmittedSellerForm = false
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var result = await _service.CheckQualificationAsync("user_new");

        Assert.False(result.CanSell);
        Assert.False(result.AccountApproved);
    }

    [Fact]
    public async Task CheckQualification_LatePaymentUser_BlocksSelling()
    {
        var user = new User
        {
            Id = "user_late",
            Name = "Late Payer",
            AccountStatus = "Approved",
            IsDocumentCertified = true,
            SubmittedSellerForm = true,
            HasLatePayments = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var result = await _service.CheckQualificationAsync("user_late");

        Assert.False(result.CanSell);
        Assert.True(result.HasLatePayments);
        Assert.Contains("banned", result.Reason, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task CheckQualification_FullyQualifiedUser_AllowsSelling()
    {
        var user = new User
        {
            Id = "user_qualified",
            Name = "Good Seller",
            AccountStatus = "Approved",
            IsDocumentCertified = true,
            SubmittedSellerForm = true,
            BankName = "FNB",
            AccountNumber = "12345678"
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var result = await _service.CheckQualificationAsync("user_qualified");

        Assert.True(result.CanSell);
        Assert.True(result.SubmittedSellerForm);
    }

    [Fact]
    public void DropOffHours_Friday_IsInvalid()
    {
        // Friday 10:00 AM
        var friday = new DateTime(2026, 8, 7, 10, 0, 0, DateTimeKind.Utc);
        var (isValid, message) = SellerQualificationService.ValidateDropOffBusinessHours(friday);

        Assert.False(isValid);
        Assert.Contains("Fridays", message);
    }

    [Fact]
    public void DropOffHours_ThursdayAfter12_IsInvalid()
    {
        // Thursday 14:00 (2 PM)
        var thuAfternoon = new DateTime(2026, 8, 6, 14, 0, 0, DateTimeKind.Utc);
        var (isValid, message) = SellerQualificationService.ValidateDropOffBusinessHours(thuAfternoon);

        Assert.False(isValid);
        Assert.Contains("Thursday", message);
    }

    [Fact]
    public async Task CheckQualification_OverdueInvoiceInDb_AutoFlagsLatePayments()
    {
        var seller = new User { Id = "seller_other", Name = "Seller Other" };
        var buyer = new User
        {
            Id = "user_invoice_late",
            Name = "Overdue Invoice User",
            AccountStatus = "Approved",
            IsDocumentCertified = true,
            SubmittedSellerForm = true,
            HasLatePayments = false
        };
        _db.Users.AddRange(seller, buyer);

        var lot = new Listing { Id = "lot-old", Title = "Old Lot", SellerId = "seller_other" };
        _db.Listings.Add(lot);

        // Add invoice created 10 days ago (unpaid)
        _db.Invoices.Add(new Invoice
        {
            Id = "INV-OVERDUE-1",
            AuctionId = "lot-old",
            BuyerId = "user_invoice_late",
            SellerId = "seller_other",
            Status = "unpaid",
            CreatedAt = DateTime.UtcNow.AddDays(-10)
        });
        await _db.SaveChangesAsync();

        var result = await _service.CheckQualificationAsync("user_invoice_late");

        Assert.False(result.CanSell);
        Assert.True(result.HasLatePayments);
        Assert.Contains("banned", result.Reason, StringComparison.OrdinalIgnoreCase);

        var updatedUser = await _db.Users.FindAsync("user_invoice_late");
        Assert.Equal("Banned", updatedUser?.AccountStatus);
    }

    [Fact]
    public async Task CheckQualification_PendingAdminReinstatement_BlocksSelling()
    {
        var user = new User
        {
            Id = "user_pending_reinstate",
            Name = "Paid Debt User",
            AccountStatus = "PendingAdminReinstatement",
            IsDocumentCertified = true,
            SubmittedSellerForm = true,
            HasLatePayments = true
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var result = await _service.CheckQualificationAsync("user_pending_reinstate");

        Assert.False(result.CanSell);
        Assert.Contains("reinstatement", result.Reason, StringComparison.OrdinalIgnoreCase);
    }
}
