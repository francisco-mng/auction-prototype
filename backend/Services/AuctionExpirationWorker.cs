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
                    Invoice? sellerPayout = null;

                    // Generate invoice if there's a winning bidder and current bid > 0
                    if (!string.IsNullOrEmpty(lot.HighBidderId) && lot.CurrentBid > 0)
                    {
                        // Fetch active rates
                        var activeRates = await db.CommissionRateHistories
                            .OrderByDescending(r => r.EffectiveFrom)
                            .FirstOrDefaultAsync(stoppingToken);

                        var buyerRate = activeRates?.BuyerPremiumRate ?? 0.10m;
                        var sellerRate = activeRates?.SellerCommissionRate ?? 0.08m;
                        var vatRate = activeRates?.VatRate ?? 0.15m;

                        var finalBidPrice = lot.CurrentBid;
                        
                        // Calculations
                        var buyerPremium = Math.Round(finalBidPrice * buyerRate, 2);
                        var buyerVat = Math.Round(buyerPremium * vatRate, 2);
                        var buyerTotal = Math.Round(finalBidPrice + buyerPremium + buyerVat, 2);

                        var sellerFee = Math.Round(finalBidPrice * sellerRate, 2);
                        var sellerVat = Math.Round(sellerFee * vatRate, 2);
                        var sellerTotal = Math.Round(finalBidPrice - sellerFee - sellerVat, 2);

                        var invoiceCount = await db.Invoices.CountAsync(stoppingToken);
                        var buyerInvoiceId = $"INV-{1000 + invoiceCount + 1}";
                        var sellerPayoutId = $"PAY-{1000 + invoiceCount + 2}";

                        invoice = new Invoice
                        {
                            Id = buyerInvoiceId,
                            AuctionId = lot.Id,
                            BuyerId = lot.HighBidderId,
                            SellerId = lot.SellerId,
                            InvoiceType = "buyer_invoice",
                            AppliedBuyerRate = buyerRate,
                            AppliedSellerRate = sellerRate,
                            AppliedVatRate = vatRate,
                            FinalBidPrice = finalBidPrice,
                            Commission = buyerPremium,
                            Vat = buyerVat,
                            TotalAmount = buyerTotal,
                            Status = "unpaid",
                            CreatedAt = DateTime.UtcNow
                        };

                        sellerPayout = new Invoice
                        {
                            Id = sellerPayoutId,
                            AuctionId = lot.Id,
                            BuyerId = lot.HighBidderId,
                            SellerId = lot.SellerId,
                            InvoiceType = "seller_payout",
                            AppliedBuyerRate = buyerRate,
                            AppliedSellerRate = sellerRate,
                            AppliedVatRate = vatRate,
                            FinalBidPrice = finalBidPrice,
                            Commission = sellerFee,
                            Vat = sellerVat,
                            TotalAmount = sellerTotal,
                            Status = "pending_buyer_payment",
                            CreatedAt = DateTime.UtcNow
                        };

                        db.Invoices.Add(invoice);
                        db.Invoices.Add(sellerPayout);
                        _logger.LogInformation($"Generated buyer invoice {buyerInvoiceId} and seller payout {sellerPayoutId} for lot {lot.Id}");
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
                            sellerId = invoice.SellerId,
                            invoiceType = invoice.InvoiceType,
                            appliedBuyerRate = invoice.AppliedBuyerRate,
                            appliedSellerRate = invoice.AppliedSellerRate,
                            appliedVatRate = invoice.AppliedVatRate,
                            finalBidPrice = invoice.FinalBidPrice,
                            commission = invoice.Commission,
                            vat = invoice.Vat,
                            totalAmount = invoice.TotalAmount,
                            status = invoice.Status,
                            createdAt = invoice.CreatedAt
                        } : null,
                        sellerPayout = sellerPayout != null ? new
                        {
                            id = sellerPayout.Id,
                            auctionId = sellerPayout.AuctionId,
                            buyerId = sellerPayout.BuyerId,
                            sellerId = sellerPayout.SellerId,
                            invoiceType = sellerPayout.InvoiceType,
                            appliedBuyerRate = sellerPayout.AppliedBuyerRate,
                            appliedSellerRate = sellerPayout.AppliedSellerRate,
                            appliedVatRate = sellerPayout.AppliedVatRate,
                            finalBidPrice = sellerPayout.FinalBidPrice,
                            commission = sellerPayout.Commission,
                            vat = sellerPayout.Vat,
                            totalAmount = sellerPayout.TotalAmount,
                            status = sellerPayout.Status,
                            createdAt = sellerPayout.CreatedAt
                        } : null
                    }, cancellationToken: stoppingToken);
                }

                // SWEEP 2: Auto-ban buyers with overdue invoices (> 7 days unpaid)
                var overdueThreshold = now.AddDays(-7);
                var overdueInvoices = await db.Invoices
                    .Where(i => i.Status == "unpaid" && i.InvoiceType == "buyer_invoice" && i.CreatedAt <= overdueThreshold)
                    .ToListAsync(stoppingToken);

                var overdueUserIds = overdueInvoices.Select(i => i.BuyerId).Distinct().ToList();

                if (overdueUserIds.Any())
                {
                    var usersToBan = await db.Users
                        .Where(u => overdueUserIds.Contains(u.Id) && u.AccountStatus != "Banned")
                        .ToListAsync(stoppingToken);

                    foreach (var user in usersToBan)
                    {
                        user.HasLatePayments = true;
                        user.AccountStatus = "Banned";
                        user.DeactivationReason = $"Permanently banned: Buyer invoice overdue by more than 7 days as of {now:yyyy-MM-dd}.";
                        _logger.LogWarning($"Auto-banned user {user.Id} ({user.Name}) for overdue invoice(s).");
                    }

                    if (usersToBan.Any())
                    {
                        await db.SaveChangesAsync(stoppingToken);
                        foreach (var user in usersToBan)
                        {
                            await _hubContext.Clients.All.SendAsync("UserBanned", new
                            {
                                userId = user.Id,
                                reason = user.DeactivationReason
                            }, cancellationToken: stoppingToken);
                        }
                    }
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
