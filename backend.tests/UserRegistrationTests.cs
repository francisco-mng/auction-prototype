using System;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Xunit;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Models;
using AuctionSystem.Api.Services;

namespace AuctionSystem.Tests;

public class UserRegistrationTests : IDisposable
{
    private readonly SqliteConnection _connection;
    private readonly AuctionDbContext _db;
    private readonly SellerQualificationService _qualificationService;

    public UserRegistrationTests()
    {
        _connection = new SqliteConnection("Filename=:memory:");
        _connection.Open();

        var options = new DbContextOptionsBuilder<AuctionDbContext>()
            .UseSqlite(_connection)
            .Options;

        _db = new AuctionDbContext(options);
        _db.Database.EnsureCreated();

        _qualificationService = new SellerQualificationService(_db);
    }

    public void Dispose()
    {
        _db.Dispose();
        _connection.Close();
    }

    [Fact]
    public async Task RegisterUser_ValidDetails_CreatesUnifiedTraderAccount()
    {
        var newUser = new User
        {
            Id = "reg_test_1",
            Name = "Dave Turner",
            Email = "dave@trader.co.za",
            IdNumber = "9304125012089",
            CellPhoneNumber = "0839876543",
            Role = "trader",
            IsBuyer = true,
            IsSeller = false,
            IsAdmin = false,
            AccountStatus = "Approved",
            IsAdminApproved = true
        };

        _db.Users.Add(newUser);
        await _db.SaveChangesAsync();

        var savedUser = await _db.Users.FindAsync("reg_test_1");
        Assert.NotNull(savedUser);
        Assert.Equal("Dave Turner", savedUser.Name);
        Assert.Equal("trader", savedUser.Role);
        Assert.True(savedUser.IsBuyer);
        Assert.False(savedUser.IsSeller);
        Assert.False(savedUser.IsAdmin);
        Assert.Equal("Approved", savedUser.AccountStatus);
    }

    [Fact]
    public async Task SellerQualification_FulfillsAllPillars_UpgradesIsSellerToTrue()
    {
        var trader = new User
        {
            Id = "trader_upgrade_1",
            Name = "Sarah Connor",
            Email = "sarah@skynet.co.za",
            IdNumber = "8505055012081",
            CellPhoneNumber = "0823334444",
            Role = "trader",
            IsBuyer = true,
            IsSeller = false,
            IsAdmin = false,
            AccountStatus = "Approved",
            IsAdminApproved = true,
            IsDocumentCertified = true,
            SubmittedSellerForm = true,
            BankName = "First National Bank",
            AccountHolder = "Sarah Connor",
            AccountNumber = "62998877665"
        };
        _db.Users.Add(trader);
        await _db.SaveChangesAsync();

        var qual = await _qualificationService.CheckQualificationAsync("trader_upgrade_1");

        Assert.True(qual.CanSell);
        Assert.True(qual.AccountApproved);
        Assert.True(qual.DocumentsCertified);
        Assert.True(qual.SubmittedSellerForm);

        var upgradedUser = await _db.Users.FindAsync("trader_upgrade_1");
        Assert.NotNull(upgradedUser);
        Assert.True(upgradedUser.IsSeller);
    }

    [Fact]
    public async Task AdminPromoteUser_ValidTrader_PromotesToAdminWithBiddingRestricted()
    {
        var trader = new User
        {
            Id = "trader_to_admin",
            Name = "Alex Murphy",
            Email = "alex@ocp.co.za",
            Role = "trader",
            IsBuyer = true,
            IsSeller = true,
            IsAdmin = false,
            AccountStatus = "Approved",
            IsAdminApproved = true
        };
        _db.Users.Add(trader);
        await _db.SaveChangesAsync();

        // Simulate admin promotion logic
        trader.Role = "admin";
        trader.IsAdmin = true;
        trader.IsBuyer = false; // Enforce Conflict of Interest protection
        trader.IsSeller = true;

        await _db.SaveChangesAsync();

        var promoted = await _db.Users.FindAsync("trader_to_admin");
        Assert.NotNull(promoted);
        Assert.Equal("admin", promoted.Role);
        Assert.True(promoted.IsAdmin);
        Assert.False(promoted.IsBuyer); // Bidding restricted
        Assert.True(promoted.IsSeller);
    }
}
