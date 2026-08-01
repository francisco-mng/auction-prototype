using System;
using System.Collections.Generic;

namespace AuctionSystem.Api.Models;

public class SellerAgreement
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string SellerId { get; set; } = string.Empty;
    public User? Seller { get; set; }
    
    public DateTime SignedAt { get; set; } = DateTime.UtcNow;
    public string DigitalSignatureBase64 { get; set; } = string.Empty;
    public string IpAddress { get; set; } = string.Empty;
    
    // T&C Acknowledgments (Auctions Trading SA Rules)
    public bool AckCommissionAndVat { get; set; } = true; // 15% + VAT on commission
    public bool AckPayoutWindow { get; set; } = true; // 7 working days
    public bool AckNonReserve { get; set; } = true; // Non-reserve sales
    public bool AckAutoRelistUnsold { get; set; } = true;
    public bool AckUnpaidBuyerRelist { get; set; } = true;
    public bool AckRefundAdminFee { get; set; } = true; // 15% admin fee on wrongful description refund
    public bool AckReceivedInfoLetter { get; set; } = true;

    // Snapshot of Banking Details
    public string BankName { get; set; } = string.Empty;
    public string AccountHolder { get; set; } = string.Empty;
    public string AccountNumber { get; set; } = string.Empty;
    public string CellPhoneNumber { get; set; } = string.Empty;

    public ICollection<SellerInventoryItem> InventoryItems { get; set; } = new List<SellerInventoryItem>();
}

public class SellerInventoryItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string SellerAgreementId { get; set; } = string.Empty;
    public SellerAgreement? SellerAgreement { get; set; }
    
    public string Description { get; set; } = string.Empty;
    public int Quantity { get; set; } = 1;
    public string ConditionOrFaults { get; set; } = string.Empty;
    public string? LinkedListingId { get; set; }
}
