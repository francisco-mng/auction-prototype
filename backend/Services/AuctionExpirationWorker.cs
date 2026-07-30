using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using AuctionSystem.Api.Data;
using AuctionSystem.Api.Hubs;
using AuctionSystem.Api.Models;

namespace AuctionSystem.Api.Services;

public class AuctionExpirationWorker : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<AuctionExpirationWorker> _logger;
    private readonly IHubContext<AuctionHub> _hubContext;

    public AuctionExpirationWorker(
        IServiceProvider serviceProvider,
        ILogger<AuctionExpirationWorker> logger,
        IHubContext<AuctionHub> hubContext)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
        _hubContext = hubContext;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Auction Expiration Worker started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _serviceProvider.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<AuctionDbContext>();

                var now = DateTime.UtcNow;

                var expiredLots = await db.Listings
                    .Where(l => l.Status == "active" && l.EndTime <= now)
                    .ToListAsync(stoppingToken);

                foreach (var lot in expiredLots)
                {
                    lot.Status = "closed";
                    _logger.LogInformation($"Closing expired lot: {lot.Id} ({lot.Title})");

                    Invoice? invoice = null;

                    // Generate invoice if there's a winning bidder and current bid > 0
                    if (!string.IsNullOrEmpty(lot.HighBidderId) && lot.CurrentBid > 0)
                    {
                        var buyer = await db.Users.FirstOrDefaultAsync(u => u.Id == lot.HighBidderId, stoppingToken);
                        var buyerName = buyer?.Name ?? "Unknown Bidder";

                        var finalBidPrice = lot.CurrentBid;
                        var commission = Math.Round(finalBidPrice * 0.10m, 2); // 10% Commission
                        var vat = Math.Round(commission * 0.15m, 2);          // 15% VAT on commission
                        var totalAmount = Math.Round(finalBidPrice + commission + vat, 2);

                        var invoiceCount = await db.Invoices.CountAsync(stoppingToken);
                        var invoiceId = $"INV-{1000 + invoiceCount + 1}";

                        invoice = new Invoice
                        {
                            Id = invoiceId,
                            AuctionId = lot.Id,
                            BuyerId = lot.HighBidderId,
                            FinalBidPrice = finalBidPrice,
                            Commission = commission,
                            Vat = vat,
                            TotalAmount = totalAmount,
                            Status = "unpaid",
                            CreatedAt = DateTime.UtcNow
                        };

                        db.Invoices.Add(invoice);
                        _logger.LogInformation($"Generated invoice {invoiceId} for buyer {lot.HighBidderId}");
                    }

                    // Save state changes
                    await db.SaveChangesAsync(stoppingToken);

                    // Broadcast the closed auction state and any invoice details via SignalR
                    await _hubContext.Clients.All.SendAsync("AuctionClosed", new
                    {
                        auctionId = lot.Id,
                        status = "closed",
                        invoice = invoice != null ? new
                        {
                            id = invoice.Id,
                            auctionId = invoice.AuctionId,
                            buyerId = invoice.BuyerId,
                            finalBidPrice = invoice.FinalBidPrice,
                            commission = invoice.Commission,
                            vat = invoice.Vat,
                            totalAmount = invoice.TotalAmount,
                            status = invoice.Status,
                            createdAt = invoice.CreatedAt
                        } : null
                    }, cancellationToken: stoppingToken);
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error occurred during auction expiration sweep.");
            }

            // Sweep every 5 seconds
            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
