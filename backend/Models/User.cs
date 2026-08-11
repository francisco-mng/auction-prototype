namespace AuctionSystem.Api.Models;

public class User
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Role { get; set; } = "trader"; // "trader" | "admin"
    public string? IdNumber { get; set; }
    public bool IsBuyer { get; set; } = true; // Unified account capability
    public bool IsSeller { get; set; } = true; // Non-exclusive role by default
    public bool IsAdmin { get; set; } = false;
    
    public string AccountStatus { get; set; } = "Approved"; // "PendingDocumentSubmission" | "PendingAdminApproval" | "Approved" | "Banned" | "Deactivated"
    public bool IsDocumentCertified { get; set; } = true;
    public bool IsAdminApproved { get; set; } = true;
    public bool HasLatePayments { get; set; } = false;
    public bool SubmittedSellerForm { get; set; } = false;
    public bool SellerAgreementSigned { get; set; } = false;
    public string? MasterAgreementRef { get; set; }
    public DateTime? SellerAgreementSignedAt { get; set; }
    public string? DeactivationReason { get; set; }

    // Banking Details from Seller Information Sheet
    public string? BankName { get; set; }
    public string? AccountHolder { get; set; }
    public string? AccountNumber { get; set; }
    public string? CellPhoneNumber { get; set; }
    public string? Address { get; set; }

    public ICollection<CertifiedDocument> Documents { get; set; } = new List<CertifiedDocument>();
    public ICollection<SellerAgreement> SellerAgreements { get; set; } = new List<SellerAgreement>();
}
