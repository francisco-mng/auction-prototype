namespace AuctionSystem.Api.Models;

public class Invoice
{
    public string Id { get; set; } = string.Empty;
    public string AuctionId { get; set; } = string.Empty;
    public Listing? Auction { get; set; }
    public string BuyerId { get; set; } = string.Empty;
    public User? Buyer { get; set; }
    public decimal FinalBidPrice { get; set; }
    public decimal Commission { get; set; }
    public decimal Vat { get; set; }
    public decimal TotalAmount { get; set; }
    public string Status { get; set; } = "unpaid"; // "unpaid" | "paid"
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
