namespace AuctionSystem.Api.Models;

public class Invoice
{
    public string Id { get; set; } = string.Empty;
    public string AuctionId { get; set; } = string.Empty;
    public Listing? Auction { get; set; }
    public string BuyerId { get; set; } = string.Empty;
    public User? Buyer { get; set; }
    
    // Dual Invoice Support
    public string InvoiceType { get; set; } = "buyer_invoice"; // "buyer_invoice" | "seller_payout"
    public string? SellerId { get; set; }
    public User? Seller { get; set; }
    
    // Snapshot rates for audit tracking
    public decimal AppliedBuyerRate { get; set; } = 0.10m;
    public decimal AppliedSellerRate { get; set; } = 0.08m;
    public decimal AppliedVatRate { get; set; } = 0.15m;
    
    public decimal FinalBidPrice { get; set; } // Hammer price
    public decimal Commission { get; set; } // Fee amount
    public decimal Vat { get; set; } // VAT on fee
    public decimal TotalAmount { get; set; } // For buyer: Hammer + Fee + VAT. For seller: Hammer - Fee - VAT.
    public string Status { get; set; } = "unpaid"; // "unpaid" | "paid" | "pending_buyer_payment" | "settled"
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? PaidAt { get; set; }
}
