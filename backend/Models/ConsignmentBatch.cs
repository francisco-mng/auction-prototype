namespace AuctionSystem.Api.Models;

/// <summary>
/// Represents a pre-declared consignment batch created by a seller before
/// physically delivering items to the warehouse. Contains a unique reference
/// code that the seller provides to the admin at drop-off for instant lookup.
/// </summary>
public class ConsignmentBatch
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string SellerId { get; set; } = string.Empty;
    public User? Seller { get; set; }

    /// <summary>
    /// Short, human-readable reference code (e.g. D4A-2026-0042).
    /// Generated server-side. Used by admin to look up the batch at intake.
    /// </summary>
    public string RefCode { get; set; } = string.Empty;

    /// <summary>
    /// draft = seller still editing items
    /// pending_dropoff = submitted, waiting for physical delivery
    /// received = admin confirmed physical receipt at warehouse
    /// completed = all items published as lots (or rejected)
    /// cancelled = seller cancelled before drop-off
    /// </summary>
    public string Status { get; set; } = "pending_dropoff";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReceivedAt { get; set; }
    public string? ReceivedByAdminId { get; set; }
    public string? Notes { get; set; }

    public ICollection<ConsignmentBatchItem> Items { get; set; } = new List<ConsignmentBatchItem>();
}

/// <summary>
/// A single item declared within a consignment batch.
/// Linked to a Listing after the admin publishes it as a lot.
/// </summary>
public class ConsignmentBatchItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string BatchId { get; set; } = string.Empty;
    public ConsignmentBatch? Batch { get; set; }

    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
    public string ConditionOrFaults { get; set; } = string.Empty;
    public decimal EstimatedValue { get; set; }

    public string? ImageUrl { get; set; }
    public string? ImagesJson { get; set; }

    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public List<string> Images
    {
        get
        {
            if (!string.IsNullOrEmpty(ImagesJson))
            {
                try
                {
                    var list = System.Text.Json.JsonSerializer.Deserialize<List<string>>(ImagesJson);
                    if (list != null && list.Count > 0) return list;
                }
                catch { }
            }
            return !string.IsNullOrEmpty(ImageUrl) ? new List<string> { ImageUrl } : new List<string>();
        }
    }

    /// <summary>
    /// Set by admin after publishing this item as a lot.
    /// Links the declared item to the actual auction listing.
    /// </summary>
    public string? LinkedListingId { get; set; }

    /// <summary>
    /// pending = awaiting physical delivery
    /// received = admin confirmed physical receipt
    /// published = lot created from this item
    /// rejected = admin rejected (item not as described, damaged, etc.)
    /// </summary>
    public string Status { get; set; } = "pending";
}
