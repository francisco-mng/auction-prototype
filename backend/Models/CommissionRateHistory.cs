using System;

namespace AuctionSystem.Api.Models;

public class CommissionRateHistory
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public decimal BuyerPremiumRate { get; set; } = 0.10m;
    public decimal SellerCommissionRate { get; set; } = 0.08m;
    public decimal VatRate { get; set; } = 0.15m;
    public DateTime EffectiveFrom { get; set; } = DateTime.UtcNow;
    public string? CreatedByAdminId { get; set; }
    public string? Note { get; set; }
}
