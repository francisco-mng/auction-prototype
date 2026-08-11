using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Models;

namespace AuctionSystem.Api.Data;

public class AuctionDbContext : DbContext
{
    public AuctionDbContext(DbContextOptions<AuctionDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<Listing> Listings => Set<Listing>();
    public DbSet<Bid> Bids => Set<Bid>();
    public DbSet<AutoBid> AutoBids => Set<AutoBid>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    public DbSet<Watchlist> Watchlists => Set<Watchlist>();
    public DbSet<CommissionRateHistory> CommissionRateHistories => Set<CommissionRateHistory>();
    public DbSet<CertifiedDocument> CertifiedDocuments => Set<CertifiedDocument>();
    public DbSet<SellerAgreement> SellerAgreements => Set<SellerAgreement>();
    public DbSet<SellerInventoryItem> SellerInventoryItems => Set<SellerInventoryItem>();
    public DbSet<SystemSettings> SystemSettings => Set<SystemSettings>();
    public DbSet<ConsignmentBatch> ConsignmentBatches => Set<ConsignmentBatch>();
    public DbSet<ConsignmentBatchItem> ConsignmentBatchItems => Set<ConsignmentBatchItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Configure Watchlist composite key
        modelBuilder.Entity<Watchlist>()
            .HasKey(w => new { w.UserId, w.ListingId });

        // Configure AutoBid unique key per user per lot
        modelBuilder.Entity<AutoBid>()
            .HasIndex(ab => new { ab.ListingId, ab.UserId })
            .IsUnique();

        // Configure Bid performance indexes
        modelBuilder.Entity<Bid>()
            .HasIndex(b => new { b.ListingId, b.Amount });

        // Set up relationships & Cascade Restricts to avoid cyclical deletes in SQL Server/Postgres
        modelBuilder.Entity<Listing>()
            .HasOne(l => l.Seller)
            .WithMany()
            .HasForeignKey(l => l.SellerId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Listing>()
            .HasOne(l => l.HighBidder)
            .WithMany()
            .HasForeignKey(l => l.HighBidderId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Bid>()
            .HasOne(b => b.Listing)
            .WithMany(l => l.Bids)
            .HasForeignKey(b => b.ListingId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<Bid>()
            .HasOne(b => b.User)
            .WithMany()
            .HasForeignKey(b => b.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<AutoBid>()
            .HasOne(ab => ab.Listing)
            .WithMany(l => l.AutoBids)
            .HasForeignKey(ab => ab.ListingId)
            .OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<AutoBid>()
            .HasOne(ab => ab.User)
            .WithMany()
            .HasForeignKey(ab => ab.UserId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Invoice>()
            .HasOne(i => i.Auction)
            .WithMany()
            .HasForeignKey(i => i.AuctionId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Invoice>()
            .HasOne(i => i.Buyer)
            .WithMany()
            .HasForeignKey(i => i.BuyerId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<Invoice>()
            .HasOne(i => i.Seller)
            .WithMany()
            .HasForeignKey(i => i.SellerId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<ConsignmentBatch>()
            .HasOne(cb => cb.Seller)
            .WithMany()
            .HasForeignKey(cb => cb.SellerId)
            .OnDelete(DeleteBehavior.Restrict);

        modelBuilder.Entity<ConsignmentBatch>()
            .HasIndex(cb => cb.RefCode)
            .IsUnique();

        modelBuilder.Entity<ConsignmentBatchItem>()
            .HasOne(cbi => cbi.Batch)
            .WithMany(cb => cb.Items)
            .HasForeignKey(cbi => cbi.BatchId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
