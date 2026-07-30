using System.ComponentModel.DataAnnotations;

namespace AuctionSystem.Api.Models;

public class Listing
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    
    public decimal ReservePrice { get; set; }
    public decimal StartingBid { get; set; }
    public decimal CurrentBid { get; set; }
    
    public string? HighBidderId { get; set; }
    public User? HighBidder { get; set; }
    
    public DateTime StartTime { get; set; }
    public DateTime EndTime { get; set; }
    
    public string SellerId { get; set; } = string.Empty;
    public User? Seller { get; set; }
    
    public string Status { get; set; } = "active"; // "active" | "closed"
    
    [ConcurrencyCheck]
    public int Version { get; set; } = 1;

    public ICollection<Bid> Bids { get; set; } = new List<Bid>();
    public ICollection<AutoBid> AutoBids { get; set; } = new List<AutoBid>();
}
