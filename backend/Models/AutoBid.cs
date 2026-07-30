namespace AuctionSystem.Api.Models;

public class AutoBid
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public decimal MaxAmount { get; set; }
}
