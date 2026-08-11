using System;

namespace AuctionSystem.Api.Models;

public class CertifiedDocument
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string UserId { get; set; } = string.Empty;
    public User? User { get; set; }
    
    // "ID" | "ProofOfAddress" | "SellerInfoSheet" | "FICA"
    public string DocumentType { get; set; } = string.Empty;
    public string FilePath { get; set; } = string.Empty;
    public string Status { get; set; } = "Pending"; // "Pending" | "Approved" | "Rejected"
    
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
    public string? ReviewedByUserId { get; set; }
    public string? AdminNotes { get; set; }
}
