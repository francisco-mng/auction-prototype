namespace AuctionSystem.Api.Models;

public class Bid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public decimal Amount { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public bool IsAutoBid { get; set; }
}
