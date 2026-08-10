using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Text.Json;

namespace AuctionSystem.Api.Models;

public class Listing
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public string? ImagesJson { get; set; }
    public string? ConsignmentFormRef { get; set; }

    [NotMapped]
    public List<string> Images
    {
        get
        {
            if (!string.IsNullOrEmpty(ImagesJson))
            {
                try
                {
                    var list = JsonSerializer.Deserialize<List<string>>(ImagesJson);
                    if (list != null && list.Count > 0) return list;
                }
                catch { }
            }
            return !string.IsNullOrEmpty(Image) ? new List<string> { Image } : new List<string>();
        }
    }
    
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
