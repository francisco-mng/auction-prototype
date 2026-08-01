namespace AuctionSystem.Api.Models;

public class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "buyer"; // "buyer" | "seller" | "admin"
    public string? IdNumber { get; set; }
    public bool IsBuyer { get; set; } = true;
    public bool IsSeller { get; set; } = true; // Non-exclusive role by default
    
    public string AccountStatus { get; set; } = "Approved"; // "PendingDocumentSubmission" | "PendingAdminApproval" | "Approved" | "Deactivated"
    public bool IsDocumentCertified { get; set; } = true;
    public bool IsAdminApproved { get; set; } = true;
    public bool HasLatePayments { get; set; } = false;
    public bool SubmittedSellerForm { get; set; } = false;
    public string? DeactivationReason { get; set; }

    // Banking Details from Seller Information Sheet
    public string? BankName { get; set; }
    public string? AccountHolder { get; set; }
    public string? AccountNumber { get; set; }
    public string? CellPhoneNumber { get; set; }

    public ICollection<CertifiedDocument> Documents { get; set; } = new List<CertifiedDocument>();
    public ICollection<SellerAgreement> SellerAgreements { get; set; } = new List<SellerAgreement>();
}
