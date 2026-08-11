namespace AuctionSystem.Api.Models;

public class Watchlist
{
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    public string ListingId { get; set; } = string.Empty;
    public Listing? Listing { get; set; }
}
